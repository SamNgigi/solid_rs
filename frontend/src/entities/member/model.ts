/**
 * The member noun shared by Team (edits members) and Projects (picks an
 * owner). Only the shape and pure helpers live here; who may change what
 * belongs to the slice that does the changing (Team's model.ts).
 */

export type MemberId = string;

export const MEMBER_ROLES = ["owner", "admin", "member", "viewer"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const MEMBER_STATUSES = ["active", "invited", "suspended"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export type Member = {
  id: MemberId;
  name: string;
  email: string;
  role: MemberRole;
  status: MemberStatus;
  /** Date they joined, `YYYY-MM-DD`. */
  joined: string;
};

/** Up to two initials: "Grace Hopper" -> "GH", "Ada" -> "A". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** Options for an owner (or any member) dropdown, sorted by name. */
export function memberOptions(members: readonly Member[]): { value: MemberId; label: string }[] {
  return members
    .map((m) => ({ value: m.id, label: m.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
