import { colorHex } from "../playerColors";
import { useEffect, useMemo, useState } from "react";
import { clearDrafts, draftScope, useDraft } from "../draftState";
import { Chip, Chips, PlayerGrid, RulesButton, Score, Section, Stepper, TopBar } from "./components";
import { PlusMinus } from "./PlusMinus";
import { WonderBadge, type WonderSymbol } from "./WonderIcons";
import { RulesSheet } from "./RulesSheet";
import { plain, type GameModule, type StoredMatch } from "../core";
import type { EditorProps } from "../games/registry";
import {
  atoutsRequis, buildRound, calculer, CHELEM_CHOICES, CONTRACTS, draftFromRound, draftStep, initialDraft, POIGNEES,
  MISERES, MISERE_POINTS, pointsDefense, pointsVerrouilles, seuilRequis, tarotModule, TOTAL_POINTS, withChelem, withMisereToggled, withPoints, withPointsDelta,
  type TarotDraft,
} from "../games/tarot";
import { buildSkyjo, calculerSkyjo, emptySkyjoDraft, skyjoDraftFrom, skyjoModule, type SkyjoDraft } from "../games/skyjo";
import {
  MAX_STATIONS, ROUTE_POINTS, buildRail, draftFromSheet, emptyDraftSheet, railConfig, railModule, routesPoints, sheetTotal,
  type RailDraftSheet,
} from "../games/rail";
import { buildSushi, draftFromSheet as sushiDraftFrom, fieldsFor, ROUNDS_BEFORE_DESSERT, scoreSushi, sushiConfig, sushiModule, type SushiDraftSheet } from "../games/sushi";
import {
  buildWonders, draftFromSheet as wonderDraftFrom, emptyDraft as emptyWonderDraft, sevenWondersModule,
  type WonderDraft,
} from "../games/sevenwonders";
import { emptyFlip7Entry, entryScore, type Flip7Entry } from "../games/flip7";
import { Flip7Sheet, HandPreview } from "./Flip7Cards";
import { FLIP7, buildFree, changesOf, emptyFreeDraft, freeDraftFrom, negateRound, winnerRound, type FreeDraft, type FreeRound } from "../games/counter";

const title = (match: StoredMatch, index: number | null) =>
  match.moduleId === "rail" || match.moduleId === "sevenwonders"
    ? (index !== null ? "Modifier le décompte final" : "Décompte final")
    : match.moduleId === "sushi" && match.settings.assistant === "true"
    ? (() => {
        const at = index ?? match.rounds.length;
        return at >= ROUNDS_BEFORE_DESSERT ? (index !== null ? "Modifier les desserts" : "Desserts") : index !== null ? `Modifier la manche ${at + 1}` : `Manche ${at + 1}`;
      })()
    : index !== null ? `Modifier la manche ${index + 1}` : `Manche ${match.rounds.length + 1}`;

