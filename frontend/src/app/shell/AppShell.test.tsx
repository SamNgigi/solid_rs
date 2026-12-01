import "@/App.css";
import { render } from "@solidjs/web";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vite-plus/test";
import { page, userEvent, type Locator } from "vite-plus/test/browser";
import AppShell from "./AppShell";

const DESKTOP = [1280, 800] as const; // above Panda's lg (64rem)
const MOBILE = [600, 800] as const;
// Longer than the peek's close delay (150ms) plus the 200ms slide-out
const SETTLE = 450;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The panel is on screen: visibility flips to hidden only after it slides out. */
const shown = (panel: Locator) => getComputedStyle(panel.element()).visibility === "visible";

// Links point at routes that don't exist here; keep the test page in place.
// Capture phase, so the shell's own click handlers still run.
const stayOnPage = (e: MouseEvent) => {
  if ((e.target as Element).closest("a[href]")) e.preventDefault();
};
beforeAll(() => document.addEventListener("click", stayOnPage, true));
afterAll(() => document.removeEventListener("click", stayOnPage, true));

let unmount: (() => Promise<void>) | undefined;
afterEach(async () => {
  await unmount?.();
  unmount = undefined;
});

async function mount([width, height]: readonly [number, number]) {
  await page.viewport(width, height); // before render: the shell reads the breakpoint once
  const host = document.createElement("div");
  document.body.append(host);
  const dispose = render(() => <AppShell>Page content</AppShell>, host);
  unmount = async () => {
    // Park the pointer away from the corner first. The next test's toggle
    // renders at the same spot, and Chrome sends pointerenter to an element
    // that appears under a resting mouse, which would start a real peek.
    // force: main may be inert or under the scrim
    await page.elementLocator(el("main")).hover({ force: true });
    dispose();
    host.remove();
  };

  const el = <T extends Element>(selector: string) => host.querySelector<T>(selector)!;
  const shell = {
    toggle: page.getByRole("button", { name: /sidebar$/ }),
    siteName: page.getByRole("link", { name: "ACME" }),
    // By element, not role: a hidden panel and inert elements drop out of the
    // accessibility tree, so role queries can't find them in those states
    panel: page.elementLocator(el('nav[aria-label="Main"]')),
    main: page.elementLocator(el("main")),
    search: el<HTMLInputElement>("input[type=search]"),
    scrim: page.elementLocator(el("div[aria-hidden=true]")),
  };
  await expect.element(shell.toggle).toBeInTheDocument();
  return shell;
}

describe("desktop", () => {
  test("loads pinned", async () => {
    const { toggle, panel } = await mount(DESKTOP);
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    expect(shown(panel)).toBe(true);
  });

  test("clicking the toggle collapses it without re-peeking under the pointer", async () => {
    const { toggle, panel } = await mount(DESKTOP);
    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await sleep(SETTLE);
    expect(shown(panel)).toBe(false);
  });

  describe("peek while collapsed", () => {
    async function peek() {
      const shell = await mount(DESKTOP);
      await shell.toggle.click();
      await shell.main.hover();
      await shell.toggle.hover();
      await expect.poll(() => shown(shell.panel)).toBe(true);
      // visibility flips at once but the panel is still sliding in; until it
      // arrives, the pointer can land beside it instead of on it
      await Promise.all(
        shell.panel
          .element()
          .getAnimations()
          .map((a) => a.finished),
      );
      return shell;
    }

    test("hovering the toggle peeks without opening", async () => {
      const { toggle } = await peek();
      await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    });

    test("stays open while the pointer crosses the site name", async () => {
      const { siteName, panel } = await peek();
      // force: the name lets the pointer through to the panel while peeking
      await siteName.hover({ force: true });
      await sleep(SETTLE);
      expect(shown(panel)).toBe(true);
    });

    test("stays open inside the panel and closes after leaving it", async () => {
      const { panel, main } = await peek();
      await page.getByRole("link", { name: "Projects" }).hover();
      await sleep(SETTLE);
      expect(shown(panel)).toBe(true);
      await main.hover();
      await expect.poll(() => shown(panel)).toBe(false);
    });

    test("Escape ends it", async () => {
      const { panel } = await peek();
      await userEvent.keyboard("{Escape}");
      await expect.poll(() => shown(panel)).toBe(false);
    });

    test("clicking the toggle pins it", async () => {
      const { toggle, panel, main } = await peek();
      await toggle.click();
      await main.hover();
      await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
      await sleep(SETTLE);
      expect(shown(panel)).toBe(true);
    });
  });

  test("keyboard toggling keeps focus on the toggle", async () => {
    const { toggle } = await mount(DESKTOP);
    (toggle.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Enter}");
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(toggle).toHaveFocus();
  });

  test("crossing the breakpoint resets to the default for that size", async () => {
    const { toggle } = await mount(DESKTOP);
    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await page.viewport(...MOBILE);
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await page.viewport(...DESKTOP);
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  });
});

describe("mobile", () => {
  test("loads closed", async () => {
    const { toggle, panel } = await mount(MOBILE);
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    expect(shown(panel)).toBe(false);
  });

  describe("drawer", () => {
    async function openDrawer() {
      const shell = await mount(MOBILE);
      await shell.toggle.click();
      await expect.poll(() => shown(shell.panel)).toBe(true);
      return shell;
    }

    test("is modal: focus moves in, top bar and main go inert", async () => {
      const { toggle, main, search } = await openDrawer();
      await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByRole("link", { name: "Dashboard" })).toHaveFocus();
      expect((main.element() as HTMLElement).inert).toBe(true);
      expect(search.closest("[inert]")).not.toBeNull();
    });

    test("Escape closes it and returns focus to the toggle", async () => {
      const { toggle, panel } = await openDrawer();
      await userEvent.keyboard("{Escape}");
      await expect.poll(() => shown(panel)).toBe(false);
      await expect.element(toggle).toHaveFocus();
    });

    test("tapping the scrim closes it and returns focus to the toggle", async () => {
      const { toggle, panel, scrim } = await openDrawer();
      await scrim.click({ position: { x: MOBILE[0] - 20, y: 400 } }); // right of the panel
      await expect.poll(() => shown(panel)).toBe(false);
      await expect.element(toggle).toHaveFocus();
    });

    test("following a link closes it", async () => {
      const { toggle, panel } = await openDrawer();
      await page.getByRole("link", { name: "Projects" }).click();
      await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
      await expect.poll(() => shown(panel)).toBe(false);
    });
  });

  test("keyboard: Enter opens the drawer with focus inside, Escape returns it", async () => {
    const { toggle } = await mount(MOBILE);
    (toggle.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("link", { name: "Dashboard" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(toggle).toHaveFocus();
  });

  test("the overflow menu opens and closes after choosing a link", async () => {
    await mount(MOBILE);
    const menu = () => document.querySelector(":popover-open");
    await page.getByRole("button", { name: "More links" }).click();
    await expect.poll(menu).not.toBeNull();
    await page.getByRole("link", { name: "Docs" }).click();
    await expect.poll(menu).toBeNull();
  });
});

test("aria-controls and popovertarget point at the generated ids", async () => {
  await mount(MOBILE);
  const toggle = document.querySelector("header button[aria-controls]")!;
  const more = document.querySelector("button[popovertarget]")!;
  const panel = document.getElementById(toggle.getAttribute("aria-controls")!);
  const menu = document.getElementById(more.getAttribute("popovertarget")!);
  expect(panel?.getAttribute("aria-label")).toBe("Main");
  expect(menu?.getAttribute("popover")).toBe("auto");
});
