import {
  action,
  createMemo,
  createOptimisticStore,
  createSignal,
  createUniqueId,
  flush,
  For,
  Match,
  onCleanup,
  Show,
  Switch,
} from "solid-js";
import { css } from "@/styled-system/css";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconArrowDown from "~icons/lucide/arrow-down";
import IconArrowUp from "~icons/lucide/arrow-up";
import IconArrowUpDown from "~icons/lucide/arrow-up-down";
import IconLock from "~icons/lucide/lock";
import IconPencil from "~icons/lucide/pencil";
import IconX from "~icons/lucide/x";
import CellEditor, { type CommitReason } from "./CellEditor";
import { createCellTooltip } from "./cell-tooltip";
import { dataTable } from "./data-table.recipe";
import { nextSort, sortRows, type SortState, type SortValue } from "./sort";
import { toText } from "./to-text";
import { lockReason, type Column, type SaveHandler } from "./types";

const styles = dataTable();
const srOnly = css({ srOnly: true });
const cellIcon = `${icon({ size: "sm" })} ${styles.icon}`;
const headIcon = css({ boxSize: "3.5" });

type Props<Row> = {
  rows: readonly Row[];
  columns: readonly Column<Row>[];
  rowKey: (row: Row) => string;
  onSave: SaveHandler<Row>;
  /** Accessible name for the table (a visually hidden caption). */
  label: string;
  /** Names a row in error messages, e.g. the member's name. */
  rowLabel?: (row: Row) => string;
};

type Failure = { cell: string; message: string };

/**
 * An editable table. Each cell is a button: an editable one shows a pencil
 * on hover or keyboard focus, and Enter, F2 or a click swaps in its editor;
 * a locked one shows a padlock and its reason instead. Saves show at once
 * and roll back, with a message, if `onSave` rejects.
 *
 * Plain `<table>`, Tab moves between cells (no arrow-key grid navigation).
 */
