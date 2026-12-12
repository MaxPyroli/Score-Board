import { PlusMinus } from "./PlusMinus";
import { useState, type CSSProperties } from "react";
import { colorHex } from "../playerColors";
import { parseScore, type StoredMatch } from "../core";
import type { GameDefinition } from "../games/registry";
import { tryBuildRound, type Entries, type Entry } from "../guestEntry";
import { Dialog } from "./components";

/** Champ « mon score » avec bouton de signe (+ par défaut, − au toucher) : renvoie le texte signé (« -3 »). */
function ScoreField({ onSubmit, withFinisher, allowNegative, submitLabel, initial }: {
  onSubmit(entry: Entry): void;
  withFinisher: boolean;
  allowNegative: boolean;
  submitLabel: string;
  initial?: Entry;
}) {
  const initScore = initial?.score ?? "";
  const [text, setText] = useState(initScore.replace(/^-/, ""));
  const [neg, setNeg] = useState(initScore.startsWith("-"));
  const [finisher, setFinisher] = useState(initial?.finisher ?? false);
  const empty = text.trim() === ""; // champ vide = 0 (le « 0 » grisé est une vraie valeur)
  const signed = empty ? "0" : (neg ? "-" : "") + text.trim();
  const valid = parseScore(signed) !== null;
  return (
    <div className="entry-field">
      {allowNegative && (
        <button type="button" className={`chip sign ${neg ? "on" : ""}`} aria-pressed={neg} aria-label={`Signe du score : ${neg ? "négatif" : "positif"} (toucher pour changer)`} onClick={() => setNeg(!neg)}><PlusMinus plus={!neg} /></button>
      )}
      <input
        className="field" inputMode="decimal" autoComplete="off" placeholder="0" aria-label="Score" value={text} autoFocus
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && valid) onSubmit({ score: signed, finisher }); }}
      />
      {withFinisher && (
        <button type="button" className={`chip ${finisher ? "on" : ""}`} aria-pressed={finisher} onClick={() => setFinisher(!finisher)}>
          A terminé
        </button>
      )}
      <button type="button" className="btn small" disabled={!valid} onClick={() => onSubmit({ score: signed, finisher })}>{submitLabel}</button>
    </div>
  );
}

/**
 * Saisie des scores de la manche en Play Party (Skyjo, 6 qui prend, Compteur libre…) : le même écran pour tout le monde,
 * une ligne par joueur qui se remplit en direct. Chacun ne modifie que sa ligne ; l'hôte remplit aussi celles des joueurs sans l'appli.
 * Une ligne qu'on ne peut pas modifier est plate (pas de relief : ce n'est pas un bouton).
 */
export function RoundOnline({ match, game, entries, meId, isHost, online, onSendMine, onSendFor }: {
  match: StoredMatch;
  game: GameDefinition;
  entries: Entries;
  /** Joueur représenté par cet appareil. */
  meId: string | null;
  isHost: boolean;
  /** Joueurs connectés avec l'appli (l'hôte ne saisit pas à leur place). */
  online: string[];
  onSendMine(entry: Entry): void;
  onSendFor(playerId: string, entry: Entry): void;
}) {
  const cfg = game.guestEntry!(match)!;
  const attempt = tryBuildRound(game, match, entries);
  const [editing, setEditing] = useState<string | null>(null);
  const canEdit = (id: string) => id === meId || (isHost && !online.includes(id));
  const waiting = match.players.filter((p) => !entries[p.id]).map((p) => p.name);
  const editingPlayer = match.players.find((p) => p.id === editing);
  return (
    <>
      <div className="card entry-card f7-online">
        <strong>Manche {match.rounds.length + 1}</strong>
        <span className="hint">{meId ? "Touche ta ligne pour saisir ton score" : "Les lignes se remplissent au fur et à mesure"}{cfg.finisher ? " (et indique si c'est toi qui as terminé)" : ""}.</span>
        <div className="f7-players">
          {match.players.map((p) => {
            const e = entries[p.id];
            const editable = canEdit(p.id);
            const body = (
              <>
                <span className={`f7-name ${p.id === meId ? "me" : ""}`}>{p.name}</span>
                <span className="f7-hand">
                  {e ? <span className="hint">{e.finisher ? "★ a terminé" : "✓ envoyé"}</span>
                    : editable ? <span className="hint">Saisir le score</span>
                    : <span className="hint">{online.includes(p.id) || p.id === meId ? "en attente…" : "à saisir par l'hôte"}</span>}
                </span>
                {e && <span className={`token ${colorHex(p.color) ? "pc" : ""}`} style={{ "--pc": colorHex(p.color) } as CSSProperties}>{e.score}</span>}
              </>
            );
            return editable ? (
              <div key={p.id} className={`f7-player ${e ? "done" : ""}`}>
                <button type="button" className="f7-open" onClick={() => setEditing(p.id)}>{body}</button>
              </div>
            ) : (
              <div key={p.id} className={`f7-player flat ${e ? "done" : ""}`}>
                <div className="f7-open">{body}</div>
              </div>
            );
          })}
        </div>
        {"error" in attempt
          ? <span className="error">{attempt.error}</span>
          : <span className="hint">{waiting.length === 0 ? "Tout le monde a saisi : la manche va s'ajouter." : `On attend plus que : ${waiting.join(", ")}.`}</span>}
      </div>
      {editingPlayer && (
        <Dialog title={`Score de ${editingPlayer.name}`} onClose={() => setEditing(null)}>
          <ScoreField
            key={editingPlayer.id} initial={entries[editingPlayer.id]} withFinisher={cfg.finisher} allowNegative={cfg.allowNegative} submitLabel="Envoyer"
            onSubmit={(entry) => { if (editingPlayer.id === meId) onSendMine(entry); else onSendFor(editingPlayer.id, entry); setEditing(null); }}
          />
        </Dialog>
      )}
    </>
  );
}
