import { useEffect, useState } from 'react';

const MEDIA_TYPES = new Set(['playing', 'listening', 'watching', 'streaming', 'competing']);

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export interface StatusTimerProps {
  /** Unix-время в мс, до которого действует статус; `null` — бессрочно. */
  expiresAt: number | null;
  activityType: string;
}

/**
 * Живой таймер статуса. Показывает обратный отсчёт до `expiresAt`;
 * для бессрочной медиа-активности — значок бесконечности, иначе — ничего.
 */
export function StatusTimer({ expiresAt, activityType }: StatusTimerProps) {
  const isMedia = MEDIA_TYPES.has(activityType);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (expiresAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  if (expiresAt === null) {
    return isMedia ? (
      <span className="text-xs text-nc-faint" title="Бессрочно">
        ∞
      </span>
    ) : null;
  }

  const remaining = expiresAt - now;
  if (remaining <= 0) return <span className="text-xs text-nc-faint">истёк</span>;
  return (
    <span className="text-xs tabular-nums text-nc-faint" title="До истечения статуса">
      {formatDuration(remaining)}
    </span>
  );
}
