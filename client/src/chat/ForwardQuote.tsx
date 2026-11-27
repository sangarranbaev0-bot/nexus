import type { Message } from "../generated/Message";
import { Markdown } from "../Markdown";

export function ForwardQuote({ from }: { from: NonNullable<Message['forwardedFrom']> }) {
  return (
    <div className="mb-1 rounded border-l-2 border-nc-accent/70 bg-nc-accent-strong/5 py-1 pl-2 pr-2 text-sm">
      <div className="text-xs font-semibold text-nc-accent-text">↪ Переслано от {from.authorUsername}</div>
      <div className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-nc-text-2">
        {from.content ? <Markdown text={from.content} /> : '📎 вложение'}
      </div>
    </div>
  );
}
