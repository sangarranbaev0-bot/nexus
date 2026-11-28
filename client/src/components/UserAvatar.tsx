import { create } from 'zustand';

/**
 * Известные версии аватаров: 0 — аватара нет, число — версия (меняется при загрузке, обходит кэш).
 * Неизвестные пользователи сначала пробуют картинку; при ошибке 404 помечаются как «без аватара».
 */
export const useAvatarVersions = create<Record<number, number>>(() => ({}));

export const setAvatarVersion = (userId: number, version: number) =>
  useAvatarVersions.setState({ [userId]: version });

export const avatarSrc = (userId: number, version?: number) =>
  `/api/users/${userId}/avatar${version ? `?v=${version}` : ''}`;

/** Цвет буквы-заглушки стабилен для пользователя. */
export const avatarColor = (userId: number) => `hsl(${(userId * 47) % 360} 55% 42%)`;

/** Круглый аватар: картинка, если есть, иначе первая буква имени на цветном фоне. */
export function UserAvatar({
  userId,
  name,
  size = 40,
  className = '',
  dimmed = false,
}: {
  userId: number;
  name: string;
  size?: number;
  className?: string;
  dimmed?: boolean;
}) {
  const version = useAvatarVersions((s) => s[userId]);
  const style = { width: size, height: size };
  const dimClass = dimmed ? 'opacity-45' : '';
  if (version !== 0) {
    return (
      <img
        src={avatarSrc(userId, version)}
        alt=""
        aria-hidden
        loading="lazy"
        style={style}
        className={`shrink-0 rounded-full bg-nc-elevated object-cover ${dimClass} ${className}`}
        onError={() => setAvatarVersion(userId, 0)}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, background: avatarColor(userId), fontSize: Math.round(size * 0.4) }}
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${dimClass} ${className}`}
    >
      {(name || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}
