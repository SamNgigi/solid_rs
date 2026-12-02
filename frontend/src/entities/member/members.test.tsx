import { For, Loading, useContext } from "solid-js";
import { render } from "@solidjs/web";
import { afterEach, beforeEach, expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { membersServer } from "./api";
import { createMembers, MembersContext, type Members } from "./members";
import MemberAvatar from "./ui/MemberAvatar";

let dispose: (() => void) | undefined;
beforeEach(() => {
  membersServer.reset();
  membersServer.backend.settings.delay = 30;
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  membersServer.reset();
});

function MemberList() {
  const members = useContext(MembersContext);
  return (
    <ul>
      <For each={members.list}>
        {(m) => (
          <li>
            <MemberAvatar member={m} />
            <span>
              {m.name} ({m.role})
            </span>
          </li>
        )}
      </For>
    </ul>
  );
}

/** One shared list, read by two consumers (standing in for Team and Projects). */
function mount() {
  let members!: Members;
  const host = document.createElement("div");
  document.body.append(host);
  const stop = render(() => {
    members = createMembers();
    return (
      <MembersContext value={members}>
        <Loading fallback={<p>Loading members…</p>}>
          <section aria-label="first">
            <MemberList />
          </section>
          <section aria-label="second">
            <MemberList />
          </section>
        </Loading>
      </MembersContext>
    );
  }, host);
  dispose = () => {
    stop();
    host.remove();
  };
  return members;
}

test("shows a fallback, then the list", async () => {
  mount();
  await expect.element(page.getByText("Loading members…")).toBeVisible();
  const first = page.getByRole("region", { name: "first" });
  await expect.element(first.getByText("Grace Hopper (admin)")).toBeVisible();
  expect(first.getByRole("listitem").all()).toHaveLength(6);
});

test("after a server change, refresh() updates every reader", async () => {
  const members = mount();
  await expect.element(page.getByText("Linus Okafor (member)").first()).toBeVisible();

  await membersServer.patch("m3", { role: "admin" });
  members.refresh();

  for (const name of ["first", "second"]) {
    const section = page.getByRole("region", { name });
    await expect.element(section.getByText("Linus Okafor (admin)")).toBeVisible();
  }
  expect(members.byId("m3")?.role).toBe("admin");
});

test("a patch that fails changes nothing on the server", async () => {
  membersServer.backend.failNext("Nope");
  await expect(membersServer.patch("m3", { role: "admin" })).rejects.toThrow("Nope");
  expect(membersServer.table.find((m) => m.id === "m3")?.role).toBe("member");
});

test("the avatar shows initials and is hidden from assistive tech", async () => {
  mount();
  const label = page.getByRole("region", { name: "first" }).getByText("Grace Hopper (admin)");
  await expect.element(label).toBeVisible();
  const avatar = label.element().previousElementSibling!;
  expect(avatar.textContent).toBe("GH");
  expect(avatar.getAttribute("aria-hidden")).toBe("true");
});

test("remove takes a member out, and restore puts them back where they were", async () => {
  await membersServer.remove("m3");
  expect(membersServer.table.map((m) => m.id)).toEqual(["m1", "m2", "m4", "m5", "m6"]);
  await expect(membersServer.restore("m3")).resolves.toMatchObject({ name: "Linus Okafor" });
  expect(membersServer.table.map((m) => m.id)).toEqual(["m1", "m2", "m3", "m4", "m5", "m6"]);
  await expect(membersServer.restore("m3")).rejects.toThrow("There's nothing to restore.");
});

test("another server can refuse a delete, with its reason", async () => {
  const stop = membersServer.refuseDeleteWhen((id) =>
    id === "m3" ? "They still own something." : undefined,
  );
  try {
    await expect(membersServer.remove("m3")).rejects.toThrow("They still own something.");
    expect(membersServer.table.some((m) => m.id === "m3")).toBe(true);
    await membersServer.remove("m5"); // not refused
  } finally {
    stop();
  }
  await membersServer.remove("m3"); // the check is gone
});
