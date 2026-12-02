import { createSignal, createStore, createUniqueId, flush, For, onSettled, Show } from "solid-js";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconLock from "~icons/lucide/lock";
import { dataTable } from "./data-table.recipe";
import { fromDraft, toDraft } from "./draft";
import { FieldErrors, lockReason, type Column } from "./types";

/** The dialog's starting drafts for a row; read it in an event handler. */
export function initialDrafts<Row>(row: Row, columns: readonly Column<Row>[]) {
  return Object.fromEntries(
    columns.map((c) => [c.key, toDraft(c.editor ?? "text", c.value(row))] as const),
  );
}

const styles = dataTable();

type Props<Row> = {
  row: Row;
  /** Each column's starting text, by key (see `initialDrafts`). */
  initial: Record<string, string>;
  columns: readonly Column<Row>[];
  /** The dialog's heading, e.g. "Edit Linus Okafor". */
  title: string;
  /** A cell's text as the table shows it (for locked fields). */
  textOf: (column: Column<Row>) => string;
  /** Resolve once saved; reject to stay open with the message. */
  onSave: (changes: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
};

/**
 * Edit a whole row in a modal dialog: one field per column. Editable
 * columns get the editor their cells use; locked ones show their value
 * read-only with the padlock's reason. Save sends only what changed, and
 * waits: if the save is rejected the dialog stays open, with the message
 * on the field it names (a FieldErrors) or above the buttons. Cancel and
 * Escape close it without saving.
 */
export default function EditDialog<Row>(props: Props<Row>) {
  const titleId = createUniqueId();
  const kindOf = (column: Column<Row>) => column.editor ?? "text";
  const editable = (column: Column<Row>) => !lockReason(column.editable(props.row));

  // Seeded from `initial`, a plain snapshot taken when Edit was chosen, so
  // a refresh of the rows while the dialog is open doesn't undo typing
  const [drafts, setDrafts] = createStore<Record<string, string>>((draft) => {
    Object.assign(draft, props.initial);
  }, {});
  const [errors, setErrors] = createStore<Record<string, string>>({});
  const [formError, setFormError] = createSignal<string | null>(null);
  const [saving, setSaving] = createSignal(false);
  let dialog: HTMLDialogElement | undefined;

  onSettled(() => {
    dialog?.showModal(); // focuses the first field
  });

  const close = () => {
    dialog?.close();
    props.onClose();
  };

  /** Mark fields invalid and move focus to the first of them. */
  const showErrors = (fields: Record<string, string>) => {
    setErrors(() => fields);
    flush(); // re-enable the fields (after a save) before focusing one
    const first = props.columns.find((c) => fields[c.key]);
    if (first) dialog?.querySelector<HTMLElement>(`[name="${CSS.escape(first.key)}"]`)?.focus();
  };

  const onSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    if (saving()) return;
    const changes: Record<string, unknown> = {};
    const invalid: Record<string, string> = {};
    for (const column of props.columns) {
      if (!editable(column)) continue;
      const value = fromDraft(kindOf(column), drafts[column.key]);
      if (value === undefined) invalid[column.key] = "Enter a number.";
      else if (!Object.is(value, column.value(props.row))) changes[column.key] = value;
    }
    setFormError(null);
    if (Object.keys(invalid).length > 0) return showErrors(invalid);
    setErrors(() => ({}));
    if (Object.keys(changes).length === 0) return close(); // nothing to save

    setSaving(true);
    flush(); // show "Saving…" now: a write queued when onSave's action starts would wait for it
    try {
      await props.onSave(changes);
      close();
    } catch (error) {
      setSaving(false);
      if (error instanceof FieldErrors) showErrors(error.fields);
      else setFormError(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <dialog
      ref={(node) => {
        dialog = node;
      }}
      class={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // close through props.onClose, like Cancel
        if (!saving()) close();
      }}
      onKeyDown={(e) => {
        // Keep Escape from the shell, which closes the drawer/peek on it
        if (e.key === "Escape") e.stopPropagation();
      }}
    >
      <form
        class={styles.dialog_body}
        onSubmit={onSubmit}
        aria-busy={saving() ? "true" : undefined}
      >
        <h2 id={titleId} class={styles.dialog_title}>
          {props.title}
        </h2>
        <div class={styles.fields}>
          <For each={props.columns}>
            {(column) => {
              const id = createUniqueId();
              const errorId = createUniqueId();
              const reasonId = createUniqueId();
              return (
                <div class={styles.field}>
                  <label for={id} class={styles.field_label}>
                    {column.header}
                  </label>
                  <Show
                    when={editable(column)}
                    fallback={
                      <p class={styles.field_locked}>
                        <IconLock class={icon({ size: "sm" })} aria-hidden="true" />
                        {/* Read-only, but still a labelled, focusable field */}
                        <input
                          id={id}
                          class={styles.field_static}
                          readonly
                          value={props.textOf(column)}
                          aria-describedby={reasonId}
                        />
                        <span id={reasonId} class={styles.field_reason}>
                          Locked: {lockReason(column.editable(props.row))}
                        </span>
                      </p>
                    }
                  >
                    <Show
                      when={kindOf(column) === "select"}
                      fallback={
                        <input
                          id={id}
                          name={column.key}
                          class={styles.field_control}
                          type={kindOf(column)}
                          step={kindOf(column) === "number" ? "any" : undefined}
                          value={drafts[column.key]}
                          disabled={saving()}
                          aria-invalid={errors[column.key] ? "true" : undefined}
                          aria-describedby={errors[column.key] ? errorId : undefined}
                          onInput={(e) => {
                            const value = e.currentTarget.value;
                            setDrafts((d) => {
                              d[column.key] = value;
                            });
                          }}
                        />
                      }
                    >
                      <select
                        id={id}
                        name={column.key}
                        class={styles.field_control}
                        disabled={saving()}
                        aria-invalid={errors[column.key] ? "true" : undefined}
                        aria-describedby={errors[column.key] ? errorId : undefined}
                        onChange={(e) => {
                          const value = e.currentTarget.value;
                          setDrafts((d) => {
                            d[column.key] = value;
                          });
                        }}
                      >
                        <For each={column.options?.(props.row) ?? []}>
                          {(o) => (
                            <option value={o.value} selected={o.value === drafts[column.key]}>
                              {o.label}
                            </option>
                          )}
                        </For>
                      </select>
                    </Show>
                    <Show when={errors[column.key]}>
                      {(message) => (
                        <p id={errorId} class={styles.field_error}>
                          {message()}
                        </p>
                      )}
                    </Show>
                  </Show>
                </div>
              );
            }}
          </For>
        </div>
        <Show when={formError()}>
          {(message) => (
            <p role="alert" class={styles.form_error}>
              Couldn't save: {message()}
            </p>
          )}
        </Show>
        <div class={styles.dialog_actions}>
          <button type="button" class={styles.dialog_button} disabled={saving()} onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            class={styles.dialog_button}
            data-tone="primary"
            disabled={saving()}
          >
            {saving() ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
