import "@/App.css";
import { createProjection, createStore, Loading, refresh } from "solid-js";
import { render } from "@solidjs/web";
import { afterEach, beforeAll, describe, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { createFakeBackend } from "@/shared/lib/fake-backend";
import DataTable from "./DataTable";
import {
  checkFields,
  locked,
  type Column,
  type Editability,
  type RowSaveHandler,
  type SaveHandler,
} from "./types";

// ------------------------------------------------------------------ fixture

type Item = {
  id: string;
  name: string;
  qty: number;
  kind: string;
  due: string | null;
  sku: string;
  archived: boolean;
};

const SEED: Item[] = [
  { id: "a", name: "Widget", qty: 3, kind: "tool", due: "2027-01-10", sku: "W-1", archived: false },
  { id: "b", name: "Gadget", qty: 0, kind: "part", due: null, sku: "G-7", archived: false },
  { id: "c", name: "Relic", qty: 1, kind: "tool", due: null, sku: "R-0", archived: true },
];
const KINDS = [
  { value: "tool", label: "Tool" },
  { value: "part", label: "Part" },
  { value: "kit", label: "Kit" },
];

const unlessArchived = (r: Item): Editability =>
  r.archived ? { locked: "Archived rows are read-only" } : true;

const columns: Column<Item>[] = [
  { key: "name", header: "Name", value: (r) => r.name, editable: unlessArchived },
  { key: "qty", header: "Qty", value: (r) => r.qty, editor: "number", editable: unlessArchived },
  {
    key: "kind",
    header: "Kind",
    value: (r) => r.kind,
    editor: "select",
    options: () => KINDS,
    editable: unlessArchived,
  },
  { key: "due", header: "Due", value: (r) => r.due, editor: "date", editable: unlessArchived },
  { key: "sku", header: "SKU", value: (r) => r.sku, editable: locked("Managed by inventory") },
];
const COL = { name: 0, qty: 1, kind: 2, due: 3, sku: 4 } as const;
type Col = keyof typeof COL;

// -------------------------------------------------------------------- mount

// Wide enough that the table never scrolls sideways: focusing or clicking a
// cell off to the side would scroll it, which hides the tooltip and menu
beforeAll(async () => {
  await page.viewport(1280, 800);
});

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
});

/**
 * The table over a plain store. onSave waits on a fake backend, then writes
 * the store (the slice's source of truth). `saves` records every call.
 */
function mount() {
  const backend = createFakeBackend({ delay: 150 });
  const saves: [string, string, unknown][] = [];
  const rowSaves: [string, Record<string, unknown>][] = [];
  const deletes: string[] = [];
  const restores: string[] = [];
  const host = document.createElement("div");
  host.style.padding = "48px 16px"; // room for the tooltip above the first row
  document.body.append(host);

  const dispose = render(() => {
    const [rows, setRows] = createStore<Item[]>(structuredClone(SEED));
    const onSave: SaveHandler<Item> = async (row, column, value) => {
      saves.push([row.id, column.key, value]);
      await backend.request(() => null);
      setRows((d) => {
        const target = d.find((r) => r.id === row.id)!;
        Object.assign(target, { [column.key]: value });
      });
    };
    // Checks each field the way a slice does, then saves them in one go
    const onSaveRow: RowSaveHandler<Item> = async (row, changes) => {
      rowSaves.push([row.id, changes]);
      const checked = checkFields(changes, (field, value) => {
        if (field === "name" && value === "") throw new Error("A name is required.");
        return { [field]: value };
      });
      await backend.request(() => null);
      setRows((d) => {
        Object.assign(
          d.find((r) => r.id === row.id)!,
          checked,
        );
      });
    };
    const onDelete = async (row: Item) => {
      deletes.push(row.id);
      await backend.request(() => null);
      setRows((d) => d.filter((r) => r.id !== row.id));
    };
    // Back where it was in the seed order
    const onRestore = async (row: Item) => {
      restores.push(row.id);
      await backend.request(() => null);
      setRows((d) => {
        const at = SEED.findIndex((s) => s.id === row.id);
        d.splice(Math.min(at, d.length), 0, row);
      });
    };
    return (
      <>
        <input aria-label="before" />
        <DataTable
          label="Items"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          rowLabel={(r) => r.name}
          onSave={onSave}
          onSaveRow={onSaveRow}
          onDelete={onDelete}
          onRestore={onRestore}
          canDelete={unlessArchived}
        />
      </>
    );
  }, host);

  cleanup = async () => {
    // A modal dialog makes the rest of the page inert
    for (const d of document.querySelectorAll("dialog")) d.close();
    await page.elementLocator(host.querySelector("input")!).hover();
    dispose();
    host.remove();
  };
  return { host, backend, saves, rowSaves, deletes, restores };
}

// ---------------------------------------------------------------- locators

const tbody = () => document.querySelector("tbody")!;
const td = (row: number, col: Col) => tbody().rows[row].cells[COL[col]];
/**
 * The cell's button. Re-query after an edit: the editor replaces it. `at()`
 * wraps it in a locator, which matches by role and name as they are now.
 */
