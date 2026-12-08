import { describe, expect, it } from "vitest";
import { colorHex, isPlayerColor, PLAYER_COLORS } from "./playerColors";

describe("couleurs de joueur", () => {
  it("reconnaît seulement les couleurs connues", () => {
    expect(isPlayerColor("rouge")).toBe(true);
    expect(isPlayerColor("#ff0000")).toBe(false);
    expect(isPlayerColor(undefined)).toBe(false);
  });
  it("donne le code d'une couleur, et rien pour une couleur inconnue", () => {
    expect(colorHex("bleu")).toBe("#2b6fd9");
    expect(colorHex("fuchsia")).toBeUndefined();
    expect(new Set(PLAYER_COLORS.map((c) => c.hex)).size).toBe(PLAYER_COLORS.length);
  });
});
