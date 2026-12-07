'use strict';
// ============================================================
//  Obstacles fixes (cercles) : colonnes, statues, braseros, arbres, rochers.
//  Chaque obstacle : { x, y, r, h, k } (h = hauteur en unités, k = type).
//  Ils bloquent les joueurs et arrêtent les tirs. La liste est envoyée au client.
// ============================================================
const C = require('./config');

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function build(mode) {
  const out = [];
  const add = (x, y, r, h, k) => out.push({ x: Math.round(x), y: Math.round(y), r, h, k });
  if (mode === 'pvp') {
    const R = C.ARENA_RADIUS;
    for (let i = 0; i < 24; i++) { const a = Math.PI * 2 * (i + 0.5) / 24; add(Math.cos(a) * (R - 140), Math.sin(a) * (R - 140), 62, 700, 'pillar'); }
    for (let i = 0; i < 8; i++) { const a = Math.PI * 2 * (i + 0.5) / 8 + Math.PI * 2 / 48; add(Math.cos(a) * (R - 230), Math.sin(a) * (R - 230), 42, 260, 'statue'); }
    for (let i = 0; i < 8; i++) { const a = Math.PI * 2 * (i + 0.5) / 8; add(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62, 26, 110, 'brazier'); }
    for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + Math.PI / 4; add(Math.cos(b) * 1750, Math.sin(b) * 1750, 34, 300 + 110, 'tbrazier'); }
  } else {
    const R = C.PVE_RADIUS, rand = rng(4242);
    // arbres et rochers dispersés dans la plaine (jamais près du centre ni collés les uns aux autres)
    const tries = [['tree', 70, 24, 650, 130], ['rock', 25, 45, 110, 220], ['crate', 34, 36, 110, 14], ['wreck', 8, 88, 230, 30]];
    const area = (R / 3600) * (R / 3600);   // la plaine a grandi : plus de décors
    for (const [k, n0, r0, h, rr] of tries) {
      const n = Math.round(n0 * area);
      let placed = 0, guard = 0;
      while (placed < n && guard++ < 12000) {
        const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * (R - 260);
        if (d < 700) continue;   // grande place dégagée autour du Sanctuaire
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const r = k === 'tree' ? r0 + rand() * 6 : k === 'crate' ? r0 + rand() * rr : r0 + rand() * rr * 0.4;
        if (out.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 150)) continue;
        add(x, y, Math.round(r), k === 'rock' ? Math.round(r * 2.2) : h, k); placed++;
      }
    }
  }
  return out;
}

module.exports = { build };
