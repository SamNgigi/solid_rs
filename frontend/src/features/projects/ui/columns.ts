import { memberOptions, type MemberId, type Members } from "@/entities/member";
import { formatDate } from "@/shared/lib/format-date";
import type { Column } from "@/shared/ui/data-table";
import {
  ASSIGNABLE_STATUSES,
  cellEditability,
  remaining,
  STATUS_LABELS,
  type Project,
  type ProjectColumnKey,
  type ProjectStatus,
} from "../model";

const statusOptions = ASSIGNABLE_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }));

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
/** `48000` -> `$48,000`; `-3150` -> `-$3,150`. */
const formatMoney = (value: unknown) => (typeof value === "number" ? money.format(value) : "");

const editability = (key: ProjectColumnKey) => (project: Project) => cellEditability(project, key);

/**
 * The Projects table's columns. Owners come from the shared member list,
 * so a rename in Team shows up here as soon as that list refreshes.
 */
export function projectColumns(
  members: Pick<Members, "list" | "byId">,
): (Column<Project> & { key: ProjectColumnKey })[] {
  return [
    { key: "name", header: "Name", value: (p) => p.name, editable: editability("name") },
    {
      key: "owner",
      header: "Owner",
      value: (p) => p.owner,
      editor: "select",
      options: () => memberOptions(members.list),
      format: (v) => members.byId(v as MemberId)?.name ?? "Unknown member",
      editable: editability("owner"),
    },
    {
      key: "status",
      header: "Status",
      value: (p) => p.status,
      editor: "select",
      options: () => statusOptions,
      // Always the label: "Archived" isn't among the options
      format: (v) => STATUS_LABELS[v as ProjectStatus],
      editable: editability("status"),
    },
    {
      key: "budget",
      header: "Budget",
      value: (p) => p.budget,
      editor: "number",
      format: formatMoney,
      editable: editability("budget"),
    },
    {
      key: "spent",
      header: "Spent",
      value: (p) => p.spent,
      format: formatMoney,
      align: "end",
      editable: editability("spent"),
    },
    {
      key: "remaining",
      header: "Remaining",
      value: remaining,
      format: formatMoney,
      align: "end",
      editable: editability("remaining"),
    },
    {
      key: "due",
      header: "Due",
      value: (p) => p.due,
      editor: "date",
      format: formatDate,
      editable: editability("due"),
    },
  ];
}
