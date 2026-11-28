import { create } from 'zustand';
import { useSession } from './session';

/** Звуки интерфейса синтезируются Web Audio — без файлов. Громкость и выключение хранятся в браузере. */
const VOL_KEY = 'nexus-sound-volume';
const MENTION_KEY = 'nexus-sound-mention';
const DM_KEY = 'nexus-sound-dm';

export const useSoundSettings = create<{
  volume: number;
  mentionsOn: boolean;
  dmOn: boolean;
}>(() => ({
  volume: Number(localStorage.getItem(VOL_KEY) ?? '0.5'),
  mentionsOn: localStorage.getItem(MENTION_KEY) !== '0',
  dmOn: localStorage.getItem(DM_KEY) !== '0',
}));

/** Устанавливает громкость. */
export function setSoundVolume(volume: number) {
  localStorage.setItem(VOL_KEY, String(volume));
  useSoundSettings.setState({ volume });
}
/** Переключает звук упоминаний. */
export function setMentionSound(on: boolean) {
  localStorage.setItem(MENTION_KEY, on ? '1' : '0');
  useSoundSettings.setState({ mentionsOn: on });
}
/** Переключает звук личных сообщений. */
export function setDmSound(on: boolean) {
  localStorage.setItem(DM_KEY, on ? '1' : '0');
  useSoundSettings.setState({ dmOn: on });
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
  const { volume, mentionsOn, dmOn } = useSoundSettings.getState();
  if (volume <= 0 || useSession.getState().user?.dnd) return; // «Не беспокоить» — без звуков
  // Индивидуальные переключатели по типу звука.
  if (kind === 'mention' && !mentionsOn) return;
  if (kind === 'message' && !dmOn) return;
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

/** Слой-обёртка, чтобы старые импорты продолжали работать. */
export const useSoundVolume = useSoundSettings;
