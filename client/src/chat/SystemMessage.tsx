import type { Message } from "../generated/Message";
import { formatTime } from "./MessageList";
import { SYSTEM_TEXT } from "./MessageItem";

/** Компактная строка системного события в системном канале. */
export function SystemMessage({ message: m }: { message: Message }) {
  const text = SYSTEM_TEXT[m.systemKind ?? ''] ?? 'системное событие';
  const detail = m.systemDetail ? ` ${m.systemDetail}` : '';
  return (
    <div className="flex items-center gap-1.5 text-sm text-nc-muted">
      <span aria-hidden>•</span>
      <span className="font-medium text-nc-text-2">{m.authorUsername}</span>
      <span>
        {text}
        {detail}
      </span>
      <time className="text-xs text-nc-faint" dateTime={new Date(m.createdAt).toISOString()}>
        {formatTime(m.createdAt)}
      </time>
    </div>
  );
}
