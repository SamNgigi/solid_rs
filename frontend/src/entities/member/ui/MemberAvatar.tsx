import { initials, type Member } from "../model";
import { AVATAR_TONES, memberAvatar } from "./member-avatar.recipe";

type Tone = 0 | 1 | 2 | 3 | 4 | 5;

function toneFor(id: string): Tone {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (hash % AVATAR_TONES) as Tone;
}

/**
 * A member's initials in a coloured circle. Decorative: put the member's
 * name next to it, which is what assistive tech reads.
 */
export default function MemberAvatar(props: {
  member: Pick<Member, "id" | "name">;
  size?: "sm" | "md";
}) {
  return (
    <span
      class={memberAvatar({ size: props.size, tone: toneFor(props.member.id) })}
      aria-hidden="true"
    >
      {initials(props.member.name)}
    </span>
  );
}
