'use strict';
// ============================================================
//  TEXTES DE L'HISTOIRE (Eternal Story)
//  Tout ce que disent les personnages est ici. Les identifiants, les vagues d'ennemis, les lieux
//  et les récompenses restent dans storycity.js : ce fichier ne contient que des mots.
//  Réplique : [qui, texte] ou [qui, texte, caméra]. « hero » = toi, « narr » = récit,
//  « vargas » = Kurogane. Un autre nom (« Raiden », « Voix mystérieuse »...) s'affiche tel quel.
//  L'histoire complète, les secrets et les révélations futures sont décrits dans HISTOIRE.md.
// ============================================================

const VOICE = 'Voix mystérieuse';
const RAIDEN = 'Raiden';

// Cinématique d'ouverture (après le choix de la classe, première partie seulement)
const OPENING = [
  ['narr', "Yoruzato, le village des lanternes. Il y a trois nuits, la Porte de l'Ombre s'est ouverte au nord, sans un bruit, comme une paupière.", [0, 500, 24, 0, -2350, 10]],
  ['narr', "Depuis, des Soldats de l'Ombre descendent dans les rues. Seuls les Éveillés peuvent les blesser, et le sanctuaire en compte de moins en moins.", [0, -1200, 7, 0, -2350, 9]],
  ['narr', "Toi, tu t'es réveillé cette nuit dans une ruelle, une arme inconnue à la main. Ton nom, ta vie d'avant : rien. Seulement le froid, et une femme qui t'attendait.", [330, 1050, 3.2, 120, 780, 1.7]],
  ['narr', "Approche-toi du personnage marqué d'un point d'exclamation et appuie sur X pour lui parler. Clic gauche : attaquer. Clic droit : coup puissant. Espace : esquiver."],
];

