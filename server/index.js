'use strict';
// ============================================================
//  ETERNAL ARENA - point d'entrée du serveur
//  Lance : le serveur web (pages du jeu), le serveur WebSocket
//  (temps réel), la base de données et la boucle de jeu.
// ============================================================
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`\n❌ Eternal Arena a besoin de Node.js 22.13 ou plus récent (vous avez ${process.versions.node}).`);
  console.error('   Téléchargez la version "LTS" sur https://nodejs.org puis relancez.\n');
  process.exit(1);
}

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const util = require('util');
const { WebSocketServer } = require('ws');
const Cloud = require('./cloud');

const C = require('./config');
const R = require('./rules');
const DB = require('./db');
const { Player } = require('./player');
const { World, MONSTER_KEYS } = require('./world');
const Economy = require('./economy');
const Quests = require('./quests');
const Keybinds = require('./keybinds');
const Items = require('./items');
const Admin = require('./admin');
const Social = require('./social');
const Trade = require('./trade');
const Rewards = require('./rewards');

const scrypt = util.promisify(crypto.scrypt);
const worlds = { pve: new World('pve'), pvp: new World('pvp') };
const { StoryWorld } = require('./story');
const storyWorlds = new Map();   // id du compte -> son monde d'histoire (privé, ou la salle à plusieurs où il joue)
const rooms = new Map();         // code de salle -> monde d'histoire à plusieurs
const world = worlds.pve; // arène par défaut (clients sans lobby, tests)
const baseWorlds = Object.values(worlds);
const allWorlds = { [Symbol.iterator]: function* () { yield* baseWorlds; yield* new Set(storyWorlds.values()); } };
// vue commune aux deux arènes (récompenses de classement, statistiques)
const SkinModel = require('./skinmodel');
const hub = {
  players: { get: (id) => worlds.pve.players.get(id) || worlds.pvp.players.get(id) || (storyWorlds.get(id) && storyWorlds.get(id).players.get(id)), get size() { return worlds.pve.players.size + worlds.pvp.players.size + storyWorlds.size; } },
  system(m) { for (const w of allWorlds) w.system(m); },
};
const findPlayer = (id) => worlds.pve.players.get(id) || worlds.pvp.players.get(id) || (storyWorlds.get(id) && storyWorlds.get(id).players.get(id)) || null;
const lobbyInfo = () => ({ t: 'lobby', pve: worlds.pve.players.size, pvp: worlds.pvp.players.size, story: storyWorlds.size, max: C.MAX_PLAYERS });
/** Quitte un monde ; une instance d'histoire vide est supprimée. */
function leaveWorld(p) {
  const w = p.world;
  w.removePlayer(p);
  if (w.mode === 'story') { storyWorlds.delete(p.id); if (w.multi && !w.players.size) rooms.delete(w.code); }
  else w.system(`${p.name} a quitté l'arène.`);
}
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SITE_DIR = path.join(__dirname, '..', 'site'); // site de téléchargement + mises à jour

