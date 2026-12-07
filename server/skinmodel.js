'use strict';
// Modèles 3D personnalisés (.glb) envoyés par les joueurs pour leur skin.
// Stockage en mémoire, adressé par empreinte (sha256) : deux joueurs avec le même fichier partagent une copie.
const crypto = require('crypto');

const MAX_BYTES = 8 * 1024 * 1024;       // taille maximale d'un modèle
const MIN_BYTES = 2000;
const MAX_TOTAL = 256 * 1024 * 1024;     // mémoire maximale pour tous les modèles
const TICKET_MS = 60 * 1000;

const models = new Map();    // empreinte -> { buf, last }
const tickets = new Map();   // ticket -> { pid, h, n, exp }
let total = 0;

const HASH_RE = /^[0-9a-f]{16}$/;

function hashOf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

/** Vérifie qu'un buffer ressemble bien à un fichier .glb (en-tête glTF + longueur cohérente). */
function looksLikeGlb(buf) {
  if (buf.length < MIN_BYTES || buf.length > MAX_BYTES) return false;
  if (buf.readUInt32LE(0) !== 0x46546c67) return false;          // "glTF"
  if (buf.readUInt32LE(4) !== 2) return false;                   // version 2
  if (buf.readUInt32LE(8) !== buf.length) return false;          // longueur déclarée
  return true;
}

/** Le joueur demande à envoyer un modèle. Renvoie { ok } (déjà connu) ou { ticket } ou { err }. */
function request(p, m) {
  const n = Number(m.n), h = String(m.h || '');
  if (!Number.isInteger(n) || n < MIN_BYTES || n > MAX_BYTES || !HASH_RE.test(h)) return { err: 'Fichier invalide (8 Mo maximum).' };
  const now = Date.now();
  if (p.smLast && now - p.smLast < 5000) return { err: 'Trop de demandes, réessaie dans quelques secondes.' };
  p.smLast = now;
  const known = models.get(h);
  if (known) { known.last = now; p.smHash = h; p.dirty = true; return { ok: true }; }
  if (total + n > MAX_TOTAL) return { err: 'Le serveur a trop de modèles en mémoire pour le moment.' };
  const k = crypto.randomBytes(12).toString('hex');
  tickets.set(k, { pid: p.id, h, n, exp: now + TICKET_MS });
  return { ticket: k };
}

/** Réception HTTP du fichier (POST /skinmodel/<ticket>). */
function receive(req, res, ticket, findPlayer) {
  const t = tickets.get(ticket);
  const fail = (code, msg) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(msg); };
  if (!t || t.exp < Date.now()) return fail(403, 'Ticket invalide');
  tickets.delete(ticket);
  const chunks = [];
  let size = 0, dead = false;
  req.on('data', (c) => {
    if (dead) return;
    size += c.length;
    if (size > t.n) { dead = true; fail(413, 'Trop gros'); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => {
    if (dead) return;
    const buf = Buffer.concat(chunks);
    if (buf.length !== t.n || !looksLikeGlb(buf) || hashOf(buf) !== t.h) return fail(400, 'Fichier refusé');
    if (!models.has(t.h)) {
      if (total + buf.length > MAX_TOTAL) return fail(507, 'Serveur plein');
      models.set(t.h, { buf, last: Date.now() });
      total += buf.length;
    }
    const p = findPlayer(t.pid);
    if (p) { p.smHash = t.h; p.dirty = true; p.meDirty = true; }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
  });
  req.on('error', () => {});
}

/** GET /skinmodel/<empreinte> */
function serve(res, hash) {
  const m = HASH_RE.test(hash) ? models.get(hash) : null;
  if (!m) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
  m.last = Date.now();
  res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Length': m.buf.length, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
  res.end(m.buf);
}

/** Nettoyage : on garde un modèle tant qu'un joueur connecté l'utilise (ou 30 min après). */
function prune(inUse) {
  const now = Date.now();
  for (const [h, m] of models) {
    if (inUse.has(h)) { m.last = now; continue; }
    if (now - m.last > 30 * 60 * 1000) { total -= m.buf.length; models.delete(h); }
  }
  for (const [k, t] of tickets) if (t.exp < now) tickets.delete(k);
}

module.exports = { request, receive, serve, prune, hashOf, looksLikeGlb };
