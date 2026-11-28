import { useRef, useState } from 'react';
import { api } from '../api';
import { useSession } from '../session';
import { errorMessage, ghostButton, primaryButton } from '../Modal';
import { UserAvatar, setAvatarVersion } from './UserAvatar';

const SIDE = 256;

/** Уменьшаем картинку до 256×256 (обрезка по центру), чтобы уложиться в лимит сервера 1 МБ. */
async function toSquareBlob(file: File): Promise<Blob> {
  if (file.type === 'image/gif' && file.size <= 1024 * 1024) return file; // анимация сохраняется
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Не удалось обработать картинку'))), 'image/webp', 0.9));
}

export function AvatarUpload() {
  const user = useSession((s) => s.user);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const blob = await toSquareBlob(file);
      const r = await api<{ avatarVersion: number }>('/api/me/avatar', { method: 'PUT', blob });
      setAvatarVersion(user.id, r.avatarVersion);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api('/api/me/avatar', { method: 'DELETE' });
      setAvatarVersion(user.id, 0);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <UserAvatar userId={user.id} name={user.username} size={80} />
      <div className="space-y-2">
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={primaryButton}>
            {busy ? 'Загрузка…' : 'Сменить аватар'}
          </button>
          <button type="button" disabled={busy} onClick={() => void remove()} className={ghostButton}>
            Удалить
          </button>
        </div>
        <p className="text-xs text-nc-faint">PNG, JPEG, WebP или GIF. Картинка обрежется до квадрата.</p>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void upload(f);
        }}
      />
    </div>
  );
}
