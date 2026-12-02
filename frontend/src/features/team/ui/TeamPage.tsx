import { Loading, useContext } from "solid-js";
import { MembersContext, type Member } from "@/entities/member";
import { SessionContext } from "@/entities/session";
import { DataTable, type SaveHandler } from "@/shared/ui/data-table";
import { page } from "@/shared/ui/recipes/page.recipe";
import { saveMember } from "../api";
import { memberChange } from "../model";
import { teamColumns } from "./columns";
import SignedInAs from "./SignedInAs";

const styles = page();

/** /team: the shared member list, with names, roles and statuses editable. */
export default function TeamPage() {
  const members = useContext(MembersContext);
  const session = useContext(SessionContext);
  const columns = teamColumns(session.memberId);

  // Check, save, then refresh the shared list (Projects sees the change too).
  // The table's guess holds until the re-fetched list lands; a thrown
  // message rolls the cell back and is shown above the table.
  const onSave: SaveHandler<Member> = async (member, column, value) => {
    await saveMember(member.id, memberChange(member, column.key, value, session.memberId()));
    members.refresh();
  };

  return (
    <section class={styles.root}>
      <header class={styles.header}>
        <h1 class={styles.title}>Team</h1>
        <p class={styles.intro}>
          Names, roles and statuses can be changed here. Emails and join dates come from single
          sign-on.
        </p>
      </header>
      <Loading fallback={<p>Loading members…</p>}>
        <SignedInAs />
        <DataTable
          label="Team members"
          rows={members.list}
          columns={columns}
          rowKey={(m) => m.id}
          rowLabel={(m) => m.name}
          onSave={onSave}
        />
      </Loading>
    </section>
  );
}
