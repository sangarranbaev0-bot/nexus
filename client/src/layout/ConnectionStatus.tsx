import { useState } from "react";
import { Settings, LogOut, AtSign, ArrowLeftRight } from "lucide-react";
import { NotifyWordsDialog } from "../NotifyWords";
import { presenceView } from "../presence";
import { logout, useSession } from "../session";
import { useAccounts, type Account } from "../auth";
import { setAccessToken } from "../api";
import { useSocket } from "../socket";
import { ACTIVITY_ICONS, connectionView } from "./DmCall";

export function ConnectionStatus({ onSettings }: { onSettings: () => void }) {
  const { status, latencyMs, idle } = useSocket();
  const user = useSession((s) => s.user);
  const accounts = useAccounts((a) => a);
  const other = accounts.find((a) => a.user.id !== user?.id) ?? accounts[0];
  const [wordsOpen, setWordsOpen] = useState(false);
  const view = status === "open" ? presenceView[idle ? "idle" : "online"] : connectionView[status];
  const switchAccount = (account: Account) => {
    setAccessToken(account.accessToken);
    useSession.setState({ status: "authed", user: account.user });
  };
  return (
    <footer className="flex items-center gap-1 border-t border-nc-line-soft bg-nc-panel px-2 py-2 text-sm">
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5" role="status">
        <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-nc-accent-strong text-sm font-semibold text-white">
          {(user?.username ?? "?").slice(0, 1).toUpperCase()}
          <span
            className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-[3px] ring-[var(--nc-bg-tertiary)] ${view.dot}`}
            aria-hidden
          />
        </span>
        <div className="min-w-0 leading-tight">
          <div className="truncate font-semibold text-nc-text">{user?.username}</div>
          <div className="truncate text-xs text-nc-muted">
            {user?.statusText
              ? `${user.statusEmoji ?? ""} ${user.statusText}`
              : user?.activityName
                ? `${ACTIVITY_ICONS[user.activityType] ?? ""} ${user.activityName}`
                : `${view.label}${latencyMs !== null ? ` · ${latencyMs} мс` : ""}`}
          </div>
        </div>
      </div>
      {other && other.user.id !== user?.id && (
        <button
          onClick={() => switchAccount(other)}
          title={`Переключиться на ${other.user.username}`}
          aria-label={`Переключиться на ${other.user.username}`}
          className="nc-ib"
        >
          <ArrowLeftRight size={18} />
        </button>
      )}
      <button
        onClick={() => setWordsOpen(true)}
        title="Слова-триггеры"
        aria-label="Слова-триггеры"
        className="nc-ib"
      >
        <AtSign size={18} />
      </button>
      <button
        onClick={onSettings}
        title="Настройки пользователя"
        aria-label="Настройки пользователя"
        className="nc-ib"
      >
        <Settings size={18} />
      </button>
      <button onClick={() => void logout()} title="Выйти" aria-label="Выйти" className="nc-ib">
        <LogOut size={18} />
      </button>
      {wordsOpen && <NotifyWordsDialog onClose={() => setWordsOpen(false)} />}
    </footer>
  );
}
