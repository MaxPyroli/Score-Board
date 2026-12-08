import { useCallback, useEffect, useRef, useState } from "react";
import { takenPlayers, tryBuildRound, type Entry } from "./guestEntry";
import { useStickyEntries } from "./stickyEntries";
import { SETTING_FINISHED, finishMatch, type StoredMatch, isFinished, matchWithRound, matchWithRoundReplaced, matchWithoutRound, renamePlayer } from "./core";
import { gameById } from "./games/registry";
import { newId, useMatches } from "./store";
import { loadResume, patchResume } from "./resume";
import { clearDrafts, draftScope } from "./draftState";
import { UpdateBanner, useAppUpdate } from "./pwa";
import { HistoryScreen, HomeScreen, MatchScreen, NewMatchScreen } from "./ui/screens";
import { JoinScreen } from "./ui/share";
import { OnlineProvider, useOnline } from "./ui/OnlineProvider";
import { cleanPseudo } from "./salon";
import { loadPseudo } from "./pseudo";
import { presetMe } from "./me";
import { Splash } from "./ui/Splash";
import { TitleScreen } from "./ui/TitleScreen";
import { codeFromHash } from "./session";

type Screen =
  | { kind: "home" }
  | { kind: "new"; gameId: string }
  | { kind: "match"; matchId: string }
  | { kind: "round"; matchId: string; index: number | null }
  | { kind: "join" }
  /** Partie du salon suivie par un invité (lecture seule). */
  | { kind: "live" }
  | { kind: "history" };

/**
 * Après l'ajout d'une manche : si la partie devient terminable (objectif atteint, dernière manche jouée…), elle se termine toute seule
 * (écran « Partie terminée »). Seul le passage de « pas terminable » à « terminable » compte : après « Reprendre la partie »,
 * on peut continuer à jouer au-delà de l'objectif sans être arrêté à chaque manche.
 */
function endIfReached(before: StoredMatch, after: StoredMatch): StoredMatch {
  const game = gameById(after.moduleId);
  if (!game || isFinished(after) || after.rounds.length <= before.rounds.length) return after;
  return game.canFinish(after) && !game.canFinish(before) ? finishMatch(after) : after;
}

