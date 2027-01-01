'use strict';
// ============================================================
//  MODE HISTOIRE : le village de Yoruzato (monde ouvert), les personnages et les missions.
//  Unités du serveur : 1 unité = 2 cm. La ville est une grille de blocs de 700x700 séparés par des rues de 500.
//  Les rues passent par x = 0 et y = 0 : deux grandes avenues se croisent sur la place centrale.
// ============================================================
const K = 1.0;                // échelle du plan (1 = taille d'origine ; la ville est agrandie en ajoutant des quartiers, pas en grossissant les objets)
const CITY_R = Math.round(24000 * K);         // rayon de la zone de jeu (couvre Yoruzato et Shirogane ; tout le reste est mur)
const GATE = { x: 0, y: Math.round(-2350 * K), r: Math.round(700 * K) };   // esplanade de la Porte de l'Ombre

// Zones praticables (rectangles x0, y0, x1, y1). Tout le reste est mur / immeuble.
// Une grande avenue nord-sud (10 m), une rue est-ouest, trois petites places (porte, marché, ruelles) et deux impasses.
const WALK_RAW = [
  [-300, -2900, 300, 1700],       // avenue principale (12 m)
  [-2700, -300, 2700, 300],       // rue transversale
  [-1000, -2900, 1000, -1900],    // esplanade de la Porte (nord)
  [1500, -700, 2700, 700],        // Marché aux lanternes (est)
  [-2700, -500, -1700, 500],      // Ruelles de la Pluie (ouest)
  [-500, 1000, 500, 1700],        // départ (sud)
  [300, -1400, 1100, -1100],      // impasse est
  [-1100, 500, -300, 800],        // impasse ouest
  // ---- grande extension de la ville (nouveaux quartiers est, ouest et sud) ----
  [-300, 1700, 300, 4400],        // l'avenue continue vers le sud
  [2700, -300, 6000, 300],        // la rue transversale continue vers l'est
  [-6000, -300, -2700, 300],      // ... et vers l'ouest
  [4200, -2500, 4800, 4400],      // grande rue nord-sud est
  [-4800, -2500, -4200, 4400],    // grande rue nord-sud ouest
  [-4800, 3800, 4800, 4400],      // grande rue est-ouest du sud
  [1800, 1700, 2400, 3800],       // rue secondaire sud-est
  [-2400, 1700, -1800, 3800],     // rue secondaire sud-ouest
];
const sc4 = (r) => r.map((v) => Math.round(v * K));
// ---------------------------------------------------------------
//  DEUXIÈME VILLE : Shirogane, grande ville d'immeubles au sud, reliée à Yoruzato par une longue route de campagne.
//  Cinq avenues nord-sud et cinq avenues est-ouest (largeur 12 m), seize îlots d'immeubles, une place centrale.
// ---------------------------------------------------------------
const C2_AVX = [-5400, -2700, 0, 2700, 5400];
const C2_AVY = [10300, 12700, 15100, 17500, 19900];
const C2_ROAD = [-300, 4400, 300, 10000];                  // la route de campagne : de l'avenue sud de Yoruzato aux portes de Shirogane
const C2_PLAZA = [300, 13000, 2400, 14800];                // place de la Lune (au centre)
const C2_WALK = [C2_ROAD, C2_PLAZA];
for (const cx of C2_AVX) C2_WALK.push([cx - 300, 10000, cx + 300, 20200]);
for (const cy of C2_AVY) C2_WALK.push([-5700, cy - 300, 5700, cy + 300]);
const C2_LOTS = [];
{
  // seize îlots de 2100 x 1800, découpés en 3 x 2 parcelles (700 x 900) : un immeuble par parcelle
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const bx0 = C2_AVX[i] + 300, bx1 = C2_AVX[i + 1] - 300, by0 = C2_AVY[j] + 300, by1 = C2_AVY[j + 1] - 300;
    if (bx0 === C2_PLAZA[0] && by0 === C2_PLAZA[1]) continue;
    const w = (bx1 - bx0) / 3, hh = (by1 - by0) / 2;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
      let m = 0;
      if (a === 0) m |= 2;
      if (a === 2) m |= 1;
      if (b === 0) m |= 8;
      if (b === 1) m |= 4;
      C2_LOTS.push([bx0 + a * w, by0 + b * hh, bx0 + (a + 1) * w, by0 + (b + 1) * hh, m]);
    }
  }
  // couronne extérieure : ouest, est, nord (de part et d'autre de la route) et sud
  for (let k = 0; k < 10; k++) {
    const y0 = 10000 + k * 1020;
    C2_LOTS.push([-6600, y0, -5700, y0 + 1020, 1]);
    C2_LOTS.push([5700, y0, 6600, y0 + 1020, 2]);
  }
  for (let k = 0; k < 6; k++) {
    C2_LOTS.push([-5700 + k * 900, 9100, -5700 + (k + 1) * 900, 10000, 4]);
    C2_LOTS.push([300 + k * 900, 9100, 300 + (k + 1) * 900, 10000, 4]);
  }
  for (let k = 0; k < 12; k++) C2_LOTS.push([-5700 + k * 950, 20200, -5700 + (k + 1) * 950, 21100, 8]);
}
// Intérieurs (forge et guilde) : deux salles à l'écart, à l'est de Shirogane. On y entre en marchant sur la porte d'un immeuble.
const ROOMS = {
  forge: { rect: [7000, 100, 7700, 700], inn: { x: 7350, y: 420 }, exit: { x: 7350, y: 210 }, name: 'Forge de Tetsu' },
  guild: { rect: [7000, 1000, 7700, 1600], inn: { x: 7350, y: 1320 }, exit: { x: 7350, y: 1110 }, name: 'Guilde des Chasseurs' },
  shop: { rect: [7000, 1900, 7700, 2500], inn: { x: 7350, y: 2220 }, exit: { x: 7350, y: 2010 }, name: 'Boutique de Yuki' },
};
const DOORS = [
  { id: 'forge', lot: [300, 11500, 1000, 12400], x: 650, y: 12520, back: { x: 650, y: 12720 } },
  { id: 'guild', lot: [1700, 11500, 2400, 12400], x: 2050, y: 12520, back: { x: 2050, y: 12720 } },
  { id: 'shop', lot: [1000, 11500, 1700, 12400], x: 1350, y: 12520, back: { x: 1350, y: 12720 } },
];
const ROOM_WALK = Object.values(ROOMS).map((r) => r.rect);
// ---------------------------------------------------------------
//  TERRES SAUVAGES : les monts Kurokage (à l'est de la route de campagne) et la forêt des Murmures (à l'ouest).
//  Chaque région est un réseau de lieux reliés par des sentiers. Le client en déduit le relief (wild.gd) ; ici on ne garde que les cases praticables.
//  nœud : [x, y, rayon, altitude en mètres] ; sentier : [nœud a, nœud b, 1 si c'est une grotte]
// ---------------------------------------------------------------
const WILD = {
  nodes: {
    // --- monts Kurokage ---
    m0: [300, 7100, 340, 0], m1: [1900, 7150, 420, 1], val: [4200, 7350, 560, 3], m3: [6700, 7050, 400, 6], camp: [9100, 7000, 820, 8],
    ca: [9000, 8350, 230, 7], cb: [9500, 9300, 240, 4], cristal: [10500, 10100, 680, 2],
    m5: [10700, 6250, 330, 13], belv: [12000, 5300, 560, 19], m7: [11300, 3950, 330, 26], col: [12300, 2700, 720, 31],
    la: [13600, 2950, 230, 31], loups: [14900, 3600, 680, 28],
    m9: [11500, 1300, 330, 39], sommet: [12500, -500, 820, 48],
    ka: [13300, 5750, 230, 17], kb: [14500, 6500, 250, 12], coeur: [15500, 7700, 800, 7],
    // --- forêt des Murmures ---
    f0: [-300, 7100, 340, 0], clair: [-2300, 7050, 760, 1], cercle: [-5000, 7350, 820, 2], f3: [-7400, 7050, 420, 3], etang: [-9700, 7200, 1060, 3],
    f5: [-9500, 8900, 340, 5], ruines: [-10200, 10400, 760, 6], f7: [-9900, 5400, 340, 5], bambou: [-10700, 4300, 700, 6],
    ra: [-12000, 4600, 230, 5], renard: [-13100, 5600, 640, 3],
  },
  edges: [
    ['m0', 'm1'], ['m1', 'val'], ['val', 'm3'], ['m3', 'camp'], ['camp', 'ca', 1], ['ca', 'cb', 1], ['cb', 'cristal', 1],
    ['camp', 'm5'], ['m5', 'belv'], ['belv', 'm7'], ['m7', 'col'], ['col', 'la', 1], ['la', 'loups', 1], ['col', 'm9'], ['m9', 'sommet'],
    ['belv', 'ka', 1], ['ka', 'kb', 1], ['kb', 'coeur', 1],
    ['f0', 'clair'], ['clair', 'cercle'], ['cercle', 'f3'], ['f3', 'etang'], ['etang', 'f5'], ['f5', 'ruines'], ['etang', 'f7'], ['f7', 'bambou'],
    ['bambou', 'ra', 1], ['ra', 'renard', 1],
  ],
  lake: [-9700, 7200, 520],   // étang de la Lune (peu profond : on peut marcher dedans)
};
// Lieux à découvrir : n = nom, d = petite phrase, lv = niveau conseillé, lair = tanière (boss au fond d'une grotte ou au sommet)
const ZONES = [
  { id: 'clair', n: 'Clairière des Murmures', g: 'foret', lv: 2, d: 'Le vent y répète des mots que personne n\'a prononcés.' },
  { id: 'cercle', n: 'Cercle des Anciens', g: 'foret', lv: 4, d: 'Des pierres dressées bien avant le sanctuaire.' },
  { id: 'etang', n: 'Étang de la Lune', g: 'foret', lv: 6, d: 'Même en plein jour, la lune s\'y reflète.' },
  { id: 'bambou', n: 'Bosquet de bambous', g: 'foret', lv: 7, d: 'Quelque chose de roux file entre les tiges.' },
  { id: 'ruines', n: 'Temple englouti', g: 'foret', lv: 8, d: 'La forêt a repris ce que les prêtres ont abandonné.' },
  { id: 'renard', n: 'Terrier du Renard', g: 'foret', lv: 9, lair: 'w_renard', d: 'Neuf queues, neuf mensonges.' },
  { id: 'val', n: 'Vallée des Vents', g: 'mont', lv: 4, d: 'La porte des monts Kurokage.' },
  { id: 'camp', n: 'Camp des Grimpeurs', g: 'mont', lv: 6, d: 'Un feu encore tiède. Les grimpeurs, eux, ne sont pas revenus.' },
  { id: 'cristal', n: 'Grotte aux Cristaux', g: 'mont', lv: 8, lair: 'w_cristal', d: 'La montagne chante quand on s\'approche.' },
  { id: 'belv', n: 'Belvédère de Kurokage', g: 'mont', lv: 10, d: 'D\'ici, on voit Yoruzato et Shirogane en même temps.' },
  { id: 'col', n: 'Col du Vent', g: 'mont', lv: 12, d: 'Les loups y chassent en meute.' },
  { id: 'loups', n: 'Antre des Loups', g: 'mont', lv: 14, lair: 'w_alpha', d: 'Des os, et des yeux dans le noir.' },
  { id: 'coeur', n: 'Cœur de la Montagne', g: 'mont', lv: 17, lair: 'w_colosse', d: 'Le sol bat comme un cœur.' },
  { id: 'sommet', n: 'Sommet de Kurokage', g: 'mont', lv: 20, lair: 'w_yuki', d: 'Le toit du monde, et celle qui le garde.' },
].map((z) => ({ ...z, x: WILD.nodes[z.id][0], y: WILD.nodes[z.id][1], r: WILD.nodes[z.id][2] }));
WILD.zones = ZONES.map((z) => ({ id: z.id, n: z.n, g: z.g, lv: z.lv, x: z.x, y: z.y, r: z.r, lair: z.lair ? 1 : 0 }));
const REGIONS = { foret: 'Forêt des Murmures', mont: 'Monts Kurokage' };
// Campements de monstres : [lieu ou sentier, décalage x, décalage y, niveau, ennemis]
const CAMPS = [
  ['clair', 250, -250, 2, [['w_wolf', 3]]], ['clair', -350, 300, 3, [['s_grunt', 3]]],
  ['cercle', 0, 0, 4, [['s_grunt', 3], ['s_archer', 1]]], ['f3', 0, 0, 5, [['w_wolf', 3]]],
  ['etang', -820, 120, 6, [['s_onryo', 3]]], ['etang', 780, -260, 6, [['w_wolf', 4]]], ['bambou', 0, -150, 7, [['s_assassin', 2], ['s_dodger', 2]]],
  ['ruines', 200, 200, 8, [['s_onryo', 3], ['s_mage', 1]]], ['f5', 0, 0, 7, [['w_wolf', 4]]],
  ['m1', 300, 0, 2, [['w_wolf', 2]]], ['val', 150, 50, 4, [['s_grunt', 4], ['s_archer', 1]]], ['m3', 0, 0, 5, [['w_wolf', 4]]],
  ['cb', 0, 0, 8, [['w_golem', 2]]], ['m5', 0, 0, 9, [['s_grunt', 3], ['s_knight', 1]]], ['belv', 120, -120, 10, [['w_wolf', 3], ['w_golem', 1]]],
  ['m7', 0, 0, 11, [['s_archer', 2], ['s_dodger', 2]]], ['col', 100, 100, 12, [['w_wolf', 5]]], ['kb', 0, 0, 15, [['w_golem', 3]]],
  ['m9', 0, 0, 16, [['s_onryo', 3], ['s_armure', 1]]],
].map(([at, dx, dy, lv, l]) => ({ x: WILD.nodes[at][0] + dx, y: WILD.nodes[at][1] + dy, lv, l }));
for (const z of ZONES) if (z.lair) CAMPS.push({ x: z.x, y: z.y, lv: z.lv, l: [[z.lair, 1]], lair: z.id });
/** Distance (négative dedans) au sentier ou au lieu le plus proche. */
function wildDist(x, y) {
  let best = 1e9;
  for (const [a, b] of WILD.edges) {
    const A = WILD.nodes[a], B = WILD.nodes[b], dx = B[0] - A[0], dy = B[1] - A[1];
    const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy)));
    const w = Math.min(A[2], B[2], 360);   // largeur du sentier entre deux lieux
    best = Math.min(best, Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t) - w, Math.hypot(x - A[0], y - A[1]) - A[2], Math.hypot(x - B[0], y - B[1]) - B[2]);
  }
  return best;
}
/** Région sauvage d'un point (ou '' dans les villes et sur la route). */
const regionAt = (x, y) => (Math.abs(x) < 450 ? '' : x > 450 && (x > 7900 || (y > 5700 && y < 9000)) ? 'mont' : x < -450 && y > 2600 && (x < -7800 || (y > 5700 && y < 9000)) ? 'foret' : '');
const inRoom = (x, y) => x > 6900 && x < 7800 && y < 2700;   // intérieurs (forge, guilde, boutique)
const WALK = WALK_RAW.concat(C2_WALK, ROOM_WALK).map(sc4);
const CELL = 100;
const BX0 = Math.round(-14400 * K), BY0 = Math.round(-3300 * K), BX1 = Math.round(17000 * K), BY1 = Math.round(22000 * K);
const NX = (BX1 - BX0) / CELL, NY = (BY1 - BY0) / CELL;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Grille de cases praticables. */
function grid() {
  const g = new Uint8Array(NX * NY);
  for (const [x0, y0, x1, y1] of WALK) {
    for (let j = Math.floor((y0 - BY0) / CELL); j < Math.ceil((y1 - BY0) / CELL); j++) {
      for (let i = Math.floor((x0 - BX0) / CELL); i < Math.ceil((x1 - BX0) / CELL); i++) g[j * NX + i] = 1;
    }
  }
  // terres sauvages : toutes les cases à l'intérieur des lieux et des sentiers
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = BX0 + i * CELL + CELL / 2, y = BY0 + j * CELL + CELL / 2;
    if (!regionAt(x, y) && !(y > 6700 && y < 7500 && Math.abs(x) < 600)) continue;
    if (wildDist(x, y) < 0) g[j * NX + i] = 1;
  }
  return g;
}
const G = grid();
const walkAt = (x, y) => { const i = Math.floor((x - BX0) / CELL), j = Math.floor((y - BY0) / CELL); return i >= 0 && j >= 0 && i < NX && j < NY && G[j * NX + i] === 1; };

