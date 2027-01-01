'use strict';
// ============================================================
//  RÈGLES DU JEU : toutes les données d'équilibrage sont ici.
//  (raretés, compétences, monstres, formules de progression)
// ============================================================

// ---------- Raretés ----------
// mult = multiplicateur de puissance ; affixes = nombre de bonus supplémentaires ;
// base = poids de tirage (plus petit = plus rare)
const RARITIES = [
  { key: 'common',    name: 'Standard',    color: '#b9b9b9', mult: 1,    affixes: 0, base: 500 },
  { key: 'uncommon',  name: 'Réglementaire', color: '#52d96b', mult: 1.35, affixes: 1, base: 260 },
  { key: 'rare',      name: 'Tactique',    color: '#4aa8ff', mult: 1.9,  affixes: 2, base: 130 },
  { key: 'epic',      name: 'Spécial',     color: '#b46bff', mult: 2.8,  affixes: 3, base: 60 },
  { key: 'legendary', name: 'Élite',       color: '#ffa629', mult: 4.2,  affixes: 4, base: 10 },
  { key: 'mythic',    name: 'Classifié',   color: '#ff4766', mult: 6.5,  affixes: 5, base: 2.5 },
  { key: 'divine',    name: 'Top secret',  color: '#fff2a8', mult: 10,   affixes: 6, base: 0.3 },
  { key: 'unique',    name: 'Prototype',   color: '#2ff3ff', mult: 16,   affixes: 6, base: 0.03 },
];

// ---------- Équipements ----------
const EQUIP_SLOTS = ['weapon', 'armor', 'helmet', 'boots', 'ring1', 'ring2', 'amulet'];
const SLOT_LABELS = {
  weapon: 'Arme', armor: 'Armure', helmet: 'Casque', boots: 'Bottes',
  ring1: 'Anneau', ring2: 'Anneau', amulet: 'Amulette',
};
const ITEM_TYPES = {
  sword:  { slot: 'weapon', name: 'Couteaux de combat', atkMul: 1.0 },   // (identifiants d'origine gardés pour les anciens objets)
  axe:    { slot: 'weapon', name: 'Fusil à pompe',      atkMul: 1.25 },
  spear:  { slot: 'weapon', name: 'Lance-missiles',       atkMul: 1.05 },
  bow:    { slot: 'weapon', name: 'Fusil de précision',           atkMul: 0.95 },
  staff:  { slot: 'weapon', name: 'Arme à plasma', atkMul: 1.1 },
  // --- Armes ajoutées en v1.15 (un modèle 3D chacune) ---
  pistol1: { slot: 'weapon', name: 'Pistolet réglementaire', atkMul: 1.0 },
  pistol2: { slot: 'weapon', name: 'Pistolet lourd',         atkMul: 1.0 },
  pistol3: { slot: 'weapon', name: 'Pistolet silencieux',    atkMul: 1.0 },
  smg1:    { slot: 'weapon', name: 'Pistolet-mitrailleur',   atkMul: 1.0 },
  smg2:    { slot: 'weapon', name: 'Mitraillette lourde',    atkMul: 1.0 },
  ar1:     { slot: 'weapon', name: "Fusil d'assaut",         atkMul: 1.0 },
  ar2:     { slot: 'weapon', name: 'Carabine',               atkMul: 1.0 },
  ar3:     { slot: 'weapon', name: 'Fusil tactique',         atkMul: 1.0 },
  ar6:     { slot: 'weapon', name: 'Fusil de combat',        atkMul: 1.0 },
  sniper1: { slot: 'weapon', name: 'Fusil de reconnaissance', atkMul: 1.0 },
  sniper3: { slot: 'weapon', name: 'Fusil anti-matériel',    atkMul: 1.0 },
  cross1:  { slot: 'weapon', name: 'Arbalète tactique',      atkMul: 1.0 },
  cross2:  { slot: 'weapon', name: 'Arbalète explosive',     atkMul: 1.0 },
  gren0:   { slot: 'weapon', name: 'Grenade à main',         atkMul: 1.0 },
  gren1:   { slot: 'weapon', name: 'Lance-grenades',         atkMul: 1.0 },
  gren3:   { slot: 'weapon', name: 'Lance-grenades lourd',   atkMul: 1.0 },
  // --- v1.28 : pack d'armes peintes ---
  smg3:    { slot: 'weapon', name: 'Mitraillette compacte',  atkMul: 1.0 },
  smg4:    { slot: 'weapon', name: "Mitraillette d'assaut",  atkMul: 1.0 },
  ar7:     { slot: 'weapon', name: 'Carabine tactique',      atkMul: 1.0 },
  ar8:     { slot: 'weapon', name: 'Fusil modulaire',        atkMul: 1.0 },
  sniper4: { slot: 'weapon', name: 'Fusil de précision silencieux', atkMul: 1.0 },
  ar9:     { slot: 'weapon', name: "Fusil d'assaut lourd",   atkMul: 1.0 },
  ar10:    { slot: 'weapon', name: 'Fusil éclaireur',        atkMul: 1.0 },
  dmr1:    { slot: 'weapon', name: 'Fusil DMR silencieux',   atkMul: 1.0 },
  lmg1:    { slot: 'weapon', name: 'Mitrailleuse longue portée', atkMul: 1.0 },
  // --- v1.69 : 4 nouvelles armes ---
  smg5:    { slot: 'weapon', name: 'Mitraillette tactique',  atkMul: 1.0 },
  sniper5: { slot: 'weapon', name: 'Fusil de tireur d\'élite', atkMul: 1.0 },
  ar11:    { slot: 'weapon', name: 'Fusil d\'assaut orange', atkMul: 1.0 },
  ar12:    { slot: 'weapon', name: 'Fusil à plasma',         atkMul: 1.0 },
  dmr2:    { slot: 'weapon', name: 'Fusil de précision DMR', atkMul: 1.0 },
  cannon1: { slot: 'weapon', name: 'Canon à plasma lourd',   atkMul: 1.0 },
  pistol4: { slot: 'weapon', name: 'Pistolet de service',    atkMul: 1.0 },
  sniper6: { slot: 'weapon', name: 'Fusil à lunette orange', atkMul: 1.0 },
  sg1:    { slot: 'weapon', name: 'Fusil à pompe tactique', atkMul: 1.0 },
  armor:  { slot: 'armor',  name: 'Gilet pare-balles' },
  helmet: { slot: 'helmet', name: 'Casque tactique' },
  boots:  { slot: 'boots',  name: 'Rangers' },
  ring:   { slot: 'ring',   name: 'Insigne' },
  amulet: { slot: 'amulet', name: 'Plaque d\'identité' },
};
const ITEM_TYPE_IDS = Object.keys(ITEM_TYPES);
const WEAPON_IDS = ['none', 'sword', 'axe', 'spear', 'bow', 'staff', 'pistol1', 'pistol2', 'pistol3', 'smg1', 'smg2', 'ar1', 'ar2', 'ar3', 'ar6', 'sniper1', 'sniper3', 'cross1', 'cross2', 'gren0', 'gren1', 'gren3', 'smg3', 'smg4', 'ar7', 'ar8', 'sniper4', 'ar9', 'ar10', 'dmr1', 'lmg1', 'smg5', 'sniper5', 'ar11', 'ar12', 'dmr2', 'cannon1', 'pistol4', 'sniper6', 'sg1']; // index utilisé par le réseau

// Style d'attaque normal de chaque arme. Version 3D : TOUTES les armes tirent des projectiles (aucun corps à corps).
// pr = apparence du projectile · aoe = explosion · pierce = traverse les ennemis
const WEAPONS = {
  none:  { kind: 'proj', range: 380, speed: 760,  r: 8,  interval: 0.50, mult: 0.6,  pr: 'stone' },
  sword: { kind: 'proj', range: 540, speed: 1150, r: 8,  interval: 0.34, mult: 0.78, pr: 'knife', critBonus: 18 },
  axe:   { kind: 'proj', range: 600, speed: 760,  r: 14, interval: 0.80, mult: 1.55, pr: 'shell', aoe: 90, nearDist: 200, nearMult: 1.3 },
  spear: { kind: 'proj', range: 820, speed: 1100, r: 10, interval: 0.60, mult: 1.25,  pr: 'javelin', pierce: true, finStun: 0.9 },
  bow:   { kind: 'proj', range: 740, speed: 1000, r: 9,  interval: 0.55, mult: 1.12,  pr: 'arrow', farDist: 380, farMult: 1.3 },
  staff: { kind: 'proj', range: 580, speed: 680,  r: 14, interval: 0.75, mult: 1.3, pr: 'bolt', aoe: 70, energyHit: 2.5 },
  // --- v1.15 : armes à feu. count/spread = plusieurs balles par tir ---
  pistol1: { kind: 'proj', range: 540,  speed: 1300, r: 8,  interval: 0.30, mult: 0.66, pr: 'pellet' },
  pistol2: { kind: 'proj', range: 580,  speed: 1250, r: 10, interval: 0.62, mult: 1.40, pr: 'pellet', critBonus: 12 },
  pistol3: { kind: 'proj', range: 520,  speed: 1400, r: 7,  interval: 0.26, mult: 0.60, pr: 'pellet', critBonus: 25 },
  smg1:    { kind: 'proj', range: 460,  speed: 1250, r: 7,  interval: 0.16, mult: 0.36, pr: 'pellet' },
  smg2:    { kind: 'proj', range: 500,  speed: 1250, r: 7,  interval: 0.24, mult: 0.27, pr: 'pellet', count: 2, spread: 0.07 },
  ar1:     { kind: 'proj', range: 640,  speed: 1300, r: 8,  interval: 0.26, mult: 0.62, pr: 'pellet' },
  ar2:     { kind: 'proj', range: 620,  speed: 1350, r: 8,  interval: 0.22, mult: 0.52, pr: 'pellet', critBonus: 8 },
  ar3:     { kind: 'proj', range: 700,  speed: 1300, r: 8,  interval: 0.42, mult: 0.30, pr: 'pellet', count: 3, spread: 0.04 },
  ar6:     { kind: 'proj', range: 740,  speed: 1250, r: 10, interval: 0.50, mult: 1.15, pr: 'pellet', pierce: true },
  sniper1: { kind: 'proj', range: 900,  speed: 1700, r: 8,  interval: 0.78, mult: 1.45, pr: 'arrow', farDist: 400, farMult: 1.3 },
  sniper3: { kind: 'proj', range: 1000, speed: 1800, r: 9,  interval: 1.25, mult: 2.55, pr: 'arrow', pierce: true, finStun: 0.7 },
  cross1:  { kind: 'proj', range: 780,  speed: 1100, r: 9,  interval: 0.68, mult: 1.30, pr: 'arrow', pierce: true },
  cross2:  { kind: 'proj', range: 640,  speed: 950,  r: 12, interval: 0.95, mult: 1.60, pr: 'shell', aoe: 85 },
  gren0:   { kind: 'proj', range: 430,  speed: 650,  r: 12, interval: 0.85, mult: 1.60, pr: 'shell', aoe: 110 },
  gren1:   { kind: 'proj', range: 640,  speed: 820,  r: 13, interval: 1.00, mult: 1.90, pr: 'shell', aoe: 100 },
  gren3:   { kind: 'proj', range: 620,  speed: 760,  r: 15, interval: 1.25, mult: 2.40, pr: 'shell', aoe: 135, nearDist: 180, nearMult: 1.2 },
  // --- v1.28 ---
  smg3:    { kind: 'proj', range: 430,  speed: 1250, r: 7,  interval: 0.13, mult: 0.29, pr: 'pellet' },
  smg4:    { kind: 'proj', range: 480,  speed: 1250, r: 7,  interval: 0.17, mult: 0.42, pr: 'pellet', critBonus: 5 },
  ar7:     { kind: 'proj', range: 620,  speed: 1300, r: 8,  interval: 0.20, mult: 0.46, pr: 'pellet' },
  ar8:     { kind: 'proj', range: 660,  speed: 1300, r: 8,  interval: 0.30, mult: 0.82, pr: 'pellet' },
  sniper4: { kind: 'proj', range: 980,  speed: 1750, r: 8,  interval: 0.95, mult: 1.95, pr: 'arrow', farDist: 400, farMult: 1.3 },
  ar9:     { kind: 'proj', range: 600,  speed: 1250, r: 10, interval: 0.46, mult: 1.0,  pr: 'pellet', pierce: true },
  ar10:    { kind: 'proj', range: 820,  speed: 1400, r: 8,  interval: 0.36, mult: 0.85, pr: 'pellet', critBonus: 10 },
  dmr1:    { kind: 'proj', range: 860,  speed: 1500, r: 8,  interval: 0.55, mult: 1.25, pr: 'pellet', critBonus: 12 },
  lmg1:    { kind: 'proj', range: 700,  speed: 1300, r: 8,  interval: 0.14, mult: 0.34, pr: 'pellet' },
  // --- v1.69 ---
  smg5:    { kind: 'proj', range: 470,  speed: 1250, r: 7,  interval: 0.15, mult: 0.38, pr: 'pellet', critBonus: 6 },
  sniper5: { kind: 'proj', range: 1020, speed: 1800, r: 8,  interval: 1.05, mult: 2.15, pr: 'arrow', farDist: 420, farMult: 1.3 },
  ar11:    { kind: 'proj', range: 680,  speed: 1300, r: 8,  interval: 0.24, mult: 0.58, pr: 'pellet', critBonus: 8 },
  ar12:    { kind: 'proj', range: 720,  speed: 1200, r: 11, interval: 0.48, mult: 1.1,  pr: 'bolt', aoe: 60 },
  // --- v1.73 ---
  dmr2:    { kind: 'proj', range: 880,  speed: 1500, r: 8,  interval: 0.55, mult: 1.15, pr: 'arrow', critBonus: 6 },
  cannon1: { kind: 'proj', range: 640,  speed: 1000, r: 13, interval: 0.95, mult: 1.75, pr: 'bolt', aoe: 80 },
  pistol4: { kind: 'proj', range: 520,  speed: 1250, r: 7,  interval: 0.34, mult: 0.62, pr: 'pellet', critBonus: 10 },
  sg1:    { kind: 'proj', range: 460, speed: 1100, r: 10, interval: 0.85, mult: 0.62, pr: 'pellet', count: 5, spread: 0.11, nearDist: 160, nearMult: 1.25 },
  sniper6: { kind: 'proj', range: 1080, speed: 1850, r: 8,  interval: 1.2,  mult: 2.45, pr: 'arrow', farDist: 440, farMult: 1.35 },
};

// Noms générés selon la rareté
const NAME_PARTS = {
  0: ['de recrue', 'de réserve', "d'entraînement", 'de surplus', 'de caserne'],
  1: ['de patrouille', 'du fantassin', 'réglementaire', 'de campagne'],
  2: ['des Forces spéciales', 'du Commando', 'de reconnaissance', 'du Faucon'],
  3: ["de l'Ombre", 'du Blitz', "de l'Opération Tempête", 'du Crépuscule'],
  4: ['du Colonel', "de l'Aube rouge", "du Régiment d'élite", 'du Phénix'],
  5: ['du Quartier général', "de l'Apocalypse", 'du Black Ops', 'de la Zone interdite'],
  6: ['du Haut commandement', 'de la Dernière ligne', 'du Projet Éclipse', 'du Général'],
};
const UNIQUE_NAMES = {
  sword: 'Lames Fantômes Alpha', axe: 'Fusil à pompe « Dragon »', spear: 'Perce-Ciel',
  bow: 'Faucon Noir', staff: 'Plasma Prototype X',
  pistol1: 'Colt du Général', pistol2: 'Marteau de Guerre', pistol3: 'Murmure', smg1: 'Tempête de plomb', smg2: 'Faucheuse',
  ar1: 'Kalash Dorée', ar2: 'Vipère', ar3: 'Trident', ar6: 'Fléau', sniper1: 'Œil de Lynx', sniper3: 'Jugement Dernier',
  cross1: 'Silence de Mort', cross2: 'Foudre Noire', gren0: 'Ananas Doré', gren1: 'Pluie de Feu', gren3: 'Apocalypse',
  smg3: 'Guêpe Rouge', smg4: 'Cyclone Pourpre', ar7: 'Aigle Royal', ar8: 'Chimère', sniper4: 'Spectre', ar9: 'Marteau de Thor', ar10: 'Radar Fantôme', dmr1: 'Souffle Glacé', lmg1: 'Titan Éternel', smg5: 'Frelon Bleu', sniper5: 'Œil de Faucon', ar11: 'Flamme Orange', ar12: 'Éclair Vert', dmr2: 'Sentinelle', cannon1: 'Écrase-Lune', pistol4: 'Dernier Mot', sniper6: 'Braise du Désert', sg1: 'Brise-Porte',
  armor: 'Gilet du Dernier Rempart', helmet: 'Casque du Commandant',
  boots: 'Rangers Silencieux', ring: 'Insigne du Serment', amulet: 'Cœur du Bunker',
};
// Effets spéciaux des objets Uniques
const SPECIALS = {
  lifesteal: { name: 'Transfusion',      desc: (v) => `Vous soigne de ${v}% des dégâts infligés`, base: 5,  perUp: 0.4, cap: 30 },
  thorns:    { name: 'Contre-mesures',   desc: (v) => `Renvoie ${v}% des dégâts reçus`,           base: 20, perUp: 1.5, cap: 70 },
  execute:   { name: 'Tir d\'achèvement', desc: (v) => `+${v}% de dégâts sur les cibles sous 30% de vie`, base: 35, perUp: 2, cap: 120 },
  haste:     { name: 'Surcadence',       desc: (v) => `-${v}% de temps de recharge`,              base: 15, perUp: 0.8, cap: 45 },
};
const SPECIAL_IDS = Object.keys(SPECIALS);

