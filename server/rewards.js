'use strict';
// ============================================================
//  Récompenses périodiques pour les meilleurs joueurs
//  (distribuées automatiquement, même aux joueurs hors-ligne)
// ============================================================
const C = require('./config');
const DB = require('./db');
const Items = require('./items');

const BOARDS = [
  { key: 'level',    label: 'Niveau',            ok: (r) => r.level >= 5 },
  { key: 'power',    label: 'Puissance',         ok: (r) => r.power >= 300 },
  { key: 'pvp',      label: 'Meilleur combattant', ok: (r) => r.pvpKills >= 1 },
  { key: 'monsters', label: 'Chasseur de monstres', ok: (r) => r.monsters >= 50 },
];
const PRIZES = [
  { crystals: 100, relics: 3, stones: 30, rarity: 6, text: '1re place' },
  { crystals: 60,  relics: 2, stones: 20, rarity: 5, text: '2e place' },
  { crystals: 30,  relics: 1, stones: 10, rarity: 4, text: '3e place' },
];

function grant(world, row, prize, label) {
  const online = world.players.get(row.id);
  const msg = `🏅 Récompense « ${label} » (${prize.text}) : +${prize.crystals} cristaux, +${prize.relics} reliques, +${prize.stones} pierres !`;
  if (online) {
    online.crystals += prize.crystals; online.relics += prize.relics; online.stones += prize.stones;
    online.send({ t: 'loot', xp: 0, gold: 0, mat: 0, stones: prize.stones, crystals: prize.crystals, relics: prize.relics, items: [], sold: 0, from: 'Récompense du classement' });
    online.send({ t: 'note', m: msg });
    online.meDirty = true; online.dirty = true;
    online.save();
  } else {
    DB.tx(() => {
      DB.db.prepare('UPDATE players SET crystals = crystals + ?, relics = relics + ?, stones = stones + ? WHERE account_id = ?')
        .run(prize.crystals, prize.relics, prize.stones, row.id);
      DB.addMail(row.id, msg);
    });
  }
}

function distribute(world) {
  const winners = [];
  for (const b of BOARDS) {
    const rows = DB.leaderboard(b.key, 3);
    rows.forEach((row, i) => {
      if (!b.ok(row)) return;
      grant(world, row, PRIZES[i], b.label);
      if (i === 0) winners.push(`${b.label} : ${row.name}`);
    });
  }
  if (winners.length) world.system(`🏅 Récompenses des classements distribuées ! ${winners.join(' · ')}`);
}

/** À appeler régulièrement : distribue si l'échéance est passée. */
function check(world) {
  const now = Date.now();
  const next = Number(DB.getMeta('next_reward', 0));
  if (!next) { DB.setMeta('next_reward', now + C.REWARD_INTERVAL * 1000); return; }
  if (now < next) return;
  DB.setMeta('next_reward', now + C.REWARD_INTERVAL * 1000);
  distribute(world);
}
const nextRewardAt = () => Number(DB.getMeta('next_reward', 0));

module.exports = { check, distribute, nextRewardAt };
