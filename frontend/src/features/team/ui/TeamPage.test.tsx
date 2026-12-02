import "@/App.css";
import { render } from "@solidjs/web";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { createMembers, MembersContext, membersServer, type Members } from "@/entities/member";
import { createSession, SessionContext } from "@/entities/session";
import TeamPage from "./TeamPage";

// Seed order (see entities/member/api.ts); signed in as Grace
const ROW = { amina: 0, grace: 1, linus: 2 } as const;
const COL = { name: 0, email: 1, role: 2, status: 3, joined: 4 } as const;
type Row = keyof typeof ROW;
type Col = keyof typeof COL;

// Wide enough that the table never scrolls sideways (a scroll closes its menu)
beforeAll(async () => {
  await page.viewport(1280, 800);
});

let cleanup: (() => Promise<void>) | undefined;
beforeEach(() => {
  membersServer.reset();
  membersServer.backend.settings.delay = 30;
});
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  membersServer.reset();
});

/** The page with the providers RootLayout gives it, signed in as Grace (m2). */
async function mount() {
  let members!: Members;
  const host = document.createElement("div");
  host.style.padding = "48px 16px"; // room for the tooltip above the first row
  document.body.append(host);
  const dispose = render(() => {
    members = createMembers();
    return (
      <SessionContext value={createSession("m2")}>
        <MembersContext value={members}>
          <input aria-label="before" />
          <TeamPage />
        </MembersContext>
      </SessionContext>
    );
  }, host);
  cleanup = async () => {
    // A modal dialog left open makes the rest of the page inert
    for (const d of document.querySelectorAll("dialog")) d.close();
    // Park the pointer where the next test won't render a cell
    await page.elementLocator(host.querySelector("input")!).hover();
    dispose();
    host.remove();
  };
  await expect.element(page.getByRole("table", { name: "Team members" })).toBeVisible();
  return members;
}

// The cell's button; re-query after an edit (the editor replaces it)
const trigger = (row: Row, col: Col) =>
  document.querySelector("tbody")!.rows[ROW[row]].cells[COL[col]].querySelector("button")!;
const at = (row: Row, col: Col) => page.elementLocator(trigger(row, col));
const text = (row: Row, col: Col) => trigger(row, col).querySelector("span")!.textContent;
const serverRow = (id: string) => membersServer.table.find((m) => m.id === id)!;
const settled = (row: Row, col: Col) =>
  expect.poll(() => trigger(row, col).getAttribute("aria-busy")).toBeNull();

/** Open a role dropdown with the keyboard, move by `steps`, press Enter. */
async function pickRole(row: Row, steps: "{ArrowUp}" | "{ArrowDown}") {
  await userEvent.keyboard("{Shift}"); // keyboard modality, as a keyboard user
  trigger(row, "role").focus();
  await userEvent.keyboard(`{Enter}${steps}{Enter}`);
}

test("shows who is signed in, then the members", async () => {
  await mount();
  await expect.element(page.getByRole("heading", { level: 1, name: "Team" })).toBeVisible();
  await expect.element(page.getByText(/Signed in as\s*Grace Hopper\s*\(Admin\)/)).toBeVisible();
  expect(page.getByRole("row").all()).toHaveLength(7); // header + 6 members
  expect(text("amina", "role")).toBe("Owner");
  expect(text("linus", "status")).toBe("Active");
  expect(text("amina", "joined")).toBe("14 Feb 2023");
});

describe("locking", () => {
  test("email and joined are managed by SSO", async () => {
    await mount();
    for (const col of ["email", "joined"] as const) {
      await expect.element(at("linus", col)).toHaveAttribute("aria-disabled", "true");
      await expect.element(at("linus", col)).toHaveAccessibleDescription("Locked: Managed by SSO");
    }
  });

  test("your own role is locked", async () => {
    await mount();
    await expect
      .element(at("grace", "role"))
      .toHaveAccessibleDescription("Locked: You can't change your own role");
  });

  test("the owner's role is locked", async () => {
    await mount();
    await expect
      .element(at("amina", "role"))
      .toHaveAccessibleDescription("Locked: The owner's role can't be changed");
  });

  test("hovering a locked role shows why", async () => {
    await mount();
    await at("amina", "role").hover();
    const tooltip = document.querySelector<HTMLElement>("[popover]")!;
    await expect.poll(() => tooltip.matches(":popover-open")).toBe(true);
    expect(tooltip.textContent).toBe("The owner's role can't be changed");
  });

  test("names, statuses and other members' roles are editable", async () => {
    await mount();
    for (const [row, col] of [
      ["linus", "role"],
      ["grace", "name"],
      ["grace", "status"],
      ["amina", "status"],
    ] as const) {
      expect(trigger(row, col).dataset.state, `${row} ${col}`).toBe("editable");
    }
  });
});

