import { describe, expect, it } from "vitest";
import {
  buildRound, calculer, atoutsRequis, withMisereToggled, draftFromRound, initialDraft, seuilRequis, summarize, tarotModule,
  validateRound, withChelem, withPoints, withPointsDelta, pointsDefense, type TarotDraft, type TarotRound,
} from "./tarot";
import { buildSkyjo, calculerSkyjo, emptySkyjoDraft, skyjoModule } from "./skyjo";
import { buildFree, emptyFreeDraft, FREE } from "./counter";
import {
  describeTarget, matchWithoutLastRound, matchWithRound, parseScore, plain, signed, totals, type StoredMatch,
} from "../core";

const round = (o: Partial<TarotRound> = {}): TarotRound => ({
  joueurs: ["A", "B", "C", "D"], preneurId: "A", appeleId: null, contract: "GARDE", bouts: 1, pointsRealises: 56,
  poignee: null, poigneeCamp: null, petitAuBoutCamp: null, chelem: null, ...o,
});
const somme = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

describe("Tarot : barème", () => {
  it("seuils selon les bouts", () => {
    expect([0, 1, 2, 3].map(seuilRequis)).toEqual([56, 51, 41, 36]);
    expect(() => seuilRequis(4)).toThrow();
    expect(() => seuilRequis(-1)).toThrow();
  });

  it("4 joueurs, contrat réussi : 3X / −X", () => {
    const r = calculer(round());
    expect(r.ecart).toBe(5);
    expect(r.scoreContrat).toBe(60);
    expect(r.points).toEqual({ A: 180, B: -60, C: -60, D: -60 });
  });

  it("4 joueurs, contrat chuté de peu", () => {
    const r = calculer(round({ contract: "PETITE", pointsRealises: 45 }));
    expect(r.contratReussi).toBe(false);
    expect(r.scoreContrat).toBe(-31);
    expect(r.points).toEqual({ A: -93, B: 31, C: 31, D: 31 });
  });

  it("3 joueurs : le preneur touche 2X", () => {
    const r = calculer(round({ joueurs: ["A", "B", "C"], contract: "PETITE", bouts: 2, pointsRealises: 41 }));
    expect(r.points).toEqual({ A: 50, B: -25, C: -25 });
  });

  it("5 joueurs : preneur 2X, appelé X, défenseurs −X", () => {
    const r = calculer(round({ joueurs: ["A", "B", "C", "D", "E"], appeleId: "B", contract: "PETITE", bouts: 3, pointsRealises: 36 }));
    expect(r.points).toEqual({ A: 50, B: 25, C: -25, D: -25, E: -25 });
  });

  it("5 joueurs, appelé à soi-même : 4X contre 4 défenseurs", () => {
    const r = calculer(round({ joueurs: ["A", "B", "C", "D", "E"], appeleId: "A", contract: "PETITE", bouts: 3, pointsRealises: 36 }));
    expect(r.points).toEqual({ A: 100, B: -25, C: -25, D: -25, E: -25 });
  });

  it("poignée simple attaque +20, triple défense −40 (non multipliées)", () => {
    expect(calculer(round({ poignee: "SIMPLE", poigneeCamp: "ATTAQUE" })).scoreAttaque).toBe(80);
    expect(calculer(round({ poignee: "TRIPLE", poigneeCamp: "DEFENSE" })).scoreAttaque).toBe(20);
  });

  it("petit au bout multiplié par le contrat, pas poignée ni chelem", () => {
    const r = calculer(round({
      contract: "GARDE_CONTRE", petitAuBoutCamp: "ATTAQUE", poignee: "SIMPLE", poigneeCamp: "ATTAQUE",
      chelem: { annonce: true, reussi: true }, pointsRealises: 91, bouts: 3,
    }));
    expect(r.bonusPetitAuBout).toBe(60);
    expect(r.bonusPoignee).toBe(20);
    expect(r.bonusChelem).toBe(400);
    expect(calculer(round({ contract: "GARDE_CONTRE", petitAuBoutCamp: "DEFENSE" })).bonusPetitAuBout).toBe(-60);
  });

  it("atouts requis pour une poignée", () => {
    expect(atoutsRequis("SIMPLE", 3)).toBe(13);
    expect(atoutsRequis("TRIPLE", 4)).toBe(15);
    expect(atoutsRequis("DOUBLE", 5)).toBe(10);
  });

  it("chelem : annoncé réussi 400, non annoncé 200, annoncé raté −200", () => {
    expect(calculer(round({ pointsRealises: 91, chelem: { annonce: true, reussi: true } })).bonusChelem).toBe(400);
    expect(calculer(round({ pointsRealises: 91, chelem: { annonce: false, reussi: true } })).bonusChelem).toBe(200);
    expect(calculer(round({ chelem: { annonce: true, reussi: false } })).bonusChelem).toBe(-200);
  });

  it("demi-points acceptés, somme toujours nulle", () => {
    const r = calculer(round({ pointsRealises: 56.5, poignee: "DOUBLE", poigneeCamp: "DEFENSE", petitAuBoutCamp: "ATTAQUE" }));
    expect(r.ecart).toBe(5.5);
    expect(somme(r.points)).toBeCloseTo(0);
  });

  it("rejette les manches incohérentes", () => {
    expect(() => validateRound(round({ joueurs: ["A", "B"], preneurId: "A" }))).toThrow();
    expect(() => validateRound(round({ joueurs: ["A", "A", "B", "C"] }))).toThrow();
    expect(() => validateRound(round({ preneurId: "Z" }))).toThrow();
    expect(() => validateRound(round({ appeleId: "B" }))).toThrow();
    expect(() => validateRound(round({ joueurs: ["A", "B", "C", "D", "E"] }))).toThrow();
    expect(() => validateRound(round({ bouts: 4 }))).toThrow();
    expect(() => validateRound(round({ pointsRealises: 92 }))).toThrow();
    expect(() => validateRound(round({ pointsRealises: 56.3 }))).toThrow();
    expect(() => validateRound(round({ poignee: "SIMPLE" }))).toThrow();
    expect(() => validateRound(round({ chelem: { annonce: true, reussi: true }, pointsRealises: 90 }))).toThrow();
  });
});