/** Quartier d'un point : marché (est), ruelles (ouest), centre d'affaires (nord), résidentiel (reste). */
function district(x, y) {
  if (y > 8800) return 'down';
  if (y > 1800) return x < 0 ? 'alley' : 'res';
  if (x > 3300) return 'res';
  if (x < -3300) return 'alley';
  if (x > 1300) return 'market';
  if (x < -1300) return 'alley';
  if (y < -1500) return 'biz';
  return 'res';
}
const HEIGHTS = { down: [1400, 3200], res: [1800, 3400], market: [900, 1700], alley: [2400, 4200], biz: [3600, 6200] };

/** Murs : des cercles sur les deux premières rangées de cases non praticables autour des rues. */
function buildObstacles() {
  const out = [];
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      if (G[j * NX + i]) continue;
      let near = false;
      for (let dj = -2; dj <= 2 && !near; dj++) for (let di = -2; di <= 2; di++) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < NX && jj < NY && G[jj * NX + ii]) { near = true; break; }
      }
      if (!near) continue;
      const cx = BX0 + i * CELL + CELL / 2, cy = BY0 + j * CELL + CELL / 2;
      out.push({ x: cx, y: cy, r: 75, h: 2400, k: 'bld' });
    }
  }
  return out;
}

/** Parcelles d'immeubles dessinées à la main : [x0, y0, x1, y1, masque, hauteur, quartier].
 *  Masque = côtés qui donnent sur une rue : 1 = +x, 2 = -x, 4 = +y, 8 = -y. */