const MAX_UPGRADE = 25;

// ---------- Compétences ----------
// unlock = niveau requis. Chaque compétence s'apprend avec 1 point puis se renforce (rang +1 = +10% d'efficacité).
const SKILLS = [
  { id: 'fan',      name: 'Rafale de couteaux', unlock: 1, cd: 4,  cost: 18, kind: 'proj',   range: 560, speed: 1150, r: 9, mult: 1.05, count: 3, spread: 0.16, pr: 'knife',
    desc: 'Trois dagues lancées en éventail.' },
  { id: 'javelin',  name: 'Missile Javelin', unlock: 5, cd: 7, cost: 25, kind: 'proj',   range: 900, speed: 1300, r: 12, mult: 2.4, pr: 'javelin', pierce: true, stun: 0.8,
    desc: 'Un javelot qui traverse les ennemis et les étourdit.' },
  { id: 'fireball', name: 'Roquette incendiaire',     unlock: 10, cd: 6,  cost: 30, kind: 'proj',   range: 820, speed: 760, r: 18, aoe: 135, mult: 3.3,
    desc: 'Projectile explosif à longue portée.' },
  { id: 'frost',    name: 'Grenade cryogénique',    unlock: 20, cd: 11, cost: 35, kind: 'circle', radius: 255, mult: 1.9, slow: 0.45, slowT: 3,
    desc: 'Onde de glace qui ralentit les ennemis de 45%.' },
  { id: 'heal',     name: 'Kit de soins',   unlock: 30, cd: 24, cost: 40, kind: 'heal',   pct: 0.35,
    desc: 'Rend 35% de vos points de vie.' },
  { id: 'rage',     name: 'Stimulants',           unlock: 40, cd: 30, cost: 30, kind: 'buff',   dur: 8, atk: 0.45, spd: 20,
    desc: '+45% d\'attaque et +20% de vitesse pendant 8 s.' },
  { id: 'meteor',   name: 'Frappe aérienne',          unlock: 60, cd: 16, cost: 50, kind: 'meteor', range: 540, radius: 215, delay: 0.9, mult: 5.0,
    desc: 'Appelle un météore sur la zone visée (impact après 0,9 s).' },
];
// Compétences propres aux classes. Elles n'ont pas de niveau propre : le niveau requis dépend de l'emplacement (SLOT_UNLOCK).
const NEW_SKILLS = [
  { id: 'grenade', name: 'Grenade',            cd: 4,  cost: 18, kind: 'proj',    range: 520, speed: 700, r: 14, aoe: 150, mult: 2.4, pr: 'shell',
    desc: "Une grenade qui explose au contact ou en fin de course." },
  { id: 'shrapnel', name: 'Mitraille',         cd: 7,  cost: 25, kind: 'proj',    range: 360, speed: 1100, r: 9, mult: 0.75, count: 7, spread: 0.13, pr: 'pellet',
    desc: "Sept plombs en éventail : dévastateur de près, inutile de loin." },
  { id: 'recoil',  name: 'Saut propulsé',      cd: 9,  cost: 25, kind: 'blink',   dist: 280, back: true, invuln: 0.3, blast: 190, mult: 2.2, stun: 0.9,
    desc: "Un tir au sol vous propulse en arrière : l'explosion blesse et étourdit les ennemis proches." },
  { id: 'warcry',  name: 'Ordre de bataille',      cd: 26, cost: 30, kind: 'warcry',  dur: 7, red: 0.35, atk: 0.2,
    desc: "-35% de dégâts subis et +20% d'attaque pendant 7 s." },
  { id: 'bombard', name: 'Bombardement d\'artillerie',       cd: 18, cost: 45, kind: 'meteor',  range: 600, radius: 280, delay: 0.8, mult: 3.8, fx: 'bomb',
    desc: "Une pluie d'obus s'abat sur la zone visée (impact après 0,8 s)." },
  { id: 'blink',   name: 'Saut tactique',        cd: 9,  cost: 20, kind: 'blink',   dist: 320, invuln: 0.35,
    desc: "Vous téléporte vers l'endroit visé (jusqu'à 320 de distance)." },
  { id: 'salvo',   name: 'Salve à plasma',    cd: 6,  cost: 30, kind: 'proj',    range: 720, speed: 820, r: 13, aoe: 85, mult: 1.5, count: 3, spread: 0.24, pr: 'bolt',
    desc: "Trois traits arcaniques explosifs en éventail." },
  { id: 'barrier', name: 'Bouclier énergétique', cd: 24, cost: 35, kind: 'barrier', dur: 8, pct: 0.3,
    desc: "Un bouclier absorbe des dégâts (30% de vos PV max) pendant 8 s." },
  { id: 'volley',  name: 'Rafale de précision',   cd: 6,  cost: 28, kind: 'proj',    range: 780, speed: 1000, r: 9, mult: 1.15, count: 5, spread: 0.15, pr: 'arrow', pierce: true,
    desc: "Cinq flèches perforantes en éventail." },
  { id: 'snipe',   name: 'Tir de sniper',         cd: 10, cost: 30, kind: 'proj',    range: 1100, speed: 1500, r: 10, mult: 4.8, pr: 'arrow', pierce: true, crit: true,
    desc: "Une flèche perforante à très longue portée : coup critique garanti." },
  { id: 'leap',    name: 'Repli tactique',       cd: 10, cost: 22, kind: 'blink',   dist: 300, back: true, invuln: 0.3, slow: 0.4, slowT: 2, slowR: 210,
    desc: "Bondit en arrière et ralentit les ennemis proches de 40%." },
  { id: 'rain',    name: 'Tir de barrage',   cd: 14, cost: 40, kind: 'meteor',  range: 650, radius: 250, delay: 0.6, mult: 4.2, fx: 'rain',
    desc: "Une pluie de flèches s'abat sur la zone visée (impact après 0,6 s)." },
];
// ---------- Compétences du mode histoire ----------
// Chaque classe d'histoire a 7 compétences qui se débloquent toutes seules avec le niveau d'histoire
// (pas de point à dépenser) et se renforcent en montant de niveau. Le client dessine un effet propre à chaque compétence (identifiant « st_... »).
const STORY_SLOT_UNLOCK = [1, 3, 5, 8, 11, 14, 18];
const STORY_SKILLS = {
  tank: [
    { id: 'st_quake', name: 'Onde sismique', cd: 7, cost: 20, kind: 'circle', radius: 240, mult: 3.6, stun: 0.6, kb: 260, desc: 'Frappe le sol : blesse et étourdit les ennemis autour de toi.' },
    { id: 'st_charge', name: 'Charge du bélier', cd: 9, cost: 22, kind: 'lunge', dist: 320, width: 80, mult: 3.2, stun: 0.9, invuln: 0.25, desc: 'Fonce droit devant : frappe et étourdit tout sur ton passage.' },
    { id: 'st_roar', name: 'Cri du titan', cd: 20, cost: 25, kind: 'warcry', dur: 7, red: 0.35, atk: 0.2, desc: '-35 % de dégâts subis et +20 % d\'attaque pendant 7 s.' },
    { id: 'st_axe', name: 'Hache volante', cd: 7, cost: 24, kind: 'proj', range: 650, speed: 950, r: 18, mult: 3.8, pr: 'javelin', pierce: true, stun: 0.5, desc: 'Lance une hache qui traverse les ennemis.' },
    { id: 'st_stone', name: 'Peau de roc', cd: 22, cost: 30, kind: 'barrier', dur: 8, pct: 0.3, desc: 'Un bouclier de pierre absorbe 30 % de tes PV en dégâts pendant 8 s.' },
    { id: 'st_fury', name: 'Furie', cd: 26, cost: 30, kind: 'buff', dur: 8, atk: 0.45, spd: 15, desc: '+45 % d\'attaque pendant 8 s.' },
    { id: 'st_sky', name: 'Colère du ciel', cd: 18, cost: 45, kind: 'meteor', range: 600, radius: 260, delay: 0.8, mult: 9.0, fx: 'meteor', desc: 'Un météore s\'écrase sur la zone visée.' },
  ],
  mage: [
    { id: 'st_bolts', name: 'Traits d\'arcane', cd: 4, cost: 18, kind: 'proj', range: 720, speed: 900, r: 12, aoe: 70, mult: 1.6, count: 3, spread: 0.2, pr: 'bolt', desc: 'Trois traits d\'arcane explosifs en éventail.' },
    { id: 'st_frost', name: 'Nova de givre', cd: 9, cost: 28, kind: 'circle', radius: 250, mult: 2.8, slow: 0.45, slowT: 3, desc: 'Une onde de glace blesse et ralentit les ennemis autour de toi.' },
    { id: 'st_blink', name: 'Pas de l\'ombre', cd: 8, cost: 18, kind: 'blink', dist: 320, invuln: 0.35, desc: 'Te téléporte vers l\'endroit visé.' },
    { id: 'st_fire', name: 'Boule de feu', cd: 6, cost: 30, kind: 'proj', range: 820, speed: 760, r: 18, aoe: 140, mult: 4.6, pr: 'fireball', desc: 'Une boule de feu qui explose à l\'impact.' },
    { id: 'st_mana', name: 'Bouclier de mana', cd: 22, cost: 30, kind: 'barrier', dur: 8, pct: 0.3, desc: 'Un bouclier magique absorbe 30 % de tes PV en dégâts pendant 8 s.' },
    { id: 'st_surge', name: 'Surcharge arcanique', cd: 26, cost: 30, kind: 'buff', dur: 8, atk: 0.45, spd: 10, desc: '+45 % d\'attaque pendant 8 s.' },
    { id: 'st_comet', name: 'Pluie de comètes', cd: 16, cost: 45, kind: 'meteor', range: 650, radius: 260, delay: 0.8, mult: 9.0, fx: 'meteor', desc: 'Des comètes s\'abattent sur la zone visée.' },
  ],
  archer: [
    { id: 'st_volley', name: 'Volée', cd: 5, cost: 22, kind: 'proj', range: 780, speed: 1000, r: 9, mult: 1.3, count: 5, spread: 0.15, pr: 'arrow', pierce: true, desc: 'Cinq flèches perçantes en éventail.' },
    { id: 'st_leap', name: 'Bond arrière', cd: 9, cost: 20, kind: 'blink', dist: 300, back: true, invuln: 0.3, slow: 0.4, slowT: 2, slowR: 210, desc: 'Bondit en arrière et ralentit les ennemis proches.' },
    { id: 'st_snipe', name: 'Flèche perçante', cd: 9, cost: 28, kind: 'proj', range: 1100, speed: 1500, r: 10, mult: 5.5, pr: 'arrow', pierce: true, crit: true, desc: 'Une flèche à très longue portée : coup critique garanti.' },
    { id: 'st_trap', name: 'Piège de glace', cd: 11, cost: 25, kind: 'circle', radius: 230, mult: 2.4, slow: 0.5, slowT: 3, desc: 'Gèle le sol autour de toi : blesse et ralentit les ennemis.' },
    { id: 'st_focus', name: 'Œil de faucon', cd: 24, cost: 30, kind: 'buff', dur: 8, atk: 0.4, spd: 20, desc: '+40 % d\'attaque pendant 8 s.' },
    { id: 'st_bandage', name: 'Bandage', cd: 24, cost: 35, kind: 'heal', pct: 0.3, desc: 'Rend 30 % de tes PV.' },
    { id: 'st_rain', name: 'Pluie de flèches', cd: 14, cost: 40, kind: 'meteor', range: 650, radius: 250, delay: 0.6, mult: 7.0, fx: 'rain', desc: 'Une pluie de flèches s\'abat sur la zone visée.' },
  ],
  support: [
    { id: 'st_light', name: 'Éclats de lumière', cd: 4, cost: 16, kind: 'proj', range: 700, speed: 850, r: 12, aoe: 60, mult: 1.3, count: 3, spread: 0.18, pr: 'bolt', desc: 'Trois éclats de lumière en éventail.' },
    { id: 'st_prayer', name: 'Prière de soin', cd: 14, cost: 30, kind: 'heal', pct: 0.35, party: 650, desc: 'Rend 35 % de leurs PV à toi et à tes alliés proches.' },
    { id: 'st_halo', name: 'Halo sacré', cd: 9, cost: 25, kind: 'circle', radius: 260, mult: 2.6, slow: 0.35, slowT: 2, desc: 'Un cercle de lumière blesse et ralentit les ennemis autour de toi.' },
    { id: 'st_ward', name: 'Bénédiction', cd: 20, cost: 30, kind: 'barrier', dur: 8, pct: 0.3, desc: 'Une protection divine absorbe 30 % de tes PV en dégâts pendant 8 s.' },
    { id: 'st_step', name: 'Pas de lumière', cd: 8, cost: 18, kind: 'blink', dist: 300, invuln: 0.35, desc: 'Te téléporte vers l\'endroit visé.' },
    { id: 'st_hymn', name: 'Hymne de courage', cd: 22, cost: 30, kind: 'warcry', dur: 8, red: 0.3, atk: 0.25, desc: '-30 % de dégâts subis et +25 % d\'attaque pendant 8 s.' },
    { id: 'st_judge', name: 'Jugement', cd: 16, cost: 45, kind: 'meteor', range: 620, radius: 260, delay: 0.7, mult: 7.5, fx: 'meteor', desc: 'Une colonne de lumière frappe la zone visée.' },
  ],
};
/** Rang d'une compétence d'histoire : 1 au déblocage, +1 tous les 3 niveaux d'histoire (+10 % d'efficacité par rang). */
const storySkillRank = (lvl, slot) => ((lvl | 0) < STORY_SLOT_UNLOCK[slot] ? 0 : 1 + Math.floor(((lvl | 0) - STORY_SLOT_UNLOCK[slot]) / 3));
const SKILL_DEFS = {};
for (const sk of SKILLS) SKILL_DEFS[sk.id] = sk;
for (const sk of NEW_SKILLS) SKILL_DEFS[sk.id] = sk;
for (const k of Object.keys(STORY_SKILLS)) for (const sk of STORY_SKILLS[k]) SKILL_DEFS[sk.id] = sk;
// Niveau requis pour débloquer chacun des 7 emplacements de compétence
const SLOT_UNLOCK = [1, 5, 10, 20, 30, 40, 60];

