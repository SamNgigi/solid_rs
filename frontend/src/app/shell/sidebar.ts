import { createContext, createSignal, onSettled } from "solid-js";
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
 * mobile, hover-to-peek while closed. Owns no DOM; components wire the
 * returned handlers onto the toggle and the panel.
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
      if (open()) {
        setPref("closed");
        // Mouse is still over the toggle; don't instantly re-peek
        if (e.detail > 0) suppressPeek = true;
      } else {
        setPref("open"); // from closed or peek
      }
      setPeeking(false);
    },
  };

  const panel = {
    onPointerEnter: () => {
      cancelClose();
    },
    onPointerLeave: () => {
      if (peeking()) scheduleClose();
    },
    // Following a link dismisses a peek, and the drawer on mobile
    onClick: (e: MouseEvent) => {
      if (!(e.target as Element).closest("a")) return;
      setPeeking(false);
      if (!isDesktop()) setPref("closed");
    },
  };

  const close = () => setPref("closed");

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

  return { state, open, drawerOpen, isDesktop, close, toggle, panel };
}

export type Sidebar = ReturnType<typeof createSidebar>;

/** Provided by AppShell; useContext throws outside it. */
export const SidebarContext = createContext<Sidebar>();
