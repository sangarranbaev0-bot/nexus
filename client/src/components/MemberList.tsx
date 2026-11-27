import { useEffect } from "react";
import { loadMembers, useGuilds } from "../guilds";
import { presenceView, usePresence } from "../presence";
import type { Member } from "../generated/Member";
import type { Presence } from "../generated/Presence";

const ROLE_LABEL: Record<string, string> = { owner: "Владелец", admin: "Администратор" };
const ORDER: Record<string, number> = { online: 0, idle: 1, offline: 2 };

/** Панель участников справа от чата (на широких экранах), как в Discord: «В сети» и «Не в сети». */
export function MemberList({ serverId }: { serverId: number }) {
  const memberList = useGuilds((s) => s.members[serverId]);
  const presence = usePresence((s) => s);

  useEffect(() => {
    if (serverId) loadMembers(serverId).catch(() => {});
  }, [serverId]);

  const status = (m: Member): Presence => (presence[m.userId] as Presence | undefined) ?? m.status ?? "offline";
  const sorted = [...(memberList ?? [])].sort(
    (a, b) =>
      (ORDER[status(a)] ?? 2) - (ORDER[status(b)] ?? 2) ||
      (a.nickname || a.username).localeCompare(b.nickname || b.username),
  );
  const online = sorted.filter((m) => status(m) !== "offline");
  const offline = sorted.filter((m) => status(m) === "offline");

  return (
    <aside
      aria-label="Участники"
      className="hidden w-60 shrink-0 flex-col overflow-y-auto bg-nc-surface px-2 pt-4 pb-2 lg:flex"
    >
      {!memberList ? (
        <p className="px-2 text-sm text-nc-faint">Загрузка участников…</p>
      ) : (
        <>
          <Group title={`В сети — ${online.length}`} members={online} status={status} />
          {offline.length > 0 && (
            <Group title={`Не в сети — ${offline.length}`} members={offline} status={status} dim />
          )}
        </>
      )}
    </aside>
  );
}

function Group({
  title,
  members,
  status,
  dim = false,
}: {
  title: string;
  members: Member[];
  status: (m: Member) => Presence;
  dim?: boolean;
}) {
  return (
    <section className="mb-4">
      <h3 className="px-2 pb-1 text-xs font-semibold tracking-wide text-nc-faint uppercase">{title}</h3>
      <ul>
        {members.map((m) => {
          const name = m.nickname || m.username;
          const st = status(m);
          return (
            <li
              key={m.userId}
              className={`flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-nc-hover ${dim ? "opacity-50 hover:opacity-100" : ""}`}
              title={`${name} — ${presenceView[st].label}`}
            >
              <span className="relative shrink-0">
                {m.avatarUrl ? (
                  <img src={m.avatarUrl} alt="" className="size-8 rounded-full object-cover" />
                ) : (
                  <span
                    aria-hidden
                    className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white"
                    style={{ background: `hsl(${(m.userId * 47) % 360} 55% 42%)` }}
                  >
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span
                  aria-hidden
                  className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-[3px] ring-[var(--nc-bg-secondary)] ${presenceView[st].dot}`}
                />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[15px] font-medium text-nc-text-2">{name}</span>
                {ROLE_LABEL[m.role] && (
                  <span className="block truncate text-xs text-nc-faint">{ROLE_LABEL[m.role]}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