export default function DataTable<Row>(props: Props<Row>) {
  const ids = { hint: createUniqueId(), alert: createUniqueId() };
  const cellId = (rowKey: string, column: Column<Row>) => `${rowKey}\u0000${column.key}`;

  // The cell being edited, and the trigger to return focus to afterwards
  const [editing, setEditing] = createSignal<string | null>(null);
  const triggers = new Map<string, HTMLButtonElement>();

  // Guesses shown while a save is in flight. They revert when its action
  // settles: onto the new `rows` after a success, the old ones after a failure.
  const [pending, setPending] = createOptimisticStore<{
    values: Record<string, { value: unknown }>;
    saving: Record<string, boolean>;
  }>({ values: {}, saving: {} });

  const [failure, setFailure] = createSignal<Failure | null>(null);

  const save = action(function* (cell: string, row: Row, column: Column<Row>, value: unknown) {
    setPending((d) => {
      d.values[cell] = { value };
      d.saving[cell] = true;
    });
    yield props.onSave(row, column, value);
  });

  const tooltip = createCellTooltip();

  const valueOf = (cell: string, row: Row, column: Column<Row>) => {
    const guess = pending.values[cell];
    return guess ? guess.value : column.value(row);
  };

  const textOf = (value: unknown, row: Row, column: Column<Row>) => {
    if (column.format) return column.format(value, row);
    if (column.options) {
      const option = column.options(row).find((o) => o.value === value);
      if (option) return option.label;
    }
    return toText(value);
  };

  const alignOf = (column: Column<Row>) =>
    column.align ?? (column.editor === "number" ? "end" : "start");

  // Sorting is the table's own view: `rows` keeps its order. Saved values
  // (not guesses) decide the order, so a row doesn't jump while it saves.
  const [sort, setSort] = createSignal<SortState>(null);
  const sortValueOf = (row: Row, column: Column<Row>): SortValue => {
    if (column.sortValue) return column.sortValue(row);
    const value = column.value(row);
    if (value == null || value === "") return null;
    if (typeof value === "number") return value;
    if (column.editor === "date") return toText(value);
    return textOf(value, row, column) || null;
  };
  const view = createMemo(() => {
    const current = sort();
    const column = current && props.columns.find((c) => c.key === current.key);
    if (!current || !column) return props.rows;
    return sortRows(props.rows, (row) => sortValueOf(row, column), current.direction);
  });
  const ariaSort = (column: Column<Row>) => {
    const current = sort();
    return current?.key === column.key ? current.direction : undefined;
  };

  const start = (cell: string) => {
    if (pending.saving[cell]) return; // one save per cell at a time
    tooltip.hide();
    setEditing(cell);
  };

  /**
   * Close the editor and apply that now. The flush matters before a save:
   * a write still queued when an action starts joins its transaction, and
   * the editor would stay open until the server answered.
   */
  const finish = (cell: string, refocus: boolean) => {
    setEditing(null);
    if (failure()?.cell === cell) setFailure(null); // a new attempt replaces the old error
    flush();
    if (refocus) triggers.get(cell)?.focus(); // the trigger is back in place of the editor
  };

  const commit = (
    cell: string,
    row: Row,
    column: Column<Row>,
    value: unknown,
    how: CommitReason,
  ) => {
    finish(cell, how !== "blur");
    if (Object.is(value, column.value(row))) return; // unchanged
    save(cell, row, column, value).catch((error: unknown) => {
      const what = props.rowLabel ? `${column.header} for ${props.rowLabel(row)}` : column.header;
      let reason = error instanceof Error ? error.message : String(error);
      if (!/[.!?]$/.test(reason)) reason += ".";
      setFailure({ cell, message: `Couldn't save ${what}: ${reason} The previous value is back.` });
    });
  };

  return (
    <div class={styles.root}>
      <div role="alert" id={ids.alert} class={styles.alert}>
        <Show when={failure()}>
          {(f) => (
            <>
              <span class={styles.alert_text}>{f().message}</span>
              <button
                type="button"
                class={styles.alert_dismiss}
                aria-label="Dismiss"
                onClick={() => setFailure(null)}
              >
                <IconX class={icon({ size: "sm" })} aria-hidden="true" />
              </button>
            </>
          )}
        </Show>
      </div>

      <div class={styles.scroller}>
        <table class={styles.table}>
          <caption class={srOnly}>{props.label}</caption>
          <thead>
            <tr>
              <For each={props.columns}>
                {(column) => {
                  // Named by its label alone: the buttons' labels would
                  // otherwise be read out with every cell in the column
                  const labelId = createUniqueId();
                  return (
                    <th
                      scope="col"
                      class={styles.head_cell}
                      data-align={alignOf(column)}
                      aria-sort={ariaSort(column)}
                      aria-labelledby={labelId}
                    >
                      <div class={styles.head_inner}>
                        <span id={labelId} class={styles.head_label}>
                          {column.header}
                        </span>
                        <button
                          type="button"
                          class={styles.head_button}
                          aria-label={`Sort by ${column.header}`}
                          data-active={ariaSort(column) ? "" : undefined}
                          onClick={() => setSort((current) => nextSort(current, column.key))}
                        >
                          <Switch
                            fallback={<IconArrowUpDown class={headIcon} aria-hidden="true" />}
                          >
                            <Match when={ariaSort(column) === "ascending"}>
                              <IconArrowUp class={headIcon} aria-hidden="true" />
                            </Match>
                            <Match when={ariaSort(column) === "descending"}>
                              <IconArrowDown class={headIcon} aria-hidden="true" />
                            </Match>
                          </Switch>
                        </button>
                      </div>
                    </th>
                  );
                }}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={view()} keyed={(row) => props.rowKey(row)}>
              {(row) => (
                <tr>
                  <For each={props.columns}>
                    {(column) => {
                      const cell = createMemo(() => cellId(props.rowKey(row()), column));
                      const reason = createMemo(() => lockReason(column.editable(row())));
                      const reasonId = createUniqueId();
                      let triggerKey: string | undefined;
                      onCleanup(() => {
                        if (triggerKey) triggers.delete(triggerKey);
                      });

                      return (
                        <td class={styles.cell}>
                          <Show
                            when={editing() === cell()}
                            fallback={
                              <>
                                <button
                                  type="button"
                                  ref={(el) => {
                                    triggerKey = cell();
                                    triggers.set(triggerKey, el);
                                  }}
                                  class={["group", styles.trigger]}
                                  data-state={reason() ? "locked" : "editable"}
                                  data-align={alignOf(column)}
                                  data-error={failure()?.cell === cell() ? "" : undefined}
                                  aria-disabled={reason() ? "true" : undefined}
                                  aria-busy={pending.saving[cell()] ? "true" : undefined}
                                  aria-describedby={[
                                    reason() ? reasonId : ids.hint,
                                    failure()?.cell === cell() ? ids.alert : undefined,
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                  onClick={() => {
                                    if (!reason()) start(cell());
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "F2" && !reason()) {
                                      e.preventDefault();
                                      start(cell());
                                    }
                                  }}
                                  onPointerEnter={(e) => {
                                    const r = reason();
                                    if (r) tooltip.onPointerEnter(e, r);
                                  }}
                                  onPointerLeave={(e) => {
                                    if (reason()) tooltip.onPointerLeave(e);
                                  }}
                                  onFocus={(e) => {
                                    const r = reason();
                                    if (r) tooltip.onFocus(e, r);
                                  }}
                                  onBlur={(e) => {
                                    if (reason()) tooltip.onBlur(e);
                                  }}
                                >
                                  <CellText
                                    text={textOf(valueOf(cell(), row(), column), row(), column)}
                                  />
                                  <Show
                                    when={!pending.saving[cell()]}
                                    fallback={<span class={styles.spinner} aria-hidden="true" />}
                                  >
                                    <Show
                                      when={reason()}
                                      fallback={<IconPencil class={cellIcon} aria-hidden="true" />}
                                    >
                                      <IconLock class={cellIcon} aria-hidden="true" />
                                    </Show>
                                  </Show>
                                </button>
                                <Show when={reason()}>
                                  {(r) => (
                                    <span id={reasonId} class={srOnly}>
                                      Locked: {r()}
                                    </span>
                                  )}
                                </Show>
                              </>
                            }
                          >
                            <CellEditor
                              kind={column.editor ?? "text"}
                              initial={valueOf(cell(), row(), column)}
                              options={column.options?.(row()) ?? []}
                              label={column.header}
                              class={styles.editor}
                              align={alignOf(column)}
                              onCommit={(value, how) => commit(cell(), row(), column, value, how)}
                              onCancel={() => finish(cell(), true)}
                            />
                          </Show>
                        </td>
                      );
                    }}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>

      <span id={ids.hint} class={srOnly}>
        Press Enter to edit.
      </span>
      <div
        popover="manual"
        aria-hidden="true"
        class={styles.tooltip}
        ref={tooltip.tooltip.ref}
        onPointerEnter={tooltip.tooltip.onPointerEnter}
        onPointerLeave={tooltip.tooltip.onPointerLeave}
      >
        {tooltip.text()}
      </div>
    </div>
  );
}

/** The cell's text; an empty value shows a dash and reads as "Empty". */
function CellText(props: { text: string }) {
  return (
    <span class={styles.value}>
      <Show
        when={props.text !== ""}
        fallback={
          <>
            <span aria-hidden="true">—</span>
            <span class={srOnly}>Empty</span>
          </>
        }
      >
        {props.text}
      </Show>
    </span>
  );
}