// ---------------------------------------------------------------
//  Configuration envoyée au client (les règles restent côté serveur)
// ---------------------------------------------------------------
const CLIENT_CFG = {
  arena: C.ARENA_RADIUS, safe: C.SAFE_RADIUS, view: C.VIEW_RADIUS, tick: C.TICK_RATE,
  rarities: R.RARITIES.map(({ key, name, color, mult }) => ({ key, name, color, mult })),
  slots: R.EQUIP_SLOTS, slotLabels: R.SLOT_LABELS,
  itemTypes: Object.fromEntries(Object.entries(R.ITEM_TYPES).filter(([k]) => k !== 'sword').map(([k, v]) => [k, { slot: v.slot, name: v.name }])),
  weaponIds: R.WEAPON_IDS, weapons: R.WEAPONS,
  skillDefs: R.SKILL_DEFS, slotUnlock: R.SLOT_UNLOCK, maxRank: R.MAX_SKILL_RANK, skillTiers: R.SKILL_TIERS, tierNames: R.TIER_NAMES,
  weaponAffinity: R.WEAPON_AFFINITY, weaponUnlock: R.WEAPON_UNLOCK, skinUnlock: R.SKIN_UNLOCK, customUnlock: R.CUSTOM_MODEL_UNLOCK, elementUnlock: R.ELEMENT_UNLOCK, elementUnlocks: R.ELEMENT_UNLOCKS, abilityUnlock: R.ABILITY_UNLOCK, consumableUnlock: R.CONSUMABLE_UNLOCK, treeTierLevel: R.TREE_TIER_LEVEL, consumables: Object.fromEntries(R.CONSUMABLE_IDS.map((k) => [k, { name: R.CONSUMABLES[k].name }])),
  classes: R.CLASS_IDS.map((id) => {
    const c = R.CLASSES[id];
    return { id, name: c.name, role: c.role, color: c.color, desc: c.desc, mods: c.mods, weapons: c.weapons, kit: c.kit, skillMods: c.skillMods, passive: c.passive, starter: c.starter };
  }),
  monsters: MONSTER_KEYS.map((k) => ({ k, name: R.MONSTERS[k].name, tier: R.MONSTERS[k].tier, r: R.MONSTERS[k].r, base: R.MONSTERS[k].base || k })),
  maxUp: R.MAX_UPGRADE, dodge: R.DODGE, potion: R.POTION, parry: R.PARRY, combo: R.COMBO, charge: R.CHARGE, speed: R.PLAYER_SPEED, pr: R.PLAYER_RADIUS,
  specials: Object.fromEntries(Object.entries(R.SPECIALS).map(([k, v]) => [k, { name: v.name, desc: v.desc('{v}') }])),
  weaponMods: Object.fromEntries(R.WEAPON_MOD_IDS.map((k) => [k, R.WEAPON_MODS[k]])), weaponModMax: R.WEAPON_MOD_MAX,
  elements: Object.fromEntries(R.ELEMENT_IDS.map((id) => [id, { ...R.ELEMENTS[id], lines: Array.from({ length: R.ELEMENT_MAX_RANK }, (_, i) => R.elementLines(id, i + 1)) }])), elementMax: R.ELEMENT_MAX_RANK, elementMilestones: R.ELEMENT_MILESTONES, statDefs: R.STAT_DEFS, statIds: R.STAT_IDS, statMax: R.STAT_MAX, statPerLevel: R.STAT_PER_LEVEL,
  tree: { branches: R.TREE_BRANCHES, gates: R.TREE_GATES, nodes: R.TREE },
  itemTypeIds: R.ITEM_TYPE_IDS, newbie: C.NEWBIE_LEVEL, pvpMult: C.PVP_DAMAGE_MULT,
};

// ---------------------------------------------------------------
//  Serveur HTTP (fichiers du jeu)
// ---------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.zip': 'application/zip', '.exe': 'application/octet-stream', '.pck': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8',
};
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, players: hub.players.size, pve: worlds.pve.players.size, pvp: worlds.pvp.players.size, monsters: worlds.pve.monsters.size }));
    }
    if (url.pathname.startsWith('/skinmodel/')) {
      const key = url.pathname.slice('/skinmodel/'.length);
      if (req.method === 'POST') return SkinModel.receive(req, res, key, findPlayer);
      return SkinModel.serve(res, key);
    }
    let rel = decodeURIComponent(url.pathname);
    // '/' = site de téléchargement ; '/web' (ancien client navigateur, retiré) renvoie vers '/'
    let root = SITE_DIR;
    if (rel === '/') rel = '/index.html';
    else if (rel === '/web' || rel === '/web/') { res.writeHead(302, { Location: '/' }); return res.end(); } // l'ancien client navigateur est retiré
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Interdit'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Page introuvable'); }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        ...((file.endsWith('.zip') || file.endsWith('.exe') || file.endsWith('.gz')) ? { 'Content-Disposition': 'attachment; filename="' + path.basename(file) + '"' } : {}),
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'",
      });
      res.end(data);
    });
  } catch (e) {
    res.writeHead(400); res.end('Requête invalide');
  }
});

// ---------------------------------------------------------------
//  WebSocket : comptes + jeu
// ---------------------------------------------------------------
const wss = new WebSocketServer({ server, maxPayload: C.MAX_PAYLOAD });

