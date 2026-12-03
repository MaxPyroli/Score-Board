// « Salon » : la connexion entre appareils, indépendante des jeux (voir session.ts : HostSession côté hôte, SpectatorSession côté invité).
// Ce fichier ne garde que les petits outils communs : pseudo.
export { MAX_PSEUDO, membersOf, parseSalon, salonPayload, type Member } from "./session";
import { MAX_PSEUDO } from "./session";

/** Pseudo valide : non vide, 20 caractères au plus, espaces superflus retirés. `null` sinon. */
export function cleanPseudo(raw: string): string | null {
  const s = raw.trim().replace(/\s+/g, " ");
  return s && s.length <= MAX_PSEUDO ? s : null;
}
