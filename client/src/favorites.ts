import { create } from 'zustand';

const KEY = 'nexus-favorites';

function loadIds(): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

interface FavoritesState {
  ids: number[];
  isFavorite: (id: number) => boolean;
  toggle: (id: number) => void;
}

export const useFavorites = create<FavoritesState>((set, get) => ({
  ids: loadIds(),
  isFavorite: (id) => get().ids.includes(id),
  toggle: (id) => {
    const has = get().ids.includes(id);
    const next = has ? get().ids.filter((x) => x !== id) : [...get().ids, id];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // хранилище недоступно — держим только в памяти
    }
    set({ ids: next });
  },
}));
