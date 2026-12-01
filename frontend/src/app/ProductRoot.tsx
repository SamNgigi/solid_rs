import { createMemo } from "solid-js";
import { css } from "@/styled-system/css";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconPanelLeft from "~icons/lucide/panel-left";
import IconSearch from "~icons/lucide/search";
import IconMore from "~icons/lucide/ellipsis-vertical";
import IconDashboard from "~icons/lucide/layout-dashboard";
import IconFolder from "~icons/lucide/folder-kanban";
import IconUsers from "~icons/lucide/users";
import IconChart from "~icons/lucide/chart-column";
import IconSettings from "~icons/lucide/settings";
import { appShell } from "./shell/app-shell.recipe";
import { sideNav } from "./shell/side-nav.recipe";
import { createSidebar } from "./shell/sidebar";
import { topBar } from "./shell/top-bar.recipe";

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
  const sidebar = createSidebar();

  // Call the recipe once per state change, not once per slot
  const styles = createMemo(() => appShell({ state: sidebar.state() }));
  // No state variants, so these are plain class maps
  const bar = topBar();
  const nav = sideNav();

  // Swap for your router's location, e.g. useLocation().pathname
  const current = () => "/dashboard";

  // Close the overflow popover after choosing a link (client-side routing)
  const onMenuClick = (e: MouseEvent) => {
    if ((e.target as Element).closest("a")) {
      (e.currentTarget as HTMLElement).hidePopover();
    }
  };

  const NavItem = (item: SideItem) => (
    <a
      href={item.href}
      class={nav.nav_item}
      aria-current={current() === item.href ? "page" : undefined}
    >
      <span class={nav.nav_icon}>
        <item.Icon class={icon()} aria-hidden="true" />
      </span>
      <span class={nav.label}>{item.label}</span>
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
            aria-expanded={sidebar.open() ? "true" : "false"}
            aria-label={sidebar.open() ? "Collapse sidebar" : "Expand sidebar"}
            onPointerEnter={sidebar.toggle.onPointerEnter}
            onPointerLeave={sidebar.toggle.onPointerLeave}
            onClick={sidebar.toggle.onClick}
          >
            <IconPanelLeft class={icon()} aria-hidden="true" />
          </button>
          <a href="/" class={styles().site_name}>
            ACME
          </a>
        </div>

        <div class={bar.top_bar} inert={sidebar.drawerOpen()}>
          <label class={bar.search}>
            <IconSearch class={icon()} aria-hidden="true" />
            <span class={css({ srOnly: true })}>Search</span>
            <input type="search" placeholder="Search…" class={bar.search_input} />
          </label>

          <div class={bar.actions}>
            {/* Wide bar: inline links */}
            <nav aria-label="Resources" class={bar.links}>
              {TOP_LINKS.map((l) => (
                <a href={l.href} class={bar.link}>
                  {l.label}
                </a>
              ))}
            </nav>

            {/* Narrow bar: overflow popover */}
            <button
              type="button"
              class={bar.more_button}
              popovertarget="more-menu"
              aria-label="More links"
            >
              <IconMore class={icon()} aria-hidden="true" />
            </button>

            <nav
              id="more-menu"
              popover="auto"
              aria-label="Resources"
              class={bar.more_menu}
              onClick={onMenuClick}
            >
              {TOP_LINKS.map((l) => (
                <a href={l.href} class={bar.menu_link}>
                  {l.label}
                </a>
              ))}
            </nav>

            <button type="button" class={bar.avatar} aria-label="Account menu">
              JD
            </button>
          </div>
        </div>
      </header>

      <nav
        id="side-nav"
        aria-label="Main"
        class={styles().side_nav}
        onPointerEnter={sidebar.panel.onPointerEnter}
        onPointerLeave={sidebar.panel.onPointerLeave}
        onClick={sidebar.panel.onClick}
      >
        <div class={nav.nav_section}>
          <div class={nav.nav_heading}>Workspace</div>
          {SIDE_MAIN.map(NavItem)}
        </div>
        <div class={nav.nav_section}>{SIDE_FOOTER.map(NavItem)}</div>
      </nav>

      <main class={styles().main} inert={sidebar.drawerOpen()}>
        MAIN
      </main>

      <div class={styles().scrim} aria-hidden="true" onClick={sidebar.close} />
    </div>
  );
}
