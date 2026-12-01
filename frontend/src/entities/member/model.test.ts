import { describe, expect, test } from "vite-plus/test";
import { initials, memberOptions, type Member } from "./model";

describe("initials", () => {
  test.each([
    ["Grace Hopper", "GH"],
    ["Ada", "A"],
    ["  mei   ling tanaka ", "MT"],
    ["", "?"],
  ])("%j -> %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

test("memberOptions maps id/name and sorts by name", () => {
  const member = (id: string, name: string): Member => ({
    id,
    name,
    email: `${id}@x.test`,
    role: "member",
    status: "active",
    joined: "2024-01-01",
  });
  expect(memberOptions([member("b", "Zed"), member("a", "Amy")])).toEqual([
    { value: "a", label: "Amy" },
    { value: "b", label: "Zed" },
  ]);
});
