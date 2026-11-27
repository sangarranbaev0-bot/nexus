import { dmTitle } from "../dms";
import { useVoice } from "../voice";
import { VoiceStage } from "../VoiceView";
import type { DmChannel } from "../generated/DmChannel";

/** Звонок в диалоге: сцена над перепиской, пока в звонке кто-то есть. */
export function DmCall({ dm }: { dm: DmChannel }) {
  const active = useVoice((s) => Object.keys(s.participants[dm.id] ?? {}).length > 0);
  if (!active) return null;
  return <VoiceStage channelId={dm.id} serverId={null} label={dmTitle(dm)} compact />;
}

export const connectionView = {
  connecting: { dot: "bg-amber-500", label: "Подключение…" },
  closed: { dot: "bg-red-500", label: "Нет соединения" },
} as const;

export const ACTIVITY_ICONS: Record<string, string> = {
  playing: "🎮",
  streaming: "🎥",
  listening: "🎧",
  watching: "👁️",
  custom: "",
  competing: "🏆",
};
