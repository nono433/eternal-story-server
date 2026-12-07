'use strict';
// ============================================================
//  MODE HISTOIRE : arbre de progression (3 branches). 2 points par niveau d'histoire.
//  Chaque nœud : rangs (max), coût par rang, parents (il faut au moins 1 rang dans un parent), effet par rang (fx).
//  x, y : position dessinée par le client (0 à 1, la « main » : trois branches qui partent du bas vers le haut).
// ============================================================
const POINTS_PER_LEVEL = 2;
const BRANCHES = [
  { id: 'survie',  name: 'SURVIE',   color: '#38d84a', desc: 'Vie, défense, régénération' },
  { id: 'agilite', name: 'AGILITÉ',  color: '#f2c81e', desc: 'Vitesse, énergie, recharges' },
  { id: 'assaut',  name: 'ASSAUT',   color: '#ee5a2a', desc: 'Dégâts, critiques, vol de vie' },
];
// i = icône dessinée par le client
const N = (id, branch, name, desc, max, x, y, parents, fx, i, cost = 1) => ({ id, branch, name, desc, max, cost, x, y, parents, fx, i });
const NODES = [
  // ---------- SURVIE (vert) ----------
  N('s1', 'survie', 'Constitution', '+25 PV par rang', 5, 0.38, 0.82, [], { hp: 25 }, 'heart'),
  N('s2', 'survie', 'Peau épaisse', '+2 défense par rang', 5, 0.32, 0.70, ['s1'], { def: 2 }, 'shield'),
  N('s3', 'survie', 'Cuirasse', '+3 % de PV maximum par rang', 5, 0.25, 0.60, ['s2'], { hpPct: 0.03 }, 'plate'),
  N('s4', 'survie', 'Gilet lourd', '-1 % de dégâts subis par rang', 5, 0.16, 0.54, ['s3'], { dmgRed: 0.01 }, 'vest'),
  N('s5', 'survie', 'Bastion', '-3 % de dégâts subis par rang', 3, 0.09, 0.43, ['s4'], { dmgRed: 0.03 }, 'tower', 2),
  N('s6', 'survie', 'Trousse de secours', 'Régénère 0,2 % de ta vie par seconde, par rang', 5, 0.22, 0.46, ['s3'], { regen: 0.002 }, 'cross'),
  N('s7', 'survie', 'Second souffle', '+30 PV par rang', 5, 0.17, 0.34, ['s6'], { hp: 30 }, 'lung'),
  N('s8', 'survie', 'Forteresse', '+5 % de PV maximum par rang', 3, 0.22, 0.22, ['s7'], { hpPct: 0.05 }, 'castle', 2),
  N('s9', 'survie', 'Résilience', '+25 PV par rang', 5, 0.38, 0.58, ['s2'], { hp: 25 }, 'drop'),
  N('s10', 'survie', 'Plaques réactives', 'Renvoie 3 % des dégâts reçus, par rang', 5, 0.37, 0.46, ['s9'], { thorns: 3 }, 'spike'),
  N('s11', 'survie', 'Mur de fer', '-2 % de dégâts subis par rang', 5, 0.34, 0.34, ['s10'], { dmgRed: 0.02 }, 'wall'),
  // ---------- AGILITÉ (jaune) ----------
  N('a1', 'agilite', 'Foulée', '+1 % de vitesse par rang', 5, 0.50, 0.80, [], { spd: 1 }, 'boot'),
  N('a2', 'agilite', 'Souffle', "+4 % de recharge d'énergie par rang", 5, 0.50, 0.68, ['a1'], { energyRegen: 0.04 }, 'wind'),
  N('a3', 'agilite', 'Réflexes', '-1,5 % de recharge des pouvoirs par rang', 5, 0.50, 0.56, ['a2'], { haste: 1.5 }, 'eye'),
  N('a4', 'agilite', 'Endurance', "+5 % de recharge d'énergie par rang", 5, 0.44, 0.45, ['a3'], { energyRegen: 0.05 }, 'bolt'),
  N('a5', 'agilite', 'Vif', '+1 % de vitesse par rang', 5, 0.41, 0.34, ['a4'], { spd: 1 }, 'feather'),
  N('a6', 'agilite', 'Maître des pouvoirs', '-3 % de recharge des pouvoirs par rang', 3, 0.44, 0.22, ['a5'], { haste: 3 }, 'hourglass', 2),
  N('a7', 'agilite', 'Chasseur', "+4 % d'expérience par rang", 5, 0.56, 0.45, ['a3'], { xp: 0.04 }, 'star'),
  N('a8', 'agilite', 'Instinct', '+1 % de coup critique par rang', 5, 0.59, 0.34, ['a7'], { crit: 1 }, 'target'),
  N('a9', 'agilite', 'Économe', "-3 % de coût en énergie par rang", 5, 0.56, 0.22, ['a8'], { skillCost: 0.03 }, 'coin'),
  N('a10', 'agilite', 'Sens aiguisés', '-1 % de recharge des pouvoirs par rang', 5, 0.50, 0.42, ['a3'], { haste: 1 }, 'ear'),
  N('a11', 'agilite', 'Fantôme', '+2 % de vitesse par rang', 3, 0.50, 0.30, ['a10'], { spd: 2 }, 'ghost', 2),
  N('a12', 'agilite', 'Légende', '-4 % de recharge des pouvoirs par rang', 3, 0.50, 0.15, ['a11'], { haste: 4 }, 'crown', 2),
  // ---------- ASSAUT (rouge) ----------
  N('r1', 'assaut', 'Puissance', '+3 attaque par rang', 5, 0.62, 0.82, [], { atk: 3 }, 'fist'),
  N('r2', 'assaut', 'Lames affûtées', '+1 % de coup critique par rang', 5, 0.68, 0.70, ['r1'], { crit: 1 }, 'blade'),
  N('r3', 'assaut', 'Brutalité', '+2 % de dégâts par rang', 5, 0.75, 0.60, ['r2'], { dmgPct: 0.02 }, 'axe'),
  N('r4', 'assaut', 'Sang froid', '+4 % de dégâts critiques par rang', 5, 0.84, 0.54, ['r3'], { cdmg: 4 }, 'snow'),
  N('r5', 'assaut', 'Exécuteur', '+5 % de dégâts sur les cibles sous 30 % de vie, par rang', 3, 0.91, 0.43, ['r4'], { execute: 5 }, 'skull', 2),
  N('r6', 'assaut', 'Frappe lourde', '+3 attaque par rang', 5, 0.78, 0.46, ['r3'], { atk: 3 }, 'hammer'),
  N('r7', 'assaut', "Maître d'armes", '+2 % de dégâts par rang', 5, 0.83, 0.34, ['r6'], { dmgPct: 0.02 }, 'swords'),
  N('r8', 'assaut', 'Rage', '+5 attaque par rang', 3, 0.78, 0.22, ['r7'], { atk: 5 }, 'flame', 2),
  N('r9', 'assaut', 'Vampirisme', '1 % des dégâts rendus en vie, par rang', 5, 0.62, 0.58, ['r2'], { lifesteal: 1 }, 'fang'),
  N('r10', 'assaut', 'Soif de sang', '1 % des dégâts rendus en vie, par rang', 5, 0.63, 0.46, ['r9'], { lifesteal: 1 }, 'drop2'),
  N('r11', 'assaut', 'Prédateur', '+4 % de dégâts sur les cibles sous 30 % de vie, par rang', 5, 0.66, 0.34, ['r10'], { execute: 4 }, 'claw'),
  N('r12', 'assaut', 'Avatar de guerre', '+4 attaque et +3 % de dégâts par rang', 3, 0.66, 0.20, ['r11'], { atk: 4, dmgPct: 0.03 }, 'demon', 2),
];
const BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
const TOTAL_MAX = NODES.reduce((s, n) => s + n.max * n.cost, 0);

