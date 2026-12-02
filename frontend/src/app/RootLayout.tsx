import { createEffect, type ParentProps } from "solid-js";
import { useLocation } from "@solidjs/router";
import { createMembers, MembersContext } from "@/entities/member";
import { createSession, SessionContext } from "@/entities/session";
import AppShell from "./shell/AppShell";

// Fake sign-in until auth exists: Grace Hopper (an admin, not the owner, so
// Team shows both of its role locks on different rows)
const SIGNED_IN_MEMBER = "m2";

/**
 * The router's root layout: stays mounted across navigations, provides the
 * data that several slices share, and wraps the matched page in the shell.
 */
export default function RootLayout(props: ParentProps) {
  const location = useLocation();

  // After a client-side navigation, move focus (and the scroll position) to
  // the new page. Without this, following a link from the mobile drawer
  // leaves focus on a link that has just been hidden.
  createEffect(
    () => location.pathname,
    (_path, prev) => {
      if (prev === undefined) return; // first load: leave focus to the browser
      const main = document.querySelector("main");
      if (!main) return;
      main.scrollTop = 0;
      main.focus({ preventScroll: true });
    },
  );

  return (
    <SessionContext value={createSession(SIGNED_IN_MEMBER)}>
      {/* One member list for every slice (Team edits it, Projects reads it) */}
      <MembersContext value={createMembers()}>
        <AppShell>{props.children}</AppShell>
      </MembersContext>
    </SessionContext>
  );
}
