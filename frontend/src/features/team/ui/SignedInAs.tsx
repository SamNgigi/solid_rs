import { Show, useContext } from "solid-js";
import { MemberAvatar, MembersContext } from "@/entities/member";
import { SessionContext } from "@/entities/session";
import { css } from "@/styled-system/css";
import { ROLE_LABELS } from "../model";

const styles = {
  root: css({ display: "flex", alignItems: "center", gap: "2", fontSize: "sm", color: "gray.300" }),
  name: css({ color: "gray.100", fontWeight: "medium" }),
};

/**
 * "Signed in as" with the member's avatar, so it's clear whose row has its
 * role locked. Reads the member list: render it under a `<Loading>`.
 */
export default function SignedInAs() {
  const members = useContext(MembersContext);
  const session = useContext(SessionContext);

  // The Show holds the id, not the member: a store row as a memo's value is
  // what the devtools overlay previews (reading its `constructor` untracked,
  // which raised STRICT_READ_UNTRACKED on a direct load of /team). The row
  // is looked up in JSX instead, where reads are tracked.
  const me = () => members.byId(session.memberId());

  return (
    <Show when={me() ? session.memberId() : undefined}>
      <p class={styles.root}>
        <MemberAvatar member={me()!} size="sm" />
        <span>
          Signed in as <span class={styles.name}>{me()!.name}</span> ({ROLE_LABELS[me()!.role]})
        </span>
      </p>
    </Show>
  );
}