// ---------- Classes ----------
// kit : les 7 compétences (une par emplacement). mods : multiplicateurs sur les stats de base du niveau.
// weapons : armes de prédilection (+8% d'attaque). skillMods : bonus propres à certaines compétences.
// passive : effet permanent ; les champs numériques sont lus par le serveur (voir world.js).
const CLASSES = {
  // (les identifiants « adventurer » et « warrior » sont ceux d'origine : les anciens comptes sont convertis sans rien perdre)
  adventurer: {
    name: 'Éclaireur', role: 'Polyvalent · Couteaux et missiles', color: '#d9b45a',
    desc: "Touche-à-tout : rafale de couteaux, missile qui étourdit, roquettes incendiaires et grenades cryo. Aucune faiblesse, aucune spécialité.",
    mods: { hp: 1, atk: 1, def: 1, crit: 0, cdmg: 0, spd: 0 }, weapons: ['pistol1', 'pistol2', 'ar1', 'ar3', 'smg3', 'ar7', 'smg5', 'ar11'],
    kit: ['fan', 'javelin', 'fireball', 'frost', 'heal', 'rage', 'meteor'],
    skillMods: {},
    passive: { id: 'resourceful', name: 'Débrouillard', desc: '+10% d\'expérience et +10% de crédits gagnés sur les monstres.', xp: 1.1, gold: 1.1 },
    starter: 'pistol4',
  },
  warrior: {
    name: 'Grenadier', role: 'Explosifs · Résistant', color: '#e0503a',
    desc: "Fusil à pompe, grenades et obus : beaucoup de vie, une grosse défense, des explosions de zone. Parfait pour apprendre la parade.",
    mods: { hp: 1.25, atk: 0.95, def: 1.2, crit: 0, cdmg: 0, spd: 0 }, weapons: ['axe', 'smg2', 'ar6', 'gren0', 'gren3', 'ar9', 'lmg1'],
    kit: ['grenade', 'shrapnel', 'recoil', 'warcry', 'heal', 'rage', 'bombard'],
    skillMods: { grenade: { dmg: 1.2 }, shrapnel: { dmg: 1.2 }, rage: { cd: 0.8 }, bombard: { dmg: 1.1 } },
    passive: { id: 'ironskin', name: 'Blindage lourd', desc: '-10% de dégâts subis et parade 25% plus longue.', dmgTaken: 0.9, parryWindow: 1.25 },
    starter: 'sg1',
  },
  mage: {
    name: 'Ingénieur', role: 'Technologie · Fragile', color: '#7a6bff',
    desc: "Armes à énergie très puissantes mais peu de blindage : il faut rester mobile. Énergie qui revient vite, équipements moins chers.",
    mods: { hp: 0.8, atk: 1.2, def: 0.85, crit: 3, cdmg: 10, spd: 0 }, weapons: ['staff', 'cross2', 'gren1', 'smg1', 'pistol3', 'smg4', 'ar10', 'ar12'],
    kit: ['fireball', 'frost', 'blink', 'salvo', 'barrier', 'rage', 'meteor'],
    skillMods: { fireball: { dmg: 1.2 }, salvo: { dmg: 1.15 }, meteor: { dmg: 1.25 }, frost: { cd: 0.85 } },
    passive: { id: 'arcane', name: 'Réacteur compact', desc: 'Énergie +60% plus vite et compétences 10% moins chères.', energyRegen: 1.6, skillCost: 0.9 },
    starter: 'smg5',
  },
  archer: {
    name: 'Sniper', role: 'Distance · Mobile', color: '#4fbf5a',
    desc: "Frappe de loin, se déplace vite et vise les points faibles. Les cibles éloignées subissent bien plus de dégâts.",
    mods: { hp: 0.9, atk: 1.1, def: 0.9, crit: 6, cdmg: 0, spd: 6 }, weapons: ['bow', 'sniper1', 'sniper3', 'cross1', 'ar2', 'sniper4', 'dmr1', 'ar8', 'sniper5'],
    kit: ['volley', 'snipe', 'leap', 'frost', 'heal', 'rage', 'rain'],
    skillMods: { volley: { dmg: 1.1 }, snipe: { dmg: 1.15 }, rain: { dmg: 1.2 }, leap: { cd: 0.85 } },
    passive: { id: 'eagle', name: 'Lunette thermique', desc: '+25% de dégâts sur les cibles à plus de 320 de distance.', farDmg: 1.25, farDist: 320 },
    starter: 'ar11',
  },
};
const CLASS_IDS = Object.keys(CLASSES);
const DEFAULT_CLASS = 'adventurer';
// Passage à la version 3D : les anciennes compétences de corps à corps deviennent leur équivalent à distance (le rang est gardé)
const SKILL_REMAP = { adventurer: { smash: 'fan', whirl: 'javelin' }, warrior: { smash: 'grenade', whirl: 'shrapnel', rush: 'recoil', quake: 'bombard' } };
// v1.70 : toutes les armes sont utilisables par toutes les classes, sans bonus ni malus
const WEAPON_AFFINITY = 1.0;
// ---------- Établi : chaque joueur a UNE arme ; on améliore ses composants (v1.73) ----------
const WEAPON_MOD_MAX = 10;
const WEAPON_MODS = {
  dmg:    { name: 'Calibre',          per: 8,   unit: '% de dégâts',         desc: 'Augmente les dégâts de chaque tir.' },
  rof:    { name: 'Cadence de tir',     per: 4,   unit: '% de tirs en plus',   desc: 'Tu tires plus vite.' },
  mag:    { name: 'Chargeur',           per: 12,  unit: '% de munitions',      desc: 'Plus de balles avant de devoir recharger.' },
  reload: { name: 'Rechargement',       per: 6,   unit: '% plus rapide',       desc: 'Le rechargement est plus court.' },
  recoil: { name: 'Recul',              per: 8,   unit: '% de recul en moins', desc: 'Les tirs restent précis quand tu tires en rafale.' },
  range:  { name: 'Portée',             per: 5,   unit: '% de portée',         desc: 'Tes tirs vont plus loin.' },
  crit:   { name: 'Viseur',             per: 1.5, unit: '% de critique',       desc: 'Plus de chances de coup critique.' },
};
const WEAPON_MOD_IDS = Object.keys(WEAPON_MODS);
const weaponModCap = (level) => Math.min(WEAPON_MOD_MAX, 2 + Math.floor(level / 5));
function weaponModCost(rank, level) {
  return { gold: Math.round((40 + level * 8) * Math.pow(1.5, rank)), mat: 2 + 3 * rank };
}
/** Statistiques réelles de l'arme d'un joueur : arme de base + composants améliorés. */
function weaponStats(ty, mods) {
  const w = WEAPONS[ty] || WEAPONS.none;
  const m = (id) => Math.min(WEAPON_MOD_MAX, (mods && mods[id]) | 0);
  const magBase = Math.max(3, Math.min(40, Math.round(5 / w.interval)));
  const mag = Math.max(1, Math.round(magBase * (1 + 0.12 * m('mag'))));
  const reloadBase = 1.3 + 0.03 * magBase;
  const bloomPerShot = (0.010 + 0.02 * Math.min(1, w.mult)) * (1 - 0.08 * m('recoil'));
  return {
    interval: w.interval / (1 + 0.04 * m('rof')),
    magBase, mag,
    reloadBase, reload: reloadBase * (1 - 0.06 * m('reload')),
    bloomPerShot, bloomMax: 0.20 * (1 - 0.06 * m('recoil')),
    rangeMul: 1 + 0.05 * m('range'),
    dmgMul: 1 + 0.08 * m('dmg'),
    crit: 1.5 * m('crit'),
    recoilMul: 1 - 0.08 * m('recoil'),
  };
}
const weaponVisTier = (mods) => Math.min(5, Math.floor(WEAPON_MOD_IDS.reduce((n, k) => n + ((mods && mods[k]) | 0), 0) / 10));

// ---------- Déblocages par niveau (v1.70) ----------
// Niveau requis pour utiliser chaque arme (les armes de départ des classes : niveau 1)
const WEAPON_UNLOCK = {
  pistol4: 1, sg1: 1, smg5: 1, ar11: 1,
  ar12: 12, dmr2: 25, cannon1: 40, sniper5: 55, sniper6: 70,
};
// Niveau requis pour chaque apparence (0 = tenue de la classe)
const SKIN_UNLOCK = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];   // toutes les apparences sont disponibles dès le niveau 1
const SKIN_NAMES = ['', 'Soldat blanc', 'Armure bleue néon', 'Pilote bleu', 'Ombre noire', 'Combinaison noire et bleue', 'Assassin doré', 'Voyageur doré', 'Maître doré', 'Ombre rouge', 'Garçon anime', 'Tenue mystère'];
const CUSTOM_MODEL_UNLOCK = 1;   // import de son propre modèle 3D
const ELEMENT_UNLOCKS = { nature: 10, feu: 20, glace: 30, foudre: 40, terre: 50 };   // niveau requis pour chaque élément
const ELEMENT_UNLOCK = 10;        // premier élément disponible
const ABILITY_UNLOCK = { parry: 3, charge: 8 };   // parade et attaque chargée
const CONSUMABLE_UNLOCK = { adren: 12, plate: 16, ration: 20, drink: 25 };
const TREE_TIER_LEVEL = [1, 8, 16, 26, 40];       // niveau requis pour chaque palier de l'arbre de compétences
function weaponDesc(id) {
  const w = WEAPONS[id];
  if (!w) return '';
  const parts = [];
  parts.push(`${(1 / w.interval).toFixed(1).replace('.', ',')} tir(s) par seconde`);
  if (w.count) parts.push(`${w.count} projectiles par tir`);
  if (w.aoe) parts.push('explosion de zone');
  if (w.pierce) parts.push('traverse les ennemis');
  if (w.farMult) parts.push('+30% de dégâts à longue distance');
  if (w.critBonus) parts.push(`+${w.critBonus}% de critique`);
  return parts.join(' · ');
}
/** Tout ce qu'un joueur de cette classe débloque en passant du niveau « from » (exclu) au niveau « to » (inclus). */
function unlocksBetween(kit, from, to) {
  const out = [];
  const inR = (lv) => lv > from && lv <= to;
  kit.forEach((sk, i) => { if (inR(SLOT_UNLOCK[i]) && i > 0) out.push({ lv: SLOT_UNLOCK[i], k: 'skill', n: sk.name, d: sk.desc + ' Apprends-la avec un point de compétence.' }); });
  for (const id of WEAPON_IDS) {
    if (id === 'none' || id === 'sword') continue;
    if (inR(WEAPON_UNLOCK[id] || 1)) out.push({ lv: WEAPON_UNLOCK[id], k: 'weapon', n: ITEM_TYPES[id].name, d: weaponDesc(id) + '. Peut maintenant être équipée et apparaître en butin.' });
  }
  SKIN_UNLOCK.forEach((lv, i) => { if (i > 0 && inR(lv) && lv > 1) out.push({ lv, k: 'skin', n: SKIN_NAMES[i] || ('Apparence ' + i), d: 'Une nouvelle apparence est disponible dans le menu (Apparence).' }); });
  for (const id of Object.keys(ELEMENT_UNLOCKS)) {
    if (inR(ELEMENT_UNLOCKS[id])) out.push({ lv: ELEMENT_UNLOCKS[id], k: 'element', n: 'Élément ' + ELEMENTS[id].name, d: ELEMENTS[id].desc + ' Choisis-le puis améliore-le dans le magasin (onglet Éléments) : il gagne un nouveau pouvoir aux rangs 10, 25 et 50.' });
  }
  if (inR(ABILITY_UNLOCK.parry)) out.push({ lv: ABILITY_UNLOCK.parry, k: 'ability', n: 'Parade', d: 'Appuie juste avant l\'impact d\'une attaque : le coup est annulé, l\'ennemi est étourdi, tu récupères de l\'énergie et ta prochaine attaque est renforcée.' });
  if (inR(ABILITY_UNLOCK.charge)) out.push({ lv: ABILITY_UNLOCK.charge, k: 'ability', n: 'Attaque chargée', d: 'Maintiens le tir puis relâche : plus tu charges, plus le coup est puissant. À charge complète, il étourdit la cible et ne peut pas être paré.' });
  for (const id of Object.keys(CONSUMABLE_UNLOCK)) {
    if (inR(CONSUMABLE_UNLOCK[id])) out.push({ lv: CONSUMABLE_UNLOCK[id], k: 'ability', n: CONSUMABLES[id].name, d: CONSUMABLES[id].desc + ' À acheter à l\'intendance (touche B).' });
  }
  TREE_TIER_LEVEL.forEach((lv, t) => { if (t > 0 && inR(lv)) out.push({ lv, k: 'ability', n: 'Arbre de compétences : palier ' + (t + 1), d: 'Les talents du palier ' + (t + 1) + ' de l\'arbre de compétences sont accessibles (il faut aussi avoir dépensé assez de points dans la branche).' }); });
  if (inR(5)) out.push({ lv: 5, k: 'feature', n: 'Combat entre joueurs', d: 'À partir du niveau 5, les autres joueurs peuvent t\'attaquer et tu peux les attaquer (PvP).' });
  return out.sort((a, b) => a.lv - b.lv);
}

for (const c of Object.values(CLASSES)) c.weapons = Object.keys(WEAPON_UNLOCK);
/** Prix pour changer de classe (le premier changement est gratuit). */
function classChangeCost(level) { return 500 + 120 * level; }

const MAX_SKILL_RANK = 200;
// Évolution des pouvoirs : aux rangs 1, 10, 30, 60 et 100 le pouvoir change de palier (effets plus puissants et plus beaux).
const SKILL_TIERS = [1, 10, 30, 60, 100];
const TIER_NAMES = ['Standard', 'Amélioré', 'Élite', 'Maître', 'Légendaire'];
const skillTier = (rank) => { let t = 1; for (let i = 0; i < SKILL_TIERS.length; i++) if (rank >= SKILL_TIERS[i]) t = i + 1; return t; };
const skillRankMult = (rank) => 1 + 0.1 * (Math.max(1, rank) - 1);

// ---------- Esquive ----------
const DODGE = { cost: 25, cd: 0.9, dist: 240, dur: 0.18, invuln: 0.38 };
const POTION = { pct: 0.4, cd: 8 };
// Objets consommables : touche, effet et temps de recharge propres à chacun (prix selon le niveau)
const CONSUMABLES = {
  adren:  { name: "Injection d'adrénaline", col: 'adren',  cd: 30, dur: 12, atk: 0.35, price: (L) => 30 + 8 * L, desc: '+35 % de dégâts et plus de vitesse pendant 12 s.' },
  plate:  { name: 'Plaque de blindage',     col: 'plates', cd: 30, dur: 15, pct: 0.3,  price: (L) => 25 + 7 * L, desc: 'Bouclier de 30 % de vos PV max pendant 15 s.' },
  ration: { name: 'Ration de combat',       col: 'rations', cd: 25, dur: 10, regen: 0.03, price: (L) => 20 + 5 * L, desc: 'Régénère 3 % de vos PV max par seconde pendant 10 s.' },
  drink:  { name: 'Boisson énergétique',    col: 'drinks', cd: 20, price: (L) => 15 + 4 * L, desc: 'Recharge toute votre énergie d\'un coup.' },
};
const CONSUMABLE_IDS = Object.keys(CONSUMABLES);

// ---------- Compétences d'adresse (skill) ----------
// Parade : on appuie JUSTE avant l'impact. Réussie = coup annulé, ennemi étourdi, énergie rendue, contre-attaque renforcée.
const PARRY = {
  cost: 10, window: 0.32, cd: 0.9, successCd: 0.25, arc: 220,
  grace: 0.45,            // invulnérabilité brève après une parade réussie (volées de projectiles)
  energy: 22,             // énergie rendue en cas de réussite
  riposte: 2.5, riposteMult: 1.6, // la prochaine attaque est renforcée
  stun: { normal: 2.0, elite: 1.4, boss: 0.9, player: 0.7 },
  stunDmg: 1.35,          // un monstre étourdi subit +35% de dégâts
  bossImmunity: 4,        // un boss ne peut pas être étourdi en boucle
  reflectMult: 1.4,       // projectile renvoyé à l'expéditeur
  moveMult: 0.5,
};
// Combo : 3 coups enchaînés, le 3e est un coup final. Chaque coup réussi allonge la série (bonus de dégâts plafonné).
const COMBO = {
  steps: 3, grace: 0.55, stepBonus: 0.15, finishMult: 1.8, finishRecover: 1.35, finishRange: 1.2,
  streakStep: 0.01, streakCap: 0.2, kbFinish: 260,
};
// Attaque chargée : maintenir puis relâcher. Ne peut pas être parée. Charge complète = étourdissement.
const CHARGE = {
  min: 0.3, max: 1.1, cost: 20, cd: 1.0, base: 1.4, gain: 2.4, range: 1.3, arcAdd: 25, kb: 380,
  fullStun: 1.0, moveMult: 0.45, holdLimit: 6,
};
/** Seules les attaques « directes » se parent : les grosses zones (séisme, nova, pluie) s'esquivent. */
function parryable(ab) {
  if (!ab || ab.shape === 'zone' || ab.shape === 'summon' || ab.danger) return false;
  if (ab.shape === 'circle' && ab.radius >= 190) return false;
  return true;
}
const PLAYER_RADIUS = 18;
const PLAYER_SPEED = 250;

