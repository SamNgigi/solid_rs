const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

/**
 * A `YYYY-MM-DD` date for display: `2023-02-14` -> `14 Feb 2023`. Read as
 * UTC, so it never shifts a day. Anything else (null, empty, not a date)
 * gives "", which a DataTable cell shows as a dash.
 */
export function formatDate(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  // A day past the month's end (2023-02-30) rolls over instead of failing
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "";
  return dateFormat.format(date);
}
