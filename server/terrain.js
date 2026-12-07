'use strict';
// ============================================================
//  Relief de l'arène PvP : plateaux, anneau surélevé, tours, rampes.
//  H(x, y) = hauteur du sol en unités (100 unités = 2 m).
//  Les mêmes valeurs sont recopiées dans le client (scripts/terrain.gd).
// ============================================================
const STEP = 40;            // un joueur ne peut pas monter plus haut que ça d'un pas (falaise = mur)
const H1 = 150, H2 = 300;   // hauteur du 1er et du 2e étage

const RING = { r0: 650, r1: 1250, h: H1 };
// rampes : de (x0,y0) à (x1,y1), largeur totale w, hauteur h0 -> h1
const RAMPS = [];
const TOWERS = [];
for (let k = 0; k < 4; k++) {
  const a = k * Math.PI / 2;               // 4 rampes cardinales : sol -> 1er étage
  RAMPS.push({ x0: Math.cos(a) * 380, y0: Math.sin(a) * 380, x1: Math.cos(a) * 650, y1: Math.sin(a) * 650, w: 240, h0: 0, h1: H1 });
  const b = a + Math.PI / 4;               // 4 tours diagonales : 2e étage, accessibles depuis l'anneau
  TOWERS.push({ x: Math.cos(b) * 1750, y: Math.sin(b) * 1750, r: 230, h: H2 });
  RAMPS.push({ x0: Math.cos(b) * 1250, y0: Math.sin(b) * 1250, x1: Math.cos(b) * 1520, y1: Math.sin(b) * 1520, w: 200, h0: H1, h1: H2 });
}

function rampH(rp, x, y) {
  const dx = rp.x1 - rp.x0, dy = rp.y1 - rp.y0, L2 = dx * dx + dy * dy;
  const px = x - rp.x0, py = y - rp.y0;
  const u = (px * dx + py * dy) / L2;
  if (u < 0 || u > 1) return 0;
  const L = Math.sqrt(L2);
  const v = Math.abs(px * dy - py * dx) / L;
  if (v > rp.w / 2) return 0;
  return rp.h0 + (rp.h1 - rp.h0) * u;
}

function heightAt(x, y) {
  let h = 0;
  const rho = Math.sqrt(x * x + y * y);
  if (rho >= RING.r0 && rho <= RING.r1) h = RING.h;
  for (const t of TOWERS) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy <= t.r * t.r && t.h > h) h = t.h; }
  for (const rp of RAMPS) { const v = rampH(rp, x, y); if (v > h) h = v; }
  return h;
}

module.exports = { STEP, H1, H2, RING, RAMPS, TOWERS, heightAt };
