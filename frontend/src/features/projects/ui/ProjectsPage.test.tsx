import "@/App.css";
import { render } from "@solidjs/web";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { createMembers, MembersContext, membersServer } from "@/entities/member";
import { projectsServer } from "../api";
import ProjectsPage from "./ProjectsPage";

// Seed order (see api.ts)
const ROW = { website: 0, mobile: 1, warehouse: 2, support: 3, brand: 4, legacy: 5 } as const;
const COL = { name: 0, owner: 1, status: 2, budget: 3, spent: 4, remaining: 5, due: 6 } as const;
type Row = keyof typeof ROW;
type Col = keyof typeof COL;

// Wide enough that the table never scrolls sideways (a scroll closes its menu)
beforeAll(async () => {
  await page.viewport(1280, 800);
});

let cleanup: (() => Promise<void>) | undefined;
beforeEach(() => {
  for (const server of [projectsServer, membersServer]) {
    server.reset();
    server.backend.settings.delay = 30;
  }
});
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  projectsServer.reset();
  membersServer.reset();
});

/** The page with the member list RootLayout gives it. */
async function mount() {
  const host = document.createElement("div");
  host.style.padding = "48px 16px"; // room for the tooltip above the first row
  document.body.append(host);
  const dispose = render(
    () => (
      <MembersContext value={createMembers()}>
        <input aria-label="before" />
        <ProjectsPage />
      </MembersContext>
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
  await expect.element(page.getByRole("table", { name: "Projects" })).toBeVisible();
}

// The cell's button; re-query after an edit (the editor replaces it)
const trigger = (row: Row, col: Col) =>
  document.querySelector("tbody")!.rows[ROW[row]].cells[COL[col]].querySelector("button")!;
const at = (row: Row, col: Col) => page.elementLocator(trigger(row, col));
const text = (row: Row, col: Col) => trigger(row, col).querySelector("span")!.textContent;
const serverRow = (id: string) => projectsServer.table.find((p) => p.id === id)!;
const settled = (row: Row, col: Col) =>
  expect.poll(() => trigger(row, col).getAttribute("aria-busy")).toBeNull();
const editor = () =>
  document.querySelector<HTMLInputElement | HTMLSelectElement>("tbody :is(input, select)");

/** Open a dropdown with the keyboard, move by `steps`, press Enter. */
async function pick(row: Row, col: Col, steps: string) {
  await userEvent.keyboard("{Shift}"); // keyboard modality, as a keyboard user
  trigger(row, col).focus();
  await userEvent.keyboard(`{Enter}${steps}{Enter}`);
}

/** Click a text or number cell, replace its value, press Enter. */
async function type(row: Row, col: Col, value: string) {
  await at(row, col).click();
  await userEvent.keyboard(`{Control>}a{/Control}${value}{Enter}`);
}

test("shows the heading, then the projects with their owners", async () => {
  await mount();
  await expect.element(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
  expect(page.getByRole("row").all()).toHaveLength(7); // header + 6 projects
  expect(text("website", "owner")).toBe("Grace Hopper");
  expect(text("warehouse", "status")).toBe("On hold");
  expect(text("legacy", "status")).toBe("Archived");
  expect(text("website", "budget")).toBe("$48,000");
  expect(text("website", "spent")).toBe("$31,250");
  expect(text("website", "remaining")).toBe("$16,750");
  expect(text("support", "remaining")).toBe("-$3,150"); // over budget
  expect(text("website", "due")).toBe("31 Mar 2027");
  expect(text("warehouse", "due")).toMatch(/Empty$/); // no due date
});

describe("locking", () => {
  test("spent comes from billing", async () => {
    await mount();
    await expect.element(at("website", "spent")).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(at("website", "spent"))
      .toHaveAccessibleDescription("Locked: From billing");
  });

  test("remaining is calculated", async () => {
    await mount();
    await expect
      .element(at("website", "remaining"))
      .toHaveAccessibleDescription("Locked: Calculated");
  });

  test("every cell of an archived project is locked for that reason", async () => {
    await mount();
    for (const col of Object.keys(COL) as Col[]) {
      await expect
        .element(at("legacy", col), { message: col })
        .toHaveAccessibleDescription("Locked: Archived projects are read-only");
    }
  });

  test("the other cells of an active project are editable", async () => {
    await mount();
    for (const col of ["name", "owner", "status", "budget", "due"] as const) {
      expect(trigger("website", col).dataset.state, col).toBe("editable");
    }
  });

  test("hovering an archived cell shows why", async () => {
    await mount();
    await at("legacy", "budget").hover();
    const tooltip = document.querySelector<HTMLElement>("[popover]")!;
    await expect.poll(() => tooltip.matches(":popover-open")).toBe(true);
    expect(tooltip.textContent).toBe("Archived projects are read-only");
  });
});

describe("saving", () => {
  test("the owner dropdown lists every member by name", async () => {
    await mount();
    await at("website", "owner").click();
    const select = editor() as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual([
      "Amina Wanjiru",
      "Diego Ramos",
      "Grace Hopper",
      "Linus Okafor",
      "Mei Tanaka",
      "Sana Iqbal",
    ]);
    expect(select.value).toBe("m2");
    await userEvent.keyboard("{Escape}");
  });

  test("the status dropdown doesn't offer archiving", async () => {
    await mount();
    await at("website", "status").click();
    const select = editor() as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual([
      "Planned",
      "Active",
      "On hold",
      "Completed",
    ]);
    await userEvent.keyboard("{Escape}");
  });

  test("an owner change saves to the server", async () => {
    await mount();
    await pick("website", "owner", "{ArrowDown}"); // Grace Hopper -> Linus Okafor
    expect(text("website", "owner")).toBe("Linus Okafor");
    await settled("website", "owner");
    expect(text("website", "owner")).toBe("Linus Okafor");
    expect(serverRow("p1").owner).toBe("m3");
  });

  test("a budget change saves, and remaining follows once the list is back", async () => {
    await mount();
    await type("website", "budget", "50000");
    expect(text("website", "budget")).toBe("$50,000");
    await settled("website", "budget");
    expect(serverRow("p1").budget).toBe(50000);
    await expect.poll(() => text("website", "remaining")).toBe("$18,750");
  });

  test("a due date can be set", async () => {
    await mount();
    await at("warehouse", "due").click();
    await page.elementLocator(editor()!).fill("2027-06-30");
    await userEvent.keyboard("{Enter}");
    await settled("warehouse", "due");
    expect(text("warehouse", "due")).toBe("30 Jun 2027");
    expect(serverRow("p3").due).toBe("2027-06-30");
  });

  test("a save the server rejects rolls back and says why", async () => {
    await mount();
    projectsServer.backend.failNext("Server unavailable");
    await type("website", "name", "Site relaunch");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Name for Website relaunch: Server unavailable. The previous value is back.",
      );
    expect(text("website", "name")).toBe("Website relaunch");
    expect(serverRow("p1").name).toBe("Website relaunch");
  });

  test("a fractional budget is refused before it reaches the server", async () => {
    await mount();
    await type("website", "budget", "12.5");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Budget for Website relaunch: Enter a whole amount of 0 or more. The previous value is back.",
      );
    expect(text("website", "budget")).toBe("$48,000");
    expect(serverRow("p1").budget).toBe(48000);
  });
});

describe("row menu", () => {
  const menuFor = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
  const item = (name: string) => page.getByRole("menuitem", { name });
  const names = () =>
    [...document.querySelector("tbody")!.rows].map(
      (r) => r.cells[COL.name].querySelector("button span")!.textContent,
    );
  const status = () => document.querySelector("[role=status]")!.textContent;

  test("Edit saves several fields at once, and remaining follows", async () => {
    await mount();
    await menuFor("Website relaunch").click();
    await item("Edit").click();
    const d = page.getByRole("dialog", { name: "Edit Website relaunch" });
    await expect.element(d.getByRole("combobox", { name: "Owner" })).toHaveValue("m2");
    await expect
      .element(d.getByRole("textbox", { name: "Remaining" }))
      .toHaveAccessibleDescription("Locked: Calculated");
    await d.getByRole("spinbutton", { name: "Budget" }).fill("50000");
    await d.getByLabelText("Due").fill("2027-06-30");
    await d.getByRole("combobox", { name: "Owner" }).selectOptions("m3");
    await d.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(serverRow("p1")).toMatchObject({ budget: 50000, due: "2027-06-30", owner: "m3" });
    await expect.poll(() => text("website", "remaining")).toBe("$18,750");
    expect(text("website", "owner")).toBe("Linus Okafor");
  });

  test("a fractional budget is marked in the dialog", async () => {
    await mount();
    await menuFor("Website relaunch").click();
    await item("Edit").click();
    const d = page.getByRole("dialog", { name: "Edit Website relaunch" });
    await d.getByRole("spinbutton", { name: "Budget" }).fill("12.5");
    await d.getByRole("button", { name: "Save" }).click();
    await expect
      .element(d.getByRole("spinbutton", { name: "Budget" }))
      .toHaveAccessibleDescription("Enter a whole amount of 0 or more.");
    expect(serverRow("p1").budget).toBe(48000);
  });

  test("an archived project can't be edited or deleted, and says why", async () => {
    await mount();
    await menuFor("Legacy billing sunset").click();
    for (const name of ["Edit", "Delete"]) {
      await expect.element(item(name)).toHaveAttribute("aria-disabled", "true");
      await expect
        .element(item(name))
        .toHaveAccessibleDescription("Archived projects are read-only");
    }
  });

  test("deleting a project, then undoing it", async () => {
    await mount();
    await menuFor("Support portal").click();
    await item("Delete").click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    expect(names()).not.toContain("Support portal");
    await expect.poll(status).toMatch(/^Deleted Support portal\./);
    expect(projectsServer.table.some((p) => p.id === "p4")).toBe(false);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(status).toBe("Restored Support portal.");
    expect(names()).toEqual([
      "Website relaunch",
      "Mobile app MVP",
      "Data warehouse migration",
      "Support portal",
      "Brand refresh",
      "Legacy billing sunset",
    ]);
  });
});
