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

/**
 * In-memory stand-in for the Axum `/members` endpoints. It plays the
 * server, not frontend code: `fetchMembers` is the GET that read access
 * uses, and `patch` is the PATCH that Team's api.ts calls to save a change
 * (then it refreshes the shared list). Both go away when the real API exists.
 */
export const membersServer = {
  backend: createFakeBackend(),
  table: structuredClone(SEED),

  /** PATCH /members/:id */
  patch(id: MemberId, changes: Partial<Omit<Member, "id">>): Promise<Member> {
    return membersServer.backend.request(() => {
      const row = membersServer.table.find((m) => m.id === id);
      if (!row) throw new Error(`No member with id ${id}.`);
      Object.assign(row, changes);
      return row;
    });
  },

  /** Back to the seed data with no queued failures (for test cleanup). */
  reset() {
    membersServer.table = structuredClone(SEED);
    membersServer.backend.reset();
  },
};

/** GET /members */
export function fetchMembers(): Promise<Member[]> {
  return membersServer.backend.request(() => membersServer.table);
}
