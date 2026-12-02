import type { Editability } from "@/shared/ui/data-table";

/**
 * A workspace setting. Workspace settings are stored by the app and can be
 * edited; environment settings come from the deployment and can't.
 */

export const SETTING_SOURCES = ["workspace", "environment"] as const;
export type SettingSource = (typeof SETTING_SOURCES)[number];

export const SOURCE_LABELS: Record<SettingSource, string> = {
  workspace: "Workspace",
  environment: "Environment",
};

/** How a value is checked before saving. Values are always stored as text. */
export type SettingKind = "text" | "count";

export type Setting = {
  /** Dotted name, e.g. `session.timeout_minutes`. Unique. */
  key: string;
  value: string;
  source: SettingSource;
  kind: SettingKind;
};

/** Padlock reasons. */
export const LOCK = {
  name: "Setting name",
  environment: "Set by environment",
  source: "Follows where the value is set",
} as const;

/** Only a workspace setting's value can be edited. */
export function valueEditability(setting: Setting): Editability {
  return setting.source === "workspace" ? true : { locked: LOCK.environment };
}

/**
 * The value to save, or throw with a message for the user (the table shows
 * it and rolls the cell back). Text is trimmed and can't be empty; a count
 * is a whole number of 1 or more.
 */
export function checkValue(setting: Setting, raw: string): string {
  const value = raw.trim();
  if (value === "") throw new Error("A value is required.");
  if (setting.kind === "count" && !/^[1-9]\d*$/.test(value)) {
    throw new Error("Enter a whole number of 1 or more.");
  }
  return value;
}
