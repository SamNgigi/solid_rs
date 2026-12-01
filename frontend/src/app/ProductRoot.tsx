import { createMemo, createSignal, onSettled } from "solid-js";
import { css } from "@/styled-system/css";
import { token } from "@/styled-system/tokens";
import { appShell } from "@/shared/ui/recipes/layout.recipe";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconPanelLeft from "~icons/lucide/panel-left";
import IconSearch from "~icons/lucide/search";
import IconMore from "~icons/lucide/ellipsis-vertical";
import IconDashboard from "~icons/lucide/layout-dashboard";
import IconFolder from "~icons/lucide/folder-kanban";
import IconUsers from "~icons/lucide/users";
import IconChart from "~icons/lucide/chart-column";
import IconSettings from "~icons/lucide/settings";

// Panda's `lg` token, so JS and the CSS media queries agree on "desktop"
const DESKTOP = `(min-width: ${token("breakpoints.lg")})`;
const CLOSE_DELAY = 150; // ms grace when moving between toggle and panel

type Pref = "auto" | "open" | "closed";

const TOP_LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/changelog", label: "Changelog" },
  { href: "/support", label: "Support" },
];

const SIDE_MAIN = [
  { href: "/dashboard", label: "Dashboard", Icon: IconDashboard },
  { href: "/projects", label: "Projects", Icon: IconFolder },
  { href: "/team", label: "Team", Icon: IconUsers },
  { href: "/reports", label: "Reports", Icon: IconChart },
];

const SIDE_FOOTER = [{ href: "/settings", label: "Settings", Icon: IconSettings }];

type SideItem = (typeof SIDE_MAIN)[number];

export default function ProductRoot() {
  // "auto" = follow the breakpoint (pinned on desktop, closed on mobile)
  const [pref, setPref] = createSignal<Pref>("auto");
  const [peeking, setPeeking] = createSignal(false);
  const [isDesktop, setIsDesktop] = createSignal(true); // corrected in onSettled

  const open = () => pref() === "open" || (pref() === "auto" && isDesktop());
  const drawerOpen = () => open() && !isDesktop();
  const state = () => (peeking() ? "peek" : pref());

  // Call the recipe once per state change, not once per slot
  const styles = createMemo(() => appShell({ state: state() }));

  // Swap for your router's location, e.g. useLocation().pathname
  const current = () => "/dashboard";

  // ------------------------------------------------- hover-to-peek
  // The toggle and the panel act as one hover zone.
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
    if (!open() && !suppressPeek) setPeeking(true);
  };
  const onTogglePointerLeave = () => {
    suppressPeek = false;
    if (peeking()) scheduleClose();
  };
  const onNavPointerEnter = () => cancelClose();
  const onNavPointerLeave = () => {
    if (peeking()) scheduleClose();
  };

  // ------------------------------------------------- clicks
  const onToggleClick = (e: MouseEvent) => {
    cancelClose();
    if (open()) {
      setPref("closed");
      // Mouse is still over the toggle; don't instantly re-peek
      if (e.detail > 0) suppressPeek = true;
    } else {
      setPref("open"); // from closed or peek
    }
    setPeeking(false);
  };

  // Following a link dismisses a peek, and the drawer on mobile
  const onNavClick = (e: MouseEvent) => {
    if (!(e.target as Element).closest("a")) return;
    setPeeking(false);
    if (!isDesktop()) setPref("closed");
  };

  // Close the overflow popover after choosing a link (client-side routing)
  const onMenuClick = (e: MouseEvent) => {
    if ((e.target as Element).closest("a")) {
      (e.currentTarget as HTMLElement).hidePopover();
    }
  };

  // ------------------------------------------------- lifecycle
  onSettled(() => {
    const mq = window.matchMedia(DESKTOP);
    setIsDesktop(mq.matches);

    // Crossing the breakpoint resets to the default for that size
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      setPeeking(false);
      setPref("auto");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (peeking()) setPeeking(false);
      else if (drawerOpen()) setPref("closed");
    };

    mq.addEventListener("change", onChange);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      mq.removeEventListener("change", onChange);
      document.removeEventListener("keydown", onKeyDown);
      cancelClose();
    };
  });

  const NavItem = (item: SideItem) => (
    <a
      href={item.href}
      class={styles().nav_item}
      aria-current={current() === item.href ? "page" : undefined}
    >
      <span class={styles().nav_icon}>
        <item.Icon class={icon()} aria-hidden="true" />
      </span>
      <span class={styles().label}>{item.label}</span>
    </a>
  );

  return (
    <div class={styles().container}>
      <header class={styles().top_nav}>
        {/* Fixed corner: identical position in pinned, peek and closed */}
        <div class={styles().brand}>
          <button
            type="button"
            class={styles().toggle}
            aria-controls="side-nav"
            aria-expanded={open() ? "true" : "false"}
            aria-label={open() ? "Collapse sidebar" : "Expand sidebar"}
            onPointerEnter={onTogglePointerEnter}
            onPointerLeave={onTogglePointerLeave}
            onClick={onToggleClick}
          >
            <IconPanelLeft class={icon()} aria-hidden="true" />
          </button>
          <a href="/" class={styles().site_name}>
            ACME
          </a>
        </div>

        <div class={styles().top_bar} inert={drawerOpen()}>
          <label class={styles().search}>
            <IconSearch class={icon()} aria-hidden="true" />
            <span class={css({ srOnly: true })}>Search</span>
            <input type="search" placeholder="Search…" class={styles().search_input} />
          </label>

          <div class={styles().actions}>
            {/* Wide bar: inline links */}
            <nav aria-label="Resources" class={styles().links}>
              {TOP_LINKS.map((l) => (
                <a href={l.href} class={styles().link}>
                  {l.label}
                </a>
              ))}
            </nav>

            {/* Narrow bar: overflow popover */}
            <button
              type="button"
              class={styles().more_button}
              popovertarget="more-menu"
              aria-label="More links"
            >
              <IconMore class={icon()} aria-hidden="true" />
            </button>

            <nav
              id="more-menu"
              popover="auto"
              aria-label="Resources"
              class={styles().more_menu}
              onClick={onMenuClick}
            >
              {TOP_LINKS.map((l) => (
                <a href={l.href} class={styles().menu_link}>
                  {l.label}
                </a>
              ))}
            </nav>

            <button type="button" class={styles().avatar} aria-label="Account menu">
              JD
            </button>
          </div>
        </div>
      </header>

      <nav
        id="side-nav"
        aria-label="Main"
        class={styles().side_nav}
        onPointerEnter={onNavPointerEnter}
        onPointerLeave={onNavPointerLeave}
        onClick={onNavClick}
      >
        <div class={styles().nav_section}>
          <div class={styles().nav_heading}>Workspace</div>
          {SIDE_MAIN.map(NavItem)}
        </div>
        <div class={styles().nav_section}>{SIDE_FOOTER.map(NavItem)}</div>
      </nav>

      <main class={styles().main} inert={drawerOpen()}>
        MAIN
      </main>

      <div class={styles().scrim} aria-hidden="true" onClick={() => setPref("closed")} />
    </div>
  );
}
