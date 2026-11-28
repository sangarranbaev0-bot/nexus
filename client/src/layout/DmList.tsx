import { NavLink } from "react-router";
import { StatusDot } from "../Dialogs";
import { dmTitle } from "../dms";
import type { DmChannel } from "../generated/DmChannel";
import { formatBadge } from "../guilds";
import { EmptyState } from "../components/EmptyState";
import { CallMarker } from "./CallMarker";

export function DmList({ dms, onNew }: { dms: DmChannel[]; onNew: () => void }) {
  return (
    <>
      <header className="nc-header">
        <h2 className="flex-1 truncate font-semibold">Личные сообщения</h2>
        <button onClick={onNew} title="Написать сообщение" aria-label="Написать сообщение" className="nc-ib">
          +
        </button>
      </header>
      <ul className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {dms.length === 0 && (
          <li>
            <EmptyState
              title="Диалогов пока нет"
              hint="Нажмите «+», чтобы начать личную беседу."
            />
          </li>
        )}
        {dms.map((d) => (
          <li key={d.id}>
            <NavLink
              to={`/channels/@me/${d.id}`}
              aria-label={
                d.unreadCount ? `${dmTitle(d)}, непрочитанных: ${formatBadge(d.unreadCount)}` : undefined
              }
              className={({ isActive }) =>
                `nc-ch flex items-center gap-2 ${
                  isActive
                    ? "text-white"
                    : d.unreadCount > 0
                      ? "font-semibold text-white"
                      : "text-[var(--nc-text-muted)]"
                }`
              }
            >
              <StatusDot userId={d.userId} fallback={d.status} />
              <span className="flex-1 truncate">{dmTitle(d)}</span>
              <CallMarker channelId={d.id} />
              {d.unreadCount > 0 && (
                <span aria-hidden className="nc-badge">
                  {formatBadge(d.unreadCount)}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </>
  );
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
