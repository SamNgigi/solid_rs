import { toText } from "./to-text";
import type { EditorKind } from "./types";

/** Editors work on strings; this is the string an editor starts from. */
export function toDraft(kind: EditorKind, value: unknown): string {
  if (kind === "number" && typeof value === "number" && !Number.isFinite(value)) return "";
  return toText(value);
}

/**
 * Draft string -> the value handed to onSave: text and select as the
 * string, number as a number or null (empty), date as `YYYY-MM-DD` or null.
 * `undefined` means invalid (a number editor holding something else).
 */
export function fromDraft(kind: EditorKind, draft: string): unknown {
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
