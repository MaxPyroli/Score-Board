# Compte commun « Paname Account » (en préparation)

Idée du propriétaire : **un seul compte, par clé d'accès, pour toutes les applis Paname Dev**, en s'appuyant sur le projet Supabase de Tool Proj (région Irlande, `eu-west-1`). Mise en place progressive. Score Board est la première appli branchée (ouvert à tout le monde depuis le 12 déc. 2026, v0.022).

## Ce qui existe déjà
- Supabase Auth avec **clés d'accès (WebAuthn)** activées dans le projet Tool Proj.
- Domaine des clés d'accès (« Relying Party ID ») : `panamedev.fr`, donc commun à toutes les applis en `*.panamedev.fr`.
- Origines autorisées (réglage du tableau de bord Supabase, Authentication → Passkeys) : à compléter pour chaque appli, ex. `https://scoreboard.panamedev.fr`, séparées par des virgules. Ne pas retirer `https://toolproj.panamedev.fr`.
- Nom affiché à l'enregistrement d'une clé (« Relying Party Display Name ») : « Tool Proj » aujourd'hui ; à passer en « Paname Account » (sans effet sur les clés existantes).

## Sécurité (fait le 12 déc. 2026)
- Tout compte créé par une autre appli arrive dans la même liste d'utilisateurs que Tool Proj. Les règles de Tool Proj sont limitées aux membres de chaque projet (`is_member`) ou à son propre compte (`auth.uid()`), donc un nouveau compte ne voit **aucune** tâche, note, ticket ni projet.
- La règle `profiles_select` était ouverte à tout compte connecté : elle est maintenant limitée à son propre profil et à ceux des personnes qui partagent un projet (migration `profiles_select_membres_communs`). Vérifié : Maxime et lcharles voient les mêmes données qu'avant ; un compte inconnu voit 0 ligne partout.
- Retour arrière : `drop policy profiles_select on public.profiles; create policy profiles_select on public.profiles for select to authenticated using (true);`
- Le déclencheur `handle_new_user` crée un profil Tool Proj pour chaque nouveau compte (pseudo généré, unique) : sans danger.

## Règle pour chaque appli branchée
- Ses données vivent dans **ses propres tables**, préfixées (ex. `scoreboard_…`), avec des règles `auth.uid()` : chacun ne lit et n'écrit que ses lignes.
- Ne jamais ouvrir une table à « tout compte connecté ».
- La page de confidentialité de l'appli nomme le service (Supabase) et dit ce qui est stocké ; la charte Paname Dev l'exige.

## Suite prévue pour Score Board
1. Connexion / création de compte par clé d'accès (bêta).
2. Synchronisation des parties entre appareils.
3. Profil (pseudo) et statistiques.

## Fait le 12 déc. 2026 : connexion dans Score Board (bêta)
- Fonction serveur `paname-signup` (Supabase, projet Tool Proj) : crée un compte avec une adresse technique inexistante (`<uuid>@paname-account.invalid`, confirmée, sans mot de passe) et renvoie un jeton à usage unique ; le navigateur ouvre la session puis enregistre sa clé d'accès avec la vérification native de Supabase Auth (`registerPasskey`). Garde-fous : origine `https://scoreboard.panamedev.fr` seulement, 5 créations par heure par IP (empreinte), 300 par jour au total, table `public.paname_signup_attempts` (RLS sans règle).
- Pourquoi : Supabase refuse d'enregistrer une clé d'accès pour un compte anonyme ou sans e-mail confirmé ; il n'existe pas d'inscription « clé seule » officielle.
- Client : `web/src/account.ts` et `web/src/ui/AccountSheet.tsx` (bouton « Se connecter » / pseudo sur l'écran d'accueil, icône « Compte » sur la liste des jeux ; ouvert au public). L'API de clés d'accès de supabase-js est expérimentale : à surveiller.
- Testé de bout en bout avec un authentificateur virtuel (création, déconnexion, reconnexion par clé) ; les comptes de test ont été supprimés.
- Pour brancher une autre appli : ajouter son origine dans Authentication → Passkeys, et ajouter son origine dans `ALLOWED_ORIGINS` de `paname-signup`.
