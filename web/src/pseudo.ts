// Pseudo de cet appareil dans les salons (gardé pour ne pas le retaper).
const KEY = "scoreboard.pseudo";

export function loadPseudo(): string {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

export function savePseudo(name: string): void {
  try { localStorage.setItem(KEY, name); } catch { /* sans importance */ }
}
