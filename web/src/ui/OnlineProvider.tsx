import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { OnlineMenu, type SalonView } from "./online";
import { cleanPseudo, diffMembers } from "../salon";
import { HostSession, SpectatorSession, rememberHostedSalon, removeAbandonedSalon, type HostInfo, type JoinState, type Member } from "../session";
import type { ClaimData } from "../backend";
import type { StoredMatch } from "../core";
import { loadPseudo, savePseudo } from "../pseudo";
import { ACCOUNT_PSEUDO_EVENT, currentAccount, hasAccountSession } from "../account";
import { loadResume, patchResume } from "../resume";

interface OnlineApi {
  /** Dans un salon (hôte ou invité). */
  active: boolean;
  /** Ouvre le menu « Play Party » (le même partout). */
  open(): void;
  /** Hôte : état du salon ouvert (`null` si on n'en a pas ouvert). */
  host: HostInfo | null;
  /** Invité : état du salon rejoint (`idle` si on n'en a pas rejoint). */
  guest: JoinState;
  /** Personnes connectées au salon (hôte ou invité), vide hors salon. */
  members: Member[];
  /** Ouvre un salon (éventuellement avec une partie déjà lancée, ou en reprenant un code après actualisation). */
  createSalon(name: string, match?: StoredMatch | null, resumeCode?: string): void;
  /** Rejoint le salon `code` avec ce pseudo. */
  joinSalon(code: string, pseudo: string): void;
  /** Quitte le salon (l'hôte le ferme). */
  leave(): void;
  /** Hôte : lance (ou met à jour) la partie du salon ; `null` : plus de partie. */
  publish(match: StoredMatch | null): void;
  claimHost(data: ClaimData): void;
  claimGuest(data: ClaimData): void;
  pseudo: string;
}

const idle: JoinState = { kind: "idle" };
const Ctx = createContext<OnlineApi>({
  active: false, open: () => {}, host: null, guest: idle, members: [], createSalon: () => {}, joinSalon: () => {}, leave: () => {},
  publish: () => {}, claimHost: () => {}, claimGuest: () => {}, pseudo: "",
});
export const useOnline = () => useContext(Ctx);

const NOTE_MS = 4500;
/** Après l'ouverture ou l'arrivée dans un salon, les premiers relevés ne sont pas annoncés (la liste se remplit peu à peu). */
const SETTLE_MS = 2500;

/**
 * Le salon : la connexion entre appareils, indépendante des jeux. Un seul à la fois (hôte ou invité).
 * Fournit le bouton unique (via `useOnline`) et affiche le menu de connexion par-dessus n'importe quel écran.
 */
