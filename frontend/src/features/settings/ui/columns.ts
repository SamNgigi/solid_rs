import { locked, type Column } from "@/shared/ui/data-table";
import { LOCK, SOURCE_LABELS, valueEditability, type Setting, type SettingSource } from "../model";

export const settingsColumns: Column<Setting>[] = [
  { key: "key", header: "Setting", value: (s) => s.key, editable: locked(LOCK.name) },
  { key: "value", header: "Value", value: (s) => s.value, editable: valueEditability },
  {
    key: "source",
    header: "Source",
    value: (s) => s.source,
    format: (v) => SOURCE_LABELS[v as SettingSource],
    editable: locked(LOCK.source),
  },
];
