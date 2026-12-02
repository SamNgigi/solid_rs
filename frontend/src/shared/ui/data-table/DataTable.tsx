import {
  action,
  createMemo,
  createOptimisticStore,
  createSignal,
  createUniqueId,
  flush,
  For,
  onCleanup,
  Show,
  snapshot,
} from "solid-js";
import { css } from "@/styled-system/css";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconChevronDown from "~icons/lucide/chevron-down";
import IconLock from "~icons/lucide/lock";
import IconPencil from "~icons/lucide/pencil";
import IconSquarePen from "~icons/lucide/square-pen";
import IconTrash from "~icons/lucide/trash";
import IconUndo from "~icons/lucide/undo-2";
import IconX from "~icons/lucide/x";
import CellEditor, { type CommitReason } from "./CellEditor";
import ConfirmDelete from "./ConfirmDelete";
import EditDialog, { initialDrafts } from "./EditDialog";
import HeaderCell from "./HeaderCell";
import { createRowMenu, RowMenu, type MenuItem } from "./RowMenu";
import { createCellTooltip } from "./cell-tooltip";
import { createColumnLayout } from "./column-layout";
import { dataTable } from "./data-table.recipe";
import { nextSort, sortRows, type SortState, type SortValue } from "./sort";
import { toText } from "./to-text";
import {
  lockReason,
  type Column,
  type Editability,
  type RowSaveHandler,
  type SaveHandler,
} from "./types";

const styles = dataTable();
const srOnly = css({ srOnly: true });
const cellIcon = `${icon({ size: "sm" })} ${styles.icon}`;
/** The row actions column's key in the column layout (no column can have it). */
const ACTIONS = "\u0000actions";

type Props<Row> = {
  rows: readonly Row[];
  columns: readonly Column<Row>[];
  rowKey: (row: Row) => string;
  onSave: SaveHandler<Row>;
  /** Accessible name for the table (a visually hidden caption). */
  label: string;
  /** Names a row in messages and labels, e.g. the member's name. Default: its key. */
  rowLabel?: (row: Row) => string;
  /**
   * Save a row from its Edit dialog (the row menu's "Edit"). Without it,
   * the menu has no Edit item.
   */
  onSaveRow?: RowSaveHandler<Row>;
  /** Whether Edit is offered for a row. Default: when any of its cells is editable. */
  canEdit?: (row: Row) => Editability;
  /**
   * Delete a row (the row menu's "Delete", after a confirm dialog). The row
   * disappears at once; resolve once `rows` no longer holds it, or reject
   * to bring it back with the error's message. Without it, no Delete item.
   */
  onDelete?: (row: Row) => Promise<unknown>;
  /** Whether Delete is offered for a row. Default: always. */
  canDelete?: (row: Row) => Editability;
  /**
   * Undo a delete: gets a plain copy of the row as it was. Resolve once
   * `rows` holds it again. Without it, the confirm dialog says a delete
   * can't be undone and there's no Undo button.
   */
  onRestore?: (row: Row) => Promise<unknown>;
};

/** An error message for the alert; `cell` marks a cell, "" none (a row's delete). */
type Failure = { cell: string; message: string };

/** What the status message above the table says about a delete. */
type Notice<Row> =
  | { kind: "deleting" | "restored"; key: string; label: string }
  | { kind: "deleted"; key: string; label: string; row: Row; index: number };

