import { useEffect, useState, type FormEvent } from 'react';
import { AvatarUpload } from './components/AvatarUpload';
import { playSound, setSoundVolume, setMentionSound, setDmSound, useSoundSettings } from './sounds';
import { useTtsSettings, setTtsEnabled, setTtsRate, setTtsVoice, ttsVoices, ttsSupported, stopAloud, readAloud } from './tts';
import { api } from './api';
import { useSession, signOutLocal } from './session';
import { setAccessToken } from './api';
import { useAccounts, type Account } from './auth';
import { Modal, errorMessage, ghostButton, inputClass, primaryButton } from './Modal';
import { StatusTimer } from './components/StatusTimer';
import type { User } from './generated/User';
import type { Note } from './generated/Note';
import type { Session } from './generated/Session';
import type { TwoFactorSetup } from './generated/TwoFactorSetup';
import type { UpdateProfileRequest } from './generated/UpdateProfileRequest';
import type { ExportResponse } from './generated/ExportResponse';
import type { TwoFactorCode } from './generated/TwoFactorCode';

type Tab = 'profile' | 'notes' | 'sessions' | 'security' | 'view' | 'accounts';
type Theme = 'auto' | 'light' | 'dark';
type Fs = 14 | 16 | 18;
type Scale = 0.8 | 1 | 1.2 | 1.4;
const themes: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];
const fontSizes: { value: Fs; label: string }[] = [
  { value: 14, label: '14' },
  { value: 16, label: '16' },
  { value: 18, label: '18' },
];
const scales: { value: Scale; label: string }[] = [
  { value: 0.8, label: '80%' },
  { value: 1, label: '100%' },
  { value: 1.2, label: '120%' },
  { value: 1.4, label: '140%' },
];
const accentPresets: { value: string; label: string }[] = [
  { value: '#6366f1', label: 'Индиго' },
  { value: '#3b82f6', label: 'Синий' },
  { value: '#10b981', label: 'Зелёный' },
  { value: '#f59e0b', label: 'Амбер' },
  { value: '#ef4444', label: 'Красный' },
  { value: '#ec4899', label: 'Роза' },
  { value: '#a855f7', label: 'Фиолетовый' },
  { value: '', label: 'Сброс' },
];

