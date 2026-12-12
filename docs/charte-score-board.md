# Charte graphique de Score Board

Petite charte **minimaliste**, propre à l'appli (la charte commune de Paname Dev est dans `MaxPyroli/showroom`, voir `CLAUDE.md`).
Elle se complète **au fil de l'eau** : à chaque décision de design prise avec le propriétaire, on ajoute une ligne ici (avec la date).

## Principes

- **Style jeu de société, façon dessin animé** : gros contour d'encre, ombre pleine décalée (sans flou), enfoncement au toucher.
- **Le relief veut dire « touche-moi »** : le style bouton (relief, ombre pleine, contour épais) est réservé à ce qui se touche. Tout ce qui l'a doit être cliquable, et sur toute sa surface (ex. la ligne entière d'un joueur dans Flip 7).
- **Ce qui ne se touche pas est plat ou creusé** : scores, étiquettes, lignes qu'on ne peut pas modifier. Pas de relief.
- **Sobre** : peu d'éléments, une seule couleur d'accent par jeu, pas de décor qui gêne la lecture.

## Éléments

| Élément | Règle |
| --- | --- |
| Boutons | Pilule (coins très arrondis), fond blanc pour les boutons clairs, couleur du jeu pour l'action principale. Enfoncement visible à chaque clic : géré par un seul « moteur de bouton » (`web/src/pressEngine.ts`). |
| Puces à 1–2 chiffres (0, 1, 2, 3…) | Rond parfait (largeur = hauteur). |
| Scores | « Autocollant » cartoon : contour d'encre épais, petit reflet, fond = couleur du joueur (ou papier crème s'il n'en a pas), chiffres blancs cerclés d'encre ; jamais d'ombre portée ni de relief, pas penché. Le meneur : double contour (doré puis encre) et couronne posée sur le coin. La taille des chiffres s'adapte à la largeur de la case. |
| Couleur d'un joueur | Facultative, choisie à la création parmi 8 couleurs de pions (rouge, bleu, vert, jaune, noir, rose, orange, gris). Elle colore le fond de son cadre de score ; chaque couleur n'est prise qu'une fois par partie. |
| Pseudo de l'utilisateur (Play Party) | En gras, **seul** à l'être (les autres noms sont en poids normal), sans autre marque. |
| Noms de joueurs longs | Deux lignes maximum, police qui rétrécit avec la longueur. |
| Beaucoup de joueurs (plus de 12) | Tableau classé par score, réduit aux 8 meilleurs, collé en haut ; bouton « Voir les N joueurs ». |
| Rouge | Réservé aux actions qui détruisent ou aux problèmes. |
| Mode sombre | Même interface ; les éléments posés sur un fond coloré (plaquettes de score) gardent leur contour foncé. |

## Ton des textes

- Français simple, tutoiement, phrases courtes.
- « On attend plus que : Léa. » (et non « On attend : Léa. »)
- Les règles du jeu emploient les mots du jeu (ex. Flip 7 : « Doublon », pas « a sauté »).

## Journal des décisions

- **12 déc. 2026 (nuit, suite)** : bouton Compte : forme étirée (texte à gauche de l'icône : « Se connecter » ou le pseudo) seulement sur l'écran d'accueil (écran-titre) ; simple icône ronde sur la liste des jeux. Sous 360 px, seule l'icône reste.
- **12 déc. 2026 (nuit)** : fenêtres sans bouton « Fermer » en bas : une croix en haut à droite ; « Me déconnecter » en rouge pour créer une alternance de couleurs dans la fenêtre Compte (choix assumé, hors règle « rouge = destruction »).
- **12 déc. 2026 (soir)** : les couleurs de joueur restent cachées derrière le mode bêta pour la version du soir (pas finies) ; à reprendre plus tard.
- **12 déc. 2026** : les scores des lignes (Flip 7, saisie en salon, classement de fin) reprennent le cadre « autocollant » du tableau du haut, aux couleurs du joueur. À décider plus tard (maquettes dans Tool Proj) : titres des règles et liens en relief ou lien assumé, autocollants plats pour NOUVEAU / ×2 / notifications, champs de saisie creusés.
- **9 déc. 2026** : couleurs de joueur (fond du cadre de score, choix à la création) ; scores en « autocollant » cartoon (fini les fenêtres creusées « panneau de bus ») ; pseudo en gras seulement pour soi ; pas de cadre penché.
- **8 déc. 2026** : règle « le style bouton = cliquable » ; scores en fenêtre creusée avec flou ; boutons blancs partout ; puces courtes rondes ; moteur de bouton commun ; formule « On attend plus que : … » ; Flip 7 : « Doublon » ; Play Party : même écran pour tous, chacun ne touche que sa ligne.
