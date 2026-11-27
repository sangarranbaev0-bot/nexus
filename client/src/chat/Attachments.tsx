import { useState } from "react";
import type { Attachment } from "../generated/Attachment";
import { Modal } from "../Modal";
import { fileIcon, formatSize } from "./Composer";

export function Attachments({ files }: { files: Attachment[] }) {
  const [open, setOpen] = useState<Attachment | null>(null);
  if (files.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-start gap-2">
      {files.map((f) =>
        f.contentType.startsWith('image/') ? (
          <button
            key={f.id}
            type="button"
            onClick={() => setOpen(f)}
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
            className="flex w-72 max-w-full items-center gap-3 rounded border border-nc-line-strong bg-nc-surface p-3 hover:border-nc-line-max"
          >
            <span className="text-3xl" aria-hidden>
              {fileIcon(f.filename)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-nc-accent-text">{f.filename}</span>
              <span className="text-xs text-nc-muted">{formatSize(f.sizeBytes)}</span>
            </span>
          </a>
        ),
      )}
      {open && (
        <Modal title={open.filename} onClose={() => setOpen(null)} wide>
          <img
            src={open.url}
            alt={open.filename}
            className="mx-auto max-h-[70vh] max-w-full rounded object-contain"
          />
          <div className="flex items-center justify-between gap-4 text-sm text-nc-muted">
            <span>{formatSize(open.sizeBytes)}</span>
            <a href={open.url} download={open.filename} className="text-nc-accent-text hover:underline">
              Скачать
            </a>
          </div>
        </Modal>
      )}
    </div>
  );
}
