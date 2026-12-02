import "@/App.css";
import { render } from "@solidjs/web";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { settingsServer } from "../api";
import SettingsPage from "./SettingsPage";

// Seed order (see api.ts)
const ROW = { name: 0, timeout: 2, apiUrl: 4 } as const;
const COL = { setting: 0, value: 1, source: 2 } as const;

// Wide enough that the table never scrolls sideways (a scroll closes its menu)
beforeAll(async () => {
  await page.viewport(1280, 800);
});

let cleanup: (() => Promise<void>) | undefined;
beforeEach(() => {
  settingsServer.reset();
  settingsServer.backend.settings.delay = 30;
});
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  settingsServer.reset();
});

async function mount() {
  const host = document.createElement("div");
  host.style.padding = "48px 16px"; // room for the tooltip above the first row
  document.body.append(host);
  const dispose = render(
    () => (
      <>
        <input aria-label="before" />
        <SettingsPage />
      </>
    ),
    host,
  );
  cleanup = async () => {
    // A modal dialog left open makes the rest of the page inert
    for (const d of document.querySelectorAll("dialog")) d.close();
    // Park the pointer where the next test won't render a cell
    await page.elementLocator(host.querySelector("input")!).hover();
    dispose();
    host.remove();
  };
  await expect.element(page.getByRole("table", { name: "Settings" })).toBeVisible();
}

// The cell's button; re-query after an edit (the editor replaces it)
const trigger = (row: keyof typeof ROW, col: keyof typeof COL) =>
  document.querySelector("tbody")!.rows[ROW[row]].cells[COL[col]].querySelector("button")!;
const at = (row: keyof typeof ROW, col: keyof typeof COL) => page.elementLocator(trigger(row, col));
const text = (row: keyof typeof ROW, col: keyof typeof COL) =>
  trigger(row, col).querySelector("span")!.textContent;
const tooltip = () => document.querySelector<HTMLElement>("[popover]")!;

async function edit(row: keyof typeof ROW, value: string) {
  await at(row, "value").click();
  await userEvent.keyboard(`{Control>}a{/Control}${value}{Enter}`);
}

test("shows the heading, then the settings", async () => {
  await mount();
  await expect.element(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  expect(page.getByRole("row").all()).toHaveLength(8); // header + 7 settings
  expect(text("name", "value")).toBe("Acme");
  expect(text("apiUrl", "source")).toBe("Environment");
});

describe("locking", () => {
  test("setting names are locked", async () => {
    await mount();
    await expect.element(at("name", "setting")).toHaveAttribute("aria-disabled", "true");
    await expect.element(at("name", "setting")).toHaveAccessibleDescription("Locked: Setting name");
  });

  test("an environment value is locked; a workspace value is editable", async () => {
    await mount();
    await expect
      .element(at("apiUrl", "value"))
      .toHaveAccessibleDescription("Locked: Set by environment");
    await expect.element(at("name", "value")).toHaveAccessibleDescription("Press Enter to edit.");
    expect(trigger("name", "value").dataset.state).toBe("editable");
  });

  test("the source column is locked", async () => {
    await mount();
    await expect
      .element(at("name", "source"))
      .toHaveAccessibleDescription("Locked: Follows where the value is set");
  });

  test("hovering a locked value shows why", async () => {
    await mount();
    await at("apiUrl", "value").hover();
    await expect.poll(() => tooltip().matches(":popover-open")).toBe(true);
    expect(tooltip().textContent).toBe("Set by environment");
  });
});

describe("saving", () => {
  test("a workspace value saves to the server", async () => {
    await mount();
    await edit("name", "Acme Ltd");
    expect(text("name", "value")).toBe("Acme Ltd");
    await expect.poll(() => trigger("name", "value").getAttribute("aria-busy")).toBeNull();
    expect(text("name", "value")).toBe("Acme Ltd");
    expect(settingsServer.table[ROW.name].value).toBe("Acme Ltd");
  });

  test("a save the server rejects rolls back and says why", async () => {
    await mount();
    settingsServer.backend.failNext("Server unavailable");
    await edit("name", "Acme Ltd");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Value for workspace.name: Server unavailable. The previous value is back.",
      );
    expect(text("name", "value")).toBe("Acme");
    expect(settingsServer.table[ROW.name].value).toBe("Acme");
  });

  test("an invalid count is refused before it reaches the server", async () => {
    await mount();
    await edit("timeout", "0");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Value for session.timeout_minutes: Enter a whole number of 1 or more. The previous value is back.",
      );
    expect(text("timeout", "value")).toBe("30");
    expect(settingsServer.table[ROW.timeout].value).toBe("30");
  });
});

describe("row menu", () => {
  const menuFor = (key: string) => page.getByRole("button", { name: `Actions for ${key}` });

  test("Edit changes the value; the key and source are read-only", async () => {
    await mount();
    await menuFor("workspace.name").click();
    await expect.element(page.getByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const d = page.getByRole("dialog", { name: "Edit workspace.name" });
    await expect
      .element(d.getByRole("textbox", { name: "Setting" }))
      .toHaveAccessibleDescription("Locked: Setting name");
    await d.getByRole("textbox", { name: "Value" }).fill("Acme Ltd");
    await d.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(settingsServer.table[ROW.name].value).toBe("Acme Ltd");
    expect(text("name", "value")).toBe("Acme Ltd");
  });

  test("an invalid count is marked in the dialog", async () => {
    await mount();
    await menuFor("session.timeout_minutes").click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const d = page.getByRole("dialog", { name: "Edit session.timeout_minutes" });
    await d.getByRole("textbox", { name: "Value" }).fill("0");
    await d.getByRole("button", { name: "Save" }).click();
    await expect
      .element(d.getByRole("textbox", { name: "Value" }))
      .toHaveAccessibleDescription("Enter a whole number of 1 or more.");
    expect(settingsServer.table[ROW.timeout].value).toBe("30");
  });

  test("an environment setting's Edit is disabled, and says why", async () => {
    await mount();
    await menuFor("api.base_url").click();
    const edit = page.getByRole("menuitem", { name: "Edit" });
    await expect.element(edit).toHaveAttribute("aria-disabled", "true");
    await expect.element(edit).toHaveAccessibleDescription("Set by environment");
  });
});
