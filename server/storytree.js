'use strict';
// ============================================================
//  MODE HISTOIRE : points de statistiques, communs à toutes les classes (fenêtre « Statut »).
//  3 points par niveau d'histoire, à répartir librement dans 5 stats (100 points au maximum dans chacune).
//  fx : effet PAR POINT. Le client affiche ces valeurs, et player.js les applique (recomputeStory).
// ============================================================
const POINTS_PER_LEVEL = 3;
const STAT_CAP = 100;
const STATS = [
  { id: 'force', name: 'Force', ab: 'FOR', desc: '+2 attaque, +0,5 % coup puissant', full: "+2 attaque et +0,5 % de dégâts du coup puissant", fx: { atk: 2, heavy: 0.005 } },
  { id: 'vita', name: 'Vitalité', ab: 'VIT', desc: '+20 vie, +1 défense', full: "+20 points de vie et +1 défense", fx: { hp: 20, def: 1 } },
  { id: 'agi', name: 'Agilité', ab: 'AGI', desc: '+0,4 % critique, +0,3 % vitesse', full: "+0,4 % critique, +0,3 % vitesse, +0,5 % recharge d'énergie", fx: { spd: 0.3, crit: 0.4, energyRegen: 0.005 } },
  { id: 'intel', name: 'Intelligence', ab: 'INT', desc: '+1 % compétences et soins', full: "+1 % de dégâts des compétences, +1 % de soins, -0,4 % de recharge", fx: { skill: 0.01, haste: 0.4, heal: 0.01 } },
  { id: 'perc', name: 'Perception', ab: 'PER', desc: '+1,5 % dégâts critiques', full: "+1,5 % dégâts critiques, +0,3 % portée, +0,5 % si cible sous 30 % PV", fx: { cdmg: 1.5, execute: 0.5, range: 0.003 } },
];
const BY_ID = Object.fromEntries(STATS.map((s) => [s.id, s]));

const pointsTotal = (lvl, bonus = 0) => Math.max(0, (lvl | 0) * POINTS_PER_LEVEL + (bonus | 0));   // niveaux + quêtes annexes
const spent = (tree) => STATS.reduce((n, s) => n + (tree[s.id] | 0), 0);
const free = (tree, lvl, bonus = 0) => Math.max(0, pointsTotal(lvl, bonus) - spent(tree));

/** Nettoie une répartition lue en base. Les rangs de l'ancien arbre de compétences sont ignorés : leurs points redeviennent libres. */
function sanitize(raw, lvl, bonus = 0) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  let left = pointsTotal(lvl, bonus);
  for (const s of STATS) {
    const v = Math.min(STAT_CAP, left, Math.floor(Number(raw[s.id])) || 0);
    if (v > 0) { out[s.id] = v; left -= v; }
  }
  return out;
}

/** Peut-on ajouter un point ? '' si oui, sinon la raison. */
function block(tree, id, lvl, bonus = 0) {
  if (!Object.prototype.hasOwnProperty.call(BY_ID, id)) return 'Statistique inconnue.';
  if ((tree[id] | 0) >= STAT_CAP) return 'Maximum atteint.';
  if (free(tree, lvl, bonus) < 1) return 'Pas assez de points.';
  return '';
}

/** Bonus cumulés (effet par point x points). */
function bonuses(tree) {
  const b = { hp: 0, def: 0, atk: 0, hpPct: 0, dmgPct: 0, dmgRed: 0, regen: 0, thorns: 0, lifesteal: 0, execute: 0, haste: 0, spd: 0, energyRegen: 0, skillCost: 0, xp: 0, crit: 0, cdmg: 0, heal: 0, range: 0, heavy: 0, fin: 0, skill: 0 };
  for (const s of STATS) for (const k in s.fx) b[k] += s.fx[k] * (tree[s.id] | 0);
  return b;
}

const clientInfo = () => ({ stats: STATS.map((s) => ({ id: s.id, n: s.name, a: s.ab, d: s.desc, f: s.full, fx: s.fx })), cap: STAT_CAP, ppl: POINTS_PER_LEVEL });

module.exports = { STATS, BY_ID, POINTS_PER_LEVEL, STAT_CAP, pointsTotal, spent, free, sanitize, block, bonuses, clientInfo };
