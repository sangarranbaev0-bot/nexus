import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { create } from 'zustand';
import { MessageCircle, BellOff, BellRing, X } from 'lucide-react';
import { api } from '../api';
import { openDm } from '../dms';
import { useSession } from '../session';
import { presenceView, usePresence } from '../presence';
import { errorMessage } from '../Modal';
import { UserAvatar, setAvatarVersion } from './UserAvatar';
import { StatusTimer } from './StatusTimer';
import { useFriends, muteUser, unmuteUser, loadMutes } from '../friends';

interface PublicProfile {
  id: number;
  username: string;
  about: string;
  pronouns: string;
  bannerUrl: string;
  accentColor: number | null;
  statusText: string;
  statusEmoji: string;
  avatarVersion: number;
  createdAt: number;
  statusExpiresAt: number | null;
  activityType: string;
}

const WIDTH = 300;

type Popup = { userId: number; name: string; x: number; y: number } | null;
const useProfilePopup = create<{ popup: Popup }>(() => ({ popup: null }));

/** Открыть карточку профиля рядом с элементом, по которому кликнули. */
export function openProfile(e: { currentTarget: Element }, userId: number, name: string) {
  const r = e.currentTarget.getBoundingClientRect();
  // Справа от элемента, а если не помещается (список участников у правого края) — слева.
  const x = r.right + 8 + WIDTH <= window.innerWidth - 8 ? r.right + 8 : r.left - 8 - WIDTH;
  useProfilePopup.setState({ popup: { userId, name, x, y: r.top } });
}

const cache = new Map<number, PublicProfile>();

/** Карточка профиля поверх интерфейса, как в Discord. Рендерится один раз в AppLayout. */
export function ProfileCardHost() {
  const popup = useProfilePopup((s) => s.popup);
  if (!popup) return null;
  return <ProfileCard key={popup.userId} {...popup} onClose={() => useProfilePopup.setState({ popup: null })} />;
}