export function UserSettingsDialog({ onClose }: { onClose: () => void }) {
  const user = useSession((s) => s.user)!;
  const [tab, setTab] = useState<Tab>('profile');
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('nexus-theme') as Theme) || 'auto');
  const [fs, setFs] = useState<Fs>(() => Number(localStorage.getItem('nexus-fs') || '16') as Fs);
  const [compact, setCompactState] = useState(localStorage.getItem('nexus-compact') === '1');
  const [scale, setScale] = useState<Scale>(() => Number(localStorage.getItem('nexus-scale') || '1') as Scale);
  const [accent, setAccent] = useState<string>(() => localStorage.getItem('nexus-accent') || '');
  const tabs: [Tab, string][] = [
    ['profile', 'Профиль'],
    ['notes', 'Заметки'],
    ['sessions', 'Устройства'],
    ['accounts', 'Аккаунты'],
    ['security', 'Безопасность'],
    ['view', 'Вид'],
  ];
  const applyView = (nextTheme: Theme, nextFs: Fs, nextCompact: boolean, nextScale: Scale, nextAccent: string) => {
    localStorage.setItem('nexus-theme', nextTheme);
    localStorage.setItem('nexus-fs', String(nextFs));
    localStorage.setItem('nexus-compact', nextCompact ? '1' : '0');
    localStorage.setItem('nexus-scale', String(nextScale));
    localStorage.setItem('nexus-accent', nextAccent);
    const root = document.documentElement;
    const dark = nextTheme === 'dark' || (nextTheme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('nexus-dark', dark);
    root.classList.toggle('nexus-light', !dark);
    root.classList.remove('nexus-fs-14', 'nexus-fs-16', 'nexus-fs-18');
    root.classList.add('nexus-fs-' + nextFs);
    root.classList.remove('nexus-fs-14', 'nexus-fs-16', 'nexus-fs-18');
    root.classList.add('nexus-fs-' + nextFs);
    root.classList.toggle('nexus-compact', nextCompact);
    root.style.setProperty('--nexus-fs', `${nextFs}px`);
    root.style.setProperty('--nexus-scale', String(nextScale));
    root.style.setProperty('--nexus-accent', nextAccent);
  };
  useEffect(() => {
    applyView(theme, fs, compact, scale, accent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, fs, compact, scale, accent]);
  const setView = (key: Tab) => setTab(key);
  const setCompact = (v: boolean) => { setCompactState(v); applyView(theme, fs, v, scale, accent); };
  return (
    <Modal title="Настройки пользователя" onClose={onClose} wide>
      <div role="tablist" className="mb-3 flex gap-1 border-b border-nc-line-strong pb-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded px-3 py-1.5 text-sm ${tab === key ? 'bg-nc-hover text-white' : 'text-nc-muted hover:bg-nc-elevated'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="max-h-[60vh] overflow-y-auto pr-1">
        {tab === 'profile' && <ProfileTab user={user} />}
        {tab === 'notes' && <NotesTab />}
        {tab === 'sessions' && <SessionsTab />}
        {tab === 'accounts' && <AccountsTab />}
        {tab === 'security' && <SecurityTab user={user} />}
        {tab === 'view' && (
          <ViewTab
            theme={theme}
            fs={fs}
            compact={compact}
            scale={scale}
            accent={accent}
            onTheme={setTheme}
            onFs={setFs}
            onCompact={setCompact}
            onScale={setScale}
            onAccent={setAccent}
          />
        )}
        {tab === 'view' && <SoundSettings />}
        {tab === 'view' && <TtsSettings />}
      </div>
    </Modal>
  );
}

function ProfileTab({ user }: { user: User }) {
  const setUser = useSession((s) => s.user);
  const [form, setForm] = useState({
    about: user.about, bannerUrl: user.bannerUrl, pronouns: user.pronouns,
    accentColor: user.accentColor ?? 0, statusText: user.statusText, statusEmoji: user.statusEmoji,
    activityName: user.activityName, activityType: user.activityType, notifyMode: user.notifyMode,
    dnd: user.dnd, expires: user.statusExpiresAt ? new Date(user.statusExpiresAt).toISOString().slice(0, 16) : '',
    badge: user.badge ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body: UpdateProfileRequest = {
      about: form.about, bannerUrl: form.bannerUrl, pronouns: form.pronouns,
      accentColor: form.accentColor || null, statusText: form.statusText, statusEmoji: form.statusEmoji,
      activityName: form.activityName, activityType: form.activityType, notifyMode: form.notifyMode,
      dnd: form.dnd,
      statusExpiresAt: form.expires ? new Date(form.expires).getTime() : null,
      badge: form.badge,
    };
    try {
      const next = await api<User>('/api/me/profile', { method: 'PATCH', body });
      useSession.setState({ user: next });
      setError(null);
      setSaved(true);
      void setUser;
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <form onSubmit={save} className="space-y-3">
      <AvatarUpload />
      <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">О себе</span>
        <textarea value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} rows={3} maxLength={2000} className={inputClass} /></label>
      <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Ссылка на баннер</span>
        <input value={form.bannerUrl} onChange={(e) => setForm({ ...form, bannerUrl: e.target.value })} className={inputClass} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Местоимения</span>
          <input value={form.pronouns} onChange={(e) => setForm({ ...form, pronouns: e.target.value })} className={inputClass} placeholder="он/его" /></label>
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Цвет профиля</span>
          <input type="color" value={`#${(form.accentColor || 0).toString(16).padStart(6, '0')}`}
            onChange={(e) => setForm({ ...form, accentColor: parseInt(e.target.value.slice(1), 16) })}
            className="h-10 w-full rounded bg-nc-surface" /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Статус</span>
          <input value={form.statusText} onChange={(e) => setForm({ ...form, statusText: e.target.value })} className={inputClass} placeholder="Играю..." /></label>
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Эмодзи статуса</span>
          <input value={form.statusEmoji} onChange={(e) => setForm({ ...form, statusEmoji: e.target.value })} className={inputClass} placeholder="🎮" /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Активность (Discord)</span>
          <input value={form.activityName} onChange={(e) => setForm({ ...form, activityName: e.target.value })} className={inputClass} placeholder="Играю в ..." /></label>
        <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Тип активности</span>
          <select value={form.activityType} onChange={(e) => setForm({ ...form, activityType: e.target.value })} className={inputClass}>
            <option value="playing">Играю (Playing)</option>
            <option value="streaming">Стримлю (Streaming)</option>
            <option value="listening">Слушаю (Listening)</option>
            <option value="watching">Смотрю (Watching)</option>
            <option value="custom">Свой (Custom)</option>
            <option value="competing">Соревнуюсь (Competing)</option>
          </select></label>
      </div>
      <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Режим уведомлений</span>
        <select value={form.notifyMode} onChange={(e) => setForm({ ...form, notifyMode: e.target.value })} className={inputClass}>
          <option value="all">Все уведомления</option>
          <option value="mentions">Только @упоминания</option>
          <option value="none">Не беспокоить (offline)</option>
        </select></label>
      <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Действует до</span>
        <input type="datetime-local" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} className={inputClass} /></label>
      <div className="flex items-center gap-2 text-xs text-nc-faint">
        <span>Предпросмотр таймера:</span>
        <StatusTimer
          expiresAt={form.expires ? new Date(form.expires).getTime() : null}
          activityType={form.activityType}
        />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.dnd} onChange={(e) => setForm({ ...form, dnd: e.target.checked })} /> Не беспокоить</label>
      <label className="block"><span className="mb-1 block text-xs uppercase text-nc-muted">Бейдж</span>
        <input value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} maxLength={16} className={inputClass} placeholder="напр. Разработчик, VIP, Основатель" /></label>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {saved && <p className="text-sm text-emerald-400">Сохранено</p>}
      <button className={primaryButton}>Сохранить</button>
    </form>
  );
}

