import { useEffect, useRef, useState } from "react";
import type { Attachment } from "../generated/Attachment";
import { Pause, Play } from "lucide-react";

/** Плеер голосового сообщения: play/pause, прогресс и длительность. */
export function VoicePlayer({ file }: { file: Attachment }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
    };
    a.addEventListener('ended', onEnd);
    return () => a.removeEventListener('ended', onEnd);
  }, []);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      void a.play();
      setPlaying(true);
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  const fmt = (s: number) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const pct = duration ? (current / duration) * 100 : 0;

  return (
    <div className="mt-1 flex w-72 max-w-full items-center gap-3 rounded-lg border border-nc-line bg-nc-surface p-3">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Пауза' : 'Слушать голосовое сообщение'}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-nc-accent/20 text-nc-accent-text transition-colors duration-150 hover:bg-nc-accent/30"
      >
        {playing ? <Pause size={18} /> : <Play size={18} className="translate-x-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div
          role="slider"
          aria-label="Позиция воспроизведения"
          aria-valuemin={0}
          aria-valuemax={Math.max(1, Math.floor(duration))}
          aria-valuenow={Math.floor(current)}
          tabIndex={0}
          onClick={seek}
          onKeyDown={(e) => {
            const a = audioRef.current;
            if (!a || !duration) return;
            if (e.key === 'ArrowRight') a.currentTime = Math.min(duration, a.currentTime + 5);
            if (e.key === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - 5);
          }}
          className="group relative h-2 cursor-pointer rounded-full bg-nc-elevated"
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-nc-accent"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-xs tabular-nums text-nc-faint">
          <span>{fmt(current)}</span>
          <span>{fmt(duration)}</span>
        </div>
      </div>
      <audio
        ref={audioRef}
        src={file.url}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={(e) => {
          setPlaying(false);
          setCurrent(0);
          e.currentTarget.currentTime = 0;
        }}
      />
    </div>
  );
}