// Chapitre 1 — Le Gardien oublié (étape 1). Clés = identifiants des missions.
const CHAPTER1 = {
  m1: {
    title: "Les murmures de l'Ombre",
    intro: [
      ['lina', "Doucement. Tu es resté inconscient presque une heure. Je suis Haruka, gardienne du sanctuaire. Tu te souviens de ton nom ?"],
      ['hero', "Non. Je me souviens d'une lumière violette... et de quelqu'un qui comptait à voix basse."],
      ['lina', "Qui comptait ? ... Peu importe. L'arme dans ta main, ne la lâche pas. Elle a choisi de te suivre : c'est ce qui fait de toi un Éveillé."],
      ['hero', "Les autres Éveillés aussi se réveillent dans une ruelle sans savoir qui ils sont ?"],
      ['lina', "Non. Pas les autres."],
      ['lina', "Le marché aux lanternes, à l'est, est envahi et les marchands y sont coincés. Suis la colonne de lumière violette. Et reste en vie : c'est tout ce que je te demande ce soir."],
    ],
    obj: "Chasser les Soldats de l'Ombre du marché aux lanternes",
    outro: [
      ['narr', "Le dernier soldat ne t'attaque pas. Il recule, baisse la tête devant toi... puis se dissout."],
      [VOICE, "Dors, petite lanterne. L'aube viendra te chercher."],
      ['hero', "Cette phrase... je la connais. Quelqu'un me la chantait."],
      ['lina', "Tu es blessé ? Non ? ... Tu as l'air d'avoir vu un fantôme."],
      ['hero', "J'ai entendu une voix. Elle chantait une berceuse."],
      ['lina', "L'Ombre ramasse des morceaux dans la tête des gens et les répète. N'y prête pas attention."],
      ['hero', "Tu ne m'as même pas demandé laquelle."],
      ['lina', "... Rentre te reposer. Demain, va voir Daigo le Vieux, à l'ouest du carrefour. Il sait lire les marques sur leurs armures."],
    ],
    dlgx: {},
  },
  m2: {
    title: 'Les secrets du sanctuaire',
    intro: [
      ['sam', "Ah, le nouveau qui fait reculer les soldats. Toute la rue en parle. Assieds-toi. Pas sur les pêches, elles sont à vendre."],
      ['sam', "Regarde ce morceau d'armure. Trois flammes dans un cercle : l'ancien emblème du sanctuaire. On l'a changé il y a dix ans, le jour où Kurogane a disparu."],
      ['hero', "Kurogane ?"],
      ['sam', "Le meilleur sabre que Yoruzato ait connu. Officiellement, il a franchi la Porte pour la sceller de l'intérieur. Un héros. Belle histoire."],
      ['sam', "Seulement, cette nuit-là, j'ai vendu des lanternes blanches au sanctuaire. Des lanternes de deuil. Elles avaient été commandées la veille."],
      ['hero', "Ils savaient qu'il ne reviendrait pas."],
      ['sam', "Moi, je ne sais rien, je vends des pêches. Ses anciens soldats rôdent dans les ruelles de la pluie, à l'ouest. Si l'un d'eux parle encore, écoute-le."],
    ],
    obj: 'Abattre les soldats au vieux sceau dans les ruelles de la pluie',
    outro: [
      ['narr', "Avant de s'effacer, une Lame furtive souffle d'une voix humaine : « Le Gardien... t'a attendu... »"],
      ['hero', "Elles parlent. Ces choses parlent."],
      ['narr', "Une lanterne de message s'allume à ta ceinture. La voix de Haruka."],
      ['lina', "Tu es allé voir Daigo. Ne crois pas tout ce que raconte un marchand de pêches."],
      ['hero', "Alors dis-moi ce que je dois croire."],
      ['lina', "... La Porte s'agite. Kaito t'attend dans l'impasse à l'est de l'avenue. Cette fois, je ne peux plus te tenir à l'écart."],
    ],
    dlgx: {},
  },
  m3: {
    title: 'Le Gardien oublié',
    intro: [
      ['kaito', "La légende du marché ! Kaito, éclaireur, roi des toits, et le seul à avoir guetté la Porte toute la nuit."],
      ['kaito', "Elle respire. Je te jure, elle se gonfle et se creuse comme un poumon. Et devant, un homme en armure attend. Il n'a pas bougé depuis des heures."],
      ['kaito', "Ses chevaliers gardent l'esplanade. Lui, quand il frappe en rouge, esquive au tout dernier moment : le temps ralentit et ta riposte fait vraiment mal."],
      ['hero', "Haruka t'a dit qui il était ?"],
      ['kaito', "Haruka m'a dit de te conduire là-bas et de redescendre aussitôt. Venant d'elle, ça veut dire « c'est grave ». Bonne chance. Vraiment."],
    ],
    obj: "Franchir la Porte de l'Ombre et vaincre Kurogane",
    bossCine: [
      ['narr', "Les ombres se resserrent autour du torii. L'homme en armure lève enfin la tête.", [0, -1250, 5, 0, -2350, 7]],
      ['vargas', "Dix ans à tenir cette Porte. Dix ans de silence... et ils m'envoient un enfant.", [260, -1750, 2.2, 0, -2350, 3.4]],
      ['vargas', "Attends. Cette énergie... Impossible. Ils avaient juré que tu ne reviendrais jamais."],
      ['hero', "Tu me connais ? Qui est-ce que j'étais ?"],
      ['vargas', "Si je te le dis, tu ne me croiras pas. Si tu me bats, peut-être. Lève ton arme.", [-300, -1850, 2.8, 0, -2350, 3.2]],
    ],
    outro: [
      ['narr', "Kurogane pose un genou à terre. L'ombre quitte son armure comme une eau noire.", [0, -1500, 6, 0, -2350, 8]],
      ['vargas', "Bien... Tu frappes fort, maintenant.", [200, -1950, 2.0, 0, -2350, 2.8]],
      ['vargas', "Écoute. Il y a dix ans, le sanctuaire a ouvert cette Porte. Volontairement. Et c'est toi qu'ils avaient placé au centre du cercle."],
      ['hero', "Moi ? J'étais..."],
      ['vargas', "Un enfant. Je t'ai emporté de l'autre côté avant la fin du rite, et je t'y ai gardé aussi longtemps que j'ai pu. Demande à Haruka ce qu'elle a vu cette nuit-là."],
      ['narr', "Son armure se fend. Il n'en reste qu'une poussière tiède, et la Porte se referme dans un grondement.", [0, -1500, 6, 0, -2350, 8]],
      [VOICE, "Premier sceau brisé."],
      [VOICE, "Bienvenue à nouveau, héritier de l'Éternité."],
      ['lina', "Tu es vivant. Tu es... vivant."],
      ['hero', "Tu étais là, il y a dix ans."],
      ['lina', "Oui. Un jour je te dirai tout, je te le promets. Pas ce soir. Ce soir, laisse-moi juste te ramener."],
    ],
    dlgx: { cine: 1 },
  },
};

