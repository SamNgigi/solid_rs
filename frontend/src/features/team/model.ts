import {
  MEMBER_STATUSES,
  type Member,
  type MemberId,
  type MemberRole,
  type MemberStatus,
} from "@/entities/member";
import type { Editability } from "@/shared/ui/data-table";

/**
 * Who may change what in the Team table. These rules belong to Team, not
 * the member entity: Projects reads members but never edits them.
 */

/** Padlock reasons. */
export const LOCK = {
  sso: "Managed by SSO",
  ownRole: "You can't change your own role",
  ownerRole: "The owner's role can't be changed",
} as const;

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

export const STATUS_LABELS: Record<MemberStatus, string> = {
  active: "Active",
  invited: "Invited",
  suspended: "Suspended",
};

/** Roles the dropdown offers. Ownership isn't handed over from this table. */
export const ASSIGNABLE_ROLES = [
  "admin",
  "member",
  "viewer",
] as const satisfies readonly MemberRole[];

/**
 * A member's role is locked on your own row and on the owner's row. Your
 * own row wins when both apply (the owner looking at themselves), since
 * that's the reason that's about you.
 */
export function roleEditability(member: Member, me: MemberId): Editability {
  if (member.id === me) return { locked: LOCK.ownRole };
  if (member.role === "owner") return { locked: LOCK.ownerRole };
  return true;
}

/** The fields this table can change. */
export type MemberChanges = Partial<Pick<Member, "name" | "role" | "status">>;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  list.includes(value as T);

/**
 * The change to send for one edited cell, or throw with a message for the
 * user (the table shows it and rolls the cell back). Re-checks the role
 * rule, so a change can't get past it even if a locked cell were opened.
 */
export function memberChange(
  member: Member,
  field: string,
  value: unknown,
  me: MemberId,
): MemberChanges {
  switch (field) {
    case "name": {
      const name = typeof value === "string" ? value.trim() : "";
      if (name === "") throw new Error("A name is required.");
      return { name };
    }
    case "role": {
      const rule = roleEditability(member, me);
      if (rule !== true) throw new Error(`${rule.locked}.`);
      if (!isOneOf(ASSIGNABLE_ROLES, value)) throw new Error("Pick admin, member or viewer.");
      return { role: value };
    }
    case "status": {
      if (!isOneOf(MEMBER_STATUSES, value)) throw new Error("Pick active, invited or suspended.");
      return { status: value };
    }
    default:
      throw new Error(`The ${field} can't be changed here.`);
  }
}
