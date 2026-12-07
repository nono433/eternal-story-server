'use strict';
// ============================================================
//  Base de données SQLite (fichier data/eternal-arena.db)
//  Comptes, personnages, objets, sessions, classements.
// ============================================================
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const C = require('./config');
const Keybinds = require('./keybinds');

fs.mkdirSync(path.dirname(C.DB_PATH), { recursive: true });
const db = new DatabaseSync(C.DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_login INTEGER
);
CREATE TABLE IF NOT EXISTS players (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  gold INTEGER NOT NULL DEFAULT 50,
  crystals INTEGER NOT NULL DEFAULT 0,
  materials INTEGER NOT NULL DEFAULT 0,
  stones INTEGER NOT NULL DEFAULT 0,
  relics INTEGER NOT NULL DEFAULT 0,
  potions INTEGER NOT NULL DEFAULT 3,
  skill_points INTEGER NOT NULL DEFAULT 1,
  skills TEXT NOT NULL DEFAULT '{}',
  pve_kills INTEGER NOT NULL DEFAULT 0,
  boss_kills INTEGER NOT NULL DEFAULT 0,
  pvp_kills INTEGER NOT NULL DEFAULT 0,
  pvp_deaths INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0,
  dmg_total REAL NOT NULL DEFAULT 0,
  rating INTEGER NOT NULL DEFAULT 1000,
  power INTEGER NOT NULL DEFAULT 0,
  playtime INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  equipped TEXT,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_owner ON items(owner);
CREATE TABLE IF NOT EXISTS monster_kills (
  player_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  mtype TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, mtype)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS mailbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`);

// --- Migrations légères : ajoute les colonnes manquantes aux anciennes bases (les données existantes sont conservées) ---
{
  const cols = new Set(db.prepare('PRAGMA table_info(players)').all().map((c) => c.name));
  if (!cols.has('parries')) db.exec('ALTER TABLE players ADD COLUMN parries INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('best_combo')) db.exec('ALTER TABLE players ADD COLUMN best_combo INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('shop')) db.exec("ALTER TABLE players ADD COLUMN shop TEXT NOT NULL DEFAULT '{}'");
  if (!cols.has('story')) db.exec("ALTER TABLE players ADD COLUMN story TEXT NOT NULL DEFAULT '{}'");   // mode histoire : progression séparée
  // Classes : les anciens comptes deviennent « Aventurier » (le héros polyvalent d'origine) et gardent tout
  if (!cols.has('class')) db.exec("ALTER TABLE players ADD COLUMN class TEXT NOT NULL DEFAULT 'adventurer'");
  if (!cols.has('class_changes')) db.exec('ALTER TABLE players ADD COLUMN class_changes INTEGER NOT NULL DEFAULT 0');
  // Quêtes quotidiennes (progression du jour)
  if (!cols.has('quests')) db.exec("ALTER TABLE players ADD COLUMN quests TEXT NOT NULL DEFAULT '{}'");
  // Touches personnalisées du joueur
  if (!cols.has('keybinds')) db.exec("ALTER TABLE players ADD COLUMN keybinds TEXT NOT NULL DEFAULT '{}'");
  // Points de caractéristiques répartis par le joueur
  if (!cols.has('wpn')) db.exec("ALTER TABLE players ADD COLUMN wpn TEXT NOT NULL DEFAULT ''");
  if (!cols.has('alloc')) db.exec("ALTER TABLE players ADD COLUMN alloc TEXT NOT NULL DEFAULT '{}'");
  // Élément choisi par le joueur (nature, feu, glace, foudre, terre)
  if (!cols.has('skin')) db.exec('ALTER TABLE players ADD COLUMN skin INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('skincolor')) db.exec('ALTER TABLE players ADD COLUMN skincolor INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('elranks')) db.exec("ALTER TABLE players ADD COLUMN elranks TEXT NOT NULL DEFAULT '{}'");
  if (!cols.has('element')) db.exec("ALTER TABLE players ADD COLUMN element TEXT NOT NULL DEFAULT ''");
  // Passage à la version 3D (classes à distance) : chaque compte existant reçoit UN changement de classe gratuit
  for (const c of ['adren', 'plates', 'rations', 'drinks']) if (!cols.has(c)) db.exec(`ALTER TABLE players ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
  // v1.29 : bannissements
  const acols = new Set(db.prepare('PRAGMA table_info(accounts)').all().map((c) => c.name));
  if (!acols.has('banned')) db.exec('ALTER TABLE accounts ADD COLUMN banned INTEGER NOT NULL DEFAULT 0');
  if (!acols.has('ban_reason')) db.exec("ALTER TABLE accounts ADD COLUMN ban_reason TEXT NOT NULL DEFAULT ''");
  // v1.29 : les Couteaux de combat sont supprimés -> remplacés par le Pistolet réglementaire
  for (const r of db.prepare("SELECT id, data FROM items WHERE data LIKE '%\"ty\":\"sword\"%'").all()) {
    const d = JSON.parse(r.data);
    d.ty = 'pistol1';
    d.nm = String(d.nm || '').replace('Couteaux de combat', 'Pistolet réglementaire').replace('Lames Fantômes Alpha', 'Pistolet réglementaire');
    db.prepare('UPDATE items SET data = ? WHERE id = ?').run(JSON.stringify(d), r.id);
  }
  if (!cols.has('v3d')) { db.exec('ALTER TABLE players ADD COLUMN v3d INTEGER NOT NULL DEFAULT 1'); db.exec('UPDATE players SET class_changes = 0'); }
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => Date.now();

const q = {
  insAccount: db.prepare('INSERT INTO accounts (username, pass_hash, salt, created_at, last_login) VALUES (?, ?, ?, ?, ?)'),
  insPlayer: db.prepare('INSERT INTO players (account_id, name, class, created_at) VALUES (?, ?, ?, ?)'),
  accByName: db.prepare('SELECT * FROM accounts WHERE username = ?'),
  setLogin: db.prepare('UPDATE accounts SET last_login = ? WHERE id = ?'),
  insSession: db.prepare('INSERT INTO sessions (token_hash, account_id, expires) VALUES (?, ?, ?)'),
  getSession: db.prepare('SELECT account_id, expires FROM sessions WHERE token_hash = ?'),
  delSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  purgeSessions: db.prepare('DELETE FROM sessions WHERE expires < ?'),
  getPlayer: db.prepare('SELECT * FROM players WHERE account_id = ?'),
  getItems: db.prepare('SELECT id, equipped, data FROM items WHERE owner = ?'),
  insItem: db.prepare('INSERT INTO items (owner, equipped, data) VALUES (?, ?, ?)'),
  updItem: db.prepare('UPDATE items SET data = ? WHERE id = ? AND owner = ?'),
  setEquipped: db.prepare('UPDATE items SET equipped = ? WHERE id = ? AND owner = ?'),
  delItem: db.prepare('DELETE FROM items WHERE id = ? AND owner = ?'),
  getKills: db.prepare('SELECT mtype, count FROM monster_kills WHERE player_id = ?'),
  addKill: db.prepare(`INSERT INTO monster_kills (player_id, mtype, count) VALUES (?, ?, ?)
                       ON CONFLICT(player_id, mtype) DO UPDATE SET count = count + excluded.count`),
  savePlayer: db.prepare(`UPDATE players SET level=?, xp=?, gold=?, crystals=?, materials=?, stones=?, relics=?, potions=?,
      skill_points=?, skills=?, pve_kills=?, boss_kills=?, pvp_kills=?, pvp_deaths=?, deaths=?, dmg_total=?, rating=?,
      power=?, playtime=?, parries=?, best_combo=?, shop=?, class=?, class_changes=?, quests=?, keybinds=?, alloc=?, wpn=?, element=?, elranks=?, skin=?, skincolor=?, adren=?, plates=?, rations=?, drinks=?, story=?, updated_at=? WHERE account_id=?`),
  addMail: db.prepare('INSERT INTO mailbox (player_id, text, created_at) VALUES (?, ?, ?)'),
  getMail: db.prepare('SELECT id, text FROM mailbox WHERE player_id = ? ORDER BY id'),
  delMail: db.prepare('DELETE FROM mailbox WHERE player_id = ?'),
  getMeta: db.prepare('SELECT value FROM meta WHERE key = ?'),
  setMeta: db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  countPlayers: db.prepare('SELECT COUNT(*) AS n FROM players'),
};

/** Exécute plusieurs écritures en une seule transaction (tout ou rien). */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (_) { /* déjà annulé */ }
    throw e;
  }
}

