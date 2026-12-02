import { createUniqueId, onSettled } from "solid-js";
import { dataTable } from "./data-table.recipe";

const styles = dataTable();

/**
 * "Delete {label}?" in a modal alert dialog. Cancel has focus to start
 * with, so Enter on its own never deletes. Escape cancels.
 */
export default function ConfirmDelete(props: {
  label: string;
  /** Whether the table can undo it (it has onRestore). */
  undoable: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = createUniqueId();
  const bodyId = createUniqueId();
  let dialog: HTMLDialogElement | undefined;
  let cancel: HTMLButtonElement | undefined;

  onSettled(() => {
    dialog?.showModal();
    cancel?.focus();
  });

  const close = (then: () => void) => {
    dialog?.close();
    then();
  };

  return (
    <dialog
      ref={(node) => {
        dialog = node;
      }}
      role="alertdialog"
      class={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        close(props.onCancel);
      }}
      onKeyDown={(e) => {
        // Keep Escape from the shell, which closes the drawer/peek on it
        if (e.key === "Escape") e.stopPropagation();
      }}
    >
      <div class={styles.dialog_body}>
        <h2 id={titleId} class={styles.dialog_title}>
          Delete {props.label}?
        </h2>
        <p id={bodyId} class={styles.dialog_text}>
          {props.undoable
            ? "You can undo this from the message above the table."
            : "This can't be undone."}
        </p>
        <div class={styles.dialog_actions}>
          <button
            type="button"
            ref={(node) => {
              cancel = node;
            }}
            class={styles.dialog_button}
            onClick={() => close(props.onCancel)}
          >
            Cancel
          </button>
          <button
            type="button"
            class={styles.dialog_button}
            data-tone="danger"
            onClick={() => close(props.onConfirm)}
          >
            Delete
          </button>
        </div>
      </div>
    </dialog>
  );
}