const trigger = (row: number, col: Col) => td(row, col).querySelector("button")!;
const at = (row: number, col: Col) => page.elementLocator(trigger(row, col));
const text = (row: number, col: Col) =>
  td(row, col).querySelector("button span")?.textContent ?? "";
const iconOpacity = (row: number, col: Col) =>
  getComputedStyle(trigger(row, col).querySelector("svg")!).opacity;
const editor = (row: number, col: Col) =>
  td(row, col).querySelector<HTMLInputElement | HTMLSelectElement>("input, select");
const tooltip = () => document.querySelector<HTMLElement>("[popover]")!;
const tooltipOpen = () => tooltip().matches(":popover-open");
const alert = () => page.getByRole("alert");
/** The alert's text; an empty alert is display: none, so role queries can't see it. */
const alertText = () => document.querySelector("[role=alert]")!.textContent;

/** Focus as a keyboard user would, so :focus-visible applies. */
async function keyboardFocus(el: HTMLElement) {
  await userEvent.keyboard("{Shift}");
  el.focus();
}

// ------------------------------------------------------------------- tests

describe("display", () => {
  test("headers, values, option labels and empty cells", async () => {
    mount();
    await expect.element(page.getByRole("table", { name: "Items" })).toBeVisible();
    const headers = page
      .getByRole("columnheader")
      .elements()
      .map((th) => th.textContent);
    expect(headers).toEqual(["Name", "Qty", "Kind", "Due", "SKU", "Actions"]);
    expect(text(0, "name")).toBe("Widget");
    expect(text(0, "qty")).toBe("3");
    expect(text(0, "kind")).toBe("Tool"); // the option's label, not "tool"
    await expect.element(at(1, "due")).toHaveAccessibleName("Empty");
  });

  test("the header row sticks to the top while the rows scroll", async () => {
    mount();
    const scroller = document.querySelector("table")!.parentElement!;
    scroller.style.maxHeight = "90px"; // room for the header and about a row
    scroller.scrollTop = 60;
    await expect.poll(() => scroller.scrollTop).toBe(60);
    const th = document.querySelector("th")!.getBoundingClientRect();
    expect(Math.round(th.top)).toBe(Math.round(scroller.getBoundingClientRect().top + 1)); // inside the 1px border
    const firstRow = tbody().rows[0].getBoundingClientRect();
    expect(firstRow.top).toBeLessThan(th.top); // scrolled up under the header
  });

  test("values don't wrap; a long one is clipped with an ellipsis", async () => {
    mount();
    const value = trigger(0, "name").querySelector("span")!;
    value.textContent = "A very long widget name that keeps going and going";
    trigger(0, "name").style.width = "80px";
    const style = getComputedStyle(value);
    expect([style.whiteSpace, style.textOverflow, style.overflow]).toEqual([
      "nowrap",
      "ellipsis",
      "hidden",
    ]);
    expect(value.scrollWidth).toBeGreaterThan(value.clientWidth);
    expect(value.getClientRects()).toHaveLength(1); // one line
  });

  test("header labels line up with their column's values", () => {
    mount();
    const th = (col: Col) =>
      page.getByRole("columnheader").elements()[COL[col]].querySelector("span")!;
    const textRect = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    const name = trigger(0, "name").querySelector("span")!;
    expect(Math.abs(textRect(th("name")).left - textRect(name).left)).toBeLessThan(1.5);
    const qty = trigger(0, "qty").querySelector("span")!;
    expect(Math.abs(textRect(th("qty")).right - textRect(qty).right)).toBeLessThan(1.5);
  });

  test("number columns align to the end", () => {
    mount();
    expect(trigger(0, "qty").dataset.align).toBe("end");
    expect(trigger(0, "name").dataset.align).toBe("start");
  });
});

describe("sorting", () => {
  const names = () =>
    [...tbody().rows].map((r) => r.cells[COL.name].querySelector("button span")!.textContent);
  const sortBy = (header: string) =>
    page.getByRole("button", { name: `Sort by ${header}` }).click();
  const th = (header: string) => page.getByRole("columnheader", { name: header });

  test("a header's button cycles ascending, descending, unsorted", async () => {
    mount();
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    await expect.element(th("Name")).not.toHaveAttribute("aria-sort");

    await sortBy("Name");
    expect(names()).toEqual(["Gadget", "Relic", "Widget"]);
    await expect.element(th("Name")).toHaveAttribute("aria-sort", "ascending");

    await sortBy("Name");
    expect(names()).toEqual(["Widget", "Relic", "Gadget"]);
    await expect.element(th("Name")).toHaveAttribute("aria-sort", "descending");

    await sortBy("Name");
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    await expect.element(th("Name")).not.toHaveAttribute("aria-sort");
  });

  test("numbers sort as numbers; sorting another column replaces the first", async () => {
    mount();
    await sortBy("Name");
    await sortBy("Qty");
    expect(names()).toEqual(["Gadget", "Relic", "Widget"]); // 0, 1, 3
    await expect.element(th("Name")).not.toHaveAttribute("aria-sort");
    await expect.element(th("Qty")).toHaveAttribute("aria-sort", "ascending");
  });

  test("select columns sort by their labels, and empty values go last", async () => {
    mount();
    await sortBy("Kind");
    expect(names()).toEqual(["Gadget", "Widget", "Relic"]); // Part, Tool, Tool
    await sortBy("Due");
    await sortBy("Due"); // descending: the one date first, empties still last
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
  });

  test("a sorted table moves a row once its saved value changes", async () => {
    mount();
    await sortBy("Name");
    await at(0, "name").click(); // Gadget
    await userEvent.keyboard("Zeppelin{Enter}");
    await expect.poll(names).toEqual(["Relic", "Widget", "Zeppelin"]);
  });
});

