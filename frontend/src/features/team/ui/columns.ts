import { MEMBER_STATUSES, type Member, type MemberId, type MemberRole } from "@/entities/member";
import { always, locked, type Column } from "@/shared/ui/data-table";
import {
  ASSIGNABLE_ROLES,
  LOCK,
  ROLE_LABELS,
  roleEditability,
  STATUS_LABELS,
  type MemberChanges,
} from "../model";

const roleOptions = ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));
const statusOptions = MEMBER_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }));

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
/** `2023-02-14` -> `14 Feb 2023` (read as UTC, so it never shifts a day). */
const formatDate = (value: unknown) =>
  typeof value === "string" && value ? dateFormat.format(new Date(`${value}T00:00:00Z`)) : "";

/** Column keys double as the field names onSave sends (see memberChange). */
type Key = keyof MemberChanges | "email" | "joined";

/** The Team table's columns; `me` is the signed-in member, for the role rule. */
export function teamColumns(me: () => MemberId): (Column<Member> & { key: Key })[] {
  return [
    { key: "name", header: "Name", value: (m) => m.name, editable: always },
    { key: "email", header: "Email", value: (m) => m.email, editable: locked(LOCK.sso) },
    {
      key: "role",
      header: "Role",
      value: (m) => m.role,
      editor: "select",
      options: () => roleOptions,
      // Always the label: the owner's row isn't among the options
      format: (v) => ROLE_LABELS[v as MemberRole],
      editable: (m) => roleEditability(m, me()),
    },
    {
      key: "status",
      header: "Status",
      value: (m) => m.status,
      editor: "select",
      options: () => statusOptions,
      editable: always,
    },
    {
      key: "joined",
      header: "Joined",
      value: (m) => m.joined,
      format: formatDate,
      editable: locked(LOCK.sso),
    },
  ];
}
