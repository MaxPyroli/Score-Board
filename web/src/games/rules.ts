import { ASSISTANT_FEATURE } from "../assistant";
import { CONTRACTS, POIGNEES, atoutsRequis, seuilRequis } from "./tarot";
import { COUNTER_MODES } from "./counter";
import { GLOBETROTTER_BONUS, LONGEST_BONUS, ROUTE_POINTS, STATION_VALUE } from "./rail";
import { SKYJO_DEFAULT_TARGET } from "./skyjo";
import { DUMPLING_POINTS, FRUIT_POINTS, ONIGIRI_POINTS } from "./sushi";

/** Règles d'un jeu : un résumé, puis des sections dépliables (texte, listes, tableaux). Rédigées pour l'appli. */
export interface RulesSection {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: { head: string[]; rows: string[][] };
}

export interface RulesDoc {
  title: string;
  summary: string;
  sections: RulesSection[];
}

const tarot = (): RulesDoc => ({
  title: "Tarot",
  summary:
    "Jeu de 78 cartes à 3, 4 ou 5 joueurs. Le joueur qui a fait la plus haute enchère (le preneur) joue contre les autres " +
    "et doit atteindre un nombre de points qui dépend des bouts qu'il possède. À 5 joueurs, il s'associe en secret à un « appelé ».",
  sections: [
    {
      id: "bouts",
      title: "Les bouts et les points à faire",
      paragraphs: [
        "Les trois bouts sont le Petit (le 1 d'atout), le 21 d'atout et l'Excuse. Plus le preneur en a dans ses levées, moins il lui faut de points.",
        "Les 78 cartes valent 91 points au total : ce que l'attaque ne fait pas, la défense le marque.",
      ],
      table: {
        head: ["Bouts de l'attaque", "Points à faire"],
        rows: [0, 1, 2, 3].map((b) => [String(b), String(seuilRequis(b))]),
      },
    },
    {
      id: "contrats",
      title: "Les contrats",
      paragraphs: ["Le contrat annoncé multiplie le score de la manche."],
      table: {
        head: ["Contrat", "Coefficient"],
        rows: CONTRACTS.map((c) => [c.label, `× ${c.multiplier}`]),
      },
    },
    {
      id: "calcul",
      title: "Calcul des points",
      paragraphs: [
        "On compare les points faits au seuil : c'est l'écart. Le score de base vaut (25 + écart) × coefficient du contrat, positif si le contrat est réussi, négatif s'il est chuté.",
        "On y ajoute les primes, puis le total X se répartit entre les joueurs :",
      ],
      bullets: [
        "À 3 ou 4 joueurs : le preneur marque X pour chaque adversaire (il gagne ou perd 2X à 3 joueurs, 3X à 4), et chaque défenseur marque −X.",
        "À 5 joueurs avec appelé : le preneur marque 2X, l'appelé X, chacun des trois défenseurs −X.",
        "À 5 joueurs, appelé à soi-même (le preneur avait le roi appelé) : le preneur joue seul, il marque 4X et chacun des quatre autres −X.",
        "La somme des points de la manche est toujours nulle.",
      ],
    },
    {
      id: "primes",
      title: "Les primes",
      paragraphs: ["Elles s'ajoutent au score de base, au profit du camp qui les réalise (attaque ou défense)."],
      bullets: [
        "Petit au bout : le Petit joué à la dernière levée rapporte 10 × le coefficient du contrat au camp qui le gagne.",
        "Poignée : montrer un nombre d'atouts (l'Excuse compte) rapporte un bonus fixe, non multiplié, au camp qui la montre.",
        "Chelem : annoncé et réussi +400, réussi sans l'avoir annoncé +200, annoncé mais raté −200.",
      ],
    },
    {
      id: "poignees",
      title: "Les poignées",
      paragraphs: ["Nombre d'atouts à montrer (l'Excuse comprise) selon le nombre de joueurs à la table."],
      table: {
        head: ["Poignée", "Bonus", "À 3", "À 4", "À 5"],
        rows: POIGNEES.map((p) => [
          p.label[0].toUpperCase() + p.label.slice(1),
          `+${p.bonus}`,
          String(atoutsRequis(p.id, 3)),
          String(atoutsRequis(p.id, 4)),
          String(atoutsRequis(p.id, 5)),
        ]),
      },
    },
    {
      id: "blancs",
      title: "Les blancs (variante de table)",
      paragraphs: [
        "Ce n'est pas dans les règles officielles de la FFT : certaines tables jouent les « blancs » ou « misères ». Dans l'appli, un joueur qui en a un reçoit 10 points de chaque adversaire, quel que soit le résultat du contrat ; ce n'est ni multiplié par le contrat ni réparti par camp.",
      ],
      bullets: [
        "Blanc d'atout : aucun atout dans la main, l'Excuse comprise.",
        "Blanc de tête : aucune figure (roi, dame, cavalier, valet) ; les bouts sont permis.",
        "Un joueur peut avoir les deux, et plusieurs joueurs peuvent avoir le même blanc.",
      ],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "Choisis le preneur (et l'appelé à 5 joueurs), le contrat et le nombre de bouts, puis règle les points faits par l'attaque avec le curseur : les points de la défense s'affichent en miroir.",
        "Ajoute la poignée, le petit au bout, le chelem et les blancs s'il y en a eu : l'aperçu des points se met à jour en direct.",
        "Option « demi-points » à la création de la partie pour les tables qui comptent les 0,5.",
        "Le Tarot se saisit depuis l'appareil de l'hôte.",
      ],
    },
  ],
});

