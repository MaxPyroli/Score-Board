// « Moteur de bouton » : un seul mécanisme pour tous les boutons de l'appli.
// Au clic, on retient l'action un court instant pour que l'animation d'enfoncement (classe `pressed`) soit toujours visible,
// puis on la rejoue. Aucun besoin de lister chaque nouveau bouton : tout bouton en profite, sauf ceux qui s'écartent
// explicitement (liens texte, cartes à cocher en rafale, ou n'importe quel élément marqué `data-press="off"`).
const TARGET = "button, a.btn, [role='button']";
const OPT_OUT = ".link, .link-small, .f7-card, [data-press='off']";
export const PRESS_MS = 140;

export function installPressEngine(): void {
  if (typeof document === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  let replaying: Element | null = null;
  document.addEventListener("click", (e) => {
    const el = (e.target as Element | null)?.closest?.(TARGET) as HTMLElement | null;
    if (!el || el === replaying || el.matches(OPT_OUT) || (el as HTMLButtonElement).disabled) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (el.classList.contains("pressed")) return; // double clic pendant l'animation : ignoré
    el.classList.add("pressed");
    window.setTimeout(() => {
      el.classList.remove("pressed");
      replaying = el;
      el.click();
      replaying = null;
    }, PRESS_MS);
  }, true);
}
