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
