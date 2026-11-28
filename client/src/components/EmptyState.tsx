/** Пустой экран с маскотом Нексиком. */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <NexikMascot />
      <p className="text-lg font-semibold text-nc-text-2">{title}</p>
      {hint && <p className="max-w-sm text-sm text-nc-muted">{hint}</p>}
    </div>
  );
}

/** Простой SVG-маскот: синяя иконка с глазами. */
function NexikMascot() {
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" fill="none" aria-hidden="true" className="mb-2">
      {/* Тело */}
      <ellipse cx="48" cy="54" rx="28" ry="30" fill="url(#nxg)" />
      {/* Уши */}
      <ellipse cx="28" cy="28" rx="10" ry="14" fill="#3b82f6" />
      <ellipse cx="68" cy="28" rx="10" ry="14" fill="#3b82f6" />
      {/* Глаза */}
      <circle cx="38" cy="48" r="5" fill="white" />
      <circle cx="58" cy="48" r="5" fill="white" />
      <circle cx="39" cy="49" r="2.5" fill="#1e293b" />
      <circle cx="59" cy="49" r="2.5" fill="#1e293b" />
      {/* Улыбка */}
      <path d="M40 62 Q48 70 56 62" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" />
      <defs>
        <linearGradient id="nxg" x1="48" y1="24" x2="48" y2="84">
          <stop stopColor="#60a5fa" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
    </svg>
  );
}
