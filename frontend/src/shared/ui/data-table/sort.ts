export type SortDirection = "ascending" | "descending";

/** The column the rows are sorted by, if any. One column at a time. */
export type SortState = { key: string; direction: SortDirection } | null;

/** What a cell sorts by. `null` is empty: it goes last in both directions. */
export type SortValue = string | number | null;

/** A header's sort button cycles: ascending, descending, then back to unsorted. */
export function nextSort(current: SortState, key: string): SortState {
  if (current?.key !== key) return { key, direction: "ascending" };
  return current.direction === "ascending" ? { key, direction: "descending" } : null;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * A sorted copy of `rows`. Numbers compare as numbers and text with a
 * natural, case-insensitive collation ("Item 2" before "Item 10"). Empty
 * values go last whichever way it's sorted, and equal values keep their
 * original order.
 */
export function sortRows<Row>(
  rows: readonly Row[],
  valueOf: (row: Row) => SortValue,
  direction: SortDirection,
): Row[] {
  const sign = direction === "ascending" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: valueOf(row) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.index - b.index;
        return a.value === null ? 1 : -1;
      }
      const order =
        typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value));
      return order === 0 ? a.index - b.index : sign * order;
    })
    .map((entry) => entry.row);
}