// Chapitre 2 — Le Seigneur des Lames (étape 2) : mêmes lieux et mêmes vagues, nouvelle histoire.
const CHAPTER2 = {
  m1: {
    title: 'Le cercle des lames', giver: 'lina',
    intro: [
      ['lina', "Tu veux des réponses. Je le vois à ta façon de te tenir, tu faisais déjà ça quand..."],
      ['lina', "Pardon. Le marché, d'abord."],
      ['hero', "Quand quoi, Haruka ? Tu me connaissais."],
      ['lina', "Je t'ai connu. Ce n'est pas pareil. Je t'en dirai plus quand je serai sûre que ça ne te mettra pas en danger."],
      ['lina', "Des soldats portant un cercle de lames ont pris le marché aux lanternes. Ils ne pillent rien. Ils attendent. Ils t'attendent, je crois."],
    ],
    obj: 'Repousser les soldats au cercle de lames du marché aux lanternes',
    outro: [
      ['narr', "Le dernier soldat plante son arme dans le sol et met un genou à terre devant toi."],
      ['Soldat au cercle de lames', "Le Seigneur Raiden vous salue, héritier. Il vous attend à la Porte... quand vous saurez tenir debout."],
      ['hero', "Héritier de quoi ? ... Il a disparu."],
      ['narr', "Une lanterne de message s'allume à ta ceinture."],
      ['lina', "Raiden... L'Ordre des Lames Éternelles. Ce nom dort dans les archives interdites du sanctuaire. L'Ordre a disparu il y a trois siècles."],
      ['lina', "Ren a fouillé ces archives, autrefois. Va le trouver, à l'est. Et ne parle de ce soldat à personne."],
    ],
    dlgx: {},
  },
  m2: {
    title: 'Ce que la pluie efface', giver: 'ren',
    intro: [
      ['ren', "Haruka t'envoie ? Alors elle a peur. Elle n'envoie quelqu'un chez moi que quand elle a peur."],
      ['ren', "Raiden. Kurogane et moi, on a trouvé son nom gravé dans un sanctuaire en ruine, une semaine avant la nuit du rite. Dessous : « Nous gardons les sceaux. Malheur à qui les ouvre. »"],
      ['hero', "Les sceaux. Quand Kurogane est tombé, une voix a parlé d'un premier sceau brisé."],
      ['ren', "... Tu es sûr de vouloir la suite ? Moi, je ne le suis plus. Ses lieutenants tiennent les ruelles de la pluie. Fais-les tomber, et Raiden viendra de lui-même."],
    ],
    obj: 'Faire tomber les lieutenants de Raiden dans les ruelles de la pluie',
    outro: [
      ['narr', "Sur un mur trempé, une phrase vient d'être tranchée dans la pierre. Elle fume encore."],
      ['narr', "« Héritier. À la Porte, à la nouvelle lune. Viens seul, ou ne viens pas. »"],
      ['narr', "Une lanterne de message s'allume à ta ceinture."],
      ['lina', "Tu n'iras pas. Il a tenu trois siècles. Il a vaincu des Éveillés bien plus forts que..."],
      ['lina', "...que n'importe qui."],
      ['hero', "Il m'appelle héritier. Toi, tu m'appelles chasseur. Lequel de vous deux me ment ?"],
      ['lina', "... Kaito surveille la Porte. Si tu y vas, passe par lui. Je ne peux pas t'en empêcher. Je n'ai jamais pu."],
    ],
    dlgx: {},
  },
  m3: {
    title: 'Le Seigneur des Lames', giver: 'kaito',
    intro: [
      ['kaito', "Nouvelle lune, Porte fermée, et pourtant quelqu'un est assis sur les marches. Il aiguise un sabre depuis deux heures. Le même sabre. Deux heures."],
      ['kaito', "Haruka m'a demandé de t'empêcher de passer. Je lui ai dit que j'essaierais. J'ai essayé. Voilà."],
      ['kaito', "Il a une garde de chevaliers et de brutes. Et lui, on dit qu'il esquive avant même qu'on frappe. Frappe quand il finit ses attaques, pas avant."],
      ['hero', "Si je ne reviens pas, dis à Haruka qu'elle me doit des réponses."],
      ['kaito', "Si tu ne reviens pas, c'est moi qui devrai lui annoncer. Alors reviens."],
    ],
    obj: 'Affronter Raiden, Seigneur des Lames, devant la Porte',
    bossCine: [
      ['narr', "Un homme se lève sur les marches du torii. Sa lame ne reflète pas la lune.", [0, -1250, 5, 0, -2350, 7]],
      [RAIDEN, "Trois cents ans que je garde le deuxième sceau. Trois cents ans... et c'est toi qu'on m'envoie pour le briser.", [260, -1750, 2.2, 0, -2350, 3.4]],
      ['hero', "Personne ne m'envoie. Je veux savoir qui je suis."],
      [RAIDEN, "Tu le sauras. C'est bien ce qui me fait peur. En garde, héritier : si tu ne peux pas me vaincre, tu ne survivras pas à ce que tu vas devenir.", [-300, -1850, 2.8, 0, -2350, 3.2]],
    ],
    outro: [
      ['narr', "Raiden plante son sabre dans la pierre. Il ne tombe pas : il s'incline.", [0, -1500, 6, 0, -2350, 8]],
      [RAIDEN, "Le sceau cède. Alors c'est vrai : ta force n'a pas de plafond. Nous l'avions écrit. Personne ne nous a crus.", [200, -1950, 2.0, 0, -2350, 2.8]],
      ['hero', "Qui ça, « nous » ? Qu'est-ce que je suis ?"],
      [RAIDEN, "La dernière clé d'une porte qu'il ne faut jamais ouvrir. L'Ordre a enfermé l'Abîme sous sept sceaux. Chaque sceau qui tombe te rend un peu de toi... et lui rend un peu de lui."],
      [RAIDEN, "Le sanctuaire ne t'a pas trouvé dans cette ruelle, héritier. Il t'a récupéré. Cherche le troisième Gardien au-delà de Shirogane. Avant eux."],
      ['narr', "Raiden se défait en une pluie d'acier. Son sabre, lui, reste planté devant la Porte.", [0, -1500, 6, 0, -2350, 8]],
      [VOICE, "Deuxième sceau brisé."],
      [VOICE, "Encore cinq, et tu te souviendras de tout. Encore cinq, et je serai libre."],
      ['hero', "... Libre ?"],
    ],
    dlgx: { cine: 1 },
  },
};

