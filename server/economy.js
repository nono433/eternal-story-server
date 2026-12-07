'use strict';
// ============================================================
//  Économie : équipement, vente, forge, fabrication, boutique, compétences.
//  Chaque action est validée par le serveur (propriétaire de l'objet,
//  ressources suffisantes, limites...). Le client ne fait que demander.
// ============================================================
const R = require('./rules');
const C = require('./config');
const Items = require('./items');
const DB = require('./db');
const Shop = require('./shop');
const Quests = require('./quests');
const { note, sync } = require('./sync');


const int = (v, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const idList = (v, max = 100) => {
  if (!Array.isArray(v) || v.length === 0 || v.length > max) return null;
  const out = [];
  for (const x of v) { const n = int(x, 1, Number.MAX_SAFE_INTEGER); if (n === null) return null; out.push(n); }
  return [...new Set(out)];
};
function ownedUnequipped(p, ids) {
  const out = [];
  for (const id of ids) {
    if (!p.items.has(id) || p.isEquipped(id)) return null;
    out.push(id);
  }
  return out;
}

// ---------------------------------------------------------------
function equip(p, m) {
  const id = int(m.id, 1, Number.MAX_SAFE_INTEGER);
  const it = id && p.items.get(id);
  if (!it) return note(p, "Objet introuvable.");
  if (p.isEquipped(id)) return;
  const rq = Items.requiredLevel(it);
  if (p.level < rq) return note(p, `Niveau ${rq} requis pour équiper cet objet.`);
  let slot = Items.slotOf(it);
  if (slot === 'ring') {
    slot = !p.equipped.ring1 ? 'ring1' : !p.equipped.ring2 ? 'ring2' : (m.slot === 'ring2' ? 'ring2' : 'ring1');
  }
  const old = p.equipped[slot];
  DB.tx(() => {
    if (old) DB.setEquipped(p.id, old, null);
    DB.setEquipped(p.id, id, slot);
  });
  p.equipped[slot] = id;
  p.recompute();
  sync(p);
  Shop.refreshIfViewed(p);
}

/** Équipe automatiquement le meilleur objet de chaque emplacement (selon la note de puissance, niveau requis respecté). */
function equipBest(p) {
  const by = {};
  for (const [id, it] of p.items) {
    if (p.level < Items.requiredLevel(it)) continue;
    const slot = Items.slotOf(it);
    (by[slot] = by[slot] || []).push({ id, sc: Items.score(it) });
  }
  const want = {};
  for (const slot of ['weapon', 'armor', 'helmet', 'boots', 'amulet']) {
    const l = (by[slot] || []).sort((a, b) => b.sc - a.sc);
    if (l.length) want[slot] = l[0].id;
  }
  const rings = (by.ring || []).sort((a, b) => b.sc - a.sc);
  if (rings[0]) want.ring1 = rings[0].id;
  if (rings[1]) want.ring2 = rings[1].id;
  let changed = 0;
  DB.tx(() => {
    for (const slot of R.EQUIP_SLOTS) {
      const w = want[slot], cur = p.equipped[slot];
      if (!w || w === cur) continue;
      // un objet déjà porté dans l'autre emplacement d'anneau reste où il est
      if (p.isEquipped(w)) continue;
      if (cur) DB.setEquipped(p.id, cur, null);
      DB.setEquipped(p.id, w, slot);
      p.equipped[slot] = w;
      changed++;
    }
  });
  p.recompute();
  sync(p);
  Shop.refreshIfViewed(p);
  note(p, changed ? `Meilleur équipement mis en place (${changed} changement${changed > 1 ? 's' : ''}).` : 'Tu portes déjà le meilleur équipement.');
}

function unequip(p, m) {
  const slot = m.slot;
  if (!R.EQUIP_SLOTS.includes(slot) || !p.equipped[slot]) return;
  if (p.inventoryCount() >= C.INVENTORY_SIZE) return note(p, 'Inventaire plein.');
  DB.setEquipped(p.id, p.equipped[slot], null);
  delete p.equipped[slot];
  p.recompute();
  sync(p);
  Shop.refreshIfViewed(p);
}

function sell(p, m) {
  const ids = idList(m.ids);
  const own = ids && ownedUnequipped(p, ids);
  if (!own) return note(p, 'Sélection invalide (les objets équipés ne peuvent pas être vendus).');
  let gold = 0;
  const sold = [];
  DB.tx(() => {
    for (const id of own) {
      const data = p.items.get(id), price = Items.sellValue(data);
      gold += price; sold.push({ data, price });
      p.removeItem(id);
    }
  });
  p.gold += gold;
  Shop.rememberSold(p, sold);
  note(p, `Vendu ${own.length} objet(s) pour ${gold} crédits.`);
  sync(p);
  Shop.refreshIfViewed(p);
}

function sellAll(p, m) {
  const maxR = int(m.r, 0, 3); // on ne vend en masse que jusqu'à Épique
  if (maxR === null) return;
  const ids = [...p.items.keys()].filter((id) => !p.isEquipped(id) && p.items.get(id).r <= maxR);
  if (!ids.length) return note(p, 'Aucun objet à vendre.');
  let gold = 0;
  const sold = [];
  DB.tx(() => {
    for (const id of ids) {
      const data = p.items.get(id), price = Items.sellValue(data);
      gold += price; sold.push({ data, price });
      p.removeItem(id);
    }
  });
  p.gold += gold;
  Shop.rememberSold(p, sold);
  note(p, `Vendu ${ids.length} objet(s) pour ${gold} crédits.`);
  sync(p);
  Shop.refreshIfViewed(p);
}

function salvage(p, m) {
  const ids = idList(m.ids);
  const own = ids && ownedUnequipped(p, ids);
  if (!own) return note(p, 'Sélection invalide.');
  let mat = 0, cry = 0;
  DB.tx(() => {
    for (const id of own) {
      const y = Items.salvageYield(p.items.get(id));
      mat += y.materials; cry += y.crystals;
      p.removeItem(id);
    }
  });
  p.materials += mat; p.crystals += cry;
  note(p, `Démantelé : +${mat} matériaux${cry ? `, +${cry} cristaux` : ''}.`);
  sync(p);
}

function upgrade(p, m) {
  const id = int(m.id, 1, Number.MAX_SAFE_INTEGER);
  const it = id && p.items.get(id);
  if (!it) return note(p, 'Objet introuvable.');
  if (it.up >= R.MAX_UPGRADE) return note(p, `Niveau d'amélioration maximal (+${R.MAX_UPGRADE}).`);
  const cost = Items.upgradeCost(it);
  if (p.gold < cost.gold) return note(p, `Il vous faut ${cost.gold} crédits.`);
  if (p.stones < cost.stones) return note(p, `Il vous faut ${cost.stones} pierre(s) d'amélioration.`);
  p.gold -= cost.gold;
  p.stones -= cost.stones;
  Quests.progress(p, 'upgrade');
  const ok = Math.random() < cost.chance;
  if (ok) {
    it.up++;
    DB.updateItem(p.id, id, it);
    if (p.isEquipped(id)) p.recompute();
  }
  p.send({ t: 'forge', kind: 'up', ok, id, up: it.up });
  sync(p);
}

function reforge(p, m) {
  const id = int(m.id, 1, Number.MAX_SAFE_INTEGER);
  const it = id && p.items.get(id);
  if (!it) return note(p, 'Objet introuvable.');
  if (!it.a.length) return note(p, 'Cet objet n\'a aucun bonus à reforger.');
  const cost = Items.reforgeCost(it);
  if (p.gold < cost.gold) return note(p, `Il vous faut ${cost.gold} crédits.`);
  if (p.crystals < cost.crystals) return note(p, `Il vous faut ${cost.crystals} cristaux.`);
  p.gold -= cost.gold;
  p.crystals -= cost.crystals;
  Items.reroll(it);
  DB.updateItem(p.id, id, it);
  if (p.isEquipped(id)) p.recompute();
  p.send({ t: 'forge', kind: 'reforge', ok: true, id });
  sync(p);
}

/** Établi : améliore un composant de l'arme (puissance, cadence, chargeur…). */
function weaponMod(p, m) {
  if (typeof m.k !== 'string' || !Object.hasOwn(R.WEAPON_MODS, m.k)) return;
  const rank = p.wpn.mods[m.k] | 0;
  if (rank >= R.WEAPON_MOD_MAX) return note(p, 'Ce composant est déjà au maximum.');
  if (rank >= R.weaponModCap(p.level)) return note(p, `Ton niveau limite ce composant au rang ${R.weaponModCap(p.level)} : monte de niveau pour aller plus loin.`);
  const c = R.weaponModCost(rank, p.level);
  if (p.gold < c.gold) return note(p, `Il vous faut ${c.gold} crédits.`);
  if (p.materials < c.mat) return note(p, `Il vous faut ${c.mat} matériaux.`);
  p.gold -= c.gold; p.materials -= c.mat;
  p.wpn.mods[m.k] = rank + 1;
  p.dirty = true;
  p.recompute();
  p.send({ t: 'forge', kind: 'wmod', ok: true, k: m.k, rank: rank + 1 });
  sync(p);
}

/** Établi : change le modèle d'arme (les composants améliorés sont gardés). */
function weaponPick(p, m) {
  if (typeof m.ty !== 'string' || !Object.hasOwn(R.WEAPONS, m.ty) || m.ty === 'none' || m.ty === 'sword') return;
  if (p.level < (R.WEAPON_UNLOCK[m.ty] || 1)) return note(p, `Cette arme se débloque au niveau ${R.WEAPON_UNLOCK[m.ty]}.`);
  if (p.weaponType() === m.ty) return;
  p.wpn.ty = m.ty;
  p.dirty = true;
  p.recompute();
  p.ammo = p.wst.mag; p.reloadT = 0;
  note(p, `Arme équipée : ${R.ITEM_TYPES[m.ty].name}.`);
  sync(p);
}

function learn(p, m) {
  // l'ordre des compétences dépend de la classe : on cherche l'emplacement dans le kit du joueur
  const idx = typeof m.id === 'string' ? p.kit.findIndex((s) => s.id === m.id) : -1;
  if (idx < 0) return;
  const sk = p.kit[idx];
  const unlock = R.SLOT_UNLOCK[idx];
  if (p.level < unlock) return note(p, `Niveau ${unlock} requis.`);
  const want = int(m.n, 1, 1000) || 1;
  const cur = p.skills[sk.id] | 0;
  const n = Math.min(want, p.skillPoints, R.MAX_SKILL_RANK - cur);
  if (n <= 0) return note(p, p.skillPoints <= 0 ? 'Aucun point de compétence disponible.' : 'Rang maximal atteint.');
  p.skills[sk.id] = cur + n;
  p.skillPoints -= n;
  const t0 = R.skillTier(cur), t1 = R.skillTier(cur + n);
  if (t1 > t0) note(p, `Évolution ! ${sk.name || sk.id} passe au palier ${R.TIER_NAMES[t1 - 1]}.`);
  sync(p);
}

/** Dépense des points de caractéristiques (gagnés avec les niveaux, donc avec l'expérience). */
function spendStat(p, m) {
  if (typeof m.k !== 'string' || !R.STAT_IDS.includes(m.k)) return;
  const want = int(m.n, 1, 1000) || 1;
  const nd = R.TREE[m.k];
  let bought = 0, why = '';
  while (bought < want) {
    if (p.statPointsFree() < nd.cost) { why = 'Aucun point de compétence disponible.'; break; }
    why = R.treeBlock(p.alloc, m.k, p.level);
    if (why) break;
    p.alloc[m.k] = (p.alloc[m.k] | 0) + 1;
    bought++;
  }
  if (!bought) return note(p, why || 'Impossible.');
  p.recompute();
  sync(p);
}

/** Choix de l'élément : le premier est gratuit, les changements coûtent des crédits. */
function setElement(p, m) {
  const id = m.id;
  if (typeof id !== 'string' || !Object.hasOwn(R.ELEMENTS, id)) return;
  if (p.element === id) return;
  if (p.level < R.ELEMENT_UNLOCKS[id]) return note(p, `L'élément ${R.ELEMENTS[id].name} se débloque au niveau ${R.ELEMENT_UNLOCKS[id]}.`);
  if (p.element) {
    const price = R.elementPrice(p.level);
    if (p.gold < price) return note(p, `Il faut ${price} crédits pour changer d'élément.`);
    p.gold -= price;
  }
  p.element = id;
  if (!p.elRanks[id]) p.elRanks[id] = 1;
  note(p, `Élément actif : ${R.ELEMENTS[id].name} (rang ${p.elRanks[id]}).`);
  sync(p);
}

/** Améliore un élément (rang +1, jusqu'à n fois) contre crédits, cristaux et, aux grands paliers, une relique. */
function upgradeElement(p, m) {
  const id = m.id;
  if (typeof id !== 'string' || !Object.hasOwn(R.ELEMENTS, id)) return;
  let n = Math.max(1, Math.min(10, m.n | 0 || 1)), done = 0, why = '';
  if (!p.elRanks[id]) return note(p, 'Choisis d\'abord cet élément.');
  if (p.elRanks[id] >= p.level) return note(p, `Rang maximum pour ton niveau : monte de niveau pour améliorer cet élément (rang ≤ niveau).`);
  while (done < n && p.elRanks[id] < R.ELEMENT_MAX_RANK && p.elRanks[id] < p.level) {
    const c = R.elementUpCost(p.elRanks[id]);
    if (p.gold < c.gold) { why = `Il faut ${c.gold} crédits.`; break; }
    if (p.crystals < c.crystals) { why = `Il faut ${c.crystals} cristaux.`; break; }
    if (p.relics < c.relics) { why = `Il faut ${c.relics} relique pour franchir ce palier.`; break; }
    p.gold -= c.gold; p.crystals -= c.crystals; p.relics -= c.relics;
    p.elRanks[id]++; done++;
    if (R.ELEMENT_MILESTONES.includes(p.elRanks[id])) note(p, `Évolution ! ${R.ELEMENTS[id].name} atteint le rang ${p.elRanks[id]} : nouveau pouvoir débloqué.`);
  }
  if (!done) return note(p, why || 'Rang maximum atteint.');
  if (!(done > 0 && R.ELEMENT_MILESTONES.includes(p.elRanks[id]))) note(p, `${R.ELEMENTS[id].name} : rang ${p.elRanks[id]}.`);
  p.recompute();
  sync(p);
}

/** Remet tous les points à zéro contre des crédits, pour les répartir autrement. */
function respecStats(p) {
  if (p.statPointsSpent() <= 0) return note(p, 'Aucun point à réinitialiser.');
  const price = R.respecPrice(p.level);
  if (p.gold < price) return note(p, `Il faut ${price} crédits pour réinitialiser tes points.`);
  p.gold -= price;
  p.alloc = {};
  p.recompute();
  note(p, 'Points réinitialisés : tu peux les répartir à nouveau.');
  sync(p);
}

/** Changement de classe : à la Base uniquement. Le premier est gratuit, les points dépensés dans des compétences perdues sont rendus. */
function changeClass(p, m) {
  const id = m.c;
  if (typeof id !== 'string' || !Object.hasOwn(R.CLASSES, id)) return;
  if (id === p.cls) return note(p, 'Vous êtes déjà de cette classe.');
  if (!p.world || !p.world.inSafe(p) || !p.alive) return note(p, 'Rendez-vous à la Base (le cercle doré au centre) pour changer de classe.');
  const cost = p.classChanges === 0 ? 0 : R.classChangeCost(p.level);
  if (p.gold < cost) return note(p, `Il vous faut ${cost} crédits.`);
  p.gold -= cost;
  const next = R.CLASSES[id];
  let refunded = 0;
  for (const sid of Object.keys(p.skills)) {
    if (!next.kit.includes(sid)) { refunded += p.skills[sid] | 0; delete p.skills[sid]; }
  }
  p.skillPoints += refunded;
  p.cls = id;
  p.cl = next;
  p.kit = next.kit.map((k) => R.SKILL_DEFS[k]);
  p.classChanges++;
  p.world.resetSkillState(p);
  p.cds.fill(0);
  p.rageT = 0;
  p.recompute();
  p.hp = Math.min(p.hp, p.maxHp);
  note(p, `Vous êtes maintenant ${next.name}.` + (refunded ? ` ${refunded} point(s) de compétence récupéré(s).` : ''));
  p.urgent = true;
  sync(p);
}

function quote(p, m) {
  const id = int(m.id, 1, Number.MAX_SAFE_INTEGER);
  const it = id && p.items.get(id);
  if (!it) return;
  p.send({
    t: 'quote', id,
    up: it.up >= R.MAX_UPGRADE ? null : Items.upgradeCost(it),
    rf: it.a.length ? Items.reforgeCost(it) : null,
    sell: Items.sellValue(it), salvage: Items.salvageYield(it),
  });
}

function handle(p, m) {
  switch (m.t) {
    case 'element': return setElement(p, m);
    case 'elup': return upgradeElement(p, m);
    case 'equip': return equip(p, m);
    case 'unequip': return unequip(p, m);
    case 'equipbest': return equipBest(p);
    case 'sell': return sell(p, m);
    case 'sellall': return sellAll(p, m);
    case 'salvage': return salvage(p, m);
    case 'upgrade': return upgrade(p, m);
    case 'reforge': return reforge(p, m);
    case 'wmod': return weaponMod(p, m);
    case 'wpick': return weaponPick(p, m);
    case 'learn': return learn(p, m);
    case 'stat': return spendStat(p, m);
    case 'respec': return respecStats(p);
    case 'class': return changeClass(p, m);
    case 'quote': return quote(p, m);
    default: return Shop.ACTIONS.has(m.t) ? Shop.handle(p, m) : undefined;
  }
}
const ACTIONS = new Set(['element', 'elup', 'equip', 'unequip', 'equipbest', 'sell', 'sellall', 'salvage', 'upgrade', 'reforge', 'wmod', 'wpick', 'learn', 'stat', 'respec', 'class', 'quote', ...Shop.ACTIONS]);

module.exports = { handle, ACTIONS };
