'use strict';
// ============================================================
//  Social : groupes (XP partagée), amis, messages privés
//  Les groupes vivent en mémoire (ils disparaissent quand tout le monde part) ; la liste d'amis est en base.
// ============================================================
const DB = require('./db');
const R = require('./rules');

DB.db.exec(`CREATE TABLE IF NOT EXISTS friends (
  player_id INTEGER NOT NULL, friend_id INTEGER NOT NULL, PRIMARY KEY (player_id, friend_id)
)`);
const qAddFriend = DB.db.prepare('INSERT OR IGNORE INTO friends (player_id, friend_id) VALUES (?, ?)');
const qDelFriend = DB.db.prepare('DELETE FROM friends WHERE player_id = ? AND friend_id = ?');
const qFriends = DB.db.prepare('SELECT f.friend_id AS id, p.name AS name, p.level AS level FROM friends f JOIN players p ON p.account_id = f.friend_id WHERE f.player_id = ?');
const qByName = DB.db.prepare('SELECT account_id AS id, name FROM players WHERE name = ? COLLATE NOCASE');

const MAX_PARTY = 4;
const SHARE_RANGE = 1500;          // distance max pour partager l'XP d'un monstre
const parties = new Map();         // id -> { id, leader, members: Set(playerId) }
const invites = new Map();         // id du joueur invité -> { from, name, partyId|null, t }
let nextParty = 1;

const ACTIONS = new Set(['soc_list', 'soc_invite', 'soc_accept', 'soc_decline', 'soc_leave', 'soc_kick', 'soc_friend', 'soc_unfriend', 'soc_whisper', 'soc_pchat']);

const note = (p, m) => p.send({ t: 'note', m });
const sys = (p, m) => p.send({ t: 'chat', n: '', m, sys: 1 });
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);

function partyOf(p) { return p.partyId ? parties.get(p.partyId) || null : null; }

function members(party, listPlayers) {
  const all = new Map(listPlayers().map((q) => [q.id, q]));
  return [...party.members].map((id) => all.get(id)).filter(Boolean);
}

/** Retire un joueur de son groupe (déconnexion, départ ou exclusion). */
function leave(p, listPlayers) {
  const party = partyOf(p);
  p.partyId = 0;
  if (!party) return;
  party.members.delete(p.id);
  if (!party.members.size) { parties.delete(party.id); return; }
  if (party.leader === p.id) party.leader = [...party.members][0];
  if (listPlayers) {
    const ms = members(party, listPlayers);
    for (const q of ms) sys(q, `${p.name} a quitté le groupe.`);
    if (ms.length === 1) { ms[0].partyId = 0; parties.delete(party.id); sys(ms[0], 'Le groupe est dissous.'); }
  }
}

/** Les compagnons de groupe proches d'un point (monde identique). */
function nearMates(p, x, y, listPlayers) {
  const party = partyOf(p);
  if (!party) return [];
  return members(party, listPlayers).filter((q) => q.id !== p.id && q.alive && q.world === p.world && Math.hypot(q.x - x, q.y - y) <= SHARE_RANGE);
}

function view(p, listPlayers) {
  const party = partyOf(p);
  const inv = invites.get(p.id);
  const online = new Map(listPlayers().map((q) => [q.id, q]));
  return {
    t: 'soc',
    who: [...online.values()].filter((q) => q.id !== p.id).map((q) => ({ id: q.id, name: q.name, level: q.level, mode: q.world ? q.world.mode : '' })),
    party: party ? { leader: party.leader, members: members(party, listPlayers).map((q) => ({ id: q.id, name: q.name, level: q.level, hp: Math.round(q.hp), mhp: Math.round(q.maxHp) })) } : null,
    friends: qFriends.all(p.id).map((f) => ({ id: f.id, name: f.name, level: f.level, online: online.has(f.id) ? 1 : 0 })),
    invite: inv && Date.now() - inv.t < 60000 ? { from: inv.name } : null,
  };
}

function find(name, listPlayers) {
  const n = clean(name, 24).toLowerCase();
  if (!n) return null;
  return listPlayers().find((q) => q.name.toLowerCase() === n) || null;
}