// ---------- Comptes ----------
function createAccount(username, passHash, salt, cls = 'adventurer') {
  return tx(() => {
    const t = now();
    const r = q.insAccount.run(username, passHash, salt, t, t);
    const id = Number(r.lastInsertRowid);
    q.insPlayer.run(id, username, cls, t);
    return id;
  });
}
const getAccountByName = (username) => q.accByName.get(username);
const touchLogin = (id) => q.setLogin.run(now(), id);

function createSession(accountId) {
  const token = crypto.randomBytes(32).toString('hex');
  q.insSession.run(sha256(token), accountId, now() + C.SESSION_DAYS * 86400000);
  return token;
}
function accountFromToken(token) {
  if (typeof token !== 'string' || token.length !== 64) return null;
  const row = q.getSession.get(sha256(token));
  if (!row) return null;
  if (row.expires < now()) { q.delSession.run(sha256(token)); return null; }
  return row.account_id;
}
const deleteSession = (token) => q.delSession.run(sha256(token));
const purgeSessions = () => q.purgeSessions.run(now());

// ---------- Personnages ----------
function loadPlayerRow(accountId) {
  const row = q.getPlayer.get(accountId);
  if (!row) return null;
  // un objet ou une compétence illisible ne doit jamais empêcher de se connecter : on le signale dans la console du serveur
  const items = [];
  for (const r of q.getItems.all(accountId)) {
    try { items.push({ id: r.id, equipped: r.equipped, data: JSON.parse(r.data) }); } catch (e) { console.error(`ATTENTION : objet n°${r.id} du compte n°${accountId} illisible, ignoré (il reste dans la base).`); }
  }
  const kills = {};
  for (const k of q.getKills.all(accountId)) kills[k.mtype] = k.count;
  let shop = {};
  try { shop = JSON.parse(row.shop || '{}') || {}; } catch (_) { shop = {}; }
  let story = {};
  try { story = JSON.parse(row.story || '{}') || {}; } catch (_) { story = {}; }
  row.story = story;
  let quests = {};
  try { quests = JSON.parse(row.quests || '{}') || {}; } catch (_) { quests = {}; }
  let keybinds = {};
  try { keybinds = Keybinds.sanitize(JSON.parse(row.keybinds || '{}')); } catch (_) { keybinds = {}; }
  let alloc = {};
  try { alloc = JSON.parse(row.alloc || '{}') || {}; } catch (_) { alloc = {}; }
  let skills = {};
  try { skills = JSON.parse(row.skills || '{}') || {}; } catch (_) { console.error(`ATTENTION : compétences du compte n°${accountId} illisibles, remises à zéro.`); skills = {}; }
  let wpn = {};
  try { wpn = JSON.parse(row.wpn || '{}') || {}; } catch (_) { wpn = {}; }
  return { row: { ...row, skills, shop, quests, keybinds, alloc, wpn }, items, kills };
}
function savePlayerRow(p) {
  q.savePlayer.run(
    p.level, Math.floor(p.xp), Math.floor(p.gold), p.crystals, p.materials, p.stones, p.relics, p.potions,
    p.skillPoints, JSON.stringify(p.skills), p.pveKills, p.bossKills, p.pvpKills, p.pvpDeaths, p.deaths,
    p.dmgTotal, p.rating, p.power, Math.floor(p.playtime), p.parries, p.bestCombo, JSON.stringify(p.shopData || {}), p.cls, p.classChanges | 0, JSON.stringify(p.questData || {}), JSON.stringify(p.keybinds || {}), JSON.stringify(p.alloc || {}), JSON.stringify(p.wpn || {}), p.element || '', JSON.stringify(p.elRanks || {}), p.skin | 0, p.skinColor | 0, p.adren | 0, p.plates | 0, p.rations | 0, p.drinks | 0, JSON.stringify(p.storyBlob ? p.storyBlob() : (p.story || {})), now(), p.id,
  );
  const pending = Object.entries(p.killsPending);
  if (pending.length) {
    for (const [mtype, n] of pending) q.addKill.run(p.id, mtype, n);
    p.killsPending = {};
  }
}

