import { useEffect, useState } from "react";
import { useMessages } from "../messages";
import { useSession } from "../session";
import { type SearchHit } from "../ChatView";

export function TypingIndicator({ channelId }: { channelId: number }) {
  const typing = useMessages((s) => s.typing[channelId]);
  const me = useSession((s) => s.user);
  const [now, setNow] = useState(Date.now());

  // Записи «печатает» истекают по времени: перерисовываемся раз в секунду, пока они есть.
  useEffect(() => {
    if (!typing) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [typing]);

  const names = Object.entries(typing ?? {})
    .filter(([id, t]) => Number(id) !== me?.id && t.until > now)
    .map(([, t]) => t.username);

  const text =
    names.length === 0
      ? ''
      : names.length === 1
        ? `${names[0]} печатает…`
        : names.length <= 3
          ? `${names.join(', ')} печатают…`
          : 'Несколько человек печатают…';

  return (
    <p aria-live="polite" className="flex h-6 items-center gap-2 truncate px-4 text-xs text-nc-muted">
      {text && (
        <span className="nc-typing flex shrink-0 gap-[3px]" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      )}
      <span className="truncate">{text}</span>
    </p>
  );
}

export interface SearchBarProps {
  visible: boolean;
  query: string;
  onToggle: () => void;
  onQueryChange: (q: string) => void;
  loading: boolean;
  error: string | null;
  results: SearchHit[];
  hasMore: boolean;
  onJump: (id: number) => void;
}
