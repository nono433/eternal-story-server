'use strict';
// ============================================================
//  PANNEAU D'ADMINISTRATION (voir et supprimer le stuff des joueurs en ligne)
//  Accès : le compte nommé ADMIN_NAME (par défaut « zaz ») ET le code ADMIN_CODE (par défaut « 123456 »).
//  Sur Render, tu peux définir les variables d'environnement ADMIN_NAME et ADMIN_CODE pour changer le code
//  sans toucher au programme. Tout est vérifié côté serveur : le client ne décide de rien.
// ============================================================
const DB = require('./db');
const Items = require('./items');
const R = require('./rules');
const { note, sync } = require('./sync');

const ADMIN_NAME = String(process.env.ADMIN_NAME || 'zaz').toLowerCase();
const ADMIN_CODE = String(process.env.ADMIN_CODE || '123456');
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;

const viewOf = (t) => ({ id: t.id, name: t.name, level: t.level, cls: t.cls, gold: t.gold | 0, crystals: t.crystals | 0, items: t.clientItems() });
const isAdmin = (p) => p.isAdmin === true && String(p.name).toLowerCase() === ADMIN_NAME;
const log = (p, txt) => console.log(`[ADMIN ${p.name}] ${txt}`);

/** m.t : admin_login | admin_list | admin_view | admin_del | admin_delall ; listPlayers() : tous les joueurs en ligne. */
function handle(p, m, listPlayers) {
  const reply = (o) => p.send({ t: 'admin', ...o });
  if (m.t === 'admin_login') {
    if (String(p.name).toLowerCase() !== ADMIN_NAME) return reply({ ok: false, m: "Ce compte n'est pas administrateur." });
    if (p.adminLockUntil && Date.now() < p.adminLockUntil) return reply({ ok: false, m: 'Trop d\'essais : réessaie dans quelques minutes.' });
    if (String(m.code) === ADMIN_CODE) { p.isAdmin = true; p.adminFails = 0; log(p, 'connexion admin'); return reply({ ok: true, login: true, cheats: p.cheats || {} }); }
    p.adminFails = (p.adminFails | 0) + 1;
    if (p.adminFails >= MAX_FAILS) { p.adminLockUntil = Date.now() + LOCK_MS; p.adminFails = 0; }
    return reply({ ok: false, m: 'Code incorrect.' });
  }
  if (!isAdmin(p)) return reply({ ok: false, m: 'Accès refusé.', denied: true });
  if (!p.cheats) p.cheats = {};
  const find = (pid) => listPlayers().find((q) => q.id === Number(pid));
  switch (m.t) {
    case 'admin_list': {
      return reply({
        ok: true,
        players: listPlayers().map((q) => ({
          id: q.id, name: q.name, level: q.level, cls: q.cls, power: q.power | 0, gold: q.gold | 0, crystals: q.crystals | 0,
          mode: q.world ? q.world.mode : '', items: q.items.size,
        })).sort((a, b) => a.name.localeCompare(b.name)),
      });
    }
    case 'admin_view': {
      const t = find(m.pid);
      if (!t) return reply({ ok: false, m: 'Joueur introuvable (hors ligne ?).' });
      return reply({ ok: true, view: viewOf(t) });
    }
    case 'admin_del': {
      const t = find(m.pid);
      const iid = Number(m.iid);
      if (!t || !t.items.has(iid)) return reply({ ok: false, m: 'Objet introuvable.' });
      const it = t.items.get(iid);
      const slot = t.slotOfItem(iid);
      if (slot) { DB.setEquipped(t.id, iid, null); delete t.equipped[slot]; }
      t.removeItem(iid);
      t.recompute();
      t.hp = Math.min(t.hp, t.maxHp);
      sync(t);
      note(t, 'Un administrateur a retiré un objet de ton équipement.');
      log(p, `supprime « ${it.nm} » (${R.RARITIES[it.r] ? R.RARITIES[it.r].name : it.r}) de ${t.name}`);
      return reply({ ok: true, deleted: iid, view: viewOf(t) });
    }
    case 'admin_delall': {
      const t = find(m.pid);
      if (!t) return reply({ ok: false, m: 'Joueur introuvable.' });
      const onlyBag = m.scope === 'bag';
      let n = 0;
      for (const iid of [...t.items.keys()]) {
        const slot = t.slotOfItem(iid);
        if (slot && onlyBag) continue;
        if (slot) { DB.setEquipped(t.id, iid, null); delete t.equipped[slot]; }
        t.removeItem(iid);
        n++;
      }
      t.recompute();
      t.hp = Math.min(t.hp, t.maxHp);
      sync(t);
      note(t, 'Un administrateur a retiré ton équipement.');
      log(p, `supprime ${n} objets de ${t.name} (${onlyBag ? 'sac' : 'tout'})`);
      return reply({ ok: true, view: viewOf(t) });
    }
    case 'admin_kick': case 'admin_ban': {
      const t = find(m.pid);
      if (!t) return reply({ ok: false, m: 'Joueur introuvable (hors ligne ?).' });
      if (t.id === p.id) return reply({ ok: false, m: 'Tu ne peux pas te faire ça à toi-même.' });
      const ban = m.t === 'admin_ban';
      const why = String(m.reason || '').slice(0, 80);
      if (ban) DB.setBan(t.id, true, why);
      t.send({ t: 'kicked', m: ban ? 'Tu as été banni' + (why ? ' : ' + why : '.') : 'Tu as été expulsé par un administrateur.' });
      const w = t.world;
      w.removePlayer(t);
      try { t.ws.close(4002, ban ? 'banni' : 'expulsé'); } catch (_) { /* déjà fermé */ }
      log(p, `${ban ? 'BANNIT' : 'expulse'} ${t.name}${why ? ' (' + why + ')' : ''}`);
      return reply({ ok: true, m: `${t.name} ${ban ? 'banni' : 'expulsé'}.`, bans: DB.listBans(), refresh: true });
    }
    case 'admin_cheat': {   // options de triche (uniquement pour l'admin, sur son propre personnage)
      const k = String(m.k);
      if (!['god', 'energy', 'nocd', 'onehit', 'speed', 'aim'].includes(k)) return reply({ ok: false, m: 'Option inconnue.' });
      p.cheats[k] = !!m.v;
      log(p, `triche ${k} = ${p.cheats[k]}`);
      return reply({ ok: true, cheats: p.cheats, m: `${k} : ${p.cheats[k] ? 'activé' : 'désactivé'}` });
    }
    case 'admin_self': {   // actions rapides sur son propre personnage
      const a = String(m.a);
      const n = Math.max(1, Math.min(100, Number(m.n) | 0 || 1));
      if (a === 'heal') { p.hp = p.maxHp; p.energy = p.maxEnergy; p.meDirty = true; }
      else if (a === 'gold') p.gold += 100000;
      else if (a === 'crystals') { p.crystals += 100; p.relics += 10; p.materials += 500; p.stones += 50; }
      else if (a === 'level') { for (let i = 0; i < n; i++) p.gainXp(R.xpToNext(p.level) - p.xp); }
      else if (a === 'sp') p.skillPoints += 20;
      else if (a === 'clear') {
        const w = p.world; let c = 0;
        for (const mo of [...w.monsters.values()]) { if (mo.hp > 0 && !mo.dead) { w.applyDamage(p, mo, mo.hp + 1, false, { noElem: true }, w.attOf(p)); c++; } }
        note(p, `${c} monstre(s) éliminé(s).`);
      } else return reply({ ok: false, m: 'Action inconnue.' });
      p.recompute(); p.dirty = true; sync(p);
      log(p, `action ${a}`);
      return reply({ ok: true, m: 'Fait.' });
    }
    case 'admin_bans': return reply({ ok: true, bans: DB.listBans() });
    case 'admin_unban': {
      const acc = DB.getAccountByName(String(m.name || ''));
      if (!acc) return reply({ ok: false, m: 'Compte introuvable.' });
      DB.setBan(acc.id, false);
      log(p, `débannit ${acc.username}`);
      return reply({ ok: true, m: `${acc.username} débanni.`, bans: DB.listBans() });
    }
    case 'admin_say': {
      const txt = String(m.text || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 140);
      if (!txt) return reply({ ok: false, m: 'Message vide.' });
      for (const q of listPlayers()) { q.send({ t: 'chat', n: '', m: '📢 ANNONCE : ' + txt, sys: 1 }); q.send({ t: 'note', m: '📢 ' + txt }); }
      log(p, `annonce : ${txt}`);
      return reply({ ok: true, m: 'Annonce envoyée.' });
    }
    default: return undefined;
  }
}

module.exports = { handle };