const RAW_LOTS = [
  // nord-est
  [300, -1100, 1500, -300, 2 | 4], [1500, -1800, 2700, -700, 4], [300, -1900, 1500, -1400, 2 | 4], [1100, -1400, 1500, -1100, 2], [1000, -2900, 2000, -1900, 2],
  // nord-ouest
  [-1700, -1100, -300, -300, 1 | 4], [-2700, -1600, -1700, -500, 4], [-1300, -1900, -300, -1100, 1], [-2000, -2900, -1000, -1900, 1],
  // sud-est
  [300, 300, 1500, 1000, 2 | 8], [1500, 700, 2700, 1800, 8], [500, 1000, 1500, 1700, 2],
  // sud-ouest
  [-1700, 300, -1100, 1700, 8 | 1], [-1100, 300, -300, 500, 8 | 1], [-1100, 800, -300, 1000, 8], [-1100, 1000, -500, 1700, 1],
  // extrémités
  [-3300, -500, -2700, 500, 1], [-2700, 500, -1700, 1600, 8], [2700, -700, 3300, 700, 2], [-500, 1700, 500, 2500, 8], [-1000, -3600, 1000, -2900, 4],
  // façades de fond des places (au-dessus du marché et des ruelles)
  [-1700, -2000, -1300, -1900, 0],
];
// Les anciennes façades qui fermaient les bouts de rues disparaissent : les rues continuent.
const REMOVED = ['-3300,-500,-2700,500', '2700,-700,3300,700', '-500,1700,500,2500'];
const BASE_LOTS = RAW_LOTS.filter((l) => !REMOVED.includes(l.slice(0, 4).join(',')));
const overlap = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
/** Remplit automatiquement les bords des nouvelles rues avec des parcelles de maisons (profondeur 900, longueur 1000 à 1700). */
function genLots() {
  const out = [];
  const r = rng(4242);
  const all = () => BASE_LOTS.concat(out);
  const streets = WALK_RAW.slice(8);
  for (const st of streets) {
    const [x0, y0, x1, y1] = st;
    const horiz = (x1 - x0) > (y1 - y0);
    for (const side of [0, 1]) {
      let t = horiz ? x0 : y0;
      const end = horiz ? x1 : y1;
      while (t < end - 600) {
        const len = Math.min(end - t, 1000 + Math.floor(r() * 700));
        const t0 = t;
        t += len;
        if (len < 700) continue;
        for (const D of [900, 700]) {
          let rect, mask;
          if (horiz) { rect = side === 0 ? [t0, y0 - D, t0 + len, y0] : [t0, y1, t0 + len, y1 + D]; mask = side === 0 ? 4 : 8; }
          else { rect = side === 0 ? [x0 - D, t0, x0, t0 + len] : [x1, t0, x1 + D, t0 + len]; mask = side === 0 ? 1 : 2; }
          if (WALK_RAW.some((w) => overlap(rect, w, 0)) || C2_WALK.some((w) => overlap(rect, w, 0))) continue;
          if (all().some((l) => overlap(rect, l, 0))) continue;
          out.push([...rect, mask]);
          break;
        }
      }
    }
  }
  return out;
}
const RAW_ALL = BASE_LOTS.concat(genLots(), C2_LOTS);
const LOTS = RAW_ALL.map(([x0, y0, x1, y1, m], i) => {
  const rnd = rng(900 + i * 37);
  const k = district((x0 + x1) / 2, (y0 + y1) / 2);
  const hr = HEIGHTS[k];
  return [Math.round(x0 * K), Math.round(y0 * K), Math.round(x1 * K), Math.round(y1 * K), m, Math.round(hr[0] + rnd() * (hr[1] - hr[0])), k];
}).filter((l) => l[4] !== 0);

