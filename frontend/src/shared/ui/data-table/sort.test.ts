import { describe, expect, test } from "vite-plus/test";
import { nextSort, sortRows, type SortValue } from "./sort";

describe("nextSort", () => {
  test("cycles ascending, descending, unsorted", () => {
    const asc = nextSort(null, "name");
    expect(asc).toEqual({ key: "name", direction: "ascending" });
    const desc = nextSort(asc, "name");
    expect(desc).toEqual({ key: "name", direction: "descending" });
    expect(nextSort(desc, "name")).toBeNull();
  });

  test("another column starts again at ascending", () => {
    expect(nextSort({ key: "name", direction: "descending" }, "qty")).toEqual({
      key: "qty",
      direction: "ascending",
    });
  });
});

describe("sortRows", () => {
  const sorted = (values: SortValue[], direction: "ascending" | "descending") =>
    sortRows(values, (v) => v, direction);

  test("numbers compare as numbers", () => {
    expect(sorted([10, 2, -3, 0], "ascending")).toEqual([-3, 0, 2, 10]);
    expect(sorted([10, 2, -3, 0], "descending")).toEqual([10, 2, 0, -3]);
  });

  test("text compares naturally and ignores case", () => {
    expect(sorted(["item 10", "Item 2", "apple", "Banana"], "ascending")).toEqual([
      "apple",
      "Banana",
      "Item 2",
      "item 10",
    ]);
  });

  test("empty values go last both ways", () => {
    expect(sorted([null, "b", null, "a"], "ascending")).toEqual(["a", "b", null, null]);
    expect(sorted([null, "b", null, "a"], "descending")).toEqual(["b", "a", null, null]);
  });

  test("ties keep their original order, and the input isn't changed", () => {
    const rows = [
      { id: 1, v: "x" },
      { id: 2, v: "a" },
      { id: 3, v: "x" },
    ];
    expect(sortRows(rows, (r) => r.v, "descending").map((r) => r.id)).toEqual([1, 3, 2]);
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3]);
  });
});