const attempts = new Map(); // ip -> { n, reset }
const regs = new Map();     // ip -> { n, reset }
const AUTH_LIMIT = Number(process.env.EA_AUTH_LIMIT || 12);
const REG_LIMIT = Number(process.env.EA_REG_LIMIT || 8);
function limited(map, ip, max, windowMs) {
  const now = Date.now();
  let e = map.get(ip);
  if (!e || e.reset < now) { e = { n: 0, reset: now + windowMs }; map.set(ip, e); }
  e.n++;
  return e.n > max;
}

function safeSend(ws, obj) {
  if (ws.readyState !== 1) return;
  const limit = obj.t === 's' ? 300000 : 3000000; // si le client est trop lent, on saute des images
  if (ws.bufferedAmount > limit) return;
  ws.send(JSON.stringify(obj));
}

const USER_RE = /^[A-Za-z0-9_-]{3,16}$/;
async function hashPassword(pw, saltHex) {
  return (await scrypt(pw, Buffer.from(saltHex, 'hex'), 64)).toString('hex');
}

async function authenticate(conn, m) {
  const ip = conn.ip;
  if (limited(attempts, ip, AUTH_LIMIT, 60000)) return { error: 'Trop de tentatives, réessayez dans une minute.' };
  if (m.t === 'resume') {
    const id = DB.accountFromToken(m.token);
    if (!id) return { error: 'Session expirée, reconnectez-vous.', clearToken: true };
    return { id, token: m.token };
  }
  const username = typeof m.u === 'string' ? m.u.trim() : '';
  const password = typeof m.p === 'string' ? m.p : '';
  if (!USER_RE.test(username)) return { error: 'Nom : 3 à 16 caractères (lettres, chiffres, - et _).' };
  if (password.length < 6 || password.length > 64) return { error: 'Mot de passe : 6 à 64 caractères.' };
  if (m.t === 'register') {
    if (limited(regs, ip, REG_LIMIT, 3600000)) return { error: 'Trop de créations de compte depuis cette adresse.' };
    if (DB.getAccountByName(username)) return { error: 'Ce nom est déjà pris.' };
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(password, salt);
    // classe choisie à la création (par défaut : Aventurier, le héros polyvalent d'origine)
    const cls = typeof m.c === 'string' && Object.hasOwn(R.CLASSES, m.c) ? m.c : R.DEFAULT_CLASS;
    let id;
    try { id = DB.createAccount(username, hash, salt, cls); } catch (e) { return { error: 'Ce nom est déjà pris.' }; }
    // (v1.73 : l'arme de départ n'est plus un objet : elle vient de la classe et s'améliore à l'établi)
    return { id, token: DB.createSession(id) };
  }
  const acc = DB.getAccountByName(username);
  // on calcule toujours un hachage pour ne pas révéler si le compte existe
  const hash = await hashPassword(password, acc ? acc.salt : '00'.repeat(16));
  if (!acc || !crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(acc.pass_hash, 'hex'))) {
    return { error: 'Nom ou mot de passe incorrect.' };
  }
  return { id: acc.id, token: DB.createSession(acc.id) };
}

