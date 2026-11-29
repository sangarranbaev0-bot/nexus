import { useState } from "react";
import type { Attachment } from "../generated/Attachment";
import { FileArchive, FileText, FileImage } from "lucide-react";
import { Lightbox } from "./Lightbox";
import { VoicePlayer } from "./VoicePlayer";
import { formatSize } from "./Composer";

export function Attachments({ files }: { files: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const images = files.filter((f) => f.contentType.startsWith('image/'));
  if (files.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-start gap-2">
      {files.map((f) =>
        f.contentType.startsWith('audio/') ? (
          <VoicePlayer key={f.id} file={f} />
        ) : f.contentType.startsWith('image/') ? (
          <button
            key={f.id}
            type="button"
            onClick={() => setOpen(images.findIndex((x) => x.id === f.id))}
            title={f.filename}
            className="cursor-zoom-in rounded focus:outline-none focus:ring-2 focus:ring-nc-accent"
          >
            <img
              src={f.url}
              alt={f.filename}
              loading="lazy"
              className="max-h-80 max-w-full rounded sm:max-w-sm"
            />
          </button>
        ) : (
          <a
            key={f.id}
            href={f.url}
            download={f.filename}
            className="flex w-72 max-w-full items-center gap-3 rounded-lg border border-nc-line bg-nc-surface p-3 transition-colors duration-150 hover:border-nc-line-max"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-nc-elevated text-nc-accent-text" aria-hidden>
              {/\.pdf$|\.txt$|\.docx?$/i.test(f.filename) ? <FileText size={22} /> : /\.(zip|rar|7z)$/i.test(f.filename) ? <FileArchive size={22} /> : <FileImage size={22} />}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-nc-accent-text">{f.filename}</span>
              <span className="text-xs text-nc-muted">{formatSize(f.sizeBytes)}</span>
            </span>
          </a>
        ),
      )}
      {open !== null && images.length > 0 && <Lightbox files={images} startIndex={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