function Frame(props: EditorProps & { children: React.ReactNode; footer: React.ReactNode; canSave: boolean; onValidate(): void; rulesFocus?: string }) {
  const { match, roundIndex, onCancel, onDelete, children, footer, canSave, onValidate, rulesFocus } = props;
  const [rulesOpen, setRulesOpen] = useState(false);
  return (
    <div className="screen" data-game={match.moduleId}>
      <TopBar
        title={title(match, roundIndex)}
        onBack={onCancel}
        actions={<RulesButton onClick={() => setRulesOpen(true)} />}
      />
      {rulesOpen && <RulesSheet gameId={match.moduleId} focus={rulesFocus} onClose={() => setRulesOpen(false)} />}
      <main className="content">
        {children}
        {onDelete && <button className="link danger" onClick={onDelete}>Supprimer cette manche</button>}
        <div className="spacer" />
      </main>
      <footer className="bottom">
        <div className="bottom-info">{footer}</div>
        <div className="buttons">
          <button className="btn outline" onClick={onCancel}>Annuler</button>
          <button className="btn" disabled={!canSave} onClick={onValidate}>Valider</button>
        </div>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------- Tarot

export function TarotEditor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const demiPoints = match.settings[tarotModule.SETTING_DEMI_POINTS] === "true";
  const [draft, setDraft] = useDraft<TarotDraft>(draftScope(match.id, roundIndex), "draft", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    return existing !== undefined
      ? draftFromRound(tarotModule.decodeRound(existing), demiPoints)
      : initialDraft(match.players.map((p) => p.id), demiPoints);
  });
  const set = (patch: Partial<TarotDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const built = useMemo(() => buildRound(draft), [draft]);
  const result = built.round ? calculer(built.round) : null;
  const locked = pointsVerrouilles(draft);
  const step = draftStep(draft);
  const n = match.players.length;

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus="calcul"
      onValidate={() => built.round && onSave(tarotModule.encodeRound(built.round))}
      footer={
        result ? (
          <>
            <div className={`verdict ${result.contratReussi ? "ok" : "ko"}`}>{result.contratReussi ? "Contrat réussi" : "Contrat chuté"}</div>
            <PlayerGrid players={match.players}>
              {(p) => (
                <>
                  <span className="name">{p.name}</span>
                  <Score value={result.points[p.id] ?? 0} withSign />
                </>
              )}
            </PlayerGrid>
          </>
        ) : (
          <div className="error">{built.error}</div>
        )
      }
    >
      <Section title="Preneur">
        <Chips>
          {match.players.map((p) => (
            <Chip key={p.id} label={p.name} selected={draft.preneurId === p.id} onClick={() => set({ preneurId: p.id })} />
          ))}
        </Chips>
      </Section>

      {n === 5 && (
        <Section title="Appelé">
          <p className="hint">« Seul » : le preneur a le roi appelé dans sa main ou au chien.</p>
          <Chips>
            {match.players.map((p) => (
              <Chip
                key={p.id}
                label={p.id === draft.preneurId ? `${p.name} (seul)` : p.name}
                selected={draft.appeleId === p.id}
                onClick={() => set({ appeleId: p.id })}
              />
            ))}
          </Chips>
        </Section>
      )}

      <Section title="Contrat">
        <Chips>
          {CONTRACTS.map((c) => (
            <Chip key={c.id} label={`${c.label} ×${c.multiplier}`} selected={draft.contract === c.id} onClick={() => set({ contract: c.id })} />
          ))}
        </Chips>
      </Section>

      <Section title="Bouts de l'attaque">
        <Chips>
          {[0, 1, 2, 3].map((b) => (
            <Chip key={b} label={String(b)} selected={draft.bouts === b} onClick={() => set({ bouts: b })} />
          ))}
        </Chips>
        <p className="hint">Points à atteindre : {seuilRequis(draft.bouts)}</p>
      </Section>

      <Section title="Points réalisés">
        <div className="split">
          <div>
            <div className="label">Attaque</div>
            <div className="bignum primary">{plain(draft.pointsRealises)}</div>
          </div>
          <div className="right">
            <div className="label">Défense</div>
            <div className="bignum">{plain(pointsDefense(draft))}</div>
          </div>
        </div>
        <input
          type="range" className="slider" min={0} max={TOTAL_POINTS} step={step} value={draft.pointsRealises}
          disabled={locked} aria-label="Points réalisés par l'attaque"
          onChange={(e) => setDraft((d) => withPoints(d, Number(e.target.value)))}
        />
        <div className="split">
          <button className="btn outline small" disabled={locked} onClick={() => setDraft((d) => withPointsDelta(d, -1))}>− {plain(step)}</button>
          <button className="btn outline small" disabled={locked} onClick={() => setDraft((d) => withPointsDelta(d, 1))}>+ {plain(step)}</button>
        </div>
        {locked && <p className="hint">Chelem réussi : l'attaque a fait tous les points.</p>}
      </Section>

      <Section title="Poignée">
        <Chips>
          <Chip label="Aucune" selected={draft.poignee === null} onClick={() => set({ poignee: null })} />
          {POIGNEES.map((p) => (
            <Chip
              key={p.id}
              label={`${p.label[0].toUpperCase()}${p.label.slice(1)} · ${atoutsRequis(p.id, n)} atouts (+${p.bonus})`}
              selected={draft.poignee === p.id}
              onClick={() => set({ poignee: p.id })}
            />
          ))}
        </Chips>
        {draft.poignee && (
          <Chips>
            <Chip label="Attaque" selected={draft.poigneeCamp === "ATTAQUE"} onClick={() => set({ poigneeCamp: "ATTAQUE" })} />
            <Chip label="Défense" selected={draft.poigneeCamp === "DEFENSE"} onClick={() => set({ poigneeCamp: "DEFENSE" })} />
          </Chips>
        )}
      </Section>

      <Section title="Petit au bout">
        <Chips>
          <Chip label="Aucun" selected={draft.petitAuBoutCamp === null} onClick={() => set({ petitAuBoutCamp: null })} />
          <Chip label="Attaque (+10 × contrat)" selected={draft.petitAuBoutCamp === "ATTAQUE"} onClick={() => set({ petitAuBoutCamp: "ATTAQUE" })} />
          <Chip label="Défense (−10 × contrat)" selected={draft.petitAuBoutCamp === "DEFENSE"} onClick={() => set({ petitAuBoutCamp: "DEFENSE" })} />
        </Chips>
      </Section>

      <Section title="Chelem">
        <Chips>
          {CHELEM_CHOICES.map((c) => (
            <Chip key={c.id} label={c.label} selected={draft.chelem === c.id} onClick={() => setDraft((d) => withChelem(d, c.id))} />
          ))}
        </Chips>
      </Section>

      <Section title="Blancs (variante de table)">
        <p className="hint">Chaque adversaire paie {MISERE_POINTS} points à celui qui a un blanc, quel que soit le résultat du contrat. Touche le ou les joueurs concernés.</p>
        {MISERES.map((m) => (
          <div key={m.id} className="misere-row">
            <strong>{m.label}</strong>
            <span className="hint">{m.help}</span>
            <Chips>
              {match.players.map((p) => (
                <Chip
                  key={p.id} label={p.name} selected={draft.miseres.some((x) => x.joueurId === p.id && x.type === m.id)}
                  onClick={() => setDraft((d) => withMisereToggled(d, p.id, m.id))}
                />
              ))}
            </Chips>
          </div>
        ))}
      </Section>
    </Frame>
  );
}

// ---------------------------------------------------------------- Saisie de scores (Skyjo, compteurs)

function ScoreInputs({ match, texts, negatives, onText, onNegative, extra, allowNegativeToggle = true }: {
  match: StoredMatch;
  texts: Record<string, string>;
  negatives: string[];
  onText(id: string, v: string): void;
  onNegative(id: string, v: boolean): void;
  extra?: (id: string) => React.ReactNode;
  allowNegativeToggle?: boolean;
}) {
  return (
    <div className="inputs">
      {match.players.map((p) => {
        const neg = negatives.includes(p.id);
        return (
          <div key={p.id} className="input-row">
            <span className="name">{p.name}</span>
            {allowNegativeToggle && (
              <button type="button" className={`chip sign ${neg ? "on" : ""}`} aria-pressed={neg} aria-label={`Signe du score de ${p.name} : ${neg ? "négatif" : "positif"} (toucher pour changer)`} onClick={() => onNegative(p.id, !neg)}><PlusMinus plus={!neg} /></button>
            )}
            <input
              className="field" inputMode="decimal" autoComplete="off" placeholder="0" aria-label={`Score de ${p.name}`}
              value={texts[p.id] ?? ""} onChange={(e) => onText(p.id, e.target.value)}
            />
            {extra?.(p.id)}
          </div>
        );
      })}
    </div>
  );
}

export function SkyjoEditor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const [draft, setDraft] = useDraft<SkyjoDraft>(draftScope(match.id, roundIndex), "draft", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    return existing !== undefined ? skyjoDraftFrom(skyjoModule.decodeRound(existing), ids) : emptySkyjoDraft(ids);
  });
  const built = useMemo(() => buildSkyjo(draft, nameOf), [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const result = built.round ? calculerSkyjo(built.round) : null;

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus="doublement"
      onValidate={() => built.round && onSave(skyjoModule.encodeRound(built.round))}
      footer={
        result ? (
          <>
            {result.finisherDoubled && <div className="verdict ko">Points de {nameOf(draft.finisherId!)} doublés</div>}
            <PlayerGrid players={match.players}>
              {(p) => (
                <>
                  <span className="name">{p.name}</span>
                  <span className="with-badge">
                    <Score value={result.points[p.id] ?? 0} withSign />
                    {result.finisherDoubled && p.id === draft.finisherId && <span className="x2" title="Points doublés">×2</span>}
                  </span>
                </>
              )}
            </PlayerGrid>
          </>
        ) : (
          <div className="error">{built.error}</div>
        )
      }
    >
      <Section title="Total des cartes de chaque joueur">
        <ScoreInputs
          match={match} texts={draft.texts} negatives={draft.negatives}
          onText={(id, v) => setDraft((d) => ({ ...d, texts: { ...d.texts, [id]: v } }))}
          onNegative={(id, v) => setDraft((d) => ({ ...d, negatives: v ? [...d.negatives, id] : d.negatives.filter((x) => x !== id) }))}
        />
      </Section>
      <Section title="Qui a terminé la manche ?">
        <Chips>
          {match.players.map((p) => (
            <Chip key={p.id} label={p.name} selected={draft.finisherId === p.id} onClick={() => setDraft((d) => ({ ...d, finisherId: p.id }))} />
          ))}
        </Chips>
        <p className="hint">Rappel : si celui qui termine n'a pas le score strictement le plus bas, ses points sont doublés (s'ils sont positifs).</p>
      </Section>
    </Frame>
  );
}

