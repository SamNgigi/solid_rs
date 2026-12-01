import { createContext, createProjection, refresh } from "solid-js";
import { fetchMembers } from "./api";
import type { Member, MemberId } from "./model";

/**
 * The member list every slice reads from. Create it once, high in the tree
 * (app/ provides it through MembersContext), so Team and Projects share one
 * copy: after Team saves a change and calls `refresh()`, Projects sees it
 * without fetching on its own.
 *
 * `list` is async: read it under a `<Loading>` boundary.
 */
export function createMembers() {
  const list = createProjection<Member[]>(async () => fetchMembers(), [], { key: "id" });

  return {
    list,
    byId: (id: MemberId): Member | undefined => list.find((m) => m.id === id),
    /**
     * Re-fetch after a write; call it in the action that saved the change.
     * Fire and forget: the list updates when the fetch lands. To wait for it
     * inside an action, `yield refresh(members.list)` instead.
     */
    refresh: (): void => {
      void refresh(list);
    },
  };
}

export type Members = ReturnType<typeof createMembers>;

/** Provided by app/; useContext throws outside a provider. */
export const MembersContext = createContext<Members>();
