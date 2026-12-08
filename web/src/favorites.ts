import { useCallback, useEffect, useState } from "react";

// Jeux favoris : gardés sur l'appareil, affichés en premier sur l'accueil.
const KEY = "scoreboard.favoriteGames";
const EVENT = "scoreboard:favoriteGames";

export function loadFavorites(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function toggleFavorite(id: string): string[] {
  const current = loadFavorites();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* sans importance */ }
  window.dispatchEvent(new Event(EVENT));
  return next;
}

/** Jeux favoris d'abord (dans l'ordre où on les a ajoutés), puis les autres dans leur ordre habituel. */
export function sortFavoritesFirst<T extends { id: string }>(games: T[], favorites: string[]): T[] {
  const rank = (g: T) => { const i = favorites.indexOf(g.id); return i === -1 ? Infinity : i; };
  return [...games].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1));
}

export function useFavorites(): { favorites: string[]; toggle: (id: string) => void } {
  const [favorites, setFavorites] = useState(loadFavorites);
  useEffect(() => {
    const update = () => setFavorites(loadFavorites());
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); };
  }, []);
  const toggle = useCallback((id: string) => { setFavorites(toggleFavorite(id)); }, []);
  return { favorites, toggle };
}
