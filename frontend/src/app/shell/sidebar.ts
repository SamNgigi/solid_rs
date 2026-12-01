import { createContext, createSignal, createUniqueId, flush, onSettled } from "solid-js";
import { token } from "@/styled-system/tokens";
import { createMediaQuery } from "@/shared/lib/create-media-query";

// Panda's `lg` token, so JS and the CSS media queries agree on "desktop"
const DESKTOP = `(min-width: ${token("breakpoints.lg")})`;
const CLOSE_DELAY = 150; // ms grace when moving between toggle and panel

/** What the user asked for. "auto" follows the breakpoint. */
export type SidebarPref = "auto" | "open" | "closed";
/** What the recipe renders: the preference, or a hover preview over it. */
export type SidebarState = SidebarPref | "peek";

/**
 * Sidebar behaviour for the app shell: pinned on desktop, modal drawer on
 * mobile, hover-to-peek while closed. Components wire the returned refs,
 * ids and handlers onto the toggle and the panel.
 */
export function createSidebar() {
  const [pref, setPref] = createSignal<SidebarPref>("auto");
  const [peeking, setPeeking] = createSignal(false);

  // Crossing the breakpoint resets to the default for that size
  const isDesktop = createMediaQuery(DESKTOP, {
    fallback: true,
    onChange: () => {
      setPeeking(false);
      setPref("auto");
    },
  });

  const open = () => pref() === "open" || (pref() === "auto" && isDesktop());
  const drawerOpen = () => open() && !isDesktop();
  const state = (): SidebarState => (peeking() ? "peek" : pref());

  const panelId = createUniqueId();
  let toggleEl: HTMLElement | undefined;
  let panelEl: HTMLElement | undefined;

  // ------------------------------------------------- drawer focus
  // On mobile the open panel is modal (the rest of the page is inert), so
  // focus goes into it on open and back to the toggle on dismiss.
  const focusPanel = () => {
    flush(); // apply the open state now so the panel is visible, hence focusable
    panelEl?.querySelector<HTMLElement>("a[href], button:not([disabled])")?.focus();
  };

  // ------------------------------------------------- hover-to-peek
  // The toggle and the panel act as one hover zone.
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let suppressPeek = false;

  const cancelClose = () => clearTimeout(closeTimer);
  const scheduleClose = () => {
    cancelClose();
    closeTimer = setTimeout(() => setPeeking(false), CLOSE_DELAY);
  };

  const toggle = {
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return; // touch/pen: tap just toggles
      cancelClose();
      if (!open() && !suppressPeek) setPeeking(true);
    },
    onPointerLeave: () => {
      suppressPeek = false;
      if (peeking()) scheduleClose();
    },
    onClick: (e: MouseEvent) => {
      cancelClose();
      const wasOpen = open();
      setPref(wasOpen ? "closed" : "open"); // opening works from closed or peek
      setPeeking(false);
      // Mouse is still over the toggle; don't instantly re-peek
      if (wasOpen && e.detail > 0) suppressPeek = true;
      if (!wasOpen && !isDesktop()) focusPanel();
    },
    ref: (el: HTMLElement) => {
      toggleEl = el;
    },
  };

  const panel = {
    onPointerEnter: () => {
      cancelClose();
    },
    onPointerLeave: () => {
      if (peeking()) scheduleClose();
    },
    // Following a link dismisses a peek, and the drawer on mobile. Focus is
    // left to the navigation (a router should move it to the new page).
    onClick: (e: MouseEvent) => {
      if (!(e.target as Element).closest("a")) return;
      setPeeking(false);
      if (!isDesktop()) setPref("closed");
    },
    ref: (el: HTMLElement) => {
      panelEl = el;
    },
  };

  /** Close the sidebar; when it was the mobile drawer, return focus to the toggle. */
  const close = () => {
    const wasDrawer = drawerOpen();
    setPref("closed");
    if (wasDrawer) toggleEl?.focus();
  };

  onSettled(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (peeking()) setPeeking(false);
      else if (drawerOpen()) close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      cancelClose();
    };
  });

  return { state, open, drawerOpen, isDesktop, close, panelId, toggle, panel };
}

export type Sidebar = ReturnType<typeof createSidebar>;

/** Provided by AppShell; useContext throws outside it. */
export const SidebarContext = createContext<Sidebar>();