// ---------- Progression ----------
function xpToNext(level) { return Math.floor(60 * Math.pow(level, 1.7) + 40); }
/** Mode histoire : courbe d'XP plus rapide (les premiers niveaux arrivent en quelques combats). */
function storyXpToNext(level) { return Math.floor(90 + 70 * Math.pow(level, 1.5)); }   // équilibrage : montée de niveau plus lente
function baseStats(level) {
  const L = level - 1;
  return { hp: 100 + 40 * L, atk: 12 + 3.2 * L, def: 4 + 1.6 * L, crit: 5, cdmg: 150 };
}
// ---------- Arbre de compétences : 3 points par niveau gagné, à répartir dans 3 branches ----------
// Chaque nœud a des rangs (max) et un coût par rang. Un nœud profond s'ouvre quand on a dépensé assez de points
// dans le reste de sa branche (voir TREE_GATES). fx : effet PAR RANG, lu dans player.js (recompute).
const STAT_PER_LEVEL = 3;
const TREE_BRANCHES = [
  { id: 'assaut',   name: 'Assaut',   color: '#e0503a', desc: 'Dégâts, critiques, élimination' },
  { id: 'blindage', name: 'Blindage', color: '#7fa05a', desc: 'Vie, défense, survie' },
  { id: 'tactique', name: 'Tactique', color: '#4aa8ff', desc: 'Mobilité, énergie, récupération, butin' },
];
const TREE_GATES = [0, 5, 10, 15, 25];   // points à avoir dépensés dans la branche pour ouvrir chaque palier
const TREE = {
  // --- Assaut ---
  pui: { branch: 'assaut',   tier: 0, max: 60, cost: 1, name: 'Puissance de feu',      desc: '+1,5 attaque par rang',                                fx: { atk: 1.5 } },
  cdm: { branch: 'assaut',   tier: 1, max: 20, cost: 1, name: 'Munitions perforantes', desc: '+2 % de dégâts critiques par rang',                    fx: { cdmg: 2 } },
  fin: { branch: 'assaut',   tier: 2, max: 10, cost: 1, name: 'Élimination',           desc: '+2 % de dégâts sur les cibles sous 30 % de vie, par rang', fx: { execute: 2 } },
  far: { branch: 'assaut',   tier: 3, max: 10, cost: 1, name: 'Tir de précision',      desc: '+2 % de dégâts sur les cibles à plus de 320 de distance, par rang', fx: { farDmg: 0.02 } },
  raf: { branch: 'assaut',   tier: 4, max: 5,  cost: 3, name: 'Tir soutenu',           desc: '+4 % de dégâts sur tout, par rang',                    fx: { dmgPct: 0.04 } },
  // --- Blindage ---
  vit: { branch: 'blindage', tier: 0, max: 60, cost: 1, name: 'Endurance',             desc: '+20 PV par rang',                                      fx: { hp: 20 } },
  rob: { branch: 'blindage', tier: 0, max: 60, cost: 1, name: 'Blindage léger',        desc: '+1 défense par rang',                                  fx: { def: 1 } },
  rgn: { branch: 'blindage', tier: 1, max: 10, cost: 1, name: 'Trousse de secours',    desc: 'Régénère 0,15 % de ta vie par seconde, par rang',      fx: { regen: 0.0015 } },
  thr: { branch: 'blindage', tier: 2, max: 10, cost: 1, name: 'Plaques réactives',     desc: 'Renvoie +2 % des dégâts reçus, par rang',              fx: { thorns: 2 } },
  red: { branch: 'blindage', tier: 3, max: 10, cost: 1, name: 'Gilet lourd',           desc: '-1 % de dégâts subis, par rang',                       fx: { dmgRed: 0.01 } },
  fort:{ branch: 'blindage', tier: 4, max: 5,  cost: 3, name: 'Forteresse',            desc: '+4 % de PV maximum, par rang',                         fx: { hpPct: 0.04 } },
  // --- Tactique ---
  agi: { branch: 'tactique', tier: 0, max: 40, cost: 1, name: 'Mobilité',              desc: '+0,15 % de vitesse par rang',                          fx: { spd: 0.15 } },
  nrg: { branch: 'tactique', tier: 0, max: 15, cost: 1, name: "Batteries d'appoint",   desc: '+3 % de vitesse de recharge de l\'énergie, par rang',  fx: { energyRegen: 0.03 } },
  rel: { branch: 'tactique', tier: 1, max: 10, cost: 1, name: 'Recharge des compétences', desc: '-1,5 % de temps de recharge des compétences, par rang', fx: { haste: 1.5 } },
  log: { branch: 'tactique', tier: 2, max: 10, cost: 1, name: 'Logistique',            desc: '+2 % d\'expérience et +3 % de crédits sur les monstres, par rang', fx: { xp: 0.02, gold: 0.03 } },
  ls:  { branch: 'tactique', tier: 3, max: 10, cost: 1, name: 'Médic embarqué',        desc: 'Te soigne de 0,8 % des dégâts infligés, par rang',     fx: { lifesteal: 0.8 } },
  cmd: { branch: 'tactique', tier: 4, max: 5,  cost: 3, name: 'Commandement',          desc: '-3 % de coût en énergie des compétences, par rang',    fx: { skillCost: 0.03 } },
};
const STAT_IDS = Object.keys(TREE);
const STAT_DEFS = TREE;   // ancien nom, gardé pour les anciens clients (name + desc)
const STAT_MAX = 1e9;     // les anciens comptes gardent leurs points ; le plafond d'un nœud est vérifié à l'achat
function statPointsTotal(level) { return Math.max(0, (level - 1) * STAT_PER_LEVEL); }
/** Points dépensés dans une branche (hors le nœud « except »). */
function branchSpent(alloc, branch, except) {
  let n = 0;
  for (const k of STAT_IDS) if (TREE[k].branch === branch && k !== except) n += (alloc[k] | 0) * TREE[k].cost;
  return n;
}
/** Peut-on acheter un rang de plus ? Renvoie '' si oui, sinon la raison. */
function treeBlock(alloc, id, level = 9999) {
  const nd = TREE[id];
  if (!nd) return 'Nœud inconnu.';
  if (level < TREE_TIER_LEVEL[nd.tier]) return `Ce palier de l'arbre se débloque au niveau ${TREE_TIER_LEVEL[nd.tier]}.`;
  if ((alloc[id] | 0) >= nd.max) return 'Rang maximum atteint.';
  const need = TREE_GATES[nd.tier];
  if (branchSpent(alloc, nd.branch, id) < need) return `Il faut ${need} points dépensés dans la branche ${TREE_BRANCHES.find((b) => b.id === nd.branch).name} pour ouvrir ce palier.`;
  return '';
}
// ---------- Éléments (affinité choisie par le joueur) ----------
const ELEMENTS = {
  nature: { name: 'Biologique', desc: 'Vole des points de vie en proportion des dégâts infligés.', color: 'nature' },
  feu:    { name: 'Incendiaire', desc: 'Enflamme les cibles touchées : brûlure en dégâts par seconde.', color: 'feu' },
  glace:  { name: 'Cryogénique', desc: 'Ralentit les monstres touchés.', color: 'glace' },
  foudre: { name: 'Électrique', desc: 'Chance de décharger un arc électrique sur d\'autres cibles proches.', color: 'foudre' },
  terre:  { name: 'Blindé', desc: 'Réduit tous les dégâts que tu reçois.', color: 'terre' },
};
const ELEMENT_IDS = Object.keys(ELEMENTS);
const ELEMENT_MAX_RANK = 50;
const ELEMENT_MILESTONES = [10, 25, 50];   // rangs qui débloquent un nouveau pouvoir (et coûtent une relique)
const pct = (x) => Math.round(x * 1000) / 10;
/** Effets réels d'un élément selon son rang (1 à 50). Le serveur s'en sert tel quel. */
function elementStats(id, r) {
  r = Math.max(1, Math.min(ELEMENT_MAX_RANK, r | 0 || 1));
  const k = r - 1;
  switch (id) {
    case 'nature': {
      let ls = 0.06 + 0.003 * k; if (r >= 50) ls *= 1.3;
      return { lifesteal: ls, killHeal: r >= 25 ? 0.04 : 0 };
    }
    case 'feu': {
      let b = 0.3 + 0.01 * k; if (r >= 50) b *= 1.4;
      return { burn: b, burnT: 3 + (r >= 10 ? 1 : 0), spread: r >= 25 ? 0.5 : 0, spreadR: 260 };
    }
    case 'glace':
      return { slow: Math.min(0.75, 0.35 + 0.006 * k), slowT: 1.5 + 0.03 * k, freeze: r >= 50 ? 0.2 : (r >= 25 ? 0.1 : 0), bossSlow: r >= 50 };
    case 'foudre':
      return { chain: Math.min(0.65, 0.25 + 0.008 * k), chainMult: 0.6 + 0.005 * k, chains: 1 + (r >= 10 ? 1 : 0) + (r >= 25 ? 1 : 0) + (r >= 50 ? 1 : 0), chainR: 320 };
    case 'terre':
      return { dmgTaken: 1 - Math.min(0.4, 0.12 + 0.0025 * k + (r >= 50 ? 0.04 : 0)), reflect: r >= 50 ? 0.3 : (r >= 25 ? 0.15 : 0) };
  }
  return {};
}
/** Texte des effets au rang donné (affiché dans l'onglet Éléments). */
function elementLines(id, r) {
  const s = elementStats(id, r), L = [];
  if (id === 'nature') { L.push(`Vol de vie : ${pct(s.lifesteal)} % des dégâts`); if (s.killHeal) L.push(`Un monstre tué te rend ${pct(s.killHeal)} % de tes PV max`); }
  if (id === 'feu') { L.push(`Brûlure : ${pct(s.burn)} % des dégâts par seconde pendant ${s.burnT} s`); if (s.spread) L.push(`La brûlure se propage aux monstres proches (${pct(s.spread)} %)`); }
  if (id === 'glace') { L.push(`Ralentit de ${pct(s.slow)} % pendant ${s.slowT.toFixed(1)} s`); if (s.freeze) L.push(`${pct(s.freeze)} % de chances de geler la cible 1 s`); if (s.bossSlow) L.push('Ralentit aussi les boss (moitié moins)'); }
  if (id === 'foudre') L.push(`${pct(s.chain)} % de chances de foudroyer jusqu'à ${s.chains} cible${s.chains > 1 ? 's' : ''} proches (${pct(s.chainMult)} % des dégâts)`);
  if (id === 'terre') { L.push(`Dégâts reçus réduits de ${pct(1 - s.dmgTaken)} %`); if (s.reflect) L.push(`Renvoie ${pct(s.reflect)} % des dégâts subis aux monstres`); }
  return L;
}
/** Coût pour passer de r à r+1. */
function elementUpCost(r) {
  return { gold: Math.floor(150 * Math.pow(r, 1.5)), crystals: 1 + Math.floor(r / 4), relics: ELEMENT_MILESTONES.includes(r + 1) ? 1 : 0 };
}
function elementPrice(level) { return 100 + 40 * level; }   // changer d'élément actif (le premier choix est gratuit)
function respecPrice(level) { return 50 + 25 * level; }
function potionPrice(level) { return 20 + 6 * level; }
function stonePrice(level) { return 40 + 9 * level; }
function materialsPrice10(level) { return 60 + 12 * level; }