const NPCS_RAW = [
  { id: 'lina', name: 'Haruka', role: 'Gardienne du sanctuaire', x: 120, y: 780, skin: 2, a: 3.9 },
  { id: 'sam', name: 'Daigo le Vieux', role: 'Marchand ambulant', x: -900, y: 120, skin: 5, a: 0.0 },
  { id: 'kaito', name: 'Kaito', role: 'Éclaireur des toits', x: 700, y: -1200, skin: 6, a: 3.1 },
  { id: 'mira', name: 'Mio', role: 'Guérisseuse du sanctuaire', x: 150, y: 2500, skin: 1, a: 3.2 },
  { id: 'tetsu', name: 'Tetsu', role: 'Forgeron de Shirogane', x: 7350, y: 560, skin: 3, a: 3.14 },
  { id: 'hayato', name: 'Hayato', role: 'Maître de la guilde', x: 7350, y: 1500, skin: 5, a: 3.14 },
  { id: 'yuki', name: 'Yuki', role: 'Marchande de Shirogane', x: 7350, y: 2360, skin: 4, a: 3.14 },
  { id: 'akira', name: 'Akira', role: 'Informateur de Shirogane', x: 1350, y: 13400, skin: 4, a: 3.1 },
  { id: 'hana', name: 'Hana', role: 'Fleuriste de Shirogane', x: -1500, y: 12900, skin: 4, a: 0.6 },
  { id: 'goro', name: 'Goro', role: 'Cuisinier de ramen', x: 2800, y: 13200, skin: 3, a: 3.14 },
  { id: 'setsuna', name: 'Setsuna', role: 'Gardienne du vieux temple', x: 900, y: 14800, skin: 4, a: 1.6 },
  { id: 'ren', name: 'Ren', role: 'Ancien chasseur d\'ombre', x: 4500, y: 1200, skin: 3, a: 1.6 },
];

const NPCS = NPCS_RAW.map((n) => ({ ...n, x: Math.round(n.x * K), y: Math.round(n.y * K) }));

