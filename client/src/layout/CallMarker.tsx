import { PhoneCall } from "lucide-react";
import { useVoice } from "../voice";

/** 📞 у диалога, где идёт звонок без меня. */
export function CallMarker({ channelId }: { channelId: number }) {
  const ringing = useVoice(
    (s) => Object.keys(s.participants[channelId] ?? {}).length > 0 && s.current?.channelId !== channelId,
  );
  return ringing ? (
    <span title="Идёт звонок" aria-label="идёт звонок" className="animate-pulse text-emerald-400">
      <PhoneCall size={14} />
    </span>
  ) : null;
}
