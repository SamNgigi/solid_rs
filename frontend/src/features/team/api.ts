import { membersServer, type Member, type MemberId } from "@/entities/member";
import type { MemberChanges } from "./model";

/**
 * Save a change to one member: PATCH /members/:id. The member entity owns
 * reading the list; writing is Team's job, so after this resolves the
 * caller refreshes the shared list (`members.refresh()`).
 */
export function saveMember(id: MemberId, changes: MemberChanges): Promise<Member> {
  return membersServer.patch(id, changes);
}

/** DELETE /members/:id. The server refuses a member who still owns projects. */
export function deleteMember(id: MemberId): Promise<unknown> {
  return membersServer.remove(id);
}

/** Undo a delete: POST /members/:id/restore. */
export function restoreMember(id: MemberId): Promise<Member> {
  return membersServer.restore(id);
}