// Chaque réplique : [qui, texte] ou [qui, texte, caméra]. « hero » = le chasseur (toi).
// Caméra de cinématique : [x, y, hauteur, cible x, cible y, hauteur cible] (x et y en unités du serveur, hauteurs en mètres).
const MISSIONS = [
  {
    id: 'm1', title: 'Premier contact', giver: 'lina',
    intro: [
      ['lina', "Te voilà réveillé, enfin. Je suis Haruka, gardienne du sanctuaire des Chasseurs d'ombre. Te souviens-tu de quelque chose ?"],
      ['hero', "Une lumière violette... et une voix qui m'appelait depuis l'ombre."],
      ['lina', "La Porte d'Ombre, le grand torii du nord. Elle s'est ouverte il y a trois nuits. Depuis, des Soldats de l'Ombre descendent dans les rues de Yoruzato."],
      ['lina', "Ton Éveil t'a donné une arme née de l'ombre. Seuls les Éveillés peuvent blesser ces créatures. Tu es peut-être notre dernier espoir."],
      ['lina', "Première épreuve : le marché aux lanternes, à l'est. Des soldats y retiennent les marchands. Suis la colonne de lumière violette, chasseur, et chasse-les."],
    ],
    obj: "Chasser les Soldats de l'Ombre du marché aux lanternes", where: { x: 2050, y: 0, r: 520 },
    groups: [[['s_grunt', 6]]],
    outro: [
      ['lina', "Bien combattu ! Les marchands sont saufs. Mais ces soldats n'agissent pas seuls : un chef les commande, venu de la Porte."],
      ['lina', "Daigo le Vieux se souvient de ce que le sanctuaire a oublié. Il tient son étal à l'ouest du carrefour. Va le voir."],
    ],
    xp: 80,
  },
  {
    id: 'm2', title: 'Lames sous la pluie', giver: 'sam',
    intro: [
      ['sam', "Alors c'est toi, le nouvel Éveillé... Regarde la marque sur leurs armures : c'est le sceau de Kurogane, le Gardien de la Porte."],
      ['sam', "Kurogane fut le plus grand maître de sabre du sanctuaire. Il a franchi la Porte il y a dix ans pour la sceller de l'intérieur, et il n'en est jamais revenu. Aujourd'hui, c'est lui qui mène l'armée de l'ombre."],
      ['sam', "Ses lieutenants, des assassins et des archers d'ombre, se cachent dans les ruelles de la pluie, à l'ouest. Abats-les et la route du nord s'ouvrira."],
      ['hero', "Compris. Je m'en occupe."],
    ],
    obj: 'Abattre les lieutenants de Kurogane dans les ruelles de la pluie', where: { x: -2150, y: 0, r: 420 },
    groups: [[['s_assassin', 3], ['s_archer', 2]], [['s_assassin', 2], ['s_grunt', 3]]],
    outro: [
      ['lina', "Les lieutenants sont tombés. ... Écoute. Kurogane était mon maître. C'est lui qui m'a appris à tenir une lame."],
      ['lina', "L'Ombre l'a corrompu. Je ne te demande pas de le sauver, chasseur. Je te demande de l'arrêter."],
      ['lina', "Kaito, notre éclaireur, a surveillé la Porte depuis les toits. Retrouve-le, il t'attend dans l'impasse à l'est de l'avenue."],
    ],
    xp: 140,
  },
  {
    id: 'm3', title: "La Porte de l'Ombre", giver: 'kaito',
    intro: [
      ['kaito', "Chasseur ! J'ai guetté la Porte depuis les toits toute la nuit. Elle se dresse tout au bout de l'avenue."],
      ['kaito', "Attends-toi à des chevaliers d'ombre et à des brutes. Et Kurogane ne se bat pas comme les autres : quand son souffle faiblit, l'Ombre le change de forme."],
      ['kaito', "Un conseil : esquive ses attaques rouges au tout dernier instant. Une esquive parfaite ralentit le temps, et ta riposte frappe bien plus fort."],
      ['hero', "Merci, Kaito. C'est moi qui le ramènerai."],
    ],
    obj: "Franchir la Porte de l'Ombre et vaincre Kurogane", where: { x: GATE.x, y: GATE.y, r: 800 },
    groups: [[['s_knight', 2], ['s_brute', 2]], [['s_boss', 1]]],
    // cinématique : Vargas apparaît (jouée quand le boss surgit)
    bossCine: [
      ['narr', "Le sol tremble. Les ombres se resserrent autour de la Porte, comme si elle respirait.", [0, -1250, 5, 0, -2350, 7]],
      ['vargas', "Encore un Éveillé... Dix ans que j'attends derrière cette Porte. Dix ans de silence.", [260, -1750, 2.2, 0, -2350, 3.4]],
      ['hero', "Kurogane ! Haruka m'envoie. Elle te demande de t'arrêter.", null],
      ['vargas', "Haruka... Elle a donc survécu. Alors dis-lui que le Gardien ne dort jamais. Viens, chasseur. Montre-moi ce que l'Ombre t'a donné.", [-300, -1850, 2.8, 0, -2350, 3.2]],
    ],
    outro: [
      ['narr', "Kurogane s'agenouille. L'ombre quitte son armure, et la Porte se referme dans un grondement sourd.", [0, -1500, 6, 0, -2350, 8]],
      ['vargas', "...Merci. Je sentais l'Ombre ramper dans mon esprit. Je n'avais plus la force de lui résister seul.", [200, -1950, 2.0, 0, -2350, 2.8]],
      ['lina', "Kurogane est libre. Yoruzato est sauvé, chasseur. Tu as accompli ce que le sanctuaire n'a pas su faire en dix ans.", null],
      ['lina', "Mais d'autres Portes s'ouvriront, j'en suis sûre. Si tu veux continuer à chasser, je te confierai des missions plus dangereuses.", null],
    ],
    xp: 320, chapterEnd: true,
  },
];

for (const m of MISSIONS) {
  if (m.id !== 'm3') { m.where.x = Math.round(m.where.x * K); m.where.y = Math.round(m.where.y * K); }   // m3 pointe deja la Porte (GATE est agrandie)
  m.where.r = Math.round(m.where.r * K);
}