const skyjo = (): RulesDoc => ({
  title: "Skyjo",
  summary:
    "Jeu de cartes à 2 à 8 joueurs : on cherche à avoir le moins de points possible. Chacun a douze cartes face cachée, qu'il révèle peu à peu. " +
    "La partie s'arrête quand un joueur atteint ou dépasse 100 points (réglable) : il a perdu, et le score le plus bas gagne.",
  sections: [
    {
      id: "manche",
      title: "Une manche",
      bullets: [
        "Chaque joueur dispose ses douze cartes en grille, face cachée, et en retourne deux. À son tour, il pioche (ou prend la défausse) et échange ou retourne une carte.",
        "La manche s'arrête dès qu'un joueur a toutes ses cartes visibles : chacun des autres joue encore un dernier tour.",
        "Chacun additionne ensuite ses cartes : c'est son score de la manche.",
      ],
    },
    {
      id: "doublement",
      title: "La règle du doublement",
      paragraphs: [
        "Celui qui a terminé la manche doit avoir le score strictement le plus bas. Sinon, si son score est positif, il est doublé. Un score nul ou négatif n'est jamais doublé.",
      ],
    },
    {
      id: "fin",
      title: "Fin de partie",
      paragraphs: [
        `Quand un joueur atteint ou dépasse ${SKYJO_DEFAULT_TARGET} points (score réglable à la création), la partie s'arrête et le plus petit total l'emporte.`,
      ],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "Pour chaque joueur, tape le total de ses cartes (le bouton « − » sert aux totaux négatifs), puis indique qui a terminé la manche.",
        "L'appli applique le doublement toute seule et affiche le détail dans l'historique.",
        "Chaque invité peut saisir lui-même son score depuis son téléphone ; la manche s'ajoute quand tout le monde a saisi.",
      ],
    },
  ],
});

