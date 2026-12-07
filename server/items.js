'use strict';
// ============================================================
//  Génération et calcul des équipements (côté serveur uniquement :
//  le client ne peut jamais fabriquer un objet).
// ============================================================
const R = require('./rules');

// Générateur aléatoire : normalement Math.random, mais on peut le remplacer par une suite
// « graine » (withSeed) pour que le stock du marchand soit le même à chaque demande.
let random = Math.random;
const rnd = (a, b) => a + random() * (b - a);
const pick = (arr) => arr[Math.floor(random() * arr.length)];
function mulberry32(a) {
  return function seeded() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Exécute fn avec un hasard reproductible (même graine = mêmes objets). Synchrone, donc sans risque. */
function withSeed(seed, fn) {
  const prev = random;
  random = mulberry32(seed >>> 0);
  try { return fn(); } finally { random = prev; }
}
const PCT_STATS = new Set(['crit', 'cdmg', 'spd']); // stats exprimées en %
const round1 = (v) => Math.round(v * 10) / 10;

/** Tire une rareté. bias > 1 favorise les raretés élevées. */
function rollRarity({ min = 0, max = 4, bias = 1 } = {}) {
  const w = [];
  let total = 0;
  for (let r = 0; r < R.RARITIES.length; r++) {
    const x = r < min || r > max ? 0 : R.RARITIES[r].base * Math.pow(bias, r);
    w.push(x);
    total += x;
  }
  if (total <= 0) return min;
  let t = random() * total;
  for (let r = 0; r < w.length; r++) {
    t -= w[r];
    if (t <= 0 && w[r] > 0) return r;
  }
  return max;
}

/** Tire un type d'objet : d'abord l'emplacement (arme, armure, casque…), puis le type dans cet emplacement,
 *  pour que les nombreuses armes ne noient pas les autres équipements. */
const SLOT_TYPES = {};
for (const t of R.ITEM_TYPE_IDS.filter((x) => x !== 'sword' && R.ITEM_TYPES[x].slot !== 'weapon')) (SLOT_TYPES[R.ITEM_TYPES[t].slot] = SLOT_TYPES[R.ITEM_TYPES[t].slot] || []).push(t);
const SLOT_KEYS = Object.keys(SLOT_TYPES);
function pickType(L = 9999) {
  const slot = pick(SLOT_KEYS);
  const list = SLOT_TYPES[slot].filter((t) => (R.WEAPON_UNLOCK[t] || 1) <= L);
  return pick(list.length ? list : SLOT_TYPES[slot].filter((t) => (R.WEAPON_UNLOCK[t] || 1) <= 1));
}

function primaryStats(type, L, m) {
  const T = R.ITEM_TYPES[type];
  const s = {};
  switch (T.slot) {
    case 'weapon': s.atk = (5 + 2.4 * L) * m * T.atkMul; break;
    case 'armor':  s.def = (3 + 1.4 * L) * m; s.hp = (30 + 14 * L) * m; break;
    case 'helmet': s.def = (2 + 0.8 * L) * m; s.hp = (15 + 7 * L) * m; break;
    case 'boots':  s.def = (1.5 + 0.6 * L) * m; s.spd = 1.5 + 0.6 * m; break;
    case 'ring':   s.atk = (2 + 0.9 * L) * m; s.crit = 1 + 0.5 * m; break;
    case 'amulet': s.hp = (20 + 10 * L) * m; s.cdmg = 5 + 3 * m; break;
  }
  for (const k of Object.keys(s)) {
    s[k] *= rnd(0.92, 1.08);
    s[k] = PCT_STATS.has(k) ? round1(s[k]) : Math.max(1, Math.floor(s[k]));
  }
  return s;
}

function affixValue(stat, L, m) {
  const f = 0.6 + 0.4 * m;
  let v;
  switch (stat) {
    case 'atk':  v = (1.2 + 0.55 * L) * f; break;
    case 'def':  v = (0.8 + 0.4 * L) * f; break;
    case 'hp':   v = (8 + 3.5 * L) * f; break;
    case 'crit': v = (0.5 + Math.min(L, 250) * 0.004) * f; break;
    case 'cdmg': v = (3 + Math.min(L, 250) * 0.02) * f; break;
    case 'spd':  v = 0.5 * f; break;
    default: v = 0;
  }
  v *= rnd(0.7, 1.3);
  return PCT_STATS.has(stat) ? round1(v) : Math.max(1, Math.floor(v));
}

function rollAffixes(count, L, m) {
  const pool = ['atk', 'def', 'hp', 'crit', 'cdmg', 'spd'];
  const out = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(random() * pool.length);
    const stat = pool.splice(idx, 1)[0];
    out.push({ s: stat, v: affixValue(stat, L, m) });
  }
  return out;
}