// Quêtes annexes : facultatives, données par des habitants de la ville. « req » = mission d'histoire à avoir terminée (mi).
const SIDE_QUESTS = [
  {
    id: 'q_mira', title: 'Le pavillon de soins assiégé', giver: 'mira', req: 1,
    intro: [
      ['mira', "Chasseur ! Je suis Mio, guérisseuse du sanctuaire. J'ai installé un pavillon de soins au bout de l'avenue sud, pour les blessés de la Porte."],
      ['mira', "Des Soldats de l'Ombre rôdent autour, attirés par les Éveillés blessés. Ils sentent leur énergie. Si rien n'est fait, ils entreront."],
      ['hero', "Je m'en charge. Reste à l'abri."],
    ],
    obj: "Protéger le pavillon de soins de Mio des Soldats de l'Ombre", where: { x: 0, y: 3500, r: 450 },
    groups: [[['s_grunt', 5]]],
    outro: [
      ['mira', "Merci ! Mes patients dorment enfin tranquilles. Que les esprits du sanctuaire veillent sur toi."],
    ],
    xp: 70, tp: 1,
  },
  {
    id: 'q_kaito', title: 'Les feux de signal éteints', giver: 'kaito', req: 1,
    intro: [
      ['kaito', "Chasseur, j'ai un souci. Mon tour de guet, dans la grande rue à l'est, ne répond plus. Sans ses feux de signal, le sanctuaire ne voit plus rien du village."],
      ['kaito', "Des archers d'ombre l'ont investie, et des assassins couvrent leurs arrières. Ils veulent nous rendre aveugles avant l'assaut final."],
      ['hero', "Je rallume les feux."],
    ],
    obj: "Reprendre la tour de guet de Kaito aux archers de l'ombre", where: { x: 4500, y: -1100, r: 450 },
    groups: [[['s_archer', 3]], [['s_assassin', 2], ['s_archer', 1]]],
    outro: [
      ['kaito', "Les feux brillent de nouveau ! Je revois tout le village. Tu vaux mieux que dix guetteurs, chasseur."],
    ],
    xp: 110, tp: 1,
  },
  {
    id: 'q_ren', title: "L'ancien du sanctuaire", giver: 'ren', req: 2,
    intro: [
      ['ren', "Je te reconnais, tu portes l'éclat de l'Éveil. Moi, c'est Ren. J'étais chasseur d'ombre, dans la troupe de Kurogane, il y a dix ans."],
      ['ren', "Je suis resté de ce côté de la Porte. Un lâche. Depuis, un chevalier d'ombre rôde dans le quartier ouest. Je crois que c'est un de nos anciens camarades."],
      ['ren', "Tue-le, chasseur. Rends-lui la paix. C'est le seul adieu que je peux lui offrir."],
      ['hero', "Je le ferai. Pour lui, et pour toi."],
    ],
    obj: "Libérer l'ancien camarade de Ren, devenu chevalier d'ombre", where: { x: -4500, y: 1500, r: 450 },
    groups: [[['s_knight', 1], ['s_grunt', 3]], [['s_knight', 1], ['s_brute', 1]]],
    outro: [
      ['ren', "...C'est fini pour lui. Merci. Kurogane aussi mérite cette paix. Va jusqu'au bout, chasseur."],
    ],
    xp: 150, tp: 2,
  },
  {
    id: 'q_echo', title: "L'écho de Kurogane", giver: 'lina', req: 3,
    intro: [
      ['lina', "Chasseur, les prêtres du sanctuaire sentent une résonance sur l'esplanade de la Porte. Les restes de l'armée de l'ombre y reforment leurs rangs."],
      ['lina', "Kurogane n'est plus là pour les commander, mais l'Ombre, elle, ne s'éteint jamais. Éteins cet écho avant qu'il ne grandisse."],
    ],
    obj: "Dissiper l'écho de l'armée de l'ombre devant la Porte", where: { x: GATE.x, y: GATE.y, r: 800 },
    groups: [[['s_knight', 2], ['s_brute', 2]], [['s_assassin', 3], ['s_archer', 2]]],
    outro: [
      ['lina', "L'écho s'est tu. Kurogane peut enfin reposer en paix, grâce à toi. Le sanctuaire te doit beaucoup, chasseur."],
    ],
    xp: 200, tp: 2,
  },
];
SIDE_QUESTS.push({
  id: 'q_kitsune', title: 'Le Kitsune aux Neuf Queues', giver: 'sam', req: 3,
  intro: [
    ['sam', "Chasseur, écoute un vieux marchand. Dans les collines à l'ouest rôde un kitsune, un renard-esprit à neuf queues. Les caravanes n'osent plus passer."],
    ['sam', "On dit que celui qui le terrasse gagne son respect : il se laisse alors chevaucher, plus vite que le vent. Les anciens l'ont fait, jadis."],
    ['hero', "Un renard géant comme monture ? Je m'en occupe."],
  ],
  obj: "Vaincre le Kitsune aux Neuf Queues pour pouvoir le chevaucher", where: { x: -2600, y: 3300, r: 500 },
  groups: [[['s_grunt', 3]], [['s_kitsune', 1]]],
  outro: [
    ['sam', "Il s'incline devant toi... Il te reconnaît. Appuie sur la touche de monture : il viendra, et tu iras plus vite que n'importe quel cheval. Prends-en soin !"],
  ],
  xp: 260, tp: 2,
});
SIDE_QUESTS.push({
  id: 'q_akira', title: 'Les ombres de Shirogane', giver: 'akira', req: 3,
  intro: [
    ['akira', "Un chasseur sur la place de la Lune ? Enfin ! Je m'appelle Akira, je vends des nouvelles à Shirogane, la ville blanche."],
    ['akira', "Depuis la chute de Kurogane, des soldats d'ombre errent dans nos grandes avenues. Ils guettent les toits, les ruelles, et les marchands n'osent plus ouvrir."],
    ['akira', "Le grand carrefour, au sud de la place, est leur repaire. Chasse-les, et les lanternes se rallumeront."],
    ['hero', "Je m'en occupe."],
  ],
  obj: "Chasser les ombres du grand carrefour de Shirogane", where: { x: 0, y: 15100, r: 520 },
  groups: [[['s_assassin', 3], ['s_archer', 2]], [['s_knight', 2], ['s_brute', 1]]],
  outro: [
    ['akira', "Le carrefour est libre ! Les lanternes de Shirogane brillent de nouveau. Les marchands te devront bien des repas, chasseur."],
  ],
  xp: 220, tp: 2,
});
SIDE_QUESTS.push({
  id: 'q_hana', title: 'Le marché aux fleurs', giver: 'hana', req: 3,
  intro: [
    ['hana', "Bonjour, chasseur ! Moi c'est Hana, je vends des fleurs sur la place ouest de Shirogane. Enfin... je vendais."],
    ['hana', "Des ombres rapides comme des chats esquivent tout ! Elles ont piétiné mes étals. Des mages les aident, avec leurs sceaux sur le sol."],
    ['hana', "Fais attention aux cercles lumineux par terre : ils explosent. Et ne frappe pas trop vite, les ombres fuyantes se dérobent."],
    ['hero', "Compris. Je nettoie la place."],
  ],
  obj: "Nettoyer le marché aux fleurs de Hana : ombres fuyantes et mages", where: { x: -800, y: 12700, r: 300 },
  groups: [[['s_dodger', 3]], [['s_grunt', 2], ['s_mage', 1]]],
  outro: [['hana', "Mes fleurs ont survécu, presque toutes ! Tiens, elles ne sont pas à vendre, mais ma gratitude, elle, est sincère."]],
  xp: 180, tp: 1,
});
SIDE_QUESTS.push({
  id: 'q_goro', title: 'Le ramen volé', giver: 'goro', req: 4,
  intro: [
    ['goro', "Chasseur ! Goro, cuisinier de ramen. Mon grand chaudron de bouillon a été volé par une bande d'ombres, à l'est de la ville."],
    ['goro', "Des assassins rapides et des archers sur les toits. Rapporte-moi mon bouillon, et je te nourris à vie !"],
    ['hero', "Un chaudron de bouillon... Allons-y."],
  ],
  obj: "Récupérer le chaudron de Goro : assassins, ombres fuyantes et archers", where: { x: 3400, y: 12700, r: 300 },
  groups: [[['s_assassin', 3]], [['s_dodger', 2], ['s_archer', 2]]],
  outro: [['goro', "Mon bouillon ! Intact ! Tu es le meilleur chasseur de Shirogane. Ton prochain bol est offert, et le suivant aussi."]],
  xp: 240, tp: 1,
});
SIDE_QUESTS.push({
  id: 'q_setsuna', title: "L'invocateur du vieux temple", giver: 'setsuna', req: 5,
  intro: [
    ['setsuna', "Je suis Setsuna, gardienne du vieux temple de Shirogane. Un invocateur d'ombres s'est installé dans les ruines, au nord-ouest."],
    ['setsuna', "Il appelle sans cesse des soldats. Tue-le en premier, sinon tu seras submergé. Des mages le protègent."],
    ['hero', "Je commence par l'invocateur. Merci du conseil."],
  ],
  obj: "Vaincre l'invocateur du vieux temple et ses mages", where: { x: -1500, y: 15100, r: 300 },
  groups: [[['s_summoner', 1], ['s_grunt', 2]], [['s_mage', 2], ['s_summoner', 1]]],
  outro: [['setsuna', "Le temple est enfin silencieux. Les anciens esprits te remercient, chasseur. Cette victoire ne sera pas oubliée."]],
  xp: 320, tp: 2,
});
// ---- Quêtes annexes d'un autre genre : objets à trouver, course sur les toits, position à tenir ----
SIDE_QUESTS.push({
  id: 'q_herbs', kind: 'fetch', count: 5, title: 'Les herbes de Mio', giver: 'mira', req: 2,
  intro: [
    ['mira', "Chasseur, encore moi ! Mes réserves d'herbes de lune sont vides, et les blessés de la Porte en ont besoin."],
    ['mira', "Elles poussent entre les pavés, près de mon pavillon. On les reconnaît à leur lueur verte. Il m'en faut cinq."],
    ['hero', "Cinq herbes qui brillent. Je les trouve."],
  ],
  obj: "Ramasser les herbes de lune autour du pavillon de Mio", where: { x: 150, y: 2900, r: 1300 },
  groups: [],
  outro: [['mira', "Elles sont parfaites ! Grâce à toi, je vais pouvoir soigner tout le monde cette nuit. Tiens, garde ce titre : tu le mérites, herboriste."]],
  xp: 120, tp: 1, reward: { title: 'Herboriste du sanctuaire', aura: 'leaf' },
});
SIDE_QUESTS.push({
  id: 'q_roofs', kind: 'race', count: 5, title: 'La course des toits', giver: 'kaito', req: 2,
  intro: [
    ['kaito', "Tu grimpes bien, chasseur. Je t'ai vu sur les toits. Mais es-tu rapide ?"],
    ['kaito', "J'ai planté cinq drapeaux sur les toits autour de ma tour. Touche-les tous, dans l'ordre, avant la fin du temps. Le chrono démarre au premier."],
    ['hero', "Prépare ton chrono."],
  ],
  obj: "Toucher les cinq drapeaux sur les toits avant la fin du temps", where: { x: 700, y: -900, r: 1500 },
  groups: [],
  outro: [['kaito', "Incroyable ! Même mes meilleurs guetteurs n'ont jamais fait ce temps. Désormais, on t'appellera le coureur des toits."]],
  xp: 160, tp: 1, reward: { title: 'Coureur des toits', aura: 'wind' },
});
SIDE_QUESTS.push({
  id: 'q_hold', kind: 'hold', hold: 45, title: 'Tenir la place de la Lune', giver: 'ren', req: 4,
  intro: [
    ['ren', "Chasseur. Les ombres vont frapper la place de la Lune ce soir. Des familles s'y abritent."],
    ['ren', "Il ne faut pas tout tuer : il faut TENIR. Reste sur la place pendant quarante-cinq secondes, le temps que les familles partent. Les ombres viendront par vagues."],
    ['hero', "Personne ne passera."],
  ],
  obj: "Tenir la place de la Lune pendant 45 secondes", where: { x: 1350, y: 12700, r: 420 },
  groups: [[['s_grunt', 3]], [['s_assassin', 2], ['s_archer', 1]], [['s_dodger', 2], ['s_mage', 1]], [['s_brute', 1], ['s_grunt', 2]]],
  outro: [['ren', "Les familles sont à l'abri. Tu as tenu comme un mur, chasseur. Ce titre est à toi : Rempart de la Lune."]],
  xp: 300, tp: 2, reward: { title: 'Rempart de la Lune', aura: 'light' },
});
for (const q of SIDE_QUESTS) {
  if (q.where.x !== GATE.x || q.where.y !== GATE.y) { q.where.x = Math.round(q.where.x * K); q.where.y = Math.round(q.where.y * K); }
  q.where.r = Math.round(q.where.r * K);
}