const flip7 = (): RulesDoc => ({
  title: "Flip 7",
  summary:
    "Jeu de cartes de 3 à 18 joueurs. À son tour, on retourne une carte de plus (ou on s'arrête) pour accumuler des cartes numérotées différentes sans jamais en piocher deux identiques. " +
    "Le premier à atteindre 200 points l'emporte.",
  sections: [
    {
      id: "manche",
      title: "Une manche",
      bullets: [
        "Chacun retourne des cartes l'une après l'autre devant lui, ou s'arrête pour garder ses points.",
        "Piocher deux fois le même numéro fait « sauter » : on marque 0 pour la manche (sauf avec une carte Seconde chance).",
        "Réunir 7 numéros différents : « Flip 7 », la manche s'arrête aussitôt et ce joueur gagne 15 points de bonus.",
        "Cartes spéciales : Gel (arrête un joueur), Pioche trois, Seconde chance ; les cartes bonus ajoutent +2 à +10 ou doublent les cartes numérotées (×2).",
      ],
    },
    {
      id: "fin",
      title: "Fin de partie",
      paragraphs: ["Quand un joueur atteint ou dépasse 200 points à la fin d'une manche, la partie s'arrête : le plus gros total gagne."],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "À chaque manche, tape les points de chaque joueur (un champ vide compte 0, un joueur qui a pioché un doublon est éliminé de la manche et marque 0), ou touche 🃏 pour cocher ses cartes (7 numéros au maximum : au 7ᵉ la manche s'arrête) : l'appli calcule (×2 sur les numéros seulement, +15 pour 7 numéros différents).",
        "Dès qu'un joueur atteint 200 points (réglable à la création), l'appli termine la partie toute seule.",
        "Chaque invité peut saisir lui-même son score depuis son téléphone.",
      ],
    },
  ],
});

const sixQuiPrend = (): RulesDoc => ({
  title: "6 qui prend !",
  summary:
    "Jeu de 104 cartes à 2 à 10 joueurs. On pose ses cartes en ordre croissant dans quatre rangées ; celui qui pose la sixième carte d'une rangée ramasse les cinq autres " +
    "et leurs têtes de bœuf, qui comptent comme points de pénalité. Le moins de points possible : le plus petit total gagne.",
  sections: [
    {
      id: "manche",
      title: "Une manche",
      bullets: [
        "Chacun reçoit dix cartes. Quatre cartes sont posées pour démarrer les rangées.",
        "Tout le monde choisit une carte en secret, puis on les révèle ensemble et on les pose, de la plus petite à la plus grande, dans la rangée dont la dernière carte est la plus proche en dessous.",
        "La sixième carte d'une rangée oblige son poseur à ramasser les cinq premières. Une carte plus petite que toutes les rangées oblige à ramasser une rangée au choix.",
        "À la fin de la manche, on compte les têtes de bœuf ramassées : ce sont les points de la manche.",
      ],
    },
    {
      id: "fin",
      title: "Fin de partie",
      paragraphs: ["On joue des manches jusqu'à ce qu'un joueur atteigne 66 points ; le plus petit total l'emporte."],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "À chaque manche, tape le nombre de têtes de bœuf ramassées par chaque joueur (un champ vide compte 0).",
        "Le premier joueur qui atteint 66 têtes de bœuf a perdu (score réglable à la création) : l'appli termine alors la partie toute seule.",
        "Chaque invité peut saisir lui-même son score depuis son téléphone.",
      ],
    },
  ],
});

const free = (): RulesDoc => ({
  title: "Compteur libre",
  summary:
    "Un compteur pour tous les jeux qui n'ont pas leur propre écran. Tu choisis un mode de comptage à la création de la partie, " +
    "et les réglages proposés dépendent de ce mode.",
  sections: [
    ...COUNTER_MODES.map((m) => ({
      id: `mode-${m.id}`,
      title: m.label,
      paragraphs: [m.description],
      bullets: modeDetails[m.id],
    })),
    {
      id: "fin",
      title: "Terminer la partie",
      paragraphs: [
        "L'appli te propose de terminer la partie quand elle s'y prête : objectif atteint, dernière manche jouée, dernier joueur en vie ou décompte à zéro. L'écran de fin affiche le classement et le résultat de chacun.",
      ],
    },
  ],
});