// Après le chapitre 2 : Portes résiduelles (missions rejouables, pour l'expérience et l'or).
// Elles ne font pas avancer l'histoire et le disent clairement.
const REPLAY = {
  m1: {
    title: 'Porte résiduelle : le marché',
    intro: [['lina', "Une Porte résiduelle s'est ouverte au marché aux lanternes. Des échos de soldats, rien de plus... mais ils frappent fort."]],
    obj: 'Refermer la Porte résiduelle du marché aux lanternes',
    outro: [['lina', "La Porte résiduelle s'est refermée. Les marchands rouvrent déjà. Ils ont commencé à t'appeler « le veilleur »."]],
  },
  m2: {
    title: 'Porte résiduelle : les ruelles',
    intro: [['sam', "Encore des ombres dans les ruelles de la pluie. Si ça continue, je vais vendre des parapluies blindés. Tu me dois une part des bénéfices, d'ailleurs."]],
    obj: 'Refermer la Porte résiduelle des ruelles de la pluie',
    outro: [['lina', "Les ruelles sont calmes. Merci, chasseur. Garde la main : la suite ne tardera plus."]],
  },
  m3: {
    title: "Porte résiduelle : l'écho du duel",
    intro: [['kaito', "La Porte a gardé une empreinte de ton duel avec Raiden. Un écho qui se bat comme lui, mais sans son honneur. Fais-le taire."]],
    obj: "Vaincre l'écho de Raiden devant la Porte",
    bossCine: [['narr', "La Porte rejoue votre duel. L'écho de Raiden lève une lame sans reflet.", [0, -1250, 5, 0, -2350, 7]]],
    outro: [['lina', "L'écho s'est brisé. Encore une Porte refermée. Repose-toi, puis reviens me voir : il y en aura d'autres."]],
  },
};

// Ce que dit Haruka quand on lui parle à la fin d'un chapitre (avant de passer à l'étape suivante).
const NEXT_STAGE = {
  1: [
    ['lina', "Tu as bien dormi ? Moi non plus."],
    ['lina', "Ce matin, on a trouvé des entailles sur tous les murs du marché. Un cercle de lames, gravé d'un seul coup, à hauteur des yeux. Personne n'a rien entendu."],
    ['lina', "Ce symbole n'appartient pas au sanctuaire. Il est plus vieux que lui. Reparle-moi quand tu seras prêt : on commence par le marché."],
  ],
  2: [
    ['lina', "Je sais ce que Raiden t'a dit. Je ne te demande pas de me pardonner. Je te demande d'attendre encore un peu."],
    ['lina', "La route au-delà de Shirogane est fermée par les tempêtes. En attendant, les deux sceaux brisés laissent fuir l'Ombre : des Portes résiduelles s'ouvrent dans le village."],
    ['lina', "Ce ne sont que des échos de ce que tu as déjà vaincu. Ils ne t'apprendront rien sur toi, mais ils te rendront plus fort. Tu vas en avoir besoin."],
  ],
  more: [
    ['lina', "D'autres Portes résiduelles se sont ouvertes, plus fortes que les dernières. La suite de ton histoire attend au-delà de Shirogane. D'ici là, garde la main."],
  ],
};

// Journal de quête quand le chapitre est fini
const CHAPTER_DONE = {
  1: ['Chapitre 1 terminé : Le Gardien oublié', "Parle à Haruka pour la suite de l'histoire"],
  2: ['Chapitre 2 terminé : Le Seigneur des Lames', 'Parle à Haruka : des Portes résiduelles se sont ouvertes'],
  more: ['Portes résiduelles refermées', "Parle à Haruka : d'autres Portes résiduelles"],
};

