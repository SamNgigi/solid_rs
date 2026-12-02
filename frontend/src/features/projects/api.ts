import { membersServer, type MemberId } from "@/entities/member";
import { createFakeBackend } from "@/shared/lib/fake-backend";
import { LOCK, type Project, type ProjectChanges, type ProjectId } from "./model";

// Owners are seed member ids (see entities/member/api.ts). Diego (m5) and
// Sana (m6) own none, so Team can delete them.
const SEED: Project[] = [
  {
    id: "p1",
    name: "Website relaunch",
    owner: "m2",
    status: "active",
    budget: 48000,
    spent: 31250,
    due: "2027-03-31",
  },
  {
    id: "p2",
    name: "Mobile app MVP",
    owner: "m3",
    status: "planned",
    budget: 120000,
    spent: 0,
    due: "2027-09-30",
  },
  {
    id: "p3",
    name: "Data warehouse migration",
    owner: "m1",
    status: "on_hold",
    budget: 75000,
    spent: 52400,
    due: null,
  },
  {
    id: "p4",
    name: "Support portal",
    owner: "m4",
    status: "active",
    budget: 20000,
    spent: 23150,
    due: "2026-12-18",
  },
  {
    id: "p5",
    name: "Brand refresh",
    owner: "m2",
    status: "completed",
    budget: 15000,
    spent: 14200,
    due: "2026-10-01",
  },
  {
    id: "p6",
    name: "Legacy billing sunset",
    owner: "m1",
    status: "archived",
    budget: 30000,
    spent: 28900,
    due: "2026-06-30",
  },
];

// Deleted projects and where they were, so a delete can be undone
const deleted = new Map<ProjectId, { project: Project; index: number }>();

/**
 * In-memory stand-in for the Axum `/projects` endpoints. It plays the
 * server (which refuses to change an archived project, whatever the UI
 * allows) and goes away when the real API exists. Not exported from the
 * slice's index: only this slice and its tests use it.
 */
export const projectsServer = {
  backend: createFakeBackend(),
  table: structuredClone(SEED),

  /** Back to the seed data with no queued failures (for test cleanup). */
  reset() {
    projectsServer.table = structuredClone(SEED);
    deleted.clear();
    projectsServer.backend.reset();
  },
};

/** How many projects a member owns, for the members server's delete check. */
function ownedBy(id: MemberId): number {
  return projectsServer.table.filter((p) => p.owner === id).length;
}

// The fake's foreign key: a member who owns projects can't be deleted
membersServer.refuseDeleteWhen((id) => {
  const n = ownedBy(id);
  if (n === 0) return undefined;
  return n === 1
    ? "They own 1 project. Reassign it first."
    : `They own ${n} projects. Reassign them first.`;
});

/** GET /projects */
export function fetchProjects(): Promise<Project[]> {
  return projectsServer.backend.request(() => projectsServer.table);
}

/** PATCH /projects/:id */
export function saveProject(id: ProjectId, changes: ProjectChanges): Promise<Project> {
  return projectsServer.backend.request(() => {
    const row = projectsServer.table.find((p) => p.id === id);
    if (!row) throw new Error(`No project with id ${id}.`);
    if (row.status === "archived") throw new Error(`${LOCK.archived}.`);
    Object.assign(row, changes);
    return row;
  });
}

/** DELETE /projects/:id. Archived projects can't be deleted. */
export function deleteProject(id: ProjectId): Promise<null> {
  return projectsServer.backend.request(() => {
    const index = projectsServer.table.findIndex((p) => p.id === id);
    if (index < 0) throw new Error(`No project with id ${id}.`);
    const [project] = projectsServer.table.slice(index, index + 1);
    if (project.status === "archived") throw new Error(`${LOCK.archived}.`);
    projectsServer.table.splice(index, 1);
    deleted.set(id, { project, index });
    return null;
  });
}

/** POST /projects/:id/restore: undo a delete, back where it was. */
export function restoreProject(id: ProjectId): Promise<Project> {
  return projectsServer.backend.request(() => {
    const entry = deleted.get(id);
    if (!entry) throw new Error("There's nothing to restore.");
    deleted.delete(id);
    projectsServer.table.splice(
      Math.min(entry.index, projectsServer.table.length),
      0,
      entry.project,
    );
    return entry.project;
  });
}