const modeDetails: Record<string, string[]> = {
  points: [
    "Réglable : le plus petit score gagne ou le plus grand, un objectif de points, un nombre de manches.",
    "À chaque manche, tape les points de chaque joueur (le bouton « − » pour un score négatif).",
  ],
  wins: [
    "À chaque manche, coche le gagnant ; en cas d'égalité, coche plusieurs joueurs.",
    "Réglable : le nombre de manches à gagner pour remporter la partie.",
  ],
  live: [
    "Des boutons −5, −1, +1, +5 sur chaque joueur ; chaque appui est enregistré dans l'historique et peut être annulé.",
    "Réglable : le sens du jeu et un objectif de points.",
  ],
  lives: [
    "Réglable : le nombre de vies de départ (3 par défaut).",
    "Chaque perte ou gain de vie se fait avec les boutons −1 et +1 de chaque joueur.",
  ],
  countdown: [
    "Réglable : le total de départ (301 par défaut). Tape les points marqués à chaque manche : ils sont retirés du total.",
    "Le premier qui arrive à 0 gagne ; le plus petit total restant est en tête.",
  ],
};

const sevenwonders = (): RulesDoc => ({
  title: "7 Wonders",
  summary:
    "Jeu de cartes de 2 à 7 joueurs (jeu de base) : chacun dirige une cité et sa merveille, et construit des bâtiments pendant trois âges. " +
    "À la fin du troisième âge, on additionne les points de sept catégories ; le plus gros total gagne.",
  sections: [
    {
      id: "decompte",
      title: "Le décompte final",
      table: {
        head: ["Catégorie", "Points"],
        rows: [
          ["Conflits militaires", "Jetons de victoire : 1 (âge I), 3 (âge II), 5 (âge III) ; jeton de défaite : −1"],
          ["Pièces", "1 point pour 3 pièces (le reste ne compte pas)"],
          ["Merveille", "Points des étapes construites"],
          ["Bâtiments civils (bleus)", "Points inscrits sur les cartes"],
          ["Bâtiments commerciaux (jaunes)", "Points inscrits sur les cartes (selon les cartes)"],
          ["Guildes (violettes)", "Points selon la carte, d'après tes cartes et celles de tes voisins"],
          ["Sciences (vertes)", "Voir ci-dessous"],
        ],
      },
    },
    {
      id: "sciences",
      title: "Les sciences",
      paragraphs: [
        "Trois symboles : compas, roue dentée et tablette. Pour chaque sorte, les points valent le nombre de symboles au carré (3 compas = 9 points). " +
        "Chaque série de trois symboles différents rapporte 7 points de plus.",
        "Un joker (guilde des scientifiques, certaines merveilles) compte comme le symbole de ton choix : l'appli le place là où il rapporte le plus.",
      ],
    },
    {
      id: "egalite",
      title: "En cas d'égalité",
      paragraphs: ["D'après la règle du jeu de base, celui qui a le plus de pièces l'emporte. L'appli montre simplement l'égalité : départage à la main si besoin (à vérifier dans ton livret)."],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "Un seul décompte, à la fin du troisième âge : une fiche par joueur.",
        "Victoires : additionne la valeur de tes jetons de victoire. Défaites : le nombre de jetons de défaite (chacun retire 1 point).",
        "Pièces : le nombre de pièces restantes ; l'appli en déduit les points. Sciences : le nombre de symboles de chaque sorte, plus les jokers.",
        "Les extensions (Cities, Leaders, Armada…) ne sont pas encore gérées.",
      ],
    },
  ],
});