// ---------- Monstres ----------
// tier : normal / elite / boss.  Les stats dépendent du niveau (voir monsterStats).
const MONSTERS = {
  slime: {
    name: 'Boue toxique', tier: 'normal', weight: 30, hpM: 1.0, atkM: 1.0, defM: 0.5, speed: 95, r: 24, aggro: 330,
    xpM: 1, goldM: 1, drop: 0.05, maxRar: 3,
    abilities: [{ id: 'splat', shape: 'circle', radius: 64, range: 56, wind: 0.55, rec: 0.5, cd: 1.6, mult: 1.0 }],
  },
  goblin: {
    name: 'Mercenaire', tier: 'normal', weight: 25, hpM: 0.9, atkM: 1.0, defM: 0.7, speed: 175, r: 20, aggro: 400,
    xpM: 1.1, goldM: 1.2, drop: 0.055, maxRar: 3,
    abilities: [
      { id: 'stab',  shape: 'cone', range: 64, arc: 80, wind: 0.4, rec: 0.4, cd: 1.1, mult: 1.0 },
      { id: 'throw', shape: 'proj', range: 400, minRange: 170, wind: 0.55, rec: 0.5, cd: 3.5, mult: 0.8, speed: 540, pr: 'dagger' },
    ],
  },
  skeleton: {
    name: 'Soldat zombie', tier: 'normal', weight: 20, hpM: 1.1, atkM: 1.1, defM: 0.9, speed: 140, r: 21, aggro: 450, keep: [230, 380],
    xpM: 1.3, goldM: 1.3, drop: 0.06, maxRar: 3,
    abilities: [
      { id: 'slash', shape: 'cone', range: 64, arc: 90, wind: 0.45, rec: 0.4, cd: 1.4, mult: 1.0 },
      { id: 'arrow', shape: 'proj', range: 540, minRange: 120, wind: 0.7, rec: 0.4, cd: 2.2, mult: 1.0, speed: 720, pr: 'arrow' },
    ],
  },
  wolf: {
    name: 'Chien de guerre', tier: 'normal', weight: 18, hpM: 1.0, atkM: 1.2, defM: 0.6, speed: 235, r: 22, aggro: 480,
    xpM: 1.4, goldM: 1.1, drop: 0.055, maxRar: 3,
    abilities: [
      { id: 'bite',  shape: 'cone', range: 60, arc: 90, wind: 0.3, rec: 0.3, cd: 1.0, mult: 1.0 },
      { id: 'lunge', shape: 'lunge', range: 360, minRange: 150, wind: 0.6, rec: 0.7, cd: 5, mult: 1.7, dist: 310, dur: 0.24 },
    ],
  },
  golem: {
    name: 'Robot de siège', tier: 'elite', weight: 5, hpM: 5.5, atkM: 1.6, defM: 2.2, speed: 85, r: 46, aggro: 450,
    xpM: 6, goldM: 5, drop: 0.22, maxRar: 5, bias: 1.15, crystal: 0.2, stone: 0.3,
    abilities: [
      { id: 'smash', shape: 'cone', range: 115, arc: 100, wind: 0.8, rec: 0.6, cd: 2.0, mult: 1.2 },
      { id: 'slam',  shape: 'circle', radius: 195, range: 170, wind: 1.1, rec: 0.8, cd: 6, mult: 2.0 },
    ],
  },
  dragon: {
    name: 'Drone lourd', tier: 'elite', weight: 1.2, hpM: 11, atkM: 2.0, defM: 1.8, speed: 150, r: 58, aggro: 560,
    xpM: 14, goldM: 10, drop: 0.4, maxRar: 6, bias: 1.2, crystal: 0.6, stone: 0.5,
    abilities: [
      { id: 'tail',     shape: 'circle', radius: 150, range: 140, wind: 0.5, rec: 0.4, cd: 3, mult: 1.3 },
      { id: 'breath',   shape: 'cone', range: 410, arc: 64, minRange: 110, wind: 1.0, rec: 0.8, cd: 7, mult: 2.2 },
      { id: 'fireball', shape: 'proj', range: 720, minRange: 230, wind: 0.8, rec: 0.5, cd: 5, mult: 1.6, speed: 540, aoe: 115, pr: 'fireball' },
    ],
  },
  // ---------- Boss légendaires ----------
  goblin_king: {
    name: 'Grakh, Chef de milice', tier: 'boss', base: 'goblin', hpM: 21, atkM: 2.0, defM: 1.5, speed: 190, r: 54, aggro: 1400,
    xpM: 30, goldM: 40, drop: 1, maxRar: 7, bias: 1.0, crystal: 1, stone: 1, relic: 0.6,
    abilities: [
      { id: 'stab',   shape: 'cone', range: 100, arc: 110, wind: 0.5, rec: 0.4, cd: 1.5, mult: 1.0 },
      { id: 'charge', shape: 'lunge', range: 620, minRange: 220, wind: 0.8, rec: 0.9, cd: 7, mult: 2.0, dist: 540, dur: 0.38 },
      { id: 'quake',  shape: 'circle', radius: 270, range: 230, wind: 1.0, rec: 0.7, cd: 8, mult: 1.8 },
      { id: 'summon', shape: 'summon', range: 900, minion: 'goblin', count: 3, wind: 1.0, rec: 0.6, cd: 16, mult: 0 },
    ],
  },
  lich: {
    name: 'Mortharion, Général zombie', tier: 'boss', base: 'skeleton', hpM: 24, atkM: 2.1, defM: 1.3, speed: 150, r: 46, aggro: 1400, keep: [260, 420],
    xpM: 35, goldM: 45, drop: 1, maxRar: 7, bias: 1.0, crystal: 1, stone: 1, relic: 0.7,
    abilities: [
      { id: 'bolt',   shape: 'proj', range: 700, minRange: 0, wind: 0.5, rec: 0.3, cd: 1.8, mult: 1.2, speed: 620, aoe: 85, pr: 'shadow' },
      { id: 'volley', shape: 'proj', range: 650, minRange: 0, wind: 0.9, rec: 0.5, cd: 6, mult: 1.0, speed: 560, count: 5, spread: 56, pr: 'shadow' },
      { id: 'nova',   shape: 'circle', radius: 340, range: 330, wind: 1.3, rec: 0.7, cd: 9, mult: 2.3 },
      { id: 'rain',   shape: 'zone', range: 800, minRange: 0, radius: 120, count: 4, scatter: 200, wind: 1.2, rec: 0.6, cd: 11, mult: 1.8 },
      { id: 'summon', shape: 'summon', range: 900, minion: 'skeleton', count: 3, wind: 1.0, rec: 0.6, cd: 18, mult: 0 },
    ],
  },
  titan: {
    name: 'Gorund, Titan blindé', tier: 'boss', base: 'golem', hpM: 36, atkM: 2.3, defM: 3.0, speed: 105, r: 80, aggro: 1400,
    xpM: 45, goldM: 55, drop: 1, maxRar: 7, bias: 1.05, crystal: 1, stone: 1, relic: 0.8,
    abilities: [
      { id: 'smash',   shape: 'cone', range: 170, arc: 120, wind: 0.8, rec: 0.6, cd: 2.2, mult: 1.2 },
      { id: 'slam',    shape: 'circle', radius: 330, range: 260, wind: 1.3, rec: 0.9, cd: 7, mult: 2.2 },
      { id: 'boulder', shape: 'proj', range: 850, minRange: 260, wind: 1.0, rec: 0.6, cd: 6, mult: 1.7, speed: 480, aoe: 150, pr: 'boulder' },
    ],
  },
  oni: {
    name: 'Kurogane, Oni de fer', tier: 'boss', base: 'titan', hpM: 40, atkM: 2.4, defM: 2.6, speed: 150, r: 74, aggro: 1400,
    xpM: 55, goldM: 65, drop: 1, maxRar: 7, bias: 1.08, crystal: 1, stone: 1, relic: 0.9,
    abilities: [
      { id: 'club',   shape: 'cone', range: 165, arc: 110, wind: 0.8, rec: 0.6, cd: 2.0, mult: 1.3 },
      { id: 'rush',   shape: 'lunge', range: 640, minRange: 240, wind: 0.9, rec: 0.9, cd: 8, mult: 2.1, dist: 560, dur: 0.4 },
      { id: 'stomp',  shape: 'circle', radius: 320, range: 250, wind: 1.2, rec: 0.8, cd: 7, mult: 2.2 },
      { id: 'rocks',  shape: 'proj', range: 820, minRange: 250, wind: 1.0, rec: 0.6, cd: 6, mult: 1.6, speed: 500, aoe: 140, count: 3, spread: 30, pr: 'boulder' },
    ],
  },
  kitsune: {
    name: 'Tamamo, Renarde spectrale', tier: 'boss', base: 'lich', hpM: 34, atkM: 2.3, defM: 1.5, speed: 185, r: 58, aggro: 1500,
    xpM: 55, goldM: 65, drop: 1, maxRar: 7, bias: 1.08, crystal: 1, stone: 1, relic: 0.9,
    abilities: [
      { id: 'claw',   shape: 'cone', range: 110, arc: 100, wind: 0.4, rec: 0.3, cd: 1.6, mult: 1.1 },
      { id: 'dash',   shape: 'lunge', range: 600, minRange: 200, wind: 0.6, rec: 0.7, cd: 6, mult: 1.8, dist: 520, dur: 0.28 },
      { id: 'foxfire', shape: 'proj', range: 760, minRange: 0, wind: 0.7, rec: 0.4, cd: 4, mult: 1.2, speed: 600, aoe: 95, count: 5, spread: 60, pr: 'fireball' },
      { id: 'flames', shape: 'zone', range: 850, minRange: 0, radius: 125, count: 5, scatter: 240, wind: 1.2, rec: 0.6, cd: 11, mult: 1.9 },
      { id: 'summon', shape: 'summon', range: 900, minion: 'wolf', count: 3, wind: 1.0, rec: 0.6, cd: 18, mult: 0 },
    ],
  },
  ancient_dragon: {
    name: 'Vyrnax, Drone Alpha', tier: 'boss', base: 'dragon', hpM: 47, atkM: 2.5, defM: 2.2, speed: 175, r: 84, aggro: 1500,
    xpM: 60, goldM: 70, drop: 1, maxRar: 7, bias: 1.1, crystal: 1, stone: 1, relic: 1,
    abilities: [
      { id: 'tail',     shape: 'circle', radius: 190, range: 170, wind: 0.5, rec: 0.4, cd: 3, mult: 1.3 },
      { id: 'breath',   shape: 'cone', range: 560, arc: 78, minRange: 130, wind: 1.1, rec: 0.8, cd: 7, mult: 2.4 },
      { id: 'fireball', shape: 'proj', range: 800, minRange: 260, wind: 0.8, rec: 0.5, cd: 5, mult: 1.7, speed: 560, aoe: 125, count: 3, spread: 36, pr: 'fireball' },
      { id: 'meteors',  shape: 'zone', range: 900, minRange: 0, radius: 135, count: 5, scatter: 260, wind: 1.3, rec: 0.7, cd: 12, mult: 2.0 },
    ],
  },
  // ---------- v1.51 : monstres des zones 4 à 6 (plus d'anciens monstres dans les nouvelles zones) ----------
  sniper: {
    name: "Tireur d'élite", tier: 'normal', weight: 22, hpM: 0.75, atkM: 1.5, defM: 0.6, speed: 150, r: 21, aggro: 720, keep: [380, 560],
    xpM: 1.7, goldM: 1.5, drop: 0.06, maxRar: 4,
    abilities: [
      { id: 'shot',  shape: 'proj', range: 780, minRange: 160, wind: 1.0, rec: 0.6, cd: 2.6, mult: 1.9, speed: 1100, pr: 'arrow' },
      { id: 'pistol', shape: 'cone', range: 62, arc: 80, wind: 0.35, rec: 0.35, cd: 1.1, mult: 0.8 },
    ],
  },
  charger: {
    name: 'Mutant enragé', tier: 'normal', weight: 22, hpM: 1.5, atkM: 1.3, defM: 0.8, speed: 270, r: 24, aggro: 520,
    xpM: 1.8, goldM: 1.4, drop: 0.06, maxRar: 4,
    abilities: [
      { id: 'claw',  shape: 'cone', range: 66, arc: 100, wind: 0.3, rec: 0.3, cd: 0.9, mult: 1.0 },
      { id: 'rush',  shape: 'lunge', range: 460, minRange: 180, wind: 0.5, rec: 0.7, cd: 4.5, mult: 2.0, dist: 420, dur: 0.26 },
    ],
  },
  bomber: {
    name: 'Robot kamikaze', tier: 'normal', weight: 16, hpM: 0.85, atkM: 1.5, defM: 0.9, speed: 215, r: 26, aggro: 500,
    xpM: 1.9, goldM: 1.5, drop: 0.06, maxRar: 4,
    abilities: [
      { id: 'blast', shape: 'circle', radius: 175, range: 120, wind: 1.0, rec: 0.6, cd: 4, mult: 2.6 },
    ],
  },
  commando: {
    name: 'Commando fantôme', tier: 'normal', weight: 24, hpM: 1.25, atkM: 1.5, defM: 1.1, speed: 225, r: 22, aggro: 600, keep: [200, 380],
    xpM: 2.2, goldM: 1.7, drop: 0.065, maxRar: 5,
    abilities: [
      { id: 'slash', shape: 'cone', range: 72, arc: 90, wind: 0.3, rec: 0.3, cd: 1.0, mult: 1.0 },
      { id: 'burst', shape: 'proj', range: 540, minRange: 100, wind: 0.6, rec: 0.4, cd: 3.2, mult: 0.9, speed: 820, count: 3, spread: 20, pr: 'arrow' },
    ],
  },
  tank: {
    name: "Char d'assaut", tier: 'elite', weight: 5, hpM: 7, atkM: 1.8, defM: 2.8, speed: 95, r: 54, aggro: 620,
    xpM: 9, goldM: 7, drop: 0.3, maxRar: 6, bias: 1.15, crystal: 0.35, stone: 0.4,
    abilities: [
      { id: 'cannon', shape: 'proj', range: 780, minRange: 200, wind: 1.0, rec: 0.6, cd: 4.5, mult: 1.8, speed: 520, aoe: 130, pr: 'boulder' },
      { id: 'crush',  shape: 'circle', radius: 175, range: 150, wind: 0.9, rec: 0.7, cd: 5, mult: 1.8 },
    ],
  },
  spectre: {
    name: 'Cyber-spectre', tier: 'elite', weight: 4, hpM: 6, atkM: 2.2, defM: 1.6, speed: 200, r: 36, aggro: 700,
    xpM: 12, goldM: 9, drop: 0.35, maxRar: 7, bias: 1.2, crystal: 0.5, stone: 0.5,
    abilities: [
      { id: 'beam',  shape: 'cone', range: 480, arc: 40, minRange: 80, wind: 0.8, rec: 0.6, cd: 3, mult: 2.2 },
      { id: 'pulse', shape: 'circle', radius: 235, range: 200, wind: 1.0, rec: 0.7, cd: 7, mult: 2.2 },
    ],
  },
  colosse: {
    name: 'Colosse blindé', tier: 'elite', weight: 3, hpM: 12, atkM: 2.4, defM: 3.2, speed: 90, r: 66, aggro: 640,
    xpM: 16, goldM: 12, drop: 0.45, maxRar: 7, bias: 1.25, crystal: 0.7, stone: 0.6,
    abilities: [
      { id: 'smash',   shape: 'cone', range: 140, arc: 110, wind: 0.8, rec: 0.6, cd: 2.0, mult: 1.3 },
      { id: 'slam',    shape: 'circle', radius: 270, range: 220, wind: 1.2, rec: 0.8, cd: 6, mult: 2.4 },
      { id: 'rockets', shape: 'proj', range: 720, minRange: 200, wind: 0.9, rec: 0.5, cd: 6, mult: 1.2, speed: 560, aoe: 100, count: 4, spread: 40, pr: 'fireball' },
    ],
  },
  // ---------- Boss de zone (un par zone, toujours au même endroit, réapparaissent après leur défaite) ----------
  zb_sergent: {
    name: 'Sergent Rouille', tier: 'boss', zoneBoss: true, zone: 1, base: 'goblin', hpM: 14, atkM: 1.8, defM: 1.3, speed: 185, r: 44, aggro: 900,
    xpM: 14, goldM: 16, drop: 1, maxRar: 5, bias: 1.0, crystal: 1, stone: 1, relic: 0.15,
    abilities: [
      { id: 'stab',   shape: 'cone', range: 90, arc: 110, wind: 0.5, rec: 0.4, cd: 1.5, mult: 1.0 },
      { id: 'charge', shape: 'lunge', range: 560, minRange: 200, wind: 0.8, rec: 0.9, cd: 7, mult: 1.9, dist: 480, dur: 0.36 },
      { id: 'summon', shape: 'summon', range: 800, minion: 'goblin', count: 2, wind: 1.0, rec: 0.6, cd: 16, mult: 0 },
    ],
  },
  zb_capitaine: {
    name: 'Capitaine Vipère', tier: 'boss', zoneBoss: true, zone: 2, base: 'sniper', hpM: 16, atkM: 2.0, defM: 1.2, speed: 170, r: 40, aggro: 1100, keep: [320, 520],
    xpM: 22, goldM: 24, drop: 1, maxRar: 6, bias: 1.0, crystal: 1, stone: 1, relic: 0.25,
    abilities: [
      { id: 'shot',   shape: 'proj', range: 900, minRange: 0, wind: 0.8, rec: 0.4, cd: 2.0, mult: 1.6, speed: 1000, pr: 'arrow' },
      { id: 'volley', shape: 'proj', range: 780, minRange: 0, wind: 0.9, rec: 0.5, cd: 6, mult: 1.0, speed: 800, count: 5, spread: 48, pr: 'arrow' },
      { id: 'rain',   shape: 'zone', range: 800, minRange: 0, radius: 110, count: 4, scatter: 180, wind: 1.2, rec: 0.6, cd: 11, mult: 1.6 },
    ],
  },
  zb_colonel: {
    name: 'Colonel Marteau', tier: 'boss', zoneBoss: true, zone: 3, base: 'tank', hpM: 22, atkM: 2.2, defM: 2.4, speed: 120, r: 70, aggro: 1100,
    xpM: 32, goldM: 34, drop: 1, maxRar: 6, bias: 1.05, crystal: 1, stone: 1, relic: 0.35,
    abilities: [
      { id: 'smash',   shape: 'cone', range: 150, arc: 120, wind: 0.8, rec: 0.6, cd: 2.2, mult: 1.2 },
      { id: 'slam',    shape: 'circle', radius: 300, range: 240, wind: 1.2, rec: 0.9, cd: 7, mult: 2.2 },
      { id: 'cannon',  shape: 'proj', range: 850, minRange: 240, wind: 1.0, rec: 0.6, cd: 5, mult: 1.7, speed: 500, aoe: 140, pr: 'boulder' },
      { id: 'summon',  shape: 'summon', range: 900, minion: 'charger', count: 2, wind: 1.0, rec: 0.6, cd: 17, mult: 0 },
    ],
  },
  zb_general: {
    name: 'Général Spectre', tier: 'boss', zoneBoss: true, zone: 4, base: 'spectre', hpM: 28, atkM: 2.4, defM: 1.8, speed: 190, r: 52, aggro: 1200,
    xpM: 45, goldM: 48, drop: 1, maxRar: 7, bias: 1.1, crystal: 1, stone: 1, relic: 0.5,
    abilities: [
      { id: 'beam',   shape: 'cone', range: 560, arc: 44, minRange: 0, wind: 0.8, rec: 0.5, cd: 3, mult: 2.2 },
      { id: 'pulse',  shape: 'circle', radius: 290, range: 260, wind: 1.1, rec: 0.7, cd: 7, mult: 2.4 },
      { id: 'meteors', shape: 'zone', range: 900, minRange: 0, radius: 130, count: 5, scatter: 240, wind: 1.3, rec: 0.7, cd: 11, mult: 2.0 },
      { id: 'summon', shape: 'summon', range: 900, minion: 'commando', count: 3, wind: 1.0, rec: 0.6, cd: 16, mult: 0 },
    ],
  },
  zb_empereur: {
    name: 'Empereur du Néant', tier: 'boss', zoneBoss: true, zone: 5, base: 'colosse', hpM: 40, atkM: 2.7, defM: 3.0, speed: 150, r: 96, aggro: 1300,
    xpM: 80, goldM: 90, drop: 1, maxRar: 7, bias: 1.15, crystal: 1, stone: 1, relic: 1,
    abilities: [
      { id: 'smash',   shape: 'cone', range: 190, arc: 130, wind: 0.8, rec: 0.6, cd: 2.2, mult: 1.3 },
      { id: 'slam',    shape: 'circle', radius: 360, range: 290, wind: 1.3, rec: 0.9, cd: 7, mult: 2.4 },
      { id: 'rockets', shape: 'proj', range: 900, minRange: 220, wind: 0.9, rec: 0.5, cd: 5, mult: 1.4, speed: 600, aoe: 115, count: 5, spread: 50, pr: 'fireball' },
      { id: 'meteors', shape: 'zone', range: 950, minRange: 0, radius: 140, count: 6, scatter: 280, wind: 1.3, rec: 0.7, cd: 10, mult: 2.2 },
      { id: 'summon',  shape: 'summon', range: 900, minion: 'spectre', count: 2, wind: 1.0, rec: 0.6, cd: 20, mult: 0 },
    ],
  },
  // ===================== MODE HISTOIRE (chapitre 1 : la Porte de l'Ombre) =====================
  // Monstres réservés au mode histoire (story: true -> jamais dans les arènes). « danger » = attaque rouge :
  // préparation très courte et impossible à parer, il faut l'esquiver au bon moment.
  s_grunt: {
    name: "Soldat de l'Ombre", tier: 'normal', story: true, hpM: 0.4, atkM: 0.9, defM: 0.6, speed: 185, r: 20, aggro: 2000,
    xpM: 1, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'cut',   shape: 'cone', range: 70, arc: 90, wind: 0.5, rec: 0.3, cd: 3.0, mult: 0.9, then: 'cut2' },
      { id: 'cut2',  shape: 'cone', range: 78, arc: 110, wind: 0.45, rec: 0.9, cd: 3.0, mult: 1.0, chainOnly: true },
      { id: 'rush',  shape: 'lunge', range: 330, minRange: 150, wind: 0.65, rec: 0.6, cd: 5, mult: 1.3, dist: 260, dur: 0.24 },
      { id: 'overhead', shape: 'cone', range: 85, arc: 70, wind: 0.95, rec: 0.7, cd: 7, mult: 1.9 },
    ],
  },
  s_archer: {
    name: 'Archer spectral', tier: 'normal', story: true, hpM: 0.3, atkM: 0.85, defM: 0.5, speed: 160, r: 19, aggro: 2000, keep: [260, 420],
    xpM: 1.1, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'volley', shape: 'proj', range: 620, minRange: 120, wind: 0.75, rec: 0.5, cd: 2.4, mult: 0.8, speed: 640, pr: 'arrow', count: 3, spread: 18 },
      { id: 'kick',   shape: 'cone', range: 60, arc: 100, wind: 0.45, rec: 0.4, cd: 2.0, mult: 0.7 },
    ],
  },
  s_assassin: {
    name: 'Lame furtive', tier: 'normal', story: true, hpM: 0.35, atkM: 1.15, defM: 0.6, speed: 230, r: 19, aggro: 2000,
    xpM: 1.3, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'flurry', shape: 'cone', range: 66, arc: 80, wind: 0.36, rec: 0.2, cd: 2.4, mult: 0.85, then: 'flurry2' },
      { id: 'flurry2', shape: 'cone', range: 70, arc: 90, wind: 0.32, rec: 0.3, cd: 2.4, mult: 0.85, then: 'retreat', chainOnly: true },
      { id: 'retreat', shape: 'circle', radius: 90, range: 90, wind: 0.34, rec: 0.9, cd: 2.4, mult: 0.7, chainOnly: true },
      { id: 'blink',  shape: 'lunge', range: 380, minRange: 120, wind: 0.32, rec: 0.7, cd: 4.5, mult: 1.6, dist: 320, dur: 0.16, danger: true },
      { id: 'cross',  shape: 'circle', radius: 120, range: 90, wind: 0.5, rec: 0.6, cd: 5.5, mult: 1.2 },
    ],
  },
  s_brute: {
    name: 'Brute cuirassée', tier: 'elite', story: true, hpM: 0.9, atkM: 1.4, defM: 1.4, speed: 120, r: 34, aggro: 2000,
    xpM: 3, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'smash', shape: 'cone', range: 100, arc: 120, wind: 0.8, rec: 0.5, cd: 4, mult: 1.6, then: 'backhand' },
      { id: 'backhand', shape: 'cone', range: 110, arc: 150, wind: 0.55, rec: 1.0, cd: 4, mult: 1.3, chainOnly: true },
      { id: 'quake', shape: 'circle', radius: 170, range: 120, wind: 0.62, rec: 0.9, cd: 6, mult: 1.9, danger: true },
      { id: 'charge', shape: 'lunge', range: 420, minRange: 180, wind: 0.9, rec: 1.0, cd: 7, mult: 1.8, dist: 380, dur: 0.4 },
    ],
  },
  s_knight: {
    name: 'Chevalier de la Porte', tier: 'elite', story: true, hpM: 1.2, atkM: 1.5, defM: 1.6, speed: 175, r: 28, aggro: 2000,
    xpM: 4, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'combo',  shape: 'cone', range: 90, arc: 110, wind: 0.5, rec: 0.25, cd: 3.2, mult: 1.1, then: 'combo2' },
      { id: 'combo2', shape: 'cone', range: 95, arc: 120, wind: 0.4, rec: 0.25, cd: 3.2, mult: 1.2, then: 'finish', chainOnly: true },
      { id: 'finish', shape: 'lunge', range: 300, minRange: 0, wind: 0.5, rec: 0.9, cd: 3.2, mult: 1.7, dist: 220, dur: 0.18, danger: true, chainOnly: true },
      { id: 'thrust', shape: 'lunge', range: 400, minRange: 140, wind: 0.42, rec: 0.6, cd: 4.5, mult: 1.7, dist: 340, dur: 0.2, danger: true },
      { id: 'ring',   shape: 'circle', radius: 150, range: 110, wind: 0.85, rec: 0.8, cd: 7, mult: 1.6 },
    ],
  },
  s_boss: {
    name: 'Kurogane, Gardien de la Porte', tier: 'boss', story: true, hpM: 12, atkM: 1.7, defM: 1.8, speed: 185, r: 46, aggro: 3000,
    xpM: 14, goldM: 0, drop: 0, maxRar: 0,
    // phase 1
    abilities: [
      { id: 'cleave', shape: 'cone', range: 120, arc: 130, wind: 0.6, rec: 0.3, cd: 2.6, mult: 1.3, then: 'cleave2' },
      { id: 'cleave2', shape: 'cone', range: 125, arc: 150, wind: 0.5, rec: 0.7, cd: 2.6, mult: 1.4, chainOnly: true },
      { id: 'dash',   shape: 'lunge', range: 500, minRange: 160, wind: 0.6, rec: 0.9, cd: 5, mult: 1.7, dist: 420, dur: 0.26, then: 'cleave2' },
      { id: 'wave',   shape: 'proj', range: 700, minRange: 200, wind: 0.8, rec: 0.6, cd: 6, mult: 1.1, speed: 600, pr: 'shadow', count: 5, spread: 50 },
    ],
    phases: [
      { at: 0.6, name: 'Phase 2 : la Porte s\'ouvre', speed: 1.12, abilities: [
        { id: 'cleave', shape: 'cone', range: 125, arc: 140, wind: 0.52, rec: 0.25, cd: 2.2, mult: 1.4, then: 'cleave2' },
        { id: 'cleave2', shape: 'cone', range: 130, arc: 160, wind: 0.42, rec: 0.25, cd: 2.2, mult: 1.4, then: 'cleave3', chainOnly: true },
        { id: 'cleave3', shape: 'circle', radius: 170, range: 140, wind: 0.5, rec: 0.8, cd: 2.2, mult: 1.5, chainOnly: true },
        { id: 'dash',   shape: 'lunge', range: 520, minRange: 160, wind: 0.45, rec: 0.8, cd: 4, mult: 1.8, dist: 460, dur: 0.24, danger: true, then: 'cleave2' },
        { id: 'rain',   shape: 'zone', range: 900, radius: 110, count: 5, scatter: 260, wind: 1.1, rec: 0.6, cd: 7, mult: 1.6 },
        { id: 'call',   shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 14, minion: 's_grunt', count: 2 },
      ] },
      { at: 0.3, name: 'Phase 3 : fureur du Gardien', speed: 1.25, enrage: true, abilities: [
        { id: 'cleave', shape: 'cone', range: 130, arc: 160, wind: 0.42, rec: 0.2, cd: 1.8, mult: 1.5, then: 'cleave2' },
        { id: 'cleave2', shape: 'cone', range: 135, arc: 170, wind: 0.36, rec: 0.2, cd: 1.8, mult: 1.5, then: 'cleave3', chainOnly: true },
        { id: 'cleave3', shape: 'circle', radius: 190, range: 150, wind: 0.42, rec: 0.7, cd: 1.8, mult: 1.6, chainOnly: true },
        { id: 'dash',   shape: 'lunge', range: 560, minRange: 140, wind: 0.36, rec: 0.7, cd: 3, mult: 1.9, dist: 480, dur: 0.22, danger: true, then: 'cleave2' },
        { id: 'nova',   shape: 'circle', radius: 280, range: 220, wind: 0.75, rec: 1.0, cd: 8, mult: 2.2, danger: true },
        { id: 'fan',    shape: 'proj', range: 760, minRange: 180, wind: 0.6, rec: 0.5, cd: 5, mult: 1.2, speed: 680, pr: 'shadow', count: 9, spread: 110 },
      ] },
    ],
  },
  s_kitsune: {
    name: 'Kitsune aux Neuf Queues', tier: 'boss', story: true, hpM: 1.1, atkM: 1.3, defM: 1.2, speed: 240, r: 60, aggro: 3000,
    xpM: 8, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'claw',  shape: 'cone', range: 150, arc: 120, wind: 0.5, rec: 0.4, cd: 1.5, mult: 1.2 },
      { id: 'pounce', shape: 'lunge', range: 600, minRange: 180, wind: 0.5, rec: 0.6, cd: 4.5, mult: 1.6, dist: 520, dur: 0.24 },
      { id: 'fire',  shape: 'proj', range: 800, minRange: 220, wind: 0.7, rec: 0.5, cd: 5.5, mult: 1.0, speed: 620, pr: 'shadow', count: 5, spread: 60 },
    ],
    phases: [
      { at: 0.5, name: 'Les neuf queues se déploient', speed: 1.2, enrage: true, abilities: [
        { id: 'claw',  shape: 'cone', range: 155, arc: 140, wind: 0.4, rec: 0.35, cd: 1.2, mult: 1.3 },
        { id: 'pounce', shape: 'lunge', range: 650, minRange: 160, wind: 0.4, rec: 0.5, cd: 3.2, mult: 1.7, dist: 560, dur: 0.22, danger: true },
        { id: 'fire',  shape: 'proj', range: 850, minRange: 200, wind: 0.55, rec: 0.45, cd: 4, mult: 1.1, speed: 680, pr: 'shadow', count: 9, spread: 100 },
      ] },
    ],
  },
  s_dodger: {
    name: 'Ombre fuyante', tier: 'normal', story: true, hpM: 0.3, atkM: 1.0, defM: 0.5, speed: 250, r: 18, aggro: 2000, dodger: 0.4,
    xpM: 1.4, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'slash', shape: 'cone', range: 66, arc: 90, wind: 0.35, rec: 0.35, cd: 1.0, mult: 0.9 },
      { id: 'leap',  shape: 'lunge', range: 360, minRange: 100, wind: 0.3, rec: 0.6, cd: 4, mult: 1.4, dist: 300, dur: 0.15 },
    ],
  },
  s_mage: {
    name: 'Mage des ombres', tier: 'normal', story: true, hpM: 0.3, atkM: 1.0, defM: 0.5, speed: 150, r: 20, aggro: 2000, keep: [380, 600],
    xpM: 1.8, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'sigils', shape: 'zone', range: 760, radius: 100, count: 3, scatter: 200, wind: 1.1, rec: 0.6, cd: 6, mult: 1.5 },
      { id: 'bolt',   shape: 'proj', range: 640, minRange: 100, wind: 0.7, rec: 0.5, cd: 2.6, mult: 0.8, speed: 560, pr: 'shadow', count: 1, spread: 0 },
    ],
  },
  s_summoner: {
    name: 'Invocateur des ombres', tier: 'elite', story: true, hpM: 0.7, atkM: 1.0, defM: 1.0, speed: 140, r: 26, aggro: 2000, keep: [320, 520],
    xpM: 3.5, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'call', shape: 'summon', range: 800, wind: 1.0, rec: 0.6, cd: 11, minion: 's_grunt', count: 2 },
      { id: 'bolt', shape: 'proj', range: 600, minRange: 100, wind: 0.8, rec: 0.5, cd: 3, mult: 0.9, speed: 520, pr: 'shadow', count: 2, spread: 20 },
    ],
  },
  s_boss2: {
    name: 'Raiden, Seigneur des Lames', tier: 'boss', story: true, hpM: 14, atkM: 1.8, defM: 1.8, speed: 200, r: 44, aggro: 3000, dodger: 0.15,
    xpM: 16, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'slash', shape: 'cone', range: 125, arc: 120, wind: 0.5, rec: 0.25, cd: 2.2, mult: 1.3, then: 'slash2' },
      { id: 'slash2', shape: 'cone', range: 130, arc: 130, wind: 0.4, rec: 0.6, cd: 2.2, mult: 1.3, chainOnly: true },
      { id: 'blink', shape: 'lunge', range: 560, minRange: 160, wind: 0.4, rec: 0.8, cd: 4, mult: 1.8, dist: 480, dur: 0.2, danger: true, then: 'slash2' },
      { id: 'blades', shape: 'zone', range: 900, radius: 100, count: 4, scatter: 240, wind: 1.0, rec: 0.6, cd: 6, mult: 1.6 },
    ],
    phases: [
      { at: 0.65, name: 'Phase 2 : les lames jumelles', speed: 1.12, abilities: [
        { id: 'slash', shape: 'cone', range: 130, arc: 130, wind: 0.45, rec: 0.2, cd: 2, mult: 1.4, then: 'slash2' },
        { id: 'slash2', shape: 'cone', range: 135, arc: 140, wind: 0.36, rec: 0.2, cd: 2, mult: 1.4, then: 'slash3', chainOnly: true },
        { id: 'slash3', shape: 'circle', radius: 160, range: 140, wind: 0.4, rec: 0.7, cd: 2, mult: 1.5, chainOnly: true },
        { id: 'blink', shape: 'lunge', range: 600, minRange: 140, wind: 0.35, rec: 0.7, cd: 3.2, mult: 1.9, dist: 500, dur: 0.18, danger: true, then: 'slash2' },
        { id: 'blades', shape: 'zone', range: 900, radius: 100, count: 6, scatter: 280, wind: 0.95, rec: 0.5, cd: 5.5, mult: 1.7 },
        { id: 'twins', shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 12, minion: 's_dodger', count: 3 },
      ] },
      { at: 0.3, name: 'Phase 3 : tempête de lames', speed: 1.3, enrage: true, abilities: [
        { id: 'slash', shape: 'cone', range: 135, arc: 160, wind: 0.36, rec: 0.15, cd: 1.6, mult: 1.5, then: 'slash2' },
        { id: 'slash2', shape: 'cone', range: 140, arc: 170, wind: 0.3, rec: 0.15, cd: 1.6, mult: 1.5, then: 'slash3', chainOnly: true },
        { id: 'slash3', shape: 'circle', radius: 180, range: 150, wind: 0.36, rec: 0.6, cd: 1.6, mult: 1.6, chainOnly: true },
        { id: 'blink', shape: 'lunge', range: 620, minRange: 140, wind: 0.3, rec: 0.6, cd: 2.6, mult: 2.0, dist: 520, dur: 0.17, danger: true, then: 'slash2' },
        { id: 'storm', shape: 'zone', range: 900, radius: 110, count: 9, scatter: 340, wind: 0.9, rec: 0.5, cd: 6, mult: 1.8, danger: true },
        { id: 'fan',   shape: 'proj', range: 780, minRange: 160, wind: 0.55, rec: 0.45, cd: 4.5, mult: 1.3, speed: 700, pr: 'shadow', count: 11, spread: 130 },
      ] },
    ],
  },
  // ===================== Chapitres 3 à 5 : nouveaux ennemis et Gardiens =====================
  s_onryo: {
    name: 'Onryō', tier: 'normal', story: true, hpM: 0.35, atkM: 1.05, defM: 0.4, speed: 200, r: 20, aggro: 2000, dodger: 0.3, ghost: true,
    xpM: 1.6, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'grasp', shape: 'cone', range: 80, arc: 100, wind: 0.45, rec: 0.4, cd: 2.0, mult: 1.0 },
      { id: 'glide', shape: 'lunge', range: 420, minRange: 140, wind: 0.5, rec: 0.6, cd: 4.5, mult: 1.4, dist: 360, dur: 0.3 },
      { id: 'wail',  shape: 'circle', radius: 150, range: 110, wind: 0.6, rec: 0.8, cd: 7, mult: 1.5, danger: true },
    ],
  },
  s_armure: {
    name: 'Armure possédée', tier: 'elite', story: true, hpM: 1.5, atkM: 1.6, defM: 2.2, speed: 135, r: 32, aggro: 2000,
    xpM: 5, goldM: 0, drop: 0, maxRar: 0, affix: 'armored',
    abilities: [
      { id: 'sweep', shape: 'cone', range: 115, arc: 160, wind: 0.75, rec: 0.4, cd: 3.4, mult: 1.5, then: 'sweep2' },
      { id: 'sweep2', shape: 'cone', range: 120, arc: 170, wind: 0.6, rec: 1.0, cd: 3.4, mult: 1.6, chainOnly: true },
      { id: 'iai',   shape: 'lunge', range: 460, minRange: 160, wind: 0.38, rec: 0.9, cd: 5.5, mult: 2.0, dist: 400, dur: 0.16, danger: true },
      { id: 'stomp', shape: 'circle', radius: 180, range: 120, wind: 0.9, rec: 0.9, cd: 7, mult: 1.8 },
    ],
  },
  s_ryujin: {
    name: "Ryūjin, Dieu-dragon de l'orage", tier: 'boss', story: true, hpM: 15, atkM: 1.8, defM: 1.8, speed: 215, r: 85, aggro: 3200,
    xpM: 18, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'bite',  shape: 'cone', range: 160, arc: 110, wind: 0.6, rec: 0.35, cd: 2.4, mult: 1.4, then: 'tail' },
      { id: 'tail',  shape: 'circle', radius: 210, range: 170, wind: 0.55, rec: 0.8, cd: 2.4, mult: 1.4, chainOnly: true },
      { id: 'bolts', shape: 'zone', range: 950, radius: 110, count: 5, scatter: 300, wind: 1.1, rec: 0.6, cd: 6, mult: 1.6 },
      { id: 'breath', shape: 'proj', range: 820, minRange: 220, wind: 0.8, rec: 0.6, cd: 5.5, mult: 1.1, speed: 640, pr: 'shadow', count: 7, spread: 70 },
    ],
    phases: [
      { at: 0.65, name: "Phase 2 : l'orage se lève", speed: 1.12, abilities: [
        { id: 'bite',  shape: 'cone', range: 165, arc: 120, wind: 0.5, rec: 0.3, cd: 2.1, mult: 1.5, then: 'tail' },
        { id: 'tail',  shape: 'circle', radius: 230, range: 180, wind: 0.48, rec: 0.7, cd: 2.1, mult: 1.5, chainOnly: true },
        { id: 'dive',  shape: 'lunge', range: 640, minRange: 200, wind: 0.5, rec: 0.9, cd: 4.5, mult: 1.9, dist: 560, dur: 0.28, danger: true, then: 'tail' },
        { id: 'bolts', shape: 'zone', range: 950, radius: 115, count: 8, scatter: 340, wind: 1.0, rec: 0.6, cd: 5.5, mult: 1.7 },
        { id: 'breath', shape: 'proj', range: 840, minRange: 200, wind: 0.7, rec: 0.5, cd: 5, mult: 1.2, speed: 680, pr: 'shadow', count: 9, spread: 100 },
      ] },
      { at: 0.3, name: 'Phase 3 : colère du dieu-dragon', speed: 1.25, enrage: true, abilities: [
        { id: 'bite',  shape: 'cone', range: 170, arc: 140, wind: 0.42, rec: 0.25, cd: 1.8, mult: 1.6, then: 'tail' },
        { id: 'tail',  shape: 'circle', radius: 250, range: 190, wind: 0.42, rec: 0.6, cd: 1.8, mult: 1.6, chainOnly: true },
        { id: 'dive',  shape: 'lunge', range: 680, minRange: 180, wind: 0.4, rec: 0.8, cd: 3.5, mult: 2.0, dist: 600, dur: 0.26, danger: true, then: 'tail' },
        { id: 'tempest', shape: 'zone', range: 1000, radius: 120, count: 11, scatter: 400, wind: 0.95, rec: 0.6, cd: 6, mult: 1.9, danger: true },
        { id: 'spirits', shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 15, minion: 's_onryo', count: 2 },
      ] },
    ],
  },
  s_gasha: {
    name: 'Gashadokuro, Gardien des Ossements', tier: 'boss', story: true, hpM: 18, atkM: 1.9, defM: 2.0, speed: 150, r: 100, aggro: 3200,
    xpM: 20, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'claw',  shape: 'cone', range: 190, arc: 120, wind: 0.75, rec: 0.4, cd: 2.8, mult: 1.5, then: 'claw2' },
      { id: 'claw2', shape: 'cone', range: 195, arc: 130, wind: 0.6, rec: 0.9, cd: 2.8, mult: 1.6, chainOnly: true },
      { id: 'slam',  shape: 'circle', radius: 240, range: 200, wind: 1.0, rec: 1.0, cd: 7, mult: 2.2, danger: true },
      { id: 'bones', shape: 'zone', range: 950, radius: 120, count: 5, scatter: 280, wind: 1.2, rec: 0.6, cd: 6.5, mult: 1.6 },
    ],
    phases: [
      { at: 0.65, name: "Phase 2 : l'armée des os", speed: 1.1, abilities: [
        { id: 'claw',  shape: 'cone', range: 200, arc: 130, wind: 0.65, rec: 0.35, cd: 2.4, mult: 1.6, then: 'claw2' },
        { id: 'claw2', shape: 'cone', range: 205, arc: 140, wind: 0.52, rec: 0.8, cd: 2.4, mult: 1.7, chainOnly: true },
        { id: 'slam',  shape: 'circle', radius: 260, range: 210, wind: 0.85, rec: 0.9, cd: 6, mult: 2.3, danger: true },
        { id: 'bones', shape: 'zone', range: 950, radius: 120, count: 7, scatter: 320, wind: 1.1, rec: 0.6, cd: 5.5, mult: 1.7 },
        { id: 'skulls', shape: 'proj', range: 800, minRange: 220, wind: 0.8, rec: 0.6, cd: 5, mult: 1.2, speed: 560, pr: 'shadow', count: 6, spread: 80 },
        { id: 'raise', shape: 'summon', range: 900, wind: 1.1, rec: 0.6, cd: 14, minion: 's_grunt', count: 3 },
      ] },
      { at: 0.3, name: 'Phase 3 : la faim du squelette', speed: 1.25, enrage: true, abilities: [
        { id: 'claw',  shape: 'cone', range: 210, arc: 150, wind: 0.52, rec: 0.3, cd: 2.0, mult: 1.7, then: 'claw2' },
        { id: 'claw2', shape: 'cone', range: 215, arc: 160, wind: 0.42, rec: 0.3, cd: 2.0, mult: 1.7, then: 'slam', chainOnly: true },
        { id: 'slam',  shape: 'circle', radius: 290, range: 220, wind: 0.6, rec: 0.9, cd: 2.0, mult: 2.4, danger: true, chainOnly: true },
        { id: 'grab',  shape: 'lunge', range: 600, minRange: 200, wind: 0.55, rec: 0.9, cd: 4.5, mult: 2.0, dist: 480, dur: 0.32, danger: true },
        { id: 'ossuary', shape: 'zone', range: 1000, radius: 125, count: 10, scatter: 380, wind: 1.0, rec: 0.6, cd: 6, mult: 1.9 },
        { id: 'skulls', shape: 'proj', range: 820, minRange: 200, wind: 0.65, rec: 0.5, cd: 4.5, mult: 1.3, speed: 620, pr: 'shadow', count: 10, spread: 130 },
      ] },
    ],
  },
  s_reine: {
    name: 'Yomi, Reine des Ombres', tier: 'boss', story: true, hpM: 17, atkM: 2.0, defM: 1.8, speed: 210, r: 46, aggro: 3200, dodger: 0.12,
    xpM: 22, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'veil',  shape: 'cone', range: 140, arc: 120, wind: 0.5, rec: 0.3, cd: 2.2, mult: 1.4, then: 'veil2' },
      { id: 'veil2', shape: 'circle', radius: 170, range: 140, wind: 0.45, rec: 0.7, cd: 2.2, mult: 1.4, chainOnly: true },
      { id: 'orbs',  shape: 'proj', range: 820, minRange: 200, wind: 0.7, rec: 0.5, cd: 4.2, mult: 1.1, speed: 600, pr: 'shadow', count: 7, spread: 90 },
      { id: 'sigils', shape: 'zone', range: 900, radius: 110, count: 4, scatter: 260, wind: 1.0, rec: 0.6, cd: 6, mult: 1.6 },
      { id: 'step',  shape: 'lunge', range: 560, minRange: 180, wind: 0.42, rec: 0.8, cd: 4.5, mult: 1.8, dist: 480, dur: 0.18, danger: true, then: 'veil2' },
    ],
    phases: [
      { at: 0.65, name: 'Phase 2 : la cour des spectres', speed: 1.12, abilities: [
        { id: 'veil',  shape: 'cone', range: 145, arc: 130, wind: 0.42, rec: 0.25, cd: 2.0, mult: 1.5, then: 'veil2' },
        { id: 'veil2', shape: 'circle', radius: 185, range: 150, wind: 0.4, rec: 0.6, cd: 2.0, mult: 1.5, chainOnly: true },
        { id: 'orbs',  shape: 'proj', range: 840, minRange: 180, wind: 0.6, rec: 0.45, cd: 3.8, mult: 1.2, speed: 640, pr: 'shadow', count: 11, spread: 140 },
        { id: 'sigils', shape: 'zone', range: 950, radius: 115, count: 7, scatter: 320, wind: 0.95, rec: 0.6, cd: 5.5, mult: 1.7 },
        { id: 'step',  shape: 'lunge', range: 600, minRange: 160, wind: 0.36, rec: 0.7, cd: 3.6, mult: 1.9, dist: 520, dur: 0.17, danger: true, then: 'veil2' },
        { id: 'court', shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 13, minion: 's_onryo', count: 3 },
      ] },
      { at: 0.3, name: "Phase 3 : l'éclipse", speed: 1.28, enrage: true, abilities: [
        { id: 'veil',  shape: 'cone', range: 150, arc: 160, wind: 0.36, rec: 0.2, cd: 1.7, mult: 1.6, then: 'veil2' },
        { id: 'veil2', shape: 'circle', radius: 200, range: 160, wind: 0.34, rec: 0.5, cd: 1.7, mult: 1.6, chainOnly: true },
        { id: 'step',  shape: 'lunge', range: 640, minRange: 150, wind: 0.3, rec: 0.6, cd: 2.8, mult: 2.0, dist: 540, dur: 0.16, danger: true, then: 'veil2' },
        { id: 'eclipse', shape: 'circle', radius: 320, range: 260, wind: 0.85, rec: 1.0, cd: 8, mult: 2.4, danger: true },
        { id: 'orbs',  shape: 'proj', range: 860, minRange: 160, wind: 0.5, rec: 0.4, cd: 3.5, mult: 1.3, speed: 700, pr: 'shadow', count: 13, spread: 170 },
        { id: 'sigils', shape: 'zone', range: 1000, radius: 120, count: 10, scatter: 400, wind: 0.9, rec: 0.6, cd: 6, mult: 1.9, danger: true },
      ] },
    ],
  },
  // ===================== Terres sauvages : bêtes et maîtres des tanières =====================
  w_wolf: {
    name: 'Loup noir', tier: 'normal', story: true, hpM: 0.4, atkM: 0.7, defM: 0.5, speed: 245, r: 22, aggro: 620,
    xpM: 1.3, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'bite', shape: 'cone', range: 72, arc: 90, wind: 0.38, rec: 0.4, cd: 1.3, mult: 0.9 },
      { id: 'leap', shape: 'lunge', range: 380, minRange: 120, wind: 0.42, rec: 0.7, cd: 4, mult: 1.3, dist: 320, dur: 0.18 },
    ],
  },
  w_golem: {
    name: 'Golem de pierre', tier: 'normal', story: true, hpM: 1.3, atkM: 1.3, defM: 1.6, speed: 105, r: 36, aggro: 560,
    xpM: 3, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'punch', shape: 'cone', range: 110, arc: 110, wind: 0.7, rec: 0.7, cd: 2.2, mult: 1.3 },
      { id: 'slam', shape: 'circle', radius: 170, range: 130, wind: 0.95, rec: 0.9, cd: 5.5, mult: 1.7, danger: true },
    ],
  },
  w_renard: {
    name: 'Kyūbi, le Renard menteur', tier: 'boss', story: true, hpM: 8, atkM: 1.4, defM: 1.2, speed: 240, r: 56, aggro: 900,
    xpM: 12, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'claw', shape: 'cone', range: 150, arc: 120, wind: 0.5, rec: 0.4, cd: 1.6, mult: 1.2 },
      { id: 'pounce', shape: 'lunge', range: 560, minRange: 180, wind: 0.5, rec: 0.7, cd: 4.5, mult: 1.6, dist: 460, dur: 0.24 },
      { id: 'fire', shape: 'proj', range: 760, minRange: 200, wind: 0.7, rec: 0.5, cd: 5, mult: 1.0, speed: 600, pr: 'shadow', count: 6, spread: 75 },
    ],
    phases: [
      { at: 0.45, name: "Les feux follets s'éveillent", speed: 1.15, enrage: true, abilities: [
        { id: 'claw', shape: 'cone', range: 155, arc: 140, wind: 0.42, rec: 0.35, cd: 1.3, mult: 1.3 },
        { id: 'pounce', shape: 'lunge', range: 600, minRange: 160, wind: 0.42, rec: 0.6, cd: 3.4, mult: 1.7, dist: 480, dur: 0.22, danger: true },
        { id: 'fire', shape: 'proj', range: 800, minRange: 180, wind: 0.6, rec: 0.45, cd: 4, mult: 1.1, speed: 650, pr: 'shadow', count: 10, spread: 130 },
        { id: 'wisps', shape: 'zone', range: 800, radius: 105, count: 6, scatter: 280, wind: 1.0, rec: 0.5, cd: 6, mult: 1.5 },
      ] },
    ],
  },
  w_cristal: {
    name: 'Kesshō, Golem de cristal', tier: 'boss', story: true, hpM: 9, atkM: 1.5, defM: 1.8, speed: 130, r: 62, aggro: 900,
    xpM: 12, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'punch', shape: 'cone', range: 165, arc: 120, wind: 0.7, rec: 0.35, cd: 2.4, mult: 1.3, then: 'punch2' },
      { id: 'punch2', shape: 'cone', range: 170, arc: 130, wind: 0.55, rec: 0.9, cd: 2.4, mult: 1.4, chainOnly: true },
      { id: 'spikes', shape: 'zone', range: 800, radius: 110, count: 5, scatter: 240, wind: 1.05, rec: 0.6, cd: 5.5, mult: 1.5 },
    ],
    phases: [
      { at: 0.5, name: "Le cristal se fend", speed: 1.2, enrage: true, abilities: [
        { id: 'punch', shape: 'cone', range: 170, arc: 130, wind: 0.58, rec: 0.3, cd: 2.0, mult: 1.4, then: 'punch2' },
        { id: 'punch2', shape: 'cone', range: 175, arc: 150, wind: 0.45, rec: 0.8, cd: 2.0, mult: 1.5, chainOnly: true },
        { id: 'spikes', shape: 'zone', range: 850, radius: 115, count: 8, scatter: 300, wind: 0.95, rec: 0.6, cd: 5, mult: 1.6 },
        { id: 'burst', shape: 'circle', radius: 260, range: 210, wind: 0.95, rec: 1.0, cd: 7, mult: 2.0, danger: true },
        { id: 'shards', shape: 'proj', range: 760, minRange: 200, wind: 0.7, rec: 0.5, cd: 5, mult: 1.1, speed: 620, pr: 'shadow', count: 8, spread: 110 },
      ] },
    ],
  },
  w_alpha: {
    name: 'Ōkami, l\'Alpha de la meute', tier: 'boss', story: true, hpM: 9, atkM: 1.5, defM: 1.3, speed: 255, r: 54, aggro: 900, dodger: 0.1,
    xpM: 13, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'bite', shape: 'cone', range: 140, arc: 100, wind: 0.42, rec: 0.25, cd: 1.7, mult: 1.2, then: 'bite2' },
      { id: 'bite2', shape: 'cone', range: 145, arc: 120, wind: 0.34, rec: 0.7, cd: 1.7, mult: 1.3, chainOnly: true },
      { id: 'leap', shape: 'lunge', range: 620, minRange: 170, wind: 0.45, rec: 0.7, cd: 3.8, mult: 1.7, dist: 520, dur: 0.2, danger: true },
      { id: 'howl', shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 16, minion: 'w_wolf', count: 2 },
    ],
    phases: [
      { at: 0.5, name: "La meute répond", speed: 1.2, enrage: true, abilities: [
        { id: 'bite', shape: 'cone', range: 145, arc: 110, wind: 0.34, rec: 0.2, cd: 1.4, mult: 1.3, then: 'bite2' },
        { id: 'bite2', shape: 'cone', range: 150, arc: 130, wind: 0.28, rec: 0.25, cd: 1.4, mult: 1.3, then: 'spin', chainOnly: true },
        { id: 'spin', shape: 'circle', radius: 190, range: 170, wind: 0.42, rec: 0.9, cd: 1.4, mult: 1.6, chainOnly: true },
        { id: 'leap', shape: 'lunge', range: 660, minRange: 150, wind: 0.36, rec: 0.55, cd: 2.8, mult: 1.8, dist: 540, dur: 0.18, danger: true },
        { id: 'howl', shape: 'summon', range: 900, wind: 0.9, rec: 0.6, cd: 14, minion: 'w_wolf', count: 3 },
      ] },
    ],
  },
  w_colosse: {
    name: 'Iwao, Colosse de Kurokage', tier: 'boss', story: true, hpM: 14, atkM: 1.8, defM: 2.2, speed: 135, r: 88, aggro: 950,
    xpM: 17, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'punch', shape: 'cone', range: 195, arc: 120, wind: 0.8, rec: 0.4, cd: 2.7, mult: 1.5, then: 'punch2' },
      { id: 'punch2', shape: 'cone', range: 200, arc: 140, wind: 0.6, rec: 1.0, cd: 2.7, mult: 1.6, chainOnly: true },
      { id: 'quake', shape: 'circle', radius: 260, range: 210, wind: 1.0, rec: 1.0, cd: 6.5, mult: 2.1, danger: true },
      { id: 'rocks', shape: 'zone', range: 900, radius: 125, count: 6, scatter: 300, wind: 1.15, rec: 0.6, cd: 6, mult: 1.6 },
    ],
    phases: [
      { at: 0.6, name: "Phase 2 : la roche se réveille", speed: 1.15, enrage: false, abilities: [
        { id: 'punch', shape: 'cone', range: 200, arc: 130, wind: 0.66, rec: 0.35, cd: 2.3, mult: 1.6, then: 'punch2' },
        { id: 'punch2', shape: 'cone', range: 205, arc: 150, wind: 0.5, rec: 0.9, cd: 2.3, mult: 1.7, chainOnly: true },
        { id: 'quake', shape: 'circle', radius: 285, range: 220, wind: 0.85, rec: 0.9, cd: 5.5, mult: 2.2, danger: true },
        { id: 'rocks', shape: 'zone', range: 950, radius: 125, count: 9, scatter: 350, wind: 1.05, rec: 0.6, cd: 5.5, mult: 1.7 },
        { id: 'charge', shape: 'lunge', range: 640, minRange: 220, wind: 0.65, rec: 1.0, cd: 5, mult: 2.0, dist: 520, dur: 0.34, danger: true },
      ] },
      { at: 0.25, name: "Phase 3 : le cœur de pierre s'emballe", speed: 1.3, enrage: true, abilities: [
        { id: 'punch', shape: 'cone', range: 205, arc: 150, wind: 0.54, rec: 0.3, cd: 2.0, mult: 1.7, then: 'punch2' },
        { id: 'punch2', shape: 'cone', range: 210, arc: 170, wind: 0.42, rec: 0.3, cd: 2.0, mult: 1.7, then: 'quake', chainOnly: true },
        { id: 'quake', shape: 'circle', radius: 300, range: 230, wind: 0.65, rec: 1.0, cd: 2.0, mult: 2.3, danger: true, chainOnly: true },
        { id: 'rocks', shape: 'zone', range: 1000, radius: 125, count: 12, scatter: 400, wind: 0.95, rec: 0.6, cd: 5.5, mult: 1.8 },
        { id: 'charge', shape: 'lunge', range: 680, minRange: 200, wind: 0.5, rec: 0.9, cd: 4, mult: 2.1, dist: 540, dur: 0.3, danger: true },
      ] },
    ],
  },
  w_yuki: {
    name: 'Yuki-onna, Dame des Neiges', tier: 'boss', story: true, hpM: 15, atkM: 1.9, defM: 1.7, speed: 200, r: 50, aggro: 950, dodger: 0.12,
    xpM: 20, goldM: 0, drop: 0, maxRar: 0,
    abilities: [
      { id: 'fan', shape: 'cone', range: 150, arc: 130, wind: 0.5, rec: 0.3, cd: 2.2, mult: 1.4, then: 'fan2' },
      { id: 'fan2', shape: 'circle', radius: 180, range: 150, wind: 0.45, rec: 0.8, cd: 2.2, mult: 1.4, chainOnly: true },
      { id: 'icicles', shape: 'zone', range: 900, radius: 105, count: 6, scatter: 280, wind: 1.0, rec: 0.6, cd: 5.5, mult: 1.6 },
      { id: 'snow', shape: 'proj', range: 820, minRange: 200, wind: 0.7, rec: 0.5, cd: 4.5, mult: 1.1, speed: 580, pr: 'shadow', count: 8, spread: 110 },
    ],
    phases: [
      { at: 0.6, name: "Phase 2 : le blizzard se lève", speed: 1.12, enrage: false, abilities: [
        { id: 'fan', shape: 'cone', range: 155, arc: 140, wind: 0.42, rec: 0.25, cd: 2.0, mult: 1.5, then: 'fan2' },
        { id: 'fan2', shape: 'circle', radius: 195, range: 160, wind: 0.4, rec: 0.7, cd: 2.0, mult: 1.5, chainOnly: true },
        { id: 'icicles', shape: 'zone', range: 950, radius: 110, count: 9, scatter: 340, wind: 0.95, rec: 0.6, cd: 5, mult: 1.7 },
        { id: 'snow', shape: 'proj', range: 840, minRange: 180, wind: 0.6, rec: 0.45, cd: 4, mult: 1.2, speed: 620, pr: 'shadow', count: 12, spread: 160 },
        { id: 'glide', shape: 'lunge', range: 600, minRange: 180, wind: 0.4, rec: 0.8, cd: 4, mult: 1.8, dist: 500, dur: 0.2, danger: true, then: 'fan2' },
      ] },
      { at: 0.28, name: "Phase 3 : zéro absolu", speed: 1.25, enrage: true, abilities: [
        { id: 'fan', shape: 'cone', range: 160, arc: 170, wind: 0.36, rec: 0.2, cd: 1.7, mult: 1.6, then: 'fan2' },
        { id: 'fan2', shape: 'circle', radius: 205, range: 170, wind: 0.34, rec: 0.6, cd: 1.7, mult: 1.6, chainOnly: true },
        { id: 'freeze', shape: 'circle', radius: 320, range: 260, wind: 0.9, rec: 1.1, cd: 8, mult: 2.3, danger: true },
        { id: 'icicles', shape: 'zone', range: 1000, radius: 115, count: 12, scatter: 400, wind: 0.9, rec: 0.6, cd: 5.5, mult: 1.8 },
        { id: 'glide', shape: 'lunge', range: 640, minRange: 160, wind: 0.33, rec: 0.7, cd: 3, mult: 1.9, dist: 520, dur: 0.18, danger: true, then: 'fan2' },
        { id: 'court', shape: 'summon', range: 900, wind: 1.0, rec: 0.6, cd: 16, minion: 's_onryo', count: 2 },
      ] },
    ],
  },
};
// ---------- Zones de la plaine PvE ----------
// Plus on s'éloigne du sanctuaire central, plus les monstres sont forts : le niveau dépend de la POSITION
// (et non du joueur), pour que les nouveaux restent dans les premières zones.
const PVE_ZONES = [
  { name: 'Camp d\'entraînement', r0: 0,    r1: 1280,  lmin: 1,   lmax: 6,   types: ['slime', 'goblin'],                          champ: 0 },
  { name: 'Lisière',              r0: 1280, r1: 2240,  lmin: 6,   lmax: 16,  types: ['slime', 'goblin', 'skeleton'],               champ: 0.03 },
  { name: 'Zone de combat',       r0: 2240, r1: 3200,  lmin: 16,  lmax: 35,  types: ['goblin', 'skeleton', 'wolf'],                champ: 0.05 },
  { name: 'Ligne de front',       r0: 3200, r1: 4320,  lmin: 35,  lmax: 65,  types: ['sniper', 'charger', 'bomber', 'golem'],      champ: 0.06 },
  { name: 'Zone interdite',       r0: 4320, r1: 5600,  lmin: 65,  lmax: 130, types: ['commando', 'charger', 'bomber', 'tank', 'dragon'], champ: 0.08 },
  { name: 'Cœur du chaos',        r0: 5600, r1: 99999, lmin: 130, lmax: 200, types: ['commando', 'tank', 'spectre', 'colosse'], champ: 0.1 },
];
function zoneIndex(d) {
  for (let i = PVE_ZONES.length - 1; i >= 0; i--) if (d >= PVE_ZONES[i].r0) return i;
  return 0;
}
/** Niveau d'un monstre selon sa distance au centre (monte progressivement dans la zone). */
function zoneLevel(d) {
  const z = PVE_ZONES[zoneIndex(d)];
  const a0 = Math.max(z.r0, 200); // la 1re zone commence au bord du sanctuaire
  const t = Math.min(1, Math.max(0, (d - a0) / Math.max(1, Math.min(z.r1, 7800) - a0)));
  return z.lmin + (z.lmax - z.lmin) * t;
}

