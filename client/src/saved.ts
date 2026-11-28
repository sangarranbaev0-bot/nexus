import { create } from 'zustand';
import type { Message } from './generated/Message';
import { useSession } from './session';

/** Сохранённое сообщение: снимок текста и путь к каналу. Хранится в этом браузере, у каждого аккаунта своё. */
export interface Saved {
  id: number;
  channelId: number;
  path: string;
  author: string;
  authorId: number;
  content: string;
  createdAt: number;
  savedAt: number;
}

const key = () => `nexus-saved-${useSession.getState().user?.id ?? 0}`;
const read = (): Saved[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key()) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export const useSaved = create<{ items: Saved[] }>(() => ({ items: read() }));
// Другой аккаунт — другой список.
useSession.subscribe((s, prev) => {
  if (s.user?.id !== prev.user?.id) useSaved.setState({ items: read() });
});

export function toggleSaved(m: Message) {
  const items = useSaved.getState().items;
  const next = items.some((x) => x.id === m.id)
    ? items.filter((x) => x.id !== m.id)
    : [
        {
          id: m.id,
          channelId: m.channelId,
          path: location.pathname,
          author: m.authorUsername,
          authorId: m.authorId,
          content: m.content,
          createdAt: m.createdAt,
          savedAt: Date.now(),
        },
        ...items,
      ].slice(0, 500);
  localStorage.setItem(key(), JSON.stringify(next));
  useSaved.setState({ items: next });
}
