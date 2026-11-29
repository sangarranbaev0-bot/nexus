import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { ChatView } from "./ChatView";
import { AddServerDialog, CreateChannelDialog, InviteDialog, InviteListDialog, MembersDialog, NewDmDialog, OnboardingDialog, EventsDialog, StatusDot } from "./Dialogs";
import { Menu, BellOff, LinkIcon, Search, Mic, Volume2 } from "lucide-react";
import { clearDmUnread, dmTitle, loadDms, useDms } from "./dms";
import { FriendsPage } from "./FriendsPage";
import { GroupActions, GroupHeader } from "./Groups";
import { VoicePanel, VoiceStage } from "./VoiceView";
import { can, clearUnread, loadCategories, loadChannels, loadServers, useGuilds } from "./guilds";
import { P } from "./permissions";
import { Modal, errorMessage } from "./Modal";
import { NotificationCenter } from "./NotificationCenter";
import { NotifyControls } from "./NotifyControls";
import { UserSettingsDialog } from "./UserSettings";
import { loadNotifications, loadNotifySettings } from "./notify";
import { ServerSettingsDialog } from "./Settings";
import { SearchDialog } from "./SearchDialog";
import { MemberList } from "./components/MemberList";
import { ProfileCardHost } from "./components/ProfileCard";
import { SavedButton } from "./components/SavedButton";
import { KeyboardHint } from "./KeyboardHint";
import { toggleMute } from "./voice";
import { connectSocket } from "./socket";
import { loadAllEmojis } from "./emojis";
import { DmList } from "./layout/DmList";
import { ServerRail } from "./layout/ServerRail";
import { ChannelList } from "./layout/ChannelList";
import { useVoiceLabel } from "./layout/ChannelRow";
import { DmCallButton } from "./layout/DmCallButton";
import { DmCall } from "./layout/DmCall";
import { ConnectionStatus } from "./layout/ConnectionStatus";


export type Dialog =
  | "addServer"
  | "createChannel"
  | "invite"
  | "members"
  | "newDm"
  | "settings"
  | "userSettings"
  | "onboarding"
  | "events"
  | "notify"
  | "inviteList"
  | "search"
  | null;

