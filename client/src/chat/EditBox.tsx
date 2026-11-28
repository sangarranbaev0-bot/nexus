import { useState, type KeyboardEvent } from "react";
import type { Attachment } from "../generated/Attachment";
import type { Message } from "../generated/Message";
import { editMessage } from "../messages";
import { errorMessage } from "../Modal";
import { MAX_LEN } from "../ChatView";

export function EditBox({
  message,
  onDone,
  onError,
}: {
  message: Message;
  onDone: () => void;
  onError: (e: string) => void;
}) {
  const [value, setValue] = useState(message.content);

  const save = async () => {
    const text = value.trim();
    if (!text || text === message.content) return onDone();
    try {
      await editMessage(message.id, text);
      onDone();
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') onDone();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void save();
    }
  };

  return (
    <div className="mt-1">
      <textarea
        autoFocus
        value={value}
        maxLength={MAX_LEN}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        aria-label="Изменить сообщение"
        className="w-full resize-none rounded bg-nc-hover px-3 py-2 outline-none"
      />
      <p className="text-xs text-nc-muted">Esc — отмена, Enter — сохранить</p>
    </div>
  );
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 10;
export const ALLOWED_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf', 'zip', 'webm'];

export interface Pending {
  key: string;
  file: File;
  progress: number;
  preview?: string;
  attachment?: Attachment;
  error?: string;
}