function enterWorld(conn, accountId, token, mode, room = '') {
  let world = worlds[mode] || worlds.pve;
  if (mode === 'story') world = null;   // l'instance privée est créée une fois le joueur chargé
  if (world && world.players.size >= C.MAX_PLAYERS && !world.players.has(accountId)) {
    safeSend(conn.ws, { t: 'authfail', m: 'Le serveur est plein, réessayez plus tard.' });
    return;
  }
  const prev = findPlayer(accountId);
  if (prev) {
    safeSend(prev.ws, { t: 'kicked', m: 'Connexion ouverte depuis un autre endroit.' });
    leaveWorld(prev);
    prev.ws.close(4001, 'autre connexion');
  }
  const bi = DB.banInfo(accountId);
  if (bi && bi.banned) { safeSend(conn.ws, { t: 'authfail', m: 'Ce compte est banni' + (bi.ban_reason ? ' : ' + bi.ban_reason : '.') }); return; }
  const loaded = DB.loadPlayerRow(accountId);
  if (!loaded) { safeSend(conn.ws, { t: 'authfail', m: 'Compte introuvable.' }); return; }
  let p = null;
  try {
    p = new Player(loaded, (obj) => safeSend(conn.ws, obj));
    p.migrateWeapons();
    p.ws = conn.ws;
    conn.player = p;
    DB.touchLogin(accountId);
    if (mode === 'story') {
      const rw = room.length >= 3 ? rooms.get(room) : null;
      if (room.length >= 3 && rw) {
        if (rw.players.size >= 4) throw new Error('Cette salle est pleine (4 joueurs maximum).');
        const taken = rw.takenClasses(p);
        if (p.story.cls && taken.includes(p.story.cls)) {   // classe déjà prise : on passe automatiquement sur une autre sauvegarde libre
          let ok = false;
          for (let k = 0; k < 3 && !ok; k++) {
            const o = k === p.slotCur ? null : p.slots[k];
            if (k !== p.slotCur && (!o || !o.cls || !taken.includes(o.cls))) { p.slots[p.slotCur] = p.story; p.slotCur = k; p.loadStory(o || {}); p.slots[k] = p.story; ok = true; p.legacyNote = `Ta classe était déjà prise dans la salle : sauvegarde ${k + 1} utilisée à la place.`; }
          }
          if (!ok) throw new Error('Toutes tes sauvegardes ont une classe déjà prise dans cette salle. Supprime-en une ou change de salle.');
        }
        world = rw;
      } else if (room.length >= 3) {
        world = new StoryWorld(p, { multi: true, code: room }); rooms.set(room, world);
      } else world = new StoryWorld(p);
      storyWorlds.set(accountId, world);
    }
    world.addPlayer(p);
    safeSend(conn.ws, {
      t: 'hello', token, cfg: CLIENT_CFG, me: p.me(), items: p.clientItems(), cap: C.INVENTORY_SIZE,
      mail: DB.takeMail(accountId), nextReward: Rewards.nextRewardAt(), keys: p.keybinds, mode: world.mode, arena: world.R, obs: world.obs.map((o) => [o.x, o.y, o.r, o.h, o.k]), city: world.mode === 'story' ? require('./storycity').CITY : undefined,
    });
    if (p.legacyNote) { safeSend(conn.ws, { t: 'note', m: p.legacyNote }); p.legacyNote = ''; }
    if (world.mode !== 'story') world.system(`${p.name} a rejoint l'arène.`);
  } catch (e) {
    // Jamais de connexion « bloquée » en silence : on nettoie et on explique au joueur.
    console.error(`ERREUR pendant l'entrée dans le monde du compte n°${accountId} :`, e);
    if (p && world && world.players.get(accountId) === p) { try { leaveWorld(p); } catch (e2) { /* ignoré */ } }
    conn.player = null;
    safeSend(conn.ws, { t: 'authfail', m: `Erreur du serveur pendant la connexion (${e && e.message ? e.message : e}). Regardez la fenêtre noire du serveur.` });
  }
}

// --- Classements (mis en cache 5 s) ---
const lbCache = new Map();
function leaderboard(kind) {
  const c = lbCache.get(kind);
  if (c && Date.now() - c.at < 5000) return c.rows;
  const rows = kind === 'monsters' ? DB.monsterBoard(20) : DB.leaderboard(kind, 20);
  lbCache.set(kind, { at: Date.now(), rows });
  return rows;
}

const STORY_IGNORED = new Set(["element","elup","equip","unequip","equipbest","sell","sellall","salvage","upgrade","reforge","wmod","wpick","learn","stat","respec","class","quote","shop","buy","buystock","shopreroll","buyback","trade_req","trade_accept","trade_decline","trade_add","trade_remove","trade_gold","trade_ok","trade_cancel","charge","claimq"]);   // (actions des arènes, sans effet dans l'histoire)

