import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog, PlayerGrid, RulesButton, Score, Section, Stepper, TopBar } from "./components";
import { finishMatch, isFinished, isPending, matchWithRound, matchWithoutLastRound, plain, ranking, renamePlayer, resumeMatch, revealResults, validName, type Player, type StoredMatch } from "../core";
import { sharingConfigured } from "../backend";
import { GAMES, type GameDefinition, type Values } from "../games/registry";
import { forgetGroup, loadGroups, newId, rememberGroup } from "../store";
import { Meeple } from "./Meeple";
import { AccountIcon, MoreIcon } from "./PlusMinus";
import { OnlineButton } from "./online";
import { useOnline } from "./OnlineProvider";
import { ChangelogSheet } from "./ChangelogSheet";
import { PrivacySheet } from "./PrivacySheet";
import { makeTapCounter, setBetaMode, useBetaMode } from "../betaMode";
import { ASSISTANT_FEATURE, setAssistantEnabled, useAssistant } from "../assistant";
import { IS_BETA, PUBLIC_URL } from "../channel";
import { CONTACT_EMAIL, CONTACT_URL, COPYRIGHT, CREDIT_SHORT, versionLabel } from "../version";
import { ticketFormAvailable, type TicketKind } from "../ticket";
import { TicketSheet } from "./TicketSheet";
import { useMe } from "../me";
import { useRecentlyGone } from "../presence";
import { EndedScreen, FinalScreen, RenameDialog, RenamePlayersDialog, WhoAreYou } from "./final";
import { GameArt } from "./GameArt";
import { gameImage } from "../games/themes";
import { modeOf } from "../games/counter";
import { RulesSheet } from "./RulesSheet";
import { RoundOnline } from "./entry";
import { AccountSheet } from "./AccountSheet";
import { passkeysSupported, useAccountPseudo } from "../account";
import { PLAYER_COLORS, colorHex } from "../playerColors";
import { Flip7Online } from "./Flip7Online";
import type { ClaimData } from "../backend";
import type { Entries, Entry } from "../guestEntry";

// ---------------------------------------------------------------- Accueil

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const MAX_TICKET_SCORES = 8;

/** Fiche de partie : une « tranche » colorée aux couleurs du jeu, les scores en jetons, un pointillé avant la corbeille. */
function MatchTicket({ match, game, status, scores, onOpen, onDelete }: {
  match: StoredMatch; game: GameDefinition; status: string;
  scores: { name: string; total: string; lead: boolean }[];
  onOpen(): void; onDelete(): void;
}) {
  return (
    <div className="card ticket" data-game={match.moduleId}>
      <button className="ticket-main" onClick={onOpen}>
        <span className="ticket-spine" aria-hidden="true"><span>{status}</span></span>
        <span className="ticket-body">
          <strong>{game.displayName}</strong>
          <span className="hint">{dateFormat.format(match.createdAt)} · {match.rounds.length} manche{match.rounds.length > 1 ? "s" : ""}</span>
          <span className="ticket-scores">
            {scores.slice(0, MAX_TICKET_SCORES).map((sc, i) => (
              <span key={i} className={`ticket-score ${sc.lead ? "lead" : ""}`}>
                {sc.lead && <span aria-label="en tête">★</span>}<span className="ticket-name">{sc.name}</span> <b>{sc.total}</b>
              </span>
            ))}
            {scores.length > MAX_TICKET_SCORES && <span className="ticket-score more">+{scores.length - MAX_TICKET_SCORES}</span>}
          </span>
        </span>
      </button>
      <button className="ticket-trash" aria-label="Supprimer la partie" onClick={onDelete}>🗑</button>
    </div>
  );
}

