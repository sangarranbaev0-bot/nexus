import type { MouseEvent as ReactMouseEvent } from "react";
import { NavLink } from "react-router";
import { Mic, Volume2, Star } from "lucide-react";
import { useDms } from "../dms";
import { joinVoice, useVoice } from "../voice";
import { VoiceRoster } from "../VoiceView";
import type { Channel } from "../generated/Channel";
import { formatBadge, useGuilds } from "../guilds";
import { useFavorites } from "../favorites";

export function ChannelRow({
  serverId,
  channel,
  manage,
  onDelete,
  onSettings,
  onContextMenu,
}: {
  serverId: number;
  channel: Channel;
  manage: boolean;
  onDelete: (c: Channel) => void;
  onSettings: (c: Channel) => void;
  onContextMenu?: (e: ReactMouseEvent<HTMLElement>) => void;
}) {
  const isFav = useFavorites((s) => s.ids.includes(channel.id));
  return (
    <div className="group relative hover-lift">
      <NavLink
        to={`/channels/${serverId}/${channel.id}`}
        onContextMenu={onContextMenu}
        onClick={() => {
          if (
            (channel.kind === "voice" || channel.kind === "stage") &&
            useVoice.getState().current?.channelId !== channel.id
          )
            void joinVoice(channel.id, serverId);
        }}
        aria-label={
          channel.unreadCount
            ? `#${channel.name}, непрочитанных: ${formatBadge(channel.unreadCount)}`
            : undefined
        }
        className={({ isActive }) =>
          `flex items-center rounded px-2 py-1.5 pr-12 ${
            isActive
              ? "bg-nc-active text-nc-text"
              : channel.unreadCount > 0
                ? "font-semibold text-nc-text hover:bg-nc-hover"
                : "text-nc-muted hover:bg-nc-hover hover:text-nc-text-2"
          }`
        }
      >
        <span className="mr-1.5 grid w-4 place-items-center text-nc-faint">
          {channel.kind === "stage" ? (
            <Mic size={16} />
          ) : channel.kind === "voice" ? (
            <Volume2 size={16} />
          ) : (
            "#"
          )}
        </span>
        <span className="flex-1 truncate">{channel.name}</span>
        {isFav && (
          <Star size={12} className="ml-1 shrink-0 fill-amber-300 text-amber-300" aria-label="В избранном" />
        )}
        {channel.unreadCount > 0 && (
          <span
            aria-hidden
            className={`ml-1 rounded-full bg-red-500 px-1.5 text-xs font-bold text-white ${manage ? "group-hover:invisible" : ""}`}
          >
            {formatBadge(channel.unreadCount)}
          </span>
        )}
      </NavLink>
      {manage && (
        <>
          <button
            onClick={() => onSettings(channel)}
            title={`Настройки канала ${channel.name}`}
            aria-label={`Настройки канала ${channel.name}`}
            className="absolute top-1/2 right-7 -translate-y-1/2 rounded px-1.5 text-nc-muted hover:text-nc-text md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
          >
            ⚙
          </button>
          <button
            onClick={() => onDelete(channel)}
            title={`Удалить #${channel.name}`}
            aria-label={`Удалить канал ${channel.name}`}
            className="absolute top-1/2 right-1 -translate-y-1/2 rounded px-1.5 text-nc-muted hover:text-red-400 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
          >
            ×
          </button>
        </>
      )}
      {(channel.kind === "voice" || channel.kind === "stage") && <VoiceRoster channelId={channel.id} />}
    </div>
  );
}

/** Подпись текущего звонка для панели: «🔊 голосовой / Сервер» или «@имя». */
export function useVoiceLabel() {
  const current = useVoice((s) => s.current);
  const channels = useGuilds((s) => s.channels);
  const servers = useGuilds((s) => s.servers);
  const dms = useDms((s) => s.dms);
  if (!current) return "";
  if (current.serverId === null)
    return `@${dms?.find((d) => d.id === current.channelId)?.username ?? "звонок"}`;
  const ch = channels[current.serverId]?.find((c) => c.id === current.channelId);
  const sv = servers?.find((x) => x.id === current.serverId);
  return `🔊 ${ch?.name ?? ""} / ${sv?.name ?? ""}`;
}