function handleGameMessage(conn, m) {
  const p = conn.player;
  const world = p.world;
  if (typeof m.t === 'string' && m.t.startsWith('admin_')) return Admin.handle(p, m, () => [...worlds.pve.players.values(), ...worlds.pvp.players.values()]);
  // mode histoire : les actions des arènes (boutique, équipement, échanges, points de compétence des arènes...) sont ignorées
  if (world.mode === 'story' && STORY_IGNORED.has(m.t)) return undefined;
  switch (m.t) {
    case 'mel':
      if (world.mode !== 'story') return undefined;
      if (Number.isFinite(m.a)) p.aim = m.a;
      if (Number.isFinite(m.tg) && m.tg > 0 && m.tk === 'm') { p.tgId = m.tg; p.tgKind = 'm'; p.tgAt = Date.now(); }
      return world.melee(p, m.h === 1);    // mode histoire : coup léger / puissant
    case 'ult': return world.mode === 'story' ? world.ultimate(p) : undefined;
    case 'sitem': return world.mode === 'story' ? world.marketBuy(p, String(m.id)) : undefined;
    case 'sdiff': return world.mode === 'story' ? world.setDifficulty(p, m.d | 0) : undefined;
    case 'sfast': return world.mode === 'story' ? world.fastTravel(p, m.i | 0) : undefined;
    case 'smk': return world.mode === 'story' ? world.cycleMount(p) : undefined;
    case 'smount': return world.mode === 'story' ? world.toggleMount(p) : undefined;
    case 'sbuy': return world.mode === 'story' ? world.shopBuy(p, m.k) : undefined;
    case 'gtest': if (process.env.EA_TEST && world.mode === 'story') { p.story.gold = 1000; world.sendStory(p); } return;   // test automatique uniquement
    case 'stest': if (process.env.EA_TEST && world.mode === 'story') { p.story.stage = m.stage | 0 || 1; p.story.mi = m.mi | 0; p.story.lvl = m.lvl | 0 || 1; p.recompute(); p.hp = p.maxHp; world.sendStory(p, true); } return;   // test automatique uniquement
    case 'mtest': if (process.env.EA_TEST && world.mode === 'story' && require('./rules').MONSTERS[m.k]) { const mm = world.spawnMonster(m.k, m.lvl | 0 || 5, p.x + 150, p.y); mm.target = p; mm.phase = 0; } return;   // test automatique uniquement
    case 'htest': if (process.env.EA_TEST && world.mode === 'story' && p.alive) { p.hp = p.maxHp; p.dirty = true; p.meDirty = true; } return;   // test automatique uniquement
    case 'motest': if (process.env.EA_TEST && world.mode === 'story') { p.story.mount = 1; p.story.mo = ['wolf', 'golem']; p.story.mk = m.k || 'kitsune'; if (p.riding) { p.rideKind = p.story.mk; p.dirty = true; } } return;   // test automatique uniquement
    case 'ctest': if (process.env.EA_TEST && world.mode === 'story') { world.pendingChoice = { gm: 150, mxp: 60, title: 'Test' }; world.offerChoice(p); } return;   // test automatique uniquement
    case 'sdash': return world.mode === 'story' ? world.shadowStep(p) : undefined;
    case 'bhit': if (process.env.EA_TEST && world.mode === 'story' && world.boss && !world.boss.dead) { world.boss.hp = Math.max(1, world.boss.maxHp * (Number(m.f) || 0.5)); world.boss.dirty = true; } return;   // test automatique uniquement : vie du boss
    case 'ktest': if (process.env.EA_TEST && world.mode === 'story') { for (const mm of [...world.monsters.values()]) if (!mm.dead) world.killMonster(mm, p); } return;   // test automatique uniquement : élimine les ennemis présents
    case 'tptest': if (process.env.EA_TEST && world.mode === 'story' && Number.isFinite(m.x) && Number.isFinite(m.y)) { p.x = m.x; p.y = m.y; } return;   // test automatique uniquement
    case 'stree': return world.mode === 'story' && typeof m.id === 'string' ? world.buyTree(p, m.id.slice(0, 16), m.n) : undefined;
    case 'strespec': return world.mode === 'story' ? world.respecTree(p) : undefined;
    case 'ssave': try { p.save(); } catch (e) { console.error(e); } return;   // le jeu demande d'enregistrer tout de suite (fermeture)
    case 'sslot': return world.mode === 'story' ? world.switchSlot(p, m.i | 0) : undefined;
    case 'sreset': return world.mode === 'story' ? world.resetStory(p) : undefined;
    case 'sresetc': if (world.mode === 'story' && typeof m.k === 'string') { world.resetStory(p); world.chooseClass(p, m.k.slice(0, 12)); } return undefined;
    case 'sprops': return world.mode === 'story' ? world.addProps(m.o, m.f === 1) : undefined;
    case 'sroofs': return world.mode === 'story' ? world.addRoofs(m.o, m.f === 1) : undefined;
    case 'dlgend': if (p) { p.talkT = 0; if (world.mode === 'story' && world.offerChoice) world.offerChoice(p); } return;
    case 'schoice': return world.mode === 'story' ? world.takeChoice(p, m.k | 0) : undefined;
    case 'talk': return world.mode === 'story' && typeof m.n === 'string' ? world.talk(p, m.n.slice(0, 20)) : undefined;
    case 'scls': return world.mode === 'story' && typeof m.k === 'string' ? world.chooseClass(p, m.k.slice(0, 12)) : undefined;
    case 'leave': {   // retour au lobby
      leaveWorld(p);
      conn.player = null;
      conn.pending = { id: p.id, token: conn.token };
      return safeSend(conn.ws, { ...lobbyInfo(), sy: { lvl: p.story.lvl, stage: p.story.stage, wpn: p.story.wpn } });
    }
    case 'in': return world.setInput(p, m);
    case 'sk': {
      const i = Math.floor(Number(m.i));
      if (i >= 0 && i < R.SLOT_UNLOCK.length) world.castSkill(p, i, m.d);
      return undefined;
    }
    case 'dodge': return world.dodge(p);
    case 'parry': return world.parry(p);
    case 'charge': return m.c === true ? world.cancelCharge(p) : world.charge(p, m.on === true);
    case 'reload': return world.startReload(p);
    case 'pot': return world.usePotion(p);
    case 'cons': return world.useConsumable(p, m.id);
    case 'chat': {
      if (typeof m.m !== 'string') return undefined;
      const text = m.m.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 120);
      const now = Date.now();
      if (!text || now - p.lastChat < 1000) return undefined;
      p.lastChat = now;
      return world.broadcast({ t: 'chat', n: p.name, m: text });
    }
    case 'lb': {
      const kind = ['level', 'power', 'pvp', 'monsters'].includes(m.k) ? m.k : 'level';
      return p.send({ t: 'lb', k: kind, rows: leaderboard(kind), me: { rank: DB.rankOf(kind, p.id), id: p.id }, next: Rewards.nextRewardAt() });
    }
    case 'skin': {   // choix de l'apparence (cosmétique, gratuit)
      const s = Number(m.s);
      if (!Number.isInteger(s) || s < 0 || s > R.SKIN_COUNT) return undefined;
      if (p.level < (R.SKIN_UNLOCK[s] || 1)) return p.send({ t: 'note', m: `Cette apparence se débloque au niveau ${R.SKIN_UNLOCK[s]}.` });
      p.skin = s; p.dirty = true; p.meDirty = true;
      return undefined;
    }
    case 'smreq': {   // modèle 3D personnalisé : demande d'envoi
      if (p.level < R.CUSTOM_MODEL_UNLOCK) return safeSend(conn.ws, { t: 'smerr', m: `Le modèle 3D personnalisé se débloque au niveau ${R.CUSTOM_MODEL_UNLOCK}.` });
      const r = SkinModel.request(p, m);
      if (r.err) return safeSend(conn.ws, { t: 'smerr', m: r.err });
      if (r.ticket) return safeSend(conn.ws, { t: 'smticket', k: r.ticket });
      p.meDirty = true;
      return safeSend(conn.ws, { t: 'smok' });
    }
    case 'smclear': {
      p.smHash = ''; p.dirty = true; p.meDirty = true;
      return undefined;
    }
    case 'skc': {   // couleur de la tenue (cosmétique, gratuit)
      const c = Number(m.c);
      if (!Number.isInteger(c) || c < 0 || c > R.SKIN_COLOR_COUNT) return undefined;
      p.skinColor = c; p.dirty = true; p.meDirty = true;
      return undefined;
    }
    default:
      if (Trade.ACTIONS.has(m.t)) return Trade.handle(p, m, () => [...worlds.pve.players.values(), ...worlds.pvp.players.values()]);
      if (Social.ACTIONS.has(m.t)) return Social.handle(p, m, () => [...worlds.pve.players.values(), ...worlds.pvp.players.values()]);
      if (Keybinds.ACTIONS.has(m.t)) return Keybinds.handle(p, m);
      if (Quests.ACTIONS.has(m.t)) return Quests.handle(p, m, world);
      if (Economy.ACTIONS.has(m.t)) return Economy.handle(p, m);
      return undefined;
  }
}

