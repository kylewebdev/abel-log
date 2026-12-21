import assert from "node:assert/strict";
import test from "node:test";
import { newPasswordProblem } from "../lib/password-rules";
import { sessionVersion } from "../lib/session-version";

const check = (next: string, confirmation = next) =>
  newPasswordProblem({ current: "current-password", next, confirmation });

test("a long, matching, different password is accepted", () => {
  assert.equal(check("blue lamp porch"), null);
  assert.equal(check("a".repeat(72)), null);
});

test("weak, mismatched, reused and publicly known passwords are rejected", () => {
  assert.match(check("short") ?? "", /at least 10/);
  assert.match(check("é".repeat(37)) ?? "", /too long/);
  assert.match(check("blue lamp porch", "blue lamp perch") ?? "", /do not match/);
  assert.match(check("current-password") ?? "", /different/);
  assert.match(check("916Abel99999") ?? "", /916abel/);
});

test("the session version changes with the password hash", () => {
  assert.equal(sessionVersion("a"), sessionVersion("a"));
  assert.notEqual(sessionVersion("a"), sessionVersion("b"));
});
