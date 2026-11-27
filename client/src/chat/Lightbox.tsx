import { useEffect, useRef } from 'react';
import { Download, ExternalLink, X } from 'lucide-react';
import type { Attachment } from '../generated/Attachment';
import { formatSize } from './Composer';

/** Просмотр картинки на весь экран: Esc или клик по фону закрывает. */
export function Lightbox({ file, onClose }: { file: Attachment; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const btn =
    'grid size-9 place-items-center rounded-md text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white';
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      aria-label={file.filename}
      className="nc-modal m-0 h-dvh max-h-none w-dvw max-w-none bg-black/90 p-0 backdrop:bg-black/80"
    >
      <div className="pointer-events-none flex h-full flex-col">
        <header className="pointer-events-auto flex items-center gap-2 px-4 py-3 text-sm text-white/80">
          <span className="min-w-0 flex-1 truncate">
            {file.filename} <span className="text-white/50">· {formatSize(file.sizeBytes)}</span>
          </span>
          <a href={file.url} target="_blank" rel="noreferrer" className={btn} title="Открыть оригинал" aria-label="Открыть оригинал">
            <ExternalLink size={18} />
          </a>
          <a href={file.url} download={file.filename} className={btn} title="Скачать" aria-label="Скачать">
            <Download size={18} />
          </a>
          <button type="button" onClick={() => ref.current?.close()} className={btn} title="Закрыть (Esc)" aria-label="Закрыть">
            <X size={20} />
          </button>
        </header>
        <div className="grid min-h-0 flex-1 place-items-center p-4 pt-0">
          <img
            src={file.url}
            alt={file.filename}
            className="pointer-events-auto max-h-full max-w-full rounded-md object-contain shadow-2xl"
          />
        </div>
      </div>
    </dialog>
  );
}
