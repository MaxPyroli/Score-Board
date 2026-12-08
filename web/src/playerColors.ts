// Couleurs de joueur (facultatives), comme les pions des jeux de société (Carcassonne, Aventuriers du Rail…).
// On garde le NOM de la couleur dans la partie (pas le code), pour rester compatible entre appareils et versions.
export const PLAYER_COLORS = [
  { id: "rouge", label: "Rouge", hex: "#d9372b" },
  { id: "bleu", label: "Bleu", hex: "#2b6fd9" },
  { id: "vert", label: "Vert", hex: "#2f9e4f" },
  { id: "jaune", label: "Jaune", hex: "#f0c419" },
  { id: "noir", label: "Noir", hex: "#3a3128" },
  { id: "rose", label: "Rose", hex: "#e86aa8" },
  { id: "orange", label: "Orange", hex: "#f08a24" },
  { id: "gris", label: "Gris", hex: "#8b9199" },
] as const;

export type PlayerColorId = (typeof PLAYER_COLORS)[number]["id"];

export const isPlayerColor = (v: unknown): v is PlayerColorId => PLAYER_COLORS.some((c) => c.id === v);
export const colorHex = (id: string | undefined): string | undefined => PLAYER_COLORS.find((c) => c.id === id)?.hex;
