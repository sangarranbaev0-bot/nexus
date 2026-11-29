import { useState, type KeyboardEvent } from "react";
import { sendPoll } from "../messages";
import { errorMessage, Modal } from "../Modal";

const MAX_OPTIONS = 10;
const MIN_OPTIONS = 2;

export function PollCreateDialog({
  channelId,
  onClose,
  onError,
}: {
  channelId: number;
  onClose: () => void;
  onError: (e: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const addOption = () => {
    if (options.length < MAX_OPTIONS) setOptions((o) => [...o, ""]);
  };

  const removeOption = (i: number) => {
    if (options.length > MIN_OPTIONS) setOptions((o) => o.filter((_, idx) => idx !== i));
  };

  const updateOption = (i: number, value: string) => {
    setOptions((o) => o.map((opt, idx) => (idx === i ? value : opt)));
  };

  const submit = async () => {
    const q = question.trim();
    const opts = options.map((o) => o.trim()).filter((o) => o.length > 0);
    if (!q || opts.length < MIN_OPTIONS) {
      setError("Нужно указать вопрос и хотя бы две опции");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await sendPoll(channelId, { question: q, options: opts });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSending(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <Modal title="Новое голосование" onClose={onClose}>
      <div className="space-y-4" onKeyDown={onKeyDown}>
        <div>
          <label htmlFor="poll-question" className="mb-1 block text-sm text-nc-muted">
            Вопрос
          </label>
          <input
            id="poll-question"
            autoFocus
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={200}
            placeholder="О чём вопрос?"
            className="w-full rounded-md border border-nc-line-strong bg-nc-surface px-3 py-2 text-sm text-nc-text outline-none focus:ring-2 focus:ring-nc-accent/40"
          />
        </div>
        <div>
          <span className="mb-1 block text-sm text-nc-muted">Опции</span>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-right text-xs text-nc-faint">{i + 1}.</span>
                <input
                  value={opt}
                  onChange={(e) => updateOption(i, e.target.value)}
                  maxLength={100}
                  placeholder={`Опция ${i + 1}`}
                  className="min-w-0 flex-1 rounded-md border border-nc-line-strong bg-nc-surface px-3 py-1.5 text-sm text-nc-text outline-none focus:ring-2 focus:ring-nc-accent/40"
                />
                {options.length > MIN_OPTIONS && (
                  <button
                    type="button"
                    onClick={() => removeOption(i)}
                    aria-label={`Убрать опцию ${i + 1}`}
                    className="shrink-0 rounded-md px-2 text-sm text-nc-muted hover:text-red-400"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={addOption}
              className="mt-2 text-sm text-nc-accent-text hover:text-nc-accent-text-2"
            >
              + Добавить опцию
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm text-nc-muted hover:bg-nc-elevated"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={sending}
            className="rounded-md bg-nc-accent px-4 py-1.5 text-sm font-medium text-nc-base disabled:opacity-50"
          >
            {sending ? "Отправка…" : "Создать"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
