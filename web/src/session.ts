// Partage de partie en direct : l'hôte publie la partie sous un code à 4 caractères, les invités la suivent
// en lecture seule (Firebase Realtime Database, voir backend.ts et docs/firebase.md).
import { isPlayerColor } from "./playerColors";
import { JOIN_REQUEST, type StoredMatch } from "./core";
import { gameById } from "./games/registry";
import { ClaimsGrace, CONNECTION_GRACE_MS } from "./claimsGrace";
import { getBackend, type Backend, type Claim, type ClaimData } from "./backend";

export const CODE_LENGTH = 4;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I, comme sur Android

export const generateCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

/** Code saisi à la main : majuscules, espaces et tirets ignorés. `null` s'il est invalide. */
export function normalizeCode(input: string): string | null {
  const cleaned = input.toUpperCase().replace(/[\s-]/g, "");
  return cleaned.length === CODE_LENGTH && [...cleaned].every((c) => ALPHABET.includes(c)) ? cleaned : null;
}

/** Lien contenu dans le QR code : ouvre l'appli directement sur « rejoindre ». */
export const joinUrl = (code: string, base = location.href.split("#")[0]) => `${base}#join=${code}`;

export function codeFromHash(hash: string): string | null {
  const m = /^#join=(.+)$/.exec(hash);
  return m ? normalizeCode(m[1]) : null;
}

const MAX_ROUNDS = 1000;

/**
 * Données reçues d'un autre appareil : on ne les affiche que si elles sont complètes et cohérentes
 * (jeu connu, joueurs valides, chaque manche lisible et calculable). `null` sinon.
 */
export function validateReceived(data: unknown): StoredMatch | null {
  try {
    const msg = data as { v?: unknown; type?: unknown; match?: Record<string, unknown> };
    if (!msg || msg.v !== 1 || msg.type !== "snapshot" || typeof msg.match !== "object" || msg.match === null) return null;
    const m = msg.match;
    if (typeof m.id !== "string" || typeof m.moduleId !== "string" || typeof m.createdAt !== "number") return null;
    const game = gameById(m.moduleId);
    if (!game) return null;
    if (!Array.isArray(m.players) || m.players.length < game.minPlayers || m.players.length > game.maxPlayers) return null;
    const players = m.players.map((p: { id?: unknown; name?: unknown; color?: unknown }) => {
      if (typeof p?.id !== "string" || typeof p?.name !== "string" || p.id.length > 64 || p.name.length > 40) throw new Error();
      return isPlayerColor(p.color) ? { id: p.id, name: p.name, color: p.color } : { id: p.id, name: p.name };
    });
    if (new Set(players.map((p) => p.id)).size !== players.length) return null;
    if (!Array.isArray(m.rounds) || m.rounds.length > MAX_ROUNDS) return null;
    if (!m.rounds.every((r) => typeof r === "string" && r.length < 4000)) return null;
    const settings: Record<string, string> = {};
    if (m.settings && typeof m.settings === "object") {
      for (const [k, v] of Object.entries(m.settings as Record<string, unknown>)) if (typeof v === "string" && v.length < 40) settings[k] = v;
    }
    const match: StoredMatch = { id: m.id, moduleId: m.moduleId, players, rounds: m.rounds as string[], settings, createdAt: m.createdAt };
    game.roundScores(match); // lève une erreur si une manche est illisible
    for (let i = 0; i < match.rounds.length; i++) game.describeRound(match, i);
    return match;
  } catch {
    return null;
  }
}

// Le contenu d'une session est un « salon » : l'identifiant de l'hôte et, quand une partie est lancée, cette partie.
// (Ancien format, une partie seule : toujours lu, comme un salon dont l'hôte est inconnu.)
export const MAX_PSEUDO = 20;

export interface Member {
  uid: string;
  name: string;
  host: boolean;
  /** Cet appareil. */
  you: boolean;
}

/** Membres du salon : les appareils connectés qui ont un pseudo. L'hôte en premier, puis par ordre alphabétique. */
export function membersOf(claims: Claim[], hostUid: string, ownUid: string): Member[] {
  return claims
    .filter((c) => !!c.n)
    .map((c) => ({ uid: c.uid, name: c.n as string, host: c.uid === hostUid, you: c.uid === ownUid }))
    .sort((a, b) => Number(b.host) - Number(a.host) || a.name.localeCompare(b.name, "fr"));
}

