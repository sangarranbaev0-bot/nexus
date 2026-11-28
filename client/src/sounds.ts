import { create } from 'zustand';
import { useSession } from './session';

/** Звуки интерфейса синтезируются Web Audio — без файлов. Громкость и выключение хранятся в браузере. */
const KEY = 'nexus-sound-volume';
export const useSoundVolume = create<{ volume: number }>(() => ({
  volume: Number(localStorage.getItem(KEY) ?? '0.5'),
}));
export function setSoundVolume(volume: number) {
  localStorage.setItem(KEY, String(volume));
  useSoundVolume.setState({ volume });
}

type Kind = 'message' | 'mention' | 'join' | 'leave' | 'self-join' | 'self-leave';
// Ноты (Гц) и длительность каждой, сек.
const TUNES: Record<Kind, [number, number][]> = {
  message: [[880, 0.08], [1175, 0.12]],
  mention: [[988, 0.08], [1319, 0.08], [1568, 0.14]],
  join: [[659, 0.09], [988, 0.14]],
  leave: [[988, 0.09], [659, 0.14]],
  'self-join': [[523, 0.08], [784, 0.08], [1047, 0.16]],
  'self-leave': [[1047, 0.08], [784, 0.08], [523, 0.16]],
};

let ctx: AudioContext | undefined;
let lastAt = 0;

export function playSound(kind: Kind) {
  const { volume } = useSoundVolume.getState();
  if (volume <= 0 || useSession.getState().user?.dnd) return; // «Не беспокоить» — без звуков
  const now = performance.now();
  if (now - lastAt < 150) return; // пачка событий — один звук
  lastAt = now;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur] of TUNES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18 * volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      t += dur * 0.85;
    }
  } catch {
    /* звук недоступен — не страшно */
  }
}
