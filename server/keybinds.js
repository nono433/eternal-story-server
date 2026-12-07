'use strict';
// ============================================================
//  TOUCHES PERSONNALISÉES (enregistrées sur le compte)
//  Le serveur ne s'en sert pas pour jouer : il les garde seulement, bien vérifiées, pour que
//  chaque joueur retrouve ses touches sur n'importe quel ordinateur.
//  On ne stocke que ce qui change par rapport aux touches d'origine (qui sont dans public/js/keybinds.js).
//  Une touche s'écrit : une lettre ou un signe en minuscule (« a », « & »), « space », « shift »,
//  « arrowup »…, « code:Digit1 » (rangée de chiffres / pavé numérique) ou « mouse0 » à « mouse4 » (souris).
// ============================================================
const ACTION_IDS = [
  'up', 'down', 'left', 'right', 'attack', 'parry', 'dodge', 'charge', 'potion', 'cons1', 'cons2', 'cons3', 'cons4',
  'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill6', 'skill7',
  'win_char', 'win_forge', 'win_shop', 'win_skills', 'win_class', 'win_quests', 'win_ranks', 'win_options', 'win_help',
];
const MAX_PER_ACTION = 3;
const NAMED = new Set(['space', 'shift', 'tab', 'backspace', 'delete', 'insert', 'home', 'end', 'pageup', 'pagedown',
  'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
/** Touches jamais utilisables : le chat, la fermeture des fenêtres, et celles du navigateur. */
const FORBIDDEN = new Set(['enter', 'escape', 'f5', 'f11', 'f12']);

/** Une touche écrite correctement ? */
function validToken(t) {
  if (typeof t !== 'string' || !t || t.length > 24) return false;
  if (FORBIDDEN.has(t)) return false;
  if (/^mouse[0-4]$/.test(t)) return true;
  if (/^code:(Digit[0-9]|Numpad[0-9A-Za-z]{1,10})$/.test(t)) return true;
  if (NAMED.has(t)) return true;
  if (/^f([1-9]|1[0-2])$/.test(t)) return !FORBIDDEN.has(t);
  return [...t].length === 1 && !/\s/.test(t) && t === t.toLowerCase() && !/[\u0000-\u001f\u007f]/.test(t);
}

/**
 * Nettoie des réglages venus du client (ou de la base) : ne garde que les actions connues et les touches valides,
 * sans doublons, 3 touches au plus par action, et jamais la même touche pour deux actions (la première gagne).
 * Un tableau vide est conservé : cela signifie « cette action n'a plus de touche ».
 */
function sanitize(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  const used = new Set();
  for (const id of ACTION_IDS) {
    const list = input[id];
    if (!Array.isArray(list)) continue;
    const keep = [];
    for (const t of list) {
      if (keep.length >= MAX_PER_ACTION) break;
      if (!validToken(t) || used.has(t) || keep.includes(t)) continue;
      keep.push(t); used.add(t);
    }
    out[id] = keep;
  }
  return out;
}

const ACTIONS = new Set(['setkeys']);

function handle(p, m) {
  if (m.t !== 'setkeys') return undefined;
  const t = Date.now();
  if (t - (p.keysAt || 0) < 250) return undefined; // pas plus de 4 enregistrements par seconde
  p.keysAt = t;
  p.keybinds = m.k === null ? {} : sanitize(m.k); // null = tout remettre aux touches d'origine
  p.dirty = true;
  try { p.save(); } catch (e) { console.error('Erreur de sauvegarde des touches', e); }
  p.send({ t: 'keys', k: p.keybinds });
  return undefined;
}

module.exports = { ACTION_IDS, ACTIONS, MAX_PER_ACTION, validToken, sanitize, handle };
