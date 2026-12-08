import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Dialog } from "./components";
import { ShareIcon } from "./PlusMinus";
import { MAX_PSEUDO, cleanPseudo } from "../salon";
import type { FailReason, Member } from "../session";
import { joinUrl } from "../session";
import { sharingConfigured } from "../backend";

/** Symbole de Play Party : un point central entouré d'ondes (même symbole partout : boutons, écran-titre, menu). */
export function OnlineIcon() {
  return (
    <svg className="glyph" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
      <path d="M7.4 7.4a9 9 0 0 0 0 9.2M16.6 7.4a9 9 0 0 1 0 9.2" />
      <path d="M4.4 4.6a13.4 13.4 0 0 0 0 14.8M19.6 4.6a13.4 13.4 0 0 1 0 14.8" />
    </svg>
  );
}

/** Bouton du salon (accueil, création, partie) ; pastille verte quand on est dans un salon. */
export function OnlineButton({ active, onClick }: { active?: boolean; onClick(): void }) {
  return (
    <button className="icon round plain online-btn" aria-label={active ? "Play Party (salon ouvert)" : "Play Party"} title="Play Party" onClick={onClick}>
      <OnlineIcon />
      {active && <span className="online-dot" aria-hidden="true" />}
    </button>
  );
}

/** Ce que le menu affiche d'un salon. */
export type SalonView =
  | { kind: "none" }
  | { kind: "pending"; role: "host" | "guest" }
  | { kind: "failed"; role: "host" | "guest"; reason: FailReason | "host" }
  | { kind: "in"; role: "host" | "guest"; code: string; members: Member[]; connected: boolean; closed: boolean };

const FAIL_TEXT: Record<FailReason | "host", string> = {
  unknown: "Code inconnu : vérifie le code, et que l'hôte garde son salon ouvert.",
  unreachable: "Impossible de joindre le service de connexion. Vérifie ta connexion internet.",
  invalid: "Ce code n'est pas celui d'un salon (versions de l'appli différentes ?).",
  host: "Impossible d'ouvrir le salon. Vérifie ta connexion internet.",
};

function MemberList({ members }: { members: Member[] }) {
  return (
    <ul className="members" aria-label="Personnes connectées">
      {members.map((m) => (
        <li key={m.uid} className={m.you ? "you" : ""}>
          <span className="online-dot inline" aria-hidden="true" />
          <span className="name">{m.name}</span>
          {m.host && <span className="tag">hôte</span>}
          {m.you && <span className="tag">toi</span>}
        </li>
      ))}
    </ul>
  );
}

