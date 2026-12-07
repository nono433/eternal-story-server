'use strict';
// ============================================================
//  QUÊTES QUOTIDIENNES
//  Chaque jour (UTC, comme les limites de la boutique) le serveur tire 3 quêtes :
//    1 facile (combat de base), 1 « adresse » (parade, charge, série…), 1 difficile (élite ou boss).
//  Le tirage est le même pour tous les joueurs ce jour-là. Le serveur compte la progression
//  lui-même (le client ne peut rien « déclarer ») et les récompenses sont réclamées avec « claimq ».
//  Faire les 3 quêtes débloque une récompense bonus.
// ============================================================
const R = require('./rules');
const { note, sync } = require('./sync');

const DAY_MS = 86400000;
const dayNow = () => Math.floor(Date.now() / DAY_MS);

/**
 * Modèles de quêtes.
 *  key    : événement compté par le serveur.
 *  max    : true = on garde la meilleure valeur atteinte (ex. série de coups) au lieu d'additionner.
 *  target : fonction (niveau) -> objectif.
 */
const DEFS = {
  kill:     { icon: 'sword',  text: (n) => `Vaincre ${n} monstre${n > 1 ? 's' : ''}`,                    target: (L) => 20 + Math.min(40, Math.floor(L / 2)) },
  finisher: { icon: 'combo',  text: (n) => `Placer ${n} coups finaux (3e coup du combo)`, target: () => 12 },
  skill:    { icon: 'spark',  text: (n) => `Lancer ${n} compétences`,                  target: () => 25 },
  parry:    { icon: 'shield', text: (n) => `Réussir ${n} parades contre des monstres`,   target: () => 8 },
  charged:  { icon: 'charge', text: (n) => `Toucher avec ${n} attaques chargées`,        target: () => 6 },
  combo:    { icon: 'flame',  text: (n) => `Atteindre une série de ${n} coups`,          target: () => 12, max: true },
  upgrade:  { icon: 'anvil',  text: (n) => `Tenter ${n} améliorations à la forge`,       target: () => 3 },
  elite:    { icon: 'skull',  text: (n) => `Vaincre ${n} monstres d'élite ou champions`, target: () => 3 },
  boss:     { icon: 'crown',  text: () => 'Vaincre 1 boss',                              target: () => 1 },
};
// Une quête de chaque groupe chaque jour ; mult = taille de la récompense.
const GROUPS = [
  { mult: 1.0, pool: ['kill', 'finisher', 'skill'] },
  { mult: 1.5, pool: ['parry', 'charged', 'combo', 'upgrade'] },
  { mult: 2.2, pool: ['elite', 'boss'] },
];

/** Petit générateur pseudo-aléatoire : même graine = même tirage pour tout le monde. */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draw(day, level) {
  const rnd = mulberry32((day * 2654435761) >>> 0);
  return GROUPS.map((g) => {
    const id = g.pool[Math.floor(rnd() * g.pool.length)];
    return { id, t: DEFS[id].target(level), p: 0, c: 0 };
  });
}

const validQuest = (x) => x && typeof x === 'object' && Object.hasOwn(DEFS, x.id)
  && Number.isInteger(x.t) && x.t > 0 && x.t < 10000
  && Number.isInteger(x.p) && x.p >= 0 && (x.c === 0 || x.c === 1);

/** Renvoie les quêtes du jour du joueur (les renouvelle si le jour a changé ou si les données sont abîmées). */
function ensure(p) {
  const d = dayNow();
  let qd = p.questData;
  if (!qd || typeof qd !== 'object' || qd.day !== d || !Array.isArray(qd.q) || qd.q.length !== GROUPS.length || !qd.q.every(validQuest)) {
    qd = { day: d, q: draw(d, p.level), bonus: 0, total: qd && Number.isInteger(qd.total) && qd.total > 0 ? qd.total : 0 };
    p.questData = qd;
    p.dirty = true;
    p.questDirty = true;
  }
  if (qd.bonus !== 1) qd.bonus = 0;
  return qd;
}

