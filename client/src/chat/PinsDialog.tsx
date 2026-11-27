import { useEffect, useState } from "react";
import type { Message } from "../generated/Message";
import { loadPins, setPinned } from "../messages";
import { Modal, errorMessage } from "../Modal";
import { formatTime } from "./MessageList";

export function PinsDialog({
  channelId,
  onClose,
  onJump,
  onError,
}: {
  channelId: number;
  onClose: () => void;
  onJump: (id: number) => void;
  onError: (e: string) => void;
}) {
  const [items, setItems] = useState<Message[] | null>(null);

  useEffect(() => {
    loadPins(channelId).then(setItems, (e) => {
      onError(errorMessage(e));
      onClose();
    });
    // Загружаем один раз при открытии.
  }, [channelId]);

  const unpin = async (id: number) => {
    try {
      await setPinned(id, false);
      setItems((list) => list?.filter((m) => m.id !== id) ?? null);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  return (
    <Modal title={`Закреплённые${items ? ` (${items.length})` : ''}`} onClose={onClose}>
      {items === null ? (
        <p className="text-nc-muted">Загрузка…</p>
      ) : items.length === 0 ? (
        <p className="text-nc-muted">Пока ничего не закреплено.</p>
      ) : (
        <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
          {items.map((m) => (
            <li key={m.id} className="rounded bg-nc-surface p-3 text-sm">
              <div className="flex items-baseline gap-2 text-xs text-nc-muted">
                <span className="font-medium text-nc-accent-text">{m.authorUsername}</span>
                <time dateTime={new Date(m.createdAt).toISOString()}>{formatTime(m.createdAt)}</time>
                <button onClick={() => unpin(m.id)} className="ml-auto text-red-400 hover:underline">
                  Открепить
                </button>
                <button onClick={() => onJump(m.id)} className="text-nc-accent-text hover:underline">
                  Перейти
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  jumpToMessage(m.id);
                }}
                className="mt-1 block w-full truncate text-left text-nc-text-2 hover:underline"
              >
                {m.content || '📎 вложение'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function jumpToMessage(id: number) {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.animate([{ backgroundColor: 'rgba(99,102,241,0.28)' }, { backgroundColor: 'transparent' }], {
    duration: 1200,
  });
}
