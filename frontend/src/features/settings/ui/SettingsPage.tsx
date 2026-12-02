import { createProjection, Loading, refresh } from "solid-js";
import {
  checkFields,
  DataTable,
  type RowSaveHandler,
  type SaveHandler,
} from "@/shared/ui/data-table";
import { page } from "@/shared/ui/recipes/page.recipe";
import { fetchSettings, saveSetting } from "../api";
import { checkValue, valueEditability, type Setting } from "../model";
import { settingsColumns } from "./columns";

const styles = page();

/** /settings: workspace settings are editable, environment ones are shown locked. */
export default function SettingsPage() {
  const settings = createProjection<Setting[]>(async () => fetchSettings(), [], { key: "key" });

  // Check, save, then re-fetch; the table's guess holds until the new list
  // lands. A thrown message rolls the cell back and is shown above the table.
  // The value column uses the text editor, so the value is a string.
  const onSave: SaveHandler<Setting> = async (setting, _column, value) => {
    await saveSetting(setting.key, checkValue(setting, typeof value === "string" ? value : ""));
    void refresh(settings);
  };

  // The Edit dialog: only the value can change. No Delete: settings are a
  // fixed list, and an environment one isn't the app's to remove.
  const onSaveRow: RowSaveHandler<Setting> = async (setting, changes) => {
    const { value } = checkFields(changes, (_field, raw) => ({
      value: checkValue(setting, typeof raw === "string" ? raw : ""),
    }));
    await saveSetting(setting.key, value);
    void refresh(settings);
  };

  return (
    <section class={styles.root}>
      <header class={styles.header}>
        <h1 class={styles.title}>Settings</h1>
        <p class={styles.intro}>
          Workspace settings can be changed here. Environment settings come from the deployment.
        </p>
      </header>
      <Loading fallback={<p>Loading settings…</p>}>
        <DataTable
          label="Settings"
          rows={settings}
          columns={settingsColumns}
          rowKey={(s) => s.key}
          rowLabel={(s) => s.key}
          onSave={onSave}
          onSaveRow={onSaveRow}
          canEdit={valueEditability}
        />
      </Loading>
    </section>
  );
}