const rail = (): RulesDoc => ({
  title: "Les Aventuriers du Rail",
  summary:
    "Jeu de 2 à 5 joueurs : on collectionne des cartes wagon pour prendre possession de routes entre des villes, et on réalise des billets destination secrets. " +
    "Les points se gagnent avec les routes, les billets réussis et quelques bonus ; un billet raté fait perdre ses points. Le plus gros total gagne.",
  sections: [
    {
      id: "routes",
      title: "Les routes",
      paragraphs: ["Chaque route prise rapporte des points selon sa longueur en wagons, quelle que soit la carte (la longueur 8 existe sur la carte Europe)."],
      table: {
        head: ["Longueur", "Points"],
        rows: ROUTE_POINTS.map((r) => [`${r.length} wagon${r.length > 1 ? "s" : ""}`, String(r.points)]),
      },
    },
    {
      id: "billets",
      title: "Les billets destination",
      paragraphs: [
        "À la fin de la partie, chaque billet dont les deux villes sont reliées par les routes du joueur lui rapporte la valeur indiquée dessus ; chaque billet non relié lui en fait perdre autant.",
      ],
    },
    {
      id: "bonus",
      title: "Les bonus (selon l'édition)",
      bullets: [
        `Plus long chemin : ${LONGEST_BONUS} points pour celui dont le chemin continu est le plus long. En cas d'égalité, tous les ex æquo reçoivent le bonus.`,
        `Gares non utilisées (édition Europe) : ${STATION_VALUE} points pour chaque gare restée dans la boîte (3 gares par joueur au départ).`,
        `Globe-trotter (selon l'édition ou l'extension) : ${GLOBETROTTER_BONUS} points pour celui qui a réussi le plus de billets destination. Je ne l'ai pas confirmé pour toutes les éditions : coche-le seulement si ton jeu l'utilise.`,
      ],
    },
    {
      id: "egalite",
      title: "En cas d'égalité",
      paragraphs: ["Celui qui a réussi le plus de billets destination l'emporte ; s'il y a encore égalité, celui qui a le plus long chemin continu."],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "Choisis l'édition à la création, puis coche les bonus de ton jeu : ils sont proposés selon l'édition (tu peux les changer).",
        "Une fiche par joueur : points des routes (saisis directement, ou calculés avec « Compter les routes »), billets réussis et ratés, gares non utilisées.",
        "Pour les bonus, indique la longueur du plus long chemin de chacun (et son nombre de billets réussis pour le globe-trotter) : l'appli compare et attribue le bonus toute seule, égalités comprises.",
      ],
    },
  ],
});

