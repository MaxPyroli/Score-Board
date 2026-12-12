import { useState, type CSSProperties } from "react";
import { colorHex } from "../playerColors";
import type { StoredMatch } from "../core";
import { plain } from "../core";
import { emptyFlip7Entry, entryScore, type Flip7Entry } from "../games/flip7";
import type { Entries, Entry } from "../guestEntry";
import { Flip7Sheet, HandPreview } from "./Flip7Cards";

/**
 * Flip 7 en Play Party : le même écran pour tout le monde (les lignes des joueurs), qui se met à jour au fur et à mesure que
 * les scores arrivent. Chacun ne remplit que sa propre ligne ; l'hôte remplit aussi celles des joueurs sans l'appli.
 * Une ligne qu'on ne peut pas modifier est plate (pas de relief : ce n'est pas un bouton).
 */
export function Flip7Online({ match, entries, meId, isHost, online, onSendMine, onSendFor, onClearMine, onClearFor }: {
  match: StoredMatch;
  entries: Entries;
  /** Joueur représenté par cet appareil. */
  meId: string | null;
  isHost: boolean;
  /** Joueurs connectés avec l'appli (l'hôte ne saisit pas à leur place). */
  online: string[];
  onSendMine(entry: Entry): void;
  onSendFor(playerId: string, entry: Entry): void;
  /** Retire la saisie d'un joueur (annuler un doublon). */
  onClearMine(): void;
  onClearFor(playerId: string): void;
}) {
  const round = match.rounds.length;
  // Cartes comptées sur cet appareil (pour rouvrir la fenêtre telle qu'on l'a laissée) ; propres à la manche.
  const [hands, setHands] = useState<Record<string, Flip7Entry>>({});
  // Saisie qu'avait un joueur avant d'appuyer sur « Doublon » : on la remet si on annule le doublon.
  const [before, setBefore] = useState<Record<string, { hand?: Flip7Entry; entry: Entry }>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const handKey = (id: string) => `${round}:${id}`;
  const canEdit = (id: string) => id === meId || (isHost && !online.includes(id));
  const send = (id: string, e: Flip7Entry) => {
    const score = entryScore(e);
    if (score === null) return;
    setHands((h) => ({ ...h, [handKey(id)]: e }));
    const entry: Entry = { score: String(score), finisher: false };
    if (id === meId) onSendMine(entry); else onSendFor(id, entry);
  };
  const waiting = match.players.filter((p) => !entries[p.id]).map((p) => p.name);
  const initialFor = (id: string): Flip7Entry => {
    const saved = hands[handKey(id)];
    if (saved) return saved;
    const e = entries[id];
    return e ? { ...emptyFlip7Entry(), manual: e.score } : emptyFlip7Entry();
  };
  return (
    <>
      <div className="card entry-card f7-online">
        <strong>Manche {round + 1}</strong>
        <span className="hint">{meId ? "Touche ta ligne pour compter tes cartes. Les autres lignes se remplissent toutes seules." : "Les lignes se remplissent au fur et à mesure."}</span>
        <div className="f7-players">
          {match.players.map((p) => {
            const e = entries[p.id];
            const mine = p.id === meId;
            const editable = canEdit(p.id);
            const hand = hands[handKey(p.id)];
            const isBust = !!e && (hand ? hand.busted : e.score === "0");
            const body = (
              <>
                <span className={`f7-name ${mine ? "me" : ""}`}>{p.name}</span>
                <span className="f7-hand">
                  {hand && e ? <HandPreview entry={hand} />
                    : e ? <span className="hint">{isBust ? "💥 doublon" : "✓ envoyé"}</span>
                    : editable ? <span className="hint">Compter les cartes</span>
                    : <span className="hint">{online.includes(p.id) || p.id === meId ? "en attente…" : "à saisir par l'hôte"}</span>}
                </span>
                {e && <span className={`token ${colorHex(p.color) ? "pc" : ""}`} style={{ "--pc": colorHex(p.color) } as CSSProperties}>{plain(Number(e.score))}</span>}
              </>
            );
            return editable ? (
              <div key={p.id} className={`f7-player ${e ? "done" : ""} ${e && Number(e.score) === 0 ? "bust" : ""}`}>
                <button type="button" className="f7-open" onClick={() => setEditing(p.id)}>{body}</button>
                <button
                  type="button" className={`chip f7-bustbtn ${isBust ? "on" : ""}`} aria-pressed={isBust}
                  aria-label={isBust ? `${p.name} : doublon (annuler)` : `${p.name} : doublon`} title="Doublon : éliminé de la manche, 0 point"
                  onClick={() => {
                    const key = handKey(p.id);
                    if (isBust) {
                      const prev = before[key];
                      if (prev) {
                        // On remet ce qui était saisi avant le doublon.
                        if (prev.hand) setHands((h) => ({ ...h, [key]: prev.hand! })); else setHands((h) => { const n = { ...h }; delete n[key]; return n; });
                        if (mine) onSendMine(prev.entry); else onSendFor(p.id, prev.entry);
                      } else {
                        setHands((h) => { const n = { ...h }; delete n[key]; return n; });
                        if (mine) onClearMine(); else onClearFor(p.id);
                      }
                    } else {
                      if (e) setBefore((b) => ({ ...b, [key]: { hand, entry: e } }));
                      send(p.id, { ...emptyFlip7Entry(), busted: true });
                    }
                  }}
                >💥</button>
              </div>
            ) : (
              <div key={p.id} className={`f7-player flat ${e ? "done" : ""}`}>
                <div className="f7-open">{body}</div>
              </div>
            );
          })}
        </div>
        <span className="hint">{waiting.length === 0 ? "Tout le monde a saisi : la manche va s'ajouter." : `On attend plus que : ${waiting.join(", ")}.`}</span>
      </div>
      {editing && (
        <Flip7Sheet
          key={editing}
          name={match.players.find((p) => p.id === editing)?.name ?? ""}
          initial={initialFor(editing)}
          onClose={() => setEditing(null)}
          onSave={(e) => { send(editing, e); setEditing(null); }}
        />
      )}
    </>
  );
}
