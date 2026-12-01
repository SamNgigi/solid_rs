import { createMemo, createSignal, onSettled } from "solid-js";
import { core } from "@/shared/ui/recipes/layout.recipe";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconDashboard from "~icons/lucide/layout-dashboard";
import IconPanelLeft from "~icons/lucide/panel-left";

const CLOSE_DELAY = 150; // ms of grace when moving between toggle and panel

export default function ProductRoot() {
  const [collapsed, setCollapsed] = createSignal(false);
  const [peeking, setPeeking] = createSignal(false);

  const state = () => (!collapsed() ? "pinned" : peeking() ? "peek" : "collapsed");
  const styles = createMemo(() => core({ state: state() }));
  const navHidden = () => state() === "collapsed";

  // The toggle and the panel act as one hover zone
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let suppressPeek = false;

  const cancelClose = () => clearTimeout(closeTimer);
  const scheduleClose = () => {
    cancelClose();
    closeTimer = setTimeout(() => setPeeking(false), CLOSE_DELAY);
  };

  const onTogglePointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return; // touch/pen: tap just toggles
    cancelClose();
    if (collapsed() && !suppressPeek) setPeeking(true);
  };

  const onTogglePointerLeave = () => {
    suppressPeek = false;
    if (peeking()) scheduleClose();
  };

  const onNavPointerEnter = () => cancelClose();
  const onNavPointerLeave = () => {
    if (peeking()) scheduleClose();
  };

  const onToggleClick = (e: MouseEvent) => {
    cancelClose();
    if (collapsed()) {
      setCollapsed(false); // from collapsed or peek → pin open
    } else {
      setCollapsed(true);
      // Mouse is still over the toggle; don't instantly re-peek
      if (e.detail > 0) suppressPeek = true;
    }
    setPeeking(false);
  };

  onSettled(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && peeking()) setPeeking(false);
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      cancelClose(); // replaces the separate onCleanup(cancelClose)
    };
  });

  return (
    <div class={styles().container}>
      <header class={styles().top_nav}>
        <button
          type="button"
          class={styles().toggle}
          aria-controls="side-nav"
          aria-expanded={collapsed() ? "false" : "true"}
          aria-label={collapsed() ? "Expand sidebar" : "Collapse sidebar"}
          onPointerEnter={onTogglePointerEnter}
          onPointerLeave={onTogglePointerLeave}
          onClick={onToggleClick}
        >
          <IconPanelLeft class={icon()} aria-hidden="true" />
        </button>
        <nav aria-label="Account and Settings">TOP NAV</nav>
      </header>

      <nav
        id="side-nav"
        aria-label="Main"
        class={styles().side_nav}
        inert={navHidden()} // off-screen links can't be tabbed to
        onPointerEnter={onNavPointerEnter}
        onPointerLeave={onNavPointerLeave}
      >
        <a href="/dashboard">
          <IconDashboard class={icon()} aria-hidden="true" />
          <span class={styles().label}>Dashboard</span>
        </a>
      </nav>

      <main class={styles().main}>MAIN</main>

      <div class={styles().scrim} aria-hidden="true" />
    </div>
  );
}
