import { useParams } from 'react-router';
import { loadMembers, loadRoles, useGuilds } from './guilds';
import { colorToCss } from './permissions';

const requested = new Set<string>();
const once = (key: string, run: () => Promise<unknown>) => {
  if (requested.has(key)) return;
  requested.add(key);
  run().catch(() => {
    /* нет прав или сети — имена останутся обычного цвета */
  });
};

/** Цвет имени автора — цвет его старшей окрашенной роли на текущем сервере. */
export function useRoleColor(userId: number): string | undefined {
  const serverId = Number(useParams().serverId) || 0;
  return useGuilds((s) => {
    if (!serverId) return undefined;
    const roles = s.roles[serverId];
    const members = s.members[serverId];
    if (!roles) once(`r${serverId}`, () => loadRoles(serverId));
    if (!members) once(`m${serverId}`, () => loadMembers(serverId));
    const ids = members?.find((m) => m.userId === userId)?.roleIds;
    if (!roles || !ids?.length) return undefined;
    let best: (typeof roles)[number] | undefined;
    for (const r of roles) if (r.color !== null && ids.includes(r.id) && (!best || r.position > best.position)) best = r;
    return best ? colorToCss(best.color) : undefined;
  });
}
