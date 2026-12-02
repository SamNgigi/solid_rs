import { createProjection, Loading, refresh, useContext } from "solid-js";
import { MembersContext } from "@/entities/member";
import {
  checkFields,
  DataTable,
  type RowSaveHandler,
  type SaveHandler,
} from "@/shared/ui/data-table";
import { page } from "@/shared/ui/recipes/page.recipe";
import { deleteProject, fetchProjects, restoreProject, saveProject } from "../api";
import { cellEditability, deleteEditability, projectChange, type Project } from "../model";
import { projectColumns } from "./columns";

const styles = page();

/** /projects: owners, statuses, budgets and due dates are editable; archived projects aren't. */
export default function ProjectsPage() {
  const members = useContext(MembersContext);
  const projects = createProjection<Project[]>(async () => fetchProjects(), [], { key: "id" });
  const columns = projectColumns(members);
  const isMember = (id: string) => members.byId(id) !== undefined;

  // Check, save, then re-fetch; the table's guess holds until the new list
  // lands (and with it the new remaining amount). A thrown message rolls
  // the cell back and is shown above the table.
  const onSave: SaveHandler<Project> = async (project, column, value) => {
    await saveProject(project.id, projectChange(project, column.key, value, isMember));
    void refresh(projects);
  };

  // The Edit dialog: every changed field checked the same way, one PATCH
  const onSaveRow: RowSaveHandler<Project> = async (project, changes) => {
    await saveProject(
      project.id,
      checkFields(changes, (field, value) => projectChange(project, field, value, isMember)),
    );
    void refresh(projects);
  };

  const onDelete = async (project: Project) => {
    await deleteProject(project.id);
    void refresh(projects);
  };

  const onRestore = async (project: Project) => {
    await restoreProject(project.id);
    void refresh(projects);
  };

  return (
    <section class={styles.root}>
      <header class={styles.header}>
        <h1 class={styles.title}>Projects</h1>
        <p class={styles.intro}>
          Names, owners, statuses, budgets and due dates can be changed here. Spending comes from
          billing, and archived projects are read-only.
        </p>
      </header>
      {/* Waits for the projects and the member list (the owner names) together */}
      <Loading fallback={<p>Loading projects…</p>}>
        <DataTable
          label="Projects"
          rows={projects}
          columns={columns}
          rowKey={(p) => p.id}
          rowLabel={(p) => p.name}
          onSave={onSave}
          onSaveRow={onSaveRow}
          // An archived project's reason, not the default "Nothing in this row…"
          canEdit={(p) => cellEditability(p, "name")}
          onDelete={onDelete}
          onRestore={onRestore}
          canDelete={deleteEditability}
        />
      </Loading>
    </section>
  );
}
