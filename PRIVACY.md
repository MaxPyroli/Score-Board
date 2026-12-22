# Politique de confidentialité

Dernière mise à jour : 28 octobre 2026

Score Board compte les points de jeux de société. Il existe en application Android et en site (version web installable). Éditeur : **Paname Dev**. **Sans pub, sans pistage**, sans compte.

Ce document décrit d'abord l'application Android, puis le site.

## Application Android

### Ce qui est enregistré, et où

- Les parties (noms de joueurs que tu saisis, scores, réglages) sont enregistrées **uniquement sur ton téléphone**.
- Aucun compte n'est demandé. Aucune donnée n'est envoyée à un serveur, ni au développeur, ni à un tiers.
- L'application ne contient ni publicité, ni outil de mesure d'audience, ni traceur.
- Désinstaller l'application supprime toutes les données.

### Partage d'une partie entre téléphones

Si tu choisis de partager une partie, elle est envoyée directement aux téléphones proches qui rejoignent avec le code, par Bluetooth et Wi-Fi, sans passer par internet. Seuls les téléphones qui connaissent le code peuvent la suivre. Tu peux arrêter le partage à tout moment.

### Autorisations demandées

- **Appareils à proximité (Bluetooth, Wi-Fi)** : uniquement pour partager et rejoindre une partie.
- **Localisation (Android 12 et versions antérieures)** : Android l'exige pour rechercher des appareils Bluetooth proches. L'application n'utilise ni ne conserve ta position.
- Le scan d'un QR code passe par le module de lecture de codes de Google Play Services ; l'application n'accède pas directement à l'appareil photo.

## Site (version web)

La version web enregistre tes parties, tes derniers noms et tes préférences **uniquement dans ton navigateur**. Aucun compte obligatoire (le compte facultatif est décrit plus bas), aucune publicité, aucun outil de mesure d’audience, aucun traceur. Les polices et les scripts sont hébergés avec le site : aucune requête vers un tiers pour l'afficher.

### Signalements : Tool Proj (outil de Paname Dev)

Seulement si tu ouvres « Signaler un problème » ou « Proposer un jeu » dans le site web, il charge le formulaire de **Tool Proj** (toolproj.panamedev.fr, base de données Supabase). Ce que tu écris (titre, texte), ton e-mail et ta capture d'écran si tu les ajoutes (facultatifs) sont enregistrés pour traiter ta demande ; l'adresse IP de l'appareil est reçue comme pour tout service en ligne (limite de 5 envois par heure). Rien n'est chargé avant.

### Salon en ligne : service tiers Firebase

Seulement si tu crées un salon ou si tu en rejoins un, le site contacte **Firebase** (Google), base de données hébergée en Europe (Belgique) :

- le salon et la partie lancée (noms des joueurs, scores, réglages) sont publiés sous un code de 4 caractères, et supprimés quand tu fermes le salon (si tu fermes l'appli sans le fermer, ils peuvent rester un temps sur le serveur) ;
- chaque appareil reçoit un identifiant anonyme (connexion anonyme de Firebase, sans e-mail) ; dans un salon, le serveur voit le pseudo de chaque appareil, quel joueur il représente et le score qu'il a saisi en cours de manche ;
- Firebase reçoit l'adresse IP de l'appareil qui se connecte, comme tout service en ligne ;
- seuls ceux qui connaissent le code peuvent suivre la partie.

### Compte « Paname Account » (facultatif)

Seulement si tu te connectes ou tu crées un compte (bouton « Se connecter »), le site contacte le service d'identité de Paname Dev, hébergé chez **Supabase** en Europe (Irlande). Rien n'est envoyé avant :

- il n'y a ni e-mail ni mot de passe : le compte s'ouvre avec une clé d'accès (Face ID, empreinte, code du téléphone). Seule la partie publique de la clé est enregistrée ; la partie secrète ne quitte jamais ton appareil ;
- sont enregistrés : le pseudo choisi, un identifiant, la date de création, la partie publique de chaque clé d'accès et le nom de l'appareil qui la détient ;
- Supabase reçoit l'adresse IP de l'appareil, comme tout service en ligne ; à la création d'un compte, une empreinte non réversible de l'adresse IP est gardée au plus 2 jours pour limiter les abus ;
- le compte est commun aux applis de Paname Dev ; chaque appli n'accède qu'à ses propres données ;
- pour supprimer ton compte : contact@panamedev.fr.

### Appareil photo

Le bouton « Scanner le QR code » demande l'accès à l'appareil photo, uniquement pour lire le code d'une partie. L'image est analysée sur ton appareil : elle n'est ni enregistrée ni envoyée.

## Contact

Pour toute question : **contact@panamedev.fr**

© 2026 Paname Dev · Codé par Claude, pensé par Paname Dev
