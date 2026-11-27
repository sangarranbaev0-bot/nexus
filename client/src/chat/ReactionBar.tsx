import { useState } from "react";
import type { Message } from "../generated/Message";
import { toggleReaction } from "../messages";
import { errorMessage } from "../Modal";
import { EmojiPicker } from "../EmojiPicker";
import { Smile } from "lucide-react";

export function ReactionBar({
  message,
  me,
  onError,
}: {
  message: Message;
  me?: number;
  onError: (e: string) => void;
}) {
  const [picker, setPicker] = useState(false);
  const [hovered, setHovered] = useState(false);
  const mine = (emoji: string) =>
    me !== undefined && message.reactions.some((r) => r.emoji === emoji && r.userIds.includes(me));

  const toggle = async (emoji: string) => {
    if (!emoji) return;
    try {
      await toggleReaction(message.id, emoji, mine(emoji));
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const quickReactions = ['👍', '❤️', '😂', '👀', '🔥'];

  return (
    <div
      className={message.reactions.length ? 'mt-1 flex flex-wrap items-center gap-1' : 'contents'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && (
        <>
          {quickReactions.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => toggle(emoji)}
              title={`Поставить ${emoji}`}
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-sm ${
                mine(emoji) ? 'bg-nc-accent-hover/40 text-nc-accent-text-2' : 'bg-nc-hover/60 text-nc-text-2'
              } hover:bg-nc-active`}
            >
              <span>{emoji}</span>
            </button>
          ))}
          <div className="flex items-center gap-1 rounded px-1.5 py-0.5 text-sm text-nc-muted hover:bg-nc-hover hover:text-nc-text">
            <span>+</span>
            <span className="text-sm text-nc-text-2">{quickReactions.length} реакций</span>
          </div>
        </>
      )}
      {!hovered && (
        <>
          {message.reactions.map((r) => {
            const active = me !== undefined && r.userIds.includes(me);
            return (
              <button
                key={r.emoji}
                type="button"
                onClick={() => toggle(r.emoji)}
                title={active ? 'Снять реакцию' : 'Поставить реакцию'}
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-sm ${
                  active ? 'bg-nc-accent-hover/40 text-nc-accent-text-2' : 'bg-nc-hover/60 text-nc-text-2'
                } hover:bg-nc-active`}
              >
                <span>{r.emoji}</span>
                <span className="text-xs text-nc-text-2">{r.userIds.length}</span>
              </button>
            );
          })}
          <div className={message.reactions.length ? 'relative' : 'absolute top-1 right-4 z-10'}>
            <button
              type="button"
              onClick={() => setPicker((v) => !v)}
              title="Добавить реакцию"
              aria-label="Добавить реакцию"
              className="rounded px-1.5 py-0.5 text-sm text-nc-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100 hover:bg-nc-hover hover:text-nc-text focus-visible:opacity-100"
            >
              <Smile size={16} />
            </button>
            {picker && (
              <EmojiPicker
                className="absolute bottom-full left-0 z-20 mb-1"
                onPick={toggle}
                onClose={() => setPicker(false)}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
