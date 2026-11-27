import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Message } from "../generated/Message";
import type { Sticker } from "../generated/Sticker";
import type { Draft } from "../generated/Draft";
import { api, uploadFile } from "../api";
import { sendMessage } from "../messages";
import { errorMessage } from "../Modal";
import { EmojiPicker } from "../EmojiPicker";
import { Smile, Sticker as StickerIcon, Paperclip, CalendarClock } from "lucide-react";
import { StickerPicker } from "../StickerPicker";
import { sendTyping } from "../socket";
import { type ChatTarget, MAX_LEN, TYPING_EVERY_MS } from "../ChatView";
import { ALLOWED_EXT, MAX_FILES, MAX_FILE_BYTES, type Pending } from "./EditBox";
import { ScheduleModal } from "./ScheduleModal";

export function Composer({
  channel,
  dropped,
  replyTo,
  onCancelReply,
}: {
  channel: ChatTarget;
  dropped: { files: File[] } | null;
  replyTo: Message | null;
  onCancelReply: () => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDraft, setScheduleDraft] = useState<Draft | null>(null);
  const lastTyping = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasScheduled = useRef(false);

  useEffect(() => {
    setValue('');
    setScheduleDraft(null);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    api<Draft>(`/api/channels/${channel.id}/draft`).then(
      (d) => {
        setScheduleDraft(d);
        if (d?.content) setValue(d.content);
      },
      () => {},
    );
  }, [channel.id]);

  const insertEmoji = (emoji: string) => {
    const el = textInput.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    setValue(value.slice(0, start) + emoji + value.slice(end));
    setEmojiOpen(false);
    if (Date.now() - lastTyping.current > TYPING_EVERY_MS) {
      lastTyping.current = Date.now();
      sendTyping(channel.id);
    }
    requestAnimationFrame(() => {
      el?.focus();
      if (el) el.selectionStart = el.selectionEnd = start + emoji.length;
    });
  };

  const insertSticker = (sticker: Sticker) => {
    // Add sticker as an attachment in the message
    setPending((prev) => [
      ...prev,
      {
        key: `sticker-${Date.now()}`,
        file: null as any,
        progress: 100,
        preview: `/storage/${sticker.storageKey}`,
      },
    ]);
    setStickerOpen(false);
  };

  const update = (key: string, patch: Partial<Pending>) =>
    setPending((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const addFiles = (files: File[]) => {
    setError(null);
    const room = MAX_FILES - pending.length;
    if (files.length > room) setError(ru.tooMany);
    for (const file of files.slice(0, Math.max(0, room))) {
      const key = `${file.name}-${file.size}-${Math.random()}`;
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      // Быстрая проверка в браузере; окончательно тип по содержимому проверяет сервер.
      const precheck =
        file.size > MAX_FILE_BYTES ? ru.tooBig : !ALLOWED_EXT.includes(ext) ? ru.badType : undefined;
      const preview = !precheck && file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      setPending((list) => [...list, { key, file, progress: 0, preview, error: precheck }]);
      if (precheck) continue;
      uploadFile(channel.id, file, (progress) => update(key, { progress })).then(
        (attachment) => update(key, { attachment, progress: 1 }),
        (e) => update(key, { error: errorMessage(e) }),
      );
    }
  };

  useEffect(() => {
    if (dropped) addFiles(dropped.files);
    // Реагируем только на новый сброс файлов, а не на смену addFiles.
  }, [dropped]);

  const remove = (key: string) =>
    setPending((list) => {
      const item = list.find((p) => p.key === key);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return list.filter((p) => p.key !== key);
    });

  const uploading = pending.some((p) => !p.attachment && !p.error);

  const submit = async () => {
    const text = value.trim();
    const ready = pending.filter((p) => p.attachment);
    if (uploading || (!text && ready.length === 0)) return;
    setError(null);
    hasScheduled.current = false;
    // Отложенное сохранение черновика иначе запишет уже отправленный текст обратно.
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      await sendMessage(
        channel.id,
        text,
        ready.map((p) => p.attachment!.id),
        replyTo?.id,
      );
      setValue('');
      setScheduleDraft(null);
      api<Draft>(`/api/channels/${channel.id}/draft`, { method: 'DELETE' }).catch(() => {});
      pending.forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
      setPending([]);
      onCancelReply();
    } catch (e) {
      setError(errorMessage(e)); // текст и файлы остаются в поле
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && replyTo) {
      e.preventDefault();
      onCancelReply();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      void submit();
    }
  };

  // Auto-grow textarea based on scroll height
  useLayoutEffect(() => {
    if (textInput.current) {
      textInput.current.style.height = 'auto';
      textInput.current.style.height = Math.min(textInput.current.scrollHeight, 8 * 20) + 'px'; // max 8 rows
    }
  }, [value]);

  const onChange = (text: string) => {
    setValue(text);
    const now = Date.now();
    if (text && now - lastTyping.current > TYPING_EVERY_MS) {
      lastTyping.current = now;
      sendTyping(channel.id);
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api<Draft>(`/api/channels/${channel.id}/draft`, { method: 'POST', body: { content: text } }).catch(
        () => {},
      );
    }, 800);
  };

  return (
    <div className="px-4 pt-2">
      <div className="rounded-lg bg-nc-elevated">
        {replyTo && (
          <div className="flex items-center gap-2 border-b border-nc-line-max px-3 py-1.5 text-xs">
            <span className="shrink-0 text-nc-accent-text">Ответ {replyTo.authorUsername}</span>
            <span className="min-w-0 flex-1 truncate text-nc-muted">{replyTo.content || '📎 вложение'}</span>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Отменить ответ"
              className="text-nc-muted hover:text-nc-text"
            >
              ×
            </button>
          </div>
        )}
        {pending.length > 0 && (
          <ul className="flex flex-wrap gap-2 p-3" aria-label="Вложения к сообщению">
            {pending.map((p) => (
              <li key={p.key} className="relative w-36 rounded bg-nc-elevated p-2 text-xs">
                {p.preview ? (
                  <img src={p.preview} alt="" className="mb-1 h-20 w-full rounded object-cover" />
                ) : (
                  <div className="mb-1 grid h-20 place-items-center text-3xl">{fileIcon(p.file.name)}</div>
                )}
                <div className="truncate" title={p.file.name}>
                  {p.file.name}
                </div>
                {p.error ? (
                  <div role="alert" className="text-red-400">
                    {p.error}
                  </div>
                ) : p.attachment ? (
                  <div className="text-nc-muted">{formatSize(p.file.size)}</div>
                ) : (
                  <progress
                    value={p.progress}
                    max={1}
                    className="w-full"
                    aria-label={`Загрузка ${p.file.name}`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => remove(p.key)}
                  aria-label={`Убрать ${p.file.name}`}
                  className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-nc-surface text-nc-text-2 hover:text-red-400"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="relative flex items-end rounded-lg transition-shadow duration-150 focus-within:ring-2 focus-within:ring-nc-accent/40">
          <div className="relative order-2">
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              title="Эмодзи"
              aria-label="Эмодзи"
              className="grid size-10 place-items-center rounded-md text-nc-muted transition-colors duration-150 hover:text-nc-text"
            >
              <Smile size={20} />
            </button>
            {emojiOpen && (
              <EmojiPicker
                className="absolute bottom-full right-0 z-20 mb-2"
                onPick={insertEmoji}
                onClose={() => setEmojiOpen(false)}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setStickerOpen((v) => !v)}
            title="Стикер"
            aria-label="Стикер"
            className="order-2 grid size-10 place-items-center rounded-md text-nc-muted transition-colors duration-150 hover:text-nc-text"
          >
            <StickerIcon size={20} />
          </button>
          {stickerOpen && (
            <div className="absolute right-0 bottom-full z-20 mb-2">
              <StickerPicker
                channelId={channel.id}
                onPick={insertSticker}
                onClose={() => setStickerOpen(false)}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            title="Прикрепить файл"
            aria-label="Прикрепить файл"
            className="grid size-10 place-items-center rounded-md text-nc-muted transition-colors duration-150 hover:text-nc-text"
          >
            <Paperclip size={20} />
          </button>
          <button
            type="button"
            onClick={() => setShowScheduleModal(true)}
            title="Запланировать отправку"
            aria-label="Запланировать отправку"
            className="order-2 grid size-10 place-items-center rounded-md text-nc-muted transition-colors duration-150 hover:text-nc-text"
          >
            <CalendarClock size={20} />
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept={ALLOWED_EXT.map((e) => '.' + e).join(',')}
            onChange={(e) => {
              addFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
          <textarea
            ref={textInput}
            value={value}
            maxLength={MAX_LEN}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.length) {
                e.preventDefault();
                addFiles(files);
              }
            }}
            placeholder={`Написать ${channel.label}`}
            aria-label={`Сообщение ${channel.label}`}
            rows={1}
            className="order-1 block min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] leading-[1.375] outline-none placeholder:text-nc-faint focus-visible:outline-none"
          />
        </div>
      </div>
      {uploading && (
        <p className="pt-1 text-xs text-nc-muted">
          Файлы загружаются, отправка станет доступна после загрузки…
        </p>
      )}
      {scheduleDraft?.content && !value && (
        <div className="flex items-center gap-2 px-4 pt-1 text-xs text-nc-faint">
          <span>Есть сохранённый черновик.</span>
          <button
            type="button"
            onClick={() => {
              setValue(scheduleDraft.content);
              setScheduleDraft(null);
            }}
            className="text-nc-accent-text hover:text-nc-accent-text-2"
          >
            Восстановить
          </button>
          <button
            type="button"
            onClick={() => {
              api<Draft>(`/api/channels/${channel.id}/draft`, { method: 'DELETE' }).catch(() => {});
              setScheduleDraft(null);
            }}
            className="text-red-400 hover:text-red-200"
          >
            Удалить
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="pt-1 text-sm text-red-400">
          {error}
        </p>
      )}
      {showScheduleModal && (
        <ScheduleModal channel={channel} value={value} onClose={() => setShowScheduleModal(false)} />
      )}
    </div>
  );
}

export const ru = {
  tooBig: 'Файл больше 10 МБ',
  badType: 'Можно только png, jpg, gif, webp, pdf и zip',
  tooMany: 'Не больше 10 файлов в одном сообщении',
};

export function fileIcon(name: string) {
  return name.toLowerCase().endsWith('.pdf') ? '📄' : name.toLowerCase().endsWith('.zip') ? '🗜️' : '🖼️';
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}
