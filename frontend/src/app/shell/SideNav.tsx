import { For, useContext } from "solid-js";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import { SIDE_SECTIONS } from "./nav.config";
import { SidebarContext } from "./sidebar";
import { sideNav } from "./side-nav.recipe";

const styles = sideNav();

/**
 * The sidebar panel. AppShell passes the panel's class (it changes with the
 * sidebar state); this component owns the landmark, its handlers and links.
 * The router marks the link for the current page (aria-current, data-active).
 */
export default function SideNav(props: { class: string }) {
  const sidebar = useContext(SidebarContext);

  return (
    <nav
      ref={sidebar.panel.ref}
      id={sidebar.panelId}
      aria-label="Main"
      class={props.class}
      onPointerEnter={sidebar.panel.onPointerEnter}
      onPointerLeave={sidebar.panel.onPointerLeave}
      onClick={sidebar.panel.onClick}
    >
      <For each={SIDE_SECTIONS}>
        {(section) => (
          <div class={styles.nav_section}>
            {section.heading && <div class={styles.nav_heading}>{section.heading}</div>}
            <For each={section.items}>
              {(item) => (
                // Plain anchor: the router marks it aria-current / data-active
                <a href={item.href} class={styles.nav_item}>
                  <span class={styles.nav_icon}>
                    <item.Icon class={icon()} aria-hidden="true" />
                  </span>
                  <span class={styles.label}>{item.label}</span>
                </a>
              )}
            </For>
          </div>
        )}
      </For>
    </nav>
  );
}
