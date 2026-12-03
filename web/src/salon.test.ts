import { describe, expect, it } from "vitest";
import { JOIN_REQUEST } from "./core";
import { cleanPseudo, membersOf, parseSalon, salonPayload } from "./salon";

describe("Salon : contenu et membres", () => {
  it("reconnaît un salon et son hôte, rien d'autre", () => {
    expect(parseSalon(salonPayload("abc"))).toEqual({ host: "abc" });
    expect(parseSalon(JSON.stringify({ v: 1, type: "snapshot", match: {} }))).toBeNull();
    expect(parseSalon("pas du json")).toBeNull();
    expect(parseSalon(JSON.stringify({ v: 1, type: "salon" }))).toBeNull();
  });

  it("pseudo : espaces retirés, vide ou trop long refusé", () => {
    expect(cleanPseudo("  Léa   B ")).toBe("Léa B");
    expect(cleanPseudo("   ")).toBeNull();
    expect(cleanPseudo("x".repeat(21))).toBeNull();
    expect(cleanPseudo("x".repeat(20))).toBe("x".repeat(20));
  });

  it("membres : seuls ceux qui ont un pseudo, l'hôte en premier, puis ordre alphabétique", () => {
    const claims = [
      { uid: "u3", p: JOIN_REQUEST, n: "Zoé" },
      { uid: "u1", p: JOIN_REQUEST, n: "Tom" },
      { uid: "host", p: JOIN_REQUEST, n: "Léo" },
      { uid: "u4", p: "", n: "Intrus" },
      { uid: "u5", p: JOIN_REQUEST },
    ];
    const m = membersOf(claims, "host", "u1");
    expect(m.map((x) => x.name)).toEqual(["Léo", "Tom", "Zoé"]);
    expect(m[0].host).toBe(true);
    expect(m[1].you).toBe(true);
    expect(m[2].you).toBe(false);
  });
});