describe("column widths", () => {
  const th = (header: string) => page.getByRole("columnheader", { name: header }).element();
  const widthOf = (header: string) => th(header).getBoundingClientRect().width;
  const handle = (header: string) => page.getByRole("separator", { name: `Resize ${header}` });

  /** Press on a header's resize handle, move by dx, release. */
  function drag(header: string, dx: number) {
    const el = handle(header).element();
    const { left, top } = el.getBoundingClientRect();
    const at = (x: number) => ({ bubbles: true, clientX: x, clientY: top + 4, pointerId: 1 });
    el.dispatchEvent(new PointerEvent("pointerdown", { ...at(left), button: 0 }));
    document.dispatchEvent(new PointerEvent("pointermove", at(left + dx)));
    document.dispatchEvent(new PointerEvent("pointerup", at(left + dx)));
  }

  test("the handle is on top where it's drawn, so a real pointer reaches it", () => {
    mount();
    for (const header of ["Name", "Qty", "SKU"]) {
      const el = handle(header).element();
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const r = el.getBoundingClientRect();
      expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), header).toBe(
        el,
      );
      expect(r.right, header).toBeLessThanOrEqual(th(header).getBoundingClientRect().right);
    }
  });

  test("dragging a header's edge resizes only that column, down to a minimum", async () => {
    mount();
    const name = widthOf("Name");
    const qty = widthOf("Qty");
    drag("Name", 60);
    await expect.poll(() => widthOf("Name")).toBeCloseTo(name + 60, -0.5);
    expect(widthOf("Qty")).toBeCloseTo(qty, -0.5);

    drag("Name", -1000);
    await expect.poll(() => widthOf("Name")).toBeCloseTo(56, -0.5);
    // Too narrow for "Widget": clipped on one line, not wrapped
    const value = trigger(0, "name").querySelector("span")!;
    expect(value.scrollWidth).toBeGreaterThan(value.clientWidth);
    expect(value.getClientRects()).toHaveLength(1);
  });

  test("the handle is a splitter: arrows resize by 16px, with Shift by 64px", async () => {
    mount();
    const name = Math.round(widthOf("Name"));
    await keyboardFocus(handle("Name").element() as HTMLElement);
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(handle("Name")).toHaveAttribute("aria-valuenow", String(name + 16));
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    await expect.element(handle("Name")).toHaveAttribute("aria-valuenow", String(name - 48));
    expect(widthOf("Name")).toBeCloseTo(name - 48, -0.5);
  });

  test("collapsing a column hides its cells; expanding brings its width back", async () => {
    mount();
    const name = widthOf("Name");
    await page.getByRole("button", { name: "Collapse Name" }).click();
    await expect.poll(() => widthOf("Name")).toBeCloseTo(40, -0.5);
    // Still named for assistive tech, but its cells are out of reach
    expect(th("Name")).toBeTruthy();
    expect(getComputedStyle(trigger(0, "name")).visibility).toBe("hidden");
    await expect.element(page.getByRole("button", { name: "Widget" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("separator", { name: "Resize Name" }))
      .not.toBeInTheDocument();
    const expand = page.getByRole("button", { name: "Expand Name" });
    await expect.element(expand).toHaveAttribute("aria-expanded", "false");

    await expand.click();
    await expect.poll(() => widthOf("Name")).toBeCloseTo(name, -0.5);
    expect(getComputedStyle(trigger(0, "name")).visibility).toBe("visible");
  });
});

