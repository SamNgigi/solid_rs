import { expect, test } from "vite-plus/test";
import { formatDate } from "./format-date";

test.each([
  ["2023-02-14", "14 Feb 2023"],
  ["2027-01-01", "1 Jan 2027"],
  ["2026-12-31", "31 Dec 2026"],
])("%s -> %s", (value, expected) => {
  expect(formatDate(value)).toBe(expected);
});

test.each([null, undefined, "", "14/02/2023", "2023-13-45", "2023-02-30", 20230214])(
  "%j isn't a date, so it shows nothing",
  (value) => {
    expect(formatDate(value)).toBe("");
  },
);
