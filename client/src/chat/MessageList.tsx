import { useSession } from "../session";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Virtuoso } from "react-virtuoso";
import type { Message } from "../generated/Message";
import { activeView, isViewing, loadOlder, markRead } from "../messages";
import { errorMessage } from "../Modal";
import { ArrowUpLeft } from "lucide-react";
import { type ChatTarget } from "../ChatView";
import { MessageItem } from "./MessageItem";
import { ru } from "./Composer";

export function MessageList({
  channel,
  canModerate,
  canPin,
  onRead,
  items,
  hasMore,
  unread,
  onError,
  onReply,
  showUnreadOnly,
  lastReadAt,
}: {
  channel: ChatTarget;
  canModerate: boolean;
  canPin: boolean;
  onRead: () => void;
  items: Message[] | undefined;
  hasMore: boolean;
  unread: number;
  onError: (e: string) => void;
  onReply: (m: Message) => void;
  showUnreadOnly: boolean;
  lastReadAt: number | null;
}) {
  const myName = useSession((s) => s.user?.username);
  const myId = useSession((s) => s.user?.id);
  // Сообщение упоминает меня: @моё_имя, @everyone или @here (свои сообщения не подсвечиваем).
  const mentionsMe = (m: Message) =>
    !!myName &&
    m.authorId !== myId &&
    new RegExp(`(^|\\s)@(${myName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|everyone|here)(?![\\p{L}\\p{N}_])`, 'iu').test(m.content);
  const nearBottom = useRef(true);
  const prev = useRef<{ first?: number; last?: number; height: number }>({ height: 0 });
  const latest = useRef(items);
  latest.current = items;
  const [atBottom, setAtBottom] = useState(true);
  // Фильтруем только непрочитанные, если включён соответствующий режим.
  const visibleItems =
    showUnreadOnly && lastReadAt !== null && items ? items.filter((m) => m.createdAt > lastReadAt) : items;

  // Видно последнее сообщение — канал прочитан.
  const ackIfViewing = () => {
    activeView.atBottom = nearBottom.current;
    const last = latest.current?.at(-1);
    if (last && isViewing(channel.id)) {
      markRead(channel.id, last.id);
      onRead();
    }
  };

  // Сохраняем позицию при подгрузке старых и прилипаем к низу при новых.
  useLayoutEffect(() => {
    // Note: With Virtuoso, scroll position is managed by the library
    // but we still need to track first/last for loadOlder/auto-scroll
    if (!items) return;
    const first = items[0]?.id;
    const last = items.at(-1)?.id;
    const p = prev.current;
    if (p.first !== undefined && first !== p.first && last === p.last) {
      // Skip - we rely on Virtuoso's auto-scroll
    } else if (last !== p.last && (nearBottom.current || p.last === undefined)) {
      nearBottom.current = false;
    }
    prev.current = { first, last, height: 0 };
    ackIfViewing();
  }, [items]);

  // Картинки получают высоту только после загрузки: если были внизу, остаёмся внизу.
  useEffect(() => {
    const onLoad = (e: Event) => {
      if (e.target instanceof HTMLImageElement && nearBottom.current) {
        // Virtuoso auto-scrolls on size changes, so we don't need manual scroll
      }
    };
    // This event listener won't fire in the same way with Virtuoso
    // but we keep it for compatibility
    return;
  }, []);

  useEffect(() => {
    nearBottom.current = true;
    prev.current = { height: 0 };
    activeView.channelId = channel.id;
    activeView.atBottom = true;
    document.addEventListener('visibilitychange', ackIfViewing);
    return () => {
      document.removeEventListener('visibilitychange', ackIfViewing);
      if (activeView.channelId === channel.id) activeView.channelId = undefined;
    };
  }, [channel.id]);

  // Calculate firstUnread index for rendering the "NEW" divider
  const firstUnread =
    unread > 0 && unread < (visibleItems || []).length ? (visibleItems || []).length - unread : -1;

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      role="log"
      aria-label={`Сообщения ${channel.label}`}
      aria-live="polite"
    >
      {visibleItems === undefined && <p className="px-4 text-nc-muted">Загрузка…</p>}
      {showUnreadOnly &&
        lastReadAt !== null &&
        visibleItems &&
        visibleItems.length === 0 &&
        items &&
        items.some((m) => m.createdAt > lastReadAt) === false && (
          <p className="px-4 text-sm text-nc-faint">Нет непрочитанных сообщений после последнего чтения.</p>
        )}
      <Virtuoso
        className="min-h-0 w-full flex-1"
        style={{ height: '100%' }}
        components={{
          // Приветствие — начало истории: прокручивается вместе с сообщениями.
          Header: () =>
            visibleItems && !hasMore ? (
              <div className="px-4 pt-6 pb-4">
                <h3 className="text-2xl font-bold">Добро пожаловать в {channel.label}!</h3>
                <p className="text-nc-muted">
                  {channel.label.startsWith('@') ? 'Это начало вашей переписки.' : 'Это начало канала.'}
                </p>
              </div>
            ) : (
              <div className="h-4" />
            ),
          Footer: () => <div className="h-4" />,
        }}
        data={visibleItems || []}
        itemContent={(index: number, message: Message, context: any) => {
          const arr = visibleItems || [];
          const prevMsg = index > 0 ? arr[index - 1] : null;
          const prevDate = prevMsg ? new Date(prevMsg.createdAt).toDateString() : '';
          const currDate = new Date(message.createdAt).toDateString();
          const dayChanged = currDate !== prevDate;
          // Подряд идущие сообщения одного автора (до 7 минут) показываем без аватара и имени.
          const grouped =
            !!prevMsg &&
            !dayChanged &&
            index !== firstUnread &&
            !prevMsg.systemKind &&
            !message.systemKind &&
            !message.replyTo &&
            prevMsg.authorId === message.authorId &&
            new Date(message.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() < 7 * 60 * 1000;
          return (
            <Fragment key={message.id}>
              {dayChanged && (
                <div className="my-3 flex items-center gap-3 px-4 text-xs font-semibold text-nc-faint">
                  <span className="h-px flex-1 bg-nc-hover" />
                  <time dateTime={new Date(message.createdAt).toISOString()}>
                    {new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' }).format(
                      new Date(message.createdAt),
                    )}
                  </time>
                  <span className="h-px flex-1 bg-nc-hover" />
                </div>
              )}
              {index === firstUnread && (
                <div
                  data-new-divider
                  role="separator"
                  aria-label="Новые сообщения"
                  className="my-2 flex items-center gap-3 px-4 text-xs font-semibold text-red-400"
                >
                  <span className="h-px flex-1 bg-red-500/60" />
                  НОВОЕ
                  <span className="h-px flex-1 bg-red-500/60" />
                </div>
              )}
              <div className={mentionsMe(message) ? 'border-l-2 border-amber-400 bg-amber-400/[.07]' : 'border-l-2 border-transparent'}>
              <MessageItem
                message={message}
                grouped={grouped}
                canModerate={canModerate}
                canPin={canPin}
                onError={onError}
                onReply={onReply}
              />
              </div>
            </Fragment>
          );
        }}
        followOutput={(isAtBottom: boolean) => {
          if (isAtBottom) {
            // Auto-scroll to bottom when new messages arrive and user is at bottom
            nearBottom.current = true;
            return 'auto';
          }
          // Don't auto-scroll if user scrolled up
          return false;
        }}
        atBottomStateChange={(atBottom: boolean) => {
          nearBottom.current = atBottom;
          setAtBottom(atBottom);
          if (atBottom) {
            // User scrolled to bottom - mark as read
            ackIfViewing();
          }
        }}
        endReached={(lastIndex: number) => {
          // Load older messages when reaching the end (top of the list)
          if (hasMore) {
            loadOlder(channel.id).catch((e) => onError(errorMessage(e)));
          }
        }}
        alignToBottom={true}
      />
      {!atBottom && (
        <button
          onClick={() => (nearBottom.current = true)}
          title="К началу"
          aria-label="К началу"
          className="fixed bottom-12 right-6 rounded-full bg-nc-accent-hover/90 px-3 py-2 text-nc-text hover:bg-nc-accent-strong shadow-lg z-50 transition-opacity hover:opacity-100"
        >
          <ArrowUpLeft size={20} />
        </button>
      )}
    </div>
  );
}

export const timeFmt = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
export const dateFmt = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatTime(ms: number) {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString()
    ? `сегодня в ${timeFmt.format(d)}`
    : dateFmt.format(d);
}
