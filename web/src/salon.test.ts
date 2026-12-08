import { describe, expect, it } from "vitest";
import { JOIN_REQUEST } from "./core";
import { cleanPseudo, membersOf, parseSalon, salonPayload } from "./salon";
import { tarotModule } from "./games/tarot";
import type { StoredMatch } from "./core";

const match: StoredMatch = {
  id: "m1", moduleId: "tarot", createdAt: 1, rounds: [], settings: {},
  players: [{ id: "A", name: "A" }, { id: "B", name: "B" }, { id: "C", name: "C" }],
};

describe("Salon : contenu et membres", () => {
  it("un salon sans partie, puis avec une partie", () => {
    expect(parseSalon(salonPayload("abc", null))).toMatchObject({ host: "abc", match: null });
    const withMatch = parseSalon(salonPayload("abc", match));
    expect(withMatch?.host).toBe("abc");
    expect(withMatch?.match?.id).toBe("m1");
    expect(tarotModule.id).toBe("tarot");
  });

  it("les couleurs de joueur voyagent avec la partie ; une couleur inconnue est ignorée", () => {
    const colored: StoredMatch = { ...match, players: [{ id: "A", name: "A", color: "rouge" }, { id: "B", name: "B", color: "fuchsia" }, { id: "C", name: "C" }] };
    const got = parseSalon(salonPayload("abc", colored))?.match;
    expect(got?.players.map((p) => p.color)).toEqual(["rouge", undefined, undefined]);
  });

  it("contenu illisible : refusé ; ancien format (une partie seule) : toujours lu", () => {
    expect(parseSalon("pas du json")).toBeNull();
    expect(parseSalon(JSON.stringify({ v: 1, type: "salon" }))).toBeNull();
    expect(parseSalon(JSON.stringify({ v: 1, type: "salon", host: "h", match: { id: "x" } }))).toBeNull();
    expect(parseSalon(JSON.stringify(match))?.match?.id).toBe("m1");
  });

  it("pseudo : espaces retirés, vide ou trop long refusé", () => {
    expect(cleanPseudo("  Léa   B ")).toBe("Léa B");
    expect(cleanPseudo("   ")).toBeNull();
    expect(cleanPseudo("x".repeat(21))).toBeNull();
    expect(cleanPseudo("x".repeat(20))).toBe("x".repeat(20));
  });

  it("membres : ceux qui ont un pseudo (en jeu ou non), l'hôte en premier, puis ordre alphabétique", () => {
    const claims = [
      { uid: "u3", p: JOIN_REQUEST, n: "Zoé" },
      { uid: "u1", p: "A", n: "Tom" },
      { uid: "host", p: JOIN_REQUEST, n: "Léo" },
      { uid: "u5", p: JOIN_REQUEST },
    ];
    const m = membersOf(claims, "host", "u1");
    expect(m.map((x) => x.name)).toEqual(["Léo", "Tom", "Zoé"]);
    expect(m[0].host).toBe(true);
    expect(m[1].you).toBe(true);
  });
});

import { SALON_TTL_MS, isSalonExpired } from "./session";

describe("Salon abandonné", () => {
  it("expire après 12 h sans nouvelle de l'hôte ; l'ancien format n'expire jamais", () => {
    const now = 1_000_000_000;
    expect(isSalonExpired(now - SALON_TTL_MS + 1000, now)).toBe(false);
    expect(isSalonExpired(now - SALON_TTL_MS - 1000, now)).toBe(true);
    expect(isSalonExpired(null, now)).toBe(false);
  });
  it("l'heure de l'hôte voyage avec le salon", () => {
    expect(parseSalon(salonPayload("h", null, 1234))?.at).toBe(1234);
    expect(parseSalon(JSON.stringify({ v: 1, type: "salon", host: "h", match: null }))?.at).toBeNull();
  });
});

import { diffMembers } from "./salon";

describe("Salon : qui arrive, qui part", () => {
  const m = (uid: string, name: string, you = false) => ({ uid, name, you });
  it("annonce les nouveaux (sauf soi) et les partis", () => {
    const prev = new Map([["h", "Léo"], ["a", "Léa"]]);
    expect(diffMembers(prev, [m("h", "Léo"), m("a", "Léa"), m("t", "Tom")])).toEqual({ joined: ["Tom"], left: [] });
    expect(diffMembers(prev, [m("h", "Léo", true)])).toEqual({ joined: [], left: ["Léa"] });
    expect(diffMembers(prev, [m("h", "Léo"), m("a", "Léa"), m("me", "Moi", true)])).toEqual({ joined: [], left: [] });
    expect(diffMembers(new Map(), [])).toEqual({ joined: [], left: [] });
  });
});