/** Un salon sans aucune activité depuis ce délai est fermé (côté hôte) et n'est plus rejoignable (côté invité). */
export const SALON_TTL_MS = 12 * 60 * 60 * 1000;
/** L'hôte, tant que son appli est ouverte, rafraîchit l'heure du salon à ce rythme (preuve qu'il est toujours là). */
const HEARTBEAT_MS = 5 * 60 * 1000;

/** Salon abandonné ? `at` : dernière heure donnée par l'hôte (`null` : ancien format, jamais considéré comme expiré). */
export const isSalonExpired = (at: number | null, now = Date.now()): boolean => at !== null && now - at > SALON_TTL_MS;

export const salonPayload = (hostUid: string, match: StoredMatch | null, at = Date.now()) =>
  JSON.stringify({ v: 1, type: "salon", host: hostUid, match, at });

/** Contenu reçu → salon (hôte et partie en cours, éventuellement aucune), ou `null` s'il est illisible. */
export function parseSalon(payload: string): { host: string; match: StoredMatch | null; at: number | null } | null {
  try {
    const o = JSON.parse(payload);
    if (o && o.v === 1 && o.type === "salon" && typeof o.host === "string") {
      const at = typeof o.at === "number" ? o.at : null;
      if (o.match === null || o.match === undefined) return { host: o.host, match: null, at };
      const match = validateReceived({ v: 1, type: "snapshot", match: o.match });
      return match ? { host: o.host, match, at } : null;
    }
    const legacy = validateReceived({ v: 1, type: "snapshot", match: o });
    return legacy ? { host: "", match: legacy, at: null } : null;
  } catch {
    return null;
  }
}

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

export type HostStatus = "starting" | "sharing" | "error";

export interface HostInfo {
  status: HostStatus;
  code: string;
  /** Identifiant anonyme de l'appareil de l'hôte. */
  ownUid: string;
  /** Appareils connectés autres que celui de l'hôte. */
  viewers: number;
  /** Joueurs actuellement connectés. */
  online: string[];
  /** Personnes du salon (appareils connectés avec un pseudo). */
  members: Member[];
  /** Partie lancée dans le salon (`null` : aucune). */
  matchId: string | null;
  /** Signatures de tous les appareils connectés (changements de nom demandés inclus). */
  claims: Claim[];
}

/** Côté hôte : publie la partie à chaque changement et compte les spectateurs. */
export class HostSession {
  code: string;
  private backend: Backend | null = null;
  private latest: StoredMatch | null;
  private stopped = false;
  private claims: Claim[] = [];
  private grace = new ClaimsGrace();
  private graceTimer: ReturnType<typeof setTimeout> | undefined;
  private ownUid = "";
  private offClaims: (() => void) | null = null;
  private announcer: ReturnType<Backend["announce"]> | null = null;
  private identity: ClaimData | null = null;
  private wakeLock: { release(): Promise<void> } | null = null;
  private onVisible = () => { if (document.visibilityState === "visible" && !this.stopped) void this.keepAwake(); };
  private lastActivity = Date.now();
  private heartbeat: ReturnType<typeof setInterval> | undefined;

  constructor(
    match: StoredMatch | null,
    private onChange: (s: HostInfo) => void,
    /** Code à reprendre après une actualisation de la page (les invités restent connectés). */
    resumeCode?: string,
    /** Pseudo de l'hôte dans le salon. */
    private name = "",
    /** Appelé quand le salon se ferme tout seul (aucune activité depuis 12 h). */
    private onExpire?: () => void,
  ) {
    this.code = resumeCode && normalizeCode(resumeCode) ? resumeCode : generateCode();
    this.latest = match;
    if (name) this.identity = { p: JOIN_REQUEST, n: name };
    void this.keepAwake();
    document.addEventListener("visibilitychange", this.onVisible);
    void this.start();
  }

  private emit(status: HostStatus) {
    this.onChange({
      status,
      code: this.code,
      ownUid: this.ownUid,
      viewers: this.claims.filter((c) => c.uid !== this.ownUid).length,
      online: this.claims.filter((c) => c.p).map((c) => c.p),
      members: membersOf(this.claims, this.ownUid, this.ownUid),
      matchId: this.latest?.id ?? null,
      claims: this.claims,
    });
  }