/** An error's message as a sentence. */
function sentence(error: unknown): string {
  const reason = error instanceof Error ? error.message : String(error);
  return /[.!?]$/.test(reason) ? reason : `${reason}.`;
}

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
  let noticeEl: HTMLElement | undefined;
  const cellId = (rowKey: string, column: Column<Row>) => `${rowKey}\u0000${column.key}`;

  // The cell being edited, and the trigger to return focus to afterwards
  const [editing, setEditing] = createSignal<string | null>(null);
  const triggers = new Map<string, HTMLButtonElement>();

  // Guesses shown while a save is in flight. They revert when its action
  // settles: onto the new `rows` after a success, the old ones after a failure.
  const [pending, setPending] = createOptimisticStore<{
    values: Record<string, { value: unknown }>;
    saving: Record<string, boolean>;
    /** Rows on their way out, by row key: hidden until the delete settles. */
    deleted: Record<string, boolean>;
    /** Rows on their way back (Undo), by row key: shown where they were. */
    restoring: Record<string, { row: Row; index: number }>;
  }>({ values: {}, saving: {}, deleted: {}, restoring: {} });

  const [failure, setFailure] = createSignal<Failure | null>(null);

  const save = action(function* (cell: string, row: Row, column: Column<Row>, value: unknown) {
    setPending((d) => {
      d.values[cell] = { value };
      d.saving[cell] = true;
    });
    yield props.onSave(row, column, value);
  });

  const remove = action(function* (key: string, row: Row) {
    setPending((d) => {
      d.deleted[key] = true;
    });
    yield props.onDelete!(row);
  });

  // The Edit dialog's save: the changed cells show their new values (busy)
  // at once, like a cell save, and the dialog waits for this to settle, so
  // it closes onto rows that hold the new values
  const saveRow = action(function* (key: string, row: Row, changes: Record<string, unknown>) {
    setPending((d) => {
      for (const [columnKey, value] of Object.entries(changes)) {
        const cell = `${key}\u0000${columnKey}`;
        d.values[cell] = { value };
        d.saving[cell] = true;
      }
    });
    yield props.onSaveRow!(row, changes);
  });

  // Undo: the row is back in the view at once, where it was, and the
  // message says "Restoring…" until `rows` holds it again (or it fails and
  // the row goes again). An action, so a refresh fired inside onRestore
  // lands before it settles.
  const restore = action(function* (key: string, row: Row, index: number) {
    setPending((d) => {
      d.restoring[key] = { row, index };
    });
    yield props.onRestore!(row);
  });

  const tooltip = createCellTooltip();
  const layout = createColumnLayout();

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

  // Row actions: a chevron at the end of each row opens a menu
  const hasActions = () => props.onSaveRow !== undefined || props.onDelete !== undefined;
  const menu = createRowMenu();
  const rowButtons = new Map<string, HTMLButtonElement>();
  const rowByKey = (key: string) => props.rows.find((r) => props.rowKey(r) === key);
  const labelOf = (row: Row) => props.rowLabel?.(row) ?? props.rowKey(row);
  const canEdit = (row: Row): Editability => {
    if (props.canEdit) return props.canEdit(row);
    return props.columns.some((c) => c.editable(row) === true)
      ? true
      : { locked: "Nothing in this row can be edited" };
  };

  // The row in the Edit dialog, with the dialog's starting drafts (plain
  // data, read when Edit was chosen)
  const [editTarget, setEditTarget] = createSignal<{
    key: string;
    initial: Record<string, string>;
  } | null>(null);
  const closeEdit = (key: string) => {
    setEditTarget(null);
    flush();
    rowButtons.get(key)?.focus(); // back to the row's chevron
  };

  // Delete: confirm, hide the row at once, then offer Undo above the table
  const [confirming, setConfirming] = createSignal<{ key: string; label: string } | null>(null);
  const [notice, setNotice] = createSignal<Notice<Row> | null>(null);

  const cancelDelete = (key: string) => {
    setConfirming(null);
    flush();
    rowButtons.get(key)?.focus();
  };

  const confirmDelete = (key: string) => {
    setConfirming(null);
    const row = rowByKey(key);
    if (row === undefined) return;
    const label = labelOf(row);
    const copy = structuredClone(snapshot(row)) as Row; // for Undo
    const index = props.rows.indexOf(row);
    setNotice({ kind: "deleting", key, label });
    flush();
    noticeEl?.focus(); // the row, and its chevron, are going
    remove(key, row).then(
      () => setNotice({ kind: "deleted", key, label, row: copy, index }),
      (error: unknown) => {
        setNotice(null);
        setFailure({
          cell: "",
          message: `Couldn't delete ${label}: ${sentence(error)} It's back in the table.`,
        });
      },
    );
  };

  const undo = () => {
    const current = notice();
    if (current?.kind !== "deleted" || !props.onRestore) return;
    const { key, label } = current;
    restore(key, current.row, current.index).then(
      () => {
        setNotice({ kind: "restored", key, label });
        flush();
        rowButtons.get(key)?.focus(); // the row is back; so is its chevron
      },
      (error: unknown) => {
        setNotice(null);
        setFailure({ cell: "", message: `Couldn't restore ${label}: ${sentence(error)}` });
      },
    );
  };

  const menuItems = (): MenuItem[] => {
    const key = menu.openKey();
    const row = key === undefined ? undefined : rowByKey(key);
    if (key === undefined || row === undefined) return [];
    const items: MenuItem[] = [];
    if (props.onSaveRow) {
      items.push({
        id: "edit",
        label: "Edit",
        Icon: IconSquarePen,
        state: canEdit(row),
        run: () => setEditTarget({ key, initial: initialDrafts(row, props.columns) }),
      });
    }
    if (props.onDelete) {
      items.push({
        id: "delete",
        label: "Delete",
        Icon: IconTrash,
        tone: "danger",
        state: props.canDelete ? props.canDelete(row) : true,
        run: () => setConfirming({ key, label: labelOf(row) }),
      });
    }
    return items;
  };
  const menuLabel = () => {
    const key = menu.openKey();
    const row = key === undefined ? undefined : rowByKey(key);
    return row === undefined ? "Row actions" : `Actions for ${labelOf(row)}`;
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
    const rows = props.rows.filter((row) => !pending.deleted[props.rowKey(row)]);
    for (const [key, back] of Object.entries(pending.restoring)) {
      if (!rows.some((row) => props.rowKey(row) === key)) {
        rows.splice(Math.min(back.index, rows.length), 0, back.row);
      }
    }
    if (!current || !column) return rows;
    return sortRows(rows, (row) => sortValueOf(row, column), current.direction);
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
      setFailure({
        cell,
        message: `Couldn't save ${what}: ${sentence(error)} The previous value is back.`,
      });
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
      {/* Deletes and their Undo; polite, and focused when a delete starts */}
      <div
        role="status"
        tabindex="-1"
        class={styles.notice}
        ref={(node) => {
          noticeEl = node;
        }}
      >
        <Show when={notice()}>
          {(n) => (
            <>
              <span class={styles.alert_text}>
                {
                  {
                    deleting: `Deleting ${n().label}…`,
                    deleted: pending.restoring[n().key]
                      ? `Restoring ${n().label}…`
                      : `Deleted ${n().label}.`,
                    restored: `Restored ${n().label}.`,
                  }[n().kind]
                }
              </span>
              <Show when={n().kind === "deleted" && !pending.restoring[n().key] && props.onRestore}>
                <button type="button" class={styles.notice_action} onClick={undo}>
                  <IconUndo class={icon({ size: "sm" })} aria-hidden="true" />
                  Undo
                </button>
              </Show>
              <Show
                when={
                  (n().kind === "deleted" && !pending.restoring[n().key]) || n().kind === "restored"
                }
              >
                <button
                  type="button"
                  class={styles.alert_dismiss}
                  aria-label="Dismiss message"
                  onClick={() => setNotice(null)}
                >
                  <IconX class={icon({ size: "sm" })} aria-hidden="true" />
                </button>
              </Show>
            </>
          )}
        </Show>
      </div>

      <div class={styles.scroller}>
        <table
          class={styles.table}
          style={
            layout.fixed()
              ? { "table-layout": "fixed", width: `${layout.tableWidth()}px` }
              : undefined
          }
        >
          <caption class={srOnly}>{props.label}</caption>
          <colgroup>
            <For each={props.columns}>
              {(column) => (
                <col
                  style={layout.fixed() ? { width: `${layout.widthOf(column.key)}px` } : undefined}
                />
              )}
            </For>
            <Show when={hasActions()}>
              <col style={layout.fixed() ? { width: `${layout.widthOf(ACTIONS)}px` } : undefined} />
            </Show>
          </colgroup>
          <thead>
            <tr>
              <For each={props.columns}>
                {(column) => (
                  <HeaderCell
                    columnKey={column.key}
                    header={column.header}
                    align={alignOf(column)}
                    sort={ariaSort(column)}
                    onSort={() => setSort((current) => nextSort(current, column.key))}
                    layout={layout}
                  />
                )}
              </For>
              <Show when={hasActions()}>
                <th
                  scope="col"
                  ref={layout.register(ACTIONS)}
                  class={[styles.head_cell, styles.actions_head]}
                >
                  <span class={srOnly}>Actions</span>
                </th>
              </Show>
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
                        <td
                          class={styles.cell}
                          data-collapsed={layout.isCollapsed(column.key) ? "" : undefined}
                        >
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
                  <Show when={hasActions()}>
                    <td class={styles.actions_cell}>
                      <RowButton
                        menu={menu}
                        rowKey={props.rowKey(row())}
                        label={`Actions for ${labelOf(row())}`}
                        register={(key, el) => rowButtons.set(key, el)}
                        unregister={(key) => rowButtons.delete(key)}
                      />
                    </td>
                  </Show>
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
      <Show when={hasActions()}>
        <RowMenu menu={menu} label={menuLabel()} items={menuItems()} />
      </Show>
      <Show when={confirming()}>
        {(target) => (
          <ConfirmDelete
            label={target().label}
            undoable={props.onRestore !== undefined}
            onConfirm={() => confirmDelete(target().key)}
            onCancel={() => cancelDelete(target().key)}
          />
        )}
      </Show>
      <Show when={editTarget()}>
        {(target) => (
          <EditDialog
            row={rowByKey(target().key) as Row}
            initial={target().initial}
            columns={props.columns}
            title={`Edit ${labelOf(rowByKey(target().key) as Row)}`}
            textOf={(column) => {
              const row = rowByKey(target().key) as Row;
              return textOf(column.value(row), row, column);
            }}
            onSave={(changes) => saveRow(target().key, rowByKey(target().key) as Row, changes)}
            onClose={() => closeEdit(target().key)}
          />
        )}
      </Show>
    </div>
  );
}

/** A row's chevron: opens the row menu. */
function RowButton(props: {
  menu: ReturnType<typeof createRowMenu>;
  rowKey: string;
  label: string;
  register: (key: string, el: HTMLButtonElement) => void;
  unregister: (key: string) => void;
}) {
  const handlers = () => props.menu.button(props.rowKey);
  let registered: string | undefined;
  onCleanup(() => {
    if (registered !== undefined) props.unregister(registered);
  });
  return (
    <button
      type="button"
      ref={(el) => {
        registered = props.rowKey;
        props.register(registered, el);
      }}
      class={styles.row_button}
      aria-label={props.label}
      aria-haspopup="menu"
      aria-controls={props.menu.id}
      aria-expanded={props.menu.openKey() === props.rowKey ? "true" : "false"}
      onClick={(e) => handlers().onClick(e)}
      onKeyDown={(e) => handlers().onKeyDown(e)}
      onPointerEnter={(e) => handlers().onPointerEnter(e)}
      onPointerLeave={() => handlers().onPointerLeave()}
    >
      <IconChevronDown class={icon({ size: "sm" })} aria-hidden="true" />
    </button>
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
