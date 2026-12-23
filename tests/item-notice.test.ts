import assert from "node:assert/strict";
import test from "node:test";
import { itemNoticePath, readItemNotice } from "../lib/item-notice";

function paramsOf(path: string) {
  return Object.fromEntries(new URL(path, "http://test.invalid").searchParams);
}

test("item notices survive the trip through the redirect address", () => {
  const path = itemNoticePath("/sales/4", {
    kind: "itemArchived",
    itemId: 12,
    position: 12
  });
  assert.ok(path.startsWith("/sales/4?"));
  assert.deepEqual(readItemNotice(paramsOf(path)), {
    key: "itemArchived-12",
    message: "Item archived.",
    position: 12
  });
});

test("item notices keep existing parameters and allow no position", () => {
  const params = paramsOf(
    itemNoticePath("/sales/4?view=details", {
      kind: "itemDeleted",
      itemId: 3,
      position: null
    })
  );
  assert.equal(params.view, "details");
  assert.equal(readItemNotice(params)?.position, null);
});

test("item notices never send the user to another site", () => {
  for (const next of ["https://example.com/x", "//example.com", "/\\example.com"]) {
    const path = itemNoticePath(next, {
      kind: "itemUpdated",
      itemId: 1,
      position: null
    });
    assert.ok(path.startsWith("/sales?"), next);
  }
});

test("pages without an item action show no notice", () => {
  assert.equal(readItemNotice({ saved: "1" }), null);
});