wss.on('connection', (ws, req) => {
  const fwd = C.TRUST_PROXY && req.headers['x-forwarded-for'];
  const ip = (fwd ? String(fwd).split(',')[0].trim() : req.socket.remoteAddress) || 'inconnu';
  const conn = { ws, ip, player: null, busy: false, tokens: 150, last: Date.now(), dropped: 0 };
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});

  ws.on('message', async (data, isBinary) => {
    if (isBinary) return;
    // limite de débit : 100 messages/s en moyenne
    const now = Date.now();
    conn.tokens = Math.min(150, conn.tokens + ((now - conn.last) / 1000) * 100);
    conn.last = now;
    if (conn.tokens < 1) {
      if (++conn.dropped > 500) ws.terminate();
      return;
    }
    conn.tokens--;
    let m;
    try { m = JSON.parse(data.toString()); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    try {
      if (conn.player) {
        if (conn.player.world.players.get(conn.player.id) !== conn.player) return; // session remplacée
        handleGameMessage(conn, m);
        return;
      }
      if (m.t === 'join' && conn.pending) {      // choix de l'arène depuis le lobby
        const { id, token } = conn.pending;
        const mode = m.mode === 'pvp' ? 'pvp' : m.mode === 'story' ? 'story' : 'pve';
        conn.pending = null;
        enterWorld(conn, id, token, mode, typeof m.room === 'string' ? m.room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : '');
        return;
      }
      if (m.t === 'lobby') return safeSend(ws, lobbyInfo());
      if (m.t !== 'login' && m.t !== 'register' && m.t !== 'resume') return;
      if (conn.busy) return;
      conn.busy = true;
      try {
        const r = await authenticate(conn, m);
        if (r.error) return safeSend(ws, { t: 'authfail', m: r.error, clear: !!r.clearToken });
        if (ws.readyState !== 1) return;
        if (m.lobby === true) {
          conn.pending = { id: r.id, token: r.token }; conn.token = r.token;
          let sy = {};
          try { const lr = DB.loadPlayerRow(r.id); const so = lr && lr.row.story; if (so) sy = { lvl: so.lvl || 1, stage: so.stage || 1, wpn: so.wpn || 'sword' }; } catch (e) { /* ignoré */ }
          safeSend(ws, { ...lobbyInfo(), token: r.token, sy });
          return;
        }
        enterWorld(conn, r.id, r.token, 'pve');
      } finally { conn.busy = false; }
    } catch (e) {
      console.error('Erreur de traitement du message', m.t, e);
      // une erreur pendant la connexion ne doit jamais laisser le joueur devant un écran qui attend sans fin
      if (!conn.player && (m.t === 'login' || m.t === 'register' || m.t === 'resume')) {
        safeSend(ws, { t: 'authfail', m: `Erreur du serveur pendant la connexion (${e && e.message ? e.message : e}). Regardez la fenêtre noire du serveur.` });
      }
    }
  });

  ws.on('close', () => {
    const p = conn.player;
    if (stopping) return; // l'arrêt du serveur enregistre déjà tout le monde
    if (p && p.world.players.get(p.id) === p) leaveWorld(p);
  });
});