describe("row menu", () => {
  const chevron = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
  const menu = () => document.querySelector<HTMLElement>("[role=menu]")!;
  const menuOpen = () => menu().matches(":popover-open");
  const item = (name: string) => page.getByRole("menuitem", { name });

  test("each row ends with a chevron; it opens the row's menu with focus on the first item", async () => {
    mount();
    for (const row of tbody().rows) {
      expect(row.cells[row.cells.length - 1].querySelector("button")!.ariaLabel).toMatch(
        /^Actions for /,
      );
    }
    await expect.element(chevron("Widget")).toHaveAttribute("aria-haspopup", "menu");
    await chevron("Widget").click();
    await expect.poll(menuOpen).toBe(true);
    await expect.element(page.getByRole("menu", { name: "Actions for Widget" })).toBeVisible();
    await expect.element(item("Edit")).toHaveFocus();
    await expect.element(chevron("Widget")).toHaveAttribute("aria-expanded", "true");
  });

  test("Escape closes it, returns focus to the chevron, and stays away from the shell", async () => {
    mount();
    const seen: string[] = [];
    const onKey = (e: KeyboardEvent) => seen.push(e.key);
    document.addEventListener("keydown", onKey);
    try {
      await keyboardFocus(chevron("Gadget").element() as HTMLElement);
      await userEvent.keyboard("{Enter}");
      await expect.element(item("Edit")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.poll(menuOpen).toBe(false);
      await expect.element(chevron("Gadget")).toHaveFocus();
      await expect.element(chevron("Gadget")).toHaveAttribute("aria-expanded", "false");
      expect(seen).not.toContain("Escape");
    } finally {
      document.removeEventListener("keydown", onKey);
    }
  });

  test("hovering the chevron opens it without taking focus; leaving closes it", async () => {
    mount();
    await chevron("Widget").hover();
    await expect.poll(menuOpen).toBe(true);
    expect(menu().contains(document.activeElement)).toBe(false);
    await page.elementLocator(menu()).hover(); // the pointer can move onto it
    await new Promise((r) => setTimeout(r, 300));
    expect(menuOpen()).toBe(true);
    await page.getByRole("textbox", { name: "before" }).hover();
    await expect.poll(menuOpen).toBe(false);
  });

  test("a click outside closes it", async () => {
    mount();
    await chevron("Widget").click();
    await expect.poll(menuOpen).toBe(true);
    await page.getByRole("textbox", { name: "before" }).click();
    await expect.poll(menuOpen).toBe(false);
  });

  test("Edit is disabled, with the reason, when nothing in the row can be edited", async () => {
    mount();
    await chevron("Relic").click(); // archived
    await expect.element(item("Edit")).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(item("Edit"))
      .toHaveAccessibleDescription("Nothing in this row can be edited");
    await item("Edit").click({ force: true });
    expect(document.querySelector("dialog")).toBeNull();
  });
});

describe("row menu keys", () => {
  test("arrow keys, Home and End move between the items", async () => {
    mount();
    const focused = () => document.activeElement?.textContent;
    await keyboardFocus(
      page.getByRole("button", { name: "Actions for Widget" }).element() as HTMLElement,
    );
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toBe("Edit");
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toBe("Delete");
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toBe("Edit"); // wraps
    await userEvent.keyboard("{End}");
    expect(focused()).toBe("Delete");
    await userEvent.keyboard("{Home}");
    expect(focused()).toBe("Edit");
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{ArrowUp}"); // from the chevron: the last item
    expect(focused()).toBe("Delete");
  });
});

describe("deleting", () => {
  const names = () =>
    [...tbody().rows].map((r) => r.cells[COL.name].querySelector("button span")!.textContent);
  const status = () => document.querySelector("[role=status]")!;
  const confirm = () => page.getByRole("alertdialog", { name: "Delete Widget?" });
  async function askToDelete(name: string) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
  }

  test("asks first; Cancel keeps the row and returns focus", async () => {
    const { deletes } = mount();
    await askToDelete("Widget");
    await expect.element(confirm()).toBeVisible();
    await expect
      .element(confirm())
      .toHaveAccessibleDescription("You can undo this from the message above the table.");
    await expect.element(confirm().getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.keyboard("{Enter}"); // Enter on its own cancels
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    expect(deletes).toEqual([]);
    await expect.element(page.getByRole("button", { name: "Actions for Widget" })).toHaveFocus();
  });

  test("confirming removes the row at once, then offers Undo, which brings it back", async () => {
    const { deletes, restores } = mount();
    await askToDelete("Widget");
    await confirm().getByRole("button", { name: "Delete" }).click();
    // Before the server answers (150ms)
    expect(names()).toEqual(["Gadget", "Relic"]);
    expect(status().textContent).toBe("Deleting Widget…");
    expect(document.activeElement).toBe(status());

    await expect.poll(() => status().textContent).toMatch(/^Deleted Widget\./);
    expect(deletes).toEqual(["a"]);
    expect(names()).toEqual(["Gadget", "Relic"]);

    await page.getByRole("button", { name: "Undo" }).click();
    // At once, before the server: back where it was, and saying so
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    expect(status().textContent).toBe("Restoring Widget…");
    await expect.poll(() => status().textContent).toBe("Restored Widget.");
    expect(restores).toEqual(["a"]);
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    await expect.element(page.getByRole("button", { name: "Actions for Widget" })).toHaveFocus();
    await page.getByRole("button", { name: "Dismiss message" }).click();
    expect(status().textContent).toBe("");
  });

  test("a delete the server rejects puts the row back and says why", async () => {
    const { backend } = mount();
    backend.failNext("Server said no.");
    await askToDelete("Widget");
    await confirm().getByRole("button", { name: "Delete" }).click();
    expect(names()).toEqual(["Gadget", "Relic"]);
    await expect
      .element(alert())
      .toHaveTextContent("Couldn't delete Widget: Server said no. It's back in the table.");
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]);
    expect(status().textContent).toBe("");
  });

  test("a restore the server rejects takes the row away again and says why", async () => {
    const { backend } = mount();
    await askToDelete("Widget");
    await confirm().getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => status().textContent).toMatch(/^Deleted Widget\./);
    backend.failNext("Server said no.");
    await page.getByRole("button", { name: "Undo" }).click();
    expect(names()).toEqual(["Widget", "Gadget", "Relic"]); // the guess
    await expect.element(alert()).toHaveTextContent("Couldn't restore Widget: Server said no.");
    expect(names()).toEqual(["Gadget", "Relic"]);
    expect(status().textContent).toBe("");
  });

  test("Delete is disabled, with the reason, when canDelete locks it", async () => {
    mount();
    await page.getByRole("button", { name: "Actions for Relic" }).click();
    const item = page.getByRole("menuitem", { name: "Delete" });
    await expect.element(item).toHaveAttribute("aria-disabled", "true");
    await expect.element(item).toHaveAccessibleDescription("Archived rows are read-only");
    await item.click({ force: true });
    expect(document.querySelector("dialog")).toBeNull();
  });
});