// Quêtes secondaires (mêmes identifiants, mêmes vagues, mêmes récompenses)
const SIDE = {
  q_mira: {
    title: "Le prix de l'Éveil",
    intro: [
      ['mira', "C'est toi, le chasseur du marché ? Assieds-toi. Non, vraiment, assieds-toi : tu saignes et tu ne t'en rends même pas compte."],
      ['mira', "Chez les autres Éveillés, l'Ombre ronge un peu le corps à chaque combat. On appelle ça la brûlure. Chez toi... rien. Ta lumière revient plus forte, comme si elle se nourrissait."],
      ['hero', "C'est grave, docteur ?"],
      ['mira', "Je ne suis pas docteur, et je ne sais pas. C'est ça qui m'inquiète. Des soldats rôdent autour de mon pavillon, au sud : ils sentent les blessés. Chasse-les, puis laisse-moi t'examiner."],
    ],
    obj: "Protéger le pavillon de soins de Mio des Soldats de l'Ombre",
    outro: [
      ['mira', "Mes patients dorment. Et toi, tu n'as même pas une égratignure de plus."],
      ['mira', "Je vais noter tout ça dans mon carnet. Et je ne le montrerai pas au sanctuaire. Pas encore. Je ne sais pas pourquoi, mais je préfère."],
    ],
  },
  q_kaito: {
    title: 'Les feux de signal éteints',
    intro: [
      ['kaito', "J'ai un petit souci de toit. Ma tour de guet, à l'est, ne répond plus. Sans les feux, le sanctuaire est aveugle, et moi je suis au chômage."],
      ['kaito', "Des archers d'ombre l'ont prise, des assassins couvrent leurs arrières. Ça sent l'embuscade, alors forcément, j'ai pensé à toi."],
      ['hero', "C'est un compliment ?"],
      ['kaito', "Un compliment et une corvée. Le meilleur des deux mondes."],
    ],
    obj: "Reprendre la tour de guet de Kaito aux archers de l'ombre",
    outro: [
      ['kaito', "Les feux brillent ! Dis... je ne l'ai raconté à personne. La nuit où la Porte s'est ouverte, j'ai vu une lumière violette tomber dans ta ruelle."],
      ['kaito', "Haruka y était déjà. Avant la lumière. Comme si elle savait où regarder. ... Oublie ce que je viens de dire, d'accord ?"],
    ],
  },
  q_ren: {
    title: 'Le dernier souvenir',
    intro: [
      ['ren', "Tu as l'éclat de l'Éveil. Moi aussi, autrefois. Je suis Ren. J'étais dans la troupe de Kurogane, la nuit du rite. Je suis resté en arrière."],
      ['ren', "Un chevalier d'ombre rôde dans le quartier ouest. Il a une entaille sur le casque, exactement là où Sôta avait sa cicatrice. Sôta riait tout le temps."],
      ['hero', "Tu crois que les Ombres étaient des hommes ?"],
      ['ren', "Je crois que les Éveillés qui vont trop loin ne meurent pas. Ils deviennent ça. Libère-le. C'est tout ce que je peux encore faire pour lui : t'envoyer, toi."],
    ],
    obj: "Libérer Sôta, l'ancien camarade de Ren devenu chevalier d'ombre",
    outro: [
      ['ren', "Il a dit quelque chose, à la fin ? ... « Kurogane avait raison. » Bien sûr. Il avait toujours raison, ce vieux têtu."],
      ['ren', "Si les Ombres sont des Éveillés perdus, alors le sanctuaire le sait. Il le sait depuis le début."],
    ],
  },
  q_echo: {
    title: 'Ce que la Porte garde',
    intro: [
      ['lina', "Les prêtres sentent une résonance sur l'esplanade. Ce qui restait de l'armée de Kurogane se reforme, sans chef et sans but. Juste de la colère."],
      ['hero', "Avant que j'y aille : tu étais là, la nuit du rite. Qu'est-ce que tu faisais ?"],
      ['lina', "Je tenais une lanterne. J'avais seize ans, et je tenais une lanterne. ... Va, s'il te plaît."],
    ],
    obj: "Dissiper l'écho de l'armée de l'ombre devant la Porte",
    outro: [
      ['lina', "L'écho s'est tu. Merci."],
      ['lina', "Il y avait une chanson, cette nuit-là. Je la chantais pour calmer un enfant qui avait peur. Je ne l'ai plus jamais chantée depuis."],
      ['hero', "« Dors, petite lanterne... »"],
      ['lina', "... Ne me demande pas ça maintenant. S'il te plaît."],
    ],
  },
  q_kitsune: {
    title: 'Le Kitsune aux Neuf Queues',
    intro: [
      ['sam', "Une affaire, chasseur. Dans les collines de l'ouest, un kitsune à neuf queues effraie mes caravanes. Mes pêches arrivent en compote."],
      ['sam', "Les anciens disent que c'est un esprit gardien, plus vieux que le village. Il ne se laisse monter que par une âme qu'il a déjà connue. Personne n'y est arrivé depuis trois cents ans."],
      ['hero', "Et tu m'envoies, moi."],
      ['sam', "Je t'envoie toi, parce que les soldats reculent devant toi. Un marchand reconnaît une bonne affaire."],
    ],
    obj: 'Éprouver le Kitsune aux Neuf Queues pour qu\'il accepte de te porter',
    outro: [
      ['narr', "Le Kitsune cesse de se battre. Il pose son museau contre ton front et ferme les yeux, longtemps."],
      ['sam', "Il... il s'incline. Comme devant un vieil ami. Appuie sur la touche de monture : il viendra quand tu l'appelleras."],
      ['sam', "Trois cents ans, hein. Je crois que je vais arrêter les pêches et écrire des chansons."],
    ],
  },
  q_akira: {
    title: 'Les ombres de Shirogane',
    intro: [
      ['akira', "Un chasseur de Yoruzato sur la place de la Lune ! Akira, marchand de nouvelles. Première info, gratuite : tout le monde ici parle de toi."],
      ['akira', "Deuxième info, payante : depuis la chute de Kurogane, des soldats d'ombre tiennent le grand carrefour. Et le sanctuaire de Yoruzato a payé la guilde pour qu'on n'en parle pas."],
      ['hero', "Pourquoi payer pour cacher ça ?"],
      ['akira', "Excellente question. Je te vends la réponse contre le carrefour. Nettoie-le, et on en reparle."],
    ],
    obj: 'Chasser les ombres du grand carrefour de Shirogane',
    outro: [
      ['akira', "Marché conclu. Le sanctuaire achète notre silence depuis dix ans, chaque fois qu'une Porte s'ouvre."],
      ['akira', "Et une vieille légende traîne à Shirogane : un ordre de sabreurs qui gardaient « les sept serrures du monde ». Si tu entends parler d'eux un jour, reviens me voir. Je paie bien les histoires vraies."],
    ],
  },
  q_hana: {
    title: 'Le marché aux fleurs',
    intro: [
      ['hana', "Chasseur ! Hana, fleuriste. Oui, ce tas de pétales écrasés, c'était ma boutique."],
      ['hana', "Des ombres plus rapides que des chats ont tout piétiné, et des mages dessinent par terre des cercles qui font boum. Mes bégonias n'ont rien demandé à personne !"],
      ['hana', "Éloigne-toi des cercles lumineux avant qu'ils éclatent. Et les ombres fuyantes esquivent : attends qu'elles finissent leur petit pas de danse."],
      ['hero', "Je vais sauver tes bégonias."],
      ['hana', "Tu dis ça pour rire, mais je compte vraiment sur toi !"],
    ],
    obj: 'Nettoyer le marché aux fleurs de Hana : ombres fuyantes et mages',
    outro: [
      ['hana', "Mes fleurs ! Enfin, presque toutes. Celle-ci, garde-la : une fleur de lune. Elle ne s'ouvre que la nuit, et seulement pour ceux qui reviennent de loin."],
      ['hana', "... Elle vient de s'ouvrir. En plein jour. Bizarre. Bon, prends-la quand même !"],
    ],
  },
  q_goro: {
    title: 'Le chaudron disparu',
    intro: [
      ['goro', "CHASSEUR ! Goro, ramen, Shirogane, catastrophe ! Mon chaudron de bouillon a été volé ! Trois jours de cuisson ! TROIS !"],
      ['goro', "Une bande d'ombres l'a emporté à l'est. Des assassins, des archers sur les toits. Qu'est-ce qu'une ombre fait d'un bouillon, hein ? Elle n'a même pas d'estomac !"],
      ['hero', "Peut-être qu'elle a simplement bon goût."],
      ['goro', "... J'aime bien ta réponse. Ramène-le, et tu manges gratuit jusqu'à la fin de tes jours. Ou des miens. Les premiers qui arrivent."],
    ],
    obj: 'Récupérer le chaudron de Goro : assassins, ombres fuyantes et archers',
    outro: [
      ['goro', "Mon bouillon ! Intact ! Il a même meilleur goût ! Qu'est-ce qu'ils lui ont fait ? Non. Ne me le dis pas."],
      ['goro', "Assieds-toi. Premier bol de ta vie gratuite. Et si tu croises un Gardien de Porte, dis-lui que chez Goro, c'est ouvert."],
    ],
  },
  q_setsuna: {
    title: 'Le temple des oubliés',
    intro: [
      ['setsuna', "Tu es celui que la pluie appelle « héritier ». Ne t'étonne pas : les murs du temple entendent tout. Je suis Setsuna."],
      ['setsuna', "Un invocateur s'est installé dans les ruines, au nord-ouest. Il ne pille rien. Il lit. Il lit les inscriptions qu'aucun prêtre n'a le droit de lire."],
      ['setsuna', "Tue-le en premier, sinon ses soldats t'engloutiront. Ensuite, regarde le mur du fond. Je crois que quelqu'un t'y attend depuis longtemps."],
      ['hero', "Quelqu'un ? Sur un mur ?"],
      ['setsuna', "Un nom. Ou ce qu'il en reste."],
    ],
    obj: "Vaincre l'invocateur du vieux temple et ses mages",
    outro: [
      ['setsuna', "Le temple respire de nouveau. Regarde : la liste des Gardiens de l'Ordre. Sept noms. Un huitième a été effacé au burin, très soigneusement."],
      ['setsuna', "Sous les éclats, on devine une seule syllabe : « To ». Des prêtres de Yoruzato sont venus faire ce travail il y a dix ans. Je ne l'avais jamais dit à personne. Jusqu'à toi."],
    ],
  },
};

