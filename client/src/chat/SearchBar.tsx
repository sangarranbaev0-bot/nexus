import { Markdown } from "../Markdown";
import { ru } from "./Composer";
import { type SearchBarProps } from "./TypingIndicator";

export function SearchBar({
  visible,
  query,
  onToggle,
  onQueryChange,
  loading,
  error,
  results,
  hasMore,
  onJump,
}: SearchBarProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 z-5 flex flex-col bg-nc-surface/95 backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-2">
        <input
          autoFocus
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onToggle();
            if (e.key === 'Enter' && results[0]) onJump(results[0].message.id);
          }}
          placeholder="Поиск: from:user has:link ключевое слово"
          className="w-full rounded bg-nc-elevated px-3 py-2 text-sm text-nc-text outline-none placeholder:text-nc-faint"
        />
        <button
          type="button"
          onClick={onToggle}
          className="rounded px-3 py-2 text-sm text-nc-muted hover:bg-nc-hover"
          aria-label="Закрыть поиск"
        >
          Закрыть
        </button>
      </div>
      {error && (
        <p role="alert" className="px-4 py-2 text-sm text-red-400">
          {error}
        </p>
      )}
      {loading && <p className="px-4 py-2 text-sm text-nc-muted">Поиск…</p>}
      {!loading && !error && results.length === 0 && query && (
        <p className="px-4 py-2 text-sm text-nc-muted">Нет сообщений по запросу.</p>
      )}
      {results.length > 0 && (
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          <ul className="space-y-1">
            {results.map((r) => (
              <li key={r.message.id}>
                <button
                  type="button"
                  onClick={() => onJump(r.message.id)}
                  className="w-full rounded px-3 py-2 text-left hover:bg-nc-elevated"
                >
                  <div className="flex items-center gap-2 text-xs text-nc-faint">
                    <span className="font-medium text-nc-text-2">{r.message.authorUsername}</span>
                    <span>#{r.channelLabel}</span>
                    <span>{new Date(r.message.createdAt).toLocaleString('ru-RU')}</span>
                  </div>
                  <div className="mt-0.5 truncate text-sm text-nc-text-2">
                    <Markdown text={r.message.content} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
