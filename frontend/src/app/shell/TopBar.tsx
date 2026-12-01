import { createUniqueId, For, useContext } from "solid-js";
import { css } from "@/styled-system/css";
import { icon } from "@/shared/ui/recipes/icon.recipe";
import IconSearch from "~icons/lucide/search";
import IconMore from "~icons/lucide/ellipsis-vertical";
import { TOP_LINKS } from "./nav.config";
import { SidebarContext } from "./sidebar";
import { topBar } from "./top-bar.recipe";

const styles = topBar();

// Close the overflow popover after choosing a link (client-side routing)
const onMenuClick = (e: MouseEvent) => {
  if ((e.target as Element).closest("a")) {
    (e.currentTarget as HTMLElement).hidePopover();
  }
};

/** Search, resource links (inline or overflow) and the account button. */
export default function TopBar() {
  const sidebar = useContext(SidebarContext);
  const menuId = createUniqueId();

  return (
    <div class={styles.top_bar} inert={sidebar.drawerOpen()}>
      <label class={styles.search}>
        <IconSearch class={icon()} aria-hidden="true" />
        <span class={css({ srOnly: true })}>Search</span>
        <input type="search" placeholder="Search…" class={styles.search_input} />
      </label>

      <div class={styles.actions}>
        {/* Wide bar: inline links */}
        <nav aria-label="Resources" class={styles.links}>
          <For each={TOP_LINKS}>
            {(l) => (
              <a href={l.href} class={styles.link}>
                {l.label}
              </a>
            )}
          </For>
        </nav>

        {/* Narrow bar: overflow popover */}
        <button
          type="button"
          class={styles.more_button}
          popovertarget={menuId}
          aria-label="More links"
        >
          <IconMore class={icon()} aria-hidden="true" />
        </button>

        <nav
          id={menuId}
          popover="auto"
          aria-label="Resources"
          class={styles.more_menu}
          onClick={onMenuClick}
        >
          <For each={TOP_LINKS}>
            {(l) => (
              <a href={l.href} class={styles.menu_link}>
                {l.label}
              </a>
            )}
          </For>
        </nav>

        <button type="button" class={styles.avatar} aria-label="Account menu">
          JD
        </button>
      </div>
    </div>
  );
}