export function AppLayout() {
  const params = useParams();
  const isHome = params.serverId === "@me";
  const serverId = isHome ? undefined : Number(params.serverId) || undefined;
  const channelId = Number(params.channelId) || undefined;
  const servers = useGuilds((s) => s.servers);
  const navigate = useNavigate();
  const channels = useGuilds((s) => (serverId ? s.channels[serverId] : undefined));
  const dms = useDms((s) => s.dms);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Телефон: серверы и каналы выезжают поверх чата; на md+ всегда на месте.
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => setNavOpen(false), [params.serverId, params.channelId]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  useEffect(() => connectSocket(), []);
  useEffect(() => {
    loadServers().catch((e) => setLoadError(errorMessage(e)));
    loadDms().catch((e) => setLoadError(errorMessage(e)));
    loadNotifySettings().catch(() => {});
    loadNotifications().catch(() => {});
  }, []);
  useEffect(() => {
    if (servers) loadAllEmojis(servers.map((s) => s.id)).catch(() => {});
  }, [servers]);
  useEffect(() => {
    if (serverId && servers?.some((s) => s.id === serverId)) {
      loadChannels(serverId).catch((e) => setLoadError(errorMessage(e)));
      loadCategories(serverId).catch((e) => setLoadError(errorMessage(e)));
    }
  }, [serverId, servers]);

  const server = servers?.find((s) => s.id === serverId);
  const channel = channels?.find((c) => c.id === channelId);
  const dm = isHome ? dms?.find((d) => d.id === channelId) : undefined;
  const voiceLabel = useVoiceLabel();

  useEffect(() => {
    const unread = servers?.reduce((sum, s) => sum + s.unreadCount, 0) ?? 0;
    const total = unread + (dms?.reduce((sum, d) => sum + d.unreadCount, 0) ?? 0);
    document.title = total ? `(${total}) NexusChat` : "NexusChat";
  }, [servers, dms]);

  // Alt+↑/↓ — соседний канал, Ctrl+Shift+M — микрофон, Ctrl+/ — шпаргалка.
  // Ctrl+Shift+A — ЛС (@me), Ctrl+Tab — следующий сервер.
  const [hotkeys, setHotkeys] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        const list = isHome
          ? (dms ?? []).map((d) => `/channels/@me/${d.id}`)
          : (channels ?? []).map((c) => `/channels/${serverId}/${c.id}`);
        const i = list.indexOf(location.pathname);
        const next = list[(i + (e.key === "ArrowUp" ? -1 : 1) + list.length) % list.length];
        if (next) {
          e.preventDefault();
          navigate(next);
        }
      } else if (e.ctrlKey && e.shiftKey && e.code === "KeyM") {
        e.preventDefault();
        toggleMute();
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        navigate("/channels/@me");
      } else if (e.ctrlKey && e.key === "Tab") {
        e.preventDefault();
        const list = ["@me", ...(servers ?? []).map((s) => String(s.id))];
        const i = list.indexOf(String(serverId ?? "@me"));
        const next = list[(i + 1) % list.length];
        navigate(next === "@me" ? "/channels/@me" : `/channels/${next}`);
      } else if (e.ctrlKey && e.key === "/") {
        e.preventDefault();
        setHotkeys((v) => !v);
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setDialog("newDm");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isHome, dms, channels, serverId, navigate, servers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey) return;
      if (e.key >= "1" && e.key <= "9") {
        const target = (servers ?? [])[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          navigate(`/channels/${target.id}`);
        }
      } else if (e.key.toLowerCase() === "n" && serverId && server) {
        e.preventDefault();
        setDialog("createChannel");
      } else if (e.key.toLowerCase() === "g" && serverId && server) {
        e.preventDefault();
        setDialog("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [servers, serverId, server, navigate]);

  // Клик по системному уведомлению о mention'е: при возвращении фокуса открыть канал.
  useEffect(() => {
    const onFocus = () => {
      const pending = localStorage.getItem("__nexus_pending_nav");
      if (pending) {
        localStorage.removeItem("__nexus_pending_nav");
        navigate(pending);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [navigate]);

  // Неполный или устаревший адрес ведём на первый доступный сервер и канал, без серверов — в ЛС.
  if (!isHome && servers) {
    if (!server)
      return <Navigate to={servers.length > 0 ? `/channels/${servers[0].id}` : "/channels/@me"} replace />;
    if (channels && !channel && channels.length > 0) {
      return <Navigate to={`/channels/${server.id}/${channels[0].id}`} replace />;
    }
  }
  if (isHome && channelId && dms && !dm) return <Navigate to="/channels/@me" replace />;

  return (
    <div className="flex h-dvh text-nc-text">
      <ProfileCardHost />
      {hotkeys && <KeyboardHint force onClose={() => setHotkeys(false)} />}
      {navOpen && (
        <button
          aria-label="Закрыть меню"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-10 bg-black/60 md:hidden"
        />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-20 flex transition-transform md:static md:translate-x-0 ${
          // invisible: закрытое меню не ловит Tab и не читается скринридером
          navOpen ? "translate-x-0" : "invisible -translate-x-full md:visible"
        }`}
      >
        <ServerRail
          servers={servers ?? []}
          activeId={serverId}
          homeActive={isHome}
          dmUnread={(dms ?? []).reduce((n, d) => n + d.unreadCount, 0)}
          onAdd={() => setDialog("addServer")}
        />

        <aside className="flex w-60 flex-col bg-nc-surface">
          {isHome ? (
            <DmList dms={dms ?? []} onNew={() => setDialog("newDm")} />
          ) : server ? (
            <ChannelList server={server} channels={channels ?? []} onDialog={setDialog} />
          ) : (
            <div className="flex-1" />
          )}
          <VoicePanel label={voiceLabel} />
          <ConnectionStatus onSettings={() => setDialog("userSettings")} />
        </aside>
      </div>

      <main className="flex min-w-0 flex-1 flex-col bg-[var(--nc-bg-primary)]">
        {loadError && (
          <p role="alert" className="bg-red-900/60 px-4 py-2 text-sm">
            {loadError}
          </p>
        )}
        <header className="nc-header">
          <button
            onClick={() => setNavOpen(true)}
            aria-label="Открыть меню"
            aria-expanded={navOpen}
            className="nc-ib md:hidden"
          >
            <Menu size={18} />
          </button>
          {channel && (
            <>
              <span className="nc-header-icon">
                {channel.kind === "stage" ? (
                  <Mic size={16} />
                ) : channel.kind === "voice" ? (
                  <Volume2 size={16} />
                ) : (
                  "#"
                )}
              </span>
              {channel.name}
            </>
          )}
          {dm && dm.isGroup && (
            <>
              <GroupHeader dm={dm} />
              <DmCallButton dm={dm} />
              <GroupActions dm={dm} />
            </>
          )}
          {dm && !dm.isGroup && (
            <>
              <span className="text-[var(--nc-text-muted)]">@</span>
              {dm.username}
              <StatusDot userId={dm.userId} fallback={dm.status} />
              <DmCallButton dm={dm} />
            </>
          )}
          {isHome && !dm && <span>Друзья</span>}
          <div className="ml-auto flex items-center gap-1">
            <SavedButton />
            <NotificationCenter />
            {server && (
              <>
                <button
                  onClick={() => setDialog("notify")}
                  title="Настройки уведомлений"
                  aria-label="Настройки уведомлений канала"
                  className="nc-ib"
                >
                  <BellOff size={16} />
                </button>
                <button
                  onClick={() => setDialog("inviteList")}
                  title="Список приглашений"
                  aria-label="Приглашения"
                  className="nc-ib"
                >
                  <LinkIcon size={16} />
                </button>
                <button
                  onClick={() => setDialog("search")}
                  title="Поиск по серверу (Ctrl+G)"
                  aria-label="Глобальный поиск"
                  className="nc-ib"
                >
                  <Search size={16} />
                </button>
              </>
            )}
          </div>
        </header>
        {server?.bannerUrl && (
          <img src={server.bannerUrl} alt="" className="h-24 w-full object-cover opacity-80" />
        )}
        <div className={`flex min-h-0 flex-1 ${server && channel ? "nc-anim-fade-in" : ""}`}>
          {server && channel?.kind === "voice" ? (
            <div className="flex min-h-0 flex-1">
              <VoiceStage
                key={channel.id}
                channelId={channel.id}
                serverId={server.id}
                label={`🔊 ${channel.name}`}
              />
              {(() => {
                const chatChannel =
                  channels?.find((c) => c.id === server.systemChannelId && c.kind === "text") ??
                  channels?.find((c) => c.kind === "text");
                if (!chatChannel) return null;
                return (
                  <aside
                    className="hidden w-80 shrink-0 border-l border-[var(--nc-border-light)] lg:block"
                    aria-label="Чат голосового канала"
                  >
                    <ChatView
                      key={chatChannel.id}
                      channel={{ id: chatChannel.id, label: `#${chatChannel.name}` }}
                      canModerate={can(server, P.MANAGE_MESSAGES)}
                      canPin={can(server, P.PIN_MESSAGES)}
                      onRead={() => clearUnread(server.id, chatChannel.id)}
                    />
                  </aside>
                );
              })()}
            </div>
          ) : server && channel ? (
            <div className="flex min-h-0 flex-1">
              <ChatView
                key={channel.id}
                channel={{
                  id: channel.id,
                  label: `#${channel.name}`,
                  unread: channel.unreadCount,
                  isForum: channel.isForum,
                }}
                canModerate={can(server, P.MANAGE_MESSAGES)}
                canPin={can(server, P.PIN_MESSAGES)}
                onRead={() => clearUnread(server.id, channel.id)}
              />
              <MemberList serverId={server.id} />
            </div>
          ) : dm ? (
            <>
              <DmCall dm={dm} />
              <ChatView
                key={dm.id}
                channel={{ id: dm.id, label: dmTitle(dm), unread: dm.unreadCount }}
                canModerate={false}
                canPin={true}
                onRead={() => clearDmUnread(dm.id)}
              />
            </>
          ) : isHome ? (
            <FriendsPage />
          ) : (
            <section className="grid flex-1 place-items-center text-nc-muted">
              {server && channels?.length === 0 && "На сервере пока нет каналов."}
            </section>
          )}
        </div>
      </main>

      {dialog === "addServer" && <AddServerDialog onClose={() => setDialog(null)} />}
      {dialog === "newDm" && <NewDmDialog onClose={() => setDialog(null)} />}
      {server && dialog === "createChannel" && (
        <CreateChannelDialog server={server} onClose={() => setDialog(null)} />
      )}
      {server && dialog === "invite" && <InviteDialog server={server} onClose={() => setDialog(null)} />}
      {server && dialog === "members" && <MembersDialog server={server} onClose={() => setDialog(null)} />}
      {server && dialog === "inviteList" && (
        <InviteListDialog server={server} onClose={() => setDialog(null)} />
      )}
      {server && dialog === "onboarding" && (
        <OnboardingDialog server={server} onClose={() => setDialog(null)} />
      )}
      {server && dialog === "events" && <EventsDialog server={server} onClose={() => setDialog(null)} />}
      {dialog === "userSettings" && <UserSettingsDialog onClose={() => setDialog(null)} />}
      {server && dialog === "settings" && (
        <ServerSettingsDialog server={server} onClose={() => setDialog(null)} />
      )}
      {server && dialog === "notify" && (
        <Modal
          title={`Уведомления · ${channel ? `#${channel.name}` : server.name}`}
          onClose={() => setDialog(null)}
        >
          <NotifyControls
            target={channel ? { channelId: channel.id } : { serverId: server.id }}
            inheritHint={
              channel
                ? `Для этого канала. Если не менять — действует настройка сервера «${server.name}».`
                : undefined
            }
          />
        </Modal>
      )}
      {server && dialog === "search" && <SearchDialog serverId={server.id} onClose={() => setDialog(null)} />}
    </div>
  );
}