  /** Garde l'écran allumé pendant le partage : un téléphone en veille coupe la connexion. */
  private async keepAwake() {
    try {
      this.wakeLock = (await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen")) ?? null;
    } catch { /* non supporté ou refusé : sans importance */ }
  }

  private async start() {
    this.emit("starting");
    try {
      const backend = await getBackend();
      if (!backend) return this.emit("error");
      this.backend = backend;
      this.ownUid = await backend.uid();
      for (let attempt = 0; attempt < 6; attempt++) {
        const result = await withTimeout(backend.publish(this.code, salonPayload(this.ownUid, this.latest)), 15000);
        if (this.stopped) return void backend.remove(this.code).catch(() => {});
        if (result === "ok") {
          this.announcer = backend.announce(this.code);
          if (this.identity) this.announcer.set(this.identity);
          this.heartbeat = setInterval(() => this.beat(), HEARTBEAT_MS);
          this.offClaims = backend.watchClaims(this.code, (claims) => {
            this.lastActivity = Date.now();
            this.claims = this.grace.update(claims);
            this.emit("sharing");
            // Les signatures en sursis (appareil coupé il y a peu) sont retirées à l'échéance, sans attendre un autre événement.
            clearTimeout(this.graceTimer);
            const left = this.grace.nextExpiryIn(new Set(claims.map((c) => c.uid)));
            if (left !== null) this.graceTimer = setTimeout(() => { if (!this.stopped) { this.claims = this.grace.current(); this.emit("sharing"); } }, left + 50);
          });
          return this.emit("sharing");
        }
        this.code = generateCode(); // code déjà pris : on en tire un autre
      }
      this.emit("error");
    } catch {
      if (!this.stopped) this.emit("error");
    }
  }

  /** L'hôte dit quel joueur il est (`""` = aucun) : il apparaît alors comme connecté. */
  /** Toutes les 5 minutes : salon sans activité depuis 12 h = fermé ; sinon on rafraîchit son heure pour que les invités le sachent vivant. */
  private beat() {
    if (this.stopped) return;
    if (Date.now() - this.lastActivity > SALON_TTL_MS) {
      this.stop();
      this.onExpire?.();
      return;
    }
    void this.backend?.publish(this.code, salonPayload(this.ownUid, this.latest)).catch(() => {});
  }

  claim(data: ClaimData) {
    this.lastActivity = Date.now();
    if (data.n) this.name = data.n;
    this.identity = { ...data, n: data.n ?? (this.name || undefined) };
    this.announcer?.set(this.identity);
  }

  /** Lance (ou met à jour) la partie du salon ; `null` : plus de partie. */
  update(match: StoredMatch | null) {
    this.lastActivity = Date.now();
    this.latest = match;
    // Hors connexion, l'envoi est mis en attente et part au retour du réseau.
    void this.backend?.publish(this.code, salonPayload(this.ownUid, match)).catch(() => {});
    this.emit("sharing");
  }

  stop() {
    this.stopped = true;
    clearInterval(this.heartbeat);
    document.removeEventListener("visibilitychange", this.onVisible);
    void this.wakeLock?.release().catch(() => {});
    clearTimeout(this.graceTimer);
    this.offClaims?.();
    this.announcer?.stop();
    void this.backend?.remove(this.code).catch(() => {});
  }
}

export type FailReason = "unknown" | "unreachable" | "invalid";

export type JoinState =
  | { kind: "idle" }
  | { kind: "connecting" }
  | { kind: "failed"; reason: FailReason }
  | { kind: "live"; match: StoredMatch | null; hostUid: string; members: Member[]; connected: boolean; ended: boolean; online: string[]; claims: Claim[]; myUid: string };

const FIRST_ANSWER_MS = 20000;

/** Côté invité : suit la partie en lecture seule ; Firebase se reconnecte tout seul si le lien se coupe. */
export class SpectatorSession {
  private stopFns: (() => void)[] = [];
  private stopped = false;
  private match: StoredMatch | null = null;
  private opened = false;
  private hostUid = "";
  private connected = true;
  private ended = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private announcer: ReturnType<Backend["announce"]> | null = null;
  private identity: ClaimData | null = null;
  private online: string[] = [];
  private claims: Claim[] = [];
  private grace = new ClaimsGrace();
  private graceTimer: ReturnType<typeof setTimeout> | undefined;
  private downTimer: ReturnType<typeof setTimeout> | undefined;
  private myUid = "";

