import { BackArrow } from "./PlusMinus";
import { useState } from "react";
import { QrScanner } from "./QrScanner";
import { CODE_LENGTH, normalizeCode, type JoinState } from "../session";
import { sharingConfigured } from "../backend";

const FAIL_TEXT = {
  unknown: "Code inconnu : vérifie le code, et que l'hôte garde son salon ouvert.",
  unreachable: "Impossible de joindre le service de connexion. Vérifie ta connexion internet.",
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
        {!sharingConfigured && <p className="error">La connexion entre appareils n'est pas encore activée sur ce site.</p>}
        <button className="btn full" disabled={!code || busy || !sharingConfigured} onClick={() => code && onJoin(code, pseudo)}>
          {busy ? "Connexion…" : "Rejoindre"}
        </button>
      </main>
      {scanning && <QrScanner onClose={() => setScanning(false)} onCode={(c) => { setScanning(false); setText(c); onJoin(c, pseudo); }} />}
    </div>
  );
}