/** `negate` : mode décompte, on saisit les points marqués et ils sont retirés du total. */
export function CounterEditor(props: EditorProps & { module: GameModule<FreeRound>; allowNegative: boolean; negate?: boolean }) {
  const { match, roundIndex, onSave, module, allowNegative, negate } = props;
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const [draft, setDraft] = useDraft<FreeDraft>(draftScope(match.id, roundIndex), "draft", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    if (existing === undefined) return emptyFreeDraft(ids);
    const round = module.decodeRound(existing);
    return freeDraftFrom(negate ? negateRound(round) : round, ids);
  });
  const built = useMemo(() => buildFree(draft, nameOf, allowNegative), [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus={match.moduleId === "free" ? `mode-${negate ? "countdown" : match.settings.mode ?? "points"}` : "manche"}
      onValidate={() => built.round && onSave(module.encodeRound(negate ? negateRound(built.round) : built.round))}
      footer={built.error ? <div className="error">{built.error}</div> : <div className="hint">Un champ vide compte 0.</div>}
    >
      <Section title={negate ? "Points marqués (retirés du total)" : "Points de la manche"}>
        <ScoreInputs
          match={match} texts={draft.texts} negatives={draft.negatives} allowNegativeToggle={allowNegative}
          onText={(id, v) => setDraft((d) => ({ ...d, texts: { ...d.texts, [id]: v } }))}
          onNegative={(id, v) => setDraft((d) => ({ ...d, negatives: v ? [...d.negatives, id] : d.negatives.filter((x) => x !== id) }))}
        />
      </Section>
    </Frame>
  );
}

