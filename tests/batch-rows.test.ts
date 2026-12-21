import assert from "node:assert/strict";
import test from "node:test";
import { batchRowStatus } from "../lib/batch-rows";

const row = { description: "Lamp", price: "12.50", quantity: "1" };

test("complete batch rows are ready", () => {
  assert.equal(batchRowStatus(row), "ready");
  assert.equal(batchRowStatus({ ...row, price: "$1,200" }), "ready");
  assert.equal(batchRowStatus({ ...row, price: "0" }), "ready");
  assert.equal(batchRowStatus({ ...row, quantity: null }), "ready");
});

test("unreadable prices are flagged instead of being treated as ready", () => {
  for (const price of ["12 ea", "12/ea", "12.50.", "$", "twelve"]) {
    assert.equal(batchRowStatus({ ...row, price }), "invalidPrice", price);
  }
});

test("blank, incomplete and bad-quantity rows are distinguished", () => {
  assert.equal(batchRowStatus({ description: " ", price: "", quantity: "1" }), "empty");
  assert.equal(batchRowStatus({ ...row, price: " " }), "incomplete");
  assert.equal(batchRowStatus({ ...row, description: "" }), "incomplete");
  assert.equal(batchRowStatus({ ...row, quantity: "0" }), "invalidQuantity");
});
