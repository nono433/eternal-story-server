'use strict';
// Petits outils communs à l'économie et à la boutique.
const C = require('./config');

/** Affiche un message au joueur (bandeau en haut de l'écran). */
const note = (p, m) => p.send({ t: 'note', m });

/** Après une modification : renvoie l'inventaire et le profil au client, et enregistre le joueur. */
function sync(p) {
  p.send({ t: 'inv', items: p.clientItems(), cap: C.INVENTORY_SIZE });
  p.meDirty = true;
  p.dirty = true;
  try { p.save(); } catch (e) { console.error('Erreur de sauvegarde', e); }
}

module.exports = { note, sync };
