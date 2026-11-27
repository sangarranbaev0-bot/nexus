import type { Message } from "../generated/Message";
import { jumpToMessage } from "./PinsDialog";

export function ReplyQuote({ reply }: { reply: NonNullable<Message['replyTo']> }) {
  return (
    <button
      type="button"
      onClick={() => jumpToMessage(reply.id)}
      title="Перейти к сообщению"
      className="mb-0.5 flex max-w-full items-center gap-1 border-l-2 border-nc-line-max pl-2 text-left text-xs text-nc-muted hover:text-nc-text-2"
    >
      <span className="shrink-0 text-nc-accent-text">↩ {reply.authorUsername}</span>
      <span className="truncate">{reply.content || '📎 вложение'}</span>
    </button>
  );
}
