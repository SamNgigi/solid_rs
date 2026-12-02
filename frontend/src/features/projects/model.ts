import type { MemberId } from "@/entities/member";
import type { Editability } from "@/shared/ui/data-table";

/**
 * A project and who may change what in the Projects table. The owner is a
 * member id; the member list itself comes from the member entity.
 */

export type ProjectId = string;

export const PROJECT_STATUSES = ["planned", "active", "on_hold", "completed", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: "Planned",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  archived: "Archived",
};

/**
 * Statuses the dropdown offers. Archiving isn't done from this table: an
 * archived row is read-only, so it couldn't be undone here either.
 */
export const ASSIGNABLE_STATUSES = [
  "planned",
  "active",
  "on_hold",
  "completed",
] as const satisfies readonly ProjectStatus[];

export type Project = {
  id: ProjectId;
  name: string;
  owner: MemberId;
  status: ProjectStatus;
  /** Whole currency units. */
  budget: number;
  /** Whole currency units, from billing. */
  spent: number;
  /** `YYYY-MM-DD`, or null for no due date. */
  due: string | null;
};

/** Column keys; the editable ones double as the field names onSave sends. */
export const PROJECT_COLUMNS = [
  "name",
  "owner",
  "status",
  "budget",
  "spent",
  "remaining",
  "due",
] as const;
export type ProjectColumnKey = (typeof PROJECT_COLUMNS)[number];

/** Padlock reasons. */
export const LOCK = {
  archived: "Archived projects are read-only",
  billing: "From billing",
  calculated: "Calculated",
} as const;

/** What's left of the budget; negative when the project is over budget. */
export const remaining = (project: Project): number => project.budget - project.spent;

/**
 * Whether one cell can be edited. An archived project locks every cell,
 * and that reason wins over the column's own: it's the one that explains
 * why nothing in the row can change.
 */
export function cellEditability(project: Project, column: ProjectColumnKey): Editability {
  if (project.status === "archived") return { locked: LOCK.archived };
  if (column === "spent") return { locked: LOCK.billing };
  if (column === "remaining") return { locked: LOCK.calculated };
  return true;
}

/** Whether a project can be deleted: not once it's archived. */
export function deleteEditability(project: Project): Editability {
  return project.status === "archived" ? { locked: LOCK.archived } : true;
}

/** The fields this table can change. */
export type ProjectChanges = Partial<Pick<Project, "name" | "owner" | "status" | "budget" | "due">>;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  list.includes(value as T);

/** A real calendar date in `YYYY-MM-DD` form (2027-02-30 isn't one). */
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * The change to send for one edited cell, or throw with a message for the
 * user (the table shows it and rolls the cell back). Re-checks the lock
 * rules, so a change can't get past them even if a locked cell were opened.
 * `isMember` says whether an id is someone the project can be given to.
 */
export function projectChange(
  project: Project,
  field: string,
  value: unknown,
  isMember: (id: MemberId) => boolean,
): ProjectChanges {
  if (isOneOf(PROJECT_COLUMNS, field)) {
    const rule = cellEditability(project, field);
    if (rule !== true) throw new Error(`${rule.locked}.`);
  }
  switch (field) {
    case "name": {
      const name = typeof value === "string" ? value.trim() : "";
      if (name === "") throw new Error("A name is required.");
      return { name };
    }
    case "owner": {
      if (typeof value !== "string" || !isMember(value)) throw new Error("Pick a team member.");
      return { owner: value };
    }
    case "status": {
      if (!isOneOf(ASSIGNABLE_STATUSES, value)) {
        throw new Error("Pick planned, active, on hold or completed.");
      }
      return { status: value };
    }
    case "budget": {
      if (value === null || value === "") throw new Error("A budget is required.");
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new Error("Enter a whole amount of 0 or more.");
      }
      return { budget: value };
    }
    case "due": {
      if (value === null || value === "") return { due: null }; // no due date
      if (typeof value !== "string" || !isIsoDate(value)) throw new Error("Enter a valid date.");
      return { due: value };
    }
    default:
      throw new Error(`The ${field} can't be changed here.`);
  }
}
