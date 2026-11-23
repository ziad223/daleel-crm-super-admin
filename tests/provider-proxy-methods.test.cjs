/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const route = fs.readFileSync(path.resolve(__dirname, "../app/api/[...path]/route.ts"), "utf8");

test("provider proxy exports GET, POST, PUT, PATCH, and DELETE handlers", () => {
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    assert.match(route, new RegExp(`export\\s+async\\s+function\\s+${method}\\b`));
  }
});

test("provider proxy restricts HTTP upstreams to configured internal hosts", () => {
  assert.match(route, /CORE_API_ALLOWED_INTERNAL_HOSTS/);
  assert.doesNotMatch(route, /\|\|\s*upstream\.protocol\s*===\s*["']http:["']/);
});
