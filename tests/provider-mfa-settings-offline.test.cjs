/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "lib/provider-mfa-settings.ts"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });

function harness({ status = 200, data = { state: "NOT_ENROLLED" }, csrfStatus = 204, cookie = "XSRF-TOKEN=token%3D", reject = false } = {}) {
  const calls = []; const exports = {}; const document = { cookie: "" };
  const sandboxFetch = async (url, options) => {
    calls.push({ url, options });
    if (reject) throw new Error("offline transport");
    if (url === "/api/sanctum/csrf-cookie") { document.cookie = cookie; return { ok: csrfStatus >= 200 && csrfStatus < 300, status: csrfStatus }; }
    return { ok: status >= 200 && status < 300, status, json: async () => ({ data }) };
  };
  const sandboxRequire = (specifier) => {
    if (specifier === "@/lib/provider-api") {
      return {
        providerGet: async (url) => {
          const res = await sandboxFetch(url, { method: "GET" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        },
        providerSend: async (url, method, body) => {
          const res = await sandboxFetch(url, {
            method,
            body: body !== undefined ? JSON.stringify(body) : undefined,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        },
      };
    }
    throw new Error(`Unexpected module import in offline harness: ${specifier}`);
  };
  vm.runInNewContext(compiled.outputText, { exports, document, require: sandboxRequire, fetch: sandboxFetch }, { filename: "provider-mfa-settings.js" });
  return { api: exports, calls };
}

test("status uses GET without CSRF bootstrap and accepts only exact states", async () => {
  const { api, calls } = harness();
  assert.equal(await api.getProviderMfaStatus(), "NOT_ENROLLED");
  assert.equal(calls.length, 1); assert.equal(calls[0].url, "/api/v1/super/auth/mfa/settings"); assert.equal(calls[0].options.method, "GET");
});
test("start obtains CSRF and transmits password only in JSON request body", async () => {
  const { api, calls } = harness({ data: { secret: "SYNTHETIC", otpauth_uri: "otpauth://totp/Daleel:test?secret=SYNTHETIC" } });
  const result = await api.startProviderMfaEnrollment("Password-only-in-test-body");
  assert.equal(result.secret, "SYNTHETIC"); assert.equal(calls.length, 2); assert.equal(calls[1].url, "/api/v1/super/auth/mfa/settings/enroll/start");
  assert.equal(calls[1].options.headers["X-XSRF-TOKEN"], "token="); assert.deepEqual(JSON.parse(calls[1].options.body), { password: "Password-only-in-test-body" });
  assert.equal(calls[1].url.includes("Password-only-in-test-body"), false);
});
test("confirm accepts a one-time response shape and does not retry", async () => {
  const { api, calls } = harness({ data: { state: "REAUTHENTICATION_REQUIRED", recovery_codes: ["synthetic-a", "synthetic-b"] } });
  assert.deepEqual(await api.confirmProviderMfaEnrollment("123456"), ["synthetic-a", "synthetic-b"]);
  assert.equal(calls.length, 2); assert.equal(calls[1].url, "/api/v1/super/auth/mfa/settings/enroll/confirm");
});
for (const [status, code] of [[401, "unauthorized"], [419, "csrf"], [422, "invalid"], [429, "retry"], [503, "unavailable"]]) {
  test(`HTTP ${status} fails closed as ${code}`, async () => {
    const { api } = harness({ status, data: { secret: "unexpected", otpauth_uri: "otpauth://totp/x" } });
    await assert.rejects(api.startProviderMfaEnrollment("synthetic"), (error) => error.code === code && error.message === "Provider security settings could not be completed.");
  });
}
test("missing or malformed CSRF cookie blocks start before the API POST", async () => {
  for (const cookie of ["other=value", "XSRF-TOKEN=%E0%A4%A"]) {
    const { api, calls } = harness({ cookie });
    await assert.rejects(api.startProviderMfaEnrollment("synthetic")); assert.equal(calls.length, 1);
  }
});
test("source does not add persistence, telemetry, or secret-bearing URLs", () => {
  assert.equal(/localStorage|sessionStorage|console\.|analytics|otpauth_uri.*URLSearchParams/i.test(source), false);
  assert.match(source, /cache:\s*"no-store"/); assert.match(source, /credentials:\s*"same-origin"/);
});
