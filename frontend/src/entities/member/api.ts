import { createFakeBackend } from "@/shared/lib/fake-backend";
import type { Member, MemberId } from "./model";

const SEED: Member[] = [
  {
    id: "m1",
    name: "Amina Wanjiru",
    email: "amina@acme.test",
    role: "owner",
    status: "active",
    joined: "2023-02-14",
  },
  {
    id: "m2",
    name: "Grace Hopper",
    email: "grace@acme.test",
    role: "admin",
    status: "active",
    joined: "2023-05-02",
  },
  {
    id: "m3",
    name: "Linus Okafor",
    email: "linus@acme.test",
    role: "member",
    status: "active",
    joined: "2024-01-22",
  },
  {
    id: "m4",
    name: "Mei Tanaka",
    email: "mei@acme.test",
    role: "member",
    status: "invited",
    joined: "2025-09-30",
  },
  {
    id: "m5",
    name: "Diego Ramos",
    email: "diego@acme.test",
    role: "viewer",
    status: "active",
    joined: "2024-07-11",
  },
  {
    id: "m6",
    name: "Sana Iqbal",
    email: "sana@acme.test",
    role: "member",
    status: "suspended",
    joined: "2023-11-05",
  },
];

/** Says why a member can't be deleted, or nothing if they can. */
type DeleteCheck = (id: MemberId) => string | undefined;

// Deleted members and where they were, so a delete can be undone
const deleted = new Map<MemberId, { member: Member; index: number }>();
// Other servers' objections to a delete (see refuseDeleteWhen)
const deleteChecks = new Set<DeleteCheck>();

/**
 * In-memory stand-in for the Axum `/members` endpoints. It plays the
 * server, not frontend code: `fetchMembers` is the GET that read access
 * uses; `patch`, `remove` and `restore` are what Team's api.ts calls to
 * change a member (then it refreshes the shared list). All of it goes away
 * when the real API exists.
 */
export const membersServer = {
  backend: createFakeBackend(),
  table: structuredClone(SEED),

  /**
   * DELETE /members/:id. Refused, with the check's message, while another
   * server still points at the member: the fake's version of a foreign key
   * (a real server would answer 409).
   */
  remove(id: MemberId): Promise<null> {
    return membersServer.backend.request(() => {
      const index = membersServer.table.findIndex((m) => m.id === id);
      if (index < 0) throw new Error(`No member with id ${id}.`);
      for (const check of deleteChecks) {
        const reason = check(id);
        if (reason) throw new Error(reason);
      }
      const [member] = membersServer.table.splice(index, 1);
      deleted.set(id, { member, index });
      return null;
    });
  },

  /** POST /members/:id/restore: undo a delete, back where they were. */
  restore(id: MemberId): Promise<Member> {
    return membersServer.backend.request(() => {
      const entry = deleted.get(id);
      if (!entry) throw new Error("There's nothing to restore.");
      deleted.delete(id);
      membersServer.table.splice(
        Math.min(entry.index, membersServer.table.length),
        0,
        entry.member,
      );
      return entry.member;
    });
  },

  /**
   * Let another fake server veto deletes (Projects: "they still own a
   * project"), so this server needn't know about projects. Returns a
   * function that removes the check.
   */
  refuseDeleteWhen(check: DeleteCheck): () => void {
    deleteChecks.add(check);
    return () => deleteChecks.delete(check);
  },

  /** PATCH /members/:id */
  patch(id: MemberId, changes: Partial<Omit<Member, "id">>): Promise<Member> {
    return membersServer.backend.request(() => {
      const row = membersServer.table.find((m) => m.id === id);
      if (!row) throw new Error(`No member with id ${id}.`);
      Object.assign(row, changes);
      return row;
    });
  },

  /**
   * Back to the seed data with no queued failures (for test cleanup).
   * Delete checks stay: other servers register them when they load.
   */
  reset() {
    membersServer.table = structuredClone(SEED);
    deleted.clear();
    membersServer.backend.reset();
  },
};

/** GET /members */
export function fetchMembers(): Promise<Member[]> {
  return membersServer.backend.request(() => membersServer.table);
}
