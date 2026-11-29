import { create } from 'zustand';

/** Чтение вслух через Web Speech API. Настройки хранятся в браузере. */
const TTS_KEY = 'nexus-tts-enabled';
const TTS_RATE_KEY = 'nexus-tts-rate';
const TTS_VOICE_KEY = 'nexus-tts-voice';

export const useTtsSettings = create<{
  enabled: boolean;
  rate: number;
  voiceName: string | null;
}>(() => ({
  enabled: localStorage.getItem(TTS_KEY) !== '0',
  rate: Number(localStorage.getItem(TTS_RATE_KEY) ?? '1'),
  voiceName: localStorage.getItem(TTS_VOICE_KEY) || null,
}));

export function setTtsEnabled(on: boolean) {
  localStorage.setItem(TTS_KEY, on ? '1' : '0');
  useTtsSettings.setState({ enabled: on });
}

export function setTtsRate(rate: number) {
  localStorage.setItem(TTS_RATE_KEY, String(rate));
  useTtsSettings.setState({ rate });
}

export function setTtsVoice(name: string | null) {
  localStorage.setItem(TTS_VOICE_KEY, name ?? '');
  useTtsSettings.setState({ voiceName: name });
}

/** Голоса, доступные в системе (загружаются асинхронно). */
export function ttsVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeaking(): boolean {
  return ttsSupported() && window.speechSynthesis.speaking;
}

/** Прекращает текущее чтение. */
export function stopAloud() {
  if (!ttsSupported()) return;
  window.speechSynthesis.cancel();
}

/** Снимает markdown-маркировку и лишние символы для читаемого текста. */
function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ') // блоки кода
    .replace(/`([^`]*)`/g, '$1') // инлайн-код
    .replace(/^#{1,6}\s+/gm, '') // заголовки
    .replace(/\|\|/g, '') // спойлер
    .replace(/[*_~]+/g, '') // жирный/курсив/подчёрк/зачёрк
    .replace(/<t:[^>]*>/g, ' ') // таймстампы
    .replace(/:[a-z0-9_]{2,32}:/g, ' ') // свои эмодзи
    .replace(/https?:\/\/\S+/g, ' ') // ссылки
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '') // эмодзи
    .replace(/\s+/g, ' ')
    .trim();
}

/** Читает текст вслух (если включено). */
export function readAloud(text: string) {
  if (!ttsSupported() || !useTtsSettings.getState().enabled) return;
  const clean = cleanForSpeech(text);
  if (!clean) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  const { rate, voiceName } = useTtsSettings.getState();
  u.rate = rate;
  u.lang = 'ru-RU';
  if (voiceName) {
    const v = ttsVoices().find((v) => v.name === voiceName);
    if (v) u.voice = v;
  }
  window.speechSynthesis.speak(u);
}
