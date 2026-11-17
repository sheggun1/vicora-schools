const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const backend = fs.readFileSync(
  path.join(__dirname, "../backend/apps-script/Code.gs"),
  "utf8"
);
const start = backend.indexOf("const FEATURE_STATES");
const end = backend.indexOf("function requireTenantMatch_", start);
assert.notEqual(start, -1, "Feature policy block must exist in combined Code.gs");
assert.notEqual(end, -1, "Feature policy block terminator must exist in combined Code.gs");
const source = backend.slice(start, end);
const context = {};
vm.runInNewContext(source + "\nthis.evaluateFeatureAccess = evaluateFeatureAccess_;", context);
const evaluate = context.evaluateFeatureAccess;
const principal = { userId: "user-1", schoolId: "school-1", sessionValidated: true };
const feature = { implementation_status: "AVAILABLE", platform_enabled: true };
const now = new Date("2026-11-17T12:00:00.000Z");

test("active plan entitlement grants an available feature", () => {
  assert.equal(evaluate(principal, feature, { status: "ACTIVE" }, true, null, now).allowed, true);
});

test("explicit school disable overrides plan entitlement", () => {
  assert.equal(evaluate(principal, feature, { status: "ACTIVE" }, true, { enabled: false }, now).allowed, false);
});

test("Super Admin grant can override missing plan entitlement", () => {
  assert.equal(evaluate(principal, feature, { status: "ACTIVE" }, false,
    { enabled: true, source: "SUPER_ADMIN_GRANT" }, now).allowed, true);
});

test("expired trial blocks feature access", () => {
  assert.equal(evaluate(principal, feature,
    { status: "TRIAL", trial_ends_at: "2026-11-16T12:00:00.000Z" }, true, null, now).allowed, false);
});

test("trial without a valid expiry fails closed", () => {
  assert.equal(evaluate(principal, feature,
    { status: "TRIAL", trial_ends_at: "not-a-date" }, true, null, now).allowed, false);
});

test("payment due remains eligible only within its grace period", () => {
  assert.equal(evaluate(principal, feature,
    { status: "PAYMENT_DUE", grace_ends_at: "2026-11-18T12:00:00.000Z" }, true, null, now).allowed, true);
  assert.equal(evaluate(principal, feature,
    { status: "PAYMENT_DUE", grace_ends_at: "2026-11-16T12:00:00.000Z" }, true, null, now).allowed, false);
});

test("planned or platform-disabled features are denied", () => {
  assert.equal(evaluate(principal, { implementation_status: "PLANNED", platform_enabled: true },
    { status: "ACTIVE" }, true, null, now).allowed, false);
  assert.equal(evaluate(principal, { implementation_status: "AVAILABLE", platform_enabled: false },
    { status: "ACTIVE" }, true, null, now).allowed, false);
});

test("invalid principal is denied", () => {
  assert.equal(evaluate({ userId: "user-1", schoolId: "school-1" }, feature,
    { status: "ACTIVE" }, true, null, now).allowed, false);
});
