import { BackArrow } from "./PlusMinus";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Dialog } from "./components";
import { QrScanner } from "./QrScanner";
import { CODE_LENGTH, joinUrl, normalizeCode, type HostStatus, type JoinState } from "../session";
import { sharingConfigured } from "../backend";

/** Code, QR code et nombre d'appareils connectés : ce que l'hôte montre aux autres joueurs. */
export function SharePanel({ host, compact }: { host: { status: HostStatus; code: string; viewers: number }; compact?: boolean }) {
  const [qr, setQr] = useState<string | null>(null);
  const code = host.code;
  useEffect(() => {
    QRCode.toDataURL(joinUrl(code), { margin: 1, width: 220 }).then(setQr, () => setQr(null));
  }, [code]);
  const count = host.status === "starting" ? "Connexion…" : `${host.viewers} appareil${host.viewers > 1 ? "s" : ""} connecté${host.viewers > 1 ? "s" : ""}`;
  if (compact)
    return (
      <div className="share-compact">
        {qr && <img className="qr" src={qr} alt={`QR code de la partie ${host.code}`} width={150} height={150} />}
        <div>
          <p className="hint">Sur l'autre téléphone : « Rejoindre », puis ce code ou le QR code.</p>
          <div className="code">{host.code}</div>
          <p className="hint">{count}</p>
        </div>
      </div>
    );
  return (
    <>
      <p className="hint">Sur l'autre téléphone : « Rejoindre » puis ce code, ou scanner le QR code avec l'appareil photo.</p>
      <div className="code">{host.code}</div>
      {qr && <img className="qr" src={qr} alt={`QR code de la partie ${host.code}`} width={220} height={220} />}
      <p className="hint center">{count}</p>
    </>
  );
}

export function ShareDialog({ host, onStart, onStop, onClose }: {
  host: { status: HostStatus; code: string; viewers: number } | null;
  onStart(): void;
  onStop(): void;
  onClose(): void;
}) {
  return (
    <Dialog title="Partager la partie" onClose={onClose}>
      {!sharingConfigured ? (
        <>
          <p className="error">Le partage en direct n'est pas encore activé sur ce site.</p>
          <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
        </>
      ) : !host ? (
        <>
          <p>Les autres joueurs suivront les scores en direct sur leur téléphone, en lecture seule. Il faut une connexion internet pour se rejoindre.</p>
          <div className="buttons">
            <button className="btn outline" onClick={onClose}>Fermer</button>
            <button className="btn" onClick={onStart}>Partager</button>
          </div>
        </>
      ) : host.status === "error" ? (
        <>
          <p className="error">Impossible de joindre le service de partage. Vérifie ta connexion internet.</p>
          <div className="buttons">
            <button className="btn outline" onClick={onClose}>Fermer</button>
            <button className="btn" onClick={onStart}>Réessayer</button>
          </div>
        </>
      ) : (
        <>
          <SharePanel host={host} />
          <div className="buttons">
            <button className="btn outline" onClick={onClose}>Fermer</button>
            <button className="btn danger" onClick={onStop}>Arrêter le partage</button>
          </div>
        </>
      )}
    </Dialog>
  );
}

const FAIL_TEXT = {
  unknown: "Code inconnu : vérifie le code, et que l'hôte garde son partage actif.",
  unreachable: "Impossible de joindre le service de partage. Vérifie ta connexion internet.",
  invalid: "Les données reçues sont illisibles (versions de l'appli différentes ?). Recharge la page.",
} as const;

export function JoinScreen({ state, onJoin, onBack, initialCode, initialPseudo, note }: {
  state: JoinState;
  onJoin(code: string, pseudo: string): void;
  onBack(): void;
  initialCode?: string;
  initialPseudo?: string;
  /** Message à afficher (ex. pseudo manquant). */
  note?: string | null;
}) {
  const [text, setText] = useState(initialCode ?? "");
  const [pseudo, setPseudo] = useState(initialPseudo ?? "");
  const [scanning, setScanning] = useState(false);
  const code = normalizeCode(text);
  const busy = state.kind === "connecting";
  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon round back" aria-label="Retour" onClick={onBack}><BackArrow /></button>
        <h1>Rejoindre un salon</h1>
      </header>
      <main className="content">
        <p className="hint">Scanne le QR code de l'hôte, ou saisis le code à {CODE_LENGTH} caractères affiché sur son téléphone.</p>
        <input
          className="field wide" autoComplete="off" maxLength={20} placeholder="Ton pseudo" aria-label="Ton pseudo"
          value={pseudo} onChange={(e) => setPseudo(e.target.value)}
        />
        <button className="btn outline full" disabled={!sharingConfigured || busy} onClick={() => setScanning(true)}>
          <span aria-hidden="true">📷</span> Scanner le QR code
        </button>
        <p className="hint center">ou saisis le code à la main :</p>
        <input
          className="field wide code-input" autoCapitalize="characters" autoComplete="off" spellCheck={false}
          maxLength={CODE_LENGTH + 1} placeholder="K7F2" aria-label="Code de la partie"
          value={text} onChange={(e) => setText(e.target.value.toUpperCase())}
        />
        {state.kind === "failed" && <p className="error">{FAIL_TEXT[state.reason]}</p>}
        {note && <p className="error">{note}</p>}
        {!sharingConfigured && <p className="error">Le partage en direct n'est pas encore activé sur ce site.</p>}
        <button className="btn full" disabled={!code || busy || !sharingConfigured} onClick={() => code && onJoin(code, pseudo)}>
          {busy ? "Connexion…" : "Rejoindre"}
        </button>
      </main>
      {scanning && <QrScanner onClose={() => setScanning(false)} onCode={(c) => { setScanning(false); setText(c); onJoin(c, pseudo); }} />}
    </div>
  );
}
