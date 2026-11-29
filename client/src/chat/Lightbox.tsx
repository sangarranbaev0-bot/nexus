import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from 'lucide-react';
import type { Attachment } from '../generated/Attachment';
import { formatSize } from './Composer';

/** Просмотр картинки на весь экран: Esc, ←/→ или клик по фону закрывает/листает. */
export function Lightbox({
  files,
  startIndex = 0,
  onClose,
}: {
  files: Attachment[];
  startIndex?: number;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(startIndex);
  const file = files[index];
  const count = files.length;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);

  useEffect(() => {
    if (count <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, prev, next]);

  const btn =
    'grid size-9 place-items-center rounded-md text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white';

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      aria-label={file?.filename}
      className="nc-modal m-0 h-dvh max-h-none w-dvw max-w-none bg-black/90 p-0 backdrop:bg-black/80"
    >
      <div className="pointer-events-none flex h-full flex-col">
        <header className="pointer-events-auto flex items-center gap-2 px-4 py-3 text-sm text-white/80">
          <span className="min-w-0 flex-1 truncate">
            {file?.filename} <span className="text-white/50">· {formatSize(file?.sizeBytes ?? 0)}</span>
            {count > 1 && <span className="ml-2 text-white/40">{index + 1} / {count}</span>}
          </span>
          <a href={file?.url} target="_blank" rel="noreferrer" className={btn} title="Открыть оригинал" aria-label="Открыть оригинал">
            <ExternalLink size={18} />
          </a>
          <a href={file?.url} download={file?.filename} className={btn} title="Скачать" aria-label="Скачать">
            <Download size={18} />
          </a>
          <button type="button" onClick={() => ref.current?.close()} className={btn} title="Закрыть (Esc)" aria-label="Закрыть">
            <X size={20} />
          </button>
        </header>
        <div className="relative grid min-h-0 flex-1 place-items-center p-4 pt-0">
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className={`${btn} absolute left-4 top-1/2 z-10 -translate-y-1/2`}
                title="Предыдущее (←)"
                aria-label="Предыдущее изображение"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); next(); }}
                className={`${btn} absolute right-4 top-1/2 z-10 -translate-y-1/2`}
                title="Следующее (→)"
                aria-label="Следующее изображение"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}
          <img
            src={file?.url}
            alt={file?.filename}
            className="pointer-events-auto max-h-full max-w-full rounded-md object-contain shadow-2xl"
          />
        </div>
      </div>
    </dialog>
  );
}