/** Mode « manches gagnées » : on coche qui a gagné la manche (plusieurs en cas d'égalité). */
export function WinnerEditor(props: EditorProps & { module: GameModule<FreeRound> }) {
  const { match, roundIndex, onSave, module } = props;
  const ids = match.players.map((p) => p.id);
  const [winners, setWinners] = useDraft<string[]>(draftScope(match.id, roundIndex), "winners", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    return existing !== undefined ? changesOf(module.decodeRound(existing), ids).map((c) => c.id) : [];
  });
  const toggle = (id: string) => setWinners((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  return (
    <Frame
      {...props}
      canSave={winners.length > 0}
      rulesFocus="mode-wins"
      onValidate={() => onSave(module.encodeRound(winnerRound(ids, winners)))}
      footer={<div className={winners.length ? "hint" : "error"}>{winners.length ? "Chaque gagnant marque une manche." : "Choisis au moins un gagnant."}</div>}
    >
      <Section title="Qui a gagné la manche ?">
        <Chips>
          {match.players.map((p) => (
            <Chip key={p.id} label={p.name} selected={winners.includes(p.id)} onClick={() => toggle(p.id)} />
          ))}
        </Chips>
        <p className="hint">En cas d'égalité, coche plusieurs joueurs.</p>
      </Section>
    </Frame>
  );
}

// ---------------------------------------------------------------- Les Aventuriers du Rail

/** Aide pour compter les routes : nombre de routes de chaque longueur → points. */
function RouteCounter({ withLength8, onUse, onClose }: { withLength8: boolean; onUse(points: number): void; onClose(): void }) {
  const [counts, setCounts] = useState<Record<number, number>>({});
  const lengths = ROUTE_POINTS.filter((r) => withLength8 || r.length !== 8);
  const total = routesPoints(Object.fromEntries(lengths.map((r) => [r.length, counts[r.length] ?? 0])));
  return (
    <div className="route-counter">
      {lengths.map((r) => (
        <div key={r.length} className="route-row">
          <span>Routes de {r.length} wagon{r.length > 1 ? "s" : ""} <span className="hint">({r.points} pt{r.points > 1 ? "s" : ""})</span></span>
          <Stepper value={counts[r.length] ?? 0} min={0} max={30} label={`Routes de ${r.length} wagons`} onChange={(v) => setCounts((c) => ({ ...c, [r.length]: v }))} />
        </div>
      ))}
      <div className="buttons">
        <button className="btn outline small" onClick={onClose}>Annuler</button>
        <button className="btn small" onClick={() => onUse(total)}>Utiliser : {total} points</button>
      </div>
    </div>
  );
}

export function RailEditor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const config = railConfig(match.settings);
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const [drafts, setDrafts] = useDraft<Record<string, RailDraftSheet>>(draftScope(match.id, roundIndex), "drafts", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    const round = existing !== undefined ? railModule.decodeRound(existing) : null;
    return Object.fromEntries(ids.map((id) => [id, round?.sheets[id] ? draftFromSheet(round.sheets[id]) : emptyDraftSheet()]));
  });
  const [counting, setCounting] = useState<string | null>(null);
  const set = (id: string, patch: Partial<RailDraftSheet>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const built = useMemo(() => buildRail(drafts, ids, nameOf, config), [drafts]); // eslint-disable-line react-hooks/exhaustive-deps
  // Total et bonus de chacun : les bonus sont attribués par comparaison entre les joueurs (plus long chemin, globe-trotter).
  const sheetOf = (id: string) => built.round?.sheets[id];
  const totalOf = (id: string) => { const sh = sheetOf(id); return sh ? sheetTotal(sh) : 0; };

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus="routes"
      onValidate={() => built.round && onSave(railModule.encodeRound(built.round))}
      footer={
        built.round ? (
          <PlayerGrid players={match.players}>
            {(p) => (
              <>
                <span className="name">{p.name}</span>
                <Score value={totalOf(p.id)} />
              </>
            )}
          </PlayerGrid>
        ) : (
          <div className="error">{built.error}</div>
        )
      }
    >
      <p className="hint">Un champ vide compte 0. Les routes peuvent être saisies directement (points déjà comptés sur le plateau) ou calculées avec « Compter ».</p>
      {match.players.map((p) => {
        const d = drafts[p.id];
        return (
          <div key={p.id} className="card rail-card">
            <div className="rail-head">
              <strong>{p.name}</strong>
              <span className="rail-total">{totalOf(p.id)}</span>
            </div>
            <div className="rail-fields">
              <label>
                <span>Routes</span>
                <input className="field" inputMode="numeric" placeholder="0" aria-label={`Points de routes de ${p.name}`} value={d.routes} onChange={(e) => set(p.id, { routes: e.target.value })} />
              </label>
              <label>
                <span>Billets réussis</span>
                <input className="field" inputMode="numeric" placeholder="0" aria-label={`Billets réussis de ${p.name}`} value={d.ticketsDone} onChange={(e) => set(p.id, { ticketsDone: e.target.value })} />
              </label>
              <label>
                <span>Billets ratés</span>
                <input className="field" inputMode="numeric" placeholder="0" aria-label={`Billets ratés de ${p.name}`} value={d.ticketsFailed} onChange={(e) => set(p.id, { ticketsFailed: e.target.value })} />
              </label>
            </div>
            <button type="button" className="link" onClick={() => setCounting(counting === p.id ? null : p.id)}>
              {counting === p.id ? "Fermer l'aide" : "Compter les routes"}
            </button>
            {counting === p.id && (
              <RouteCounter
                withLength8={config.length8}
                onClose={() => setCounting(null)}
                onUse={(points) => { set(p.id, { routes: points ? String(points) : "" }); setCounting(null); }}
              />
            )}
            {(config.longest || config.globetrotter) && (
              <div className="rail-fields two">
                {config.longest && (
                  <label>
                    <span>Plus long chemin (wagons)</span>
                    <input className="field" inputMode="numeric" placeholder="0" aria-label={`Plus long chemin de ${p.name}`} value={d.longestLength} onChange={(e) => set(p.id, { longestLength: e.target.value })} />
                  </label>
                )}
                {config.globetrotter && (
                  <label>
                    <span>Billets réussis (nombre)</span>
                    <input className="field" inputMode="numeric" placeholder="0" aria-label={`Nombre de billets réussis de ${p.name}`} value={d.ticketsCount} onChange={(e) => set(p.id, { ticketsCount: e.target.value })} />
                  </label>
                )}
              </div>
            )}
            {(sheetOf(p.id)?.longest || sheetOf(p.id)?.globetrotter) && (
              <div className="rail-bonus">
                {sheetOf(p.id)?.longest && <span>🏆 Bonus du plus long chemin +10</span>}
                {sheetOf(p.id)?.globetrotter && <span>🏆 Bonus globe-trotter +15</span>}
              </div>
            )}
            {config.stations && (
              <div className="route-row">
                <span>Gares non utilisées <span className="hint">(+4 chacune)</span></span>
                <Stepper value={d.stations} min={0} max={MAX_STATIONS} label={`Gares non utilisées de ${p.name}`} onChange={(v) => set(p.id, { stations: v })} />
              </div>
            )}
          </div>
        );
      })}
    </Frame>
  );
}

