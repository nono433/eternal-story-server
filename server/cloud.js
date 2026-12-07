'use strict';
/**
 * Sauvegarde de la base dans un « nuage » (stockage compatible S3 : Cloudflare R2, Backblaze B2, Supabase Storage, AWS S3...).
 * Utile pour un hébergeur SANS disque durable (par ex. Render gratuit) : le fichier de base est récupéré au démarrage
 * (server/restore.js) puis renvoyé régulièrement et à l'arrêt propre.
 * Aucune bibliothèque en plus : seulement fetch et crypto de Node.
 *
 * Variables d'environnement (si EA_S3_ENDPOINT est absent, tout ceci est désactivé et le jeu fonctionne comme avant) :
 *   EA_S3_ENDPOINT  adresse du service, ex. https://xxxx.r2.cloudflarestorage.com
 *   EA_S3_BUCKET    nom du « bucket » (le dossier de stockage)
 *   EA_S3_KEY_ID    identifiant de la clé d'accès
 *   EA_S3_SECRET    clé secrète
 *   EA_S3_REGION    région (par défaut « auto », valeur de R2 ; AWS demande par ex. eu-central-1)
 *   EA_S3_OBJECT    nom du fichier dans le bucket (par défaut eternal-arena.db)
 *   EA_S3_MINUTES   toutes les N minutes (par défaut 5)
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const encodePath = (p) => p.split('/').map((s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'latin1');

function settings(env = process.env) {
  const endpoint = (env.EA_S3_ENDPOINT || '').trim().replace(/\/+$/, '');
  if (!endpoint) return null;
  const s = {
    endpoint, bucket: (env.EA_S3_BUCKET || '').trim(), keyId: (env.EA_S3_KEY_ID || '').trim(), secret: (env.EA_S3_SECRET || '').trim(),
    region: (env.EA_S3_REGION || 'auto').trim(), object: (env.EA_S3_OBJECT || 'eternal-arena.db').trim(),
    minutes: Math.max(1, Number(env.EA_S3_MINUTES) || 5),
  };
  const missing = [['EA_S3_BUCKET', s.bucket], ['EA_S3_KEY_ID', s.keyId], ['EA_S3_SECRET', s.secret]].filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`Sauvegarde dans le nuage : il manque ${missing.join(', ')} (variables d'environnement).`);
  return s;
}

/** Signature AWS « Signature Version 4 » (méthode standard des services S3). Renvoie l'en-tête Authorization. */
function sign({ method, url, headers, payloadHash, keyId, secret, region, service = 's3', amzDate }) {
  const u = new URL(url);
  const dateStamp = amzDate.slice(0, 8);
  const names = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()]));
  const canonicalHeaders = names.map((n) => `${n}:${lower[n]}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalQuery = [...u.searchParams.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const canonical = [method, u.pathname, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac('AWS4' + secret, dateStamp), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(toSign).digest('hex');
  return `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

async function request(s, method, body, timeoutMs = 20000, object = s.object) {
  const url = `${s.endpoint}/${encodePath(s.bucket)}/${encodePath(object)}`;
  const u = new URL(url);
  const payload = body || Buffer.alloc(0);
  const payloadHash = sha256(payload);
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const headers = { host: u.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  headers.Authorization = sign({ method, url, headers, payloadHash, keyId: s.keyId, secret: s.secret, region: s.region, amzDate });
  delete headers.host; // fetch ajoute lui-même l'en-tête Host
  const res = await fetch(url, { method, headers, body: body || undefined, signal: AbortSignal.timeout(timeoutMs) });
  return res;
}

const explain = (status, text) => {
  const hint = status === 403 ? ' (clé refusée : vérifiez EA_S3_KEY_ID, EA_S3_SECRET, EA_S3_REGION et les droits de la clé)'
    : status === 404 && /NoSuchBucket/i.test(text) ? ' (le bucket n\'existe pas : vérifiez EA_S3_BUCKET)' : '';
  return `réponse ${status}${hint} ${String(text).slice(0, 160)}`.trim();
};

/** Télécharge la sauvegarde. Renvoie un Buffer, ou null s'il n'y en a pas encore. Lance une erreur en cas de problème. */
async function download(s) {
  const res = await request(s, 'GET', null, 60000);
  if (res.status === 404) {
    const text = await res.text();
    if (/NoSuchBucket/i.test(text)) throw new Error(explain(404, text));
    return null;
  }
  if (!res.ok) throw new Error(explain(res.status, await res.text()));
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < SQLITE_HEADER.length || !buf.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER)) {
    throw new Error('le fichier du nuage n\'est pas une base SQLite valide : démarrage annulé pour ne rien écraser');
  }
  return buf;
}

async function upload(s, buf, object = s.object) {
  if (buf.length < SQLITE_HEADER.length || !buf.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER)) throw new Error('fichier à envoyer invalide (pas une base SQLite)');
  const res = await request(s, 'PUT', buf, 60000, object);
  if (!res.ok) throw new Error(explain(res.status, await res.text()));
}

/** Au démarrage : récupère la base du nuage si aucune base locale n'existe. Renvoie un texte décrivant ce qui a été fait. */
async function restoreIfNeeded(dbPath, env = process.env, tries = 3) {
  const s = settings(env);
  if (!s) return 'Sauvegarde dans le nuage : désactivée.';
  if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) return 'Base locale déjà présente : pas de restauration depuis le nuage.';
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      const buf = await download(s);
      if (!buf) return 'Aucune sauvegarde dans le nuage pour l\'instant : démarrage avec une base neuve.';
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
      const tmp = `${dbPath}.restore-${process.pid}`;
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, dbPath);
      return `Base restaurée depuis le nuage (${(buf.length / 1024).toFixed(0)} Ko).`;
    } catch (e) {
      lastErr = e;
      if (i < tries) await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw new Error(`Impossible de récupérer la base depuis le nuage : ${lastErr && lastErr.message}`);
}

/** Envoie une copie cohérente de la base ouverte (VACUUM INTO). Ne renvoie rien d'inutile si rien n'a changé depuis le dernier envoi. */
let lastHash = null;
const slotSent = new Map();
async function pushSnapshot(db, env = process.env) {
  const s = settings(env);
  if (!s) return { skipped: 'désactivé' };
  const tmp = path.join(os.tmpdir(), `ea-cloud-${process.pid}.db`);
  try { fs.unlinkSync(tmp); } catch (_) { /* absent */ }
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  try {
    const buf = fs.readFileSync(tmp);
    const h = sha256(buf);
    if (h === lastHash) return { skipped: 'inchangé' };
    await upload(s, buf);
    lastHash = h;
    // Historique : 24 copies « par heure » et 7 copies « par jour » qui tournent toutes seules (la plus ancienne est remplacée).
    // Si la base est un jour écrasée par erreur, on retrouve une copie des heures et jours précédents.
    const now = new Date();
    const base = s.object.replace(/\.db$/, '');
    const slots = [`${base}.heure${String(now.getUTCHours()).padStart(2, '0')}.db`, `${base}.jour${now.getUTCDay()}.db`];
    for (const name of slots) {
      if (slotSent.get(name) === now.toISOString().slice(0, 13)) continue;
      try { await upload(s, buf, name); slotSent.set(name, now.toISOString().slice(0, 13)); } catch (e) { console.error('Copie d\'historique impossible :', e.message); }
    }
    return { sent: buf.length };
  } finally { try { fs.unlinkSync(tmp); } catch (_) { /* ignoré */ } }
}

module.exports = { settings, sign, sha256, restoreIfNeeded, pushSnapshot, download, upload, SQLITE_HEADER };