function ProfileCard({ userId, name, x, y, onClose }: NonNullable<Popup> & { onClose: () => void }) {
  const [profile, setProfile] = useState<PublicProfile | null>(cache.get(userId) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [copiedId, setCopiedId] = useState(false);
  const [mutual, setMutual] = useState<{ id: number; name: string }[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const me = useSession((s) => s.user);
  const presence = usePresence((s) => s[userId]) ?? 'offline';
  const navigate = useNavigate();
  const mutes = useFriends((s) => s.mutes);
  const isMuted = mutes?.includes(userId) ?? false;

  useEffect(() => {
    if (!mutes) void loadMutes();
  }, [mutes]);

  useEffect(() => {
    api<PublicProfile>(`/api/users/${userId}/profile`).then(
      (p) => {
        cache.set(userId, p);
        setAvatarVersion(userId, p.avatarVersion);
        setProfile(p);
      },
      (e) => setError(errorMessage(e)),
    );
    if (me && me.id !== userId) {
      api<{ id: number; name: string }[]>(`/api/users/${userId}/mutual-servers`)
        .then(setMutual)
        .catch(() => {});
    }
  }, [userId, me]);

  // Держим карточку в пределах окна.
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 320;
    const left = Math.min(Math.max(8, x), window.innerWidth - WIDTH - 8);
    const top = Math.min(Math.max(8, y), window.innerHeight - h - 8);
    setPos({ left, top });
  }, [x, y, profile]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    ref.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const write = async () => {
    try {
      const dm = await openDm(profile?.username ?? name);
      onClose();
      navigate(`/channels/@me/${dm.id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const copyId = async () => {
    if (!profile) return;
    await navigator.clipboard?.writeText(String(profile.id));
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const banner = profile?.bannerUrl
    ? { backgroundImage: `url(${profile.bannerUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: profile?.accentColor ? `#${profile.accentColor.toString(16).padStart(6, '0')}` : 'var(--nc-accent-strong)' };
  const view = presenceView[presence as keyof typeof presenceView] ?? presenceView.offline;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Профиль ${name}`}
      tabIndex={-1}
      style={{ left: pos.left, top: pos.top, width: WIDTH }}
      className="nc-modal fixed z-[100] overflow-hidden rounded-xl border border-nc-line bg-nc-surface text-nc-text shadow-[0_16px_48px_rgba(0,0,0,.5)] outline-none"
    >
      <div className="h-16" style={banner} />
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрыть"
        className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-black/40 text-white/90 hover:bg-black/60"
      >
        <X size={16} />
      </button>
      <div className="px-4 pb-4">
        <div className="relative -mt-9 mb-2 w-fit rounded-full ring-[5px] ring-[var(--nc-bg-secondary)]">
          <UserAvatar userId={userId} name={name} size={72} />
          <span
            className={`absolute right-0.5 bottom-0.5 size-4 rounded-full ring-[3px] ring-[var(--nc-bg-secondary)] ${view.dot}`}
            title={view.label}
          />
        </div>
        <h2 className="text-lg leading-tight font-bold">{profile?.username ?? name}</h2>
        {profile?.pronouns && <p className="text-sm text-nc-muted">{profile.pronouns}</p>}
        {profile?.statusText && (
          <p className="mt-1 text-sm text-nc-text-2">
            <span className="flex items-center gap-1">
              {profile.statusEmoji} {profile.statusText}
              <StatusTimer expiresAt={profile.statusExpiresAt} activityType={profile.activityType} />
            </span>
          </p>
        )}
        <div className="mt-3 space-y-3 rounded-lg bg-nc-base p-3 text-sm">
          {profile?.about && (
            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-nc-faint uppercase">Обо мне</h3>
              <p className="break-words whitespace-pre-wrap text-nc-text-2">{profile.about}</p>
            </section>
          )}
          <section>
            <h3 className="mb-1 text-xs font-semibold tracking-wide text-nc-faint uppercase">В NexusChat с</h3>
            <p className="text-nc-text-2">
              {profile
                ? new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' }).format(
                    new Date(profile.createdAt),
                  )
                : '…'}
            </p>
          </section>
          {mutual && mutual.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-nc-faint uppercase">
                Общие серверы — {mutual.length}
              </h3>
              <div className="flex flex-wrap gap-1">
                {mutual.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      navigate(`/channels/${s.id}`);
                      onClose();
                    }}
                    className="rounded bg-nc-base px-2 py-0.5 text-xs text-nc-text-2 transition-colors hover:bg-nc-elevated"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-nc-faint uppercase">ID</h3>
              {profile && (
                <button
                  type="button"
                  onClick={() => void copyId()}
                  className="text-xs text-nc-accent-text hover:underline"
                >
                  {copiedId ? 'Скопировано' : 'Скопировать ID'}
                </button>
              )}
            </div>
            <p className="font-mono text-nc-text-2">{profile?.id ?? '…'}</p>
          </section>
          {error && <p className="text-red-400">{error}</p>}
        </div>
        {me && me.id !== userId && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void write()}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-nc-accent-strong py-2 font-semibold text-white transition-colors duration-150 hover:bg-nc-accent-hover"
            >
              <MessageCircle size={16} /> Написать
            </button>
            <button
              type="button"
              onClick={() => void (isMuted ? unmuteUser(userId) : muteUser(userId))}
              className={`flex items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold transition-colors duration-150 ${
                isMuted
                  ? 'bg-nc-elevated text-nc-text-2 hover:bg-nc-hover'
                  : 'bg-nc-base text-nc-text-2 hover:bg-nc-elevated'
              }`}
              title={isMuted ? 'Размутить' : 'Замутить'}
            >
              {isMuted ? <BellRing size={16} /> : <BellOff size={16} />}
              {isMuted ? 'Размутить' : 'Мьют'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