// ---------------------------------------------------------------- Sushi Go Party !
export function SushiEditor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const config = sushiConfig(match.settings);
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const existing = roundIndex !== null ? sushiModule.decodeRound(match.rounds[roundIndex]) : null;
  const dessert = existing ? existing.dessert : match.rounds.length >= ROUNDS_BEFORE_DESSERT;
  const fields = useMemo(() => fieldsFor(config, dessert), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [drafts, setDrafts] = useDraft<Record<string, SushiDraftSheet>>(draftScope(match.id, roundIndex), "drafts", () =>
    Object.fromEntries(ids.map((id) => [id, sushiDraftFrom(existing?.sheets[id])])));
  const set = (id: string, key: string, value: number) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [key]: value ? String(value) : "" } }));
  const built = useMemo(() => buildSushi(drafts, ids, nameOf, fields, dessert), [drafts]); // eslint-disable-line react-hooks/exhaustive-deps
  // Les comparaisons (makis, flans…) se font entre tous les joueurs : les points se mettent à jour à chaque changement.
  const scores = useMemo(() => (built.round ? scoreSushi(built.round) : {}), [built]);

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus={dessert ? "desserts" : "points"}
      onValidate={() => built.round && onSave(sushiModule.encodeRound(built.round))}
      footer={
        built.round ? (
          <PlayerGrid players={match.players}>
            {(p) => (
              <>
                <span className="name">{p.name}</span>
                <Score value={scores[p.id] ?? 0} />
              </>
            )}
          </PlayerGrid>
        ) : (
          <div className="error">{built.error}</div>
        )
      }
    >
      <p className="hint">
        {dessert
          ? "Indique les desserts pris pendant toute la partie : l'appli compare les joueurs et attribue les points."
          : "Indique ce que chacun a devant lui à la fin de la manche. Rien à saisir pour une carte absente : elle compte 0. Les comparaisons entre joueurs sont faites toutes seules."}
      </p>
      {match.players.map((p) => (
        <div key={p.id} className="card rail-card">
          <div className="rail-head">
            <strong>{p.name}</strong>
            <span className="rail-total">{scores[p.id] ?? 0}</span>
          </div>
          {fields.map((f, i) => (
            <div key={f.key}>
              {(i === 0 || fields[i - 1].group !== f.group) && <div className="sushi-group">{f.group}</div>}
              <div className="route-row">
                <span>
                  {f.label}
                  {f.hint && <span className="hint block">{f.hint}</span>}
                </span>
                <Stepper value={Number(drafts[p.id]?.[f.key] || 0)} min={0} max={f.max} label={`${f.label} de ${p.name}`} onChange={(v) => set(p.id, f.key, v)} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </Frame>
  );
}

// ---------------------------------------------------------------- 7 Wonders

/** Même ordre et mêmes symboles que la feuille de score du jeu : merveille, pièces, militaire, civils (bleu), commerce (jaune), sciences (vert), guildes (violet). */
interface WonderField { key: keyof WonderDraft; label: string; icon?: string }
interface WonderRow { symbol: WonderSymbol; color: string; title: string; help: string; fields: WonderField[] }
const WONDER_ROWS: WonderRow[] = [
  { symbol: "wonder", color: "#d9a21b", title: "Merveille", help: 'Additionne les points de victoire des étapes de ta merveille que tu as construites. Les étapes qui donnent des pièces ou des ressources ne comptent pas ici.', fields: [{ key: "wonder", label: "Points des étapes" }] },
  { symbol: "coins", color: "#d9a21b", title: "Pièces", help: 'Compte toutes tes pièces à la fin de la partie et tape leur nombre. Tu marques 1 point pour 3 pièces : l\'appli fait le calcul (14 pièces = 4 points, le reste ne compte pas).', fields: [{ key: "coins", label: "Nombre de pièces" }] },
  { symbol: "military", color: "#d93a3a", title: "Militaire", help: 'Victoires : additionne la valeur de tes jetons de victoire (1 point à l\'âge I, 3 à l\'âge II, 5 à l\'âge III). Défaites : tape le nombre de jetons de défaite, chacun retire 1 point.', fields: [{ key: "victories", label: "Victoires (total)" }, { key: "defeats", label: "Défaites (jetons)" }] },
  { symbol: "civil", color: "#3b82d6", title: "Civils (bleu)", help: 'Additionne les points de victoire inscrits sur tes cartes bleues (bâtiments civils).', fields: [{ key: "civil", label: "Points" }] },
  { symbol: "commerce", color: "#f5a623", title: "Commerce (jaune)", help: 'Additionne les points de victoire que tes cartes jaunes te donnent à la fin de la partie. Certaines dépendent de tes cartes ou de celles de tes voisins : calcule-les d\'abord. Les pièces qu\'elles rapportent sont déjà dans tes pièces.', fields: [{ key: "commercial", label: "Points" }] },
  {
    symbol: "science", color: "#3a9d4a", title: "Sciences (vert)",
    help: "Compte les symboles de tes cartes vertes : compas, roues dentées, tablettes. Un joker compte comme le symbole de ton choix (guilde des scientifiques, certaines merveilles) : l'appli le place au mieux. Chaque sorte vaut le carré de son nombre (3 compas = 9), plus 7 points par série de 3 symboles différents.",
    fields: [{ key: "compass", label: "Compas", icon: "🧭" }, { key: "gears", label: "Roues", icon: "⚙️" }, { key: "tablets", label: "Tablettes", icon: "📜" }, { key: "wild", label: "Jokers", icon: "✨" }],
  },
  { symbol: "guilds", color: "#6b4bb0", title: "Guildes (violet)", help: 'Additionne les points de tes cartes violettes (guildes). Chaque guilde compte selon tes cartes ou celles de tes voisins, comme indiqué sur la carte : calcule le total avant de le noter.', fields: [{ key: "guilds", label: "Points" }] },
];

export function SevenWondersEditor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const [drafts, setDrafts] = useDraft<Record<string, WonderDraft>>(draftScope(match.id, roundIndex), "drafts", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    const round = existing !== undefined ? sevenWondersModule.decodeRound(existing) : null;
    return Object.fromEntries(ids.map((id) => [id, round?.sheets[id] ? wonderDraftFrom(round.sheets[id]) : emptyWonderDraft()]));
  });
  // Un seul joueur à l'écran à la fois : on passe de l'un à l'autre avec les pastilles ou « Joueur suivant ».
  const [current, setCurrent] = useDraft(draftScope(match.id, roundIndex), "current", () => 0);
  const [help, setHelp] = useState<WonderSymbol | null>(null); // ligne dont l'aide est ouverte
  const set = (id: string, key: keyof WonderDraft, value: string) => setDrafts((d) => ({ ...d, [id]: { ...d[id], [key]: value } }));
  const built = useMemo(() => buildWonders(drafts, ids, nameOf), [drafts]); // eslint-disable-line react-hooks/exhaustive-deps
  const filled = (id: string) => Object.values(drafts[id] ?? {}).some((v) => v.trim() !== "");
  const player = match.players[current];
  const d = drafts[player.id];
  const input = (r: WonderRow, f: WonderField) => (
    <label key={f.key} className="wfield">
      <span className="wfield-label">{f.icon && <span aria-hidden="true">{f.icon} </span>}{f.label}</span>
      <input className="field" inputMode="numeric" placeholder="0" aria-label={`${r.title} · ${f.label} de ${player.name}`} value={d[f.key]} onChange={(e) => set(player.id, f.key, e.target.value)} />
    </label>
  );

  return (
    <Frame
      {...props}
      canSave={!!built.round}
      rulesFocus="decompte"
      onValidate={() => built.round && onSave(sevenWondersModule.encodeRound(built.round))}
      footer={
        built.round ? (
          <div className="hint suspense">🤫 Les scores restent secrets : ils seront dévoilés à la fin.</div>
        ) : (
          <div className="error">{built.error}</div>
        )
      }
    >
      <Chips>
        {match.players.map((p, i) => (
          <Chip key={p.id} label={`${filled(p.id) ? "✓ " : ""}${p.name}`} selected={i === current} onClick={() => setCurrent(i)} />
        ))}
      </Chips>
      <div className="card wonder-sheet">
        <strong className="wonder-name">{player.name}</strong>
        <div className="wrows">
          {WONDER_ROWS.map((r) => (
            <div key={r.symbol} className="wrow" style={{ "--c": r.color } as React.CSSProperties}>
              <div className="wrow-line">
                <div className="wrow-head">
                  <WonderBadge kind={r.symbol} /><strong>{r.title}</strong>
                  <button
                    type="button" className="info-btn" aria-label={`Aide : ${r.title}`} aria-expanded={help === r.symbol}
                    onClick={() => setHelp(help === r.symbol ? null : r.symbol)}
                  >?</button>
                </div>
                <div className={`wfields n${r.fields.length}`}>{r.fields.map((f) => input(r, f))}</div>
              </div>
              {help === r.symbol && <p className="winfo" role="note">{r.help}</p>}
            </div>
          ))}
        </div>
      </div>
      {current < match.players.length - 1 && (
        <button type="button" className="btn outline full" onClick={() => { setCurrent(current + 1); window.scrollTo({ top: 0 }); }}>
          Joueur suivant : {match.players[current + 1].name} →
        </button>
      )}
      <p className="hint">Touche « ? » pour savoir quoi remplir. Un champ vide compte 0. Les points sont calculés pour toi, mais gardés secrets jusqu'à la révélation finale.</p>
    </Frame>
  );
}

/** Flip 7 : une carte par joueur (aperçu de ses cartes et de son score) ; on touche un joueur pour compter ses cartes. */
function Flip7Players({ match, roundIndex, onResult }: { match: StoredMatch; roundIndex: number | null; onResult(raw: string | null, allSet: boolean): void }) {
  const module = FLIP7;
  const ids = match.players.map((p) => p.id);
  const nameOf = (id: string) => match.players.find((p) => p.id === id)?.name ?? id;
  const scope = draftScope(match.id, roundIndex);
  const [entries, setEntries] = useDraft<Record<string, Flip7Entry>>(scope, "entries", () => {
    const existing = roundIndex !== null ? match.rounds[roundIndex] : undefined;
    const round = existing === undefined ? null : module.decodeRound(existing);
    // Une manche déjà enregistrée n'a pas gardé les cartes : on repart du total.
    return Object.fromEntries(ids.map((id) => [id, round ? { ...emptyFlip7Entry(), manual: String(round.points[id] ?? 0) } : emptyFlip7Entry()]));
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [touched, setTouched] = useDraft<string[]>(scope, "touched", () => (roundIndex !== null ? ids : []));
  const scores = Object.fromEntries(ids.map((id) => [id, entryScore(entries[id] ?? emptyFlip7Entry())]));
  const bad = ids.some((id) => scores[id] === null);
  const raw = bad ? null : module.encodeRound({ points: Object.fromEntries(ids.map((id) => [id, scores[id] ?? 0])) });
  const leaderScore = Math.max(0, ...ids.map((id) => scores[id] ?? 0));
  const allSet = touched.length >= ids.length;
  useEffect(() => onResult(raw, allSet)); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="f7-players">
        {match.players.map((p) => {
          const e = entries[p.id] ?? emptyFlip7Entry();
          const sc = scores[p.id] ?? 0;
          const done = touched.includes(p.id);
          const toggleBust = () => {
            setEntries((all) => ({ ...all, [p.id]: { ...(all[p.id] ?? emptyFlip7Entry()), busted: !(all[p.id] ?? emptyFlip7Entry()).busted, manual: null } }));
            setTouched((t) => (t.includes(p.id) ? t : [...t, p.id]));
          };
          return (
            <div key={p.id} className={`f7-player ${done ? "done" : ""} ${e.busted ? "bust" : ""} ${done && sc > 0 && sc === leaderScore ? "best" : ""}`}>
              <button type="button" className="f7-open" onClick={() => setEditing(p.id)}>
                <span className="f7-name">{p.name}</span>
                <span className="f7-hand">{done ? <HandPreview entry={e} /> : <span className="hint">Compter les cartes</span>}</span>
                <span className={`token ${colorHex(p.color) ? "pc" : ""}`} style={{ "--pc": colorHex(p.color) } as React.CSSProperties}>{plain(sc)}</span>
              </button>
              <button
                type="button" className={`chip f7-bustbtn ${e.busted ? "on" : ""}`} aria-pressed={e.busted}
                aria-label={e.busted ? `${p.name} : doublon (annuler)` : `${p.name} : doublon`} title="Doublon : éliminé de la manche, 0 point" onClick={toggleBust}
              >💥</button>
            </div>
          );
        })}
      </div>
      {editing && (
        <Flip7Sheet
          key={editing}
          name={nameOf(editing)}
          initial={entries[editing] ?? emptyFlip7Entry()}
          onClose={() => setEditing(null)}
          onSave={(e) => {
            setEntries((all) => ({ ...all, [editing]: e }));
            setTouched((t) => (t.includes(editing) ? t : [...t, editing]));
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

/** Modification d'une manche existante (écran de saisie complet). */
export function Flip7Editor(props: EditorProps) {
  const { match, roundIndex, onSave } = props;
  const [state, setState] = useState<{ raw: string | null; allSet: boolean }>({ raw: null, allSet: false });
  return (
    <Frame
      {...props}
      canSave={!!state.raw}
      rulesFocus="manche"
      onValidate={() => state.raw && onSave(state.raw)}
      footer={<div className="hint">{state.allSet ? "Tout le monde est renseigné." : "Les joueurs non renseignés comptent 0."}</div>}
    >
      <Section title="Cartes de la manche">
        <Flip7Players match={match} roundIndex={roundIndex} onResult={(raw, allSet) => setState((s) => (s.raw === raw && s.allSet === allSet ? s : { raw, allSet }))} />
      </Section>
    </Frame>
  );
}

/** Nouvelle manche, directement sous les scores sur l'écran de la partie. */
export function Flip7Inline({ match, onAddRound }: { match: StoredMatch; onAddRound(raw: string): void }) {
  const [state, setState] = useState<{ raw: string | null; allSet: boolean }>({ raw: null, allSet: false });
  const scope = draftScope(match.id, null);
  return (
    <div className="card entry-card f7-inline" key={match.rounds.length}>
      <strong>Manche {match.rounds.length + 1}</strong>
      <Flip7Players match={match} roundIndex={null} onResult={(raw, allSet) => setState((s) => (s.raw === raw && s.allSet === allSet ? s : { raw, allSet }))} />
      <button
        className="btn full" disabled={!state.raw}
        onClick={() => { if (!state.raw) return; clearDrafts(scope); onAddRound(state.raw); }}
      >Valider la manche</button>
    </div>
  );
}