const BOSS_IDS = Object.keys(MONSTERS).filter((k) => MONSTERS[k].tier === 'boss' && !MONSTERS[k].zoneBoss && !MONSTERS[k].story);
const ZONE_BOSS_IDS = Object.keys(MONSTERS).filter((k) => MONSTERS[k].zoneBoss);
const SPAWN_IDS = Object.keys(MONSTERS).filter((k) => MONSTERS[k].tier !== 'boss' && !MONSTERS[k].story);

// ---------- Mode histoire : combat d'action (inspiré des Action-RPG modernes) ----------
// Armes de mêlée : chaîne de coups légers (le dernier est un coup final) + coup puissant.
//   m = multiplicateur de dégâts, range/arc = portée (unités) et angle (degrés), t = temps avant le coup suivant,
//   kb = recul, lunge = petit bond vers l'avant, spin = coup circulaire, stun = étourdissement (s)
const STORY_WEAPONS = {
  sword: {
    name: "Épée de l'Ombre", model: 23,
    light: [
      { m: 0.8, range: 100, arc: 120, t: 0.3, kb: 80, lunge: 40 },
      { m: 0.85, range: 100, arc: 120, t: 0.3, kb: 80, lunge: 40 },
      { m: 1.0, range: 110, arc: 150, t: 0.36, kb: 110, lunge: 50 },
      { m: 1.9, range: 130, arc: 220, t: 0.55, kb: 320, lunge: 70, fin: true, stun: 0.5 },
    ],
    heavy: { m: 2.5, range: 135, arc: 170, t: 0.75, kb: 380, lunge: 90, stun: 0.8 },
  },
  axe: {
    name: 'Hache du Néant', model: 22,
    light: [
      { m: 1.15, range: 115, arc: 140, t: 0.46, kb: 140, lunge: 30 },
      { m: 1.3, range: 115, arc: 150, t: 0.5, kb: 160, lunge: 30 },
      { m: 2.6, range: 150, arc: 360, t: 0.8, kb: 420, lunge: 20, fin: true, spin: true, stun: 0.9 },
    ],
    heavy: { m: 3.4, range: 160, arc: 360, t: 1.0, kb: 460, lunge: 60, spin: true, stun: 1.1 },
  },
  dagger: {
    name: 'Croc de Minuit', model: 21,
    light: [
      { m: 0.48, range: 85, arc: 110, t: 0.17, kb: 30, lunge: 30 },
      { m: 0.5, range: 85, arc: 110, t: 0.17, kb: 30, lunge: 30 },
      { m: 0.55, range: 85, arc: 110, t: 0.18, kb: 40, lunge: 35 },
      { m: 0.6, range: 90, arc: 120, t: 0.2, kb: 50, lunge: 40 },
      { m: 1.35, range: 105, arc: 160, t: 0.38, kb: 220, lunge: 70, fin: true },
    ],
    heavy: { m: 1.9, range: 110, arc: 130, t: 0.55, kb: 200, lunge: 260, critBonus: 40 },   // frappe éclair : grand bond vers la cible
  },
};
// Bâton du mage : sorts à distance (traits d'énergie qui traversent les ennemis alignés), le dernier est une explosion
STORY_WEAPONS.staff = {
  name: 'Bâton du Vide', model: 0,
  light: [
    { m: 0.75, range: 320, arc: 34, t: 0.36, kb: 40, lunge: 0, bolt: true },
    { m: 0.8, range: 320, arc: 34, t: 0.36, kb: 40, lunge: 0, bolt: true },
    { m: 1.0, range: 340, arc: 40, t: 0.42, kb: 80, lunge: 0, bolt: true },
    { m: 2.0, range: 210, arc: 360, t: 0.65, kb: 340, lunge: 0, fin: true, spin: true, stun: 0.7 },
  ],
  heavy: { m: 3.2, range: 380, arc: 56, t: 1.0, kb: 420, lunge: 0, stun: 1.0, bolt: true },
};
// Arc de l'Archer : flèches à distance (elles traversent les ennemis alignés), salve de 5 flèches en finale, tir chargé très puissant
STORY_WEAPONS.bow = {
  name: 'Arc du Néant', model: 0,
  light: [
    { m: 0.72, range: 620, arc: 14, t: 0.32, kb: 30, lunge: 0, bolt: true, arrow: true },
    { m: 0.78, range: 620, arc: 14, t: 0.32, kb: 30, lunge: 0, bolt: true, arrow: true },
    { m: 0.95, range: 660, arc: 16, t: 0.36, kb: 60, lunge: 0, bolt: true, arrow: true },
    { m: 1.7, range: 520, arc: 52, t: 0.6, kb: 260, lunge: 0, fin: true, bolt: true, arrow: true, volley: true, stun: 0.5 },
  ],
  heavy: { m: 3.3, range: 800, arc: 10, t: 0.95, kb: 320, lunge: 0, stun: 0.9, bolt: true, arrow: true, critBonus: 25 },
};
const STORY_WEAPON_IDS = Object.keys(STORY_WEAPONS);
// Classes du mode histoire : chacune a SON arme (verrouillée) et ses propres statistiques
// (l'Assassin a été retiré : une ancienne sauvegarde Assassin garde sa progression et redemande une classe)
const STORY_CLASSES = {
  mage: {
    name: 'Mage', weapon: 'staff', color: '#4fa8ff',
    desc: "Attaque à distance. Bâton : traits d'énergie qui traversent les ennemis, explosion finale. Très fort mais fragile.",
    mods: { hp: 0.8, atk: 1.25, def: 0.8, crit: 5, cdmg: 15, spd: 0 },
  },
  tank: {
    name: 'Tank', weapon: 'axe', color: '#e0503a',
    desc: "Une montagne. Hache : coups lents et lourds, tourbillon qui frappe tout autour. Énormément de vie et de défense.",
    mods: { hp: 1.5, atk: 0.95, def: 1.4, crit: 0, cdmg: 0, spd: 0 },
  },
};
STORY_CLASSES.archer = {
  name: 'Archer', weapon: 'bow', color: '#3fd1a0',
  desc: "Combat à distance. Arc : flèches perçantes, salve de 5 flèches en finale, tir chargé dévastateur. Précis, mais fragile au corps à corps.",
  mods: { hp: 0.9, atk: 1.2, def: 0.85, crit: 15, cdmg: 30, spd: 3 },
};
STORY_CLASSES.support = {
  name: 'Soutien', weapon: 'staff', color: '#ffd35c',
  desc: "Soigne et protège ses alliés. Bâton de lumière : chaque coup qui touche un ennemi soigne le plus blessé du groupe. Touche Q : onde de soin. Ultime : grand soin de tout le groupe. Dégâts modestes.",
  mods: { hp: 1.05, atk: 0.85, def: 1.0, crit: 3, cdmg: 0, spd: 2 },
};
const STORY = {
  arena: 1300,              // rayon de l'arène (unités : 1 unité = 2 cm)
  comboWindow: 0.75,        // délai max entre deux coups pour continuer le combo
  buffer: 0.22,             // un clic un peu trop tôt est gardé en mémoire
  assistRange: 1.8,         // l'attaque se tourne vers l'ennemi verrouillé s'il est à portée x 1,8
  perfect: 0.2,             // esquive parfaite : l'attaque arrive dans les 0,2 premières secondes de l'esquive
  perfectSlow: 1.4,         // durée du ralenti des ennemis (s)
  slowFactor: 0.25,         // les ennemis bougent à 25 % de leur vitesse pendant le ralenti
  counter: 2.5,             // fenêtre de contre-attaque après une esquive parfaite (s)
  counterMult: 1.6,         // dégâts de la contre-attaque
  ultHit: 3.5, ultHeavy: 7, ultPerfect: 25, ultSkill: 4,   // remplissage de la jauge d'ultime
  ult: { mult: 7.5, radius: 430, delay: 0.85, invuln: 1.8, stun: 2.2, kb: 520 },
  stageXp: (stage) => 120 + 80 * stage,
};
/** Vagues du chapitre 1 : [type, nombre] ; le niveau des ennemis suit l'étape et la vague. */
const STORY_WAVES = [
  { name: 'Les sentinelles', foes: [['s_grunt', 3]] },
  { name: 'Tirs dans l\'ombre', foes: [['s_grunt', 2], ['s_archer', 2]] },
  { name: 'Lames furtives', foes: [['s_assassin', 2], ['s_grunt', 2]] },
  { name: 'La brute', foes: [['s_brute', 1], ['s_archer', 2]] },
  { name: 'Le chevalier de la Porte', foes: [['s_knight', 1], ['s_grunt', 2], ['s_assassin', 1]] },
  { name: 'Kurogane, Gardien de la Porte', foes: [['s_boss', 1]], boss: true },
];

