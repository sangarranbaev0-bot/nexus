import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Нативный <dialog>: фокус-ловушка, Esc и затемнение фона из коробки. */
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className={`nc-modal m-auto rounded-xl border border-nc-line bg-nc-surface p-0 text-nc-text shadow-[0_24px_64px_rgba(0,0,0,.55)] backdrop:bg-black/70 ${
        wide ? 'w-[min(72rem,calc(100vw-2rem))]' : 'w-[min(28rem,calc(100vw-2rem))]'
      }`}
    >
      <div className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="modal-title" className="text-xl font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Закрыть"
            title="Закрыть (Esc)"
            className="-mt-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-md text-nc-muted transition-colors duration-150 hover:bg-nc-hover hover:text-nc-text"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Ошибка API для показа пользователю. */
export function errorMessage(err: unknown, fallback = 'Что-то пошло не так') {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const inputClass =
  'w-full rounded-md border border-nc-line bg-nc-base px-3 py-2 outline-none transition-shadow duration-150 placeholder:text-nc-faint focus:border-nc-accent focus:ring-2 focus:ring-nc-accent/40';
export const primaryButton =
  'rounded-md bg-nc-accent-strong px-4 py-2 font-semibold text-white transition-colors duration-150 hover:bg-nc-accent-hover disabled:opacity-60';
export const ghostButton =
  'rounded-md px-4 py-2 text-nc-text-2 transition-colors duration-150 hover:bg-nc-hover hover:text-nc-text';
