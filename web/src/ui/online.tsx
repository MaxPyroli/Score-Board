import { useState } from "react";
import { Dialog } from "./components";
import { SharePanel } from "./share";
import { joinUrl, type HostStatus } from "../session";
import { sharingConfigured } from "../backend";

/** Symbole de connexion (ondes) : le même partout pour tout ce qui touche à la partie en ligne. */
export function OnlineIcon() {
  return (
    <svg className="glyph" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
      <circle cx="12" cy="18.5" r="2.3" fill="currentColor" />
      <path d="M7.2 14.2a6.8 6.8 0 0 1 9.6 0M3.6 10.6a11.9 11.9 0 0 1 16.8 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Bouton unique de la partie en ligne (accueil, création, partie) ; pastille verte quand on héberge. */
export function OnlineButton({ active, onClick }: { active?: boolean; onClick(): void }) {
  return (
    <button className="icon round plain online-btn" aria-label={active ? "Partie en ligne (active)" : "Partie en ligne"} onClick={onClick}>
      <OnlineIcon />
      {active && <span className="online-dot" aria-hidden="true" />}
    </button>
  );
}

export interface OnlineHost { status: HostStatus; code: string; viewers: number }

/**
 * Menu unique de la partie en ligne, le même partout :
 * - hors ligne : « Héberger une partie » ou « Rejoindre une partie » ;
 * - en train d'héberger : code, QR code, lien à copier, appareils connectés, « Arrêter ».
 */
export function OnlineMenu({ host, hostLabel, hostDisabled, onHost, onJoin, onStop, onClose }: {
  /** Partage en cours pour la partie affichée, sinon `null`. */
  host: OnlineHost | null;
  /** Texte de l'explication sous « Héberger » (dépend de l'écran). */
  hostLabel: string;
  /** Si présent, « Héberger » est grisé et ce texte en explique la raison (ex. aucun jeu choisi). */
  hostDisabled?: string;
  onHost(): void;
  onJoin(): void;
  onStop(): void;
  onClose(): void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!host) return;
    try { await navigator.clipboard.writeText(joinUrl(host.code)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* sans importance */ }
  };

  if (!sharingConfigured)
    return (
      <Dialog title="Partie en ligne" onClose={onClose}>
        <p className="error">Le partage en direct n'est pas encore activé sur ce site.</p>
        <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
      </Dialog>
    );

  if (host && host.status === "error")
    return (
      <Dialog title="Partie en ligne" onClose={onClose}>
        <p className="error">Impossible de joindre le service de partage. Vérifie ta connexion internet.</p>
        <div className="buttons">
          <button className="btn outline" onClick={onStop}>Arrêter</button>
          <button className="btn" onClick={onHost}>Réessayer</button>
        </div>
      </Dialog>
    );

  if (host)
    return (
      <Dialog title="Partie en ligne" onClose={onClose}>
        <SharePanel host={host} />
        <button className="btn outline full" onClick={copy}>{copied ? "Lien copié ✓" : "Copier le lien"}</button>
        <div className="buttons">
          <button className="btn outline" onClick={onClose}>Fermer</button>
          <button className="btn danger" onClick={onStop}>Arrêter</button>
        </div>
      </Dialog>
    );

  return (
    <Dialog title="Partie en ligne" onClose={onClose}>
      <div className="online-choices">
        <button className="card choice online-choice" disabled={!!hostDisabled} onClick={onHost}>
          <strong>Héberger une partie</strong>
          <span className="hint">{hostDisabled ?? hostLabel}</span>
        </button>
        <button className="card choice online-choice" onClick={onJoin}>
          <strong>Rejoindre une partie</strong>
          <span className="hint">Scanner le QR code ou taper le code de l'hôte.</span>
        </button>
      </div>
      <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
    </Dialog>
  );
}
