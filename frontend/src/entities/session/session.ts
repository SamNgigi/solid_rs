import { createContext } from "solid-js";
import type { MemberId } from "@/entities/member";

/**
 * Who is signed in. A fake for now: app/ passes a fixed member id until
 * real sign-in exists, so nothing here fetches or changes.
 *
 * `memberId` is an accessor so that a real session (which can change on
 * sign-out or a token refresh) can replace this without touching readers.
 */
export function createSession(memberId: MemberId) {
  return {
    memberId: (): MemberId => memberId,
  };
}

export type Session = ReturnType<typeof createSession>;

/** Provided by app/; useContext throws outside a provider. */
export const SessionContext = createContext<Session>();