// Ce que disent les personnages quand ils n'ont pas de mission pour toi.
// wait = pendant le chapitre 1, w2 = à partir du chapitre 2, done = entre deux chapitres.
const CHAT = {
  lina: {
    wait: ["La colonne de lumière violette te guide. Moi, je ne peux que t'attendre ici. Alors reviens.", "Tu manges assez ? Ne fais pas cette tête : il faut bien que quelqu'un te le demande."],
    w2: ["Raiden ne ment pas. Je le sais. C'est bien ce qui me fait peur.", "Si tu me regardes comme ça, je vais finir par tout te dire. Et ce n'est pas encore le moment."],
    done: [["Laisse-moi encore un peu de temps. Quand tu seras prêt pour la suite, dis-le-moi."]],
  },
  sam: {
    wait: ["Une pêche ? Pour toi, prix d'ami. C'est-à-dire le double, mais avec le sourire.", "Les lanternes blanches, on les commande avant un deuil. Pas après. Souviens-t'en."],
    w2: ["Un cercle de lames ? Méfie-toi des gens qui t'attendent poliment.", "J'ai vendu des lanternes au sanctuaire hier. Des blanches. Je préfère te le dire."],
    done: ["Les gens ressortent le soir. Mauvais pour la vente de lanternes, bon pour tout le reste."],
  },
  kaito: {
    wait: ["D'en haut, le village ressemble à une carte. Et toi, tu es le petit point qui court partout.", "Les toits plats sont les meilleurs. Les toits en tuiles, c'est pour ceux qui aiment tomber."],
    w2: ["Raiden aiguise son sabre, et moi je surveille Raiden. Chacun ses petites habitudes.", "Si tu as besoin de quelqu'un pour mentir à Haruka : je suis très mauvais. Mais motivé."],
    done: ["Kurogane à genoux... Je l'ai vu depuis le toit. J'en ai encore la chair de poule."],
  },
  mira: {
    wait: ["Bois. De l'eau, pas du saké. L'Éveil use le corps plus qu'on ne le croit.", "Ton pouls est trop lent pour quelqu'un qui vient de se battre. Ça ne veut sûrement rien dire. Sûrement."],
    w2: ["Après chaque sceau, ta lumière double. Je mesure, je note, et je n'arrive pas à y croire.", "Promets-moi de venir me voir si un jour ta lumière te brûle. Ce jour-là, il faudra faire vite."],
    done: ["Mon carnet sur toi fait déjà vingt pages. Ne t'inquiète pas, il est bien caché."],
  },
  ren: {
    wait: ["Je ne porte plus d'arme. Mes mains tremblent trop. Elles tremblent depuis dix ans.", "Ne fais jamais confiance à une Ombre qui te connaît. Ni à un homme qui prétend le contraire."],
    w2: ["Raiden a laissé partir Kurogane, il y a dix ans. Je me suis toujours demandé pourquoi.", "Si tu brises tous les sceaux, que restera-t-il de toi ? Je pose la question, c'est tout."],
    done: ["Sôta repose. Kurogane aussi. Il ne reste que moi pour me souvenir d'eux. Et toi, maintenant."],
  },
  yuki: { wait: ["Un client mort ne revient jamais acheter. Alors prends une trousse de plus, pour me faire plaisir."] },
  tetsu: { wait: ["Une lame, c'est comme un serment : ça s'entretient, ou ça ne vaut rien.", "Ton arme... je n'ai jamais vu un acier pareil. Je l'améliorerai quand même. Question d'orgueil."] },
  hayato: {
    wait: ["Aucun contrat ouvert pour toi en ce moment. Avance dans ton histoire : de nouvelles demandes arrivent à la guilde après chaque mission.", "La guilde de Shirogane consigne chaque contrat. Même ceux que le sanctuaire nous demande d'oublier."],
    done: ["Aucun contrat ouvert pour toi en ce moment. Reviens après ta prochaine mission."],
  },
  akira: {
    wait: ["Les nouvelles, c'est comme le poisson : ça se vend frais.", "Les petits immeubles ont des toits plats. On y voit toute la ville, et on y entend tout."],
    w2: ["Un Seigneur des Lames à Yoruzato ? Je te l'avais dit : je paie bien les histoires vraies."],
    done: ["Les avenues sont calmes depuis ton passage. Mauvais pour mon commerce, bon pour mon sommeil."],
  },
  hana: {
    wait: ["Les fleurs de Shirogane ne fanent jamais vraiment. Elles attendent que la ville se calme.", "Un cercle lumineux par terre ? Cours. On discutera après."],
    done: ["Ma fleur de lune s'ouvre chaque fois que tu passes. Je commence à être jalouse."],
  },
  goro: {
    wait: ["Un bon bouillon mijote toute la nuit. Un bon chasseur se repose avant de repartir.", "Les ramen de Goro réchauffent même les ombres. Enfin, j'imagine. Je n'ai jamais demandé."],
    done: ["Ton bol est prêt. Il est toujours prêt. C'est ça, la vie gratuite."],
  },
  setsuna: {
    wait: ["Le temple est ancien. Chaque pierre se souvient d'un chasseur.", "Les ombres craignent le chant du temple. Mais l'invocateur l'a fait taire."],
    done: ["Une syllabe sur un mur. C'est peu. Et c'est déjà trop pour ceux qui l'ont effacée."],
  },
};

