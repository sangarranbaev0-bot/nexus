import { useEffect, useRef, useState } from "react";
import type { Message } from "./generated/Message";
import type { SearchResponse } from "./generated/SearchResponse";
import type { SearchResult } from "./generated/SearchResult";
import { api } from "./api";
import { loadInitial, markLastRead, useMessages } from "./messages";
import { errorMessage } from "./Modal";
import { Pin } from "lucide-react";
import { useGuilds } from "./guilds";
import { useSession } from "./session";
import { MessageList } from "./chat/MessageList";
import { PinsDialog, jumpToMessage } from "./chat/PinsDialog";
import { Composer } from "./chat/Composer";
import { TypingIndicator } from "./chat/TypingIndicator";
import { SearchBar } from "./chat/SearchBar";
import { ForumThreads } from "./chat/ForumThreads";
import { EditBox } from "./chat/EditBox";
export { jumpToMessage } from "./chat/PinsDialog";


export const MAX_LEN = 2000;
export const TYPING_EVERY_MS = 3000;
const NEAR_BOTTOM_PX = 120;
const LOAD_OLDER_PX = 200;

/** Что показываем: id канала и подпись вида «#общий» или «@bob». */
export interface ChatTarget {
  id: number;
  label: string;
  /** Непрочитанных на момент открытия: по нему рисуем линию «НОВОЕ». */
  unread?: number;
  /** Сервер id: позволяет показывать поиск в ЛС тоже. */
  serverId?: number;
  /** Форум-канал: вместо ленты показываем ветки. */
  isForum?: boolean;
}

/** Один результат поиска: сообщение + представитель канала. */
export interface SearchHit {
  message: Message;
  channelLabel: string;
}

export function ChatView({
  channel,
  canModerate,
  canPin,
  onRead,
}: {
  channel: ChatTarget;
  canModerate: boolean;
  canPin: boolean;
  /** Пользователь увидел последнее сообщение: сбросить счётчик непрочитанных. */
  onRead: () => void;
}) {
  const log = useMessages((s) => s.logs[channel.id]);
  const [error, setError] = useState<string | null>(null);
  const [showPins, setShowPins] = useState(false);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasMoreSearch, setHasMoreSearch] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const me = useSession((s) => s.user);

  useEffect(() => {
    setError(null);
    loadInitial(channel.id).catch((e) => setError(errorMessage(e)));
  }, [channel.id, log === undefined]);

  const [dropped, setDropped] = useState<{ files: File[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const initialUnread = useRef(channel.unread ?? 0).current;
  // При открытии канала отмечаем «с этого момента прочитано», чтобы фильтр «непрочитанные» работал.
  useEffect(() => {
    markLastRead(channel.id);
  }, []);
  const lastReadAt = useMessages((s) => s.lastReadAt[channel.id] ?? null);
  const channels = useGuilds((s) => s.channels);

  // Search effect
  useEffect(() => {
    if (!searchVisible || !searchQuery.trim()) {
      setSearchResults([]);
      setHasMoreSearch(false);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await api<SearchResponse>(
          `/api/channels/${channel.id}/messages/search?q=${encodeURIComponent(searchQuery)}&limit=50`,
        );
        if (!cancelled) {
          setSearchResults(
            res.results.map((r: SearchResult) => ({
              message: r.message,
              channelLabel: r.channelName,
            })),
          );
          setHasMoreSearch(res.hasMore);
        }
      } catch (e) {
        if (!cancelled) {
          setSearchError(errorMessage(e));
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 300); // debounce

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchVisible, searchQuery, channel.id]);

  return (
    <div
      className={`relative flex min-h-0 min-w-0 flex-1 flex-col ${dragging ? 'ring-2 ring-nc-accent ring-inset' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) setDropped({ files: Array.from(e.dataTransfer.files) });
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-nc-surface/70 text-lg">
          Отпустите, чтобы прикрепить к {channel.label}
        </div>
      )}
      {channel.isForum ? (
        <ForumThreads channel={channel} onError={setError} />
      ) : (
        <MessageList
          channel={channel}
          canModerate={canModerate}
          canPin={canPin}
          onRead={onRead}
          items={log?.items}
          hasMore={!!log?.hasMore}
          unread={initialUnread}
          showUnreadOnly={showUnreadOnly}
          lastReadAt={lastReadAt}
          onError={setError}
          onReply={setReplyTo}
        />
      )}
      <SearchBar
        visible={searchVisible}
        query={searchQuery}
        onToggle={() => {
          setSearchVisible((v) => !v);
          setSearchQuery('');
          setSearchResults([]);
          setSearchError(null);
        }}
        onQueryChange={setSearchQuery}
        loading={searchLoading}
        error={searchError}
        results={searchResults}
        hasMore={hasMoreSearch}
        onJump={(id) => requestAnimationFrame(() => jumpToMessage(id))}
      />
      <button
        type="button"
        onClick={() => setSearchVisible((v) => !v)}
        title="Поиск в канале (Ctrl+F)"
        className="absolute top-2 right-14 z-10 rounded bg-nc-surface/80 px-2 py-1 text-xs text-nc-text-2 backdrop-blur hover:bg-nc-elevated"
        aria-label="Поиск"
      >
        🔍
      </button>
      <button
        type="button"
        onClick={() => setShowPins(true)}
        title="Закреплённые сообщения"
        className="absolute top-1 right-4 z-10 rounded bg-nc-surface/80 px-2 py-1 text-xs text-nc-text-2 backdrop-blur hover:bg-nc-elevated"
      >
        <span className="flex items-center gap-1">
          <Pin size={12} /> Закреплённые
        </span>
      </button>
      <button
        type="button"
        onClick={() => setShowUnreadOnly((v) => !v)}
        title={showUnreadOnly ? 'Показать все сообщения' : 'Показать только непрочитанные'}
        className={`absolute top-1 right-28 z-10 rounded bg-nc-surface/80 px-2 py-1 text-xs backdrop-blur ${showUnreadOnly ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30' : 'text-nc-text-2 hover:bg-nc-elevated'}`}
      >
        {showUnreadOnly ? '🔥 Все' : '🔥 Непрочитанные'}
      </button>
      {showPins && (
        <PinsDialog
          channelId={channel.id}
          onClose={() => setShowPins(false)}
          onJump={(id) => {
            setShowPins(false);
            requestAnimationFrame(() => jumpToMessage(id));
          }}
          onError={setError}
        />
      )}
      {error && (
        <p role="alert" className="px-4 text-sm text-red-400">
          {error}
        </p>
      )}
      <Composer
        channel={channel}
        dropped={dropped}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        editingMessage={editingMessage}
        onCancelEdit={() => setEditingMessage(null)}
        onEditStart={(m) => setEditingMessage(m)}
      />
      {editingMessage && (
        <div className="px-4 py-1">
          <EditBox message={editingMessage} onDone={() => setEditingMessage(null)} onError={setError} />
        </div>
      )}
      <TypingIndicator channelId={channel.id} />
    </div>
  );
}