function monsterStats(level, def, champion) {
  const L = level - 1;
  const cm = champion ? 1 : 0;
  return {
    hp: Math.floor((70 + 125 * L) * (1 + L / 120) * def.hpM * (champion ? 2 : 1)),
    atk: (10 + 6.5 * L) * (1 + L / 150) * def.atkM * (champion ? 1.3 : 1),
    def: (3 + 1.3 * L) * def.defM,
    _c: cm,
  };
}
/** Écart de niveau (monstre - joueur) -> multiplicateur d'XP et d'or : les monstres trop faibles rapportent
 *  de moins en moins (pas de farm du début avec un gros niveau), les plus forts rapportent un peu plus (plafonné). */
function levelFactor(diff) {
  if (diff >= 0) return Math.min(1.5, 1 + diff * 0.04);
  return Math.max(0.08, 1 + diff * 0.09);
}

function monsterRewards(level, def, champion) {
  const m = champion ? 2.5 : 1;
  return {
    xp: Math.floor(9 * Math.pow(level, 1.15) * def.xpM * m),
    gold: Math.floor((2 + 1.5 * level) * def.goldM * m),
  };
}

const SKIN_COLOR_COUNT = 12;   // couleurs au choix pour la tenue (0 = couleur d'origine ; la palette est côté client)
const SKIN_COUNT = 11;   // tenues alternatives (côté client : Forces spéciales, Désert, Camouflage, Arctique, Combinaison carmin, Mercenaire, Officier)