export function HomeScreen({ matches, onNew, onOpen, onDelete, onHistory, onOpenLive }: {
  matches: StoredMatch[];
  onNew(game: GameDefinition): void;
  onOpen(m: StoredMatch): void;
  onDelete(m: StoredMatch): void;
  /** Ouvre l'historique (parties terminées). */
  onHistory(): void;
  /** Invité d'un salon dont l'hôte a lancé une partie : y retourner. */
  onOpenLive?: () => void;
}) {
  const [toDelete, setToDelete] = useState<StoredMatch | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const assistant = useAssistant();
  const online = useOnline();
  const betaOn = useBetaMode();
  const tap = useMemo(() => makeTapCounter(), []);
  /** Invité d'un salon : il ne peut pas lancer de partie, seulement voir les jeux et leurs règles. */
  const guestOnly = online.guest.kind === "live" && !online.guest.ended;
  const [waitHost, setWaitHost] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false); // fenêtre « Compte » (bêta)
  const accountPseudo = useAccountPseudo();
  /** Jeu touché alors qu'une partie est déjà en cours : on propose de la reprendre ou d'en lancer une nouvelle. */
  const [choose, setChoose] = useState<GameDefinition | null>(null);
  const [ticket, setTicket] = useState<TicketKind | null>(null);
  // Les parties terminées vont dans l'historique ; l'accueil ne montre que celles en cours.
  const ongoing = matches.filter((m) => !isFinished(m));
  const finishedCount = matches.length - ongoing.length;
  return (
    <div className="screen home-screen">
      <TopBar
        title={<><Meeple />Score Board</>}
        actions={<>
          {betaOn && passkeysSupported() && (
            <button className="icon round plain" aria-label={accountPseudo ? `Compte : ${accountPseudo}` : "Se connecter"} onClick={() => setAccountOpen(true)}><AccountIcon /></button>
          )}
          <OnlineButton active={online.active} onClick={online.open} />
        </>}
      />
      <main className="content">
        {online.active && (() => {
          // Play Party : la connexion et les personnes ; la partie partagée est celle que l'hôte a ouverte.
          const sharedMatch = online.host ? matches.find((m) => m.id === online.host?.matchId) : online.guest.kind === "live" ? online.guest.match : null;
          const sharedGame = sharedMatch ? GAMES.find((g) => g.id === sharedMatch.moduleId) : undefined;
          return (
            <Section title="Play Party">
              <div className="card salon-banner">
                <div className="salon-head">
                  <button className="salon-info" onClick={online.open}>
                    <span className="online-dot inline" aria-hidden="true" />
                    <strong>{online.host ? "Ton salon" : "Salon"}</strong>
                    <span className="hint">{online.members.length} connecté{online.members.length > 1 ? "s" : ""}</span>
                  </button>
                  <button className="btn outline small" onClick={online.open}>{online.host ? "Inviter" : "Menu"}</button>
                </div>
                <span className="ticket-members" aria-label="Connectés au salon">
                  {online.members.map((m) => (
                    <span key={m.uid} className="ticket-member"><i className="online-dot inline" aria-hidden="true" />{m.name}{m.host && <small>hôte</small>}{m.you && <small>toi</small>}</span>
                  ))}
                </span>
                {online.host ? (
                  <p className="hint salon-status">
                    {sharedGame ? <>Partagée avec le salon : <strong>{sharedGame.displayName}</strong>. Ouvre une autre partie pour la partager à la place.</>
                      : "Ouvre une de tes parties, ou lances-en une nouvelle : elle est partagée avec tout le monde."}
                  </p>
                ) : sharedGame && onOpenLive ? (
                  <button className="btn small salon-join" onClick={onOpenLive}>Rejoindre la partie : {sharedGame.displayName}</button>
                ) : (
                  <p className="hint salon-status">L'hôte n'a pas encore ouvert de partie : elle s'ouvrira toute seule.</p>
                )}
              </div>
            </Section>
          );
        })()}
        {ongoing.length > 0 && (
        <Section title="Parties en cours">
          <div className="list">
            {ongoing.map((m) => {
              const game = GAMES.find((g) => g.id === m.moduleId);
              if (!game) return null;
              const totals = game.totals(m);
              const lead = m.rounds.length > 0 ? game.leaderId(m) : null;
              return (
                <MatchTicket
                  key={m.id} match={m} game={game} status={m.id === online.host?.matchId ? "En ligne" : "En cours"} onOpen={() => onOpen(m)} onDelete={() => setToDelete(m)}
                  scores={m.players.map((p) => ({ name: p.name, total: plain(totals[p.id] ?? 0), lead: p.id === lead }))}
                />
              );
            })}
          </div>
        </Section>
        )}
        {finishedCount > 0 && (
          <button className="btn outline history-btn" onClick={onHistory}>
            <span aria-hidden="true">📜</span> Historique · {finishedCount} partie{finishedCount > 1 ? "s" : ""} terminée{finishedCount > 1 ? "s" : ""}
          </button>
        )}
        <Section title={guestOnly ? "Les jeux" : "Nouvelle partie"}>
          <div className="games">
            {GAMES.filter((g) => !g.beta || betaOn).map((g) => {
              const bg = gameImage(g.id, "bg");
              const logo = gameImage(g.id, "logo");
              return (
                <button
                  key={g.id} className={`card game ${bg ? "has-bg" : ""} ${g.assistant && assistant ? "assist-on" : ""}`} data-game={g.id} onClick={() => (guestOnly ? setWaitHost(true) : ongoing.some((m) => m.moduleId === g.id) ? setChoose(g) : onNew(g))}
                  style={bg ? ({ "--bg-url": `url("${bg}")` } as React.CSSProperties) : undefined}
                >
                  <span className="box-frame" aria-hidden="true" />
                  {g.assistant && assistant && <span className="shine" aria-hidden="true" />}
                  {!bg && !logo && <GameArt gameId={g.id} />}
                  {logo && <img className="game-logo" src={logo} alt="" aria-hidden="true" />}
                  <strong>{g.displayName}</strong>
                  <span className="hint">{g.tagline.split(" · ")[0]}</span>
                  {g.isNew && <span className="new-badge">Nouveau</span>}
                  {g.assistant && assistant && (
                    <span className="assistant-stamp on" title="Mode assistant activé">
                      <span>Compatible</span><span>mode assistant</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {/* Emplacement réservé : comme s'il manquait une carte. Hors de la grille des jeux, pour ne pas en changer la hauteur. */}
          <div className="slot-soon">
            <strong>D'autres jeux arrivent</strong>
            <span className="hint">L'appli grandit à chaque version : nouveaux jeux et nouvelles fonctions.</span>
            {ticketFormAvailable
              ? <button className="link-small" onClick={() => setTicket("idea")}>Proposer un jeu</button>
              : <a href={`${CONTACT_URL}/new?title=${encodeURIComponent("Idée de jeu : ")}`} target="_blank" rel="noreferrer">Proposer un jeu</a>}
          </div>
        </Section>
      </main>
      <footer className="footer">
        <span><span onClick={() => { if (!IS_BETA && tap()) setBetaMode(!betaOn); }}>{versionLabel}</span> · <button className="link-small" onClick={() => setChangelogOpen(true)}>Notes de version</button></span>
        {ASSISTANT_FEATURE && (
          <label className="assistant-toggle" title="Ajoute des aides aux jeux compatibles, marqués d'un tampon (menus, choix par catégories…)">
            <input type="checkbox" checked={assistant} onChange={(e) => setAssistantEnabled(e.target.checked)} />
            <span>Mode assistant</span>
          </label>
        )}
        {!IS_BETA && betaOn && <span>Mode bêta activé · <button className="link-small" onClick={() => setBetaMode(false)}>Quitter</button></span>}
        {IS_BETA && <span>Version de test · <a href={PUBLIC_URL}>Version publique</a></span>}
        <span className="footer-links">
          <button className="link-small" onClick={() => setPrivacyOpen(true)}>Confidentialité</button>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          {ticketFormAvailable
            ? <button className="link-small" onClick={() => setTicket("bug")}>Signaler un problème</button>
            : <a href={CONTACT_URL} target="_blank" rel="noreferrer">Signaler un problème</a>}
        </span>
        <span>{COPYRIGHT} · {CREDIT_SHORT}</span>
      </footer>
      {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} />}
      {choose && (() => {
        const mine = ongoing.filter((m) => m.moduleId === choose.id);
        return (
          <Dialog title={`${choose.displayName} : partie en cours`} onClose={() => setChoose(null)}>
            <p className="hint">{mine.length > 1 ? "Tu as déjà des parties de ce jeu." : "Tu as déjà une partie de ce jeu."} Tu la reprends ou tu en lances une nouvelle ?</p>
            <div className="list choose-list">
              {mine.map((m) => {
                const totals = choose.totals(m);
                const lead = m.rounds.length > 0 ? choose.leaderId(m) : null;
                return (
                  <MatchTicket
                    key={m.id} match={m} game={choose} status="Reprendre" onOpen={() => { setChoose(null); onOpen(m); }}
                    onDelete={() => { setChoose(null); setToDelete(m); }}
                    scores={m.players.map((p) => ({ name: p.name, total: plain(totals[p.id] ?? 0), lead: p.id === lead }))}
                  />
                );
              })}
            </div>
            <div className="buttons">
              <button className="btn" onClick={() => { const g = choose; setChoose(null); onNew(g); }}>Nouvelle partie</button>
              <button className="btn outline" onClick={() => setChoose(null)}>Annuler</button>
            </div>
          </Dialog>
        );
      })()}
      {ticket && <TicketSheet kind={ticket} onClose={() => setTicket(null)} />}
      {waitHost && (
        <Dialog title="Attends l'hôte" onClose={() => setWaitHost(false)}>
          <p>Seul l'hôte du salon choisit le jeu. Attends qu'il lance la partie : elle s'ouvrira toute seule sur ton téléphone.</p>
          <div className="buttons"><button className="btn" onClick={() => setWaitHost(false)}>OK</button></div>
        </Dialog>
      )}
      {changelogOpen && <ChangelogSheet onClose={() => setChangelogOpen(false)} />}
      {privacyOpen && <PrivacySheet onClose={() => setPrivacyOpen(false)} />}
      {toDelete && (
        <Dialog title="Supprimer la partie ?" onClose={() => setToDelete(null)}>
          <p>Les scores de cette partie seront perdus.</p>
          <div className="buttons">
            <button className="btn outline" onClick={() => setToDelete(null)}>Annuler</button>
            <button className="btn danger" onClick={() => { onDelete(toDelete); setToDelete(null); }}>Supprimer</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Historique

/** Parties terminées, les plus récentes d'abord : on peut les rouvrir (et les rejouer de l'intérieur) ou les supprimer. */
export function HistoryScreen({ matches, onOpen, onDelete, onBack }: {
  matches: StoredMatch[];
  onOpen(m: StoredMatch): void;
  onDelete(m: StoredMatch): void;
  onBack(): void;
}) {
  const [toDelete, setToDelete] = useState<StoredMatch | null>(null);
  const finished = matches.filter(isFinished);
  return (
    <div className="screen">
      <TopBar title="Historique" onBack={onBack} />
      <main className="content">
        {finished.length === 0 && <p className="hint empty">Aucune partie terminée pour l'instant.<br />Une partie terminée apparaît ici.</p>}
        <div className="list">
          {finished.map((m) => {
            const game = GAMES.find((g) => g.id === m.moduleId);
            if (!game) return null;
            const ranked = ranking(m.players, game.totals(m), game.lowestWins(m));
            return (
              <MatchTicket
                key={m.id} match={m} game={game} status="Terminée" onOpen={() => onOpen(m)} onDelete={() => setToDelete(m)}
                scores={ranked.map((r) => ({ name: r.player.name, total: plain(r.total), lead: r.rank === 1 }))}
              />
            );
          })}
        </div>
      </main>
      {toDelete && (
        <Dialog title="Supprimer la partie ?" onClose={() => setToDelete(null)}>
          <p>Les scores de cette partie seront perdus.</p>
          <div className="buttons">
            <button className="btn outline" onClick={() => setToDelete(null)}>Annuler</button>
            <button className="btn danger" onClick={() => { onDelete(toDelete); setToDelete(null); }}>Supprimer</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Nouvelle partie

const NAMES_KEY = "scoreboard.lastNames";
const loadNames = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};

export function NewMatchScreen({ game, onBack, onStart, salonPlayers }: {
  game: GameDefinition;
  onBack(): void;
  onStart(m: StoredMatch): void;
  /** Hôte d'un salon : pseudos des personnes connectées, qui deviennent les joueurs de la partie. */
  salonPlayers?: string[];
}) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const online = useOnline();
  const [count, setCount] = useState(() =>
    Math.max(game.minPlayers, Math.min(salonPlayers?.length ? salonPlayers.length : 4, game.maxPlayers)));
  const [names, setNames] = useState<string[]>(() => (salonPlayers?.length ? salonPlayers : loadNames()));
  // Couleur de pion de chaque joueur (facultative) et joueur dont on choisit la couleur.
  const [colors, setColors] = useState<(string | null)[]>([]);
  const [pickColor, setPickColor] = useState<number | null>(null);
  // Les couleurs de joueur ne sont pas finies : elles restent cachées derrière le mode bêta.
  const betaOn = useBetaMode();
  // Tous les réglages sont gardés en texte (« true »/« false », nombres, choix), comme dans la partie.
  const [values, setValues] = useState<Values>(() => ({
    ...Object.fromEntries(game.choiceOptions?.map((c) => [c.key, c.default]) ?? []),
    ...Object.fromEntries(game.options.map((o) => [o.key, String(o.default)])),
    ...Object.fromEntries(game.numberOptions.map((o) => [o.key, o.default ?? ""])),
    ...game.setup?.defaults(),
  }));
  const setupProblem = game.setup?.problem(values, count) ?? null;
  const isVisible = (o: { visibleWhen?: (v: Values) => boolean }) => o.visibleWhen?.(values) ?? true;
  /** Change un réglage ; les valeurs par défaut qui en dépendent (ex. total de départ selon le mode) sont recalculées. */
  const setValue = (key: string, value: string) =>
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      // Seul un changement de choix (ex. mode, édition) réapplique les valeurs par défaut qui en dépendent :
      // taper soi-même une valeur ne doit jamais être écrasé.
      if (game.choiceOptions?.some((c) => c.key === key)) {
        for (const o of game.numberOptions) if (o.defaultFor) next[o.key] = o.defaultFor(next) ?? "";
        for (const o of game.options) if (o.defaultFor) next[o.key] = String(o.defaultFor(next) ?? o.default);
      }
      return next;
    });

  const [groups, setGroups] = useState<string[][]>(loadGroups);
  const removeGroup = (g: string[]) => {
    forgetGroup(g);
    setGroups(loadGroups());
    // Les noms pré-remplis de la prochaine partie sont ceux de la dernière : s'ils viennent de ce groupe, on les oublie aussi.
    try {
      const last = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "[]");
      if (Array.isArray(last) && last.length === g.length && last.every((n: unknown, i: number) => typeof n === "string" && n.toLowerCase() === g[i].toLowerCase())) localStorage.removeItem(NAMES_KEY);
    } catch { /* sans importance */ }
  };
  const useGroup = (group: string[]) => {
    setCount(Math.min(game.maxPlayers, Math.max(game.minPlayers, group.length)));
    setNames(group.slice(0, game.maxPlayers));
  };
  const nameAt = (i: number) => names[i] ?? "";
  const effective = (i: number) => nameAt(i).trim() || `Joueur ${i + 1}`;
  const duplicates = new Set(Array.from({ length: count }, (_, i) => effective(i).toLowerCase())).size !== count;
  const badNumber = game.numberOptions.some((o) => {
    if (!isVisible(o)) return false;
    const t = (values[o.key] ?? "").trim();
    return t !== "" && !(Number(t.replace(",", ".")) > 0);
  });

  const build = (): StoredMatch => {
    const players: Player[] = Array.from({ length: count }, (_, i) => ({ id: newId(), name: effective(i), ...(betaOn && colors[i] ? { color: colors[i]! } : {}) }));
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(players.map((p) => p.name)));
    } catch { /* sans importance */ }
    rememberGroup(players.map((p) => p.name));
    const settings: Record<string, string> = { ...game.fixedSettings };
    for (const c of game.choiceOptions ?? []) settings[c.key] = values[c.key];
    for (const o of game.options) if (isVisible(o)) settings[o.key] = values[o.key];
    for (const k of Object.keys(game.setup?.defaults() ?? {})) settings[k] = values[k];
    for (const o of game.numberOptions) {
      const t = (values[o.key] ?? "").trim();
      if (isVisible(o) && t !== "") settings[o.key] = t.replace(",", ".");
    }
    return { id: newId(), moduleId: game.id, players, rounds: [], settings, createdAt: Date.now() };
  };
  const start = () => onStart(build());
  return (
    <div className="screen" data-game={game.id}>
      <TopBar
        title={game.displayName}
        onBack={onBack}
        actions={<><RulesButton onClick={() => setRulesOpen(true)} /><OnlineButton active={online.active} onClick={online.open} /></>}
      />
      {rulesOpen && <RulesSheet gameId={game.id} onClose={() => setRulesOpen(false)} />}
      <main className="content">
        <Section title="Nombre de joueurs">
          <Stepper value={count} min={game.minPlayers} max={game.maxPlayers} onChange={setCount} label="Nombre de joueurs" />
        </Section>
        {groups.length > 0 && (
          <Section title="Joueurs récents">
            <div className="chips">
              {groups.map((g) => (
                <span key={g.join("|")} className="chip-group">
                  <button type="button" className="chip" onClick={() => useGroup(g)}>{g.join(", ")}</button>
                  <button type="button" className="icon forget" aria-label={`Oublier ${g.join(", ")}`} onClick={() => removeGroup(g)}>✕</button>
                </span>
              ))}
            </div>
          </Section>
        )}
        <Section title="Joueurs">
          <div className="inputs">
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="name-row">
                {betaOn && (
                  <button
                    type="button" className={`swatch ${colors[i] ? "set" : "none"}`} style={{ "--c": colorHex(colors[i] ?? undefined) } as React.CSSProperties}
                    aria-label={`Couleur du joueur ${i + 1}${colors[i] ? ` : ${colors[i]}` : ""}`} aria-expanded={pickColor === i}
                    onClick={() => setPickColor(pickColor === i ? null : i)}
                  />
                )}
                <input
                  className="field wide" placeholder={`Joueur ${i + 1}`} aria-label={`Nom du joueur ${i + 1}`}
                  value={nameAt(i)} maxLength={20}
                  onChange={(e) => setNames((all) => { const next = [...all]; next[i] = e.target.value; return next; })}
                />
                {betaOn && pickColor === i && (
                  <div className="palette" role="group" aria-label={`Couleur du joueur ${i + 1}`}>
                    {PLAYER_COLORS.map((c) => {
                      const used = colors.some((x, j) => j !== i && j < count && x === c.id);
                      return (
                        <button
                          key={c.id} type="button" className={`swatch ${colors[i] === c.id ? "on" : ""}`} style={{ "--c": c.hex } as React.CSSProperties}
                          aria-label={c.label + (used ? " (déjà prise)" : "")} aria-pressed={colors[i] === c.id} disabled={used}
                          onClick={() => { setColors((all) => { const next = [...all]; next[i] = c.id; return next; }); setPickColor(null); }}
                        />
                      );
                    })}
                    <button type="button" className="btn outline small" onClick={() => { setColors((all) => { const next = [...all]; next[i] = null; return next; }); setPickColor(null); }}>Aucune</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {duplicates && <p className="error">Deux joueurs ont le même nom.</p>}
          {salonPlayers?.length ? <p className="hint">Les joueurs viennent de ton salon : ceux qui sont connectés maintenant. Tu peux changer les noms.</p>
            : sharingConfigured && <p className="hint">Pour jouer sur plusieurs téléphones : bouton à ondes en haut (« Play Party »), « Créer un salon », puis reviens ici.</p>}
        </Section>
        {game.setup && <game.setup.Component values={values} setMany={(patch) => setValues((prev) => ({ ...prev, ...patch }))} players={count} />}
        {(game.choiceOptions?.length ?? 0) > 0 && game.choiceOptions!.map((c) => (
          <Section key={c.key} title={c.label}>
            <div className="choices">
              {c.choices.map((ch) => (
                <button
                  key={ch.value} type="button" className={`card choice ${values[c.key] === ch.value ? "on" : ""}`}
                  aria-pressed={values[c.key] === ch.value} onClick={() => setValue(c.key, ch.value)}
                >
                  <strong>{ch.label}</strong>
                  <span className="hint">{ch.description}</span>
                </button>
              ))}
            </div>
          </Section>
        ))}
        {(game.options.some(isVisible) || game.numberOptions.some(isVisible)) && (
          <Section title="Réglages">
            {game.options.filter(isVisible).map((o) => (
              <label key={o.key} className="switch-row">
                <span>
                  <strong>{o.label}</strong>
                  <span className="hint block">{o.description}</span>
                </span>
                <input type="checkbox" checked={values[o.key] === "true"} onChange={(e) => setValue(o.key, String(e.target.checked))} />
              </label>
            ))}
            {game.numberOptions.filter(isVisible).map((o) => (
              <label key={o.key} className="switch-row">
                <span>
                  <strong>{o.labelFor?.(values) ?? o.label}</strong>
                  <span className="hint block">{o.description}</span>
                </span>
                <input
                  className="field" inputMode="decimal" value={values[o.key] ?? ""} placeholder="—"
                  onChange={(e) => setValue(o.key, e.target.value)}
                />
              </label>
            ))}
            {badNumber && <p className="error">Les valeurs doivent être des nombres positifs.</p>}
          </Section>
        )}
      </main>
      <footer className="bottom">
        {setupProblem && <p className="error bottom-info">{setupProblem}</p>}
        <button className="btn" disabled={duplicates || badNumber || !!setupProblem} onClick={start}>
          {salonPlayers?.length ? "Lancer dans le salon" : "Commencer la partie"}
        </button>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------- Partie

/** Au-delà de ce nombre de joueurs, le tableau est classé, réduit aux meilleurs et collé en haut de l'écran. */
const BIG_FIELD = 12;
const BIG_FIELD_SHOWN = 8;

/** Hauteur de la barre du haut (pour coller le tableau juste dessous). */
function useTopbarHeight(active: boolean): number {
  const [h, setH] = useState(64);
  useEffect(() => {
    if (!active) return;
    const measure = () => { const el = document.querySelector(".topbar"); if (el) setH(Math.round(el.getBoundingClientRect().height)); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);
  return h;
}

export function MatchScreen({ match, game, onBack, onNewRound, onEditRound, onChange, onDelete, onReplay, readOnly, title, note, sharing, onShare, askWho, online, onClaim, entries, onHostEntries, onHostEntryClear, taken, ended }: {
  match: StoredMatch;
  game: GameDefinition;
  onBack(): void;
  onNewRound(): void;
  onEditRound(i: number): void;
  onChange(m: StoredMatch): void;
  onDelete(): void;
  readOnly?: boolean;
  title?: string;
  note?: ReactNode;
  /** Partage en cours de cette partie (code et nombre de spectateurs). */
  sharing?: { code: string; viewers: number } | null;
  onShare?: () => void;
  /** Invité : demande « Qui es-tu ? » à l'arrivée. */
  askWho?: boolean;
  /** Joueurs actuellement connectés ; `null` hors partage (pas de pastilles). */
  online?: string[] | null;
  /** Signale à la session quel joueur est cet appareil et, s'il vient de changer de nom, le nouveau nom. */
  onClaim?: (data: ClaimData) => void;
  /** Saisies des joueurs pour la manche en cours (invités et hôte réunis). */
  entries?: Entries;
  /** Hôte : saisie faite par l'hôte pour un joueur sans l'appli. */
  onHostEntries?: (entries: Record<string, Entry>) => void;
  /** Retire la saisie tapée par l'hôte pour un joueur sans l'appli. */
  onHostEntryClear?: (playerId: string) => void;
  /** Joueurs déjà pris par un autre appareil connecté. */
  taken?: string[];
  /** Invité : l'hôte a arrêté le partage (plus de saisie possible). */
  ended?: boolean;
  /** Nouvelle partie avec le même jeu, les mêmes joueurs et les mêmes réglages (partie terminée, hôte seulement). */
  onReplay?: () => void;
}) {
  const totals = game.totals(match);
  const roundScores = game.roundScores(match);
  const status = game.status(match);
  const lead = match.rounds.length > 0 ? game.leaderId(match) : null;
  const salon = useOnline();
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [undone, setUndone] = useState<StoredMatch | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const undo = () => {
    setMenu(false);
    setUndone(match);
    onChange(matchWithoutLastRound(match));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setUndone(null), 6000);
  };
  const compact = match.players.length > 6;
  // Plus de 12 joueurs : tableau classé par score, réduit aux meilleurs et collé en haut ; « Voir tout » le déplie.
  const bigField = match.players.length > BIG_FIELD;
  const [showAll, setShowAll] = useState(false);
  const topbarHeight = useTopbarHeight(bigField);

  // « Qui suis-je ? » et fin de partie
  const [me, setMe] = useMe(match);
  const recent = useRecentlyGone(taken ?? []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const finished = isFinished(match);
  const pending = isPending(match); // « Partie terminée » affiché, résultats pas encore dévoilés
  const [hideFinal, setHideFinal] = useState(false);
  useEffect(() => setHideFinal(false), [finished, pending]);
  const ranked = ranking(match.players, totals, game.lowestWins(match));
  const showPicker = pickerOpen || (!!askWho && me === undefined);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameAllOpen, setRenameAllOpen] = useState(false);
  const [pendingName, setPendingName] = useState<string | undefined>();
  const myName = match.players.find((p) => p.id === me)?.name;
  // Signature de cet appareil dans la session (qui je suis, nom demandé s'il y en a un).
  // Ma saisie de la manche en cours (invité) ; elle est abandonnée dès qu'une manche est ajoutée.
  // Elle est aussi gardée dans le téléphone : si la page se recharge ou se ferme, la saisie déjà envoyée n'est pas perdue.
  const entryKey = `entry:${match.id}:${me ?? ""}`;
  const [myEntry, setMyEntryState] = useState<{ r: number; entry: Entry } | null>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(entryKey) ?? "null");
      return v && typeof v.r === "number" && typeof v.entry?.score === "string" ? v : null;
    } catch { return null; }
  });
  const setMyEntry = (v: { r: number; entry: Entry } | null) => {
    setMyEntryState(v);
    try { v ? localStorage.setItem(entryKey, JSON.stringify(v)) : localStorage.removeItem(entryKey); } catch { /* stockage indisponible */ }
  };
  useEffect(() => { if (myEntry && myEntry.r !== match.rounds.length) setMyEntry(null); }, [match.rounds.length, myEntry]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (me === undefined) return;
    onClaim?.({
      p: me ?? "",
      ...(pendingName ? { n: pendingName } : {}),
      ...(myEntry ? { r: myEntry.r, s: myEntry.entry.score, ...(myEntry.entry.finisher ? { f: true } : {}) } : {}),
    });
  }, [me, pendingName, myEntry]); // eslint-disable-line react-hooks/exhaustive-deps
  // Invité : la demande de nom est terminée quand l'hôte l'a appliquée (ou après 8 s si elle n'a pas abouti).
  useEffect(() => {
    if (pendingName === undefined) return;
    if (myName === pendingName) return setPendingName(undefined);
    const t = window.setTimeout(() => setPendingName(undefined), 8000);
    return () => window.clearTimeout(t);
  }, [pendingName, myName]);
  // L'hôte qui lance le partage dit d'abord quel joueur il est (pour apparaître connecté).
  const submitName = (raw: string) => {
    if (me === undefined || me === null) return;
    const name = validName(match, me, raw);
    if (name === null) return;
    if (readOnly) setPendingName(name);
    else { const renamed = renamePlayer(match, me, name); if (renamed) onChange(renamed); }
    setRenameOpen(false);
  };
  const quickSteps = game.quickSteps(match);
  // Jeux qui n'ont qu'un décompte en fin de partie (pas de manches successives).
  const singleCount = game.id === "rail" || game.id === "sevenwonders";
  // Partage actif : les scores se saisissent dans le panneau « scores » (un seul bouton Valider), pas besoin du bouton « Nouvelle manche ».
  const inline = !readOnly && !finished && !!game.InlineEntry && !(!readOnly && !!game.guestEntry?.(match) && !!sharing && !!onHostEntries);
  const hostEntryShown = !readOnly && !!game.guestEntry?.(match) && !!sharing && !finished && !!onHostEntries;

  return (
    <div className="screen" data-game={game.id}>
      <TopBar
        title={title ?? game.displayName}
        onBack={onBack}
        actions={(
          <>
            <RulesButton onClick={() => setRulesOpen(true)} />
            {readOnly ? null : <>
            <OnlineButton active={salon.active || !!sharing} onClick={salon.open} />
          <div className="menu-wrap">
            <button className="icon round plain" aria-label="Plus d'actions" onClick={() => setMenu((v) => !v)}><MoreIcon /></button>
            {menu && (
              <div className="menu" onClick={() => setMenu(false)}>
                <button disabled={match.rounds.length === 0} onClick={undo}>Annuler la dernière manche</button>
                <button disabled={match.rounds.length === 0 || finished} onClick={() => onChange(finishMatch(match))}>Terminer la partie</button>
                {onShare && <button onClick={onShare}>Jouer cette partie dans le salon</button>}
                <button onClick={() => setRenameAllOpen(true)}>Modifier les noms</button>
                <button onClick={() => setPickerOpen(true)}>Qui suis-je ?</button>
                <button onClick={() => setConfirmDelete(true)}>Supprimer la partie</button>
              </div>
            )}
          </div>
            </>}
          </>
        )}
      />
      {rulesOpen && <RulesSheet gameId={game.id} focus={game.id === "free" ? `mode-${modeOf(match.settings)}` : undefined} onClose={() => setRulesOpen(false)} />}
      <main className="content">
        <div
          className={`card board ${compact ? "compact" : match.players.length > 4 ? "mid" : ""} ${gameImage(game.id, "bg") ? "has-bg" : ""} ${bigField && !showAll ? "pinned" : ""}`}
          style={{
            ...(gameImage(game.id, "bg") ? { "--bg-url": `url("${gameImage(game.id, "bg")}")` } : {}),
            ...(bigField ? { "--topbar-h": `${topbarHeight}px` } : {}),
          } as React.CSSProperties}
        >
          {!gameImage(game.id, "bg") && <GameArt gameId={game.id} className="board-art" />}
          {/* Un seul tableau (nom au-dessus du score) : à beaucoup de joueurs, il passe sur plusieurs lignes sans décaler noms et scores. */}
          <PlayerGrid
            players={bigField ? ranked.map((r) => r.player).slice(0, showAll ? undefined : BIG_FIELD_SHOWN) : match.players}
            className={match.players.length > 6 ? "many" : ""}
          >
            {(p) => (
              <>
                <span className={`name ${p.id === me ? "me" : ""}`}>
                  {online && (() => {
                    // Point vert qui respire = connecté ; point vide = déconnecté depuis peu ; rien = personne n'est associé à ce joueur.
                    const state = online.includes(p.id) ? "on" : recent.includes(p.id) ? "recent" : null;
                    return state && <span className={`dot ${state}`} role="img" aria-label={state === "on" ? "connecté" : "déconnecté depuis peu"} />;
                  })()}
                  <span className="name-text">{p.name}</span>
                </span>
                <Score value={totals[p.id] ?? 0} big leader={p.id === lead} />
              </>
            )}
          </PlayerGrid>
          {bigField && (
            <button type="button" className="board-more" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Réduire le tableau ▴" : `Voir les ${match.players.length} joueurs ▾`}
            </button>
          )}
        </div>
        {note}
        <div className="board-info">
        {sharing && (
          <p className="hint share-note">
            Salon {sharing.code} · {sharing.viewers} autre{sharing.viewers > 1 ? "s" : ""} connecté{sharing.viewers > 1 ? "s" : ""}
          </p>
        )}
        {status && <p className="status">{status}</p>}
        {(me !== undefined && me !== null) && (
          <p className="hint me-note">
            <span>Tu joues : <strong>{pendingName ?? myName}</strong></span>
            <button onClick={() => setRenameOpen(true)}>changer mon nom</button>
            <button onClick={() => setPickerOpen(true)}>ce n'est pas moi</button>
          </p>
        )}
        </div>
        {readOnly && game.id === "flip7" && !finished && !ended && (
          <Flip7Online
            match={match} entries={entries ?? {}} meId={me ?? null} isHost={false} online={online ?? []}
            onSendMine={(entry) => setMyEntry({ r: match.rounds.length, entry })} onSendFor={() => {}}
            onClearMine={() => setMyEntry(null)} onClearFor={() => {}}
          />
        )}
        {readOnly && game.id !== "flip7" && game.guestEntry?.(match) && !finished && !ended && (
          <RoundOnline
            match={match} game={game} entries={entries ?? {}} meId={me ?? null} isHost={false} online={online ?? []}
            onSendMine={(entry) => setMyEntry({ r: match.rounds.length, entry })} onSendFor={() => {}}
          />
        )}
        {hostEntryShown && game.id === "flip7" && (
          <Flip7Online
            match={match} entries={entries ?? {}} meId={me ?? null} isHost online={online ?? []}
            onSendMine={(entry) => setMyEntry({ r: match.rounds.length, entry })}
            onSendFor={(id, entry) => onHostEntries?.({ [id]: entry })}
            onClearMine={() => setMyEntry(null)} onClearFor={(id) => onHostEntryClear?.(id)}
          />
        )}
        {hostEntryShown && game.id !== "flip7" && (
          <RoundOnline
            match={match} game={game} entries={entries ?? {}} meId={me ?? null} isHost online={online ?? []}
            onSendMine={(entry) => setMyEntry({ r: match.rounds.length, entry })}
            onSendFor={(id, entry) => onHostEntries?.({ [id]: entry })}
          />
        )}
        {quickSteps && !readOnly && !finished && (
          <div className="card entry-card">
            <strong>{game.displayName}</strong>
            {match.players.map((p) => (
              <div key={p.id} className="entry-row quick">
                <span className="name">{p.name}</span>
                <span className="quick-total">{plain(totals[p.id] ?? 0)}</span>
                <div className="quick-btns">
                  {quickSteps.map((d) => (
                    <button
                      key={d} type="button" className="btn outline small" aria-label={`${p.name} ${d > 0 ? "+" : "−"}${Math.abs(d)}`}
                      onClick={() => onChange(matchWithRound(match, game.encodeAdjust?.(match, p.id, d) ?? ""))}
                    >{d > 0 ? "+" : "−"}{Math.abs(d)}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {inline && game.InlineEntry && (
          <game.InlineEntry match={match} onAddRound={(raw) => onChange(matchWithRound(match, raw))} />
        )}
        {finished && !pending && hideFinal && (
          <div className="buttons">
            <button className="btn small" onClick={() => setHideFinal(false)}>Voir le résultat</button>
            {onReplay && !readOnly && <button className="btn outline small" onClick={onReplay}>Rejouer</button>}
          </div>
        )}

        {match.rounds.length === 0 ? (
          <p className="hint empty">{singleCount ? "Pas encore de décompte." : "Aucune manche pour l'instant."}{!readOnly && !hostEntryShown && !inline && <><br />Appuie sur « {singleCount ? "Décompte final" : "Nouvelle manche"} » pour commencer.</>}</p>
        ) : (
          <div className="list">
            {match.rounds.map((_, i) => match.rounds.length - 1 - i).map((index) => {
              const d = game.describeRound(match, index);
              const badges = game.roundBadges?.(match, index) ?? {};
              return (
                <button key={index} className="card round" disabled={readOnly} onClick={() => onEditRound(index)}>
                  <strong>{d.headline ? `${index + 1}. ${d.headline}` : `Manche ${index + 1}`}</strong>
                  {d.detail && <span className="hint">{d.detail}</span>}
                  <PlayerGrid players={match.players} className={`divided ${match.players.length > 6 ? "many" : ""}`}>
                    {(p) => (
                      <>
                        {match.players.length > 6 && <span className="name">{p.name}</span>}
                        <span className="with-badge">
                          <Score value={roundScores[index][p.id] ?? 0} withSign invert={game.lowestWins(match)} />
                          {badges[p.id] && <span className="x2" title="Points doublés">{badges[p.id]}</span>}
                        </span>
                      </>
                    )}
                  </PlayerGrid>
                </button>
              );
            })}
          </div>
        )}
        <div className="spacer big" />
      </main>

      {!readOnly && !quickSteps && !hostEntryShown && !inline && (game.canAddRound?.(match) ?? true) && <button className="fab" onClick={onNewRound}>{singleCount ? "+ Décompte final" : "+ Nouvelle manche"}</button>}

      {undone && (
        <div className="toast" role="status">
          Dernière manche annulée
          <button onClick={() => { onChange(undone); setUndone(null); }}>Rétablir</button>
        </div>
      )}
      {renameAllOpen && (
        <RenamePlayersDialog
          players={match.players}
          onClose={() => setRenameAllOpen(false)}
          onSubmit={(names) => {
            // Renommages un par un : un échange de noms entre deux joueurs passe par un nom provisoire.
            let m = match;
            const todo = match.players.filter((p) => names[p.id] !== p.name);
            for (const p of todo) m = { ...m, players: m.players.map((q) => (q.id === p.id ? { ...q, name: `\u0000${q.id}` } : q)) };
            for (const p of todo) m = { ...m, players: m.players.map((q) => (q.id === p.id ? { ...q, name: names[p.id] } : q)) };
            if (todo.length) onChange(m);
            setRenameAllOpen(false);
          }}
        />
      )}
      {renameOpen && myName !== undefined && (
        <RenameDialog current={pendingName ?? myName} validate={(raw) => (me ? validName(match, me, raw) : null)} onSubmit={submitName} onClose={() => setRenameOpen(false)} />
      )}
      {showPicker && (
        <WhoAreYou
          match={match} current={me} taken={taken} recent={recent}
          onPick={(id) => { setMe(id); setPickerOpen(false); }}
          onClose={askWho && me === undefined ? undefined : () => setPickerOpen(false)}
        />
      )}
      {finished && pending && (
        <EndedScreen
          onReveal={readOnly ? undefined : () => onChange(revealResults(match))}
          onResume={readOnly ? undefined : () => onChange(resumeMatch(match))}
        />
      )}
      {finished && !pending && !hideFinal && (
        <FinalScreen
          ranked={ranked} meId={me ?? null}
          onClose={() => setHideFinal(true)} onHome={onBack}
          onChangeMe={readOnly || sharing ? () => setPickerOpen(true) : undefined}
          onResume={readOnly ? undefined : () => onChange(resumeMatch(match))}
          onReplay={readOnly ? undefined : onReplay}
        />
      )}
      {confirmDelete && (
        <Dialog title="Supprimer la partie ?" onClose={() => setConfirmDelete(false)}>
          <p>Les scores de cette partie seront perdus.</p>
          <div className="buttons">
            <button className="btn outline" onClick={() => setConfirmDelete(false)}>Annuler</button>
            <button className="btn danger" onClick={() => { setConfirmDelete(false); onDelete(); }}>Supprimer</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

