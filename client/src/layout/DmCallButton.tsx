import { dmTitle } from "../dms";
import { joinVoice, useVoice } from "../voice";
import type { DmChannel } from "../generated/DmChannel";

export function DmCallButton({ dm }: { dm: DmChannel }) {
  const inThisCall = useVoice((s) => s.current?.channelId === dm.id);
  if (inThisCall) return null;
  return (
    <button
      onClick={() => void joinVoice(dm.id, null)}
      title="Позвонить"
      aria-label={`Позвонить ${dmTitle(dm)}`}
      className="ml-auto rounded px-2 py-1 text-lg hover:bg-nc-hover"
    >
      📞
    </button>
  );
}