// Ce que disent les personnages quand ils n'ont pas de mission pour toi.
const CHAT = {
  lina: {
    done: [["Kurogane est tombé, mais l'Ombre ne dort jamais. Parle-moi quand tu seras prêt pour une mission plus dangereuse, chasseur."]],
    wait: ["Concentre-toi sur ton objectif, chasseur. La colonne de lumière violette te guide jusqu'aux Soldats de l'Ombre.", "Chaque Éveillé compte. Ne te fais pas tuer dans une ruelle, le sanctuaire a déjà assez de pertes."],
  },
  sam: {
    wait: ["Les affaires vont mal depuis la Porte. Mais les chasseurs ont toujours fait tourner le commerce.", "Garde ton arme près de toi, Éveillé. Les rues ne sont plus sûres depuis que l'ombre y rôde."],
    done: ["Tu as changé les choses, chasseur. Les gens recommencent à sortir de chez eux, même la nuit."],
  },
  kaito: {
    wait: ["Depuis les toits, je vois tout le village. Les Soldats de l'Ombre craignent la lumière des lanternes.", "Si tu cherches une cible, suis la colonne de lumière violette."],
    done: ["Kurogane à terre... j'ai tout vu depuis les toits. Même le sanctuaire n'a jamais vu ça."],
  },
  mira: {
    wait: ["Bois de l'eau et repose-toi entre deux combats, chasseur. L'Éveil use le corps plus qu'on ne le croit.", "Le sanctuaire manque de guérisseurs. Je fais ce que je peux."],
    done: ["Merci encore pour le pavillon de soins. Reviens me voir si tu es blessé."],
  },
  yuki: { wait: ["Trousses de secours, adrénaline, plaques de blindage : tout ce qu'il faut pour revenir en vie, chasseur."] },
  tetsu: { wait: ["Un bon chasseur, c'est d'abord une bonne lame. Regarde mon établi."] },
  hayato: { wait: ["Aucune mission annexe disponible pour l'instant. Avance dans l'histoire, de nouveaux contrats arriveront à la guilde.", "La guilde de Shirogane tient les registres de tous les contrats des chasseurs."], done: ["Tous les contrats sont remplis pour le moment. Reviens après ta prochaine mission."] },
  akira: {
    wait: ["Shirogane ne dort jamais, chasseur. Les enseignes brillent toute la nuit, mais les ruelles, elles, ne sont pas sûres.", "Si tu aimes les hauteurs, les petits immeubles ont des toits plats. On y voit toute la ville."],
    done: ["Les avenues sont plus calmes depuis ton passage. Reviens quand tu veux, la ville t'est ouverte."],
  },
  hana: {
    wait: ["Les fleurs de Shirogane ne se fanent jamais vraiment. Elles attendent juste que la ville se calme.", "Si tu vois un cercle lumineux par terre, éloigne-toi vite : c'est le sceau d'un mage."],
    done: ["Ma place est de nouveau fleurie, grâce à toi !"],
  },
  goro: {
    wait: ["Un bon bouillon, ça mijote toute la nuit. Un bon chasseur, ça se repose avant de repartir.", "Les ramen de Goro réchauffent même les ombres. Enfin, presque."],
    done: ["Mon chaudron est revenu. Ton bol est toujours prêt."],
  },
  setsuna: {
    wait: ["Les ombres craignent le chant du vieux temple. Mais l'invocateur l'a fait taire.", "Le temple est ancien. Chaque pierre se souvient d'un chasseur."],
    done: ["Le temple chante de nouveau. Merci, chasseur."],
  },
  ren: {
    wait: ["J'ai posé mon arme le jour où j'ai quitté la Porte. Aujourd'hui, c'est à toi de porter la lumière.", "Les ombres ont de la mémoire, chasseur. Méfie-toi de ce qu'elles te montrent."],
    done: ["Grâce à toi, un ancien ami repose en paix. Je ne l'oublierai pas."],
  },
};