function Invite({ code }: { code: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { QRCode.toDataURL(joinUrl(code), { margin: 1, width: 200 }).then(setQr, () => setQr(null)); }, [code]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(joinUrl(code)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* sans importance */ }
  };
  // Menu « Partager » du téléphone (messages, WhatsApp…) quand l'appareil le permet.
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const share = async () => {
    try { await navigator.share({ title: "Score Board", text: `Rejoins mon salon Score Board : code ${code}`, url: joinUrl(code) }); } catch { /* partage annulé */ }
  };
  return (
    <div className="invite">
      <p className="hint">Sur l'autre téléphone : touche le bouton à ondes en haut à droite, puis « Rejoindre un salon » avec ce code ou ce QR code.</p>
      <div className="code">{code}</div>
      {qr && <img className="qr" src={qr} alt={`QR code du salon ${code}`} width={200} height={200} />}
      {canShare && <button className="btn full invite-share" onClick={share}><ShareIcon /> Partager l'invitation</button>}
      <button className="btn outline full" onClick={copy}>{copied ? "Lien copié ✓" : "Copier le lien"}</button>
    </div>
  );
}

/**
 * Menu « Play Party », le même partout :
 * - pas de salon : « Créer un salon » ou « Rejoindre un salon » ;
 * - hôte : code, QR code, lien à copier, personnes connectées, « Fermer le salon » ;
 * - invité : personnes connectées, « Quitter le salon ».
 */
export function OnlineMenu({ salon, pseudo, onPseudo, onCreate, onJoin, onLeave, onRetry, onClose }: {
  salon: SalonView;
  pseudo: string;
  onPseudo(v: string): void;
  onCreate(name: string): void;
  onJoin(): void;
  onLeave(): void;
  onRetry(): void;
  onClose(): void;
}) {
  const [problem, setProblem] = useState<string | null>(null);

  if (!sharingConfigured)
    return (
      <Dialog title="Play Party" onClose={onClose}>
        <p className="error">La connexion entre appareils n'est pas encore activée sur ce site.</p>
        <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
      </Dialog>
    );

  if (salon.kind === "pending")
    return (
      <Dialog title="Salon" onClose={onClose}>
        <p className="hint center">Connexion…</p>
        <div className="buttons">
          <button className="btn outline" onClick={onClose}>Fermer</button>
          <button className="btn danger" onClick={onLeave}>Annuler</button>
        </div>
      </Dialog>
    );

  if (salon.kind === "failed")
    return (
      <Dialog title="Salon" onClose={onClose}>
        <p className="error">{FAIL_TEXT[salon.reason]}</p>
        <div className="buttons">
          <button className="btn outline" onClick={onLeave}>Fermer</button>
          {salon.role === "host" && <button className="btn" onClick={onRetry}>Réessayer</button>}
        </div>
      </Dialog>
    );

  if (salon.kind === "in")
    return (
      <Dialog title={salon.role === "host" ? "Ton salon" : "Salon"} onClose={onClose}>
        {salon.closed && <p className="note-lost">L'hôte a fermé le salon.</p>}
        {!salon.closed && !salon.connected && <p className="note-lost">Connexion perdue : reconnexion automatique dès que la connexion revient.</p>}
        {salon.role === "host" && <Invite code={salon.code} />}
        <h3 className="members-title">Connectés · {salon.members.length}</h3>
        <MemberList members={salon.members} />
        <p className="hint">{salon.role === "host" ? "Ferme ce menu, puis choisis un jeu sur l'accueil : il se lance avec tout le monde." : "L'hôte choisit le jeu : la partie s'ouvrira toute seule sur ton téléphone."}</p>
        <div className="buttons">
          <button className="btn outline" onClick={onClose}>Fermer</button>
          <button className="btn danger" onClick={onLeave}>{salon.role === "host" ? "Fermer le salon" : "Quitter le salon"}</button>
        </div>
      </Dialog>
    );

  const create = () => {
    const name = cleanPseudo(pseudo);
    if (!name) return setProblem(`Tape d'abord ton pseudo (${MAX_PSEUDO} caractères au plus).`);
    setProblem(null);
    onCreate(name);
  };
  return (
    <Dialog title="Play Party" onClose={onClose}>
      <p className="hint">Joue sur plusieurs téléphones : une personne crée un salon, les autres le rejoignent avec un code ou un QR code. Ensuite l'hôte lance un jeu : chacun suit la partie en direct et peut saisir son score depuis son téléphone.</p>
      <label className="pseudo-field">
        <span className="hint">Ton pseudo</span>
        <input
          className="field wide" autoComplete="off" maxLength={MAX_PSEUDO} placeholder="Léa" aria-label="Ton pseudo"
          value={pseudo} onChange={(e) => { onPseudo(e.target.value); setProblem(null); }}
        />
      </label>
      {problem && <p className="error">{problem}</p>}
      <div className="online-choices">
        <button className="card choice online-choice" onClick={create}>
          <strong>Créer un salon</strong>
          <span className="hint">Les autres te rejoignent avec un code ou un QR code, puis tu lances un jeu avec eux.</span>
        </button>
        <button className="card choice online-choice" onClick={onJoin}>
          <strong>Rejoindre un salon</strong>
          <span className="hint">Scanner le QR code ou taper le code de l'hôte.</span>
        </button>
      </div>
      <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
    </Dialog>
  );
}