function NotesTab() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [target, setTarget] = useState('');
  const [text, setText] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const reload = () => api<Note[]>('/api/me/notes').then(setNotes, (e) => setError(errorMessage(e)));
  useEffect(() => { void reload(); }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const id = Number(target);
    if (!id) return;
    try {
      await api(`/api/me/notes/${id}`, { method: 'PUT', body: { note: text, nickname } });
      setTarget(''); setText(''); setNickname(''); await reload();
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <div className="space-y-3">
      <form onSubmit={save} className="space-y-2">
        <input value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass} placeholder="ID пользователя" required />
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} className={inputClass} placeholder="Ник" />
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={inputClass} placeholder="Заметка" />
        <button className={primaryButton}>Сохранить заметку</button>
      </form>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <ul className="divide-y divide-nc-line-strong">
        {notes.map((n) => <li key={n.targetId} className="py-2 text-sm">
          <span className="font-medium">{n.nickname || `#${n.targetId}`}</span>
          <span className="ml-2 text-nc-muted">{n.note}</span>
          <button onClick={() => void api(`/api/me/notes/${n.targetId}`, { method: 'DELETE' }).then(reload)} className="ml-2 text-xs text-red-400">×</button>
        </li>)}
      </ul>
    </div>
  );
}

function ViewTab({
  theme, fs, compact, scale, accent, onTheme, onFs, onCompact, onScale, onAccent,
}: {
  theme: Theme;
  fs: Fs;
  compact: boolean;
  scale: Scale;
  accent: string;
  onTheme: (v: Theme) => void;
  onFs: (v: Fs) => void;
  onCompact: (v: boolean) => void;
  onScale: (v: Scale) => void;
  onAccent: (v: string) => void;
}) {
  const radio = (checked: boolean, onChange: () => void, label: string) => (
    <label className={`cursor-pointer rounded px-3 py-2 text-center text-sm ${checked ? 'bg-nc-hover text-white' : 'bg-nc-surface text-nc-text-2 hover:bg-nc-elevated'}`} aria-label={label}>
      <input type="radio" name="nexus-theme" checked={checked} onChange={onChange} className="hidden" />{label}
    </label>
  );
  const colorSwatch = (value: string, label: string, onChange: () => void) => {
    const selected = accent === value;
    return (
      <label className={`relative flex items-center gap-2 cursor-pointer rounded px-3 py-2 text-sm ${selected ? 'bg-nc-hover text-white' : 'bg-nc-surface text-nc-text-2 hover:bg-nc-elevated'}`} aria-label={label}>
        <input type="radio" name="nexus-accent" checked={selected} onChange={onChange} className="hidden" />
        <div className="w-6 h-6 rounded border border-nc-line-strong" style={{ backgroundColor: value || 'var(--nc-accent)' }} />
        {label}
      </label>
    );
  };
  return (
    <div className="space-y-4">
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase text-nc-muted">Тема</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {themes.map((t) => radio(theme === t.value, () => onTheme(t.value), t.label))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase text-nc-muted">Размер шрифта</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {fontSizes.map((f) => radio(fs === f.value, () => onFs(f.value), `${f.value}px`))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase text-nc-muted">Масштаб интерфейса</h3>
        <div className="grid gap-2 sm:grid-cols-4">
          {scales.map((s) => radio(scale === s.value, () => onScale(s.value), s.label))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase text-nc-muted">Цвет акцента</h3>
        <div className="grid gap-2 sm:grid-cols-4">
          {accentPresets.map((c) => colorSwatch(c.value, c.label, () => onAccent(c.value)))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={compact} onChange={(e) => onCompact(e.target.checked)} /> Компактный режим
      </label>
      <p className="text-xs text-nc-faint">Системная тема поддерживается автоматически.</p>
    </div>
  );
}

function SessionsTab() {
  const [items, setItems] = useState<Session[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reload = () => api<Session[]>('/api/me/sessions').then(setItems, (e) => setError(errorMessage(e)));
  useEffect(() => { void reload(); }, []);
  return (
    <div className="space-y-3">
      <button onClick={() => void api('/api/me/sessions/logout-others', { method: 'POST' }).then(reload, (e) => setError(errorMessage(e)))} className={ghostButton}>
        Выйти на других устройствах
      </button>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <ul className="divide-y divide-nc-line-strong">
        {items.map((s) => <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
          <div className="flex-1">
            <div>{s.deviceLabel || 'Сессия'} {s.current && <span className="text-xs text-emerald-400">• текущая</span>}</div>
            <div className="text-xs text-nc-faint">{new Date(s.createdAt).toLocaleString('ru-RU')} · {s.ip || '—'}</div>
          </div>
          {!s.current && !s.revoked && (
            <button onClick={() => void api(`/api/me/sessions/${s.id}`, { method: 'DELETE' }).then(reload)} className="text-xs text-red-400">Выйти</button>
          )}
        </li>)}
      </ul>
    </div>
  );
}

function AccountsTab() {
  const accounts = useAccounts();
  const user = useSession((s) => s.user);
  const switchAccount = (account: Account) => {
    setAccessToken(account.accessToken);
    useSession.setState({ status: 'authed', user: account.user });
  };
  const remove = (account: Account) => {
    switchAccount(account);
    if (account.user.id === user?.id) signOutLocal();
  };
  return (
    <ul className="divide-y divide-nc-line-strong">
      {accounts.map((account) => (
        <li key={account.user.id} className="flex items-center justify-between py-2 text-sm">
          <span className="truncate">
            <span className="font-medium">{account.user.username}</span>
            {account.user.id === user?.id && <span className="text-xs text-emerald-400"> • текущий</span>}
          </span>
          <div className="flex gap-2">
            <button onClick={() => switchAccount(account)} className="text-xs text-nc-accent-text hover:underline">Открыть</button>
            <button onClick={() => remove(account)} className="text-xs text-red-400 hover:underline">Удалить</button>
          </div>
        </li>
      ))}
      {accounts.length === 0 && <li className="py-2 text-sm text-nc-faint">Аккаунтов пока нет.</li>}
    </ul>
  );
}

function SecurityTab({ user }: { user: User }) {
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState('');
  const start = () => api<TwoFactorSetup>('/api/me/2fa/setup', { method: 'POST' })
    .then((s) => { setSetup(s); setInfo('Сохраните коды восстановления и отсканируйте секрет в приложении.'); }, (e) => setError(errorMessage(e)));
  const enable = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/me/2fa/enable', { method: 'POST', body: { code } satisfies TwoFactorCode });
      useSession.setState({ user: { ...user, twoFactorEnabled: true } });
      setInfo('2FA включена'); setSetup(null);
    } catch (err) { setError(errorMessage(err)); }
  };
  const disable = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/me/2fa/disable', { method: 'POST', body: { code } satisfies TwoFactorCode });
      useSession.setState({ user: { ...user, twoFactorEnabled: false } });
      setInfo('2FA отключена');
    } catch (err) { setError(errorMessage(err)); }
  };
  const exportData = async () => {
    try {
      const res = await api<ExportResponse>('/api/me/export');
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'nexuschat-export.json'; a.click();
      URL.revokeObjectURL(url);
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm">Двухфакторная аутентификация: {user.twoFactorEnabled ? 'включена' : 'отключена'}</p>
      {!setup && <button onClick={start} className={primaryButton}>{user.twoFactorEnabled ? 'Сменить секрет' : 'Настроить 2FA'}</button>}
      {setup && (
        <div className="space-y-2 rounded bg-nc-surface p-3">
          <p className="text-sm">Секрет: <code className="break-all">{setup.secret}</code></p>
          <p className="text-xs text-nc-muted">{setup.uri}</p>
          <div className="grid grid-cols-2 gap-1 font-mono text-xs">
            {setup.recoveryCodes.map((c) => <span key={c}>{c}</span>)}
          </div>
          <form onSubmit={enable} className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} placeholder="Код из приложения" />
            <button className={primaryButton}>Включить</button>
          </form>
        </div>
      )}
      {user.twoFactorEnabled && !setup && (
        <form onSubmit={disable} className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} placeholder="Код для отключения" />
          <button className={ghostButton}>Отключить 2FA</button>
        </form>
      )}
      <button onClick={() => void exportData()} className={ghostButton}>Выгрузить мои данные</button>
      {info && <p className="text-sm text-emerald-400">{info}</p>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

/** Громкость звуков интерфейса (сообщения, упоминания, вход и выход из голосового). */
function SoundSettings() {
  const volume = useSoundSettings((s) => s.volume);
  const mentionsOn = useSoundSettings((s) => s.mentionsOn);
  const dmOn = useSoundSettings((s) => s.dmOn);
  return (
    <section className="mt-5 space-y-2 border-t border-nc-line pt-4">
      <h3 className="text-xs font-semibold tracking-wide text-nc-faint uppercase">Звуки</h3>
      <label className="flex items-center gap-3 text-sm">
        <span className="w-32 shrink-0 text-nc-text-2">Громкость</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setSoundVolume(Number(e.target.value))}
          onMouseUp={() => playSound('message')}
          onKeyUp={() => playSound('message')}
          className="flex-1 accent-[var(--nc-accent)]"
        />
        <span className="w-10 text-right text-nc-muted tabular-nums">{Math.round(volume * 100)}%</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={mentionsOn} onChange={(e) => setMentionSound(e.target.checked)} />
        Звук упоминаний
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={dmOn} onChange={(e) => setDmSound(e.target.checked)} />
        Звук личных сообщений
      </label>
      <p className="text-xs text-nc-faint">
        Звучат личные сообщения, упоминания и вход в голосовой канал. В режиме «Не беспокоить» звуков нет — он
        включается из меню статуса внизу слева.
      </p>
    </section>
  );
}

/** Чтение сообщений вслух (Web Speech API). */
function TtsSettings() {
  const enabled = useTtsSettings((s) => s.enabled);
  const rate = useTtsSettings((s) => s.rate);
  const voiceName = useTtsSettings((s) => s.voiceName);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!ttsSupported()) return;
    const load = () => setVoices(ttsVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, []);
  if (!ttsSupported()) return null;
  return (
    <section className="mt-5 space-y-2 border-t border-nc-line pt-4">
      <h3 className="text-xs font-semibold tracking-wide text-nc-faint uppercase">Чтение вслух</h3>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setTtsEnabled(e.target.checked)} />
        Читать сообщения вслух
      </label>
      {enabled && (
        <>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-32 shrink-0 text-nc-text-2">Скорость</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={rate}
              onChange={(e) => setTtsRate(Number(e.target.value))}
              className="flex-1 accent-[var(--nc-accent)]"
            />
            <span className="w-10 text-right text-nc-muted tabular-nums">{rate.toFixed(1)}</span>
          </label>
          {voices.length > 0 && (
            <label className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0 text-nc-text-2">Голос</span>
              <select
                value={voiceName ?? ''}
                onChange={(e) => setTtsVoice(e.target.value || null)}
                className="flex-1 rounded bg-nc-surface px-2 py-1 text-sm outline-none"
              >
                <option value="">По умолчанию</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => readAloud('Это тест чтения голосом.')}
              className="rounded bg-nc-accent px-3 py-1.5 text-sm font-medium text-nc-base"
            >
              Проверить
            </button>
            <button onClick={stopAloud} className="rounded px-3 py-1.5 text-sm text-nc-muted hover:bg-nc-elevated">
              Остановить
            </button>
          </div>
        </>
      )}
    </section>
  );
}
