'use strict';
// Copie de sécurité de la progression de l'histoire, en fichier texte (à côté de la base de données).
// Écriture « atomique » : on écrit un fichier temporaire, on garde l'ancienne version en .bak, puis on remplace.
// Au chargement, si cette copie est plus avancée que la base de données (ou si la base est abîmée), on l'utilise.
const fs = require('fs');
const path = require('path');
const C = require('./config');

const dir = path.join(path.dirname(C.DB_PATH), 'story-saves');
const file = (id, slot = 0) => path.join(dir, slot ? `story-${id | 0}-s${slot | 0}.json` : `story-${id | 0}.json`);

function write(id, story, slot = 0) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const f = file(id, slot);
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(story));
    if (fs.existsSync(f)) { try { fs.copyFileSync(f, f + '.bak'); } catch (_) { /* tant pis */ } }
    fs.renameSync(tmp, f);
  } catch (e) { console.error('Copie de sécurité de l\'histoire impossible :', e.message); }
}

function read(id, slot = 0) {
  for (const f of [file(id, slot), file(id, slot) + '.bak']) {
    try {
      const o = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (o && typeof o === 'object' && o.cls) return o;
    } catch (_) { /* fichier absent ou abîmé : on essaie le suivant */ }
  }
  return null;
}

// avancement : étape, mission, niveau, XP (dans cet ordre d'importance)
function progress(s) {
  s = s || {};
  return [s.stage | 0, s.mi | 0, s.lvl | 0, Number(s.xp) || 0];
}
function newer(a, b) {
  const x = progress(a), y = progress(b);
  for (let i = 0; i < 4; i++) { if (x[i] !== y[i]) return x[i] > y[i]; }
  return false;
}

module.exports = { write, read, newer };