// ---------- Objets ----------
function insertItem(ownerId, itemData, equipped = null) {
  const r = q.insItem.run(ownerId, equipped, JSON.stringify(itemData));
  return Number(r.lastInsertRowid);
}
const updateItem = (ownerId, id, itemData) => q.updItem.run(JSON.stringify(itemData), id, ownerId);
const setEquipped = (ownerId, id, slot) => q.setEquipped.run(slot, id, ownerId);
const deleteItem = (ownerId, id) => q.delItem.run(id, ownerId);

// ---------- Courrier / méta ----------
const addMail = (playerId, text) => q.addMail.run(playerId, text, now());
function takeMail(playerId) {
  const rows = q.getMail.all(playerId);
  if (rows.length) q.delMail.run(playerId);
  return rows.map((r) => r.text);
}
function getMeta(key, def = null) { const r = q.getMeta.get(key); return r ? r.value : def; }
const setMeta = (key, value) => q.setMeta.run(key, String(value));

// ---------- Classements ----------
const BOARDS = {
  level:   { order: 'level DESC, xp DESC', value: 'level', label: 'Niveau' },
  power:   { order: 'power DESC', value: 'power', label: 'Puissance' },
  pvp:     { order: 'rating DESC, pvp_kills DESC', value: 'rating', label: 'Combattants' },
  monsters:{ order: '(pve_kills + boss_kills) DESC', value: '(pve_kills + boss_kills)', label: 'Monstres vaincus' },
};
function leaderboard(kind, limit = 20) {
  const b = BOARDS[kind];
  if (!b) return [];
  return db.prepare(
    `SELECT account_id AS id, name, level, power, rating, pvp_kills AS pvpKills,
            (pve_kills + boss_kills) AS monsters, boss_kills AS bosses
     FROM players ORDER BY ${b.order} LIMIT ?`,
  ).all(limit).map((r) => ({ ...r }));
}
function topIds(kind, limit) { return leaderboard(kind, limit).map((r) => r.id); }
function rankOf(kind, accountId) {
  const b = BOARDS[kind];
  const row = q.getPlayer.get(accountId);
  if (!b || !row) return null;
  let where;
  switch (kind) {
    case 'level': where = '(level > ?1 OR (level = ?1 AND xp > ?2))'; break;
    case 'power': where = 'power > ?1'; break;
    case 'pvp': where = '(rating > ?1 OR (rating = ?1 AND pvp_kills > ?2))'; break;
    default: where = '(pve_kills + boss_kills) > ?1';
  }
  const args = kind === 'level' ? [row.level, row.xp]
    : kind === 'power' ? [row.power]
    : kind === 'pvp' ? [row.rating, row.pvp_kills]
    : [row.pve_kills + row.boss_kills];
  const r = db.prepare(`SELECT COUNT(*) AS n FROM players WHERE ${where}`).get(...args);
  return r.n + 1;
}
function monsterBoard(limit = 20) {
  return db.prepare(
    `SELECT p.account_id AS id, p.name, p.level, (p.pve_kills + p.boss_kills) AS monsters, p.boss_kills AS bosses
     FROM players p ORDER BY monsters DESC LIMIT ?`,
  ).all(limit).map((r) => ({ ...r }));
}
const playerCount = () => q.countPlayers.get().n;