// Guilde de Shirogane : c'est là qu'on prend les contrats (quêtes secondaires), un seul à la fois.
// {t} = titre du contrat, {g} = personnage qui l'a demandé, {r} = son rôle, {n} = nom du chef de groupe.
const GUILD = {
  hello: "Bienvenue à la guilde de Shirogane. Voici les contrats ouverts. Un seul à la fois : la guilde n'aime pas les chasseurs qui s'éparpillent.",
  board: 'Tableau des contrats : lequel prends-tu ?',
  later: 'Plus tard', laterD: 'Tu reviendras quand tu voudras',
  accepted: "Contrat signé : « {t} ». Va voir {g}, {r}. Reviens me voir quand ce sera fait, ou si tu veux le rendre.",
  busy: "Tu as déjà un contrat : « {t} ». Termine-le avant d'en prendre un autre. Ou rends-le, si tu n'en veux plus.",
  busyQ: 'Ton contrat en cours : « {t} »',
  keep: 'Garder ce contrat', keepD: 'Va voir {g} pour le commencer, ou continue-le',
  drop: 'Rendre ce contrat', dropD: 'Il retourne au tableau : tu pourras le reprendre plus tard',
  dropped: "Contrat rendu. Il retourne au tableau. Ça arrive aux meilleurs.",
  hint: "J'ai déposé une demande à la guilde de Shirogane. Si tu as un moment, va voir Hayato.",
  waiting: "Tu as signé mon contrat à la guilde ? Alors je t'écoute. Ou plutôt : écoute-moi.",
  leaderOnly: 'Seul le chef du groupe ({n}) peut prendre ou rendre les contrats de la guilde.',
  journal: 'À prendre à la guilde de Shirogane (Hayato)',
};