const pointsTotal = (lvl, bonus = 0) => Math.max(0, (lvl | 0) * POINTS_PER_LEVEL + (bonus | 0));   // 2 points par niveau + points gagnés avec les quêtes annexes
const spent = (tree) => { let n = 0; for (const id in tree) if (BY_ID[id]) n += (tree[id] | 0) * BY_ID[id].cost; return n; };
const free = (tree, lvl, bonus = 0) => Math.max(0, pointsTotal(lvl, bonus) - spent(tree));

/** Nettoie un arbre lu en base : rangs valides seulement, parents requis, pas plus de points que le niveau n'en donne. */
function sanitize(raw, lvl, bonus = 0) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const n of NODES) {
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
function block(tree, id, lvl, bonus = 0) {
  const n = BY_ID[id];
  if (!n) return 'Nœud inconnu.';
  if ((tree[id] | 0) >= n.max) return 'Rang maximum atteint.';
  if (n.parents.length && !n.parents.some((p) => (tree[p] | 0) > 0)) return 'Débloque d\'abord un nœud relié à celui-ci.';
  if (free(tree, lvl, bonus) < n.cost) return 'Pas assez de points.';
  return '';
}

/** Bonus cumulés de l'arbre (tous les effets par rang x rangs). */
function bonuses(tree) {
  const b = { hp: 0, def: 0, atk: 0, hpPct: 0, dmgPct: 0, dmgRed: 0, regen: 0, thorns: 0, lifesteal: 0, execute: 0, haste: 0, spd: 0, energyRegen: 0, skillCost: 0, xp: 0, crit: 0, cdmg: 0 };
  for (const id in tree) {
    const n = BY_ID[id]; if (!n) continue;
    const r = tree[id] | 0;
    for (const k in n.fx) b[k] = (b[k] || 0) + n.fx[k] * r;
  }
  return b;
}

const clientInfo = () => ({ branches: BRANCHES, nodes: NODES.map((n) => ({ id: n.id, b: n.branch, n: n.name, d: n.desc, m: n.max, c: n.cost, x: n.x, y: n.y, p: n.parents, i: n.i })), ppl: POINTS_PER_LEVEL });

module.exports = { BRANCHES, NODES, BY_ID, POINTS_PER_LEVEL, TOTAL_MAX, pointsTotal, spent, free, sanitize, block, bonuses, clientInfo };