const sushi = (): RulesDoc => ({
  title: "Sushi Go Party !",
  summary:
    "Jeu de 2 à 8 joueurs : on choisit une carte dans sa main, on passe le reste à son voisin, et on compose devant soi la meilleure assiette. " +
    "Trois manches comptées une à une, puis les desserts comptés à la fin. Le plus gros total gagne. Règles tirées du règlement officiel (Cocktail Games).",
  sections: [
    {
      id: "menu",
      title: "Le menu",
      paragraphs: ["À chaque partie, on choisit ce qui est au menu : les sushis (toujours), puis :"],
      bullets: [
        "1 sorte de makis (makis saumon, California ou temaki) ;",
        "3 sortes de hors-d'œuvre (tempura, sashimis, gyoza, anguille, tofu, onigiri, edamame, soupe miso) ;",
        "2 sortes de suppléments (baguettes, sauce soja, thé, menu, cuillère, commande spéciale, boîte à emporter, wasabi) ;",
        "1 sorte de dessert (flan, glace matcha, fruits).",
        "Menu et commande spéciale : pas à 7 ou 8 joueurs. Cuillère et edamame : pas à 2 joueurs.",
      ],
    },
    {
      id: "points",
      title: "Les points d'une manche",
      bullets: [
        "Sushis (toujours dans le jeu) : omelette 1, saumon 2, calamar 3. Posé sur un wasabi, un sushi vaut le triple (3, 6, 9).",
        "Tempura : 5 points par paire. Sashimis : 10 points par trio.",
        `Gyoza : ${DUMPLING_POINTS.slice(1, 5).join(", ")} puis ${DUMPLING_POINTS[5]} points pour 1, 2, 3, 4 puis 5 cartes ou plus.`,
        "Anguille : 1 carte −3 points ; 2 cartes ou plus 7 points. Tofu : 1 carte 2 points, 2 cartes 6 points, 3 ou plus 0.",
        `Onigiri : ${ONIGIRI_POINTS.slice(1).join(", ")} points pour 1, 2, 3 ou 4 formes différentes (on peut faire plusieurs séries).`,
        "Soupe miso : 3 points ; si plusieurs sont jouées au même tour, toutes sont défaussées et ne rapportent rien (ne les compte pas).",
        "Boîte à emporter : 2 points par carte retournée. Thé : chaque thé vaut 1 point par carte de la couleur de fond choisie (la plus représentée devant toi).",
        "Wasabi, baguettes, menu, cuillère et commande spéciale ne rapportent rien par eux-mêmes ; la commande spéciale se compte comme la carte copiée.",
      ],
    },
    {
      id: "comparaisons",
      title: "Les points par comparaison",
      paragraphs: ["L'appli compare les joueurs et attribue ces points toute seule. En cas d'égalité, tous les ex æquo reçoivent les points complets."],
      bullets: [
        "Makis saumon : le plus de symboles 6 points, le deuxième (au moins 1) 3 points. À 6 joueurs ou plus : 6, 4 et 2 points pour les trois premiers.",
        "Temaki : le plus +4 points, le moins (ou aucun) −4 points ; pas de malus à 2 joueurs.",
        "California : le premier à atteindre 10 symboles gagne 8 points, le deuxième 6 points (tu indiques qui a pris chaque place) ; en fin de manche, le plus de symboles devant soi gagne 2 points.",
        "Edamame : 1 point par adversaire qui en a aussi, 4 points par carte au maximum ; seul à en avoir : rien.",
        "Sauce soja : chaque sauce vaut 4 points pour celui qui a le plus de couleurs de fond différentes devant lui (tous les joueurs sont comparés, même sans sauce soja).",
      ],
    },
    {
      id: "desserts",
      title: "Les desserts (fin de partie)",
      bullets: [
        "Flan : le plus +6 points, le moins (ou aucun) −6 points ; pas de malus à 2 joueurs.",
        "Glace matcha : 12 points par série de 4.",
        `Fruits : pour chaque sorte (pastèque, orange, ananas), selon le nombre de symboles : ${FRUIT_POINTS.join(", ")} points pour 0, 1, 2, 3, 4 puis 5 ou plus.`,
        "Les desserts pris pendant les manches sont mis de côté et ne comptent qu'à la fin : indique le total de la partie.",
      ],
    },
    {
      id: "egalite",
      title: "En cas d'égalité",
      paragraphs: ["Celui qui a le plus de cartes dessert l'emporte."],
    },
    {
      id: "appli",
      title: "Dans l'appli",
      bullets: [
        "Par défaut, un compteur classique : à chaque manche, tu saisis les points de chaque joueur (tu peux ajouter les desserts à la dernière manche).",
        // Mode assistant : chantier mis de côté (voir assistant.ts).
        ...(ASSISTANT_FEATURE ? [
          "Mode assistant (à activer en bas de l'accueil, jeux avec le tampon « compatible mode assistant ») : l'appli fait le décompte carte par carte, en suivant les règles ci-dessus.",
          "Avec l'assistant, tu choisis le menu à la création : les huit menus du règlement (enfant, classique, découverte, gourmet, à volonté, surprise du chef, de groupe, d'amour) ou un menu à la carte par catégories, avec les limites selon le nombre de joueurs.",
          "Une saisie par manche (3), puis une dernière pour les desserts de toute la partie. Pour chaque joueur, indique le nombre de cartes de chaque sorte : les points s'affichent en direct et les comparaisons se font entre tous les joueurs, pense donc à saisir tout le monde avant de valider.",
          "Menu ou commande spéciale : compte simplement la carte obtenue ou copiée, si sa sorte fait partie de ton menu.",
        ] : []),
      ],
    },
  ],
});

const DOCS: Record<string, () => RulesDoc> = { tarot, skyjo, rail, sevenwonders, sushi, sixquiprend: sixQuiPrend, flip7, free };

/** Règles d'un jeu (par identifiant), ou `undefined` si le jeu n'en a pas. */
export const rulesFor = (gameId: string): RulesDoc | undefined => DOCS[gameId]?.();