/** Récompense d'une quête (selon le niveau actuel du joueur). */
function reward(p, i) {
  const m = GROUPS[i].mult;
  return {
    gold: Math.round(m * (40 + 15 * p.level)),
    xp: Math.floor(R.xpToNext(p.level) * 0.06 * m),
    stones: i === 0 ? 0 : i === 1 ? 1 : 2,
    crystals: 0,
  };
}
function bonusReward(p) {
  return {
    gold: Math.round(150 + 50 * p.level),
    xp: Math.floor(R.xpToNext(p.level) * 0.10),
    stones: 2,
    crystals: 2 + Math.floor(p.level / 25),
  };
}

/**
 * Le serveur signale un événement de jeu : « ce joueur vient de vaincre un monstre », etc.
 * Appelé uniquement par le code du serveur (jamais par un message du client).
 */
function progress(p, key, n = 1) {
  if (!p || !p.isPlayer) return;
  const qd = ensure(p);
  let changed = false;
  qd.q.forEach((q) => {
    const def = DEFS[q.id];
    if (def === undefined || q.c === 1) return;
    if (q.id !== key || q.p >= q.t) return;
    const before = q.p;
    q.p = Math.min(q.t, def.max ? Math.max(q.p, n) : q.p + n);
    if (q.p === before) return;
    changed = true;
    if (q.p >= q.t) {
      p.send({ t: 'note', m: `Quête accomplie : ${def.text(q.t)} — récupérez la récompense (touche M).` });
      p.send({ t: 'qdone' });
    }
  });
  if (changed) { p.dirty = true; p.questDirty = true; }
}

/** Nombre de récompenses prêtes à être récupérées (pastille sur le bouton Quêtes). */
function claimable(p) {
  const qd = ensure(p);
  let n = 0;
  for (const q of qd.q) if (q.c === 0 && q.p >= q.t) n++;
  if (qd.bonus === 0 && qd.q.every((q) => q.c === 1)) n++;
  return n;
}

/** Ce que le client affiche. */
function view(p) {
  const qd = ensure(p);
  const allDone = qd.q.every((q) => q.c === 1);
  return {
    t: 'quests',
    q: qd.q.map((q, i) => ({ id: q.id, ic: DEFS[q.id].icon, tx: DEFS[q.id].text(q.t), p: q.p, g: q.t, c: q.c, rw: reward(p, i) })),
    bonus: { c: qd.bonus, ready: allDone && qd.bonus === 0 ? 1 : 0, rw: bonusReward(p) },
    total: qd.total,
    reset: Math.max(0, Math.ceil(((qd.day + 1) * DAY_MS - Date.now()) / 1000)),
    n: claimable(p),
  };
}

function give(p, rw, world) {
  p.gold += rw.gold;
  p.stones += rw.stones;
  p.crystals += rw.crystals;
  const lv = p.gainXp(rw.xp);
  if (lv && world) world.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
}

function claim(p, m, world) {
  const qd = ensure(p);
  const i = Math.floor(Number(m.i));
  if (!Number.isInteger(i) || i < 0 || i > GROUPS.length) return;
  let rw;
  if (i === GROUPS.length) {
    // bonus : seulement quand les 3 quêtes ont été récupérées
    if (qd.bonus === 1 || !qd.q.every((q) => q.c === 1)) return note(p, 'Récupérez d\'abord les 3 quêtes du jour.');
    qd.bonus = 1;
    rw = bonusReward(p);
  } else {
    const q = qd.q[i];
    if (q.c === 1) return note(p, 'Récompense déjà récupérée.');
    if (q.p < q.t) return note(p, 'Cette quête n\'est pas terminée.');
    q.c = 1;
    qd.total++;
    rw = reward(p, i);
  }
  give(p, rw, world);
  p.send({ t: 'qclaim', i, rw });
  p.send(view(p));
  sync(p); // envoie l'inventaire/profil et enregistre tout de suite
}

const ACTIONS = new Set(['quests', 'claimq']);
function handle(p, m, world) {
  switch (m.t) {
    case 'quests': return p.send(view(p));
    case 'claimq': return claim(p, m, world);
    default: return undefined;
  }
}

module.exports = { DEFS, GROUPS, ACTIONS, handle, progress, view, claimable, ensure, draw, reward, bonusReward, dayNow };
