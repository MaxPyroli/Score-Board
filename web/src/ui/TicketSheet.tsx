import { useEffect, useState } from "react";
import { isSentMessage, ticketUrl, type TicketKind } from "../ticket";

/** Formulaire de signalement dans l'appli (fenêtre par-dessus l'écran). Chargé seulement quand on l'ouvre. */
export function TicketSheet({ kind, onClose }: { kind: TicketKind; onClose(): void }) {
  const [sent, setSent] = useState(false);
  const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const title = kind === "bug" ? "Signaler un problème" : "Proposer un jeu ou une idée";

  useEffect(() => {
    const onMessage = (e: MessageEvent) => { if (isSentMessage(e.origin, e.data)) setSent(true); };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className="scrim" onClick={onClose}>
      <div className="dialog ticket-dialog" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {sent ? (
          <>
            <p>Merci, c'est bien envoyé !</p>
            <div className="buttons"><button className="btn" onClick={onClose}>Fermer</button></div>
          </>
        ) : (
          <>
            {!navigator.onLine && <p className="error">Il faut une connexion internet pour envoyer un signalement.</p>}
            <iframe className="ticket-frame" src={ticketUrl(kind, dark)} title={title} />
            <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
          </>
        )}
      </div>
    </div>
  );
}