module.exports = {
  SKIN_COUNT, SKIN_COLOR_COUNT,
  RARITIES, EQUIP_SLOTS, SLOT_LABELS, ITEM_TYPES, ITEM_TYPE_IDS, WEAPON_IDS, WEAPONS,
  NAME_PARTS, UNIQUE_NAMES, SPECIALS, SPECIAL_IDS, MAX_UPGRADE,
  CONSUMABLES, CONSUMABLE_IDS, SKILLS, SKILL_DEFS, SLOT_UNLOCK, CLASSES, CLASS_IDS, DEFAULT_CLASS, SKILL_REMAP, WEAPON_AFFINITY, WEAPON_UNLOCK, WEAPON_MOD_MAX, WEAPON_MODS, WEAPON_MOD_IDS, weaponModCap, weaponModCost, weaponStats, weaponVisTier, SKIN_UNLOCK, CUSTOM_MODEL_UNLOCK, ELEMENT_UNLOCK, ELEMENT_UNLOCKS, ABILITY_UNLOCK, CONSUMABLE_UNLOCK, TREE_TIER_LEVEL, weaponDesc, unlocksBetween, classChangeCost, MAX_SKILL_RANK, SKILL_TIERS, TIER_NAMES, skillTier, skillRankMult, DODGE, POTION, PARRY, COMBO, CHARGE, parryable, PLAYER_RADIUS, PLAYER_SPEED,
  ELEMENTS, ELEMENT_IDS, ELEMENT_MAX_RANK, ELEMENT_MILESTONES, elementStats, elementLines, elementUpCost, elementPrice, xpToNext, storyXpToNext, baseStats, STAT_PER_LEVEL, STAT_MAX, STAT_DEFS, STAT_IDS, TREE, TREE_BRANCHES, TREE_GATES, branchSpent, treeBlock, statPointsTotal, respecPrice, potionPrice, stonePrice, materialsPrice10,
  STORY, STORY_WEAPONS, STORY_WEAPON_IDS, STORY_CLASSES, STORY_WAVES, STORY_SKILLS, STORY_SLOT_UNLOCK, storySkillRank,
  MONSTERS, BOSS_IDS, ZONE_BOSS_IDS, SPAWN_IDS, PVE_ZONES, zoneIndex, zoneLevel, monsterStats, monsterRewards, levelFactor,
};
