import { createProjection, Loading, refresh, useContext } from "solid-js";
import { MembersContext } from "@/entities/member";
import { DataTable, type SaveHandler } from "@/shared/ui/data-table";
import { page } from "@/shared/ui/recipes/page.recipe";
import { fetchProjects, saveProject } from "../api";
import { projectChange, type Project } from "../model";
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
        />
      </Loading>
    </section>
  );
}
