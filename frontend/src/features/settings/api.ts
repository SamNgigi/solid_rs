import { createFakeBackend } from "@/shared/lib/fake-backend";
import type { Setting } from "./model";

const SEED: Setting[] = [
  { key: "workspace.name", value: "Acme", source: "workspace", kind: "text" },
  { key: "workspace.timezone", value: "UTC", source: "workspace", kind: "text" },
  { key: "session.timeout_minutes", value: "30", source: "workspace", kind: "count" },
  { key: "invites.expiry_days", value: "7", source: "workspace", kind: "count" },
  { key: "api.base_url", value: "https://api.acme.test", source: "environment", kind: "text" },
  { key: "smtp.host", value: "smtp.acme.test", source: "environment", kind: "text" },
  { key: "log.level", value: "info", source: "environment", kind: "text" },
];

/**
 * In-memory stand-in for the Axum `/settings` endpoints. It plays the
 * server (which refuses to change an environment setting, whatever the UI
 * allows) and goes away when the real API exists. Not exported from the
 * slice's index: only this slice and its tests use it.
 */
export const settingsServer = {
  backend: createFakeBackend(),
  table: structuredClone(SEED),

  /** Back to the seed data with no queued failures (for test cleanup). */
  reset() {
    settingsServer.table = structuredClone(SEED);
    settingsServer.backend.reset();
  },
};

/** GET /settings */
export function fetchSettings(): Promise<Setting[]> {
  return settingsServer.backend.request(() => settingsServer.table);
}

/** PUT /settings/:key */
export function saveSetting(key: string, value: string): Promise<Setting> {
  return settingsServer.backend.request(() => {
    const row = settingsServer.table.find((s) => s.key === key);
    if (!row) throw new Error(`No setting named ${key}.`);
    if (row.source !== "workspace") throw new Error("It's set by the environment.");
    row.value = value;
    return row;
  });
}
