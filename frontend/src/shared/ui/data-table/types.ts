import type { SortValue } from "./sort";

/** A cell is either editable, or locked with a reason shown beside the padlock. */
export type Editability = true | { locked: string };

export type EditorKind = "text" | "number" | "select" | "date";

export type Option = { value: string; label: string };

export type Column<Row> = {
  /** Unique within the table; also what onSave uses to tell columns apart. */
  key: string;
  header: string;
  /** The cell's raw value. */
  value: (row: Row) => unknown;
  /**
   * Text to show. Defaults: the option label for select columns, else the
   * value as a string (empty for null/undefined).
   */
  format?: (value: unknown, row: Row) => string;
  /** How an editable cell is edited. Default "text". */
  editor?: EditorKind;
  /** The choices for a "select" editor. */
  options?: (row: Row) => Option[];
  /** Every cell is editable or locked; see `locked()` for always-locked columns. */
  editable: (row: Row) => Editability;
  /** Default "end" for number editors, else "start". */
  align?: "start" | "end";
  /**
   * What the column sorts by. Default: a number as itself, a date editor's
   * `YYYY-MM-DD`, anything else as the text the cell shows; empty is null.
   * Set it when the text doesn't sort right (a formatted date, say).
   */
  sortValue?: (row: Row) => SortValue;
};

/**
 * Persist one cell. Resolve once `rows` holds the new value (write the
 * slice's data, or refresh it); reject to roll the cell back, with the
 * error's message shown to the user.
 */
export type SaveHandler<Row> = (row: Row, column: Column<Row>, value: unknown) => Promise<unknown>;

/** `editable` for a column whose cells are always locked. */
export const locked = (reason: string) => (): Editability => ({ locked: reason });

/** `editable` for a column whose cells are always editable. */
export const always = (): Editability => true;

/** The lock reason, or undefined when the cell is editable. */
export const lockReason = (e: Editability): string | undefined =>
  e === true ? undefined : e.locked;

/**
 * Persist several fields of one row, from the Edit dialog. `changes` maps
 * column keys to new values (only the ones that changed), typed as onSave
 * gets them. Resolve once `rows` holds them; reject to keep the dialog
 * open with the message, or with a `FieldErrors` to mark the fields.
 */
export type RowSaveHandler<Row> = (row: Row, changes: Record<string, unknown>) => Promise<unknown>;

/** A rejected row save whose messages belong to fields (by column key). */
export class FieldErrors extends Error {
  readonly fields: Record<string, string>;
  constructor(fields: Record<string, string>) {
    super(Object.values(fields)[0] ?? "Some fields need another look.");
    this.name = "FieldErrors";
    this.fields = fields;
  }
}

/**
 * Check every change with a per-field check (the same one a cell save
 * uses) and merge what it returns. A field whose check throws is recorded;
 * if any did, throws one `FieldErrors` naming them all.
 *
 * ```ts
 * onSaveRow={(m, changes) => saveMember(m.id, checkFields(changes, (f, v) => memberChange(m, f, v, me)))}
 * ```
 */
export function checkFields<Out extends object>(
  changes: Record<string, unknown>,
  check: (field: string, value: unknown) => Out,
): Out {
  const merged = {} as Out;
  const errors: Record<string, string> = {};
  for (const [field, value] of Object.entries(changes)) {
    try {
      Object.assign(merged, check(field, value));
    } catch (error) {
      errors[field] = error instanceof Error ? error.message : String(error);
    }
  }
  if (Object.keys(errors).length > 0) throw new FieldErrors(errors);
  return merged;
}
