/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "lib/provider-setup.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
assert.equal((compiled.diagnostics || []).filter((item) => item.category === ts.DiagnosticCategory.Error).length, 0);

// Only synthetic data enters this VM. No real fetch, HTTP module, storage, or environment is exposed.
const input = () => ({ bootstrap_secret: "offline-only-proof", email: "owner@example.invalid", password: "StrongPassword123!", password_confirmation: "StrongPassword123!" });
function harness({ status = 200, data = { state: "AVAILABLE" }, cookie = "XSRF-TOKEN=a%2Bb%3D", csrfStatus = 204, malformed = false, reject = false, rejectPost = false } = {}) {
  const requests = [];
  const reads = { json: 0 };
  const document = { cookie: "" };
  const exports = {};
  const context = {
    exports, TextEncoder, document,
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (reject) throw new Error("Synthetic upstream details must not escape");
      if (url === "/api/sanctum/csrf-cookie") {
        document.cookie = cookie;
        return { ok: csrfStatus >= 200 && csrfStatus < 300, status: csrfStatus };
      }
      if (rejectPost) throw new Error("Synthetic creation acknowledgement lost");
      return {
        ok: status >= 200 && status < 300, status,
        json: async () => {
          reads.json++;
          if (malformed) throw new Error("Synthetic response details must not escape");
          return { data };
        },
      };
    },
  };
  vm.runInNewContext(compiled.outputText, context, { filename: "provider-setup.js" });
  return { api: exports, requests, reads };
}
function safeFailure(code) {
  return (error) => {
    assert.equal(error.code, code);
    assert.equal(error.message, "Provider setup could not be completed.");
    assert.equal(error.message.includes(input().bootstrap_secret), false);
    return true;
  };
}

test("Status obtains CSRF, then POSTs empty JSON with same-origin credentials", async () => {
  const { api, requests } = harness();
  await api.checkProviderSetup();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "/api/sanctum/csrf-cookie");
  assert.equal(requests[1].url, "/api/v1/super/setup/status");
  assert.equal(requests[1].options.method, "POST");
  assert.deepEqual(JSON.parse(requests[1].options.body), {});
  assert.equal(requests[1].options.headers["X-XSRF-TOKEN"], "a+b=");
  assert.equal(requests[1].options.headers.Accept, "application/json");
  assert.equal(requests[1].options.headers["Content-Type"], "application/json");
  for (const request of requests) {
    assert.equal(request.options.credentials, "same-origin");
    assert.equal(request.options.cache, "no-store");
  }
});

test("Creation sends only the approved fields in JSON, never in a URL or header", async () => {
  const { api, requests } = harness({ status: 201, data: { status: "created", next: "LOGIN_AVAILABLE" } });
  await api.createProviderSetup({ ...input(), email: " owner@example.invalid ", role: "ignored", tenant_id: "ignored" });
  assert.equal(requests.length, 2);
  const request = requests[1];
  assert.equal(request.url, "/api/v1/super/setup");
  assert.equal(request.options.method, "POST");
  assert.deepEqual(JSON.parse(request.options.body), input());
  assert.equal(request.options.credentials, "same-origin");
  assert.equal(request.options.cache, "no-store");
  assert.equal(request.options.headers["X-XSRF-TOKEN"], "a+b=");
  assert.equal(JSON.stringify(request.options.headers).includes(input().bootstrap_secret), false);
  assert.equal(requests.some((item) => item.url.includes(input().bootstrap_secret)), false);
});

for (const [status, code] of [[403, "closed"], [409, "closed"], [419, "csrf"], [422, "invalid"], [429, "retry"], [500, "unavailable"], [503, "unavailable"]]) {
  for (const operation of ["checkProviderSetup", "createProviderSetup"]) {
    test(`${operation}: HTTP ${status} becomes safe ${code}, without a retry or response-body read`, async () => {
      const { api, requests, reads } = harness({ status, data: { message: "Do not expose server text" } });
      await assert.rejects(api[operation](input()), safeFailure(code));
      assert.equal(requests.length, 2);
      assert.equal(reads.json, 0);
    });
  }
}

for (const cookie of ["other=value", "XSRF-TOKEN=", "XSRF-TOKEN=%E0%A4%A"]) {
  test(`Missing or malformed CSRF cookie blocks POST (${cookie.split("=")[0]})`, async () => {
    const { api, requests } = harness({ cookie });
    await assert.rejects(api.createProviderSetup(input()), safeFailure("csrf"));
    assert.equal(requests.length, 1);
  });
}

test("Cookie parser supports semicolons without spaces and decodes the current token", async () => {
  const { api, requests } = harness({ cookie: "other=1;XSRF-TOKEN=fresh%3D;third=3" });
  await api.checkProviderSetup();
  assert.equal(requests[1].options.headers["X-XSRF-TOKEN"], "fresh=");
});

