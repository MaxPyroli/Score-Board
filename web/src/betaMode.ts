import { useEffect, useState } from "react";
import { IS_BETA } from "./channel";

// « Mode bêta » : les nouveautés pas encore officielles (jeux marqués `beta`) restent cachées dans la version publique.
// On les débloque sur cet appareil en touchant 5 fois de suite le numéro de version, en bas de l'accueil (ruban « BÊTA » alors affiché).
// Sur le site de test, le mode est toujours actif.

const KEY = "scoreboard.betaMode";
const EVENT = "scoreboard:betaMode";

export function betaModeEnabled(): boolean {
  if (IS_BETA) return true;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function apply(on: boolean) {
  if (IS_BETA || typeof document === "undefined") return;
  if (on) document.documentElement.dataset.channel = "beta";
  else delete document.documentElement.dataset.channel;
}
apply(betaModeEnabled());

export function setBetaMode(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch { /* sans importance */ }
  apply(on);
  window.dispatchEvent(new Event(EVENT));
}

export function useBetaMode(): boolean {
  const [on, setOn] = useState(betaModeEnabled);
  useEffect(() => {
    const update = () => setOn(betaModeEnabled());
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); };
  }, []);
  return on;
}

export const TAPS_TO_TOGGLE = 5;
const WINDOW_MS = 3000;

/** Compteur de touches rapprochées : renvoie vrai à la 5ᵉ touche (délai de 3 s entre la première et la dernière). */
export function makeTapCounter(now: () => number = Date.now) {
  let times: number[] = [];
  return () => {
    const t = now();
    times = [...times.filter((x) => t - x < WINDOW_MS), t];
    if (times.length >= TAPS_TO_TOGGLE) { times = []; return true; }
    return false;
  };
}