// ------------------------------------------------------------
//  Textes de l'histoire (storytext.js) : posés sur les missions et quêtes ci-dessus.
//  Seuls les mots changent ; identifiants, lieux, vagues et récompenses restent ceux d'ici.
// ------------------------------------------------------------
const TEXT = require('./storytext');
const TEXT_KEYS = ['title', 'intro', 'obj', 'outro', 'bossCine', 'giver', 'dlgx'];
const pickText = (src) => { const o = {}; if (src) for (const k of TEXT_KEYS) if (src[k] !== undefined) o[k] = src[k]; return o; };
for (const m of MISSIONS) Object.assign(m, pickText(TEXT.CHAPTER1[m.id]));
for (const q of SIDE_QUESTS) Object.assign(q, pickText(TEXT.SIDE[q.id]));
for (const k of Object.keys(CHAT)) delete CHAT[k];
Object.assign(CHAT, TEXT.CHAT);
const CHAPTER_TEXT = { 2: TEXT.CHAPTER2, 3: TEXT.CHAPTER3, 4: TEXT.CHAPTER4, 5: TEXT.CHAPTER5 };   // chapitres suivants : ajouter ici (3: TEXT.CHAPTER3, ...)
const CHAPTER_NAMES = { 1: 'Le Gardien oublié', 2: 'Le Seigneur des Lames', 3: 'La route des tempêtes', 4: 'Les Masques de Cendre', 5: "Le monde d'en dessous" };
/** Titre affiché en haut à gauche : « Chapitre 1 - Le Gardien oublié », puis « Portes résiduelles » pour la suite rejouable. */
function chapterName(stage) {
  stage = Math.max(1, stage | 0);
  return CHAPTER_NAMES[stage] ? `Chapitre ${stage}  -  ${CHAPTER_NAMES[stage]}` : `Portes résiduelles  -  manche ${stage - Object.keys(CHAPTER_NAMES).length}`;
}
const _mcache = {};
/** Missions de l'étape (chapitre) : le chapitre 1, puis les chapitres écrits, puis les Portes résiduelles rejouables. */
function missionsFor(stage) {
  stage = Math.max(1, stage | 0);
  if (stage === 1) return MISSIONS;
  if (!_mcache[stage]) {
    const v = CHAPTER_TEXT[stage] || TEXT.REPLAY;
    _mcache[stage] = MISSIONS.map((m) => ({ ...m, bossCine: undefined, ...pickText(v[m.id]) }));
  }
  return _mcache[stage];
}
const byStage = (o, stage) => o[stage | 0] || o.more;
/** Ce que dit Haruka à la fin d'un chapitre, avant de passer à l'étape suivante. */
const nextStageLines = (stage) => byStage(TEXT.NEXT_STAGE, stage);
/** Journal de quête quand le chapitre est fini : [titre, objectif]. */
const chapterDone = (stage) => byStage(TEXT.CHAPTER_DONE, stage);
/** Murmure de la Porte selon l'avancement (ou null). */
function whisper(stage, mi) { const l = byStage(TEXT.WHISPERS, stage); return l[Math.min(mi | 0, l.length - 1)] || null; }

const CITY = { wild: WILD, regions: REGIONS, doors: DOORS, rooms: ROOMS, walk: WALK, lots: LOTS, bounds: [BX0, BY0, BX1, BY1], k: K };
module.exports = { WILD, ZONES, REGIONS, CAMPS, wildDist, regionAt, inRoom, ROOMS, DOORS, K, CITY_R, GATE, NPCS, MISSIONS, SIDE_QUESTS, CHAT, CITY, buildObstacles, walkAt, TEXT, missionsFor, nextStageLines, chapterDone, whisper, chapterName };