describe("saving", () => {
  test("the role dropdown offers admin, member and viewer", async () => {
    await mount();
    await at("linus", "role").click();
    const select = document.querySelector("tbody select") as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(["Admin", "Member", "Viewer"]);
    await userEvent.keyboard("{Escape}");
  });

  test("a role change saves and updates the shared member list", async () => {
    const members = await mount();
    await pickRole("linus", "{ArrowUp}"); // Member -> Admin
    expect(text("linus", "role")).toBe("Admin");
    await settled("linus", "role");
    expect(text("linus", "role")).toBe("Admin");
    expect(serverRow("m3").role).toBe("admin");
    expect(members.byId("m3")?.role).toBe("admin"); // what Projects reads
  });

  test("a save the server rejects rolls back and says why", async () => {
    await mount();
    membersServer.backend.failNext("Server unavailable");
    await pickRole("linus", "{ArrowDown}"); // Member -> Viewer
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Role for Linus Okafor: Server unavailable. The previous value is back.",
      );
    expect(text("linus", "role")).toBe("Member");
    expect(serverRow("m3").role).toBe("member");
  });

  test("an empty name is refused before it reaches the server", async () => {
    await mount();
    await at("linus", "name").click();
    await userEvent.keyboard("{Backspace}{Enter}"); // the text is selected; clear it
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Couldn't save Name for Linus Okafor: A name is required. The previous value is back.",
      );
    expect(text("linus", "name")).toBe("Linus Okafor");
    expect(serverRow("m3").name).toBe("Linus Okafor");
  });
});

describe("row menu", () => {
  const menuFor = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
  const item = (name: string) => page.getByRole("menuitem", { name });
  const names = () =>
    [...document.querySelector("tbody")!.rows].map((r) => r.cells[COL.name].textContent);
  async function openEdit(name: string) {
    await menuFor(name).click();
    await item("Edit").click();
    const dialog = page.getByRole("dialog", { name: `Edit ${name}` });
    await expect.element(dialog).toBeVisible();
    return dialog;
  }

  test("Edit saves several fields at once; SSO fields are read-only", async () => {
    await mount();
    const d = await openEdit("Linus Okafor");
    const email = d.getByRole("textbox", { name: "Email" });
    await expect.element(email).toHaveAttribute("readonly");
    await expect.element(email).toHaveAccessibleDescription("Locked: Managed by SSO");
    await d.getByRole("textbox", { name: "Name" }).fill("Linus O.");
    await d.getByRole("combobox", { name: "Status" }).selectOptions("suspended");
    await d.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(serverRow("m3")).toMatchObject({ name: "Linus O.", status: "suspended" });
    expect(text("linus", "name")).toBe("Linus O.");
    expect(text("linus", "status")).toBe("Suspended");
  });

  test("your own role is read-only in the dialog too", async () => {
    await mount();
    const d = await openEdit("Grace Hopper");
    const role = d.getByRole("textbox", { name: "Role" });
    await expect.element(role).toHaveValue("Admin");
    await expect
      .element(role)
      .toHaveAccessibleDescription("Locked: You can't change your own role");
  });

  test("an empty name is marked in the dialog and nothing is sent", async () => {
    await mount();
    const d = await openEdit("Linus Okafor");
    await d.getByRole("textbox", { name: "Name" }).fill(" ");
    await d.getByRole("button", { name: "Save" }).click();
    const field = d.getByRole("textbox", { name: "Name" });
    await expect.element(field).toHaveAccessibleDescription("A name is required.");
    expect(serverRow("m3").name).toBe("Linus Okafor");
  });

  test("you can't delete yourself or the owner", async () => {
    await mount();
    await menuFor("Grace Hopper").click();
    await expect.element(item("Delete")).toHaveAccessibleDescription("You can't delete yourself");
    await userEvent.keyboard("{Escape}");
    await menuFor("Amina Wanjiru").click();
    await expect.element(item("Delete")).toHaveAccessibleDescription("The owner can't be deleted");
    await expect.element(item("Delete")).toHaveAttribute("aria-disabled", "true");
  });

  test("deleting a member, then undoing it", async () => {
    const members = await mount();
    await menuFor("Diego Ramos").click();
    await item("Delete").click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    expect(names()).not.toContain("Diego Ramos");
    await expect
      .poll(() => document.querySelector("[role=status]")!.textContent)
      .toMatch(/^Deleted Diego Ramos\./);
    expect(membersServer.table.some((m) => m.id === "m5")).toBe(false);
    expect(members.byId("m5")).toBeUndefined();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect
      .poll(() => document.querySelector("[role=status]")!.textContent)
      .toBe("Restored Diego Ramos.");
    expect(names()).toContain("Diego Ramos");
    expect(members.byId("m5")?.name).toBe("Diego Ramos");
  });

  test("a delete the server refuses keeps the member and says why", async () => {
    await mount();
    // What Projects' server registers for members who own projects
    const stop = membersServer.refuseDeleteWhen((id) =>
      id === "m3" ? "They own 1 project. Reassign it first." : undefined,
    );
    try {
      await menuFor("Linus Okafor").click();
      await item("Delete").click();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(
          "Couldn't delete Linus Okafor: They own 1 project. Reassign it first. It's back in the table.",
        );
      expect(names()).toContain("Linus Okafor");
    } finally {
      stop();
    }
  });
});