/** Fabrique un objet (sans identifiant : la base de données le donnera). */
function generateItem({ type, ilvl, rarity }) {
  const L0 = Math.max(1, Math.floor(ilvl));
  type = type || pickType(L0);
  const rar = R.RARITIES[rarity];
  const L = Math.max(1, Math.floor(ilvl));
  const item = {
    ty: type,
    r: rarity,
    il: L,
    up: 0,
    p: primaryStats(type, L, rar.mult),
    a: rollAffixes(rar.affixes, L, rar.mult),
    sp: null,
    nm: '',
  };
  if (rarity === 7) {
    item.sp = pick(R.SPECIAL_IDS);
    item.nm = R.UNIQUE_NAMES[type];
  } else {
    item.nm = `${R.ITEM_TYPES[type].name} ${pick(R.NAME_PARTS[rarity])}`;
  }
  return item;
}

/** Statistiques réelles d'un objet (base + bonus, multipliées par l'amélioration). */
function effectiveStats(item) {
  const sum = {};
  for (const k of Object.keys(item.p)) sum[k] = (sum[k] || 0) + item.p[k];
  for (const a of item.a) sum[a.s] = (sum[a.s] || 0) + a.v;
  const out = {};
  for (const k of Object.keys(sum)) {
    if (PCT_STATS.has(k)) out[k] = round1(sum[k] * (1 + 0.04 * item.up));
    else out[k] = Math.floor(sum[k] * (1 + 0.12 * item.up));
  }
  return out;
}
function specialValue(item) {
  if (!item.sp) return 0;
  const S = R.SPECIALS[item.sp];
  return round1(S.base + S.perUp * item.up);
}
function slotOf(item) { return R.ITEM_TYPES[item.ty].slot; }
function requiredLevel(item) { return Math.max(1, Math.ceil(item.il * 0.75), R.WEAPON_UNLOCK[item.ty] || 1); }

// ---------- Économie des objets ----------
function sellValue(item) {
  const m = R.RARITIES[item.r].mult;
  return Math.floor((8 + 3.5 * item.il) * Math.pow(m, 1.3) * (1 + item.up * 0.35));
}
function salvageYield(item) {
  const r = item.r;
  return {
    materials: Math.ceil(1 + r * r * 1.5 + item.il / 20) + item.up,
    crystals: r >= 3 ? r - 2 : 0,
  };
}
function upgradeChance(up) {
  if (up < 5) return 1;
  return Math.max(0.25, 0.95 - 0.05 * (up - 4));
}
function upgradeCost(item) {
  const up = item.up;
  return {
    gold: Math.floor((40 + 12 * item.il) * Math.pow(1.28, up) * (1 + item.r * 0.15)),
    stones: 1 + Math.floor(up / 2),
    chance: upgradeChance(up),
  };
}
function reforgeCost(item) {
  return {
    crystals: 1 + item.r * 2,
    gold: Math.floor(100 + 25 * item.il * (item.r + 1)),
  };
}
function reroll(item) {
  const rar = R.RARITIES[item.r];
  item.a = rollAffixes(rar.affixes, item.il, rar.mult);
  return item;
}

/** Note de puissance d'un objet (sert à comparer deux objets du même emplacement). */
function score(item) {
  const e = effectiveStats(item);
  return (e.atk || 0) * 3 + (e.def || 0) * 2.5 + (e.hp || 0) * 0.25 + (e.crit || 0) * 8 + (e.cdmg || 0) * 1.5 + (e.spd || 0) * 8;
}

/** Version envoyée au client (inclut les stats calculées). */
function toClient(id, item, equippedSlot) {
  return {
    id, ty: item.ty, nm: item.nm, r: item.r, il: item.il, up: item.up,
    st: effectiveStats(item), sp: item.sp, spv: specialValue(item),
    rq: requiredLevel(item), eq: equippedSlot || null, v: sellValue(item),
  };
}

module.exports = {
  rollRarity, generateItem, effectiveStats, specialValue, slotOf, requiredLevel,
  sellValue, salvageYield, upgradeChance, upgradeCost, reforgeCost, reroll, toClient, rnd, pick, pickType, withSeed, score,
};
