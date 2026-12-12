import { useEffect, useState } from "react";
import { Dialog } from "./components";
import { accountMessage, addPasskey, createAccount, currentAccount, passkeyCount, passkeysSupported, signInWithPasskey, signOut, type AccountInfo } from "../account";

/** Fenêtre « Compte » (bêta) : créer un compte, se connecter, ajouter une clé d'accès, se déconnecter. Tout passe par la clé d'accès. */
export function AccountSheet({ onClose }: { onClose(): void }) {
  const [account, setAccount] = useState<AccountInfo | null | undefined>(undefined); // undefined : on regarde
  const [keys, setKeys] = useState<number | null>(null);
  const [pseudo, setPseudo] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = async (acc: AccountInfo | null) => {
    setAccount(acc);
    setKeys(null);
    if (acc) { try { setKeys(await passkeyCount()); } catch { /* le nombre de clés n'est qu'une indication */ } }
  };
  useEffect(() => { void currentAccount().then(refresh).catch(() => setAccount(null)); }, []);

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setMessage(null);
    try { await job(); } catch (e) { setMessage(accountMessage(e)); } finally { setBusy(false); }
  };

  if (!passkeysSupported()) {
    return (
      <Dialog title="Compte" onClose={onClose}>
        <p className="hint">Ce navigateur ne gère pas les clés d'accès (ou la page n'est pas sécurisée). Essaie avec un navigateur récent sur ton téléphone.</p>
        <div className="buttons"><button className="btn" onClick={onClose}>Fermer</button></div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Compte (bêta)" onClose={onClose}>
      {account === undefined && <p className="hint">Un instant…</p>}
      {account === null && (
        <>
          <p className="hint">Pas d'e-mail, pas de mot de passe : ta clé d'accès (Face ID, empreinte ou code du téléphone) suffit. Si ta clé n'est pas synchronisée entre tes appareils (iCloud, Google), ajoute-en une sur chacun pour ne pas perdre ton compte.</p>
          <input
            className="field wide" placeholder="Choisis ton pseudo" aria-label="Pseudo du compte" maxLength={20} value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
          />
          <div className="buttons">
            <button className="btn" disabled={busy || pseudo.trim() === ""} onClick={() => run(async () => { await refresh(await createAccount(pseudo.trim())); })}>Créer mon compte</button>
          </div>
          <div className="buttons">
            <button className="btn outline" disabled={busy} onClick={() => run(async () => { await refresh(await signInWithPasskey()); })}>J'ai déjà un compte : me connecter</button>
          </div>
        </>
      )}
      {account && (
        <>
          <p><strong>{account.pseudo}</strong>, tu es connecté.</p>
          {keys === 0 && <p className="error">Ton compte n'a pas encore de clé d'accès : sans elle, tu ne pourras pas te reconnecter. Enregistre-la maintenant.</p>}
          {keys !== null && keys > 0 && <p className="hint">{keys} clé{keys > 1 ? "s" : ""} d'accès enregistrée{keys > 1 ? "s" : ""}.</p>}
          <div className="buttons">
            <button className={`btn ${keys === 0 ? "" : "outline"}`} disabled={busy} onClick={() => run(async () => { await addPasskey(); await refresh(account); })}>
              {keys === 0 ? "Enregistrer ma clé d'accès" : "Ajouter une clé d'accès sur cet appareil"}
            </button>
          </div>
          <div className="buttons">
            <button className="btn outline" disabled={busy} onClick={() => run(async () => { await signOut(); await refresh(null); })}>Me déconnecter</button>
          </div>
        </>
      )}
      {message && <p className="error" role="alert">{message}</p>}
      <div className="buttons"><button className="btn outline" onClick={onClose}>Fermer</button></div>
    </Dialog>
  );
}