// Détection des connexions mortes
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) { /* ignoré */ }
  }
}, 20000);

setInterval(() => {
  const inUse = new Set();
  for (const w of allWorlds) for (const q of w.players.values()) if (q.smHash) inUse.add(q.smHash);
  SkinModel.prune(inUse);
}, 60000);

// ---------------------------------------------------------------
//  Boucle de jeu
// ---------------------------------------------------------------
const TICK_MS = 1000 / C.TICK_RATE;
let last = process.hrtime.bigint();
const loop = setInterval(() => {
  const nowT = process.hrtime.bigint();
  const dt = Math.min(0.1, Number(nowT - last) / 1e9);
  last = nowT;
  for (const w of allWorlds) { try { w.tick(dt); } catch (e) { console.error('Erreur dans la boucle de jeu', e); } }
}, TICK_MS);

const maintenance = setInterval(() => {
  try { DB.purgeSessions(); Rewards.check(hub); } catch (e) { console.error('Erreur de maintenance', e); }
  try { DB.backupIfDue(); } catch (e) { console.error('Erreur de copie de sécurité', e); }
}, 30000);
Rewards.check(hub);
try { const b = DB.backupIfDue(); if (b) console.log('Copie de sécurité créée :', b); } catch (e) { console.error('Copie de sécurité impossible', e); }

