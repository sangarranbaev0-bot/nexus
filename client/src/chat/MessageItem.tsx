import { useState, type MouseEvent as ReactMouseEvent } from "react";
import { openProfile } from "../components/ProfileCard";
import { UserAvatar } from "../components/UserAvatar";
import { toggleSaved, useSaved } from "../saved";
import { useRoleColor } from "../roleColor";
import type { Message } from "../generated/Message";
import type { MessageEdit } from "../generated/MessageEdit";
import { ContextMenu } from "../ContextMenu";
import { deleteMessage, loadEdits, setPinned } from "../messages";
import { Modal, errorMessage } from "../Modal";
import { Markdown } from "../Markdown";
import { Pin } from "lucide-react";
import { useSession } from "../session";
import { formatTime } from "./MessageList";
import { SystemMessage } from "./SystemMessage";
import { ReplyQuote } from "./ReplyQuote";
import { ForwardQuote } from "./ForwardQuote";
import { EmbedBlock } from "./EmbedBlock";
import { ForwardDialog } from "./ForwardDialog";
import { ReactionBar } from "./ReactionBar";
import { EditBox } from "./EditBox";
import { ru } from "./Composer";
import { Attachments } from "./Attachments";
import { PollBlock } from "./PollBlock";
import { PollCreateDialog } from "./PollCreateDialog";
import { readAloud, stopAloud, isSpeaking } from "../tts";

