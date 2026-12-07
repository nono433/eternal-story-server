'use strict';
// ============================================================
//  Échange d'objets entre deux joueurs (avec confirmation des deux côtés)
//  Rien ne bouge tant que les deux n'ont pas confirmé la MÊME offre : toute modification annule les confirmations.
// ============================================================
const C = require('./config');
const DB = require('./db');
const { sync } = require('./sync');

const ACTIONS = new Set(['trade_req', 'trade_accept', 'trade_decline', 'trade_add', 'trade_remove', 'trade_gold', 'trade_ok', 'trade_cancel']);
const MAX_ITEMS = 12;
const trades = new Map();      // id -> { id, a, b, offer: {a:{items:Set,gold}, b:{...}}, ok: {a,b}, t }
const invites = new Map();     // id invité -> { from, name, t }
let nextId = 1;

const note = (p, m) => p.send({ t: 'note', m });

function tradeOf(p) { return p.tradeId ? trades.get(p.tradeId) || null : null; }
const sideOf = (tr, p) => (tr.a === p.id ? 'a' : 'b');

function view(tr, p, all) {
  const me = sideOf(tr, p), other = me === 'a' ? 'b' : 'a';
  const op = all.get(tr[other]);
  const mine = all.get(tr[me]);
  const pack = (side, owner) => ({
    items: [...tr.offer[side].items].filter((id) => owner && owner.items.has(id)).map((id) => owner.clientItem(id)),
    gold: tr.offer[side].gold, ok: tr.ok[side] ? 1 : 0,
  });
  return { t: 'trade', with: op ? op.name : '?', mine: pack(me, mine), theirs: pack(other, op) };
}

function push(tr, all) {
  for (const id of [tr.a, tr.b]) { const q = all.get(id); if (q) q.send(view(tr, q, all)); }
}

function close(tr, all, why) {
  trades.delete(tr.id);
  for (const id of [tr.a, tr.b]) {
    const q = all.get(id);
    if (!q) continue;
    q.tradeId = 0;
    q.send({ t: 'trade', closed: 1 });
    if (why) note(q, why);
  }
}

function cancelFor(p, listPlayers) {
  invites.delete(p.id);
  const tr = tradeOf(p);
  if (tr) close(tr, new Map(listPlayers().map((q) => [q.id, q])), `Échange annulé (${p.name} est parti).`);
}

function find(name, list) {
  const n = String(name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().toLowerCase();
  return n ? list.find((q) => q.name.toLowerCase() === n) || null : null;
}

function execute(tr, all) {
  const a = all.get(tr.a), b = all.get(tr.b);
  if (!a || !b) return close(tr, all, 'Échange annulé.');
  const oa = tr.offer.a, ob = tr.offer.b;
  const check = (q, o, other, oOther) => {
    for (const id of o.items) if (!q.items.has(id) || q.isEquipped(id)) return 'Un objet proposé n\'est plus disponible (ou est équipé).';
    if (o.gold > q.gold) return `${q.name} n'a pas assez de crédits.`;
    if (q.inventoryCount() - o.items.size + oOther.items.size > C.INVENTORY_SIZE) return `Le sac de ${q.name} serait plein.`;
    return null;
  };
  const err = check(a, oa, b, ob) || check(b, ob, a, oa);
  if (err) { tr.ok.a = tr.ok.b = false; push(tr, all); for (const q of [a, b]) note(q, err); return undefined; }
  DB.tx(() => {
    const moveA = [...oa.items].map((id) => a.items.get(id));
    const moveB = [...ob.items].map((id) => b.items.get(id));
    for (const id of oa.items) a.removeItem(id);
    for (const id of ob.items) b.removeItem(id);
    for (const d of moveA) b.addItem(d);
    for (const d of moveB) a.addItem(d);
    a.gold += ob.gold - oa.gold;
    b.gold += oa.gold - ob.gold;
  });
  console.log(`[ECHANGE] ${a.name} (${oa.items.size} obj, ${oa.gold} cr) <-> ${b.name} (${ob.items.size} obj, ${ob.gold} cr)`);
  a.meDirty = b.meDirty = true; a.dirty = b.dirty = true;
  close(tr, all, null);
  for (const q of [a, b]) { try { sync(q); } catch (e) { console.error(e); } note(q, 'Échange terminé !'); }
  return undefined;
}

function handle(p, m, listPlayers) {
  const list = listPlayers();
  const all = new Map(list.map((q) => [q.id, q]));
  const tr = tradeOf(p);
  switch (m.t) {
    case 'trade_req': {
      if (tr) return note(p, 'Tu es déjà en échange.');
      if (!p.alive) return note(p, 'Impossible maintenant.');
      const q = find(m.name, list);
      if (!q || q.id === p.id) return note(p, 'Joueur introuvable (il doit être en ligne).');
      if (q.tradeId) return note(p, `${q.name} est déjà en échange.`);
      invites.set(q.id, { from: p.id, name: p.name, t: Date.now() });
      note(p, `Demande d'échange envoyée à ${q.name}.`);
      q.send({ t: 'chat', n: '', m: `${p.name} te propose un échange : tape /echange-oui pour accepter ou /echange-non pour refuser.`, sys: 1 });
      return q.send({ t: 'trade_inv', from: p.name });
    }
    case 'trade_decline': {
      const inv = invites.get(p.id);
      invites.delete(p.id);
      if (inv) { const c = all.get(inv.from); if (c) note(c, `${p.name} a refusé l'échange.`); }
      return undefined;
    }
    case 'trade_accept': {
      const inv = invites.get(p.id);
      invites.delete(p.id);
      if (!inv || Date.now() - inv.t > 60000) return note(p, 'Aucune demande d\'échange en attente.');
      const o = all.get(inv.from);
      if (!o || tr || o.tradeId) return note(p, 'Échange impossible (le joueur est parti ou occupé).');
      const t2 = { id: nextId++, a: o.id, b: p.id, offer: { a: { items: new Set(), gold: 0 }, b: { items: new Set(), gold: 0 } }, ok: { a: false, b: false }, t: Date.now() };
      trades.set(t2.id, t2);
      o.tradeId = p.tradeId = t2.id;
      return push(t2, all);
    }
    default: break;
  }
  if (!tr) return undefined;
  if (Date.now() - tr.t > 10 * 60 * 1000) return close(tr, all, 'Échange expiré.');
  const side = sideOf(tr, p);
  const mine = tr.offer[side];
  switch (m.t) {
    case 'trade_cancel': return close(tr, all, `Échange annulé par ${p.name}.`);
    case 'trade_add': {
      const id = Math.floor(Number(m.iid));
      if (!p.items.has(id) || p.isEquipped(id)) return note(p, 'Objet indisponible (déséquipe-le d\'abord).');
      if (mine.items.size >= MAX_ITEMS && !mine.items.has(id)) return note(p, `${MAX_ITEMS} objets maximum.`);
      mine.items.add(id);
      break;
    }
    case 'trade_remove': mine.items.delete(Math.floor(Number(m.iid))); break;
    case 'trade_gold': mine.gold = Math.max(0, Math.min(p.gold, Math.floor(Number(m.gold)) || 0)); break;
    case 'trade_ok': {
      tr.ok[side] = true;
      if (tr.ok.a && tr.ok.b) return execute(tr, all);
      return push(tr, all);
    }
    default: return undefined;
  }
  tr.ok.a = tr.ok.b = false;     // toute modification annule les confirmations
  return push(tr, all);
}

module.exports = { ACTIONS, handle, cancelFor };
