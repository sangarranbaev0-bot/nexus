import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ChannelSettingsDialog } from "../ChannelSettings";
import { Settings, Users, ClipboardList, CalendarDays, Mail, ChevronRight, ChevronDown, Star } from "lucide-react";
import type { Channel } from "../generated/Channel";
import type { Server } from "../generated/Server";
import { can, deleteChannel, useGuilds } from "../guilds";
import { useFavorites } from "../favorites";
import { ContextMenu } from "../ContextMenu";
import { P } from "../permissions";
import { errorMessage } from "../Modal";
import { type Dialog } from "../AppLayout";
import { ChannelRow } from "./ChannelRow";

export function ChannelList({
  server,
  channels,
  onDialog,
}: {
  server: Server;
  channels: Channel[];
  onDialog: (d: Dialog) => void;
}) {
  const navigate = useNavigate();
  const manage = can(server, P.MANAGE_CHANNELS);
  const canSettings = can(server, P.MANAGE_ROLES) || can(server, P.VIEW_AUDIT_LOG) || manage;
  const categories = useGuilds((s) => s.categories[server.id]) ?? [];
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [search, setSearch] = useState("");
  const [ctx, setCtx] = useState<{ x: number; y: number; channel: Channel } | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  // Persisted collapsed category state keyed by `${serverId}-${categoryId}`
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("nexus-collapsed-categories") ?? "{}");
    } catch {
      return {};
    }
  });
  const toggleCategory = (catId: number) => {
    const key = `${server.id}-${catId}`;
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem("nexus-collapsed-categories", JSON.stringify(next));
      return next;
    });
  };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const iconButton = "nc-ib";

  const remove = async (c: Channel) => {
    if (!confirm(`Удалить канал #${c.name}? Это необратимо.`)) return;
    try {
      await deleteChannel(c);
      navigate(`/channels/${server.id}`);
    } catch (e) {
      alert(errorMessage(e));
    }
  };

  const sortedCategories = [...categories].sort((a, b) => a.position - b.position || a.id - b.id);
  const q = search.trim().toLowerCase();
  const visibleChannels = channels.filter((c) => !q || c.name.toLowerCase().includes(q));
  const byCategory = new Map<number | null, Channel[]>();
  byCategory.set(null, []);
  for (const category of sortedCategories) byCategory.set(category.id, []);
  for (const channel of [...visibleChannels].sort((a, b) => a.position - b.position || a.id - b.id)) {
    const key = channel.categoryId !== null && byCategory.has(channel.categoryId) ? channel.categoryId : null;
    byCategory.get(key)!.push(channel);
  }

  const favoriteIds = useFavorites((s) => s.ids);
  const toggleFavorite = useFavorites((s) => s.toggle);
  const favSet = new Set(favoriteIds);
  const favoriteChannels = visibleChannels.filter((c) => favSet.has(c.id));

  return (
    <>
      <header className="nc-header">
        <h2 className="min-w-[4.5rem] flex-1 truncate font-semibold">{server.name}</h2>
        {canSettings && (
          <button
            className="nc-ib"
            title="Настройки сервера"
            aria-label="Настройки сервера"
            onClick={() => onDialog("settings")}
          >
            <Settings size={16} />
          </button>
        )}
        <button
          className="nc-ib"
          title="Участники"
          aria-label="Участники"
          onClick={() => onDialog("members")}
        >
          <Users size={16} />
        </button>
        <button
          className="nc-ib"
          title="Онбординг"
          aria-label="Онбординг"
          onClick={() => onDialog("onboarding")}
        >
          <ClipboardList size={16} />
        </button>
        <button className="nc-ib" title="События" aria-label="События" onClick={() => onDialog("events")}>
          <CalendarDays size={16} />
        </button>
        <button
          className="nc-ib"
          title="Пригласить"
          aria-label="Пригласить"
          onClick={() => onDialog("invite")}
        >
          <Mail size={16} />
        </button>
      </header>
      {channels.length > 0 && (
        <input
          ref={searchRef}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск каналов"
          aria-label="Поиск каналов"
          className="mb-1 w-full rounded bg-[var(--nc-bg-tertiary)] px-2 py-1.5 text-sm outline-none placeholder:text-[var(--nc-text-muted)]"
        />
      )}
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {channels.length === 0 && (
          <p className="px-2 py-3 text-sm text-[var(--nc-text-muted)]">Каналов пока нет.</p>
        )}
        {favoriteChannels.length > 0 && (
          <section className="mt-1">
            <div className="nc-section-label flex w-full items-center gap-1 px-0 text-left">
              <Star size={12} className="fill-amber-300 text-amber-300" />
              <span className="flex-1">Избранное</span>
            </div>
            <div className="space-y-0.5">
              {favoriteChannels.map((channel) => (
                <ChannelRow
                  key={`fav-${channel.id}`}
                  serverId={server.id}
                  channel={channel}
                  manage={manage}
                  onDelete={remove}
                  onSettings={setEditingChannel}
                  onContextMenu={(e) => setCtx({ x: e.clientX, y: e.clientY, channel })}
                />
              ))}
            </div>
          </section>
        )}
        <div className="space-y-0.5">
          {(byCategory.get(null) ?? []).map((channel) => (
            <ChannelRow
              key={channel.id}
              serverId={server.id}
              channel={channel}
              manage={manage}
              onDelete={remove}
              onSettings={setEditingChannel}
              onContextMenu={(e) => setCtx({ x: e.clientX, y: e.clientY, channel })}
            />
          ))}
        </div>
        {sortedCategories.map((category) => {
          const catKey = `${server.id}-${category.id}`;
          const isCollapsed = collapsed[catKey] && !q;
          return (
            <section key={category.id} className="mt-3">
              <button
                type="button"
                onClick={() => toggleCategory(category.id)}
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? `Развернуть категорию ${category.name}` : `Свернуть категорию ${category.name}`}
                className="nc-section-label flex w-full cursor-pointer items-center gap-1 rounded px-0 text-left hover:bg-nc-hover/50"
              >
                {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                <span className="flex-1">{category.name}</span>
              </button>
              {!isCollapsed && (
                <div className="space-y-0.5">
                  {(byCategory.get(category.id) ?? []).map((channel) => (
                    <ChannelRow
                      key={channel.id}
                      serverId={server.id}
                      channel={channel}
                      manage={manage}
                      onDelete={remove}
                      onSettings={setEditingChannel}
                      onContextMenu={(e) => setCtx({ x: e.clientX, y: e.clientY, channel })}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {manage && (
          <button
            onClick={() => onDialog("createChannel")}
            className="mt-3 w-full rounded px-2 py-1.5 text-left text-sm text-[var(--nc-text-muted)] hover:bg-[var(--nc-bg-hover)] hover:text-[var(--nc-text-primary)]"
          >
            + Создать канал
          </button>
        )}
      </div>
      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: favSet.has(ctx.channel.id) ? "Убрать из избранного" : "В избранное",
              onClick: () => {
                toggleFavorite(ctx.channel.id);
                setCtx(null);
              },
            },
            {
              label: "Копировать ссылку",
              onClick: () => {
                void navigator.clipboard?.writeText(window.location.origin + `/channels/${server.id}/${ctx.channel.id}`);
                setCtx(null);
              },
            },
            {
              label: "Переименовать",
              onClick: () => {
                setEditingChannel(ctx.channel);
                setCtx(null);
              },
            },
            {
              label: "Удалить",
              danger: true,
              onClick: () => {
                remove(ctx.channel);
                setCtx(null);
              },
            },
          ]}
        />
      )}
      {editingChannel && (
        <ChannelSettingsDialog
          server={server}
          channel={editingChannel}
          onClose={() => setEditingChannel(null)}
        />
      )}
    </>
  );
}