function handle(p, m, listPlayers) {
  switch (m.t) {
    case 'soc_list': return p.send(view(p, listPlayers));
    case 'soc_invite': {
      const q = find(m.name, listPlayers);
      if (!q) return note(p, 'Joueur introuvable (il doit être en ligne).');
      if (q.id === p.id) return note(p, 'Tu ne peux pas t\'inviter toi-même.');
      if (q.partyId && q.partyId === p.partyId) return note(p, `${q.name} est déjà dans ton groupe.`);
      if (q.partyId) return note(p, `${q.name} est déjà dans un autre groupe.`);
      const party = partyOf(p);
      if (party && party.leader !== p.id) return note(p, 'Seul le chef du groupe peut inviter.');
      if (party && party.members.size >= MAX_PARTY) return note(p, `Groupe complet (${MAX_PARTY} joueurs max).`);
      invites.set(q.id, { from: p.id, name: p.name, t: Date.now() });
      note(p, `Invitation envoyée à ${q.name}.`);
      q.send({ t: 'soc_inv', from: p.name });
      return sys(q, `${p.name} t'invite dans son groupe : tape /oui pour accepter ou /non pour refuser.`);
    }
    case 'soc_accept': {
      const inv = invites.get(p.id);
      if (!inv || Date.now() - inv.t > 60000) { invites.delete(p.id); return note(p, 'Aucune invitation en attente.'); }
      invites.delete(p.id);
      const chief = listPlayers().find((q) => q.id === inv.from);
      if (!chief) return note(p, 'Le joueur qui t\'a invité est parti.');
      if (p.partyId) return note(p, 'Quitte d\'abord ton groupe.');
      let party = partyOf(chief);
      if (!party) {
        party = { id: nextParty++, leader: chief.id, members: new Set([chief.id]) };
        parties.set(party.id, party);
        chief.partyId = party.id;
      }
      if (party.members.size >= MAX_PARTY) return note(p, 'Ce groupe est complet.');
      party.members.add(p.id);
      p.partyId = party.id;
      for (const q of members(party, listPlayers)) sys(q, `${p.name} a rejoint le groupe ! L'XP des monstres est partagée.`);
      return undefined;
    }
    case 'soc_decline': {
      const inv = invites.get(p.id);
      invites.delete(p.id);
      if (inv) { const c = listPlayers().find((q) => q.id === inv.from); if (c) note(c, `${p.name} a refusé ton invitation.`); }
      return note(p, 'Invitation refusée.');
    }
    case 'soc_leave': {
      if (!partyOf(p)) return note(p, 'Tu n\'es dans aucun groupe.');
      leave(p, listPlayers);
      return note(p, 'Tu as quitté le groupe.');
    }
    case 'soc_kick': {
      const party = partyOf(p);
      if (!party || party.leader !== p.id) return note(p, 'Seul le chef peut exclure.');
      const q = listPlayers().find((x) => x.id === Number(m.id));
      if (!q || q.partyId !== p.partyId || q.id === p.id) return undefined;
      leave(q, listPlayers);
      note(q, 'Tu as été exclu du groupe.');
      return note(p, `${q.name} a été exclu.`);
    }
    case 'soc_friend': {
      let target = find(m.name, listPlayers);
      if (!target) { const row = qByName.get(clean(m.name, 24)); if (row) target = row; }
      if (!target) return note(p, 'Joueur introuvable.');
      if (target.id === p.id) return note(p, 'C\'est toi !');
      if (qFriends.all(p.id).length >= 50) return note(p, 'Liste d\'amis pleine (50).');
      qAddFriend.run(p.id, target.id);
      return note(p, `${target.name} est maintenant dans tes amis.`);
    }
    case 'soc_unfriend': {
      qDelFriend.run(p.id, Number(m.id) || 0);
      return p.send(view(p, listPlayers));
    }
    case 'soc_whisper': {
      const text = clean(m.m, 120);
      if (!text) return undefined;
      const now = Date.now();
      if (now - (p.lastChat || 0) < 700) return undefined;
      p.lastChat = now;
      const q = find(m.name, listPlayers);
      if (!q) return note(p, 'Joueur introuvable (il doit être en ligne).');
      q.send({ t: 'chat', n: p.name, m: text, w: 1 });
      return p.send({ t: 'chat', n: 'à ' + q.name, m: text, w: 1 });
    }
    case 'soc_pchat': {
      const party = partyOf(p);
      const text = clean(m.m, 120);
      if (!party) return note(p, 'Tu n\'es dans aucun groupe.');
      if (!text) return undefined;
      const now = Date.now();
      if (now - (p.lastChat || 0) < 700) return undefined;
      p.lastChat = now;
      for (const q of members(party, listPlayers)) q.send({ t: 'chat', n: p.name, m: text, party: 1 });
      return undefined;
    }
    default: return undefined;
  }
}

/** XP bonus : +10 % par compagnon proche (max +30 %) pour ceux qui ont participé au combat. */
function xpBonus(p, x, y, listPlayers) {
  return 1 + Math.min(3, nearMates(p, x, y, listPlayers).length) * 0.1;
}

/** Les compagnons proches qui n'ont pas frappé reçoivent la moitié de l'XP. */
function shareXp(winners, m, world, listPlayers) {
  const done = new Set(winners.map((w) => w.id));
  for (const w of winners) {
    for (const q of nearMates(w, m.x, m.y, listPlayers)) {
      if (done.has(q.id)) continue;
      done.add(q.id);
      const rw = R.monsterRewards(m.level, m.d, m.champion);
      const xp = Math.max(1, Math.floor(rw.xp * 0.5 * R.levelFactor(m.level - q.level) * (q.pas.xp || 1)));
      const lv = q.gainXp(xp);
      q.send({ t: 'note', m: `+${xp} XP (groupe)` });
      if (lv) world.emit({ e: 'lvl', x: q.x, y: q.y, id: q.id });
      q.meDirty = true; q.dirty = true;
    }
  }
}

module.exports = { ACTIONS, handle, leave, xpBonus, shareXp };
