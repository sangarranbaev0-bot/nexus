import { useEffect, useRef, useState } from 'react';
import { Check, EyeOff, MoonStar, Power, Circle } from 'lucide-react';
import { api } from '../api';
import { sendWs, useSocket } from '../socket';
import { useSession } from '../session';
import type { User } from '../generated/User';

type StatusChoice = 'online' | 'idle' | 'dnd';

const OPTIONS: { value: StatusChoice; icon: typeof Circle; label: string }[] = [
  { value: 'online', icon: Circle, label: 'В сети' },
  { value: 'idle', icon: MoonStar, label: 'Не активен' },
  { value: 'dnd', icon: EyeOff, label: 'Не беспокоить' },
];

/** Меню статуса: В сети / Не активен / Не беспокоить / Невидимка. */
export function StatusMenu({ onDone }: { onDone?: () => void }) {
  const user = useSession((s) => s.user);
  const dnd = !!user?.dnd;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        onDone?.();
      }
    };
    document.addEventListener('pointerdown', onClick);
    return () => document.removeEventListener('pointerdown', onClick);
  }, [open, onDone]);

  const apply = async (choice: StatusChoice) => {
    setOpen(false);
    onDone?.();
    // Ручной idle / online — через WebSocket (авто-бездействие всё равно отслеживается).
    useSocket.setState({ idle: choice === 'idle' });
    sendWs({ type: 'setIdle', idle: choice === 'idle' });
    const dndNext = choice === 'dnd';
    try {
      const next = await api<User>('/api/me/profile', {
        method: 'PATCH',
        body: {
          dnd: dndNext,
          activityName: null,
          activityType: null,
          notifyMode: null,
        },
      });
      useSession.setState({ user: next });
    } catch {
      /* сеть недоступна — статус не меняем */
    }
  };

  const idle = useSocket((s) => s.idle);
  const current: StatusChoice = dnd ? 'dnd' : idle ? 'idle' : 'online';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Изменить статус"
        aria-label="Изменить статус"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid size-7 place-items-center rounded-md text-nc-faint hover:bg-nc-hover hover:text-nc-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--nc-accent)]"
      >
        <Power size={14} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Статус присутствия"
          className="absolute bottom-full left-0 z-50 mb-1 w-48 overflow-hidden rounded-lg border border-nc-line bg-nc-elevated p-1 shadow-lg"
        >
          {OPTIONS.map(({ value, icon: Icon, label }) => {
            const active = current === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitem"
                aria-checked={active}
                onClick={() => void apply(value)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-nc-hover"
              >
                <Icon size={14} className={active ? 'text-nc-accent' : 'text-nc-faint'} />
                <span className="flex-1 text-left">{label}</span>
                {active && <Check size={14} className="text-nc-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
