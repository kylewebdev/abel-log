import assert from "node:assert/strict";
import test from "node:test";
import {
  pacificToday,
  parseDateInput,
  saleDateRange,
  shortDate,
  shortPacificDate
} from "../lib/format";

test("today stays the Pacific day until midnight Pacific, winter and summer", () => {
  const winterDay = parseDateInput("2026-12-22")!.getTime();
  assert.equal(pacificToday(new Date("2026-12-23T00:30:00Z")).getTime(), winterDay);
  assert.equal(pacificToday(new Date("2026-12-23T07:59:59Z")).getTime(), winterDay);
  assert.ok(pacificToday(new Date("2026-12-23T08:00:00Z")).getTime() > winterDay);

  const summerDay = parseDateInput("2026-07-10")!.getTime();
  assert.equal(pacificToday(new Date("2026-07-11T06:59:59Z")).getTime(), summerDay);
  assert.ok(pacificToday(new Date("2026-07-11T07:00:00Z")).getTime() > summerDay);
});

test("today is right across year ends and daylight saving changes", () => {
  assert.equal(shortDate(pacificToday(new Date("2027-01-01T05:00:00Z"))), "Dec 31, 2026");
  assert.equal(shortDate(pacificToday(new Date("2026-03-09T06:30:00Z"))), "Mar 8, 2026");
  assert.equal(shortDate(pacificToday(new Date("2026-11-02T07:30:00Z"))), "Nov 1, 2026");
});

test("evening entries carry the Pacific date", () => {
  assert.equal(shortPacificDate(new Date("2026-12-23T04:15:00Z")), "Dec 22, 2026");
});

test("sale dates show the day that was typed", () => {
  const startDate = parseDateInput("2026-12-18");
  const endDate = parseDateInput("2026-12-20");
  assert.equal(startDate?.toISOString(), "2026-12-18T00:00:00.000Z");
  assert.equal(shortDate(startDate), "Dec 18, 2026");
  assert.equal(saleDateRange({ startDate, endDate }), "Dec 18, 2026 - Dec 20, 2026");
  assert.equal(shortDate(null), "Not set");
});