// ---------------------------------------------------------------
//  Démarrage / arrêt propre
// ---------------------------------------------------------------
// Le module « ws » renvoie aussi les erreurs du serveur HTTP vers wss : il faut donc écouter les deux,
// sinon l'erreur « port déjà utilisé » est avalée par le filet de sécurité général (et le serveur reste à moitié vivant).
function onListenError(e) {
  if (e && e.code === 'EADDRINUSE') {
    console.error(`\n  ATTENTION : le port ${C.PORT} est déjà utilisé.\n  Le jeu tourne probablement déjà dans une AUTRE fenêtre noire (ancienne version).\n  Fermez cette autre fenêtre (ou faites Ctrl + C dedans), puis relancez start-game.bat.\n`);
    process.exit(1);
  }
  throw e;
}
server.on('error', onListenError);
wss.on('error', onListenError);
server.listen(C.PORT, C.HOST, () => {
  console.log('\n⚔  ETERNAL ARENA - serveur démarré');
  console.log(`   Jouer sur cet ordinateur :  http://localhost:${C.PORT}`);
  console.log(`   Base de données          :  ${C.DB_PATH}`);
  console.log('   Arrêter le serveur       :  Ctrl + C\n');
});

// Sauvegarde dans le nuage (seulement si EA_S3_ENDPOINT est défini)
try {
  const cloud = Cloud.settings();
  if (cloud) {
    console.log(`   Sauvegarde dans le nuage :  active (toutes les ${cloud.minutes} min)`);
    let cloudBusy = false;
    setInterval(async () => {
      if (cloudBusy || stopping) return;
      cloudBusy = true;
      try { const r = await Cloud.pushSnapshot(DB.db); if (r.sent) console.log(`Sauvegarde envoyée dans le nuage (${(r.sent / 1024).toFixed(0)} Ko).`); }
      catch (e) { console.error('Envoi dans le nuage impossible (nouvel essai plus tard) :', e.message); }
      finally { cloudBusy = false; }
    }, cloud.minutes * 60 * 1000).unref();
  }
} catch (e) { console.error(e.message); }

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log('\nArrêt du serveur, sauvegarde des joueurs...');
  clearInterval(loop); clearInterval(heartbeat); clearInterval(maintenance);
  for (const w of allWorlds) { try { w.saveAll(); } catch (e) { console.error(e); } }
  for (const ws of wss.clients) ws.close(1001, 'arrêt du serveur');
  // Dernier envoi vers le nuage (la copie de la base est faite tout de suite, l'envoi peut durer quelques secondes)
  let last = Promise.resolve();
  try { last = Cloud.pushSnapshot(DB.db).then((r) => { if (r.sent) console.log('Sauvegarde finale envoyée dans le nuage.'); }).catch((e) => console.error('Envoi final dans le nuage impossible :', e.message)); } catch (e) { console.error('Copie finale impossible :', e.message); }
  DB.close();
  server.close();
  Promise.race([last, new Promise((r) => setTimeout(r, 12000))]).then(() => process.exit(0));
}
// Mode solo (lancé par le jeu) : le serveur s'arrête tout seul quand le joueur ferme le jeu
if (process.env.EA_SOLO) {
  let seen = false, idle = 0, waited = 0;
  setInterval(() => {
    if (wss.clients.size > 0) { seen = true; idle = 0; return; }
    if (seen) { if (++idle >= 30) shutdown(); } else if (++waited >= 150) shutdown();   // 60 s après la déconnexion / 5 min sans connexion
  }, 2000);
}
process.on('SIGINT', shutdown);   // Ctrl + C
process.on('SIGTERM', shutdown);  // arrêt demandé par le système / l'hébergeur
process.on('SIGHUP', shutdown);   // fermeture de la fenêtre noire (Windows / Linux)
process.on('SIGBREAK', shutdown); // Ctrl + Pause (Windows)
process.on('uncaughtException', (e) => { console.error('Erreur non gérée :', e); });
process.on('unhandledRejection', (e) => { console.error('Promesse rejetée :', e); });
