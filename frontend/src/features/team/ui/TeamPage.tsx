import { Loading, useContext } from "solid-js";
import { MembersContext, type Member } from "@/entities/member";
import { SessionContext } from "@/entities/session";
import {
  checkFields,
  DataTable,
  type RowSaveHandler,
  type SaveHandler,
} from "@/shared/ui/data-table";
import { page } from "@/shared/ui/recipes/page.recipe";
import { deleteMember, restoreMember, saveMember } from "../api";
import { deleteEditability, memberChange } from "../model";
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

  // The Edit dialog: every changed field checked the same way, one PATCH
  const onSaveRow: RowSaveHandler<Member> = async (member, changes) => {
    const me = session.memberId();
    await saveMember(
      member.id,
      checkFields(changes, (field, value) => memberChange(member, field, value, me)),
    );
    members.refresh();
  };

  const onDelete = async (member: Member) => {
    await deleteMember(member.id);
    members.refresh();
  };

  const onRestore = async (member: Member) => {
    await restoreMember(member.id);
    members.refresh();
  };

  return (
    <section class={styles.root}>
      <header class={styles.header}>
        <h1 class={styles.title}>Team</h1>
        <p class={styles.intro}>
          Names, roles and statuses can be changed here, and members removed from a row's menu.
          Emails and join dates come from single sign-on.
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
          onSaveRow={onSaveRow}
          onDelete={onDelete}
          onRestore={onRestore}
          canDelete={(m) => deleteEditability(m, session.memberId())}
        />
      </Loading>
    </section>
  );
}
