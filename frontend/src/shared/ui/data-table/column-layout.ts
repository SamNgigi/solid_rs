import { createStore, flush } from "solid-js";

/** Narrowest a column can be dragged to, in px. */
export const MIN_WIDTH = 56;
/** Widest, in px. */
export const MAX_WIDTH = 960;
/** A collapsed column: room for its expand button. */
export const COLLAPSED_WIDTH = 40;
/** One arrow-key press on a resize handle; Shift moves 4x as far. */
export const KEY_STEP = 16;

const clamp = (px: number) => Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, px)));

/**
 * Column widths for a DataTable. Until the first resize or collapse the
 * table sizes columns to their content. Then it measures every header,
 * switches to fixed layout and makes the table exactly as wide as its
 * columns, so narrowing one column doesn't widen the others; content that
 * no longer fits is clipped.
 */
export function createColumnLayout() {
  const [state, setState] = createStore<{
    fixed: boolean;
    widths: Record<string, number>;
    collapsed: Record<string, boolean>;
  }>({ fixed: false, widths: {}, collapsed: {} });

  // Header cells by column key, in order, to measure
  const heads = new Map<string, HTMLElement>();

  /** Switch to fixed layout at the widths the columns have now. */
  const freeze = () => {
    if (state.fixed) return;
    const measured: Record<string, number> = {};
    for (const [key, el] of heads) measured[key] = Math.round(el.getBoundingClientRect().width);
    setState((d) => {
      d.widths = measured;
      d.fixed = true;
    });
    flush(); // callers read the measured widths straight back
  };

  const widthOf = (key: string) =>
    state.collapsed[key] ? COLLAPSED_WIDTH : (state.widths[key] ?? MIN_WIDTH);

  const resize = (key: string, px: number) => {
    freeze();
    setState((d) => {
      d.widths[key] = clamp(px);
    });
  };

  return {
    fixed: () => state.fixed,
    widthOf,
    isCollapsed: (key: string) => state.collapsed[key] === true,
    /** The fixed table's width: its columns, side by side. */
    tableWidth: () => {
      let sum = 0;
      for (const key of heads.keys()) sum += widthOf(key);
      return sum;
    },
    /** A header cell's ref; registration order is column order. */
    register: (key: string) => (el: HTMLElement) => {
      heads.set(key, el);
    },
    unregister: (key: string) => heads.delete(key),
    resize,
    toggleCollapsed: (key: string) => {
      freeze();
      setState((d) => {
        d.collapsed[key] = !d.collapsed[key];
      });
    },

    /** pointerdown on a resize handle: follow the pointer until it's released. */
    startDrag: (key: string, e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection while dragging
      freeze();
      const startX = e.clientX;
      const startWidth = widthOf(key);
      const onMove = (move: PointerEvent) => resize(key, startWidth + move.clientX - startX);
      const onUp = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
      };
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onUp);
    },

    /** keydown on a resize handle: arrows narrow or widen, Shift for bigger steps. */
    onHandleKeyDown: (key: string, e: KeyboardEvent) => {
      freeze();
      const step = e.shiftKey ? KEY_STEP * 4 : KEY_STEP;
      if (e.key === "ArrowLeft") resize(key, widthOf(key) - step);
      else if (e.key === "ArrowRight") resize(key, widthOf(key) + step);
      else return;
      e.preventDefault();
    },
  };
}

export type ColumnLayout = ReturnType<typeof createColumnLayout>;
