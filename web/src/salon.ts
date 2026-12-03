// « Salon » : la connexion entre appareils, indépendante des jeux. L'hôte ouvre un salon (code à 4 caractères + QR code),
// les autres le rejoignent avec un pseudo ; tout le monde voit qui est connecté. Les parties se lanceront ensuite depuis le salon.
// Même serveur et mêmes règles que le partage de partie (backend.ts) : le salon est une session dont le contenu est « salon ».
import { getBackend, type Backend, type Claim, type ClaimData } from "./backend";
import { ClaimsGrace, CONNECTION_GRACE_MS } from "./claimsGrace";
import { JOIN_REQUEST } from "./core";
import { generateCode, normalizeCode } from "./session";

export const MAX_PSEUDO = 20;

export interface Member {
  uid: string;
  name: string;
  host: boolean;
  /** Cet appareil. */
  you: boolean;
}

export const salonPayload = (hostUid: string) => JSON.stringify({ v: 1, type: "salon", host: hostUid });

/** Contenu d'une session : un salon (avec l'identifiant de son hôte) ou autre chose (`null`). */
export function parseSalon(payload: string): { host: string } | null {
  try {
    const o = JSON.parse(payload);
    return o && o.v === 1 && o.type === "salon" && typeof o.host === "string" ? { host: o.host } : null;
  } catch {
    return null;
  }
}

/** Pseudo valide : non vide, 20 caractères au plus, espaces superflus retirés. `null` sinon. */
export function cleanPseudo(raw: string): string | null {
  const s = raw.trim().replace(/\s+/g, " ");
  return s && s.length <= MAX_PSEUDO ? s : null;
}

/** Membres du salon : les appareils connectés qui ont donné un pseudo. L'hôte en premier, puis par ordre alphabétique. */
export function membersOf(claims: Claim[], hostUid: string, ownUid: string): Member[] {
  return claims
    .filter((c) => c.p === JOIN_REQUEST && !!c.n)
    .map((c) => ({ uid: c.uid, name: c.n as string, host: c.uid === hostUid, you: c.uid === ownUid }))
    .sort((a, b) => Number(b.host) - Number(a.host) || a.name.localeCompare(b.name, "fr"));
}

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

const identity = (name: string): ClaimData => ({ p: JOIN_REQUEST, n: name });

export type SalonStatus = "starting" | "open" | "error";

export interface SalonInfo {
  status: SalonStatus;
  code: string;
  ownUid: string;
  members: Member[];
}

/** Côté hôte : ouvre le salon sous un code et suit les appareils connectés. */
export class SalonHost {
  code: string;
  private backend: Backend | null = null;
  private stopped = false;
  private ownUid = "";
  private claims: Claim[] = [];
  private grace = new ClaimsGrace();
  private graceTimer: ReturnType<typeof setTimeout> | undefined;
  private offClaims: (() => void) | null = null;
  private announcer: ReturnType<Backend["announce"]> | null = null;

  constructor(private name: string, private onChange: (s: SalonInfo) => void, resumeCode?: string) {
    this.code = resumeCode && normalizeCode(resumeCode) ? resumeCode : generateCode();
    void this.start();
  }

  private emit(status: SalonStatus) {
    this.onChange({ status, code: this.code, ownUid: this.ownUid, members: membersOf(this.claims, this.ownUid, this.ownUid) });
  }

  private async start() {
    this.emit("starting");
    try {
      const backend = await getBackend();
      if (!backend) return this.emit("error");
      this.backend = backend;
      this.ownUid = await backend.uid();
      for (let attempt = 0; attempt < 6; attempt++) {
        const result = await withTimeout(backend.publish(this.code, salonPayload(this.ownUid)), 15000);
        if (this.stopped) return void backend.remove(this.code).catch(() => {});
        if (result === "ok") {
          this.announcer = backend.announce(this.code);
          this.announcer.set(identity(this.name));
          this.offClaims = backend.watchClaims(this.code, (claims) => {
            this.claims = this.grace.update(claims);
            this.emit("open");
            clearTimeout(this.graceTimer);
            const left = this.grace.nextExpiryIn(new Set(claims.map((c) => c.uid)));
            if (left !== null) this.graceTimer = setTimeout(() => { if (!this.stopped) { this.claims = this.grace.current(); this.emit("open"); } }, left + 50);
          });
          return this.emit("open");
        }
        this.code = generateCode(); // code déjà pris : on en tire un autre
      }
      this.emit("error");
    } catch {
      if (!this.stopped) this.emit("error");
    }
  }

