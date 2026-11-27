import { useEffect, useState, type FormEvent } from "react";
import type { Message } from "../generated/Message";
import { errorMessage, inputClass, primaryButton } from "../Modal";
import { Markdown } from "../Markdown";
import { createThread, listThreads, loadReplies, updateThread } from "../guilds";
import { type ChatTarget } from "../ChatView";
import { ru } from "./Composer";

export function ForumThreads({ channel, onError }: { channel: ChatTarget; onError: (e: string) => void }) {
  const [items, setItems] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [replies, setReplies] = useState<Map<number, Message[]>>(new Map());
  const reload = () => listThreads(channel.id).then(setItems, (e) => onError(errorMessage(e)));

  useEffect(() => {
    void reload();
  }, [channel.id]);

  const toggleThread = async (id: number) => {
    const next = open === id ? null : id;
    setOpen(next);
    if (next !== null && !replies.has(id)) {
      try {
        const list = await loadReplies(id);
        setReplies((m) => new Map(m).set(id, list));
      } catch (err) {
        onError(errorMessage(err));
      }
    }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await createThread(channel.id, text);
      setText('');
      await reload();
    } catch (err) {
      onError(errorMessage(err));
    }
  };

  const change = async (id: number, key: 'archived' | 'locked', value: boolean) => {
    try {
      await updateThread(id, { [key]: value });
      await reload();
    } catch (err) {
      onError(errorMessage(err));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {items.length === 0 && <p className="text-nc-muted">Пока нет веток. Создайте первую.</p>}
        <ul className="space-y-2">
          {items.map((m) => (
            <li key={m.id} className="rounded border border-nc-line-strong bg-nc-surface p-3">
              <div className="flex items-center gap-2 text-xs text-nc-faint">
                <span className="font-medium text-nc-text-2">{m.authorUsername}</span>
                <span>{new Date(m.createdAt).toLocaleString('ru-RU')}</span>
                {m.threadArchived && <span className="rounded bg-nc-hover px-1">архив</span>}
                {m.threadLocked && <span className="rounded bg-nc-hover px-1">закрыта</span>}
                <span className="text-nc-faint">· {replies.get(m.id)?.length ?? '…'} отв.</span>
              </div>
              <button onClick={() => void toggleThread(m.id)} className="mt-1 block w-full text-left text-sm">
                <Markdown text={m.content} messageId={m.id} />
              </button>
              {open === m.id && (
                <>
                  <div className="mt-2 border-t border-nc-line-strong pt-2">
                    {replies.has(m.id) && replies.get(m.id)!.length === 0 ? (
                      <p className="text-xs text-nc-faint">Пока нет ответов.</p>
                    ) : (
                      replies.get(m.id)?.map((r) => (
                        <div key={r.id} className="mb-1 rounded bg-nc-elevated px-2 py-1 text-xs">
                          <span className="font-medium text-nc-text-2">{r.authorUsername}</span>
                          {' — '}
                          <Markdown text={r.content} />
                        </div>
                      ))
                    )}
                  </div>
                  <div className="mt-2 flex gap-2 border-t border-nc-line-strong pt-2 text-xs">
                    <button
                      onClick={() => void change(m.id, 'archived', !m.threadArchived)}
                      className="text-nc-accent-text"
                    >
                      {m.threadArchived ? 'Разархивировать' : 'В архив'}
                    </button>
                    <button
                      onClick={() => void change(m.id, 'locked', !m.threadLocked)}
                      className="text-nc-accent-text"
                    >
                      {m.threadLocked ? 'Открыть' : 'Закрыть'}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={create} className="flex gap-2 border-t border-nc-line-strong p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Новая ветка в ${channel.label}`}
          className={inputClass}
        />
        <button className={primaryButton} disabled={!text.trim()}>
          Создать
        </button>
      </form>
    </div>
  );
}
