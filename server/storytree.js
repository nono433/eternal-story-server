'use strict';
// ============================================================
//  MODE HISTOIRE : un arbre de progression par classe (3 branches chacun). 2 points par niveau d'histoire.
//  Chaque nœud : rangs (max), coût par rang, parents (il faut au moins 1 rang dans un parent), effet par rang (fx).
//  x, y : position dessinée par le client (0 à 1, la « main » : trois branches qui partent du bas vers le haut).
// ============================================================
const POINTS_PER_LEVEL = 2;
// Gabarit commun (positions et liens) : 3 branches de 11-12 nœuds qui partent du bas.
// Chaque classe a SON arbre : mêmes emplacements, mais branches, noms et effets propres à la classe.
const SLOTS = [
  ['s1', 0, 0.38, 0.82, [], 5, 1], ['s2', 0, 0.32, 0.70, ['s1'], 5, 1], ['s3', 0, 0.25, 0.60, ['s2'], 5, 1], ['s4', 0, 0.16, 0.54, ['s3'], 5, 1],
  ['s5', 0, 0.09, 0.43, ['s4'], 3, 2], ['s6', 0, 0.22, 0.46, ['s3'], 5, 1], ['s7', 0, 0.17, 0.34, ['s6'], 5, 1], ['s8', 0, 0.22, 0.22, ['s7'], 3, 2],
  ['s9', 0, 0.38, 0.58, ['s2'], 5, 1], ['s10', 0, 0.37, 0.46, ['s9'], 5, 1], ['s11', 0, 0.34, 0.34, ['s10'], 5, 1],
  ['a1', 1, 0.50, 0.80, [], 5, 1], ['a2', 1, 0.50, 0.68, ['a1'], 5, 1], ['a3', 1, 0.50, 0.56, ['a2'], 5, 1], ['a4', 1, 0.44, 0.45, ['a3'], 5, 1],
  ['a5', 1, 0.41, 0.34, ['a4'], 5, 1], ['a6', 1, 0.44, 0.22, ['a5'], 3, 2], ['a7', 1, 0.56, 0.45, ['a3'], 5, 1], ['a8', 1, 0.59, 0.34, ['a7'], 5, 1],
  ['a9', 1, 0.56, 0.22, ['a8'], 5, 1], ['a10', 1, 0.50, 0.42, ['a3'], 5, 1], ['a11', 1, 0.50, 0.30, ['a10'], 3, 2], ['a12', 1, 0.50, 0.15, ['a11'], 3, 2],
  ['r1', 2, 0.62, 0.82, [], 5, 1], ['r2', 2, 0.68, 0.70, ['r1'], 5, 1], ['r3', 2, 0.75, 0.60, ['r2'], 5, 1], ['r4', 2, 0.84, 0.54, ['r3'], 5, 1],
  ['r5', 2, 0.91, 0.43, ['r4'], 3, 2], ['r6', 2, 0.78, 0.46, ['r3'], 5, 1], ['r7', 2, 0.83, 0.34, ['r6'], 5, 1], ['r8', 2, 0.78, 0.22, ['r7'], 3, 2],
  ['r9', 2, 0.62, 0.58, ['r2'], 5, 1], ['r10', 2, 0.63, 0.46, ['r9'], 5, 1], ['r11', 2, 0.66, 0.34, ['r10'], 5, 1], ['r12', 2, 0.66, 0.20, ['r11'], 3, 2],
];
const GREEN = '#38d84a', YELLOW = '#f2c81e', RED = '#ee5a2a';
// Pour chaque classe : [branche gauche, milieu, droite] puis, dans l'ordre des SLOTS, [nom, description par rang, effet par rang, icône].
// Effets propres aux classes : heal (soins donnés), range (portée des attaques), heavy (coup puissant), fin (coup final du combo).
const CLASS_TREES = {
  tank: {
    branches: [['REMPART', GREEN, 'Vie, armure, renvoi des dégâts'], ['INÉBRANLABLE', YELLOW, 'Endurance, recharges, régénération'], ['COLÈRE', RED, 'Coups de hache lourds et dévastateurs']],
    nodes: [
      ['Carrure', '+30 PV par rang', { hp: 30 }, 'heart'], ['Armure de plaques', '+3 défense par rang', { def: 3 }, 'shield'],
      ['Colosse', '+4 % de PV maximum par rang', { hpPct: 0.04 }, 'plate'], ['Garde haute', '-1,5 % de dégâts subis par rang', { dmgRed: 0.015 }, 'vest'],
      ['Forteresse vivante', '-4 % de dégâts subis par rang', { dmgRed: 0.04 }, 'tower'], ['Récupération', 'Régénère 0,3 % de ta vie par seconde, par rang', { regen: 0.003 }, 'cross'],
      ['Souffle du géant', '+40 PV par rang', { hp: 40 }, 'lung'], ['Citadelle', '+6 % de PV maximum par rang', { hpPct: 0.06 }, 'castle'],
      ['Peau de pierre', '+3 défense par rang', { def: 3 }, 'drop'], ['Hérisson', 'Renvoie 5 % des dégâts reçus, par rang', { thorns: 5 }, 'spike'],
      ['Mur vivant', '-2 % de dégâts subis par rang', { dmgRed: 0.02 }, 'wall'],
      ['Pas lourd', '+1 % de vitesse par rang', { spd: 1 }, 'boot'], ['Second vent', "+5 % de recharge d'énergie par rang", { energyRegen: 0.05 }, 'wind'],
      ['Vigilance', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'eye'], ["Endurance de fer", "+6 % de recharge d'énergie par rang", { energyRegen: 0.06 }, 'bolt'],
      ['Charge', '+1,5 % de vitesse par rang', { spd: 1.5 }, 'feather'], ['Vétéran', '-4 % de recharge des pouvoirs par rang', { haste: 4 }, 'hourglass'],
      ['Chef de guerre', "+5 % d'expérience par rang", { xp: 0.05 }, 'star'], ['Œil du bourreau', '+1 % de coup critique par rang', { crit: 1 }, 'target'],
      ['Économie de forces', "-4 % de coût en énergie par rang", { skillCost: 0.04 }, 'coin'], ['Instinct de survie', 'Régénère 0,2 % de ta vie par seconde, par rang', { regen: 0.002 }, 'ear'],
      ['Indomptable', '-3 % de dégâts subis par rang', { dmgRed: 0.03 }, 'ghost'], ['Titan', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'crown'],
      ['Bras puissants', '+4 attaque par rang', { atk: 4 }, 'fist'], ['Coup de massue', '+6 % de dégâts du coup puissant par rang', { heavy: 0.06 }, 'hammer'],
      ['Brutalité', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'axe'], ['Tourbillon', '+6 % de dégâts du coup final du combo par rang', { fin: 0.06 }, 'snow'],
      ['Bourreau', '+6 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 6 }, 'skull'], ['Fendoir', '+3 attaque par rang', { atk: 3 }, 'swords'],
      ['Hache vorace', '+8 % de dégâts du coup puissant par rang', { heavy: 0.08 }, 'blade'], ['Rage du titan', '+6 attaque par rang', { atk: 6 }, 'flame'],
      ['Sang de guerrier', '1 % des dégâts rendus en vie, par rang', { lifesteal: 1 }, 'fang'], ['Festin', '1,5 % des dégâts rendus en vie, par rang', { lifesteal: 1.5 }, 'drop2'],
      ['Écrasement', '+4 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 4 }, 'claw'], ['Avatar de guerre', '+5 attaque et +3 % de dégâts par rang', { atk: 5, dmgPct: 0.03 }, 'demon'],
    ],
  },
  assassin: {
    branches: [['OMBRE', GREEN, 'Esquive, survie, vol de vie'], ['VITESSE', YELLOW, 'Rapidité, énergie, recharges'], ['LAME', RED, 'Coups critiques et exécutions']],
    nodes: [
      ['Silhouette', '+20 PV par rang', { hp: 20 }, 'heart'], ['Cuir souple', '+2 défense par rang', { def: 2 }, 'shield'],
      ['Insaisissable', '-1,5 % de dégâts subis par rang', { dmgRed: 0.015 }, 'ghost'], ['Voile', '+3 % de PV maximum par rang', { hpPct: 0.03 }, 'vest'],
      ['Danse des ombres', '-4 % de dégâts subis par rang', { dmgRed: 0.04 }, 'tower'], ['Sang noir', '1 % des dégâts rendus en vie, par rang', { lifesteal: 1 }, 'fang'],
      ['Sangsue', '1,5 % des dégâts rendus en vie, par rang', { lifesteal: 1.5 }, 'drop2'], ['Immortel', '+6 % de PV maximum par rang', { hpPct: 0.06 }, 'castle'],
      ['Récupération', 'Régénère 0,2 % de ta vie par seconde, par rang', { regen: 0.002 }, 'cross'], ['Lames cachées', 'Renvoie 3 % des dégâts reçus, par rang', { thorns: 3 }, 'spike'],
      ['Seconde peau', '+25 PV par rang', { hp: 25 }, 'lung'],
      ['Pied léger', '+1,5 % de vitesse par rang', { spd: 1.5 }, 'boot'], ['Souffle court', "+5 % de recharge d'énergie par rang", { energyRegen: 0.05 }, 'wind'],
      ['Réflexes', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'eye'], ['Course folle', '+1,5 % de vitesse par rang', { spd: 1.5 }, 'feather'],
      ['Adrénaline', "+6 % de recharge d'énergie par rang", { energyRegen: 0.06 }, 'bolt'], ['Éclair', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'hourglass'],
      ['Chasseur de primes', "+5 % d'expérience par rang", { xp: 0.05 }, 'star'], ['Économe', "-4 % de coût en énergie par rang", { skillCost: 0.04 }, 'coin'],
      ['Frénésie', '+6 % de dégâts du coup final du combo par rang', { fin: 0.06 }, 'snow'], ['Sens aiguisés', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'ear'],
      ['Fantôme', '+2,5 % de vitesse par rang', { spd: 2.5 }, 'ghost'], ['Légende de la nuit', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'crown'],
      ['Tranchant', '+3 attaque par rang', { atk: 3 }, 'blade'], ['Point faible', '+1,5 % de coup critique par rang', { crit: 1.5 }, 'target'],
      ['Saignée', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'claw'], ['Coup mortel', '+6 % de dégâts critiques par rang', { cdmg: 6 }, 'snow'],
      ['Exécution', '+7 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 7 }, 'skull'], ['Double lame', '+3 attaque par rang', { atk: 3 }, 'swords'],
      ['Assassinat', '+8 % de dégâts du coup puissant par rang', { heavy: 0.08 }, 'fang'], ['Lame du néant', '+2 % de coup critique et +8 % de dégâts critiques par rang', { crit: 2, cdmg: 8 }, 'flame'],
      ['Œil de faucon', '+1 % de coup critique par rang', { crit: 1 }, 'eye'], ['Cruauté', '+4 % de dégâts critiques par rang', { cdmg: 4 }, 'drop'],
      ['Prédateur', '+4 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 4 }, 'claw'], ['Maître assassin', '+4 attaque et +3 % de dégâts par rang', { atk: 4, dmgPct: 0.03 }, 'demon'],
    ],
  },
  mage: {
    branches: [['BARRIÈRE', GREEN, 'Boucliers magiques et survie'], ['ARCANES', YELLOW, 'Portée, énergie, recharges'], ['DESTRUCTION', RED, "Puissance des sorts et explosions"]],
    nodes: [
      ['Robe enchantée', '+25 PV par rang', { hp: 25 }, 'heart'], ['Bouclier runique', '+2 défense par rang', { def: 2 }, 'shield'],
      ['Aura protectrice', '+3 % de PV maximum par rang', { hpPct: 0.03 }, 'plate'], ['Champ de force', '-1,5 % de dégâts subis par rang', { dmgRed: 0.015 }, 'vest'],
      ['Sanctuaire', '-4 % de dégâts subis par rang', { dmgRed: 0.04 }, 'tower'], ['Sérénité', 'Régénère 0,25 % de ta vie par seconde, par rang', { regen: 0.0025 }, 'cross'],
      ['Esprit fort', '+30 PV par rang', { hp: 30 }, 'lung'], ['Bastion arcanique', '+6 % de PV maximum par rang', { hpPct: 0.06 }, 'castle'],
      ['Siphon', '1 % des dégâts rendus en vie, par rang', { lifesteal: 1 }, 'drop'], ['Épines de mana', 'Renvoie 3 % des dégâts reçus, par rang', { thorns: 3 }, 'spike'],
      ['Mur de glace', '-2 % de dégâts subis par rang', { dmgRed: 0.02 }, 'wall'],
      ['Concentration', "+5 % de recharge d'énergie par rang", { energyRegen: 0.05 }, 'wind'], ['Longue portée', '+4 % de portée des sorts par rang', { range: 0.04 }, 'eye'],
      ['Flux magique', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'bolt'], ['Source vive', "+6 % de recharge d'énergie par rang", { energyRegen: 0.06 }, 'wind'],
      ['Lévitation', '+1,5 % de vitesse par rang', { spd: 1.5 }, 'feather'], ['Maître du temps', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'hourglass'],
      ['Érudit', "+5 % d'expérience par rang", { xp: 0.05 }, 'star'], ['Économie de mana', "-4 % de coût en énergie par rang", { skillCost: 0.04 }, 'coin'],
      ['Vision lointaine', '+4 % de portée des sorts par rang', { range: 0.04 }, 'target'], ['Clairvoyance', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'ear'],
      ['Portail', '+6 % de portée des sorts par rang', { range: 0.06 }, 'ghost'], ['Archimage', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'crown'],
      ['Énergie pure', '+4 attaque par rang', { atk: 4 }, 'bolt'], ['Surcharge', '+6 % de dégâts du sort chargé par rang', { heavy: 0.06 }, 'flame'],
      ['Pouvoir brut', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'fist'], ['Déflagration', "+7 % de dégâts de l'explosion finale par rang", { fin: 0.07 }, 'snow'],
      ['Anéantissement', '+6 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 6 }, 'skull'], ['Étincelle', '+1,5 % de coup critique par rang', { crit: 1.5 }, 'target'],
      ['Arcane critique', '+5 % de dégâts critiques par rang', { cdmg: 5 }, 'swords'], ['Météore', '+6 attaque par rang', { atk: 6 }, 'flame'],
      ['Feu intérieur', '+3 attaque par rang', { atk: 3 }, 'fang'], ['Embrasement', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'drop2'],
      ['Supernova', '+8 % de dégâts du sort chargé par rang', { heavy: 0.08 }, 'claw'], ['Avatar du Vide', '+4 attaque et +3 % de dégâts par rang', { atk: 4, dmgPct: 0.03 }, 'demon'],
    ],
  },
  archer: {
    branches: [['TRAQUEUR', GREEN, 'Survie et mobilité'], ['PRÉCISION', YELLOW, 'Portée, critiques, recharges'], ['TIR', RED, 'Flèches plus puissantes']],
    nodes: [
      ['Endurci', '+25 PV par rang', { hp: 25 }, 'heart'], ['Cuir de chasse', '+2 défense par rang', { def: 2 }, 'shield'],
      ['Camouflage', '-1,5 % de dégâts subis par rang', { dmgRed: 0.015 }, 'vest'], ['Vigueur', '+3 % de PV maximum par rang', { hpPct: 0.03 }, 'plate'],
      ['Insaisissable', '-4 % de dégâts subis par rang', { dmgRed: 0.04 }, 'tower'], ['Herbes de soin', 'Régénère 0,25 % de ta vie par seconde, par rang', { regen: 0.0025 }, 'cross'],
      ['Grand air', '+30 PV par rang', { hp: 30 }, 'lung'], ['Survivant', '+6 % de PV maximum par rang', { hpPct: 0.06 }, 'castle'],
      ['Pas de loup', '+1,5 % de vitesse par rang', { spd: 1.5 }, 'boot'], ['Pièges', 'Renvoie 3 % des dégâts reçus, par rang', { thorns: 3 }, 'spike'],
      ['Repli', '+2 % de vitesse par rang', { spd: 2 }, 'feather'],
      ['Œil perçant', '+4 % de portée des flèches par rang', { range: 0.04 }, 'eye'], ['Visée', '+1 % de coup critique par rang', { crit: 1 }, 'target'],
      ['Souffle calme', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'wind'], ['Longue vue', '+4 % de portée des flèches par rang', { range: 0.04 }, 'ear'],
      ['Tireur d\'élite', '+1,5 % de coup critique par rang', { crit: 1.5 }, 'target'], ['Œil de faucon', '+6 % de portée et +2 % de coup critique par rang', { range: 0.06, crit: 2 }, 'crown'],
      ['Pisteur', "+5 % d'expérience par rang", { xp: 0.05 }, 'star'], ['Carquois léger', "-4 % de coût en énergie par rang", { skillCost: 0.04 }, 'coin'],
      ['Endurance', "+6 % de recharge d'énergie par rang", { energyRegen: 0.06 }, 'bolt'], ['Patience', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'hourglass'],
      ['Concentration', '-4 % de recharge des pouvoirs par rang', { haste: 4 }, 'ghost'], ['Maître archer', '-5 % de recharge des pouvoirs par rang', { haste: 5 }, 'crown'],
      ['Corde tendue', '+3 attaque par rang', { atk: 3 }, 'fist'], ['Tir chargé', '+7 % de dégâts du tir chargé par rang', { heavy: 0.07 }, 'flame'],
      ['Pointes acérées', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'blade'], ['Salve', '+7 % de dégâts de la salve finale par rang', { fin: 0.07 }, 'swords'],
      ['Coup de grâce', '+6 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 6 }, 'skull'], ['Flèches lourdes', '+3 attaque par rang', { atk: 3 }, 'hammer'],
      ['Tir mortel', '+5 % de dégâts critiques par rang', { cdmg: 5 }, 'snow'], ['Pluie de flèches', '+6 attaque par rang', { atk: 6 }, 'flame'],
      ['Flèches barbelées', '1 % des dégâts rendus en vie, par rang', { lifesteal: 1 }, 'fang'], ['Saignement', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'drop2'],
      ['Chasseur de têtes', '+4 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 4 }, 'claw'], ['Flèche du Néant', '+4 attaque et +3 % de dégâts par rang', { atk: 4, dmgPct: 0.03 }, 'demon'],
    ],
  },
  support: {
    branches: [['PROTECTION', GREEN, 'Défense et survie du soigneur'], ['LUMIÈRE', YELLOW, 'Soins plus forts, recharges'], ['JUGEMENT', RED, 'Dégâts du bâton de lumière']],
    nodes: [
      ['Foi', '+30 PV par rang', { hp: 30 }, 'heart'], ['Bouclier sacré', '+3 défense par rang', { def: 3 }, 'shield'],
      ['Grâce', '+4 % de PV maximum par rang', { hpPct: 0.04 }, 'plate'], ['Bénédiction', '-1,5 % de dégâts subis par rang', { dmgRed: 0.015 }, 'vest'],
      ['Égide', '-4 % de dégâts subis par rang', { dmgRed: 0.04 }, 'tower'], ['Renouveau', 'Régénère 0,3 % de ta vie par seconde, par rang', { regen: 0.003 }, 'cross'],
      ['Souffle divin', '+40 PV par rang', { hp: 40 }, 'lung'], ['Sanctuaire', '+6 % de PV maximum par rang', { hpPct: 0.06 }, 'castle'],
      ['Pureté', '+3 défense par rang', { def: 3 }, 'drop'], ['Châtiment', 'Renvoie 4 % des dégâts reçus, par rang', { thorns: 4 }, 'spike'],
      ['Rempart de lumière', '-2 % de dégâts subis par rang', { dmgRed: 0.02 }, 'wall'],
      ['Mains guérisseuses', '+6 % de soins donnés par rang', { heal: 0.06 }, 'cross'], ['Prière', "+5 % de recharge d'énergie par rang", { energyRegen: 0.05 }, 'wind'],
      ['Ferveur', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'eye'], ['Grâce divine', '+6 % de soins donnés par rang', { heal: 0.06 }, 'heart'],
      ['Rayon lointain', '+4 % de portée du bâton par rang', { range: 0.04 }, 'target'], ['Miracle', '+10 % de soins donnés par rang', { heal: 0.1 }, 'crown'],
      ['Sagesse', "+5 % d'expérience par rang", { xp: 0.05 }, 'star'], ['Économie', "-4 % de coût en énergie par rang", { skillCost: 0.04 }, 'coin'],
      ['Source sacrée', "+6 % de recharge d'énergie par rang", { energyRegen: 0.06 }, 'bolt'], ['Écoute', '-2 % de recharge des pouvoirs par rang', { haste: 2 }, 'ear'],
      ['Onde bienfaisante', '-4 % de recharge des pouvoirs par rang', { haste: 4 }, 'ghost'], ['Grand prêtre', '+8 % de soins donnés et -3 % de recharge par rang', { heal: 0.08, haste: 3 }, 'hourglass'],
      ['Lumière vive', '+3 attaque par rang', { atk: 3 }, 'bolt'], ['Long bâton', '+4 % de portée du bâton par rang', { range: 0.04 }, 'eye'],
      ['Ferveur sacrée', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'flame'], ['Éclat final', '+7 % de dégâts du coup final par rang', { fin: 0.07 }, 'snow'],
      ['Jugement', '+6 % de dégâts sur les cibles sous 30 % de vie, par rang', { execute: 6 }, 'skull'], ['Rayon puissant', '+7 % de dégâts du coup puissant par rang', { heavy: 0.07 }, 'hammer'],
      ['Étoile', '+1,5 % de coup critique par rang', { crit: 1.5 }, 'target'], ['Colère divine', '+5 attaque par rang', { atk: 5 }, 'flame'],
      ['Communion', '1 % des dégâts rendus en vie, par rang', { lifesteal: 1 }, 'fang'], ['Lien de vie', '1,5 % des dégâts rendus en vie, par rang', { lifesteal: 1.5 }, 'drop2'],
      ['Purification', '+2 % de dégâts par rang', { dmgPct: 0.02 }, 'claw'], ['Avatar de lumière', '+4 attaque et +8 % de soins donnés par rang', { atk: 4, heal: 0.08 }, 'demon'],
    ],
  },
};
// Construction des nœuds : id = classe + emplacement (ex. « tank_s1 »)
const TREES = {};
const NODES = [];
for (const cls of Object.keys(CLASS_TREES)) {
  const T = CLASS_TREES[cls];
  if (T.nodes.length !== SLOTS.length) throw new Error('arbre ' + cls + ' : ' + T.nodes.length + ' nœuds au lieu de ' + SLOTS.length);
  const branches = T.branches.map((b, i) => ({ id: cls + '_' + ['b1', 'b2', 'b3'][i], name: b[0], color: b[1], desc: b[2] }));
  const nodes = SLOTS.map((s, i) => {
    const d = T.nodes[i];
    return { id: cls + '_' + s[0], branch: branches[s[1]].id, name: d[0], desc: d[1], max: s[5], cost: s[6], x: s[2], y: s[3], parents: s[4].map((p) => cls + '_' + p), fx: d[2], i: d[3] };
  });
  TREES[cls] = { branches, nodes };
  NODES.push(...nodes);
}
const BRANCHES = TREES.tank.branches;
const nodesOf = (cls) => (TREES[cls] ? TREES[cls].nodes : []);
const BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
const TOTAL_MAX = nodesOf('tank').reduce((s, n) => s + n.max * n.cost, 0);

const pointsTotal = (lvl, bonus = 0) => Math.max(0, (lvl | 0) * POINTS_PER_LEVEL + (bonus | 0));   // 2 points par niveau + points gagnés avec les quêtes annexes
const spent = (tree) => { let n = 0; for (const id in tree) if (BY_ID[id]) n += (tree[id] | 0) * BY_ID[id].cost; return n; };
const free = (tree, lvl, bonus = 0) => Math.max(0, pointsTotal(lvl, bonus) - spent(tree));

/** Nettoie un arbre lu en base : rangs valides seulement, parents requis, pas plus de points que le niveau n'en donne. */
function sanitize(raw, lvl, bonus = 0, cls = '') {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const n of nodesOf(cls)) {   // seulement les nœuds de l'arbre de SA classe (les autres sont remboursés)
    const v = Math.floor(Number(raw[n.id]));
    if (v > 0) out[n.id] = Math.min(v, n.max);
  }
  let guard = 0;
  while (spent(out) > pointsTotal(lvl, bonus) && guard++ < 500) {   // trop de points : on retire les derniers rangs
    const ids = Object.keys(out);
    const id = ids[ids.length - 1];
    if (!id) break;
    if (--out[id] <= 0) delete out[id];
  }
  return out;
}

/** Peut-on acheter un rang ? '' si oui, sinon la raison. */
function block(tree, id, lvl, bonus = 0, cls = '') {
  const n = BY_ID[id];
  if (!n) return 'Nœud inconnu.';
  if (!id.startsWith(cls + '_')) return "Ce nœud n'appartient pas à l'arbre de ta classe.";
  if ((tree[id] | 0) >= n.max) return 'Rang maximum atteint.';
  if (n.parents.length && !n.parents.some((p) => (tree[p] | 0) > 0)) return 'Débloque d\'abord un nœud relié à celui-ci.';
  if (free(tree, lvl, bonus) < n.cost) return 'Pas assez de points.';
  return '';
}

/** Bonus cumulés de l'arbre (tous les effets par rang x rangs). */
function bonuses(tree) {
  const b = { hp: 0, def: 0, atk: 0, hpPct: 0, dmgPct: 0, dmgRed: 0, regen: 0, thorns: 0, lifesteal: 0, execute: 0, haste: 0, spd: 0, energyRegen: 0, skillCost: 0, xp: 0, crit: 0, cdmg: 0, heal: 0, range: 0, heavy: 0, fin: 0 };
  for (const id in tree) {
    const n = BY_ID[id]; if (!n) continue;
    const r = tree[id] | 0;
    for (const k in n.fx) b[k] = (b[k] || 0) + n.fx[k] * r;
  }
  return b;
}

const clientInfo = (cls) => ({ cls, branches: (TREES[cls] || TREES.tank).branches, nodes: nodesOf(cls).map((n) => ({ id: n.id, b: n.branch, n: n.name, d: n.desc, m: n.max, c: n.cost, x: n.x, y: n.y, p: n.parents, i: n.i })), ppl: POINTS_PER_LEVEL });

module.exports = { BRANCHES, NODES, TREES, nodesOf, BY_ID, POINTS_PER_LEVEL, TOTAL_MAX, pointsTotal, spent, free, sanitize, block, bonuses, clientInfo };
