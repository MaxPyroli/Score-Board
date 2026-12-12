// Compte « Paname Account » (en bêta) : un compte unique par clé d'accès (Face ID, empreinte, code du téléphone), sans e-mail
// ni mot de passe. Il repose sur le projet Supabase de Paname Dev (voir docs/paname-account.md). Rien n'est contacté
// tant qu'on n'ouvre pas la fenêtre « Compte » et qu'on n'agit pas ; la bibliothèque est chargée à ce moment-là seulement.
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Adresse et clé publique du projet (publiques par conception : la sécurité vient des règles de la base). */
const ACCOUNT_URL = "https://rsstlrtbyhuixkhpynux.supabase.co";
const ACCOUNT_KEY = "sb_publishable_YSNZGuapz94SaIG5vAkz0Q_bj8NsuBM";

/** Un compte est-il ouvert sur cet appareil ? (lecture locale, sans rien charger ni contacter) */
export const hasAccountSession = (): boolean => {
  try { return localStorage.getItem("paname.account") !== null; } catch { return false; }
};

/** Prévient le reste de l'appli que le pseudo du compte a changé ou vient d'être connu (ex. pseudo de Play Party). */
export const ACCOUNT_PSEUDO_EVENT = "paname:pseudo";
const PSEUDO_CACHE = "paname.accountPseudo";
const announce = (pseudo: string | null) => {
  try { pseudo ? localStorage.setItem(PSEUDO_CACHE, pseudo) : localStorage.removeItem(PSEUDO_CACHE); } catch { /* sans importance */ }
  window.dispatchEvent(new CustomEvent(ACCOUNT_PSEUDO_EVENT, { detail: pseudo }));
};

/** Pseudo du compte connecté (null si personne) ; se met à jour tout seul. Affichage immédiat grâce au dernier pseudo connu. */
export function useAccountPseudo(): string | null {
  const [pseudo, setPseudo] = useState<string | null>(() => {
    if (!hasAccountSession()) return null;
    try { return localStorage.getItem(PSEUDO_CACHE); } catch { return null; }
  });
  useEffect(() => {
    const on = (e: Event) => setPseudo((e as CustomEvent<string | null>).detail);
    window.addEventListener(ACCOUNT_PSEUDO_EVENT, on);
    if (hasAccountSession()) void currentAccount().then((a) => { if (!a) setPseudo(null); }).catch(() => {});
    return () => window.removeEventListener(ACCOUNT_PSEUDO_EVENT, on);
  }, []);
  return pseudo;
}

export const passkeysSupported = (): boolean => typeof window !== "undefined" && "PublicKeyCredential" in window && !!window.isSecureContext;

let client: Promise<SupabaseClient> | null = null;
async function supabase(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(ACCOUNT_URL, ACCOUNT_KEY, {
      auth: { storageKey: "paname.account", detectSessionInUrl: false, experimental: { passkey: true } },
    }));
  return client;
}

export interface AccountInfo {
  id: string;
  pseudo: string;
}

const pseudoOf = (user: { id: string; user_metadata?: Record<string, unknown> }): AccountInfo => ({
  id: user.id,
  pseudo: String(user.user_metadata?.display_name ?? "Joueur"),
});

/** Compte connecté sur cet appareil, s'il y en a un. */
export async function currentAccount(): Promise<AccountInfo | null> {
  const sb = await supabase();
  const { data } = await sb.auth.getSession();
  const acc = data.session ? pseudoOf(data.session.user) : null;
  if (acc) announce(acc.pseudo);
  return acc;
}

/** Nombre de clés d'accès enregistrées pour le compte connecté. */
export async function passkeyCount(): Promise<number> {
  const sb = await supabase();
  const { data, error } = await sb.auth.passkey.list();
  if (error) throw error;
  return data?.length ?? 0;
}

/** Crée le compte (sans e-mail), ouvre sa session, puis enregistre la clé d'accès de cet appareil. */
export async function createAccount(pseudo: string): Promise<AccountInfo> {
  const res = await fetch(`${ACCOUNT_URL}/functions/v1/paname-signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ACCOUNT_KEY },
    body: JSON.stringify({ pseudo }),
  });
  if (res.status === 429) throw new AccountError("trop_de_comptes");
  if (!res.ok) throw new AccountError("creation");
  const { token_hash } = (await res.json()) as { token_hash: string };
  const sb = await supabase();
  const opened = await sb.auth.verifyOtp({ token_hash, type: "magiclink" });
  if (opened.error || !opened.data.user) throw new AccountError("session");
  const account = pseudoOf(opened.data.user);
  announce(account.pseudo);
  await addPasskey(); // si ça échoue, le compte reste ouvert ici : on peut réessayer sans en recréer un
  return account;
}

export async function addPasskey(): Promise<void> {
  const sb = await supabase();
  const { error } = await sb.auth.registerPasskey();
  if (error) throw error;
}

export async function signInWithPasskey(): Promise<AccountInfo> {
  const sb = await supabase();
  const { data, error } = await sb.auth.signInWithPasskey();
  if (error || !data?.user) throw error ?? new AccountError("connexion");
  const acc = pseudoOf(data.user);
  announce(acc.pseudo);
  return acc;
}

/** Change le pseudo du compte (données de l'utilisateur et profil). */
export async function updatePseudo(raw: string): Promise<string> {
  const pseudo = raw.trim().replace(/\s+/g, " ");
  if (pseudo.length < 1 || pseudo.length > 20) throw new AccountError("pseudo");
  const sb = await supabase();
  const { data, error } = await sb.auth.updateUser({ data: { display_name: pseudo } });
  if (error || !data.user) throw error ?? new AccountError("pseudo");
  await sb.from("profiles").update({ display_name: pseudo }).eq("id", data.user.id); // le profil suit ; sans gravité s'il échoue
  announce(pseudo);
  return pseudo;
}

export async function signOut(): Promise<void> {
  const sb = await supabase();
  await sb.auth.signOut();
  announce(null);
}

export class AccountError extends Error {
  constructor(public code: string) { super(code); }
}

/** Message lisible (français simple) pour une erreur du compte. */
export function accountMessage(e: unknown): string {
  const err = e as { name?: string; code?: string; message?: string } | null;
  if (err?.name === "NotAllowedError" || err?.name === "AbortError") return "Annulé : rien n'a été enregistré.";
  const code = err?.code ?? err?.message ?? "";
  if (code === "pseudo") return "Le pseudo doit faire entre 1 et 20 caractères.";
  if (code === "trop_de_comptes") return "Trop de comptes ont été créés depuis ta connexion. Réessaie dans une heure.";
  if (code === "webauthn_credential_not_found") return "Aucune clé d'accès de ce compte n'a été trouvée sur cet appareil.";
  if (code === "webauthn_credential_exists") return "Cette clé d'accès est déjà enregistrée.";
  if (code === "too_many_passkeys") return "Ce compte a déjà le nombre maximum de clés d'accès.";
  if (code === "passkey_disabled") return "Les clés d'accès sont désactivées pour le moment.";
  if (err?.name === "TypeError") return "Impossible de joindre le serveur : vérifie ta connexion.";
  return "Quelque chose s'est mal passé. Réessaie dans un instant.";
}