// Accueil des marchands (avant d'ouvrir la boutique ou la forge)
const SHOP_HELLO = {
  yuki: "Bienvenue chez Yuki ! Soins, adrénaline, blindage, et des montures pour les pressés. Tout ce qu'il faut pour revenir en vie !",
  tetsu: "Pose ton arme sur l'établi. Je ne promets qu'une chose : elle tranchera mieux en repartant.",
};

// Murmures près de la Porte de l'Ombre : [étape][mission en cours] (un seul par passage)
const WHISPERS = {
  1: ["Une voix, tout près de ton oreille : « Tu as grandi... »", "La Porte murmure : « Ils t'ont menti sur ton nom. »", "La Porte murmure : « Viens. Il t'attend depuis si longtemps. »", 'La Porte se tait. Pour l\'instant.'],
  2: ["Une voix : « Le premier sceau était le plus facile. »", "Une voix : « L'homme de la pluie a peur de toi. Il a raison. »", "Une voix : « Brise-le. Tu en as tellement envie. »", "Le sabre de Raiden vibre doucement quand tu passes."],
  more: ['La Porte résiduelle bourdonne. Rien qu\'un écho.'],
};

// Répliques des boss quand ils changent de phase (identifiant d'ennemi -> une réplique par phase)
const TAUNTS = {
  s_boss: ["Kurogane : « Ton pas... le même qu'avant. Tu te souviens tout seul. »", "Kurogane : « Encore ! Montre-moi que la Porte ne t'a pas tout pris ! »", "Kurogane : « Ma dernière garde... Si tu passes, la Porte est à toi. »"],
  s_boss2: ["Raiden : « Deux lames. Comme ton... Non. Pas encore. »", "Raiden : « Plus vite ! Le troisième Gardien ne te laissera pas respirer ! »", "Raiden : « Mes lames ne tremblent jamais. Pourquoi tremblent-elles maintenant ? »"],
  s_kitsune: ["Le Kitsune hurle... et dans ce cri, tu crois entendre ton nom.", "Les neuf queues s'embrasent : le Kitsune joue sa dernière flamme !"],
};

module.exports = { OPENING, CHAPTER1, CHAPTER2, REPLAY, NEXT_STAGE, CHAPTER_DONE, SIDE, CHAT, GUILD, SHOP_HELLO, WHISPERS, TAUNTS };