/** Pile d'écrans reliée à l'historique du navigateur : le bouton « retour » du téléphone fonctionne. */
function useNav(initial?: Screen) {
  const [stack, setStack] = useState<Screen[]>(() =>
    initial?.kind === "round" ? [{ kind: "home" }, { kind: "match", matchId: initial.matchId }, initial]
    : initial ? [{ kind: "home" }, initial] : [{ kind: "home" }]);

  useEffect(() => {
    // Après une actualisation, le navigateur garde son historique : on ne le recrée que s'il ne correspond pas.
    if ((history.state?.depth as number | undefined) !== stack.length - 1) {
      history.replaceState({ depth: 0 }, "");
      for (let i = 1; i < stack.length; i++) history.pushState({ depth: i }, "");
    }
    const onPop = (e: PopStateEvent) => {
      const depth = (e.state?.depth as number | undefined) ?? 0;
      setStack((s) => s.slice(0, depth + 1));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const push = useCallback((screen: Screen) => {
    setStack((s) => {
      history.pushState({ depth: s.length }, "");
      return [...s, screen];
    });
  }, []);
  const back = useCallback(() => history.back(), []);
  // Remplace l'écran courant (ex. création d'une partie → on ouvre la partie sans pouvoir revenir au formulaire).
  const replace = useCallback((screen: Screen) => setStack((s) => [...s.slice(0, -1), screen]), []);

  return { screen: stack[stack.length - 1], push, back, replace };
}

/** Écrans de l'appli. `onIdle` : vrai à l'accueil (aucune saisie en cours). */
const OPEN_JOIN = "scoreboard:openJoin";

function Screens({ onIdle }: { onIdle(idle: boolean): void }) {
  const { matches, save, remove } = useMatches();
  // Écran à rouvrir après une actualisation (calculé une seule fois, au démarrage).
  const [boot] = useState(() => {
    const resume = loadResume();
    const view = resume.view;
    const screen: Screen | undefined =
      view?.kind === "match" && matches.some((m) => m.id === view.matchId) ? { kind: "match", matchId: view.matchId }
      : view?.kind === "round" && matches.some((m) => m.id === view.matchId) ? { kind: "round", matchId: view.matchId, index: view.index }
      : view?.kind === "join" && resume.joined ? { kind: "join" }
      : undefined;
    return { resume, screen };
  });
  const nav = useNav(boot.screen);

  useEffect(() => onIdle(nav.screen.kind === "home"), [nav.screen.kind, onIdle]);
  const { screen } = nav;

  // --- Salon : hôte ---
  const online = useOnline();
  const salonHost = online.host && online.host.status === "sharing" ? online.host : null;
  /** Partie lancée dans le salon par l'hôte : code, appareils connectés et saisies des invités. */
  const host = salonHost && salonHost.matchId ? { ...salonHost, matchId: salonHost.matchId } : null;
  const stopSharing = () => online.publish(null);
  // Chaque modification de la partie lancée dans le salon est renvoyée aux invités ; partie supprimée = plus de partie.
  useEffect(() => {
    if (!host) return;
    const m = matches.find((x) => x.id === host.matchId);
    online.publish(m ?? null);
  }, [matches]); // eslint-disable-line react-hooks/exhaustive-deps
  // Saisies tapées par l'hôte pour des joueurs sans l'appli (valables pour une seule manche).
  const [hostEntries, setHostEntries] = useState<{ matchId: string; round: number; entries: Record<string, Entry> } | null>(null);
  const addedRound = useRef<string>("");
  const hostMatch = host ? matches.find((x) => x.id === host.matchId) : undefined;
  const hostClaimed = useStickyEntries(host?.claims ?? [], hostMatch);
  // Le garde-fou « une seule fois par manche » retombe dès que le nombre de manches change (ajout, annulation).
  const hostRounds = host ? matches.find((x) => x.id === host.matchId)?.rounds.length : undefined;
  useEffect(() => { addedRound.current = ""; }, [hostRounds]);
  // Dès que tous les joueurs ont saisi leur score, l'hôte (version de référence) ajoute la manche.
  useEffect(() => {
    if (!host || host.status !== "sharing") return;
    const m = matches.find((x) => x.id === host.matchId);
    const g = m && gameById(m.moduleId);
    if (!m || !g?.guestEntry?.(m) || m.settings[SETTING_FINISHED] === "true") return;
    const round = m.rounds.length;
    const mine = hostEntries && hostEntries.matchId === m.id && hostEntries.round === round ? hostEntries.entries : {};
    const attempt = tryBuildRound(g, m, { ...mine, ...hostClaimed });
    const key = `${m.id}:${round}`;
    if ("raw" in attempt && addedRound.current !== key) {
      addedRound.current = key; // une seule fois par manche, même si l'effet se redéclenche
      save(endIfReached(m, matchWithRound(m, attempt.raw)));
      setHostEntries(null);
    }
  }, [hostClaimed, hostEntries, matches]); // eslint-disable-line react-hooks/exhaustive-deps
  // Un invité a changé de nom : l'hôte (version de référence) l'applique si le nom est valide.
  useEffect(() => {
    if (!host) return;
    const original = matches.find((x) => x.id === host.matchId);
    if (!original) return;
    let current = original;
    for (const c of host.claims) {
      const renamed = c.n && c.p ? renamePlayer(current, c.p, c.n) : null;
      if (renamed) current = renamed;
    }
    if (current !== original) save(current);
  }, [host?.claims]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Salon : invité ---
  const join = online.guest;
  const live = join.kind === "live" ? join : null;
  const liveEntries = useStickyEntries(live?.claims ?? [], live?.match ?? null);
  const [initialCode, setInitialCode] = useState<string | undefined>();
  const [joinNote, setJoinNote] = useState<string | null>(null);
  /** Code saisi ou scanné : on rejoint le salon avec son pseudo. */
  const joinAny = (code: string, pseudo: string) => {
    const name = cleanPseudo(pseudo);
    if (!name) { setJoinNote("Tape ton pseudo pour rejoindre le salon."); return; }
    setJoinNote(null);
    online.joinSalon(code, name);
  };
  useEffect(() => {
    const open = () => nav.push({ kind: "join" });
    window.addEventListener(OPEN_JOIN, open);
    return () => window.removeEventListener(OPEN_JOIN, open);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Salon rejoint depuis l'écran « Rejoindre » : on arrive dans la partie si elle est déjà lancée, sinon à l'accueil (le menu montre qui est là).
  useEffect(() => {
    if (screen.kind === "join" && join.kind === "live") {
      if (join.match) nav.replace({ kind: "live" }); else nav.back();
    }
  }, [screen.kind, join.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // Actualisation en pleine partie d'un salon (invité) : écran de chargement le temps de se reconnecter, sans passer par l'accueil.
  const [showTitle, setShowTitle] = useState(() => !boot.screen && !(boot.resume.salon?.role === "guest" && boot.resume.view?.kind === "live"));
  useEffect(() => { if (screen.kind !== "home") setShowTitle(false); }, [screen.kind]);
  const [restoring, setRestoring] = useState(() => boot.resume.salon?.role === "guest" && boot.resume.view?.kind === "live");
  useEffect(() => {
    if (!restoring) return;
    if (join.kind === "failed" || (join.kind === "live" && (join.ended || join.match !== null))) setRestoring(false);
    const t = window.setTimeout(() => setRestoring(false), 10000);
    return () => window.clearTimeout(t);
  }, [restoring, join]);
  // Dès que l'hôte lance une partie dans le salon, elle s'ouvre chez les invités.
  const liveMatchId = live?.match?.id;
  useEffect(() => { if (liveMatchId && screen.kind !== "live" && screen.kind !== "join") nav.push({ kind: "live" }); }, [liveMatchId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (screen.kind === "live" && !liveMatchId) nav.back(); }, [screen.kind, liveMatchId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mémorise l'écran courant pour le rouvrir après une actualisation.
  useEffect(() => {
    patchResume({
      view: screen.kind === "match" ? { kind: "match", matchId: screen.matchId }
        : screen.kind === "round" ? { kind: "round", matchId: screen.matchId, index: screen.index }
        : screen.kind === "live" ? { kind: "live" }
        : undefined,
    });
  }, [screen]);

  // Lien du QR code (#join=CODE) : ouvre directement l'écran « rejoindre », au chargement comme si le site est déjà ouvert.
  const openFromHash = useCallback(() => {
    const code = codeFromHash(location.hash);
    if (!code) return;
    history.replaceState(history.state, "", location.pathname + location.search);
    setInitialCode(code);
    nav.push({ kind: "join" });
    if (cleanPseudo(loadPseudo())) joinAny(code, loadPseudo());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hashHandled = useRef(false);
  useEffect(() => {
    if (!hashHandled.current) {
      hashHandled.current = true;
      openFromHash();
      // Actualisation : on retrouve son salon (l'hôte reprend le même code avec sa partie, les invités restent connectés).
      const salon = boot.resume.salon;
      if (salon && !codeFromHash(location.hash)) {
        if (salon.role === "host") online.createSalon(salon.name, salon.matchId ? matches.find((m) => m.id === salon.matchId) ?? null : null, salon.code);
        else online.joinSalon(salon.code, salon.name);
      }
    }
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [openFromHash]);

  // Hôte d'un salon : la partie qu'il ouvre est partagée avec le salon (la précédente cesse de l'être).
  const openedId = screen.kind === "match" || screen.kind === "round" ? screen.matchId : null;
  const hostReady = online.host?.status === "sharing";
  const sharedId = online.host?.matchId ?? null;
  useEffect(() => {
    if (!hostReady || !openedId || openedId === sharedId) return;
    const m = matches.find((x) => x.id === openedId);
    if (m) online.publish(m);
  }, [hostReady, openedId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (restoring) return <Splash message="Reconnexion au salon…" />;

  // Écran-titre à l'ouverture (sauf si on retourne directement dans une partie après une actualisation).
  if (showTitle && screen.kind === "home")
    return (
      <TitleScreen
        matches={matches}
        onNew={() => setShowTitle(false)}
        onList={() => setShowTitle(false)}
        onResume={(m) => { setShowTitle(false); nav.push({ kind: "match", matchId: m.id }); }}
        live={live?.match && gameById(live.match.moduleId) ? { game: gameById(live.match.moduleId)!.displayName, onOpen: () => { setShowTitle(false); nav.push({ kind: "live" }); } } : undefined}
      />
    );

  if (screen.kind === "home")
    return (
      <HomeScreen
        matches={matches}
        onNew={(g) => nav.push({ kind: "new", gameId: g.id })}
        onOpen={(m) => nav.push({ kind: "match", matchId: m.id })}
        onDelete={(m) => { if (host?.matchId === m.id) stopSharing(); remove(m.id); }}
        onHistory={() => nav.push({ kind: "history" })}
        onOpenLive={liveMatchId ? () => nav.push({ kind: "live" }) : undefined}
      />
    );

  if (screen.kind === "history")
    return (
      <HistoryScreen
        matches={matches}
        onOpen={(m) => nav.push({ kind: "match", matchId: m.id })}
        onDelete={(m) => { if (host?.matchId === m.id) stopSharing(); remove(m.id); }}
        onBack={nav.back}
      />
    );

  if (screen.kind === "join")
    return <JoinScreen state={join} onJoin={(code, pseudo) => joinAny(code, pseudo)} onBack={nav.back} initialCode={initialCode} initialPseudo={loadPseudo()} note={joinNote} />;

  if (screen.kind === "live") {
    const liveGame = live?.match ? gameById(live.match.moduleId) : undefined;
    if (!live || !live.match || !liveGame) return <Missing onBack={nav.back} />;
    presetMe(live.match, online.pseudo); // le joueur qui porte mon pseudo est « moi » : pas de « Qui es-tu ? »
    return (
      <MatchScreen
        match={live.match} game={liveGame} readOnly askWho title={liveGame.displayName}
        online={live.online} onClaim={(d) => online.claimGuest(d)} ended={live.ended}
        entries={liveEntries}
        taken={takenPlayers(live.claims, live.myUid)}
        onBack={nav.back} onNewRound={() => {}} onEditRound={() => {}} onChange={() => {}} onDelete={() => {}}
        note={live.ended
          ? <p className="note-lost">L'hôte a fermé le salon : voici la dernière version de la partie.</p>
          : !live.connected && <p className="note-lost">Connexion perdue : reconnexion automatique dès que la connexion revient.</p>}
      />
    );
  }

  if (screen.kind === "new") {
    const game = gameById(screen.gameId);
    if (!game) return null;
    return (
      <NewMatchScreen
        game={game}
        onBack={nav.back}
        onStart={(m) => { save(m); nav.replace({ kind: "match", matchId: m.id }); if (online.host) online.publish(m); }}
        salonPlayers={online.host ? online.members.map((x) => x.name) : undefined}
      />
    );
  }

  const match = matches.find((m) => m.id === screen.matchId);
  const game = match && gameById(match.moduleId);
  if (!match || !game) return <Missing onBack={nav.back} />;

  if (screen.kind === "match") {
    if (online.host) presetMe(match, online.pseudo); // l'hôte du salon est le joueur qui porte son pseudo : pas de « Qui es-tu ? »
    return (
      <>
      <MatchScreen
        match={match}
        game={game}
        onBack={nav.back}
        onNewRound={() => nav.push({ kind: "round", matchId: match.id, index: null })}
        onEditRound={(i) => nav.push({ kind: "round", matchId: match.id, index: i })}
        onChange={(m) => save(endIfReached(match, m))}
        onReplay={() => {
          // Même jeu, mêmes joueurs et réglages ; la partie terminée reste dans l'historique.
          const settings = { ...match.settings };
          delete settings[SETTING_FINISHED];
          delete settings.pending;
          const m = { ...match, id: newId(), players: match.players.map((p) => ({ ...p, id: newId() })), rounds: [], settings, createdAt: Date.now() };
          save(m);
          nav.replace({ kind: "match", matchId: m.id });
        }}
        onDelete={() => { nav.back(); if (host?.matchId === match.id) stopSharing(); remove(match.id); }}
        sharing={host?.matchId === match.id ? { code: host.code, viewers: host.viewers } : null}
        online={host?.matchId === match.id ? host.online : null}
        onClaim={(d) => online.claimHost(d)}
        entries={(() => {
          const round = match.rounds.length;
          const mine = hostEntries && hostEntries.matchId === match.id && hostEntries.round === round ? hostEntries.entries : {};
          return { ...mine, ...(host?.matchId === match.id ? hostClaimed : {}) };
        })()}
        taken={host?.matchId === match.id ? takenPlayers(host.claims, host.ownUid) : []}
        onHostEntryClear={(id) => setHostEntries((prev) => prev && prev.matchId === match.id ? { ...prev, entries: Object.fromEntries(Object.entries(prev.entries).filter(([k]) => k !== id)) } : prev)}
        onHostEntries={(added) =>
          setHostEntries((prev) => {
            const round = match.rounds.length;
            const base = prev && prev.matchId === match.id && prev.round === round ? prev.entries : {};
            return { matchId: match.id, round, entries: { ...base, ...added } };
          })}
      />
      </>
    );
  }

  const index = screen.index;
  return (
    <DraftCleaner scope={draftScope(match.id, index)}>
      <game.Editor
        match={match}
        roundIndex={index}
        onSave={(raw) => { save(index === null ? endIfReached(match, matchWithRound(match, raw)) : matchWithRoundReplaced(match, index, raw)); nav.back(); }}
        onDelete={index === null ? undefined : () => { save(matchWithoutRound(match, index)); nav.back(); }}
        onCancel={nav.back}
      />
    </DraftCleaner>
  );
}

/** Efface le brouillon quand on quitte l'écran de saisie (enregistrement ou annulation), mais pas en cas d'actualisation. */
function DraftCleaner({ scope, children }: { scope: string; children: React.ReactNode }) {
  useEffect(() => () => clearDrafts(scope), [scope]);
  return <>{children}</>;
}

function Missing({ onBack }: { onBack(): void }) {
  return (
    <div className="screen">
      <main className="content">
        <p>Cette partie n'existe plus.</p>
        <button className="btn" onClick={onBack}>Retour</button>
      </main>
    </div>
  );
}

export default function App() {
  const update = useAppUpdate();
  return (
    <OnlineProvider onJoinScreen={() => window.dispatchEvent(new Event(OPEN_JOIN))}>
      <Screens onIdle={update.setIdle} />
      {update.ready && !update.applying && <UpdateBanner onApply={update.apply} />}
    </OnlineProvider>
  );
}
