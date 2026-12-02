import { createUniqueId, Match, onCleanup, Show, Switch } from "solid-js";
import { css } from "@/styled-system/css";
import IconArrowDown from "~icons/lucide/arrow-down";
import IconArrowUp from "~icons/lucide/arrow-up";
import IconArrowUpDown from "~icons/lucide/arrow-up-down";
import IconFold from "~icons/lucide/fold-horizontal";
import IconUnfold from "~icons/lucide/unfold-horizontal";
import { MAX_WIDTH, MIN_WIDTH, type ColumnLayout } from "./column-layout";
import { dataTable } from "./data-table.recipe";
import type { SortDirection } from "./sort";

const styles = dataTable();
const headIcon = css({ boxSize: "3.5" });

type Props = {
  columnKey: string;
  header: string;
  align: "start" | "end";
  /** The direction this column is sorted in, if it's the sorted one. */
  sort: SortDirection | undefined;
  onSort: () => void;
  layout: ColumnLayout;
};

/**
 * A column header: its label and sort button, a collapse button in its
 * leading padding (shown on hover or keyboard focus), and a resize handle
 * on its end edge. It's named by the label alone, since the
 * buttons' labels would otherwise be read out with every cell in the column.
 */
export default function HeaderCell(props: Props) {
  const labelId = createUniqueId();
  const collapsed = () => props.layout.isCollapsed(props.columnKey);
  onCleanup(() => props.layout.unregister(props.columnKey));

  return (
    <th
      scope="col"
      ref={props.layout.register(props.columnKey)}
      class={["group", styles.head_cell]}
      data-align={props.align}
      data-collapsed={collapsed() ? "" : undefined}
      aria-sort={props.sort}
      aria-labelledby={labelId}
    >
      {/* In the header's leading padding, above the cells' icons: no extra width */}
      <button
        type="button"
        class={styles.collapse_button}
        aria-label={`${collapsed() ? "Expand" : "Collapse"} ${props.header}`}
        aria-expanded={collapsed() ? "false" : "true"}
        onClick={() => props.layout.toggleCollapsed(props.columnKey)}
      >
        <Show when={collapsed()} fallback={<IconFold class={headIcon} aria-hidden="true" />}>
          <IconUnfold class={headIcon} aria-hidden="true" />
        </Show>
      </button>
      <div class={styles.head_inner}>
        <span id={labelId} class={styles.head_label}>
          {props.header}
        </span>
        {/* A collapsed column shows only its expand button */}
        <Show when={!collapsed()}>
          <button
            type="button"
            class={styles.head_button}
            aria-label={`Sort by ${props.header}`}
            data-active={props.sort ? "" : undefined}
            onClick={() => props.onSort()}
          >
            <Switch fallback={<IconArrowUpDown class={headIcon} aria-hidden="true" />}>
              <Match when={props.sort === "ascending"}>
                <IconArrowUp class={headIcon} aria-hidden="true" />
              </Match>
              <Match when={props.sort === "descending"}>
                <IconArrowDown class={headIcon} aria-hidden="true" />
              </Match>
            </Switch>
          </button>
        </Show>
      </div>
      <Show when={!collapsed()}>
        {/* A splitter: drag it, or focus it and use the arrow keys */}
        <div
          role="separator"
          tabindex="0"
          class={styles.resize_handle}
          aria-orientation="vertical"
          aria-label={`Resize ${props.header}`}
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={props.layout.fixed() ? props.layout.widthOf(props.columnKey) : undefined}
          onPointerDown={(e) => props.layout.startDrag(props.columnKey, e)}
          onKeyDown={(e) => props.layout.onHandleKeyDown(props.columnKey, e)}
        />
      </Show>
    </th>
  );
}
