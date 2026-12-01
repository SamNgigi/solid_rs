import { createSignal, For, onSettled, Show } from "solid-js";
import { toText } from "./to-text";
import type { EditorKind, Option } from "./types";

export type CommitReason = "enter" | "blur" | "pick";

type Props = {
  kind: EditorKind;
  /** The cell's current value. */
  initial: unknown;
  options: Option[];
  /** Accessible name, normally the column header. */
  label: string;
  class: string;
  align: "start" | "end";
  onCommit: (value: unknown, reason: CommitReason) => void;
  onCancel: () => void;
};

/** Editors work on strings; this is the string an editor starts from. */
function toDraft(kind: EditorKind, value: unknown): string {
  if (kind === "number" && typeof value === "number" && !Number.isFinite(value)) return "";
  return toText(value);
}

/** Draft string -> the value handed to onSave. `undefined` means invalid. */
function fromDraft(kind: EditorKind, draft: string): unknown {
  switch (kind) {
    case "number": {
      if (draft.trim() === "") return null;
      const n = Number(draft);
      return Number.isFinite(n) ? n : undefined;
    }
    case "date":
      return draft === "" ? null : draft; // YYYY-MM-DD from <input type=date>
    default:
      return draft;
  }
}

/**
 * The editor that replaces a cell while it's being edited. It takes focus
 * when it appears. Enter or blur commits, Escape cancels. Each edit ends
 * exactly once, so the blur that follows Enter (the editor unmounting)
 * doesn't save twice.
 */
export default function CellEditor(props: Props) {
  // Writable memo: starts from the cell's value, then follows typing
  const [draft, setDraft] = createSignal(() => toDraft(props.kind, props.initial));
  const [invalid, setInvalid] = createSignal(false);
  let el: HTMLInputElement | HTMLSelectElement | undefined;
  let ended = false;
  // A select's value also changes on arrow keys; only a pointer pick commits
  let picking = false;

  onSettled(() => {
    el?.focus();
    if (el instanceof HTMLInputElement && (props.kind === "text" || props.kind === "number")) {
      el.select();
    }
  });

  // `raw` for a value set in this same event: draft() only catches up after it
  const commit = (reason: CommitReason, raw = draft()) => {
    if (ended) return;
    const value = fromDraft(props.kind, raw);
    if (value === undefined) {
      // Not a number: keep editing on Enter, give up on blur
      if (reason === "blur") cancel();
      else setInvalid(true);
      return;
    }
    ended = true;
    props.onCommit(value, reason);
  };

  const cancel = () => {
    if (ended) return;
    ended = true;
    props.onCancel();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    picking = false;
    if (e.key === "Enter") {
      e.preventDefault();
      commit("enter");
    } else if (e.key === "Escape") {
      // Keep it from the shell, which closes the drawer/peek on Escape
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  };

  const onBlur = () => commit("blur");

  return (
    <Show
      when={props.kind === "select"}
      fallback={
        <input
          class={props.class}
          data-align={props.align}
          aria-label={props.label}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          ref={(node) => {
            el = node;
          }}
          type={props.kind === "select" ? "text" : props.kind}
          step={props.kind === "number" ? "any" : undefined}
          value={draft()}
          aria-invalid={invalid() ? "true" : undefined}
          onInput={(e) => {
            setInvalid(false);
            setDraft(e.currentTarget.value);
          }}
        />
      }
    >
      <select
        class={props.class}
        aria-label={props.label}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        ref={(node) => {
          el = node;
        }}
        onPointerDown={() => {
          picking = true;
        }}
        onChange={(e) => {
          setDraft(e.currentTarget.value);
          if (picking) commit("pick", e.currentTarget.value);
        }}
      >
        <For each={props.options}>
          {(o) => (
            <option value={o.value} selected={o.value === draft()}>
              {o.label}
            </option>
          )}
        </For>
      </select>
    </Show>
  );
}
