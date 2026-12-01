import { createMemo, type ParentProps } from "solid-js";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconPanelLeft from "~icons/lucide/panel-left";
import { appShell } from "./app-shell.recipe";
import { createSidebar, SidebarContext } from "./sidebar";
import SideNav from "./SideNav";
import TopBar from "./TopBar";

/**
 * The app frame: fixed corner (toggle + site name), top bar, sidebar panel,
 * main area and the mobile scrim. Page content goes in as children.
 */
export default function AppShell(props: ParentProps) {
  const sidebar = createSidebar();

  // Call the recipe once per state change, not once per slot
  const styles = createMemo(() => appShell({ state: sidebar.state() }));

  return (
    <SidebarContext value={sidebar}>
      <div class={styles().container}>
        <header class={styles().top_nav}>
          {/* Fixed corner: identical position in pinned, peek and closed */}
          <div class={styles().brand}>
            <button
              type="button"
              class={styles().toggle}
              ref={sidebar.toggle.ref}
              aria-controls={sidebar.panelId}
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

          <TopBar />
        </header>

        <SideNav class={styles().side_nav} />

        {/* tabindex -1: the router layout focuses main after navigating */}
        <main class={styles().main} tabindex="-1" inert={sidebar.drawerOpen()}>
          {props.children}
        </main>

        <div class={styles().scrim} aria-hidden="true" onClick={sidebar.close} />
      </div>
    </SidebarContext>
  );
}
