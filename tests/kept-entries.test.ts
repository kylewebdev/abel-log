import assert from "node:assert/strict";
import test from "node:test";
import { batchRowStatus, parseSavedBatchRows } from "../lib/batch-rows";
import { dollarsToCents } from "../lib/format";

test("mistyped prices are rejected instead of being guessed at", () => {
  for (const value of ["12..5", "12.5.0", "abc", "", " "]) {
    assert.equal(dollarsToCents(value), null, value);
  }
  assert.equal(dollarsToCents("$1,250.50"), 125050);
});

test("prices too large to store are rejected before the save fails", () => {
  assert.equal(dollarsToCents("21474836.47"), 2147483647);
  assert.equal(dollarsToCents("21474836.48"), null);
  assert.equal(
    batchRowStatus({ description: "Desk", price: "99999999999", quantity: "1" }),
    "invalidPrice"
  );
});

test("unsaved batch rows come back as typed, including mistakes", () => {
  const rows = [
    { description: "Desk", price: "12..5", quantity: "2" },
    { description: "", price: "", quantity: "1" }
  ];
  assert.deepEqual(
    parseSavedBatchRows(JSON.stringify(rows.map((row, id) => ({ id, ...row })))),
    rows
  );
});

test("unusable saved batch rows are ignored", () => {
  for (const json of [null, "", "{", "[]", "{}", "[null]", '[{"description":"Desk"}]']) {
    assert.equal(parseSavedBatchRows(json), null, String(json));
  }
});
