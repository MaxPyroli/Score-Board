import { useState } from "react";
import { isFinished, type StoredMatch } from "../core";
import { gameById } from "../games/registry";
import { OnlineIcon } from "./online";
import { useOnline } from "./OnlineProvider";
import { Meeple } from "./Meeple";
import { AccountIcon } from "./PlusMinus";
import { AccountSheet } from "./AccountSheet";
import { passkeysSupported, useAccountPseudo } from "../account";
import { useBetaMode } from "../betaMode";

/**
 * Écran-titre à l'ouverture de l'appli : trois gros boutons, avant la liste des jeux.
 * Pas affiché quand on actualise en pleine partie (on y retourne directement).
 */
export function TitleScreen({ matches, onNew, onResume, onList, live }: {
  matches: StoredMatch[];
  /** « Nouvelle partie » : ouvre la liste des jeux. */
  onNew(): void;
  /** Reprend la partie en cours la plus récente. */
  onResume(m: StoredMatch): void;
  /** Plusieurs parties en cours : ouvre la liste. */
  onList(): void;
  /** Invité d'un salon dont l'hôte a lancé une partie : nom du jeu et retour dans la partie. */
  live?: { game: string; onOpen(): void };
}) {
  const online = useOnline();
  // Compte (bêta) : bouton étiré en haut à droite, « Se connecter » ou le pseudo du compte à gauche de l'icône.
  const betaOn = useBetaMode();
  const accountPseudo = useAccountPseudo();
  const [accountOpen, setAccountOpen] = useState(false);
  const ongoing = matches.filter((m) => !isFinished(m));
  const last = ongoing[0];
  const lastGame = last && gameById(last.moduleId);
  return (
    <div className="screen title-screen">
      <div className="title-bg" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      {betaOn && passkeysSupported() && (
        <div className="title-top">
          <button className="btn outline small account-btn" aria-label={accountPseudo ? `Compte : ${accountPseudo}` : "Se connecter"} onClick={() => setAccountOpen(true)}>
            <span className="account-name">{accountPseudo ?? "Se connecter"}</span><AccountIcon />
          </button>
        </div>
      )}
      {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} />}
      <main className="title-main">
        <div className="title-logo">
          <span className="title-meeple"><Meeple /></span>
          <h1>Score Board</h1>
          <p className="title-tag">Le compagnon de tes parties de jeu de société</p>
        </div>
        <div className="title-buttons">
          <button className="btn title-btn primary" onClick={onNew}>
            <strong>Nouvelle partie</strong>
            <span>Choisis un jeu et compte les points</span>
          </button>
          {live && (
            <button className="btn title-btn" onClick={live.onOpen}>
              <strong>Retourner à la partie</strong>
              <span>{live.game} · en ligne dans ton salon</span>
            </button>
          )}
          {!live && last && lastGame && (
            <button className="btn title-btn" onClick={() => (ongoing.length === 1 ? onResume(last) : onList())}>
              <strong>{ongoing.length === 1 ? "Reprendre ma partie" : `Mes parties en cours · ${ongoing.length}`}</strong>
              <span>{ongoing.length === 1 ? `${lastGame.displayName} · ${last.players.map((p) => p.name).join(", ")}` : `La dernière : ${lastGame.displayName}`}</span>
            </button>
          )}
          <button className="btn title-btn" onClick={online.open}>
            <strong><OnlineIcon /> Play Party{online.active && <span className="online-dot inline" aria-label="salon ouvert" />}</strong>
            <span>Jouer à plusieurs, chacun sur son téléphone</span>
          </button>
        </div>
      </main>
    </div>
  );
}