export function MessageItem({
  message: m,
  grouped = false,
  canModerate,
  canPin,
  onError,
  onReply,
}: {
  message: Message;
  grouped?: boolean;
  canModerate: boolean;
  canPin: boolean;
  onError: (e: string) => void;
  onReply: (m: Message) => void;
}) {
  const me = useSession((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState<MessageEdit[] | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [showPollDialog, setShowPollDialog] = useState(false);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const mine = m.authorId === me?.id;
  const roleColor = useRoleColor(m.authorId);
  const saved = useSaved((s) => s.items.some((x) => x.id === m.id));

  const remove = async (skipConfirm = false) => {
    if (!skipConfirm && !confirm('Удалить сообщение?')) return;
    try {
      await deleteMessage(m);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const togglePin = async () => {
    try {
      await setPinned(m.id, !m.pinned);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  return (
    <article
      id={`msg-${m.id}`}
      tabIndex={0}
      onContextMenu={(e) => {
        e.preventDefault();
        setCtx({ x: e.clientX, y: e.clientY });
      }}
      className={`group relative px-4 transition-colors duration-150 hover:bg-nc-hover/40 focus:bg-nc-hover/40 ${grouped ? 'py-0.5' : 'mt-3 py-0.5'}`}
    >
      {m.systemKind && <SystemMessage message={m} />}
      {!m.systemKind && (
        <div className="flex gap-4">
          {grouped ? (
            <time
              className="w-10 shrink-0 pt-1 text-right text-[11px] text-nc-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100"
              dateTime={new Date(m.createdAt).toISOString()}
            >
              {new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' }).format(
                new Date(m.createdAt),
              )}
            </time>
          ) : (
            <button
              type="button"
              onClick={(e) => openProfile(e, m.authorId, m.authorUsername)}
              aria-label={`Профиль ${m.authorUsername}`}
              className="mt-0.5 h-10 shrink-0 rounded-full transition-opacity duration-150 hover:opacity-85"
            >
              <UserAvatar userId={m.authorId} name={m.authorUsername} size={40} />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <header className={grouped ? 'sr-only' : 'flex items-baseline gap-2'}>
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => openProfile(e, m.authorId, m.authorUsername)}
                onKeyDown={(e) => e.key === 'Enter' && openProfile(e, m.authorId, m.authorUsername)}
                className="cursor-pointer text-[15px] font-semibold text-nc-text hover:underline"
                style={roleColor ? { color: roleColor } : undefined}
              >
                {m.authorUsername}
                {m.authorBadge ? ` · ${m.authorBadge}` : ''}
              </span>
              <time className="text-xs text-nc-faint" dateTime={new Date(m.createdAt).toISOString()}>
                {formatTime(m.createdAt)}
              </time>
              {m.pinned && (
                <span title="Закреплено">
                  <Pin size={12} className="text-amber-300" />
                </span>
              )}
              {m.editedAt !== null && (
                <span className="text-xs text-nc-faint" title={formatTime(m.editedAt)}>
                  (изменено)
                </span>
              )}
            </header>
            {m.replyTo && <ReplyQuote reply={m.replyTo} />}
            {m.forwardedFrom && <ForwardQuote from={m.forwardedFrom} />}
            {editing ? (
              <EditBox message={m} onDone={() => setEditing(false)} onError={onError} />
            ) : (
              (m.content || m.editedAt !== null) && (
                <div className="break-words whitespace-pre-wrap text-[15px] leading-[1.375] text-nc-text-2">
                  <Markdown text={m.content} messageId={m.id} />
                </div>
              )
            )}
            <Attachments files={m.attachments} />
            {m.hasEmbed && <EmbedBlock messageId={m.id} />}
            {m.poll && <PollBlock poll={m.poll} messageId={m.id} onError={onError} />}
            {ctx && (
              <ContextMenu
                x={ctx.x}
                y={ctx.y}
                onClose={() => setCtx(null)}
                 items={[
                   {
                     label: 'Ответить',
                     onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                       onReply(m);
                       setCtx(null);
                     },
                   },
                    {
                      label: 'Переслать',
                      onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                        setForwarding(true);
                        setCtx(null);
                      },
                    },
                    {
                      label: 'Создать голосование',
                      onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                        setShowPollDialog(true);
                        setCtx(null);
                      },
                    },
                   {
                     label: 'ID',
                     onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                       void navigator.clipboard?.writeText(String(m.id));
                       setCtx(null);
                     },
                   },
                   {
                     label: 'Ссылка',
                     onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                       void navigator.clipboard?.writeText(window.location.origin + '/nexus/channels#' + m.id);
                       setCtx(null);
                     },
                   },
                    {
                      label: 'Копировать текст',
                      onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                        void navigator.clipboard?.writeText(m.content ?? '');
                        setCtx(null);
                      },
                    },
                    ...(isSpeaking()
                      ? [
                          {
                            label: 'Прервать чтение',
                            onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                              stopAloud();
                              setCtx(null);
                            },
                          },
                        ]
                      : [
                          {
                            label: 'Озвучить',
                            onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                              readAloud(m.content ?? '');
                              setCtx(null);
                            },
                          },
                        ]),
                   ...(canPin
                     ? [
                         {
                           label: m.pinned ? 'Открепить' : 'Закрепить',
                           onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                             void togglePin();
                             setCtx(null);
                           },
                         },
                       ]
                     : []),
                   ...(mine
                     ? [
                         {
                           label: 'Изменить',
                           onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                             setEditing(true);
                             setCtx(null);
                           },
                         },
                       ]
                     : []),
                   ...(m.editedAt !== null
                     ? [
                         {
                           label: 'История',
                           onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                             void loadEdits(m.id).then(setHistory, (e) => onError(errorMessage(e)));
                             setCtx(null);
                           },
                         },
                       ]
                     : []),
                   ...(mine || canModerate
                     ? [
                         {
                           label: 'Удалить',
                           danger: true,
                           onClick: (e: ReactMouseEvent<HTMLButtonElement, MouseEvent>) => {
                             void remove(e.shiftKey);
                             setCtx(null);
                           },
                         },
                       ]
                     : []),
                ]}
              />
            )}
            <ReactionBar message={m} me={me?.id} onError={onError} />
            {!editing && (
              <div className="absolute -top-5 right-4 z-20 hidden gap-0.5 rounded-md border border-nc-line bg-nc-surface p-0.5 text-sm shadow-lg group-focus-within:flex group-hover:flex">
                <button
                  onClick={() => onReply(m)}
                  className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                >
                  Ответить
                </button>
                <button
                  onClick={() => setForwarding(true)}
                  className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                >
                  Переслать
                </button>
                <button
                  onClick={() => toggleSaved(m)}
                  className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                >
                  {saved ? 'Убрать из сохранённых' : 'Сохранить'}
                </button>
                <button
                  onClick={() => void navigator.clipboard?.writeText(String(m.id))}
                  className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                  title="Копировать ID сообщения"
                >
                  ID
                </button>
                {canPin && (
                  <button
                    onClick={togglePin}
                    className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                  >
                    {m.pinned ? 'Открепить' : 'Закрепить'}
                  </button>
                )}
                {mine && (
                  <button
                    onClick={(e) => remove(e.shiftKey)}
                    className="rounded px-2 py-0.5 text-sm text-red-400 hover:bg-nc-hover"
                  >
                    Удалить
                  </button>
                )}
                {m.editedAt !== null && (
                  <button
                    onClick={() => void loadEdits(m.id).then(setHistory, (e) => onError(errorMessage(e)))}
                    className="rounded px-2 py-0.5 text-sm text-nc-text-2 hover:bg-nc-hover"
                  >
                    История
                  </button>
                )}
                {(mine || canModerate) && (
                  <button
                    onClick={(e) => remove(e.shiftKey)}
                    className="rounded px-2 py-0.5 text-sm text-red-400 hover:bg-nc-hover"
                  >
                    Удалить
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {history && (
        <Modal title="История правок" onClose={() => setHistory(null)}>
          {history.length === 0 ? (
            <p className="text-nc-muted">Предыдущих версий нет.</p>
          ) : (
            <ol className="max-h-[60vh] space-y-2 overflow-y-auto">
              {history.map((e) => (
                <li key={e.id} className="rounded bg-nc-surface p-2 text-sm">
                  <time
                    className="mb-1 block text-xs text-nc-faint"
                    dateTime={new Date(e.editedAt).toISOString()}
                  >
                    {formatTime(e.editedAt)}
                  </time>
                  <div className="whitespace-pre-wrap break-words">
                    <Markdown text={e.content} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Modal>
      )}
      {forwarding && <ForwardDialog message={m} onClose={() => setForwarding(false)} onError={onError} />}
      {showPollDialog && <PollCreateDialog channelId={m.channelId} onClose={() => setShowPollDialog(false)} onError={onError} />}
    </article>
  );
}

export const SYSTEM_TEXT: Record<string, string> = {
  welcome: 'приветствует всех на сервере',
  memberJoin: 'присоединился к серверу',
  channelCreate: 'создал канал',
  roleUpdate: 'изменил роль участника',
  wave: 'машет всем 👋',
};
