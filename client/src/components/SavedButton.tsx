import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bookmark, X } from 'lucide-react';
import { Modal } from '../Modal';
import { useSaved, toggleSaved, type Saved } from '../saved';
import { jumpToMessage } from '../ChatView';
import { UserAvatar } from './UserAvatar';
import { EmptyState } from './EmptyState';

/** Кнопка в шапке: «Сохранённые сообщения» — личные закладки. */
export function SavedButton() {
  const [open, setOpen] = useState(false);
  const items = useSaved((s) => s.items);
  const navigate = useNavigate();
  const go = (x: Saved) => {
    setOpen(false);
    if (location.pathname !== x.path) navigate(x.path);
    // Ждём, пока канал откроется и сообщение появится в списке.
    setTimeout(() => jumpToMessage(x.id), location.pathname === x.path ? 0 : 800);
  };
  return (
    <>
      <button onClick={() => setOpen(true)} title="Сохранённые сообщения" aria-label="Сохранённые сообщения" className="nc-ib">
        <Bookmark size={16} />
      </button>
      {open && (
        <Modal title="Сохранённые сообщения" onClose={() => setOpen(false)}>
          {items.length === 0 ? (
            <EmptyState
              title="Пока пусто"
              hint="Наведите на сообщение и нажмите «Сохранить» — оно появится здесь."
            />
          ) : (
            <ul className="-mx-2 max-h-[60vh] space-y-1 overflow-y-auto">
              {items.map((x) => (
                <li key={x.id} className="group flex gap-3 rounded-md p-2 transition-colors duration-150 hover:bg-nc-hover">
                  <UserAvatar userId={x.authorId} name={x.author} size={32} />
                  <button type="button" onClick={() => go(x)} className="min-w-0 flex-1 text-left">
                    <span className="block text-sm font-semibold">
                      {x.author}{' '}
                      <span className="text-xs font-normal text-nc-faint">
                        {new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' }).format(x.createdAt)}
                      </span>
                    </span>
                    <span className="line-clamp-3 text-sm break-words whitespace-pre-wrap text-nc-text-2">
                      {x.content || '📎 вложение'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSaved({ id: x.id } as never)}
                    title="Убрать из сохранённых"
                    aria-label="Убрать из сохранённых"
                    className="grid size-7 shrink-0 place-items-center self-start rounded-md text-nc-faint opacity-0 group-hover:opacity-100 hover:bg-nc-active hover:text-nc-text focus-visible:opacity-100"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}
