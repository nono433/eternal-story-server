'use strict';
// ============================================================
//  BOUTIQUE : provisions, marchand ambulant (stock qui change), rachat.
//  Tout est décidé par le serveur : le client ne peut envoyer que
//  « j'achète l'article n° X » ; les prix et les stocks viennent d'ici.
// ============================================================
const crypto = require('node:crypto');
const R = require('./rules');
const C = require('./config');
const Items = require('./items');
const { note, sync } = require('./sync');

const int = (v, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

// ---------- Provisions (toujours en vente) ----------
// packs : [quantité, remise]. daily : limite d'achats par jour et par joueur.
const GOODS = {
  potion: {
    name: 'Trousse de soins', res: 'potions', per: 1, price: R.potionPrice, cap: 99,
    packs: [[1, 0], [10, 0.10], [25, 0.15]],
    desc: 'Rend 40% de vos PV (touche E). 99 maximum.',
  },
  cons_adren: {
    name: R.CONSUMABLES.adren.name, res: 'adren', per: 1, price: R.CONSUMABLES.adren.price, cap: 99,
    packs: [[1, 0], [5, 0.05], [10, 0.10]],
    desc: R.CONSUMABLES.adren.desc,
  },
  cons_plate: {
    name: R.CONSUMABLES.plate.name, res: 'plates', per: 1, price: R.CONSUMABLES.plate.price, cap: 99,
    packs: [[1, 0], [5, 0.05], [10, 0.10]],
    desc: R.CONSUMABLES.plate.desc,
  },
  cons_ration: {
    name: R.CONSUMABLES.ration.name, res: 'rations', per: 1, price: R.CONSUMABLES.ration.price, cap: 99,
    packs: [[1, 0], [5, 0.05], [10, 0.10]],
    desc: R.CONSUMABLES.ration.desc,
  },
  cons_drink: {
    name: R.CONSUMABLES.drink.name, res: 'drinks', per: 1, price: R.CONSUMABLES.drink.price, cap: 99,
    packs: [[1, 0], [5, 0.05], [10, 0.10]],
    desc: R.CONSUMABLES.drink.desc,
  },
  stone: {
    name: "Pierre d'amélioration", res: 'stones', per: 1, price: R.stonePrice, cap: 9999,
    packs: [[1, 0], [10, 0.10], [25, 0.15]],
    desc: 'Indispensable à la forge pour améliorer un objet.',
  },
  mat: {
    name: 'Lot de 10 matériaux', res: 'materials', per: 10, price: R.materialsPrice10, cap: 99999,
    packs: [[1, 0], [5, 0.10], [10, 0.15]],
    desc: 'Pour fabriquer des objets à la forge.',
  },
  crystal: {
    name: 'Cristal', res: 'crystals', per: 1, price: (L) => 250 + 40 * L, cap: 99999, daily: 10,
    packs: [[1, 0], [5, 0.05]],
    desc: 'Sert à reforger et à la fabrication avancée. Limité chaque jour.',
  },
  relic: {
    name: 'Relique', res: 'relics', per: 1, price: (L) => 4000 + 600 * L, cap: 9999, daily: 2,
    packs: [[1, 0]],
    desc: 'Nécessaire à la fabrication mythique. Très limité chaque jour.',
  },
};
const GOOD_IDS = Object.keys(GOODS);

const packCost = (g, level, q, disc) => Math.max(1, Math.floor(g.price(level) * q * (1 - disc)));

// ---------- Limites journalières (sauvegardées avec le joueur) ----------
const dayNow = () => Math.floor(Date.now() / 86400000);
function today(p) {
  if (!p.shopData || p.shopData.day !== dayNow() || typeof p.shopData.bought !== 'object' || !p.shopData.bought) {
    p.shopData = { day: dayNow(), bought: {} };
  }
  return p.shopData;
}
const boughtToday = (p, id) => {
  const b = today(p).bought;
  return Object.hasOwn(b, id) ? b[id] | 0 : 0;
};

// ---------- Marchand ambulant ----------
const STOCK_SLOTS = ['armor', 'helmet', 'boots', 'ring', 'amulet'];   // plus aucune arme en vente
const STOCK_MARKUP = 10;      // prix d'achat = 10 x la valeur de revente (acheter coûte nettement plus que vendre)
const MAX_REROLLS = 5;
const BUYBACK_MAX = 12;

const rotationMs = () => Math.max(1, C.SHOP_ROTATION_MIN) * 60000;
const rotationId = () => Math.floor(Date.now() / rotationMs());
const rotationLeft = () => Math.max(0, Math.ceil(((rotationId() + 1) * rotationMs() - Date.now()) / 1000));
const seedOf = (str) => crypto.createHash('sha256').update(str).digest().readUInt32BE(0);
const stockPrice = (item) => Math.ceil(Items.sellValue(item) * STOCK_MARKUP);
const rerollCost = (p, rr) => Math.floor(R.potionPrice(p.level) * 4 * (rr + 1));

function makeStock(p, rot, rr) {
  const level = p.level;
  const items = Items.withSeed(seedOf(`${p.id}:${rot}:${rr}`), () => {
    const types = [Items.pick(['armor', 'helmet', 'boots', 'amulet']), ...STOCK_SLOTS];
    const rars = types.map(() => Items.rollRarity({ min: 1, max: 4, bias: 2 }));
    if (Math.max(...rars) < 3) rars[0] = 3; // toujours au moins un objet Épique en vitrine
    return types.map((ty, i) => Items.generateItem({ type: ty, ilvl: level, rarity: rars[i] }));
  });
  return { rot, rr, level, items, sold: new Set() };
}
function ensureStock(p) {
  const rot = rotationId();
  if (!p.stock || p.stock.rot !== rot || p.stock.items.some((it) => R.ITEM_TYPES[it.ty] && R.ITEM_TYPES[it.ty].slot === 'weapon')) p.stock = makeStock(p, rot, 0);
  return p.stock;
}

/** Compare un objet du marchand à ce que le joueur porte déjà à cet emplacement. */
function compare(p, item) {
  const slot = Items.slotOf(item);
  const slots = slot === 'ring' ? ['ring1', 'ring2'] : [slot];
  let worst = null;
  for (const s of slots) {
    const id = p.equipped[s];
    const worn = id && p.items.get(id);
    if (!worn) return { empty: true, cmp: null };
    const sc = Items.score(worn);
    if (worst === null || sc < worst) worst = sc;
  }
  const mine = Items.score(item);
  const cmp = worst > 0 ? Math.round((mine / worst - 1) * 100) : 999;
  return { empty: false, cmp: Math.max(-99, Math.min(999, cmp)) };
}

// ---------- Rachat ----------
/** Mémorise les objets qu'on vient de vendre : on peut les racheter au même prix (jusqu'à la déconnexion). */
function rememberSold(p, list) {
  for (const e of list) p.buyback.push({ bid: ++p.bbSeq, data: e.data, price: e.price });
  while (p.buyback.length > BUYBACK_MAX) p.buyback.shift();
}

// ---------- Ce que voit le client ----------
function view(p) {
  const L = p.level;
  const st = ensureStock(p);
  return {
    t: 'shop',
    goods: GOOD_IDS.map((id) => {
      const g = GOODS[id];
      return {
        id, name: g.name, desc: g.desc, res: g.res, per: g.per, unit: g.price(L), have: p[g.res], cap: g.cap,
        packs: g.packs.map(([q, d]) => ({ q, d, cost: packCost(g, L, q, d), n: q * g.per })),
        daily: g.daily ? { max: g.daily, left: Math.max(0, g.daily - boughtToday(p, id)) } : null,
      };
    }),
    stock: {
      left: rotationLeft(), rr: st.rr, maxRr: MAX_REROLLS, rerollCost: st.rr >= MAX_REROLLS ? null : rerollCost(p, st.rr),
      items: st.items.map((it, i) => ({ i, it: Items.toClient(-(i + 1), it, null), price: stockPrice(it), sold: st.sold.has(i), ...compare(p, it) })),
    },
    back: p.buyback.map((b) => ({ bid: b.bid, it: Items.toClient(-1000 - b.bid, b.data, null), price: b.price })).reverse(),
  };
}
const sendView = (p) => p.send(view(p));
/** Met la boutique à jour chez le client, mais seulement si le joueur l'a déjà ouverte (sinon inutile). */
const refreshIfViewed = (p) => { if (p.stock) sendView(p); };

// ---------- Actions ----------
function buyGood(p, m) {
  let what = m.what, qty = m.qty;
  if (what === 'mat10') { what = 'mat'; qty = 1; } // ancien nom, gardé pour compatibilité
  if (typeof what !== 'string' || !Object.hasOwn(GOODS, what)) return;
  const g = GOODS[what];
  // une quantité inventée (-10, 1e9, "10"...) retombe sur 1 seul article
  const [q, disc] = g.packs.find(([n]) => n === qty) || g.packs[0];
  const units = q * g.per;
  if (p[g.res] + units > g.cap) return note(p, `Maximum ${g.cap} (${g.name}).`);
  if (g.daily) {
    const left = g.daily - boughtToday(p, what);
    if (left < q) return note(p, left <= 0 ? `Limite du jour atteinte (${g.name} : ${g.daily} par jour).` : `Il ne reste que ${left} ${g.name} à acheter aujourd'hui.`);
  }
  const cost = packCost(g, p.level, q, disc);
  if (p.gold < cost) return note(p, `Il vous faut ${cost} crédits.`);
  p.gold -= cost;
  p[g.res] += units;
  if (g.daily) today(p).bought[what] = boughtToday(p, what) + q;
  sync(p);
  sendView(p);
}

function buyStock(p, m) {
  const i = int(m.i, 0, STOCK_SLOTS.length);
  if (i === null) return;
  const st = ensureStock(p);
  if (st.sold.has(i)) return note(p, 'Cet objet est déjà vendu.');
  if (p.inventoryCount() >= C.INVENTORY_SIZE) return note(p, 'Inventaire plein.');
  const item = st.items[i];
  const price = stockPrice(item);
  if (p.gold < price) return note(p, `Il vous faut ${price} crédits.`);
  p.gold -= price;
  st.sold.add(i);
  const id = p.addItem(JSON.parse(JSON.stringify(item)));
  note(p, `Acheté : ${item.nm}`);
  p.send({ t: 'bought', id });
  sync(p);
  sendView(p);
}

function reroll(p) {
  const st = ensureStock(p);
  if (st.rr >= MAX_REROLLS) return note(p, 'Le marchand n\'a plus rien d\'autre à proposer pour le moment.');
  const cost = rerollCost(p, st.rr);
  if (p.gold < cost) return note(p, `Il vous faut ${cost} crédits.`);
  p.gold -= cost;
  p.stock = makeStock(p, st.rot, st.rr + 1);
  sync(p);
  sendView(p);
}

function buyBack(p, m) {
  const bid = int(m.bid, 1, Number.MAX_SAFE_INTEGER);
  const idx = bid === null ? -1 : p.buyback.findIndex((b) => b.bid === bid);
  if (idx < 0) return note(p, 'Cet objet n\'est plus disponible au rachat.');
  const b = p.buyback[idx];
  if (p.inventoryCount() >= C.INVENTORY_SIZE) return note(p, 'Inventaire plein.');
  if (p.gold < b.price) return note(p, `Il vous faut ${b.price} crédits.`);
  p.gold -= b.price;
  p.buyback.splice(idx, 1);
  p.addItem(b.data);
  note(p, `Racheté : ${b.data.nm}`);
  sync(p);
  sendView(p);
}

function handle(p, m) {
  switch (m.t) {
    case 'shop': return sendView(p);
    case 'buy': return buyGood(p, m);
    case 'buystock': return buyStock(p, m);
    case 'shopreroll': return reroll(p);
    case 'buyback': return buyBack(p, m);
    default: return undefined;
  }
}
const ACTIONS = new Set(['shop', 'buy', 'buystock', 'shopreroll', 'buyback']);

module.exports = { handle, ACTIONS, rememberSold, refreshIfViewed, view, GOODS, STOCK_MARKUP, MAX_REROLLS, BUYBACK_MAX, stockPrice, rerollCost, packCost };