describe("Tarot : formulaire", () => {
  it("brouillon initial : preneur (et appelé à 5) à choisir, puis valide à 3, 4 et 5 joueurs", () => {
    for (const n of [3, 4, 5]) {
      const ids = ["A", "B", "C", "D", "E"].slice(0, n);
      const d = initialDraft(ids, false);
      expect(buildRound(d).error).toMatch(/preneur/);
      expect(buildRound({ ...d, preneurId: "A", appeleId: "B" }).error).toMatch(/contrat/);
      const avecPreneur: TarotDraft = { ...d, preneurId: "A", contract: "GARDE" };
      if (n === 5) {
        expect(buildRound(avecPreneur).error).toMatch(/appelé/);
        expect(buildRound({ ...avecPreneur, appeleId: "B" }).error).toBeUndefined();
      } else expect(buildRound(avecPreneur).error).toBeUndefined();
    }
  });

  it("points : pas de 1 ou 0,5, arrondi et bornes, défense complémentaire", () => {
    let d = initialDraft(["A", "B", "C", "D"], false);
    expect(pointsDefense(d)).toBe(35);
    d = withPoints(d, 60.4);
    expect(d.pointsRealises).toBe(60);
    expect(withPoints(d, 200).pointsRealises).toBe(91);
    expect(withPoints(d, -5).pointsRealises).toBe(0);
    expect(withPointsDelta(d, 3).pointsRealises).toBe(63);
    const demi = withPoints(initialDraft(["A", "B", "C", "D"], true), 60.3);
    expect(demi.pointsRealises).toBe(60.5);
  });

  it("chelem réussi verrouille à 91 ; raté ne peut pas avoir 91", () => {
    let d = withChelem(initialDraft(["A", "B", "C", "D"], false), "ANNONCE_REUSSI");
    expect(d.pointsRealises).toBe(91);
    expect(withPoints(d, 10).pointsRealises).toBe(91);
    d = withChelem(d, "ANNONCE_RATE");
    expect(d.pointsRealises).toBe(90);
  });

  it("aller-retour manche → brouillon → manche", () => {
    const r = round({ poignee: "DOUBLE", poigneeCamp: "DEFENSE", petitAuBoutCamp: "ATTAQUE", pointsRealises: 60.5 });
    const d = draftFromRound(r, false);
    expect(d.demiPoints).toBe(true);
    expect(buildRound(d).round).toEqual(r);
  });

  it("encodage JSON et totaux d'une partie", () => {
    const raw = tarotModule.encodeRound(round({ poignee: "SIMPLE", poigneeCamp: "ATTAQUE" }));
    expect(tarotModule.decodeRound(raw)).toEqual(round({ poignee: "SIMPLE", poigneeCamp: "ATTAQUE" }));
    // Une manche écrite par l'appli Android (champs facultatifs absents) se décode aussi.
    const minimal = '{"joueurs":["A","B","C","D"],"preneurId":"A","contract":"PETITE","bouts":0,"pointsRealises":56.0}';
    expect(tarotModule.decodeRound(minimal).poignee).toBeNull();

    const base: StoredMatch = { id: "m", moduleId: "tarot", players: ["A", "B", "C", "D"].map((id) => ({ id, name: id })), rounds: [], settings: {}, createdAt: 0 };
    const m1 = matchWithRound(matchWithRound(base, tarotModule.encodeRound(round({ contract: "PETITE" }))), tarotModule.encodeRound(round({ preneurId: "B" })));
    const t = totals(tarotModule, m1);
    expect(somme(t)).toBeCloseTo(0);
    expect(totals(tarotModule, matchWithoutLastRound(m1)).A).toBe(90);
  });

  it("blancs : 10 points de chaque adversaire, indépendamment du contrat, somme nulle", () => {
    const base = round({ contract: "PETITE", pointsRealises: 56, bouts: 0 });
    const sans = calculer(base).points;
    const avec = calculer({ ...base, miseres: [{ joueurId: "B", type: "ATOUT" }] });
    // B reçoit 10 des 3 autres : +30 ; les autres paient 10
    expect(avec.misere).toEqual({ A: -10, B: 30, C: -10, D: -10 });
    expect(avec.points.B).toBe((sans.B ?? 0) + 30);
    expect(avec.points.A).toBe((sans.A ?? 0) - 10);
    expect(somme(avec.points)).toBeCloseTo(0);
    // deux blancs pour le même joueur, et un blanc pour un autre
    const deux = calculer({ ...base, miseres: [{ joueurId: "B", type: "ATOUT" }, { joueurId: "B", type: "TETE" }, { joueurId: "C", type: "TETE" }] });
    expect(deux.misere).toEqual({ A: -30, B: 50, C: 10, D: -30 });
    expect(somme(deux.points)).toBeCloseTo(0);
    expect(calculer(base).misere).toEqual({});
  });
  it("blancs : saisie, validation, aller-retour et anciennes manches", () => {
    const base = round({});
    expect(() => validateRound({ ...base, miseres: [{ joueurId: "Z", type: "ATOUT" }] })).toThrow(/table/);
    expect(() => validateRound({ ...base, miseres: [{ joueurId: "A", type: "ATOUT" }, { joueurId: "A", type: "ATOUT" }] })).toThrow(/deux fois/);
    let d: TarotDraft = { ...initialDraft(["A", "B", "C", "D"], false), preneurId: "A", contract: "GARDE" };
    d = withMisereToggled(d, "B", "TETE");
    expect(buildRound(d).round?.miseres).toEqual([{ joueurId: "B", type: "TETE" }]);
    expect(withMisereToggled(d, "B", "TETE").miseres).toEqual([]);
    const r = buildRound(d).round!;
    expect(tarotModule.decodeRound(tarotModule.encodeRound(r)).miseres).toEqual(r.miseres);
    expect(buildRound(draftFromRound(r, false)).round).toEqual(r);
    expect(tarotModule.decodeRound(tarotModule.encodeRound(base)).miseres).toBeUndefined(); // ancienne manche : aucun blanc
    expect(summarize({ ...base, miseres: [{ joueurId: "B", type: "ATOUT" }] }, (id) => `J${id}`).detail).toMatch(/blanc d'atout \(JB\)$/);
  });

  it("résumé de manche", () => {
    const s = summarize(round({ poignee: "SIMPLE", poigneeCamp: "ATTAQUE" }), (id) => `J${id}`);
    expect(s.headline).toBe("JA · Garde");
    expect(s.detail).toBe("1 bout · 56 pts · contrat réussi de 5 · poignée simple (attaque)");
  });
});

describe("Skyjo", () => {
  it("score doublé si le finisseur n'est pas strictement le plus bas", () => {
    expect(calculerSkyjo({ scores: { A: 20, B: 15 }, finisherId: "A" }).points).toEqual({ A: 40, B: 15 });
    expect(calculerSkyjo({ scores: { A: 15, B: 15 }, finisherId: "A" }).points).toEqual({ A: 30, B: 15 });
    expect(calculerSkyjo({ scores: { A: 10, B: 15 }, finisherId: "A" }).points).toEqual({ A: 10, B: 15 });
    expect(calculerSkyjo({ scores: { A: -3, B: -5 }, finisherId: "A" }).points).toEqual({ A: -3, B: -5 });
    expect(calculerSkyjo({ scores: { A: 0, B: 0 }, finisherId: "A" }).points).toEqual({ A: 0, B: 0 });
  });

  it("formulaire : saisie complète, signe moins, bornes", () => {
    const names = (id: string) => id;
    let d = emptySkyjoDraft(["A", "B"]);
    expect(buildSkyjo(d, names).error).toMatch(/terminé/); // champs vides = 0, il manque juste qui a fini
    expect(buildSkyjo({ ...d, finisherId: "A" }, names).round).toEqual({ scores: { A: 0, B: 0 }, finisherId: "A" });
    d = { ...d, texts: { A: "5", B: "3" }, negatives: ["B"] };
    expect(buildSkyjo(d, names).error).toMatch(/terminé/);
    d = { ...d, finisherId: "B" };
    expect(buildSkyjo(d, names).round).toEqual({ scores: { A: 5, B: -3 }, finisherId: "B" });
    expect(buildSkyjo({ ...d, texts: { A: "200", B: "3" } }, names).error).toMatch(/impossible/);
    expect(buildSkyjo({ ...d, texts: { A: "2,5", B: "3" } }, names).error).toMatch(/entier/);
  });

  it("module : encodage et totaux", () => {
    const raw = skyjoModule.encodeRound({ scores: { A: 1, B: 2 }, finisherId: "A" });
    expect(skyjoModule.decodeRound(raw)).toEqual({ scores: { A: 1, B: 2 }, finisherId: "A" });
  });
});

describe("Compteur libre et cœur", () => {
  it("champ vide = 0 (même si tout est vide), négatif refusé si interdit", () => {
    const n = (id: string) => id;
    expect(buildFree(emptyFreeDraft(["A", "B"]), n).round).toEqual({ points: { A: 0, B: 0 } });
    expect(buildFree({ players: ["A", "B"], texts: { A: "12,5" }, negatives: [] }, n).round).toEqual({ points: { A: 12.5, B: 0 } });
    expect(buildFree({ players: ["A"], texts: { A: "4" }, negatives: ["A"] }, n, false).error).toMatch(/négatif/);
    expect(FREE.decodeRound(FREE.encodeRound({ points: { A: 1 } }))).toEqual({ points: { A: 1 } });
  });

  it("formats et lecture de nombres", () => {
    expect(plain(56)).toBe("56");
    expect(plain(56.5)).toBe("56,5");
    expect(signed(60)).toBe("+60");
    expect(signed(-31)).toBe("−31");
    expect(signed(0)).toBe("0");
    expect(parseScore("12,5")).toBe(12.5);
    expect(parseScore("-4")).toBe(-4);
    expect(parseScore("4", true)).toBe(-4);
    expect(parseScore("abc")).toBeNull();
    expect(parseScore("")).toBeNull();
  });

  it("objectif de points", () => {
    const players = [{ id: "A", name: "Ana" }, { id: "B", name: "Bob" }];
    expect(describeTarget(players, { A: 10, B: 20 }, null, true)).toBeNull();
    expect(describeTarget(players, { A: 10, B: 20 }, 100, true)).toBe("Objectif : 100 points");
    expect(describeTarget(players, { A: 10, B: 20 }, 66, true, true)).toBe("Le premier à 66 a perdu")
    expect(describeTarget(players, { A: 10, B: 70 }, 66, true, true)).toBe("Bob a atteint 66 : fin de partie. En tête : Ana (10).");
    expect(describeTarget(players, { A: 50, B: 101 }, 100, true)).toBe("Objectif de 100 atteint par Bob. En tête : Ana (50).");
  });
});

import { adjustRound, changesOf, lowestWinsFor, modeOf, negateRound, startOf, winnerRound } from "./counter";

describe("Compteur libre : modes", () => {
  it("mode par défaut : points par manche ; modes inconnus ignorés", () => {
    expect(modeOf({})).toBe("points");
    expect(modeOf({ mode: "wins" })).toBe("wins");
    expect(modeOf({ mode: "n'importe quoi" })).toBe("points");
  });
  it("points de départ : vies 3, décompte 301, sinon 0 ; réglable", () => {
    expect(startOf({})).toBe(0);
    expect(startOf({ mode: "lives" })).toBe(3);
    expect(startOf({ mode: "countdown" })).toBe(301);
    expect(startOf({ mode: "countdown", start: "501" })).toBe(501);
    expect(startOf({ mode: "points", start: "50" })).toBe(0);
    expect(startOf({ mode: "lives", start: "-2" })).toBe(3);
  });
  it("sens du jeu selon le mode", () => {
    expect(lowestWinsFor({ mode: "countdown" })).toBe(true);
    expect(lowestWinsFor({ mode: "wins", lowestWins: "true" })).toBe(false);
    expect(lowestWinsFor({ mode: "lives" })).toBe(false);
    expect(lowestWinsFor({ mode: "points", lowestWins: "true" })).toBe(true);
    expect(lowestWinsFor({})).toBe(false);
  });
  it("manches de chaque mode", () => {
    const ids = ["A", "B", "C"];
    expect(winnerRound(ids, ["B"]).points).toEqual({ A: 0, B: 1, C: 0 });
    expect(winnerRound(ids, ["A", "C"]).points).toEqual({ A: 1, B: 0, C: 1 });
    expect(adjustRound(ids, "C", -1).points).toEqual({ A: 0, B: 0, C: -1 });
    expect(negateRound({ points: { A: 60, B: 0, C: -5 } }).points).toEqual({ A: -60, B: 0, C: 5 });
    expect(changesOf(adjustRound(ids, "B", 5), ids)).toEqual([{ id: "B", delta: 5 }]);
  });
});

import { emptyFlip7Hand, flip7Score, withBonusToggled, withNumberToggled } from "./flip7";

describe("Flip 7 : décompte d'une main", () => {
  it("refuse un 8e numéro (la manche s'arrête au 7e) mais permet d'en retirer", () => {
    let h = emptyFlip7Hand();
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8]) h = withNumberToggled(h, n);
    expect(h.numbers).toHaveLength(7);
    expect(h.numbers).not.toContain(7);
    h = withNumberToggled(h, 3);
    expect(h.numbers).toHaveLength(6);
    h = withNumberToggled(h, 7);
    expect(h.numbers).toContain(7);
  });
  it("additionne les numéros et les bonus", () => {
    let h = emptyFlip7Hand();
    expect(flip7Score(h).total).toBe(0);
    for (const n of [3, 8, 12]) h = withNumberToggled(h, n);
    h = withBonusToggled(h, 4);
    expect(flip7Score(h).total).toBe(27);
  });
  it("le ×2 ne double que les numéros", () => {
    let h = { ...emptyFlip7Hand(), doubled: true };
    for (const n of [5, 6]) h = withNumberToggled(h, n);
    h = withBonusToggled(h, 10);
    expect(flip7Score(h).total).toBe(32);
  });
  it("sept numéros différents : +15", () => {
    let h = emptyFlip7Hand();
    for (const n of [0, 1, 2, 3, 4, 5, 6]) h = withNumberToggled(h, n);
    const r = flip7Score(h);
    expect(r.flip7).toBe(true);
    expect(r.total).toBe(21 + 15);
  });
  it("toucher deux fois un numéro le retire", () => {
    const h = withNumberToggled(withNumberToggled(emptyFlip7Hand(), 7), 7);
    expect(h.numbers).toEqual([]);
  });
});

import { makeTapCounter } from "../betaMode";

describe("Mode bêta : 5 touches rapprochées", () => {
  it("se déclenche à la 5ᵉ touche en moins de 3 s", () => {
    let t = 0;
    const tap = makeTapCounter(() => t);
    const results = [0, 500, 1000, 1500, 2000].map((x) => { t = x; return tap(); });
    expect(results).toEqual([false, false, false, false, true]);
  });
  it("trop espacées : rien", () => {
    let t = 0;
    const tap = makeTapCounter(() => t);
    expect([0, 1500, 3100, 4700, 6300].map((x) => { t = x; return tap(); })).toEqual([false, false, false, false, false]);
  });
});
