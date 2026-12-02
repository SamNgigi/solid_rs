import { describe, expect, test } from "vite-plus/test";
import {
  cellEditability,
  deleteEditability,
  PROJECT_COLUMNS,
  projectChange,
  remaining,
  type Project,
} from "./model";

const project = (overrides: Partial<Project> = {}): Project => ({
  id: "p1",
  name: "Website relaunch",
  owner: "m2",
  status: "active",
  budget: 48000,
  spent: 31250,
  due: "2027-03-31",
  ...overrides,
});
const MEMBERS = new Set(["m1", "m2", "m3"]);
const isMember = (id: string) => MEMBERS.has(id);

describe("remaining", () => {
  test("is budget minus spent", () => {
    expect(remaining(project())).toBe(16750);
  });

  test("goes negative over budget", () => {
    expect(remaining(project({ budget: 20000, spent: 23150 }))).toBe(-3150);
  });
});

describe("cellEditability", () => {
  test.each(["name", "owner", "status", "budget", "due"] as const)(
    "%s is editable on an active project",
    (column) => {
      expect(cellEditability(project(), column)).toBe(true);
    },
  );

  test("spent comes from billing", () => {
    expect(cellEditability(project(), "spent")).toEqual({ locked: "From billing" });
  });

  test("remaining is calculated", () => {
    expect(cellEditability(project(), "remaining")).toEqual({ locked: "Calculated" });
  });

  test.each(PROJECT_COLUMNS)("%s is locked on an archived project, for that reason", (column) => {
    expect(cellEditability(project({ status: "archived" }), column)).toEqual({
      locked: "Archived projects are read-only",
    });
  });
});

describe("projectChange", () => {
  test("a name is trimmed", () => {
    expect(projectChange(project(), "name", "  Site relaunch ", isMember)).toEqual({
      name: "Site relaunch",
    });
  });

  test.each(["", "   ", null])("an empty name %j is refused", (value) => {
    expect(() => projectChange(project(), "name", value, isMember)).toThrow("A name is required.");
  });

  test("the owner must be a member", () => {
    expect(projectChange(project(), "owner", "m3", isMember)).toEqual({ owner: "m3" });
    expect(() => projectChange(project(), "owner", "m9", isMember)).toThrow("Pick a team member.");
  });

  test.each(["planned", "active", "on_hold", "completed"])("status %s can be set", (status) => {
    expect(projectChange(project(), "status", status, isMember)).toEqual({ status });
  });

  test("a project can't be archived from the table", () => {
    expect(() => projectChange(project(), "status", "archived", isMember)).toThrow(
      "Pick planned, active, on hold or completed.",
    );
  });

  test.each([0, 1, 60000])("budget %d is accepted", (budget) => {
    expect(projectChange(project(), "budget", budget, isMember)).toEqual({ budget });
  });

  test("a budget is required", () => {
    expect(() => projectChange(project(), "budget", null, isMember)).toThrow(
      "A budget is required.",
    );
  });

  test.each([-1, 12.5, "100"])("budget %j is refused", (budget) => {
    expect(() => projectChange(project(), "budget", budget, isMember)).toThrow(
      "Enter a whole amount of 0 or more.",
    );
  });

  test("a due date can be set or cleared", () => {
    expect(projectChange(project(), "due", "2027-06-30", isMember)).toEqual({ due: "2027-06-30" });
    expect(projectChange(project(), "due", null, isMember)).toEqual({ due: null });
  });

  test.each(["2027-02-30", "30/06/2027", 20270630])("due %j is refused", (due) => {
    expect(() => projectChange(project(), "due", due, isMember)).toThrow("Enter a valid date.");
  });

  test("the lock rules are checked again", () => {
    expect(() => projectChange(project(), "spent", 0, isMember)).toThrow("From billing.");
    expect(() => projectChange(project(), "remaining", 0, isMember)).toThrow("Calculated.");
    expect(() =>
      projectChange(project({ status: "archived" }), "name", "Revived", isMember),
    ).toThrow("Archived projects are read-only.");
  });

  test("an unknown field can't be changed", () => {
    expect(() => projectChange(project(), "id", "p9", isMember)).toThrow(
      "The id can't be changed here.",
    );
  });
});

describe("deleteEditability", () => {
  test("a project can be deleted until it's archived", () => {
    expect(deleteEditability(project())).toBe(true);
    expect(deleteEditability(project({ status: "archived" }))).toEqual({
      locked: "Archived projects are read-only",
    });
  });
});