/**
 * Copie de sécurité complète de la base (fichier unique, lisible comme la base normale).
 * Garde seulement les `keep` copies les plus récentes. Renvoie le chemin créé ou null.
 */
function backup(dir = C.BACKUP_DIR, keep = C.BACKUP_KEEP) {
  fs.mkdirSync(dir, { recursive: true });
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const file = path.join(dir, `eternal-arena-${stamp}.db`);
  if (fs.existsSync(file)) return null;
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  setMeta('last_backup', Date.now());
  const all = fs.readdirSync(dir).filter((f) => /^eternal-arena-\d{8}-\d{6}\.db$/.test(f)).sort();
  for (const f of all.slice(0, Math.max(0, all.length - Math.max(1, keep)))) {
    try { fs.unlinkSync(path.join(dir, f)); } catch (_) { /* ignoré */ }
  }
  return file;
}
/** Fait une copie de sécurité si la dernière date de plus de BACKUP_HOURS heures. */
function backupIfDue() {
  if (!(C.BACKUP_HOURS > 0)) return null;
  const last = Number(getMeta('last_backup', 0)) || 0;
  if (Date.now() - last < C.BACKUP_HOURS * 3600 * 1000) return null;
  return backup();
}

/** Bannissement : le compte ne peut plus se connecter et ses sessions sont supprimées. */
function setBan(id, flag, reason) {
  db.prepare('UPDATE accounts SET banned = ?, ban_reason = ? WHERE id = ?').run(flag ? 1 : 0, flag ? String(reason || '').slice(0, 80) : '', id);
  if (flag) db.prepare('DELETE FROM sessions WHERE account_id = ?').run(id);
}
const banInfo = (id) => db.prepare('SELECT banned, ban_reason FROM accounts WHERE id = ?').get(id);
const listBans = () => db.prepare('SELECT id, username, ban_reason FROM accounts WHERE banned = 1 ORDER BY username').all();

function close() { try { db.close(); } catch (_) { /* ignoré */ } }

module.exports = {
  setBan, banInfo, listBans, db, tx, createAccount, getAccountByName, touchLogin, createSession, accountFromToken, deleteSession, purgeSessions,
  loadPlayerRow, savePlayerRow, insertItem, updateItem, setEquipped, deleteItem,
  addMail, takeMail, getMeta, setMeta, leaderboard, topIds, rankOf, monsterBoard, playerCount, backup, backupIfDue, close, BOARDS,
};
