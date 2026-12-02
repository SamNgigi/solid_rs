import "@/App.css";
import { render } from "@solidjs/web";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { createMembers, MembersContext, membersServer, type Members } from "@/entities/member";
import { createSession, SessionContext } from "@/entities/session";
import TeamPage from "./TeamPage";

// Seed order (see entities/member/api.ts); signed in as Grace
const ROW = { amina: 0, grace: 1, linus: 2 } as const;
const COL = { name: 0, email: 1, role: 2, status: 3, joined: 4 } as const;
type Row = keyof typeof ROW;
type Col = keyof typeof COL;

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
    expect(members.byId("m3")?.role).toBe("admin"); // what Projects will read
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
