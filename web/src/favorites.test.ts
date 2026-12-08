import { beforeEach, describe, expect, it } from "vitest";
import { loadFavorites, sortFavoritesFirst, toggleFavorite } from "./favorites";

describe("jeux favoris", () => {
  beforeEach(() => { const store: Record<string, string> = {}; (globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } }; (globalThis as any).window = { dispatchEvent: () => true }; });
  it("ajoute puis retire un favori", () => {
    expect(loadFavorites()).toEqual([]);
    expect(toggleFavorite("tarot")).toEqual(["tarot"]);
    expect(toggleFavorite("skyjo")).toEqual(["tarot", "skyjo"]);
    expect(toggleFavorite("tarot")).toEqual(["skyjo"]);
  });
  it("met les favoris en premier sans changer l'ordre des autres", () => {
    const games = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(sortFavoritesFirst(games, ["c", "a"]).map((g) => g.id)).toEqual(["c", "a", "b", "d"]);
    expect(sortFavoritesFirst(games, []).map((g) => g.id)).toEqual(["a", "b", "c", "d"]);
  });
});
