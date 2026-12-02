import {
  createSignal,
  createUniqueId,
  flush,
  For,
  onSettled,
  Show,
  type Component,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import { dataTable } from "./data-table.recipe";
import { lockReason, type Editability } from "./types";

const styles = dataTable();
const GAP = 4; // px between the button and the menu
const EDGE = 4; // px kept clear of the viewport edge
const HIDE_DELAY = 150; // ms to move the pointer from the button onto the menu

export type MenuItem = {
  id: string;
  label: string;
  Icon: Component<JSX.SvgSVGAttributes<SVGSVGElement> & { class?: string }>;
  /** A locked item stays in the menu, disabled, with its reason under it. */
  state: Editability;
  tone?: "danger";
  run: () => void;
};

type Opened = { key: string; anchor: HTMLElement; by: "hover" | "click" };

/**
 * The row actions menu: one popover per table, opened from a row's
 * chevron button (the menu button pattern). A click, Enter or Space opens
 * it and focuses the first item; ArrowDown or ArrowUp the first or last.
 * With a mouse, hovering the button opens it too, without moving focus,
 * and it closes again when the pointer leaves both. Escape closes it and
 * returns focus to the button; so do a click outside and a scroll.
 */
export function createRowMenu() {
  const [opened, setOpened] = createSignal<Opened | null>(null);
  const id = createUniqueId();
  let el: HTMLElement | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const items = () => (el ? [...el.querySelectorAll<HTMLElement>("[role=menuitem]")] : []);

  const open = (key: string, anchor: HTMLElement, by: Opened["by"], focus?: "first" | "last") => {
    clearTimeout(hideTimer);
    setOpened({ key, anchor, by });
    flush(); // render this row's items before placing and focusing them
    if (!el) return;
    if (!el.matches(":popover-open")) el.showPopover();
    place(el, anchor);
    if (focus) (focus === "first" ? items()[0] : items().at(-1))?.focus();
  };

  const close = (refocus = false) => {
    clearTimeout(hideTimer);
    const current = opened();
    if (!current) return;
    setOpened(null);
    flush();
    if (el?.matches(":popover-open")) el.hidePopover();
    if (refocus) current.anchor.focus();
  };

  // Only a menu the pointer opened closes when the pointer leaves
  const closeSoon = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (opened()?.by === "hover") close();
    }, HIDE_DELAY);
  };

  onSettled(() => {
    const onPointerDown = (e: PointerEvent) => {
      const current = opened();
      const target = e.target as Node;
      if (current && !el?.contains(target) && !current.anchor.contains(target)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      // Escape inside the menu is handled there; this is a hover-opened one
      if (e.key === "Escape" && opened() && !el?.contains(e.target as Node)) close();
    };
    const onScroll = (e: Event) => {
      if (opened() && !el?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("scroll", onScroll, true);
      clearTimeout(hideTimer);
    };
  });

  return {
    id,
    /** The row the menu is open for. */
    openKey: () => opened()?.key,
    close,

    /** A row's chevron button's handlers (it also sets aria-haspopup, -controls, -expanded). */
    button: (key: string) => ({
      onClick: (e: MouseEvent) => {
        const current = opened();
        const anchor = e.currentTarget as HTMLElement;
        if (current?.key === key && current.by === "click") close();
        else open(key, anchor, "click", "first"); // a hover-opened menu stays, now clicked open
      },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        open(
          key,
          e.currentTarget as HTMLElement,
          "click",
          e.key === "ArrowDown" ? "first" : "last",
        );
      },
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        clearTimeout(hideTimer);
        const current = opened();
        if (!current || (current.key !== key && current.by === "hover")) {
          open(key, e.currentTarget as HTMLElement, "hover");
        }
      },
      onPointerLeave: () => {
        if (opened()?.by === "hover") closeSoon();
      },
    }),

    /** The menu element's ref and handlers. */
    menu: {
      ref: (node: HTMLElement) => {
        el = node;
      },
      onPointerEnter: () => clearTimeout(hideTimer),
      onPointerLeave: () => {
        if (opened()?.by === "hover") closeSoon();
      },
      onKeyDown: (e: KeyboardEvent) => {
        const list = items();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const go = (i: number) => {
          e.preventDefault();
          list[(i + list.length) % list.length]?.focus();
        };
        if (e.key === "ArrowDown") go(at + 1);
        else if (e.key === "ArrowUp") go(at - 1);
        else if (e.key === "Home") go(0);
        else if (e.key === "End") go(list.length - 1);
        else if (e.key === "Escape") {
          // Keep it from the shell, which closes the drawer/peek on Escape
          e.preventDefault();
          e.stopPropagation();
          close(true);
        } else if (e.key === "Tab") {
          close(true); // focus goes back to the button, then Tab moves on from it
        }
      },
    },
  };
}

export type RowMenuController = ReturnType<typeof createRowMenu>;

/** The menu's popover. `items` are the open row's; `label` names the menu. */
export function RowMenu(props: { menu: RowMenuController; label: string; items: MenuItem[] }) {
  return (
    <div
      popover="manual"
      id={props.menu.id}
      role="menu"
      aria-label={props.label}
      class={styles.menu}
      ref={props.menu.menu.ref}
      onPointerEnter={() => props.menu.menu.onPointerEnter()}
      onPointerLeave={() => props.menu.menu.onPointerLeave()}
      onKeyDown={(e) => props.menu.menu.onKeyDown(e)}
    >
      <For each={props.items}>
        {(item) => {
          const labelId = createUniqueId();
          const reasonId = createUniqueId();
          return (
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              class={styles.menu_item}
              data-tone={item.tone}
              // Named by the label alone; a reason is its description
              aria-labelledby={labelId}
              aria-disabled={lockReason(item.state) ? "true" : undefined}
              aria-describedby={lockReason(item.state) ? reasonId : undefined}
              onClick={() => {
                if (lockReason(item.state)) return;
                props.menu.close();
                item.run();
              }}
            >
              <item.Icon class={icon({ size: "sm" })} aria-hidden="true" />
              <span class={styles.menu_text}>
                <span id={labelId}>{item.label}</span>
                <Show when={lockReason(item.state)}>
                  {(reason) => (
                    <span id={reasonId} class={styles.menu_reason}>
                      {reason()}
                    </span>
                  )}
                </Show>
              </span>
            </button>
          );
        }}
      </For>
    </div>
  );
}

/** Below the button, end edges lined up; above it when there's no room. */
function place(el: HTMLElement, anchor: HTMLElement) {
  const a = anchor.getBoundingClientRect();
  const m = el.getBoundingClientRect();
  const below = a.bottom + GAP;
  const top = below + m.height <= window.innerHeight - EDGE ? below : a.top - GAP - m.height;
  const left = Math.min(Math.max(a.right - m.width, EDGE), window.innerWidth - m.width - EDGE);
  el.style.top = `${Math.round(Math.max(top, EDGE))}px`;
  el.style.left = `${Math.round(left)}px`;
}