export function OnlineProvider({ children, onJoinScreen }: { children: ReactNode; onJoinScreen(): void }) {
  const hostRef = useRef<HostSession | null>(null);
  const guestRef = useRef<SpectatorSession | null>(null);
  const [host, setHost] = useState<HostInfo | null>(null);
  const [guest, setGuest] = useState<JoinState>(idle);
  const [menu, setMenu] = useState(false);
  const [pseudo, setPseudoState] = useState(loadPseudo);
  // Notifications en haut de l'écran : quelqu'un rejoint ou quitte le salon.
  const [notes, setNotes] = useState<{ id: number; text: string }[]>([]);
  const noteId = useRef(0);
  const notify = useCallback((text: string) => {
    const id = ++noteId.current;
    setNotes((all) => [...all.slice(-2), { id, text }]);
    try { navigator.vibrate?.(60); } catch { /* sans importance */ }
    window.setTimeout(() => setNotes((all) => all.filter((n) => n.id !== id)), NOTE_MS);
  }, []);
  const prevMembers = useRef<Map<string, string> | null>(null);
  const settleUntil = useRef(0);
  const setPseudo = (v: string) => { setPseudoState(v); const c = cleanPseudo(v); if (c) savePseudo(c); };
  // Compte ouvert sur cet appareil : son pseudo est repris dans Play Party (et suit ses changements).
  useEffect(() => {
    const apply = (e: Event) => { const v = (e as CustomEvent<string | null>).detail; const c = v ? cleanPseudo(v) : null; if (c) { setPseudoState(c); savePseudo(c); } };
    window.addEventListener(ACCOUNT_PSEUDO_EVENT, apply);
    if (hasAccountSession()) void currentAccount().catch(() => {});
    return () => window.removeEventListener(ACCOUNT_PSEUDO_EVENT, apply);
  }, []);

  const leave = useCallback(() => {
    hostRef.current?.stop(); hostRef.current = null;
    guestRef.current?.stop(); guestRef.current = null;
    setHost(null); setGuest(idle);
    patchResume({ salon: undefined });
    rememberHostedSalon(null);
  }, []);

  const createSalon = useCallback((name: string, match: StoredMatch | null = null, resumeCode?: string) => {
    leave();
    savePseudo(name);
    setPseudoState(name);
    hostRef.current = new HostSession(match, (info) => {
      setHost(info);
      if (info.status === "sharing") {
        patchResume({ salon: { role: "host", code: info.code, name, matchId: info.matchId ?? undefined } });
        rememberHostedSalon(info.code);
      }
    }, resumeCode, name, () => { setHost(null); patchResume({ salon: undefined }); rememberHostedSalon(null); hostRef.current = null; });
  }, [leave]);

  const joinSalon = useCallback((code: string, name: string) => {
    leave();
    const clean = cleanPseudo(name);
    if (!clean) return;
    savePseudo(clean);
    setPseudoState(clean);
    guestRef.current = new SpectatorSession(code, setGuest, clean);
    patchResume({ salon: { role: "guest", code, name: clean } });
  }, [leave]);

  useEffect(() => () => { hostRef.current?.stop(); guestRef.current?.stop(); }, []);
  // Un salon laissé ouvert à la dernière visite (appli fermée sans le fermer) et qu'on ne reprend pas : on le supprime du serveur.
  useEffect(() => { if (!loadResume().salon) void removeAbandonedSalon(); }, []);

  // Invité : dès qu'on est dans le salon, on montre qui est connecté (sauf si une partie est déjà lancée : on y arrive directement).
  const wasLive = useRef(false);
  useEffect(() => {
    const live = guest.kind === "live";
    if (live && !wasLive.current && !guest.match) setMenu(true);
    wasLive.current = live;
  }, [guest]);

  const members = host ? host.members : guest.kind === "live" ? guest.members : null;
  const closed = guest.kind === "live" && guest.ended;
  useEffect(() => {
    if (!members) { prevMembers.current = null; settleUntil.current = 0; return; }
    const prev = prevMembers.current;
    prevMembers.current = new Map(members.map((m) => [m.uid, m.name]));
    if (!prev) { settleUntil.current = Date.now() + SETTLE_MS; return; }
    if (closed || Date.now() < settleUntil.current) return;
    const { joined, left } = diffMembers(prev, members);
    for (const n of joined) notify(`${n} a rejoint le salon`);
    for (const n of left) notify(`${n} a quitté le salon`);
  }, [members, closed, notify]);

  const salon: SalonView = useMemo(() => {
    if (host) {
      if (host.status === "error") return { kind: "failed", role: "host", reason: "host" };
      if (host.status === "starting") return { kind: "pending", role: "host" };
      return { kind: "in", role: "host", code: host.code, members: host.members, connected: true, closed: false };
    }
    if (guest.kind === "connecting") return { kind: "pending", role: "guest" };
    if (guest.kind === "failed") return { kind: "failed", role: "guest", reason: guest.reason };
    if (guest.kind === "live") {
      return { kind: "in", role: "guest", code: "", members: guest.members, connected: guest.connected, closed: guest.ended };
    }
    return { kind: "none" };
  }, [host, guest]);

  const api = useMemo<OnlineApi>(() => ({
    active: salon.kind === "in" && !salon.closed,
    open: () => setMenu(true),
    host, guest,
    members: host ? host.members : guest.kind === "live" ? guest.members : [],
    createSalon, joinSalon, leave,
    publish: (m) => hostRef.current?.update(m),
    claimHost: (d) => hostRef.current?.claim(d),
    claimGuest: (d) => guestRef.current?.claim(d),
    pseudo,
  }), [salon, host, guest, createSalon, joinSalon, leave, pseudo]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {notes.length > 0 && (
        <div className="notify-stack" aria-live="polite">
          {notes.map((n) => (
            <button key={n.id} className="notify" onClick={() => { setNotes((all) => all.filter((x) => x.id !== n.id)); setMenu(true); }}>
              <span className="online-dot inline" aria-hidden="true" />
              <span>{n.text}</span>
            </button>
          ))}
        </div>
      )}
      {menu && (
        <OnlineMenu
          salon={salon} pseudo={pseudo} onPseudo={setPseudo}
          onCreate={(name) => createSalon(name)}
          onJoin={() => { setMenu(false); onJoinScreen(); }}
          onLeave={() => { leave(); setMenu(false); }}
          onRetry={() => { const n = cleanPseudo(pseudo); if (n) createSalon(n); }}
          onClose={() => setMenu(false)}
        />
      )}
    </Ctx.Provider>
  );
}
