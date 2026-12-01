import { createEffect, createSignal, onSettled } from "solid-js";

const GAP = 6; // px between the cell and the tooltip
const EDGE = 4; // px kept clear of the viewport edge
const HIDE_DELAY = 120; // ms to move the pointer from the cell onto the tooltip

type Tip = { anchor: HTMLElement; text: string };

/**
 * One tooltip per table for padlock reasons. It's a manual popover, so it
 * sits in the top layer and the table's scroll container can't clip it;
 * script places it above the cell, or below when there's no room.
 *
 * It is visual only (aria-hidden): each locked cell also carries its reason
 * in visually hidden text through aria-describedby. It follows WCAG 1.4.13:
 * Escape dismisses it, and the pointer can move onto it without it closing.
 */
export function createCellTooltip() {
  const [tip, setTip] = createSignal<Tip | null>(null);
  let el: HTMLElement | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const show = (anchor: HTMLElement, text: string) => {
    clearTimeout(hideTimer);
    setTip({ anchor, text });
  };
  const hide = () => {
    clearTimeout(hideTimer);
    setTip(null);
  };
  const hideSoon = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => setTip(null), HIDE_DELAY);
  };
  // One tooltip serves every cell: leaving or blurring a cell only hides it
  // when it's showing for that cell (not, say, for another, focused one)
  const isFor = (e: Event) => tip()?.anchor === e.currentTarget;

  createEffect(
    () => tip(),
    (current) => {
      if (!el) return;
      if (!current) {
        if (el.matches(":popover-open")) el.hidePopover();
        return;
      }
      if (!el.matches(":popover-open")) el.showPopover();
      place(el, current.anchor);
    },
  );

  onSettled(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && tip()) hide();
    };
    // It's placed once, so hide it rather than leave it behind on scroll
    const onScroll = () => {
      if (tip()) hide();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("scroll", onScroll, true);
      clearTimeout(hideTimer);
    };
  });

  return {
    text: () => tip()?.text ?? "",
    /** Keyboard focus shows it; a mouse click's focus doesn't (hover already did). */
    onFocus: (e: FocusEvent, text: string) => {
      const target = e.currentTarget as HTMLElement;
      if (target.matches(":focus-visible")) show(target, text);
    },
    onBlur: (e: FocusEvent) => {
      if (isFor(e)) hide();
    },
    onPointerEnter: (e: PointerEvent, text: string) => show(e.currentTarget as HTMLElement, text),
    onPointerLeave: (e: PointerEvent) => {
      if (isFor(e)) hideSoon();
    },
    hide,
    /** Spread onto the tooltip element. */
    tooltip: {
      ref: (node: HTMLElement) => {
        el = node;
      },
      onPointerEnter: () => clearTimeout(hideTimer),
      onPointerLeave: hideSoon,
    },
  };
}

function place(el: HTMLElement, anchor: HTMLElement) {
  const a = anchor.getBoundingClientRect();
  const t = el.getBoundingClientRect();
  const above = a.top - GAP - t.height;
  const top = above >= EDGE ? above : a.bottom + GAP;
  const left = Math.min(Math.max(a.left, EDGE), window.innerWidth - t.width - EDGE);
  el.style.top = `${Math.round(top)}px`;
  el.style.left = `${Math.round(left)}px`;
  el.dataset.side = above >= EDGE ? "top" : "bottom";
}
