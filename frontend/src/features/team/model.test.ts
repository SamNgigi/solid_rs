import { describe, expect, test } from "vite-plus/test";
import type { Member } from "@/entities/member";
import { deleteEditability, LOCK, memberChange, roleEditability } from "./model";

const member = (overrides: Partial<Member> = {}): Member => ({
  id: "m3",
  name: "Linus Okafor",
  email: "linus@acme.test",
  role: "member",
  status: "active",
  joined: "2024-01-22",
  ...overrides,
});
const ME = "m2";

describe("roleEditability", () => {
  test("another member's role is editable", () => {
    expect(roleEditability(member(), ME)).toBe(true);
  });

  test("your own role is locked", () => {
    expect(roleEditability(member({ id: ME, role: "admin" }), ME)).toEqual({
      locked: "You can't change your own role",
    });
  });

  test("the owner's role is locked", () => {
    expect(roleEditability(member({ id: "m1", role: "owner" }), ME)).toEqual({
      locked: "The owner's role can't be changed",
    });
  });

  test("the owner looking at their own row gets the own-role reason", () => {
    expect(roleEditability(member({ id: ME, role: "owner" }), ME)).toEqual({
      locked: LOCK.ownRole,
    });
  });
});

describe("memberChange", () => {
  test("a name is trimmed", () => {
    expect(memberChange(member(), "name", "  Linus O. ", ME)).toEqual({ name: "Linus O." });
  });

  test.each(["", "   ", null])("an empty name %j is refused", (value) => {
    expect(() => memberChange(member(), "name", value, ME)).toThrow("A name is required.");
  });

  test.each(["admin", "member", "viewer"])("role %s can be given", (role) => {
    expect(memberChange(member(), "role", role, ME)).toEqual({ role });
  });

  test("ownership can't be given from the table", () => {
    expect(() => memberChange(member(), "role", "owner", ME)).toThrow(
      "Pick admin, member or viewer.",
    );
  });

  test("the role rule is checked again", () => {
    expect(() => memberChange(member({ id: ME }), "role", "viewer", ME)).toThrow(
      "You can't change your own role.",
    );
    expect(() => memberChange(member({ role: "owner" }), "role", "viewer", ME)).toThrow(
      "The owner's role can't be changed.",
    );
  });

  test("a status must be a known one", () => {
    expect(memberChange(member(), "status", "suspended", ME)).toEqual({ status: "suspended" });
    expect(() => memberChange(member(), "status", "gone", ME)).toThrow(
      "Pick active, invited or suspended.",
    );
  });

  test.each(["email", "joined", "id"])("%s can't be changed", (field) => {
    expect(() => memberChange(member(), field, "x", ME)).toThrow(
      `The ${field} can't be changed here.`,
    );
  });
});

describe("deleteEditability", () => {
  test("another member can be deleted", () => {
    expect(deleteEditability(member(), ME)).toBe(true);
  });

  test("not yourself, and not the owner", () => {
    expect(deleteEditability(member({ id: ME }), ME)).toEqual({
      locked: "You can't delete yourself",
    });
    expect(deleteEditability(member({ id: "m1", role: "owner" }), ME)).toEqual({
      locked: "The owner can't be deleted",
    });
  });
});
