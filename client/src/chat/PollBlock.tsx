import type { Poll } from "../generated/Poll";
import { votePoll } from "../messages";
import { errorMessage } from "../Modal";

export function PollBlock({ poll, messageId, onError }: { poll: Poll; messageId: number; onError: (e: string) => void }) {
  const total = poll.options.reduce((sum, o) => sum + Number(o.votes), 0);
  const myOption = poll.myOption === null ? null : Number(poll.myOption);

  const vote = (idx: number) => {
    votePoll(messageId, idx).catch((e) => onError(errorMessage(e)));
  };

  return (
    <div className="mt-1.5 max-w-sm rounded-md border border-nc-line-strong bg-nc-elevated/40 p-3">
      <div className="mb-2 text-sm font-semibold text-nc-text">{poll.question}</div>
      <div className="space-y-1.5">
        {poll.options.map((opt, i) => {
          const count = Number(opt.votes);
          const pct = total > 0 ? (count / total) * 100 : 0;
          const mine = myOption === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => vote(i)}
              className={`relative w-full overflow-hidden rounded-md border p-2 text-left text-sm transition-colors duration-150 ${
                mine
                  ? "border-nc-accent bg-nc-accent/10 text-nc-text"
                  : "border-nc-line-strong bg-nc-surface text-nc-text-2 hover:bg-nc-elevated"
              }`}
            >
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="flex-1 truncate">{opt.label}</span>
                <span className={`shrink-0 text-xs tabular-nums ${mine ? "text-nc-accent-text" : "text-nc-faint"}`}>
                  {total > 0 ? Math.round(pct) + "%" : "0%"}
                </span>
              </div>
              {total > 0 && (
                <div className={`absolute inset-y-0 left-0 z-0 ${mine ? "bg-nc-accent/15" : "bg-nc-active/50"}`} style={{ width: pct + "%" }} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 text-[11px] text-nc-faint">
        Всего голосов: {total}
      </div>
    </div>
  );
}
