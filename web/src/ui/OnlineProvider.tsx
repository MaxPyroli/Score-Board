import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { OnlineMenu, type SalonView } from "./online";
import { SalonGuest, SalonHost, cleanPseudo, type GuestState, type SalonInfo } from "../salon";
import { loadPseudo, savePseudo } from "../pseudo";
import { loadResume, patchResume } from "../resume";

interface OnlineApi {
  /** Dans un salon (hôte ou invité). */
  active: boolean;
  /** Ouvre le menu de connexion (le même partout). */
  open(): void;
  /** Rejoint le salon `code` avec ce pseudo (sans ouvrir de menu). */
  joinSalon(code: string, pseudo: string): void;
}

const Ctx = createContext<OnlineApi>({ active: false, open: () => {}, joinSalon: () => {} });
export const useOnline = () => useContext(Ctx);

/**
 * Le salon : la connexion entre appareils, indépendante des jeux. Un seul à la fois (hôte ou invité).
 * Fournit le bouton unique (via `useOnline`) et affiche le menu de connexion par-dessus n'importe quel écran.
 */
export function OnlineProvider({ children, onJoinScreen }: { children: ReactNode; onJoinScreen(): void }) {
  const hostRef = useRef<SalonHost | null>(null);
  const guestRef = useRef<SalonGuest | null>(null);
  const [host, setHost] = useState<SalonInfo | null>(null);
  const [guest, setGuest] = useState<GuestState | null>(null);
  const [menu, setMenu] = useState(false);
  const [pseudo, setPseudoState] = useState(loadPseudo);
  const setPseudo = (v: string) => { setPseudoState(v); const c = cleanPseudo(v); if (c) savePseudo(c); };

  const leave = useCallback(() => {
    hostRef.current?.stop(); hostRef.current = null;
    guestRef.current?.stop(); guestRef.current = null;
    setHost(null); setGuest(null);
    patchResume({ salon: undefined });
  }, []);

  const create = useCallback((name: string, resumeCode?: string) => {
    leave();
    savePseudo(name);
    hostRef.current = new SalonHost(name, (info) => {
      setHost(info);
      if (info.status === "open") patchResume({ salon: { role: "host", code: info.code, name } });
    }, resumeCode);
  }, [leave]);

  const joinSalon = useCallback((code: string, name: string) => {
    leave();
    const clean = cleanPseudo(name);
    if (!clean) return;
    savePseudo(clean);
    setPseudoState(clean);
    guestRef.current = new SalonGuest(code, clean, setGuest);
    patchResume({ salon: { role: "guest", code, name: clean } });
    setMenu(true);
  }, [leave]);

  // Après une actualisation : on retrouve son salon (l'hôte reprend le même code, les invités restent connectés).
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const s = loadResume().salon;
    if (!s) return;
    if (s.role === "host") create(s.name, s.code); else joinSalon(s.code, s.name);
    setMenu(false);
  }, [create, joinSalon]);
  useEffect(() => () => { hostRef.current?.stop(); guestRef.current?.stop(); }, []);

  const salon: SalonView = useMemo(() => {
    if (host) {
      if (host.status === "error") return { kind: "failed", role: "host", reason: "host" };
      if (host.status === "starting") return { kind: "pending", role: "host" };
      return { kind: "in", role: "host", code: host.code, members: host.members, connected: true, closed: false };
    }
    if (guest) {
      if (guest.kind === "connecting") return { kind: "pending", role: "guest" };
      if (guest.kind === "failed") return { kind: "failed", role: "guest", reason: guest.reason };
      return { kind: "in", role: "guest", code: guest.code, members: guest.members, connected: guest.connected, closed: guest.closed };
    }
    return { kind: "none" };
  }, [host, guest]);

  const api = useMemo<OnlineApi>(
    () => ({ active: salon.kind === "in" && !(salon.role === "guest" && salon.closed), open: () => setMenu(true), joinSalon }),
    [salon, joinSalon],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      {menu && (
        <OnlineMenu
          salon={salon} pseudo={pseudo} onPseudo={setPseudo}
          onCreate={(name) => create(name)}
          onJoin={() => { setMenu(false); onJoinScreen(); }}
          onLeave={() => { leave(); setMenu(false); }}
          onRetry={() => { const n = cleanPseudo(pseudo); if (n) create(n); }}
          onClose={() => setMenu(false)}
        />
      )}
    </Ctx.Provider>
  );
}
