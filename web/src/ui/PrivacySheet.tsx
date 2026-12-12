import { useEffect } from "react";
import { CONTACT_EMAIL, COPYRIGHT, CREDIT, PRIVACY_DATE, PUBLISHER } from "../version";

/** Politique de confidentialité en plein écran (même habillage que les règles). */
export function PrivacySheet({ onClose }: { onClose(): void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="final rules" role="dialog" aria-label="Confidentialité">
      <div className="final-inner">
        <header className="rules-head">
          <h2>Confidentialité</h2>
          <button className="icon" aria-label="Fermer la confidentialité" onClick={onClose}>✕</button>
        </header>
        <div className="card privacy-summary">
          <strong>En résumé</strong>
          <p>Sans pub, sans pistage. Aucun compte obligatoire. Tes parties restent sur ton appareil, sauf quand tu choisis de les partager en direct.</p>
        </div>
        <details className="rules-section" open>
          <summary>Éditeur et contact</summary>
          <div className="rules-body">
            <p>Score Board est édité par {PUBLISHER}. Pour toute question : <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
          </div>
        </details>
        <details className="rules-section" open>
          <summary>Ce qui est enregistré, et où</summary>
          <div className="rules-body">
            <ul>
              <li>Tes parties (noms des joueurs, scores, réglages), tes derniers noms et tes préférences sont enregistrés <strong>uniquement dans ton navigateur</strong> (stockage local de l'appareil).</li>
              <li>Aucun compte n'est demandé (le compte facultatif est décrit plus bas). Aucune publicité, aucun outil de mesure d'audience, aucun traceur.</li>
              <li>Le site fonctionne hors connexion une fois chargé. Effacer les données du site dans ton navigateur supprime tout.</li>
              <li>Les polices et les scripts du site sont hébergés avec lui : aucune requête vers un tiers pour l'afficher.</li>
            </ul>
          </div>
        </details>
        <details className="rules-section" open>
          <summary>Salon en ligne (service tiers : Firebase)</summary>
          <div className="rules-body">
            <p>Seulement si tu crées un salon ou si tu en rejoins un, le site contacte <strong>Firebase</strong> (Google), base de données hébergée en Europe (Belgique). Rien n'est envoyé avant.</p>
            <ul>
              <li>Pour héberger : le salon et la partie lancée (noms des joueurs, scores, réglages) sont publiés sous un code de 4 caractères. Ils sont supprimés quand tu fermes le salon ; si tu fermes l'appli sans le fermer, ils peuvent rester un temps sur le serveur.</li>
              <li>Chaque appareil reçoit un identifiant anonyme (connexion anonyme de Firebase, sans e-mail ni compte). Dans un salon, le serveur voit aussi le pseudo de chaque appareil, quel joueur il représente et, en cours de manche, le score qu'il a saisi.</li>
              <li>Comme tout service en ligne, Firebase reçoit l'adresse IP de l'appareil qui se connecte.</li>
              <li>Seuls ceux qui connaissent le code peuvent rejoindre le salon et suivre la partie.</li>
            </ul>
          </div>
        </details>
        <details className="rules-section">
          <summary>Compte « Paname Account » (facultatif, en test)</summary>
          <div className="rules-body">
            <p>Seulement si tu ouvres « Compte » (réservé au mode bêta pour l'instant) et que tu crées un compte, le site contacte le service d'identité de Paname Dev, hébergé chez <strong>Supabase</strong> en Europe (Irlande). Rien n'est envoyé avant.</p>
            <ul>
              <li>Il n'y a ni e-mail ni mot de passe : le compte s'ouvre avec une <strong>clé d'accès</strong> (Face ID, empreinte ou code du téléphone). Seule la partie publique de la clé est enregistrée ; la partie secrète ne quitte jamais ton appareil.</li>
              <li>Sont enregistrés : le pseudo que tu choisis, un identifiant, la date de création, la partie publique de chaque clé d'accès et le nom de l'appareil qui la détient.</li>
              <li>Comme tout service en ligne, Supabase reçoit l'adresse IP de l'appareil ; pour limiter les abus, une empreinte (non réversible) de l'adresse IP est gardée au plus 2 jours lors de la création d'un compte.</li>
              <li>Le compte est commun aux applis de Paname Dev ; chaque appli n'accède qu'à ses propres données.</li>
              <li>Pour supprimer ton compte, écris à {CONTACT_EMAIL}.</li>
            </ul>
          </div>
        </details>
        <details className="rules-section">
          <summary>Signalements (outil de Paname Dev : Tool Proj)</summary>
          <div className="rules-body">
            <p>Seulement si tu ouvres « Signaler un problème » ou « Proposer un jeu », le site charge le formulaire de <strong>Tool Proj</strong>, l'outil de suivi de Paname Dev (toolproj.panamedev.fr, base de données Supabase). Rien n'est chargé avant.</p>
            <ul>
              <li>Ce que tu écris (titre, texte), ton e-mail et ta capture d'écran si tu les ajoutes, sont enregistrés pour traiter ta demande. L'e-mail est facultatif.</li>
              <li>Comme tout service en ligne, il reçoit l'adresse IP de l'appareil (limite de 5 envois par heure).</li>
            </ul>
          </div>
        </details>
        <details className="rules-section">
          <summary>Appareil photo</summary>
          <div className="rules-body">
            <p>Le bouton « Scanner le QR code » demande l'accès à l'appareil photo, uniquement pour lire le code d'une partie. L'image est analysée sur ton appareil : elle n'est ni enregistrée ni envoyée.</p>
          </div>
        </details>
        <p className="hint credits">{COPYRIGHT} · {CREDIT} · Dernière mise à jour : {PRIVACY_DATE}</p>
        <button className="btn" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}
