import { useState } from "react";
import { api } from "../api";
import { errorMessage, ghostButton, primaryButton } from "../Modal";
import { type ChatTarget } from "../ChatView";

export function ScheduleModal({
  channel,
  value,
  onClose,
}: {
  channel: ChatTarget;
  value: string;
  onClose: () => void;
}) {
  const [scheduledAt, setScheduledAt] = useState('');
  const [pending, setPending] = useState(false);
  const nowMs = Date.now();
  const minDate = new Date(nowMs + 60_000).toISOString().slice(0, 16);
  return (
    <div
      role="dialog"
      aria-modal
      aria-label="Запланировать сообщение"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
    >
      <div className="w-96 rounded-lg bg-nc-elevated p-4 text-sm text-nc-text shadow-xl">
        <h2 className="mb-3 font-semibold">Запланировать отправку</h2>
        <label className="mb-2 block text-xs text-nc-muted">Канал: #{channel.label}</label>
        <label className="mb-2 block text-xs text-nc-muted">
          Текст: {value.slice(0, 60)}
          {value.length > 60 ? '…' : ''}
        </label>
        <label className="mb-2 block text-xs text-nc-muted">Отправить в</label>
        <input
          type="datetime-local"
          min={minDate}
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
          className="mb-4 w-full rounded border border-nc-line-max bg-nc-surface px-2 py-1 text-sm text-nc-text outline-none focus:border-nc-accent"
        />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className={ghostButton}>
            Отмена
          </button>
          <button
            onClick={() => {
              if (!scheduledAt || pending) return;
              setPending(true);
              api<void>(`/api/scheduled-messages`, {
                method: 'POST',
                body: {
                  channelId: channel.id,
                  content: value,
                  scheduledFor: new Date(scheduledAt).getTime(),
                },
              }).then(
                () => {
                  onClose();
                },
                (e) => {
                  alert(errorMessage(e));
                  setPending(false);
                },
              );
            }}
            disabled={!scheduledAt || pending}
            className={primaryButton}
          >
            {pending ? 'Отправка…' : 'Запланировать'}
          </button>
        </div>
      </div>
    </div>
  );
}
