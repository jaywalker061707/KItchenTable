import { test } from "node:test";
import assert from "node:assert/strict";
import { isISODate, weekAnchor, parseISODate, formatISODate } from "../src/lib/dates.ts";

test("isISODate accepts real dates only", () => {
  assert.equal(isISODate("2026-11-29"), true);
  assert.equal(isISODate("2024-02-29"), true);
  assert.equal(isISODate("2026-02-29"), false);
  assert.equal(isISODate("2026-13-45"), false);
  assert.equal(isISODate("garbage"), false);
  assert.equal(isISODate(undefined), false);
});

test("weekAnchor lands on the Saturday on or before the date", () => {
  const anchor = (d: string) => formatISODate(weekAnchor(parseISODate(d)));
  assert.equal(anchor("2026-11-28"), "2026-11-28"); // Saturday
  assert.equal(anchor("2026-11-29"), "2026-11-28"); // Sunday
  assert.equal(anchor("2026-12-04"), "2026-11-28"); // Friday
});