test("A failed CSRF bootstrap prevents the creation POST", async () => {
  const { api, requests } = harness({ csrfStatus: 419 });
  await assert.rejects(api.createProviderSetup(input()), safeFailure("csrf"));
  assert.equal(requests.length, 1);
});

test("Network exceptions become safe errors without an automatic retry", async () => {
  const { api, requests } = harness({ reject: true });
  await assert.rejects(api.createProviderSetup(input()), safeFailure("unavailable"));
  assert.equal(requests.length, 1);
});

test("Loss of creation acknowledgement never resubmits the creation POST", async () => {
  const { api, requests } = harness({ rejectPost: true });
  await assert.rejects(api.createProviderSetup(input()), safeFailure("unavailable"));
  assert.equal(requests.length, 2);
  assert.equal(requests.filter((request) => request.url === "/api/v1/super/setup").length, 1);
});

for (const operation of ["checkProviderSetup", "createProviderSetup"]) {
  test(`${operation}: malformed success JSON fails closed`, async () => {
    const { api } = harness({ status: operation === "checkProviderSetup" ? 200 : 201, malformed: true });
    await assert.rejects(api[operation](input()), safeFailure("unavailable"));
  });
  for (const data of [null, [], { state: "UNKNOWN", status: "created", next: "AUTHENTICATED" }]) {
    test(`${operation}: unexpected success data is not accepted (${JSON.stringify(data)})`, async () => {
      const { api } = harness({ status: operation === "checkProviderSetup" ? 200 : 201, data });
      await assert.rejects(api[operation](input()), safeFailure("unavailable"));
    });
  }
}

test("Status requires exactly HTTP 200, not merely a successful HTTP code", async () => {
  const { api } = harness({ status: 201 });
  await assert.rejects(api.checkProviderSetup(), safeFailure("unavailable"));
});

test("Creation requires exactly HTTP 201 and the login-available contract", async () => {
  const { api } = harness({ status: 200, data: { status: "created", next: "LOGIN_AVAILABLE" } });
  await assert.rejects(api.createProviderSetup(input()), safeFailure("unavailable"));
});

for (const changes of [
  { bootstrap_secret: " " }, { email: " " }, { password_confirmation: "mismatch" },
  { password: "Short1!" }, { password: "lowercaseonly123!" }, { password: "UPPERCASEONLY123!" },
  { password: "MissingNumbers!!" }, { password: "MissingSymbols123" },
  { password: "Aa1!" + "x".repeat(69) },
]) {
  test(`Invalid local input prevents all requests (${Object.keys(changes).join(",")})`, async () => {
    const { api, requests } = harness();
    const values = { ...input(), ...changes };
    if (changes.password !== undefined) values.password_confirmation = values.password;
    await assert.rejects(api.createProviderSetup(values), safeFailure("invalid"));
    assert.equal(requests.length, 0);
  });
}

test("Password boundaries enforce 14 characters and 72 UTF-8 bytes without requiring ASCII", () => {
  const { api } = harness();
  assert.equal(api.isSetupPasswordValid("Aa1!" + "x".repeat(9)), false);
  assert.equal(api.isSetupPasswordValid("Aa1!" + "x".repeat(10)), true);
  assert.equal(api.isSetupPasswordValid("Aa1!" + "x".repeat(68)), true);
  assert.equal(api.isSetupPasswordValid("Aa1!" + "é".repeat(34)), true);
  assert.equal(api.isSetupPasswordValid("Aa1!" + "é".repeat(35)), false);
  assert.equal(api.isSetupPasswordValid("Aa1" + "x".repeat(11) + " "), false);
});

test("Page source gates the form, clears success fields and never automatically submits creation", () => {
  const page = fs.readFileSync(path.join(root, "app/setup/page.tsx"), "utf8");
  assert(page.includes('useState<SetupState>("checking")'));
  assert(page.includes('state === "available" && ('));
  assert(page.includes('if (busy || state !== "available") return;'));
  assert.match(page, /form\.reset\(\);\s+setState\("created"\);/);
  assert(page.includes('code === "closed" || code === "unavailable"'));
  assert.equal((page.match(/await createProviderSetup\(/g) || []).length, 1);
  assert(page.includes('onSubmit={submit}'));
  assert(page.includes('href="/login"'));
  assert(page.includes("You are not signed in yet."));
  assert.equal(/localStorage|sessionStorage|console\.|window\.location|setInterval|setTimeout/.test(page + source), false);
  assert.equal(/\.message|error\.fields|error\.text/.test(page), false);
  assert.equal(/fetch\(|require\(|process\.env/.test(page), false);
});
