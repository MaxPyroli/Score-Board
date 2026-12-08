import { useState } from "react";
import { Dialog } from "./components";
import {
  emptyFlip7Entry, entryScore, flip7Score, numberHue, withBonusToggled, withNumberToggled,
  FLIP7_BONUSES, FLIP7_NUMBERS, FLIP7_SEVEN, FLIP7_SEVEN_BONUS, type Flip7Entry,
} from "../games/flip7";

type Kind = { kind: "number"; value: number } | { kind: "bonus"; value: number } | { kind: "double" };

/** Carte dessinée pour l'appli (pas les illustrations officielles) : coin, gros chiffre, couleur propre à chaque valeur. */
export function FlipCard({ card, selected, mini, onClick, label, disabled }: { card: Kind; selected?: boolean; mini?: boolean; onClick?(): void; label?: string; disabled?: boolean }) {
  const text = card.kind === "number" ? String(card.value) : card.kind === "bonus" ? `+${card.value}` : "×2";
  const style = card.kind === "number" ? ({ "--hue": numberHue(card.value) } as React.CSSProperties) : undefined;
  const cls = `f7-card ${card.kind} ${selected ? "on" : ""} ${mini ? "mini" : ""}`;
  const body = (
    <>
      <span className="corner">{text}</span>
      <span className="big">{text}</span>
    </>
  );
  return onClick ? (
    <button type="button" className={cls} style={style} aria-pressed={!!selected} aria-label={label ?? text} disabled={disabled} onClick={onClick}>{body}</button>
  ) : (
    <span className={cls} style={style} aria-hidden="true">{body}</span>
  );
}

/** Cartes d'une main en éventail serré (aperçu dans la liste des joueurs). */
export function HandPreview({ entry }: { entry: Flip7Entry }) {
  if (entry.busted) return <span className="f7-bust">💥 doublon</span>;
  const cards: Kind[] = [
    ...[...entry.hand.numbers].sort((a, b) => a - b).map((value) => ({ kind: "number" as const, value })),
    ...[...entry.hand.bonuses].sort((a, b) => a - b).map((value) => ({ kind: "bonus" as const, value })),
    ...(entry.hand.doubled ? [{ kind: "double" as const }] : []),
  ];
  if (!cards.length) return null;
  return (
    <span className="f7-fan" aria-hidden="true">
      {cards.map((c, i) => <FlipCard key={i} card={c} mini />)}
    </span>
  );
}

/** Fenêtre de comptage des cartes d'un joueur. */
export function Flip7Sheet({ name, initial, onSave, onClose }: { name: string; initial: Flip7Entry; onSave(e: Flip7Entry): void; onClose(): void }) {
  const [e, setE] = useState<Flip7Entry>(initial);
  const [byHand, setByHand] = useState(initial.manual !== null);
  const score = flip7Score(e.hand);
  const total = entryScore(e);
  const distinct = new Set(e.hand.numbers).size;
  const change = (f: (h: Flip7Entry["hand"]) => Flip7Entry["hand"]) => setE((x) => ({ ...x, busted: false, manual: null, hand: f(x.hand) }));

  return (
    <Dialog title={`Cartes de ${name}`} onClose={onClose}>
      <div className={`f7-table ${e.busted ? "busted" : ""} ${score.flip7 && !e.busted ? "flip7" : ""}`}>
        {e.busted ? (
          <strong className="f7-banner bust">💥 Doublon : éliminé, 0 point</strong>
        ) : score.flip7 ? (
          <strong className="f7-banner gold">FLIP 7 ! +{FLIP7_SEVEN_BONUS}</strong>
        ) : (
          <span className="f7-progress" aria-label={`${distinct} numéros sur ${FLIP7_SEVEN}`}>
            {Array.from({ length: FLIP7_SEVEN }, (_, i) => <i key={i} className={i < distinct ? "on" : ""} />)}
            <small>{distinct} / {FLIP7_SEVEN} numéros</small>
          </span>
        )}
        <HandPreview entry={{ ...e, busted: false }} />
      </div>

      {!byHand && (
        <>
          <p className="hint">Numéros devant le joueur (jamais deux fois le même, 7 au maximum : au 7ᵉ la manche s'arrête) :</p>
          <div className="f7-grid">
            {FLIP7_NUMBERS.map((n) => (
              <FlipCard key={n} card={{ kind: "number", value: n }} selected={e.hand.numbers.includes(n)} disabled={!e.hand.numbers.includes(n) && distinct >= FLIP7_SEVEN} onClick={() => change((h) => withNumberToggled(h, n))} />
            ))}
          </div>
          <p className="hint">Cartes bonus :</p>
          <div className="f7-grid bonus">
            {FLIP7_BONUSES.map((n) => (
              <FlipCard key={n} card={{ kind: "bonus", value: n }} selected={e.hand.bonuses.includes(n)} onClick={() => change((h) => withBonusToggled(h, n))} />
            ))}
            <FlipCard card={{ kind: "double" }} selected={e.hand.doubled} onClick={() => change((h) => ({ ...h, doubled: !h.doubled }))} label="Fois deux" />
          </div>
        </>
      )}
      {byHand && (
        <label className="f7-manual">
          <span className="hint">Total de la manche pour {name} :</span>
          <input className="field wide" inputMode="decimal" autoComplete="off" placeholder="0" aria-label={`Total de ${name}`}
            value={e.manual ?? ""} onChange={(ev) => setE((x) => ({ ...x, busted: false, manual: ev.target.value }))} />
        </label>
      )}

      {!byHand && (
        <button
          type="button" className={`btn outline full f7-bust ${e.busted ? "on" : ""}`} aria-pressed={e.busted}
          onClick={() => setE((x) => ({ ...x, busted: !x.busted }))}
        >
          {e.busted ? "💥 Doublon : éliminé, 0 point (annuler)" : "💥 Doublon (éliminé, 0 point)"}
        </button>
      )}
      <div className="f7-links">
        {!byHand && (e.hand.numbers.length > 0 || e.hand.bonuses.length > 0 || e.hand.doubled) && (
          <button type="button" className="link-small" onClick={() => setE(emptyFlip7Entry())}>Tout décocher</button>
        )}
        <button
          type="button" className="link-small"
          onClick={() => { setByHand((b) => !b); setE((x) => ({ ...x, busted: false, manual: byHand ? null : String(entryScore(x) ?? 0) })); }}
        >{byHand ? "← Compter les cartes" : "Taper le total à la main"}</button>
      </div>

      <div className="f7-foot">
      <p className="f7-total">{total === null ? "Total invalide" : <><strong>{total}</strong> point{total > 1 ? "s" : ""}</>}</p>
      <div className="buttons">
        <button className="btn outline" onClick={onClose}>Annuler</button>
        <button className="btn" disabled={total === null} onClick={() => onSave(e)}>Valider</button>
      </div>
      </div>
    </Dialog>
  );
}