describe("edit dialog", () => {
  const dialog = (name: string) => page.getByRole("dialog", { name: `Edit ${name}` });
  async function openEdit(name: string) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    await expect.element(dialog(name)).toBeVisible();
    return dialog(name);
  }

  test("has every field; locked ones are read-only with their reason", async () => {
    mount();
    const d = await openEdit("Widget");
    await expect.element(d.getByRole("textbox", { name: "Name" })).toHaveValue("Widget");
    await expect.element(d.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await expect.element(d.getByRole("spinbutton", { name: "Qty" })).toHaveValue(3);
    await expect.element(d.getByRole("combobox", { name: "Kind" })).toHaveValue("tool");
    await expect.element(d.getByLabelText("Due")).toHaveValue("2027-01-10");
    const sku = d.getByRole("textbox", { name: "SKU" });
    await expect.element(sku).toHaveValue("W-1");
    await expect.element(sku).toHaveAttribute("readonly");
    await expect.element(sku).toHaveAccessibleDescription("Locked: Managed by inventory");
  });

  test("Save sends only what changed, closes, and the row shows it", async () => {
    const { rowSaves, saves } = mount();
    const d = await openEdit("Widget");
    await d.getByRole("textbox", { name: "Name" }).fill("Sprocket");
    await d.getByRole("spinbutton", { name: "Qty" }).fill("5");
    await d.getByRole("button", { name: "Save" }).click();
    await expect.element(d.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(rowSaves).toEqual([["a", { name: "Sprocket", qty: 5 }]]);
    expect(saves).toEqual([]); // not cell by cell
    expect(text(0, "name")).toBe("Sprocket");
    expect(text(0, "qty")).toBe("5");
    await expect.element(page.getByRole("button", { name: "Actions for Sprocket" })).toHaveFocus();
  });

  test("Cancel and Escape close it without saving", async () => {
    const { rowSaves } = mount();
    let d = await openEdit("Gadget");
    await d.getByRole("textbox", { name: "Name" }).fill("Nope");
    await d.getByRole("button", { name: "Cancel" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Actions for Gadget" })).toHaveFocus();

    d = await openEdit("Gadget");
    await expect.element(d.getByRole("textbox", { name: "Name" })).toHaveValue("Gadget");
    await userEvent.keyboard("Nope{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(rowSaves).toEqual([]);
    expect(text(1, "name")).toBe("Gadget");
  });

  test("a rejected save stays open with the message; a field's error marks that field", async () => {
    const { backend } = mount();
    backend.failNext("Server said no.");
    const d = await openEdit("Widget");
    await d.getByRole("textbox", { name: "Name" }).fill("Sprocket");
    await d.getByRole("button", { name: "Save" }).click();
    await expect.element(d.getByRole("alert")).toHaveTextContent("Couldn't save: Server said no.");
    expect(text(0, "name")).toBe("Widget");

    await d.getByRole("textbox", { name: "Name" }).fill("");
    await d.getByRole("button", { name: "Save" }).click();
    const name = d.getByRole("textbox", { name: "Name" });
    await expect.element(name).toHaveAttribute("aria-invalid", "true");
    await expect.element(name).toHaveAccessibleDescription("A name is required.");
    await expect.element(name).toHaveFocus();
    await expect.element(d.getByRole("alert")).not.toBeInTheDocument();
  });
});

describe("icons", () => {
  test("hidden until the cell is hovered", async () => {
    mount();
    expect(iconOpacity(0, "name")).toBe("0");
    await at(0, "name").hover();
    await expect.poll(() => iconOpacity(0, "name")).toBe("1");
    expect(iconOpacity(1, "name")).toBe("0");
  });

  test("shown on keyboard focus too", async () => {
    mount();
    await keyboardFocus(trigger(0, "qty"));
    await expect.poll(() => iconOpacity(0, "qty")).toBe("1");
  });

  test("sit on the cell's leading edge, whatever its alignment", () => {
    mount();
    for (const col of ["name", "qty"] as const) {
      const cell = trigger(0, col).getBoundingClientRect();
      const icon = trigger(0, col).querySelector("svg")!.getBoundingClientRect();
      const value = trigger(0, col).querySelector("span")!.getBoundingClientRect();
      expect(icon.left - cell.left, col).toBeLessThan(16); // just the cell's padding
      expect(icon.right, col).toBeLessThanOrEqual(value.left);
    }
    // An end-aligned value still ends at the cell's end
    const qty = trigger(0, "qty").getBoundingClientRect();
    const valueEl = trigger(0, "qty").querySelector("span")!;
    const range = document.createRange();
    range.selectNodeContents(valueEl);
    expect(qty.right - range.getBoundingClientRect().right).toBeLessThan(16);
  });

  test("a pencil on editable cells, a padlock on locked ones", () => {
    mount();
    expect(trigger(0, "name").dataset.state).toBe("editable");
    expect(trigger(0, "sku").dataset.state).toBe("locked");
    expect(trigger(2, "name").dataset.state).toBe("locked"); // archived row
  });
});

describe("locked cells", () => {
  test("say why to screen readers and can't be edited", async () => {
    mount();
    await expect.element(at(0, "sku")).toHaveAttribute("aria-disabled", "true");
    await expect.element(at(0, "sku")).toHaveAccessibleDescription("Locked: Managed by inventory");
    await expect
      .element(at(2, "qty"))
      .toHaveAccessibleDescription("Locked: Archived rows are read-only");
    await at(0, "sku").click({ force: true }); // force: aria-disabled reads as disabled
    await keyboardFocus(trigger(0, "sku"));
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{F2}");
    expect(editor(0, "sku")).toBeNull();
  });

  test("hovering shows the reason in a tooltip; leaving hides it", async () => {
    mount();
    await at(0, "sku").hover();
    await expect.poll(tooltipOpen).toBe(true);
    expect(tooltip().textContent).toBe("Managed by inventory");
    // above the cell
    expect(tooltip().getBoundingClientRect().bottom).toBeLessThanOrEqual(
      trigger(0, "sku").getBoundingClientRect().top,
    );
    await at(0, "name").hover();
    await expect.poll(tooltipOpen).toBe(false);
  });

  test("the pointer can move onto the tooltip", async () => {
    mount();
    await at(0, "sku").hover();
    await expect.poll(tooltipOpen).toBe(true);
    await page.elementLocator(tooltip()).hover();
    await new Promise((r) => setTimeout(r, 300));
    expect(tooltipOpen()).toBe(true);
  });

  test("keyboard focus shows it, Escape and blur hide it", async () => {
    mount();
    await keyboardFocus(trigger(2, "name"));
    await expect.poll(tooltipOpen).toBe(true);
    expect(tooltip().textContent).toBe("Archived rows are read-only");
    await userEvent.keyboard("{Escape}");
    await expect.poll(tooltipOpen).toBe(false);

    await keyboardFocus(trigger(0, "sku"));
    await expect.poll(tooltipOpen).toBe(true);
    await userEvent.keyboard("{Tab}");
    await expect.poll(tooltipOpen).toBe(false);
  });

  test("the pointer leaving one cell doesn't hide the tooltip of a focused other", async () => {
    mount();
    await at(0, "sku").hover();
    await expect.poll(tooltipOpen).toBe(true);
    await keyboardFocus(trigger(2, "qty"));
    await expect.poll(() => tooltip().textContent).toBe("Archived rows are read-only");
    await page.getByRole("textbox", { name: "before" }).hover(); // leaves the SKU cell
    await new Promise((r) => setTimeout(r, 300));
    expect(tooltipOpen()).toBe(true);
  });

  test("editable cells have no tooltip, just a hint", async () => {
    mount();
    await at(0, "name").hover();
    await keyboardFocus(trigger(0, "name"));
    await expect.element(at(0, "name")).toHaveAccessibleDescription("Press Enter to edit.");
    expect(tooltipOpen()).toBe(false);
  });
});

describe("editing", () => {
  test("Enter opens the editor; Enter saves and returns focus to the cell", async () => {
    const { saves } = mount();
    await keyboardFocus(trigger(0, "name"));
    await userEvent.keyboard("{Enter}");
    const input = editor(0, "name")!;
    await expect.element(page.elementLocator(input)).toHaveFocus();
    expect(input.value).toBe("Widget");
    await userEvent.keyboard("Sprocket{Enter}"); // the text was selected, so this replaces it

    expect(saves).toEqual([["a", "name", "Sprocket"]]);
    await expect.element(at(0, "name")).toHaveFocus();
    expect(text(0, "name")).toBe("Sprocket");
  });

  test("F2 opens it too; Escape cancels and returns focus", async () => {
    const { saves } = mount();
    const seen: string[] = [];
    const onKey = (e: KeyboardEvent) => seen.push(e.key);
    document.addEventListener("keydown", onKey);
    try {
      await keyboardFocus(trigger(1, "name"));
      await userEvent.keyboard("{F2}");
      await userEvent.keyboard("Nope{Escape}");
      expect(editor(1, "name")).toBeNull();
      await expect.element(at(1, "name")).toHaveFocus();
      expect(text(1, "name")).toBe("Gadget");
      expect(saves).toEqual([]);
      expect(seen).not.toContain("Escape"); // kept from the shell's Escape handler
    } finally {
      document.removeEventListener("keydown", onKey);
    }
  });

  test("a click opens it; blur saves without pulling focus back", async () => {
    const { saves } = mount();
    await at(1, "name").click();
    await userEvent.keyboard("Doohickey");
    await userEvent.keyboard("{Tab}");
    expect(saves).toEqual([["b", "name", "Doohickey"]]);
    expect(editor(1, "name")).toBeNull();
    expect(document.activeElement).not.toBe(trigger(1, "name"));
  });

  test("saving an unchanged value doesn't call onSave", async () => {
    const { saves } = mount();
    await at(0, "name").click();
    await userEvent.keyboard("{Enter}");
    expect(saves).toEqual([]);
  });

  test("number: saves a number, empty saves null", async () => {
    const { saves } = mount();
    await at(0, "qty").click();
    await userEvent.keyboard("12.5{Enter}");
    await at(1, "qty").click();
    await userEvent.keyboard("{Backspace}{Enter}");
    expect(saves).toEqual([
      ["a", "qty", 12.5],
      ["b", "qty", null],
    ]);
  });

  test("select: arrow keys pick without saving, Enter saves", async () => {
    const { saves } = mount();
    await keyboardFocus(trigger(0, "kind"));
    await userEvent.keyboard("{Enter}");
    const select = editor(0, "kind") as HTMLSelectElement;
    await expect.element(page.elementLocator(select)).toHaveFocus();
    expect(select.value).toBe("tool");
    await userEvent.keyboard("{ArrowDown}");
    expect(select.value).toBe("part");
    expect(saves).toEqual([]);
    await userEvent.keyboard("{Enter}");
    expect(saves).toEqual([["a", "kind", "part"]]);
    expect(text(0, "kind")).toBe("Part");
  });

  test("select: a pointer pick saves at once", async () => {
    const { saves } = mount();
    await at(1, "kind").click();
    // What a mouse pick from the open list looks like to the page
    const select = editor(1, "kind")!;
    select.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    select.value = "kit";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(saves).toEqual([["b", "kind", "kit"]]);
    await expect.poll(() => text(1, "kind")).toBe("Kit");
  });

  test("date: saves YYYY-MM-DD", async () => {
    const { saves } = mount();
    await at(1, "due").click();
    await page.elementLocator(editor(1, "due")!).fill("2027-03-15");
    await userEvent.keyboard("{Enter}");
    expect(saves).toEqual([["b", "due", "2027-03-15"]]);
    expect(text(1, "due")).toBe("2027-03-15");
  });
});

describe("saving", () => {
  test("the new value shows at once, with a busy cell, and stays after the save", async () => {
    mount();
    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    // the fake backend takes 150ms; this is before it answers
    expect(text(0, "name")).toBe("Sprocket");
    expect(trigger(0, "name").getAttribute("aria-busy")).toBe("true");
    await expect.poll(() => trigger(0, "name").getAttribute("aria-busy")).toBeNull();
    expect(text(0, "name")).toBe("Sprocket");
  });

  test("a cell that's saving can't be edited again until it's done", async () => {
    mount();
    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    await at(0, "name").click();
    expect(editor(0, "name")).toBeNull();
  });

  test("a failed save rolls back and says why", async () => {
    const { backend } = mount();
    backend.failNext("Server said no.");
    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    expect(text(0, "name")).toBe("Sprocket");

    await expect
      .element(alert())
      .toHaveTextContent(
        "Couldn't save Name for Widget: Server said no. The previous value is back.",
      );
    expect(text(0, "name")).toBe("Widget");
    expect(trigger(0, "name").hasAttribute("data-error")).toBe(true);
    await expect.element(at(0, "name")).toHaveAccessibleDescription(/Server said no/);

    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect.poll(alertText).toBe("");
    expect(trigger(0, "name").hasAttribute("data-error")).toBe(false);
  });

  test("a reason without a full stop still reads as a sentence", async () => {
    const { backend } = mount();
    backend.failNext("Network down");
    await at(1, "name").click();
    await userEvent.keyboard("Thing{Enter}");
    await expect
      .element(alert())
      .toHaveTextContent(
        "Couldn't save Name for Gadget: Network down. The previous value is back.",
      );
  });

  test("a later successful save of the failed cell clears the error", async () => {
    const { backend } = mount();
    backend.failNext("Server said no.");
    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    await expect.element(alert()).toMatchTextContent("Server said no.");
    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    expect(alertText()).toBe(""); // cleared as the new attempt starts
    await expect.poll(() => trigger(0, "name").getAttribute("aria-busy")).toBeNull();
    expect(text(0, "name")).toBe("Sprocket");
  });
});

test.each([
  ["awaits the refresh", true],
  ["fires the refresh and forgets it", false],
])(
  "rows from a refreshed fetch, onSave %s: the saved value never flickers back",
  async (_, wait) => {
    // The shape Team uses in phase 2: rows are a keyed projection over a
    // fetch, and onSave writes to the server and then refreshes the rows.
    // The guess has to hold until the re-fetched rows land.
    const backend = createFakeBackend({ delay: 100 });
    let table = structuredClone(SEED);
    const host = document.createElement("div");
    document.body.append(host);
    const dispose = render(() => {
      const rows = createProjection<Item[]>(async () => backend.request(() => table), [], {
        key: "id",
      });
      const onSave: SaveHandler<Item> = async (row, column, value) => {
        await backend.request(() => {
          table = table.map((r) => (r.id === row.id ? { ...r, [column.key]: value } : r));
        });
        if (wait) await refresh(rows);
        else void refresh(rows);
      };
      return (
        <Loading fallback={<p>Loading…</p>}>
          <DataTable
            label="Items"
            rows={rows}
            columns={columns}
            rowKey={(r) => r.id}
            onSave={onSave}
          />
        </Loading>
      );
    }, host);
    cleanup = async () => {
      dispose();
      host.remove();
    };

    await expect.element(page.getByRole("table", { name: "Items" })).toBeVisible();
    const seen: string[] = [];
    const observer = new MutationObserver(() => seen.push(text(0, "name")));
    observer.observe(tbody(), { subtree: true, childList: true, characterData: true });

    await at(0, "name").click();
    await userEvent.keyboard("Sprocket{Enter}");
    await expect
      .poll(() => trigger(0, "name").getAttribute("aria-busy"), { timeout: 3000 })
      .toBeNull();
    await new Promise((r) => setTimeout(r, 300));
    observer.disconnect();

    expect(text(0, "name")).toBe("Sprocket");
    const first = seen.indexOf("Sprocket");
    expect(first).toBeGreaterThanOrEqual(0);
    expect(seen.slice(first)).not.toContain("Widget");
  },
);

test("the Edit dialog closes onto rows that already hold the saved values", async () => {
  // The slices' shape: rows are a projection over a fetch, and onSaveRow
  // writes to the server and fires a refresh it doesn't wait for
  const backend = createFakeBackend({ delay: 100 });
  let table = structuredClone(SEED);
  const host = document.createElement("div");
  document.body.append(host);
  const dispose = render(() => {
    const rows = createProjection<Item[]>(async () => backend.request(() => table), [], {
      key: "id",
    });
    const onSave: SaveHandler<Item> = async () => {};
    const onSaveRow: RowSaveHandler<Item> = async (row, changes) => {
      await backend.request(() => {
        table = table.map((r) => (r.id === row.id ? { ...r, ...changes } : r));
      });
      void refresh(rows);
    };
    return (
      <Loading fallback={<p>Loading…</p>}>
        <DataTable
          label="Items"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          rowLabel={(r) => r.name}
          onSave={onSave}
          onSaveRow={onSaveRow}
        />
      </Loading>
    );
  }, host);
  cleanup = async () => {
    for (const d of document.querySelectorAll("dialog")) d.close();
    dispose();
    host.remove();
  };

  await expect.element(page.getByRole("table", { name: "Items" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for Widget" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Sprocket");
  const seen: string[] = [];
  const observer = new MutationObserver(() => seen.push(text(0, "name")));
  observer.observe(tbody(), { subtree: true, childList: true, characterData: true });
  await page.getByRole("button", { name: "Save" }).click();
  // Behind the dialog the cell already shows the new value, busy
  await expect.poll(() => text(0, "name")).toBe("Sprocket");
  expect(trigger(0, "name").getAttribute("aria-busy")).toBe("true");

  await expect.element(page.getByRole("dialog"), { timeout: 3000 }).not.toBeInTheDocument();
  await expect.poll(() => trigger(0, "name").getAttribute("aria-busy")).toBeNull();
  await new Promise((r) => setTimeout(r, 300));
  observer.disconnect();
  expect(text(0, "name")).toBe("Sprocket");
  // Never back to the old value while the refresh was landing
  expect(seen.slice(seen.indexOf("Sprocket"))).not.toContain("Widget");
});
