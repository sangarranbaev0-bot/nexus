import { useEffect, useState } from "react";
import { errorMessage } from "../Modal";
import { loadEmbed } from "../guilds";

export function EmbedBlock({ messageId }: { messageId: number }) {
  const [embed, setEmbed] = useState<{
    url: string;
    title: string | null;
    description: string | null;
    imageUrl: string | null;
    siteName: string | null;
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    loadEmbed(messageId)
      .then((data) => {
        setEmbed(data ?? null);
      })
      .catch((e) => setErr(errorMessage(e)));
  }, [messageId]);
  if (err) return null;
  if (!embed) return <div className="mt-1 text-xs text-nc-faint italic">Загрузка превью...</div>;
  return (
    <a
      href={embed.url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 flex max-w-md gap-3 rounded border border-nc-line-strong bg-nc-elevated/60 p-3 hover:border-nc-accent/50 hover:bg-nc-elevated"
    >
      {embed.imageUrl && (
        <img src={embed.imageUrl} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded object-cover" />
      )}
      <div className="min-w-0">
        {embed.siteName && (
          <div className="text-[10px] uppercase tracking-wide text-nc-faint">{embed.siteName}</div>
        )}
        {embed.title && (
          <div className="truncate text-sm font-semibold text-nc-accent-text">{embed.title}</div>
        )}
        {embed.description && <div className="line-clamp-2 text-xs text-nc-muted">{embed.description}</div>}
        <div className="mt-1 truncate text-[10px] text-nc-faint">{embed.url}</div>
      </div>
    </a>
  );
}