  constructor(private code: string, private onChange: (s: JoinState) => void, private name = "") {
    if (name) this.identity = { p: JOIN_REQUEST, n: name };
    onChange({ kind: "connecting" });
    void this.start();
  }

  private fail(reason: FailReason) {
    if (this.stopped) return;
    this.stop();
    this.onChange({ kind: "failed", reason });
  }

  private emitLive() {
    if (this.opened) {
      this.onChange({
        kind: "live", match: this.match, hostUid: this.hostUid, members: membersOf(this.claims, this.hostUid, this.myUid),
        connected: this.connected, ended: this.ended, online: this.online, claims: this.claims, myUid: this.myUid,
      });
    }
  }

  private async start() {
    const backend = await getBackend().catch(() => null);
    if (this.stopped) return;
    if (!backend) return this.fail("unreachable");
    this.timer = setTimeout(() => { if (!this.opened) this.fail("unreachable"); }, FIRST_ANSWER_MS);
    this.stopFns.push(
      backend.watch(
        this.code,
        (r) => {
          if (this.stopped) return;
          clearTimeout(this.timer);
          if (!r.exists) {
            if (!this.opened) return this.fail("unknown");
            this.ended = true; // l'hôte a fermé le salon ; on garde la dernière version
            return this.emitLive();
          }
          const salon = parseSalon(r.payload);
          if (!salon) return this.opened ? undefined : this.fail("invalid");
          if (!this.opened && isSalonExpired(salon.at)) return this.fail("unknown"); // salon abandonné par son hôte
          this.match = salon.match;
          this.hostUid = salon.host;
          this.opened = true;
          this.ended = false;
          if (!this.announcer) {
            void backend.uid().then((u) => { this.myUid = u; this.emitLive(); });
            this.announcer = backend.announce(this.code);
            this.stopFns.push(() => this.announcer?.stop());
            if (this.identity) this.announcer.set(this.identity);
            this.stopFns.push(backend.watchClaims(this.code, (claims) => {
              this.claims = this.grace.update(claims);
              this.online = this.claims.filter((c) => c.p).map((c) => c.p);
              this.emitLive();
              clearTimeout(this.graceTimer);
              const left = this.grace.nextExpiryIn(new Set(claims.map((c) => c.uid)));
              if (left !== null) this.graceTimer = setTimeout(() => {
                if (this.stopped) return;
                this.claims = this.grace.current();
                this.online = this.claims.filter((c) => c.p).map((c) => c.p);
                this.emitLive();
              }, left + 50);
            }));
          }
          this.emitLive();
        },
        (up) => {
          // Retour de la connexion : tout de suite. Perte : seulement si elle dure, pour ne pas faire clignoter le bandeau.
          clearTimeout(this.downTimer);
          if (up) { this.connected = true; this.emitLive(); }
          else this.downTimer = setTimeout(() => { if (!this.stopped) { this.connected = false; this.emitLive(); } }, CONNECTION_GRACE_MS);
        },
        () => this.fail("unreachable"),
      ),
    );
  }

  /** Cet appareil dit quel joueur il est (`""` = regarde seulement) et, éventuellement, son nouveau nom. */
  claim(data: ClaimData) {
    if (data.n) this.name = data.n;
    this.identity = { ...data, n: data.n ?? (this.name || undefined) };
    this.announcer?.set(this.identity);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearTimeout(this.graceTimer);
    clearTimeout(this.downTimer);
    for (const f of this.stopFns) f();
    this.stopFns = [];
  }
}

// Salon laissé ouvert par un hôte qui a fermé l'appli : au retour de l'hôte, s'il ne le reprend pas, on le supprime du serveur.
const LAST_KEY = "scoreboard.lastSalon";

export function rememberHostedSalon(code: string | null): void {
  try {
    if (code) localStorage.setItem(LAST_KEY, code); else localStorage.removeItem(LAST_KEY);
  } catch { /* sans importance */ }
}

export async function removeAbandonedSalon(keepCode?: string): Promise<void> {
  try {
    const code = localStorage.getItem(LAST_KEY);
    if (!code || code === keepCode) return;
    localStorage.removeItem(LAST_KEY);
    const backend = await getBackend();
    await backend?.remove(code);
  } catch { /* sans importance */ }
}