  rename(name: string) {
    this.name = name;
    this.announcer?.set(identity(name));
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.graceTimer);
    this.offClaims?.();
    this.announcer?.stop();
    void this.backend?.remove(this.code).catch(() => {});
  }
}

export type SalonFail = "unknown" | "unreachable" | "invalid";

export type GuestState =
  | { kind: "connecting" }
  | { kind: "failed"; reason: SalonFail }
  | { kind: "in"; code: string; members: Member[]; connected: boolean; closed: boolean; ownUid: string };

const FIRST_ANSWER_MS = 20000;

/** Côté invité : rejoint le salon avec un pseudo et suit les appareils connectés. */
export class SalonGuest {
  private stopFns: (() => void)[] = [];
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private downTimer: ReturnType<typeof setTimeout> | undefined;
  private graceTimer: ReturnType<typeof setTimeout> | undefined;
  private announcer: ReturnType<Backend["announce"]> | null = null;
  private grace = new ClaimsGrace();
  private claims: Claim[] = [];
  private hostUid = "";
  private ownUid = "";
  private opened = false;
  private connected = true;
  private closed = false;

  constructor(private code: string, private name: string, private onChange: (s: GuestState) => void) {
    onChange({ kind: "connecting" });
    void this.start();
  }

  private fail(reason: SalonFail) {
    if (this.stopped) return;
    this.stop();
    this.onChange({ kind: "failed", reason });
  }

  private emit() {
    if (!this.opened) return;
    this.onChange({
      kind: "in", code: this.code, members: membersOf(this.claims, this.hostUid, this.ownUid),
      connected: this.connected, closed: this.closed, ownUid: this.ownUid,
    });
  }

  private async start() {
    const backend = await getBackend().catch(() => null);
    if (this.stopped) return;
    if (!backend) return this.fail("unreachable");
    this.ownUid = await backend.uid().catch(() => "");
    this.timer = setTimeout(() => { if (!this.opened) this.fail("unreachable"); }, FIRST_ANSWER_MS);
    this.stopFns.push(backend.watch(
      this.code,
      (r) => {
        if (this.stopped) return;
        clearTimeout(this.timer);
        if (!r.exists) {
          if (!this.opened) return this.fail("unknown");
          this.closed = true; // l'hôte a fermé le salon
          return this.emit();
        }
        const salon = parseSalon(r.payload);
        if (!salon) return this.opened ? undefined : this.fail("invalid");
        this.hostUid = salon.host;
        this.closed = false;
        if (!this.opened) {
          this.opened = true;
          this.announcer = backend.announce(this.code);
          this.stopFns.push(() => this.announcer?.stop());
          this.announcer.set(identity(this.name));
          this.stopFns.push(backend.watchClaims(this.code, (claims) => {
            this.claims = this.grace.update(claims);
            this.emit();
            clearTimeout(this.graceTimer);
            const left = this.grace.nextExpiryIn(new Set(claims.map((c) => c.uid)));
            if (left !== null) this.graceTimer = setTimeout(() => { if (!this.stopped) { this.claims = this.grace.current(); this.emit(); } }, left + 50);
          }));
        }
        this.emit();
      },
      (up) => {
        clearTimeout(this.downTimer);
        if (up) { this.connected = true; this.emit(); }
        else this.downTimer = setTimeout(() => { if (!this.stopped) { this.connected = false; this.emit(); } }, CONNECTION_GRACE_MS);
      },
      () => this.fail("unreachable"),
    ));
  }

  rename(name: string) {
    this.name = name;
    this.announcer?.set(identity(name));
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

export type CodeKind = "salon" | "match" | "unknown" | "unreachable";

/** Que contient ce code : un salon, une partie partagée (ancien partage), rien, ou le serveur ne répond pas ? */
export async function probe(code: string): Promise<CodeKind> {
  const backend = await getBackend().catch(() => null);
  if (!backend) return "unreachable";
  return new Promise<CodeKind>((resolve) => {
    let off: (() => void) | null = null;
    let done = false;
    const finish = (k: CodeKind) => { if (done) return; done = true; clearTimeout(timer); queueMicrotask(() => off?.()); resolve(k); };
    const timer = setTimeout(() => finish("unreachable"), 15000);
    off = backend.watch(code, (r) => finish(!r.exists ? "unknown" : parseSalon(r.payload) ? "salon" : "match"), () => {}, () => finish("unreachable"));
  });
}
