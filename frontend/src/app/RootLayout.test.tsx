import "@/App.css";
import { createRouter, memoryHistory } from "@solidjs/router";
import { render } from "@solidjs/web";
import { afterEach, expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { membersServer } from "@/entities/member";
import RootLayout from "./RootLayout";
import { appRoutes } from "./routes";

const DESKTOP = [1280, 800] as const;
const MOBILE = [600, 800] as const;

let unmount: (() => Promise<void>) | undefined;
afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  membersServer.reset(); // undo any edit a test made through the Team page
});

/** The app at `url`, on an in-memory history so the test page never navigates. */
async function mount(url: string, [width, height]: readonly [number, number] = DESKTOP) {
  await page.viewport(width, height);
  const Router = createRouter({ routes: appRoutes, history: memoryHistory(url) });
  const host = document.createElement("div");
  document.body.append(host);
  const dispose = render(
    () => <Router>{(props) => <RootLayout>{props.children}</RootLayout>}</Router>,
    host,
  );
  const main = host.querySelector("main")!;
  unmount = async () => {
    // Park the pointer off the shell's corner (see AppShell.test.tsx)
    await page.elementLocator(main).hover({ force: true });
    dispose();
    host.remove();
  };
  return { main: page.elementLocator(main) };
}

const heading = (name: string) => page.getByRole("heading", { level: 1, name });
const sideLink = (name: string) =>
  page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });

test("/ redirects to the dashboard and marks its link", async () => {
  await mount("/");
  await expect.element(heading("Dashboard")).toBeVisible();
  await expect.element(sideLink("Dashboard")).toHaveAttribute("aria-current", "page");
});

test.each(["Team", "Projects", "Settings"])("/%s renders its page", async (name) => {
  await mount(`/${name.toLowerCase()}`);
  await expect.element(heading(name)).toBeVisible();
  await expect.element(sideLink(name)).toHaveAttribute("aria-current", "page");
});

test.each([
  ["/team", "Team members"],
  ["/projects", "Projects"],
  ["/settings", "Settings"],
])("%s renders its slice's table", async (url, table) => {
  await mount(url);
  // The fake backends take 400ms by default
  await expect.element(page.getByRole("table", { name: table }), { timeout: 3000 }).toBeVisible();
});

test("Team reads the signed-in member from the layout", async () => {
  await mount("/team");
  await expect
    .element(page.getByText(/Signed in as\s*Grace Hopper/), { timeout: 3000 })
    .toBeVisible();
});

test("a rename in Team shows up as a project owner on /projects", async () => {
  await mount("/team");
  const team = page.getByRole("table", { name: "Team members" });
  await team.getByRole("button", { name: "Linus Okafor", exact: true }).click({ timeout: 3000 });
  await userEvent.keyboard("{Control>}a{/Control}Linus Okafor-Mensah{Enter}");
  // Saved, and the shared member list re-fetched (the fake backend takes 400ms)
  await expect
    .poll(() => document.querySelector("tbody [aria-busy]"), { timeout: 3000 })
    .toBeNull();
  expect(membersServer.table.find((m) => m.id === "m3")?.name).toBe("Linus Okafor-Mensah");

  await sideLink("Projects").click();
  await expect.element(heading("Projects")).toBeVisible();
  // Linus owns "Mobile app MVP"; the owner column reads the same member list
  const mobile = page.getByRole("table", { name: "Projects" }).getByRole("row", {
    name: /Mobile app MVP/,
  });
  await expect
    .element(mobile.getByRole("button", { name: "Linus Okafor-Mensah" }), { timeout: 3000 })
    .toBeVisible();
});

test("Team can't delete a member who owns a project (Projects' server refuses)", async () => {
  await mount("/team");
  const team = page.getByRole("table", { name: "Team members" });
  await team.getByRole("button", { name: "Actions for Linus Okafor" }).click({ timeout: 3000 });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect
    .element(page.getByRole("alert"), { timeout: 3000 })
    .toHaveTextContent(
      "Couldn't delete Linus Okafor: They own 1 project. Reassign it first. It's back in the table.",
    );
  expect(membersServer.table.some((m) => m.id === "m3")).toBe(true);
});

test("following a side link moves the page, the current link and focus", async () => {
  const { main } = await mount("/dashboard");
  await sideLink("Team").click();
  await expect.element(heading("Team")).toBeVisible();
  await expect.element(sideLink("Team")).toHaveAttribute("aria-current", "page");
  await expect.element(sideLink("Dashboard")).not.toHaveAttribute("aria-current");
  await expect.element(main).toHaveFocus();
});

test("a nested path keeps its section's link active", async () => {
  await mount("/team/42");
  // Not found (no such route yet), but the Team section still lights up
  await expect.element(heading("Page not found")).toBeVisible();
  await expect.element(sideLink("Team")).toHaveAttribute("data-active");
  await expect.element(sideLink("Team")).not.toHaveAttribute("aria-current");
});

test("an unknown path shows the not-found page", async () => {
  await mount("/nope");
  await expect.element(heading("Page not found")).toBeVisible();
});

test("mobile: a link in the drawer closes it and focus lands on the new page", async () => {
  const { main } = await mount("/dashboard", MOBILE);
  const toggle = page.getByRole("button", { name: /sidebar$/ });
  await toggle.click();
  await expect.element(sideLink("Dashboard")).toHaveFocus(); // drawer open, focus inside
  await sideLink("Settings").click();
  await expect.element(heading("Settings")).toBeVisible();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(main).toHaveFocus();
});
