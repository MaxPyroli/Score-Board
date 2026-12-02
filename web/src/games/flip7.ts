// Flip 7 : décompte d'un joueur pour une manche, à partir de ses cartes.
// Cartes numérotées 0 à 12 (un joueur ne peut pas en avoir deux identiques : il « saute »), cartes bonus +2 à +10 et ×2.
// Sept numéros différents = « Flip 7 » : +15 points. Le ×2 ne double que les cartes numérotées.
export const FLIP7_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export const FLIP7_BONUSES = [2, 4, 6, 8, 10] as const;
export const FLIP7_SEVEN_BONUS = 15;
export const FLIP7_SEVEN = 7;

export interface Flip7Hand {
  numbers: number[];
  bonuses: number[];
  doubled: boolean;
}

export const emptyFlip7Hand = (): Flip7Hand => ({ numbers: [], bonuses: [], doubled: false });

export interface Flip7Result {
  numbersTotal: number;
  bonusesTotal: number;
  flip7: boolean;
  total: number;
}

export function flip7Score(h: Flip7Hand): Flip7Result {
  const distinct = [...new Set(h.numbers)];
  const sum = distinct.reduce((a, b) => a + b, 0);
  const numbersTotal = h.doubled ? sum * 2 : sum;
  const bonusesTotal = [...new Set(h.bonuses)].reduce((a, b) => a + b, 0);
  const flip7 = distinct.length >= FLIP7_SEVEN;
  return { numbersTotal, bonusesTotal, flip7, total: numbersTotal + bonusesTotal + (flip7 ? FLIP7_SEVEN_BONUS : 0) };
}

const toggled = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
export const withNumberToggled = (h: Flip7Hand, n: number): Flip7Hand => ({ ...h, numbers: toggled(h.numbers, n) });
export const withBonusToggled = (h: Flip7Hand, n: number): Flip7Hand => ({ ...h, bonuses: toggled(h.bonuses, n) });
