'use strict';
// ============================================================
//  MODE HISTOIRE : une instance privée par joueur.
//  Réutilise tout le moteur de combat de World (dégâts, éléments, compétences, esquive, IA des monstres,
//  attaques annoncées) et ajoute le combat d'action :
//    - combos d'armes de mêlée (coups légers enchaînés + coup puissant), assistance de visée sur la cible verrouillée
//    - esquive parfaite (ralenti des ennemis + contre-attaque renforcée + jauge d'ultime)
//    - attaque ultime
//    - vagues d'ennemis variés, élites, boss à plusieurs phases
//  Progression séparée : niveau / XP / étape d'histoire (le niveau normal n'est jamais modifié).
// ============================================================
const R = require('./rules');
const { World } = require('./world');
const City = require('./storycity');
const ST = require('./storytree');

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const rnd = (a, b) => a + Math.random() * (b - a);
// Forge : 3 améliorations de l'arme de TA classe (plus de dégâts à chaque niveau)
const WEAPON_TIERS = {
  dagger: ["Croc d'Acier", 'Croc Écarlate', "Croc de l'Éclipse"],
  staff: ["Bâton d'Azur", 'Bâton des Astres', 'Bâton du Grand Vide'],
  axe: ['Hache de Fer Noir', 'Hache du Tonnerre', 'Hache du Titan'],
  bow: ['Arc de Frêne', 'Arc Lunaire', 'Arc du Dragon'],
  sword: ["Épée d'Acier", 'Épée Écarlate', "Épée de l'Éclipse"],
};
const TIER_PRICE = [200, 450, 800];
// Pouvoirs passifs débloqués par les améliorations de l'arme (cumulatifs)
const TIER_PASSIVE = {
  dagger: [
    { n: 'Vol de vie', d: '6 % des dégâts infligés te soignent' },
    { n: 'Lame vive', d: '+15 % de chances de critique, critiques +25 % plus forts' },
    { n: 'Exécution', d: '+40 % de dégâts sur les ennemis sous 30 % de vie' },
  ],
  staff: [
    { n: "Siphon d'âme", d: '5 % des dégâts infligés te soignent' },
    { n: 'Puissance arcanique', d: '+15 % de dégâts' },
    { n: 'Cataclysme', d: '+10 % de critique, critiques +60 % plus forts' },
  ],
  axe: [
    { n: 'Peau de pierre', d: '-8 % de dégâts subis' },
    { n: 'Sang du guerrier', d: '5 % des dégâts infligés te soignent' },
    { n: 'Rage de guerre', d: '+30 % de dégâts quand tes PV sont sous 50 %' },
  ],
  bow: [
    { n: 'Œil de lynx', d: '+12 % de chances de coup critique' },
    { n: 'Flèche perçante', d: '+20 % de dégâts' },
    { n: 'Tir mortel', d: 'Critiques +40 % plus forts, +50 % de dégâts sous 30 % de vie ennemie' },
  ],
  sword: [
    { n: 'Vol de vie', d: '4 % des dégâts infligés te soignent' },
    { n: 'Lame acérée', d: '+10 % de critique, critiques +30 % plus forts' },
    { n: 'Exécution', d: '+30 % de dégâts sur les ennemis sous 30 % de vie' },
  ],
};
const passivesOf = (w) => TIER_PASSIVE[w] || TIER_PASSIVE.sword;
const MARKET_MAX = 9;
const MARKET = [
  { id: 'potion', col: 'potions', n: 'Trousse de secours', pr: 40, d: 'Soigne 40 % de tes PV' },
  { id: 'adren', col: 'adren', n: "Injection d'adrénaline", pr: 70, d: '+35 % de dégâts pendant 12 s' },
  { id: 'plate', col: 'plates', n: 'Plaque de blindage', pr: 60, d: 'Bouclier de 30 % de tes PV pendant 15 s' },
  { id: 'ration', col: 'rations', n: 'Ration de combat', pr: 40, d: 'Régénère 3 % de tes PV par seconde pendant 10 s' },
  { id: 'wolf', mount: 'wolf', n: 'Monture : loup des neiges', pr: 900, d: '+60 % de vitesse (touche N pour monter)' },
  { id: 'golem', mount: 'golem', n: 'Monture : golem de pierre', pr: 2200, d: '+35 % de vitesse, -25 % de dégâts subis' },
];
const TIER_MULT = [1, 1.2, 1.45, 1.75];
// Montures : vitesse. Le kitsune se gagne par quête ; le loup et le golem s'achètent chez Yuki.
const MOUNTS = { kitsune: { n: 'Kitsune', sp: 1.85 }, wolf: { n: 'Loup des neiges', sp: 1.6, pr: 900 }, golem: { n: 'Golem de pierre', sp: 1.35, pr: 2200, dr: 0.25 } };
// Coffres secrets (ruelles et recoins) : on les ouvre en passant dessus.
const CHESTS = [[-5380, 13520], [5360, 12680], [-60, 10790], [-160, 13320], [-2830, 12230], [4260, 170], [100, 16060], [3870, 15120], [-180, 8460], [2670, 13110], [-4550, -1420], [-3320, 14870],
  // terres sauvages
  [-2800, 6560], [-5600, 7900], [-10500, 7650], [-10750, 10850], [-11150, 3900], [-13500, 5850], [4550, 7750], [9650, 6450], [11000, 10450], [12400, 5600], [12850, 2250], [15400, 3950], [16050, 8050], [12950, -1000]].map(([x, y], i) => ({ id: 'c' + i, x, y }));
// Sanctuaires (lanternes) : on les active en passant, puis on voyage de l'un à l'autre depuis la carte.
const SHRINES = [
  { id: 'sh0', n: 'Sanctuaire de Haruka', x: 0, y: 900 },
  { id: 'sh1', n: 'Marché aux lanternes', x: 2050, y: -300 },
  { id: 'sh2', n: 'Ruelles de la pluie', x: -2150, y: 300 },
  { id: 'sh3', n: 'Porte de l\'Ombre', x: 0, y: -1700 },
  { id: 'sh4', n: 'Tour de Kaito', x: 4500, y: -800 },
  { id: 'sh5', n: 'Shirogane', x: 1350, y: 12900 },
  { id: 'sh6', n: 'Shirogane sud', x: -3000, y: 13500 },
  { id: 'sh7', n: 'Quartier lointain', x: 1000, y: 14500 },
  { id: 'sh8', n: 'Clairière des Murmures', x: -2000, y: 7350 },
  { id: 'sh9', n: 'Étang de la Lune', x: -8950, y: 7250 },
  { id: 'sh10', n: 'Temple englouti', x: -9850, y: 10000 },
  { id: 'sh11', n: 'Camp des Grimpeurs', x: 8750, y: 7300 },
  { id: 'sh12', n: 'Belvédère', x: 11700, y: 5600 },
  { id: 'sh13', n: 'Col du Vent', x: 11950, y: 2950 },
];
const NIGHT_PERIOD = 600;   // secondes : un jour complet (nuit = les 40 % de la fin)
const isNight = () => ((Date.now() / 1000 / NIGHT_PERIOD) % 1) >= 0.6;

const PK_SLOW = Number(process.env.EA_PK_SLOW) > 0 ? Number(process.env.EA_PK_SLOW) : 1;   // test : ralentit les sauts pour les photographier
// ---------------------------------------------------------------
//  Ennemis plus variés : pouvoirs d'élite (« affixes »). Toutes les élites en ont un ;
//  à partir de la 3e mission, certains ennemis normaux aussi.
// ---------------------------------------------------------------
const AFFIXES = ['swift', 'armored', 'vampire', 'explosive', 'berserk'];
const AFFIX_NAMES = { swift: 'Rapide', armored: 'Blindé', vampire: 'Vampire', explosive: 'Explosif', berserk: 'Enragé' };
// Boss : une 3e phase « dernier souffle » (sous 25 % de vie) plus rapide, plus forte et enragée
for (const bk of ['s_boss', 's_boss2', 's_kitsune']) {
  const d = R.MONSTERS[bk];
  if (!d || !Array.isArray(d.phases) || !d.phases.length || d.phases.length >= 2 || d.phases.some((ph) => ph.last)) continue;   // (seulement les boss qui n'ont que 2 phases)
  const lastPh = d.phases[d.phases.length - 1];
  d.phases.push({
    at: Math.min(0.25, lastPh.at - 0.15), last: true, name: `Dernier souffle : ${d.name.split(',')[0]} se déchaîne`, speed: (lastPh.speed || 1) * 1.12, enrage: true,
    abilities: lastPh.abilities.map((a) => ({ ...a, mult: a.mult ? a.mult * 1.15 : a.mult, wind: a.wind ? a.wind * 0.88 : a.wind })),
  });
}

const STAGE_BOSS = { 1: 's_boss', 2: 's_boss2', 3: 's_ryujin', 4: 's_gasha', 5: 's_reine' };   // Gardien de chaque chapitre
const PK = { GRAV: 900, JUMP: 380, STEP: 30, REACH: 340, GRAB: 130, HIGH: 100 };   // gravité, vitesse de saut (unités/s), marche franchissable, hauteur d'escalade max, portée de prise

class StoryWorld extends World {
  constructor(owner, o = {}) {
    super('pve');
    this.multi = !!o.multi;      // salle à plusieurs : le chef de groupe (owner) mène l'histoire, les autres l'accompagnent
    this.code = o.code || '';
    this.mode = 'story';
    this.R = City.CITY_R;
    this.hasTerrain = false;
    this.obs = City.buildObstacles();   // immeubles de la ville (bloquent déplacements et tirs)
    this.owner = owner;
    this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };   // mission en cours
    this.side = null;   // quête annexe en cours
    this.done = false;
    this.slowT = 0;           // ralenti des ennemis (esquive parfaite)
    this.monsterTimeScale = 1;
  }

  inSafe() { return false; }

  // ---------------------------------------------------------------
  //  Parkour : saut, escalade des maisons, déplacement sur les toits
  //  Les toits sont envoyés par le client (une boîte par maison : x, y, angle, demi-largeur, demi-profondeur, hauteur).
  //  Unités : 100 = 2 m. Saut ~1,6 m, escalade jusqu'à ~6,5 m.
  // ---------------------------------------------------------------
  addRoofs(list, first) {
    if (first || !this.roofs) this.roofs = [];
    if (!Array.isArray(list)) return;
    let n = 0;
    for (const e of list) {
      if (n >= 60 || this.roofs.length >= 1200 || !Array.isArray(e)) break;
      const [x, y, yaw, hx, hy, top, eave, run] = e.map(Number);
      if (![x, y, yaw, hx, hy, top].every(Number.isFinite)) continue;
      if (hx < 30 || hx > 600 || hy < 30 || hy > 600 || top < 60 || top > 600 || Math.hypot(x, y) > City.CITY_R + 3000) continue;
      // toit en pente douce : hauteur « eave » au bord, « top » au faîte, la pente monte sur « run » unités
      const ev = Number.isFinite(eave) && eave >= 30 && eave < top ? eave : top;
      const rn = Number.isFinite(run) && run >= 20 ? Math.min(run, 600) : 1;
      this.roofs.push({ x, y, c: Math.cos(yaw), s: Math.sin(yaw), hx, hy, top, e: ev, run: rn });
      n++;
    }
  }

  /** Hauteur de la surface du toit r au point (x, y), ou -1 si le point est hors du toit. */
  roofH(r, x, y) {
    const dx = x - r.x, dy = y - r.y;
    const lx = Math.abs(dx * r.c - dy * r.s), ly = Math.abs(dx * r.s + dy * r.c);
    if (lx > r.hx || ly > r.hy) return -1;
    if (r.e >= r.top) return r.top;
    return r.e + (r.top - r.e) * Math.min(1, Math.min(r.hx - lx, r.hy - ly) / r.run);
  }

  /** Hauteur du toit le plus haut qui contient (x, y) et dont la surface est sous hmax (sinon 0). */
  supportAt(x, y, hmax) {
    let best = 0;
    for (const r of this.roofs || []) {
      const h = this.roofH(r, x, y);
      if (h > best && h <= hmax) best = h;
    }
    return best;
  }

  /** Hauteur de surface du toit le plus haut qui contient (x, y), tous toits confondus (-1 s'il n'y en a pas). */
  roofTopAt(x, y) {
    let best = -1;
    for (const r of this.roofs || []) {
      const h = this.roofH(r, x, y);
      if (h > best) best = h;
    }
    return best;
  }

  // Une maison est un volume plein : on ne la traverse pas sous son toit. Sur un toit, les murs de la rue ne comptent plus.
  hitsObstacle(p, x, y) {
    const h = p.h || 0, pr = p.r || 18;
    const top = this.roofTopAt(x, y);
    if (top >= 0 && top > h + PK.STEP) {
      const cur = this.roofTopAt(p.x, p.y);
      if (!(cur >= 0 && cur > h + PK.STEP)) return true;
    }
    // debout sur un toit : on ne marche pas dans le vide au-dessus d'un jardin fermé (seule la rue est praticable)
    if (h > 5 && !p.air && !p.climb && top < 0 && !City.walkAt(x, y)) {
      const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy) || 1;
      if (!City.walkAt(x + dx / l * 60, y + dy / l * 60)) return true;
    }
    const high = h >= PK.HIGH || (top >= 0 && h >= top - PK.STEP);   // assez haut pour passer au-dessus des murs de la rue
    for (const o of this.obsNear(x, y)) {
      if (high && o.k === 'bld') continue;
      const rr = o.r + pr, dx = x - o.x;
      if (dx > rr || dx < -rr) continue;   // rejet rapide (la ville compte plusieurs milliers d'obstacles)
      const R2 = rr * rr;
      const dy = y - o.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const ox = p.x - o.x, oy = p.y - o.y; if (d2 < ox * ox + oy * oy) return true; }
    }
    return false;
  }

  /** Obstacles proches d'un point (table par cases de 400, refaite quand la liste change). */
  obsNear(x, y) {
    if (this._obRef !== this.obs || this._obN !== this.obs.length) {
      this._obRef = this.obs; this._obN = this.obs.length; this._ob = new Map();
      for (const o of this.obs) {
        const q = o.r + 40;
        for (let i = Math.floor((o.x - q) / 400); i <= Math.floor((o.x + q) / 400); i++) for (let j = Math.floor((o.y - q) / 400); j <= Math.floor((o.y + q) / 400); j++) {
          const k = i * 4096 + j; const l = this._ob.get(k); if (l) l.push(o); else this._ob.set(k, [o]);
        }
      }
    }
    return this._ob.get(Math.floor(x / 400) * 4096 + Math.floor(y / 400)) || [];
  }

  walk(p, nx, ny) {
    if (p.climb) return;   // pendant l'escalade, la position est pilotée par vertical()
    super.walk(p, nx, ny);
  }

  canAct(p) { return super.canAct(p) && !p.climb; }

  /** Cherche un bord de toit à portée devant le joueur et lance l'escalade. */
  tryClimb(p) {
    const dirx = p.input.mx, diry = p.input.my;
    const moving = Math.hypot(dirx, diry) > 0.2;
    if (!moving && !p.air) return false;   // sans direction, au sol : c'est un simple saut
    const h0 = p.h || 0;
    let best = null, bd = 1e9;
    for (const r of this.roofs || []) {
      const rise = r.e - h0;   // on s'agrippe au bord (l'avant-toit)
      if (rise < 15 || rise > PK.REACH) continue;
      const dx = p.x - r.x, dy = p.y - r.y;
      const lx = dx * r.c - dy * r.s, ly = dx * r.s + dy * r.c;
      const cx = Math.max(-r.hx, Math.min(r.hx, lx)), cy = Math.max(-r.hy, Math.min(r.hy, ly));
      const d = Math.hypot(lx - cx, ly - cy);
      if (d > PK.GRAB || d >= bd) continue;
      if (moving && d > 4) {   // on doit se diriger vers le mur
        const wx = (cx - lx) * r.c + (cy - ly) * r.s, wy = -(cx - lx) * r.s + (cy - ly) * r.c;   // vecteur vers le toit en coordonnées du monde
        if ((wx * dirx + wy * diry) / (Math.hypot(wx, wy) * Math.hypot(dirx, diry)) < 0.25) continue;
      }
      // point d'arrivée : un peu à l'intérieur du toit
      const m = Math.min(70, r.hx * 0.6, r.hy * 0.6);
      const ix = Math.max(-r.hx + m, Math.min(r.hx - m, cx)), iy = Math.max(-r.hy + m, Math.min(r.hy - m, cy));
      const tx = r.x + ix * r.c + iy * r.s, ty = r.y - ix * r.s + iy * r.c;
      // point de prise : juste devant le bord du toit, là où le héros s'agrippe
      let nx = lx - cx, ny = ly - cy; const nl = Math.hypot(nx, ny);
      if (nl > 1) { nx /= nl; ny /= nl; } else { nx = cx - ix; ny = cy - iy; const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; }
      const off = 22, gl = nl > off ? 1 : 0;   // déjà tout près du mur : on ne bouge pas
      const gx2 = cx + nx * off, gy2 = cy + ny * off;
      const gx = gl ? r.x + gx2 * r.c + gy2 * r.s : p.x, gy = gl ? r.y - gx2 * r.s + gy2 * r.c : p.y;
      best = { r, tx, ty, gx, gy }; bd = d;
    }
    if (!best) return false;
    const top = this.roofH(best.r, best.tx, best.ty);
    if (top < 0) return false;
    const gd = Math.hypot(best.gx - p.x, best.gy - p.y);
    const t1 = gd > 1 ? Math.max(0.08, Math.min(0.3, gd / 450)) : 0;   // 1) on s'approche du mur
    const t2 = 0.3 + Math.max(0, best.r.e - h0) / 450;                   // 2) on monte le long du mur
    const t3 = 0.32;                                                      // 3) on se hisse sur le toit
    p.climb = { x0: p.x, y0: p.y, h0, gx: best.gx, gy: best.gy, tx: best.tx, ty: best.ty, e: best.r.e, r: best.r, top, t: 0, t1, t2, t3, dur: t1 + t2 + t3,
      ang: Math.atan2(best.ty - best.gy, best.tx - best.gx) };
    p.air = false; p.vz = 0;
    return true;
  }

  /** Dernier point praticable proche (si on retombe dans un jardin ou derrière une maison). */
  unstick(p) {
    if (City.walkAt(p.x, p.y) || this.roofTopAt(p.x, p.y) >= 0) return;
    for (let r = 50; r <= 1500; r += 50) {
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (City.walkAt(x, y)) { p.x = x; p.y = y; return; }
      }
    }
  }

  vertical(p, dt) {
    dt *= PK_SLOW;
    if (!p.alive) { p.h = 0; p.vz = 0; p.air = false; p.climb = null; p.jm = 0; return; }
    const jmp = !!p.input.jmp, edge = (jmp && !p.jmpPrev) || p.jmpLatch === true;
    p.jmpPrev = jmp; p.jmpLatch = false;
    if (p.h === undefined) p.h = 0;
    if (p.climb) {   // montée le long du mur puis rétablissement sur le toit
      const c = p.climb;
      c.t += dt;
      const sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      if (c.t < c.t1) {   // approche
        const e = sm(c.t / c.t1); p.x = c.x0 + (c.gx - c.x0) * e; p.y = c.y0 + (c.gy - c.y0) * e;
      } else if (c.t < c.t1 + c.t2) {   // montée verticale le long du mur
        p.x = c.gx; p.y = c.gy;
        p.h = c.h0 + (c.e - c.h0) * sm((c.t - c.t1) / c.t2);
      } else {   // on se hisse : on glisse sur la surface du toit
        const e = sm((c.t - c.t1 - c.t2) / c.t3);
        p.x = c.gx + (c.tx - c.gx) * e; p.y = c.gy + (c.ty - c.gy) * e;
        p.h = Math.max(c.e, this.roofH(c.r, p.x, p.y));
      }
      if (c.t >= c.dur) { p.x = c.tx; p.y = c.ty; p.h = c.top; p.climb = null; p.jm = 0; p.vz = 0; return; }
      p.vz = 0; p.jm = 2;
      return;
    }
    if ((jmp || edge) && (edge || p.air) && this.tryClimb(p)) { p.jm = 2; return; }
    const sup = this.supportAt(p.x, p.y, p.h + PK.STEP);
    if (p.air) {
      p.vz -= PK.GRAV * dt;
      const nh = p.h + p.vz * dt;
      if (p.vz <= 0 && nh <= sup) { p.h = sup; p.vz = 0; p.air = false; if (sup === 0) this.unstick(p); }
      else p.h = nh;
    } else if (p.h > sup + PK.STEP) {   // on a marché dans le vide : on tombe (une marche de moins de 30 : on la descend simplement)
      p.air = true; p.vz = 0;
    } else {
      p.h = sup;
      if (edge && !p.air && p.stunT <= 0) { p.air = true; p.vz = PK.JUMP; }
    }
    p.jm = p.air ? 1 : 0;
  }

  // ---------------------------------------------------------------
  //  Joueur
  // ---------------------------------------------------------------
  addPlayer(p) {
    p.inStory = true;
    p.recompute();
    p.ult = 0; p.pdT = 0; p.pdUsed = false; p.mStep = -1; p.mLast = -9; p.mCd = 0; p.mBuf = null; p.ultT = 0; p.sdT = 0; p.sdCd = 0;
    super.addPlayer(p);
    if (this.multi && this.owner && p !== this.owner) {   // invité : il arrive près du chef de groupe, la mission en cours est celle du chef
      p.hp = p.maxHp;
      const o = this.owner;
      p.x = o.x + rnd(-120, 120); p.y = o.y + rnd(-120, 120);
      this.sendStoryAll(true);
      return;
    }
    this.resumeFromSave(p);
  }

  /** Reprise de la partie : on revient là où on s'était arrêté, avec la mission en cours. */
  resumeFromSave(p) {
    p.hp = p.maxHp;
    const S = p.story;
    if (S.cls && S.pos && Math.hypot(S.pos.x, S.pos.y) < this.R - 300) { p.x = S.pos.x; p.y = S.pos.y; }
    if (process.env.EA_START) { const q = process.env.EA_START.split(',').map(Number); if (q.length === 2 && q.every(Number.isFinite)) { p.x = q[0]; p.y = q[1]; } }   // test : départ ailleurs
    const sq0 = S.qs && S.qs.sq ? City.SIDE_QUESTS.find((q) => q.id === S.qs.sq) : null;
    if (sq0 && S.qs.state === 'active' && !(S.sqd || []).includes(sq0.id)) {
      this.side = sq0;
      S.sqa = sq0.id;
      this.q = { state: 'active', gi: Math.min(S.qs.gi | 0, sq0.groups.length - 1), spawned: false, ids: new Set(), total: 0 };
    } else if (S.qs && S.qs.state === 'active' && !S.qs.sq && S.qs.mi === (S.mi | 0) && this.mission()) {
      this.q = { state: 'active', gi: Math.min(S.qs.gi | 0, this.mission().groups.length - 1), spawned: false, ids: new Set(), total: 0 };
    }
    this.sendStory(p, true);
  }

  removePlayer(p) {
    p.inStory = false;
    p.recompute();   // de retour dans les arènes : statistiques normales
    super.removePlayer(p);
    if (this.multi && this.owner === p && this.players.size) {   // le chef part : le suivant prend la tête, la mission en cours est annulée
      this.owner = this.players.values().next().value;
      for (const m of [...this.monsters.values()]) { m.dead = true; this.monsters.delete(m.id); }
      this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
      this.side = null; this.boss = null;
      for (const q of this.players.values()) q.send({ t: 'note', m: `${p.name} a quitté la salle. ${this.owner.name} devient chef du groupe (la mission en cours est annulée).` });
      this.sendStoryAll(true);
    } else if (this.multi && this.players.size) this.sendStoryAll();
  }

  /** Classes déjà prises par les autres joueurs de la salle (à plusieurs, chaque classe n'existe qu'une fois). */
  takenClasses(except) {
    const t = [];
    if (this.multi) for (const q of this.players.values()) if (q !== except && q.story.cls) t.push(q.story.cls);
    return t;
  }

  respawn(p, first) {
    p.x = 0; p.y = Math.round(1300 * City.K);
    if (process.env.EA_START) { const q = process.env.EA_START.split(',').map(Number); if (q.length === 2 && q.every(Number.isFinite)) { p.x = q[0]; p.y = q[1]; } }   // test : départ ailleurs
    if (!first && p.fell && City.regionAt(p.fell.x, p.fell.y)) {   // tombé dans les terres sauvages : on repart du sanctuaire activé le plus proche
      let bd = 1e12;
      for (const sh of SHRINES) {
        if (!(p.story.fts || []).includes(sh.id)) continue;
        const d = hyp(sh.x - p.fell.x, sh.y - p.fell.y);
        if (d < bd) { bd = d; p.x = sh.x + 60; p.y = sh.y; }
      }
    }
    p.fell = null;
    p.h = 0; p.vz = 0; p.air = false; p.climb = null; p.jm = 0;
    p.alive = true;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    p.invuln = first ? 2 : 2.5;
    p.dashT = 0; p.slowT = 0; p.rageT = 0;
    this.resetSkillState(p);
    p.input.atk = false;
    p.mStep = -1; p.mCd = 0; p.mBuf = null;
    if (!first) p.send({ t: 'respawn' });
  }

  setInput(p, m) {
    const wasJmp = !!(p.input && p.input.jmp);
    super.setInput(p, m);
    if (p.input.jmp && !wasJmp) p.jmpLatch = true;   // un appui très court n'est jamais perdu entre deux images du serveur
    p.input.atk = false;   // en mode histoire on attaque avec les combos (message « mel »), pas en tir automatique
  }

  /** Mort en mode histoire : aucune perte ; on recommence la vague en cours. */
  killPlayer(p, src) {
    if (process.env.EA_DEBUG) console.log('KILL', src && src.d ? src.d.name : src, p.maxHp, src && src.atk);
    if (!p.alive) return;
    p.alive = false;
    p.fell = { x: p.x, y: p.y };
    p.hp = 0;
    p.respawnT = 4;
    this.resetSkillState(p);
    p.input.atk = false;
    this.emit({ e: 'die', x: p.x, y: p.y, t: -1, r: p.r, boss: 0 });
    p.send({ t: 'dead', by: src && src.d ? src.d.name : '', wait: p.respawnT });
    p.send({ t: 'note', m: City.regionAt(p.x, p.y) ? "Tu es tombé... retour au sanctuaire activé le plus proche. (Aucune perte en mode histoire.)" : "Tu es tombé... retour sur la place. (Aucune perte en mode histoire.)" });
    // la mission en cours recommence : on retire ses ennemis, ils reviendront à ton retour sur place
    for (const m of [...this.monsters.values()]) { m.dead = true; this.monsters.delete(m.id); }
    this.resetWild();
    this.boss = null;
    this.projectiles.length = 0;
    this.q.gi = 0; this.q.spawned = false; this.q.ids = new Set();
    if (!(this.cur() && this.cur().kind === 'fetch')) this.q.sp = null;   // (les herbes déjà trouvées restent trouvées)
    this.sendStory(p);
  }

  /** Explosif : à sa mort, l'ennemi explose après une courte annonce au sol. */
  killMonster(m, src) {
    const was = !m.dead;
    super.killMonster(m, src);
    if (was && m.camp) m.camp.k++;
    if (was && m.affix === 'explosive') {
      this.blasts = this.blasts || [];
      this.blasts.push({ x: m.x, y: m.y, r: 170, t: 1.0, att: { atk: m.atk, crit: 0, cdmg: 150, src: m }, m });
      this.emit({ e: 'tele', s: 'circle', x: m.x, y: m.y, a: 0, r: 170, d: 1.0, c: 'meteor' });
    }
  }

  updateBlasts(dt) {
    if (!this.blasts || !this.blasts.length) return;
    for (const b of this.blasts) {
      b.t -= dt * (this.monsterTimeScale || 1);
      if (b.t > 0) continue;
      this.emit({ e: 'boom', x: b.x, y: b.y, r: b.r, k: 'shell' });
      for (const q of this.players.values()) if (q.alive && hyp(q.x - b.x, q.y - b.y) <= b.r + q.r) this.damage(b.m, b.att, q, 1.3);
    }
    this.blasts = this.blasts.filter((b) => b.t > 0);
  }

  /** Récompense d'un ennemi : XP d'histoire seulement. */
  awardMonster(p, m) {
    if (m.minion) return;
    const rw = R.monsterRewards(m.level, m.d, false);
    const xp = Math.max(1, Math.floor(rw.xp * 1.3));
    const lv = p.gainStoryXp(xp);
    const gold = Math.max(2, Math.round((2 + m.level * 1.6) * (m.d.tier === 'boss' ? 6 : (m.d.tier === 'elite' ? 2 : 1))));
    p.story.gold = (p.story.gold | 0) + gold;
    p.send({ t: 'loot', xp, gold, mat: 0, stones: 0, crystals: 0, relics: 0, items: [], sold: 0, from: m.d.name, story: 1 });
    if (lv) { this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id }); p.send({ t: 'note', m: `Niveau d'histoire ${p.story.lvl} !` }); }
    this.sendStory(p);
  }

  /** Mission courante (ou null si le chapitre est terminé). */
  /** Décors posés dans les rues (lanternes, étals, arbres, piliers...) : envoyés par le client, gardés seulement s'ils sont sur une case praticable. */
  addProps(list, first) {
    if (!Array.isArray(list)) return;
    if (first) this.obs = this.obs.filter((o) => o.k !== 'prop');
    let n = 0;
    if (this.obs.length > 20000) return;
    for (const e of list) {
      if (n >= 150 || !Array.isArray(e)) break;
      const x = Number(e[0]), y = Number(e[1]), r = Number(e[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r < 10 || r > 600) continue;
      if (!City.walkAt(x, y)) continue;
      this.obs.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r), h: 400, k: 'prop' });
      n++;
    }
    if (process.env.EA_DEBUG) console.log('PROPS kept', n, 'of', list.length);
  }

  /** Ennemis de la mission en cours (les monstres des terres sauvages ne comptent pas). */
  foesLeft() { let n = 0; for (const m of this.monsters.values()) if (!m.wild) n++; return n; }

  mission() { return City.missionsFor(this.owner.story.stage | 0)[this.owner.story.mi | 0] || null; }

  /** Mission en cours de traitement : la quête annexe active, sinon la mission principale. */
  cur() { return this.side || this.mission(); }

  /** Contrats ouverts au tableau de la guilde : débloqués par l'histoire et pas encore faits. */
  contracts() {
    const S = this.owner.story;
    return City.SIDE_QUESTS.filter((q) => ((S.stage - 1) * 3 + (S.mi | 0)) >= q.req && !(S.sqd || []).includes(q.id))
      .sort((a, b) => (b.kind ? 1 : 0) - (a.kind ? 1 : 0));   // les quêtes d'un autre genre (objets, course, défense) en premier
  }

  /** Le contrat pris à la guilde (un seul à la fois), ou null. */
  accepted() {
    const S = this.owner.story;
    return S.sqa ? City.SIDE_QUESTS.find((q) => q.id === S.sqa && !(S.sqd || []).includes(q.id)) || null : null;
  }

  /** Quête annexe que ce personnage peut lancer : seulement le contrat pris à la guilde, chez celui qui l'a demandé. */
  availSide(id) {
    const a = this.accepted();
    return a && a.giver === id ? a : null;
  }

  /** Remplit {t} {g} {r} {n} dans un texte de la guilde. */
  gtext(key, q, extra = {}) {
    const g = q ? this.npc(q.giver) || {} : {};
    return String(City.TEXT.GUILD[key] || '').replace(/\{t\}/g, q ? q.title : '').replace(/\{g\}/g, g.name || '').replace(/\{r\}/g, (g.role || '').toLowerCase()).replace(/\{n\}/g, extra.n || '');
  }

  /** Hayato, maître de la guilde : tableau des contrats (un seul à la fois), ou contrat en cours à garder ou rendre. */
  guild(p) {
    if (this.multi && p !== this.owner) { p.send({ t: 'note', m: this.gtext('leaderOnly', null, { n: this.owner.name }) }); return; }
    p.choiceOpen = null;
    const a = this.accepted();
    if (a) {
      this.dlg(p, 'hayato', [['hayato', this.gtext('busy', a)]]);
      p.pendChoice = { kind: 'guildbusy', id: a.id, q: this.gtext('busyQ', a), o: [
        { k: 1, n: this.gtext('keep', a), d: this.gtext('keepD', a) },
        { k: 2, n: this.gtext('drop', a), d: this.gtext('dropD', a) },
      ] };
      return;
    }
    const list = this.contracts().slice(0, 6);
    if (!list.length) {
      const c = City.CHAT.hayato;
      const l = (this.mission() ? c.wait : c.done) || c.wait;
      this.dlg(p, 'hayato', [['hayato', l[Math.floor(Math.random() * l.length)]]]);
      return;
    }
    const S = p.story;
    this.dlg(p, 'hayato', [['hayato', City.TEXT.GUILD.hello]]);
    const o = list.map((q, i) => {
      const g = this.npc(q.giver) || {};
      return { k: i + 1, n: `${q.title}  -  ${g.name || ''}`, d: `${q.obj}  (+${Math.floor(q.xp * (1 + (S.stage - 1) * 0.5))} XP, +${q.tp | 0} point${(q.tp | 0) > 1 ? 's' : ''})` };
    });
    o.push({ k: list.length + 1, n: City.TEXT.GUILD.later, d: City.TEXT.GUILD.laterD });
    p.pendChoice = { kind: 'guild', ids: list.map((q) => q.id), q: City.TEXT.GUILD.board, o };
  }

  /** Rend le contrat en cours (il retourne au tableau). */
  dropContract(p) {
    const a = this.accepted();
    if (!a) return;
    if (this.side && this.side.id === a.id) {   // combat en cours : on l'arrête
      for (const m of [...this.monsters.values()]) { m.dead = true; this.monsters.delete(m.id); }
      this.side = null; this.boss = null;
      this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
    }
    for (const q of (this.multi ? this.players.values() : [p])) { q.story.sqa = ''; q.dirty = true; }
    this.dlg(p, 'hayato', [['hayato', City.TEXT.GUILD.dropped]]);
    this.sendStoryAll();
  }

  npc(id) { return City.NPCS.find((n) => n.id === id); }

  sendStory(p, full) {
    const S = p.story;
    const M = this.cur();
    let qt = '', qo = '', qx = 0, qy = 0, qr = 0, qn = '', spi = null;
    // marqueur « ! » : le personnage qui attend le contrat pris, sinon la guilde s'il y a des contrats ouverts
    const acc = this.accepted();
    const sqn = acc ? (this.side ? [] : [acc.giver]) : (this.contracts().length ? ['hayato'] : []);
    // journal des quêtes annexes : état, donneur, lieu et récompenses
    const sq = City.SIDE_QUESTS.map((q) => {
      const g = this.npc(q.giver) || {};
      const done = (S.sqd || []).includes(q.id);
      const act = !!(this.side && this.side.id === q.id);
      const st = done ? 'done' : act ? 'active' : (acc && acc.id === q.id) ? 'taken' : (((S.stage - 1) * 3 + (S.mi | 0)) >= q.req ? 'avail' : 'locked');
      const at = st === 'avail' ? this.npc('hayato') || g : g;   // un contrat ouvert se prend à la guilde
      return { id: q.id, t: q.title, g: g.name || '', r: g.role || '', x: at.x | 0, y: at.y | 0, s: st, req: q.req, xp: Math.floor(q.xp * 1.0 * (1 + (S.stage - 1) * 0.5)), tp: q.tp | 0, o: q.obj || '' };
    });
    if (M) {
      qt = (this.side ? 'Annexe : ' : '') + M.title;
      if (this.q.state === 'active') {
        qo = `${M.obj}  (${this.foesLeft() > 0 ? this.foesLeft() + ' ennemis' : 'rejoins la zone'})`;
        qx = M.where.x; qy = M.where.y; qr = M.where.r;
        const si = this.specialInfo(M);
        if (si) {
          qo = si.qo; spi = si;
          if (si.qi && si.qi.length) {   // le marqueur pointe vers l'objet ou le drapeau le plus proche
            let b = si.qi[0], bd = 1e12;
            for (const it of si.qi) { const d = hyp(it[0] - p.x, it[1] - p.y); if (d < bd) { bd = d; b = it; } }
            qx = b[0]; qy = b[1]; qr = 120;
          }
        } else if (M.kind) qo = `${M.obj}  (rejoins la zone)`;
      } else {
        const g = this.npc(M.giver);
        qo = `Parler à ${g.name}`;
        qx = g.x; qy = g.y; qr = 160; qn = g.id;
      }
    } else {
      [qt, qo] = City.chapterDone(S.stage);
      const g = this.npc('lina'); qx = g.x; qy = g.y; qr = 160; qn = 'lina';
    }
    const S2 = this.explore(p);
    if (S2.free) { qt = S2.qt; qo = S2.qo; qx = S2.qx; qy = S2.qy; qr = S2.qr; qn = ''; }
    p.send({
      t: 'story', free: S2.free ? 1 : 0, zd: S.zd || [], lairs: S.lairs || {}, lz: S2.lz, evt: this.ev ? { x: this.ev.x, y: this.ev.y, n: this.ev.up ? `Referme la brèche : ${S2.evn} ennemis` : 'Brèche d\'ombre', t: Math.ceil(this.ev.t) } : 0, night: isNight() ? 1 : 0, mk: this.curMount(p), mo: this.ownedMounts(p).length,
      ch: CHESTS.filter((c) => !(S.chests || []).includes(c.id) && hyp(p.x - c.x, p.y - c.y) < 1500).map((c) => [c.x, c.y]), chn: (S.chests || []).length, cht: CHESTS.length,
      fts: SHRINES.map((s, i) => ({ i, n: s.n, x: s.x, y: s.y, u: (S.fts || []).includes(s.id) ? 1 : 0 })),
      diff: S.diff == null ? 1 : S.diff | 0, mount: S.mount | 0, gold: S.gold | 0, lvl: S.lvl, xp: Math.floor(S.xp), xpn: R.storyXpToNext(S.lvl), stage: S.stage, wpn: S.wpn, cls: S.cls, chap: S2.free ? S2.chap : City.chapterName(S.stage),
      mi: S.mi | 0, qt, qo, qx, qy, qr, qn, sq, qi: spi && spi.qi ? spi.qi : undefined, qtm: spi ? spi.qtm : undefined, ttl: S.title || '', aura: S.aura || '', sqn: (this.side || this.q.state !== 'idle') ? [] : sqn, left: this.foesLeft(),
      tr: S.tree || {}, tp: ST.free(S.tree || {}, S.lvl, S.bonusTp), tpm: ST.pointsTotal(S.lvl, S.bonusTp), tree: full ? ST.clientInfo() : undefined,
      npcs: full ? City.NPCS.map((n) => ({ id: n.id, name: n.name, role: n.role, x: n.x, y: n.y, skin: n.skin, a: n.a, b: ((City.CHAT[n.id] || {}).wait || []).filter((l) => typeof l === 'string' && l.length < 120).slice(0, 4) })) : undefined,   // b : petites phrases dites quand on passe à côté
      classes: full ? Object.entries(R.STORY_CLASSES).map(([k, c]) => ({ k, n: c.name, d: c.desc, w: c.weapon, c: c.color })) : undefined,
      weapons: full ? R.STORY_WEAPON_IDS.map((k) => ({ k, n: R.STORY_WEAPONS[k].name, m: R.STORY_WEAPONS[k].model, l: R.STORY_WEAPONS[k].light.map((d) => ({ t: d.t, fin: d.fin ? 1 : 0, sp: d.spin ? 1 : 0 })), h: { t: R.STORY_WEAPONS[k].heavy.t, sp: R.STORY_WEAPONS[k].heavy.spin ? 1 : 0 } })) : undefined,
      cw: R.STORY.comboWindow,
      taken: this.takenClasses(p), room: this.multi ? this.code : undefined, mates: this.multi ? [...this.players.values()].map((q) => ({ n: q.name, c: q.story.cls, o: q === this.owner ? 1 : 0 })) : undefined,
      slots: [0, 1, 2].map((k) => { const o = k === p.slotCur ? p.story : p.slots[k]; return o && o.cls ? { c: o.cls, l: o.lvl | 0, s: o.stage | 0 } : null; }), slot: p.slotCur | 0,
    });
  }

  // ---------------------------------------------------------------
  //  Dialogues et missions (monde ouvert)
  // ---------------------------------------------------------------
  /** Dialogue montré à tout le groupe (à plusieurs) ou seulement à p (solo). */
  dlgAll(p, npc, lines, extra = {}) {
    if (!this.multi) return this.dlg(p, npc, lines, extra);
    for (const q of this.players.values()) this.dlg(q, npc, lines, extra);
  }

  sendStoryAll(full) { for (const q of this.players.values()) this.sendStory(q, full); }

  dlg(p, npc, lines, extra = {}) {
    p.talkT = Math.min(this.multi ? 14 : 40, 6 * lines.length + 4);   // les ennemis se figent pendant le dialogue
    p.send({ t: 'dlg', npc, lines: lines.map(([who, text, cam]) => (cam ? { who, text, cam } : { who, text })), ...extra });
  }

  /** Le joueur parle à un personnage (touche E près de lui). */
  talk(p, npcId) {
    if (!p.alive) return;
    const n = this.npc(npcId);
    if (!n || hyp(p.x - n.x, p.y - n.y) > 420) return;
    if (n.id === 'yuki') { this.dlg(p, 'yuki', [['yuki', City.TEXT.SHOP_HELLO.yuki]]); this.sendMarket(p); return; }
    if (n.id === 'tetsu') { this.dlg(p, 'tetsu', [['tetsu', City.TEXT.SHOP_HELLO.tetsu]]); this.sendShop(p); return; }
    const M = this.mission();
    if (n.id === 'hayato') { this.guild(p); return; }
    if (this.multi && p !== this.owner && ((M && this.q.state === 'idle' && M.giver === n.id) || (!M && n.id === 'lina') || (this.q.state === 'idle' && this.availSide(n.id)))) {
      p.send({ t: 'note', m: `Seul le chef du groupe (${this.owner.name}) peut lancer les missions.` });
      return;
    }
    if (this.q.state === 'idle') {   // le contrat pris à la guilde : c'est ce personnage qui l'a demandé
      const sq = this.availSide(n.id);
      if (sq) {
        this.side = sq;
        this.dlgAll(p, n.id, sq.intro);
        this.q = { state: 'active', gi: 0, spawned: false, ids: new Set(), total: 0 };
        this.sendStory(p);
        return;
      }
    }
    if (M && this.q.state === 'idle' && M.giver === n.id) {
      this.dlgAll(p, n.id, M.intro);
      this.q = { state: 'active', gi: 0, spawned: false, ids: new Set(), total: 0 };
      this.sendStory(p);
      return;
    }
    if (!M && n.id === 'lina') {   // chapitre terminé : nouveau contrat plus dur
      this.dlgAll(p, 'lina', City.nextStageLines(p.story.stage));
      { const ns = p.story.stage + 1; for (const q of (this.multi ? this.players.values() : [p])) { q.story.stage = ns; q.story.mi = 0; q.dirty = true; } }
      this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
      this.sendStory(p);
      return;
    }
    if (!this.accepted() && this.contracts().some((q) => q.giver === n.id)) {   // il a une demande au tableau de la guilde
      this.dlg(p, n.id, [[n.id, City.TEXT.GUILD.hint]]);
      return;
    }
    const c = City.CHAT[n.id] || City.CHAT.lina;
    const lines = (!M ? c.done : ((p.story.stage | 0) >= 2 && c.w2) ? c.w2 : c.wait) || c.wait;
    const t = Array.isArray(lines[0]) ? lines[0] : [lines[Math.floor(Math.random() * lines.length)]];
    this.dlg(p, n.id, [[n.id, t[0]]]);
  }

  nearestAlive(x, y) {
    let best = null, bd = Infinity;
    for (const q of this.players.values()) { if (!q.alive) continue; const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
    return best;
  }

  spawnGroup() {
    const p = this.owner, M = this.cur();
    if (!M) return;
    const grp = M.groups[this.q.gi];
    // niveau des ennemis : suit l'AVANCEMENT de l'histoire (pas ton niveau) -> monter de niveau te rend vraiment plus fort
    const lvl = Math.max(1, 1 + 2 * (p.story.mi | 0) + (p.story.stage - 1) * 4);
    let n = 0;
    const total = grp.reduce((s, [, c]) => s + c, 0);
    const isBoss = grp.some(([t]) => R.MONSTERS[t].tier === 'boss');
    for (const [type, count] of grp) {
      for (let i = 0; i < count; i++, n++) {
        const a = (n / total) * TAU + rnd(-0.3, 0.3);
        const d = isBoss ? 0 : rnd(250, M.where.r * 0.85);
        const m = this.spawnMonster(this.variant(type, p.story.stage | 0), lvl, M.where.x + Math.cos(a) * d, M.where.y + Math.sin(a) * d);
        m.target = this.nearestAlive(M.where.x, M.where.y) || p; m.phase = 0;
        this.q.ids.add(m.id);
        if (m.d.tier === 'boss') this.boss = m;
      }
    }
    this.q.spawned = true;
    this.emit({ e: 'wave', x: M.where.x, y: M.where.y, n: this.q.gi + 1, boss: isBoss ? 1 : 0, nm: isBoss && this.boss ? this.boss.d.name : '', ph: isBoss && this.boss && this.boss.d.phases ? this.boss.d.phases.map((ph) => ph.at) : undefined });
    if (isBoss && M.bossCine && !this.side) this.dlgAll(p, 'vargas', M.bossCine, { cine: 1 });
    for (const q of (this.multi ? this.players.values() : [p])) q.send({ t: 'note', m: isBoss ? `⚠ ${R.MONSTERS[grp[0][0]].name} !` : `Des ennemis surgissent !` });
    this.sendStoryAll();
  }

  completeSide() {
    const o = this.owner, Q = this.side;
    for (const p of (this.multi ? [...this.players.values()] : [o])) {
      const S = p.story;
      const xp = Math.floor(Q.xp * 1.0 * (1 + (S.stage - 1) * 0.5) * (isNight() ? 1.3 : 1));
      const tpw = Q.tp | 0;
      S.bonusTp = Math.min(120, (S.bonusTp | 0) + tpw);
      const gq = Math.round((60 + 30 * (S.stage - 1) + 20 * (S.mi | 0)) * (isNight() ? 1.3 : 1));
      S.gold = (S.gold | 0) + gq;
      const lv = p.gainStoryXp(xp);
      p.send({ t: 'note', m: `Quête annexe terminée : ${Q.title}  (+${xp} XP, +${tpw} point${tpw > 1 ? 's' : ''} de progression)` });
      p.send({ t: 'qdone2', title: Q.title, xp, tp: tpw, gold: gq });
      if (lv) this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
      this.emit({ e: 'victory', x: p.x, y: p.y });
      this.dlg(p, Q.giver, Q.outro, Q.cine ? { cine: 1 } : {});
      S.sqd = [...(S.sqd || []), Q.id];
      S.sqa = '';
      if (Q.reward) {   // récompense spéciale : un titre et une aura
        S.titles = [...new Set([...(S.titles || []), Q.reward.title])];
        S.title = Q.reward.title;
        if (Q.reward.aura) { S.auras = [...new Set([...(S.auras || []), Q.reward.aura])]; S.aura = Q.reward.aura; }
        p.send({ t: 'note', m: `Nouveau titre : « ${Q.reward.title} »${Q.reward.aura ? ' et une nouvelle aura autour de ton héros !' : ''}` });
      }
      if (Q.id === 'q_kitsune') { S.mount = 1; p.send({ t: 'note', m: 'Le Kitsune te reconnaît : tu peux maintenant le chevaucher ! (touche de monture)' }); }
      p.dirty = true; p.urgent = true;
      try { p.save(); } catch (e) { console.error(e); }
    }
    this.side = null;
    this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
    this.boss = null;
    this.sendStoryAll();
  }

  completeMission() {
    if (this.side) return this.completeSide();
    const o = this.owner, M = this.mission();
    if (!M) return;
    const mi0 = o.story.mi | 0, st0 = o.story.stage | 0;   // la mission est celle du chef de groupe : mêmes récompenses pour tous
    for (const p of (this.multi ? [...this.players.values()] : [o])) {
      const S = p.story;
      const mxp = Math.floor(M.xp * 1.0 * (1 + (st0 - 1) * 0.5) * (isNight() ? 1.3 : 1));
      const bossBonus = M.id === 'm3' && st0 >= 2;
      const gm = Math.round((100 + 60 * mi0 + 80 * (st0 - 1)) * (isNight() ? 1.3 : 1) * (bossBonus ? 2.5 : 1));
      if (bossBonus) { S.bonusTp = Math.min(120, (S.bonusTp | 0) + 2); p.send({ t: 'note', m: 'Butin du boss : or x2,5 et +2 points de stats !' }); }
      S.gold = (S.gold | 0) + gm;
      const lv = p.gainStoryXp(mxp);
      p.send({ t: 'note', m: `Mission accomplie : ${M.title}  (+${mxp} XP d'histoire)` });
      p.send({ t: 'qdone2', title: M.title, xp: mxp, tp: 0, main: 1, gold: gm });
      if (lv) { this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id }); }
      this.emit({ e: 'victory', x: p.x, y: p.y });
      this.dlg(p, 'lina', M.outro, M.dlgx || (M.id === 'm3' ? { cine: 1, radio: 1 } : { radio: 1 }));
      p.pendChoice = { gm, mxp, title: M.title };
      if (p === o || ((S.mi | 0) === mi0 && (S.stage | 0) === st0)) S.mi = (S.mi | 0) + 1;   // les invités qui étaient au même point avancent avec le chef
      if (M.chapterEnd) { S.clears++; S.best = Math.max(S.best, S.stage); }
      p.urgent = true;
      try { p.save(); } catch (e) { console.error(e); }
    }
    this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
    this.boss = null;
    this.sendStoryAll();
  }

  updateMission(dt) {
    const M = this.cur();
    if (!this.owner || !M || this.q.state !== 'active') return;
    if (M.kind) return this.updateSpecial(M, dt);
    if (!this.q.spawned) {
      // les ennemis apparaissent quand quelqu'un du groupe approche de la zone
      for (const p of this.players.values()) {
        if (p.alive && hyp(p.x - M.where.x, p.y - M.where.y) < M.where.r + 1300) { this.spawnGroup(); break; }
      }
      return;
    }
    let alive = 0;
    for (const id of this.q.ids) { const m = this.monsters.get(id); if (m && !m.dead && m.hp > 0) alive++; }
    if (alive === 0) {
      this.q.gi++;
      this.q.ids = new Set(); this.q.spawned = false;
      if (this.q.gi >= M.groups.length) this.completeMission();
      else this.spawnGroup();
    }
  }

  // ---------------------------------------------------------------
  //  Quêtes annexes spéciales : objets à trouver, course sur les toits, position à tenir
  // ---------------------------------------------------------------
  updateSpecial(M, dt) {
    const q = this.q;
    if (!q.sp) q.sp = { init: false };
    const sp = q.sp, W = M.where;
    const alive = [...this.players.values()].filter((p) => p.alive);
    if (M.kind === 'fetch') {
      if (!sp.init) {   // les objets sont posés au hasard dans les rues autour du lieu
        sp.init = true; sp.items = [];
        for (let tries = 0; tries < 4000 && sp.items.length < (M.count || 5); tries++) {
          const a = rnd(0, TAU), d = rnd(180, W.r), x = W.x + Math.cos(a) * d, y = W.y + Math.sin(a) * d;
          if (!City.walkAt(x, y) || this.roofTopAt(x, y) >= 0) continue;
          if (sp.items.some((it) => hyp(it.x - x, it.y - y) < 320)) continue;
          sp.items.push({ x: Math.round(x), y: Math.round(y), got: false });
        }
      }
      for (const it of sp.items) {
        if (it.got) continue;
        if (alive.some((p) => hyp(p.x - it.x, p.y - it.y) < 110)) {
          it.got = true;
          this.emit({ e: 'pickup', x: it.x, y: it.y });
          const n = sp.items.filter((i) => i.got).length;
          for (const p of this.players.values()) p.send({ t: 'note', m: `Herbe de lune trouvée (${n}/${sp.items.length})` });
          this.sendStoryAll();
        }
      }
      if (sp.items.length && sp.items.every((i) => i.got)) this.completeMission();
      return;
    }
    if (M.kind === 'race') {
      if (!sp.init) {   // drapeaux posés sur des toits proches les uns des autres (sinon dans la rue)
        sp.init = true; sp.cps = []; sp.i = 0; sp.t = 0; sp.on = false;
        const roofs = (this.roofs || []).filter((r) => r.top >= 110 && hyp(r.x - W.x, r.y - W.y) < W.r);
        let cur = null;
        roofs.sort((a, b) => hyp(a.x - W.x, a.y - W.y) - hyp(b.x - W.x, b.y - W.y));
        if (roofs.length) cur = roofs[0];
        const used = new Set();
        while (cur && sp.cps.length < (M.count || 5)) {
          used.add(cur);
          sp.cps.push({ x: Math.round(cur.x), y: Math.round(cur.y), h: Math.round(cur.top) });
          const nx = roofs.filter((r) => !used.has(r) && hyp(r.x - cur.x, r.y - cur.y) > 260 && hyp(r.x - cur.x, r.y - cur.y) < 750);
          cur = nx.length ? nx[Math.floor(Math.random() * Math.min(3, nx.length))] : null;
        }
        for (let tries = 0; tries < 3000 && sp.cps.length < (M.count || 5); tries++) {   // pas assez de toits : on complète dans la rue
          const last = sp.cps[sp.cps.length - 1] || { x: W.x, y: W.y };
          const a = rnd(0, TAU), d = rnd(300, 600), x = last.x + Math.cos(a) * d, y = last.y + Math.sin(a) * d;
          if (City.walkAt(x, y)) sp.cps.push({ x: Math.round(x), y: Math.round(y), h: 0 });
        }
        sp.limit = 14 + 7 * sp.cps.length;
      }
      const cp = sp.cps[sp.i];
      if (!cp) return this.completeMission();
      if (sp.on) {
        sp.t -= dt;
        if (sp.t <= 0) {   // trop lent : on recommence au premier drapeau
          sp.on = false; sp.i = 0;
          for (const p of this.players.values()) p.send({ t: 'note', m: 'Trop lent ! Retourne au premier drapeau pour recommencer la course.' });
          this.sendStoryAll();
          return;
        }
      }
      if (alive.some((p) => hyp(p.x - cp.x, p.y - cp.y) < 130 && (p.h || 0) >= cp.h - 30)) {
        if (!sp.on) { sp.on = true; sp.t = sp.limit; }
        this.emit({ e: 'pickup', x: cp.x, y: cp.y, h: cp.h, k: 'flag' });
        sp.i++;
        if (sp.i >= sp.cps.length) return this.completeMission();
        for (const p of this.players.values()) p.send({ t: 'note', m: `Drapeau ${sp.i}/${sp.cps.length} !  Encore ${Math.ceil(sp.t)} s` });
        this.sendStoryAll();
      }
      return;
    }
    if (M.kind === 'hold') {
      if (!sp.init) { sp.init = true; sp.t = M.hold || 45; sp.next = 0; sp.gi = 0; sp.ids = new Set(); }
      const inZone = alive.some((p) => hyp(p.x - W.x, p.y - W.y) < W.r);
      if (!inZone) return;
      sp.t -= dt; sp.next -= dt;
      for (const id of [...sp.ids]) { const m = this.monsters.get(id); if (!m || m.dead) sp.ids.delete(id); }
      if (sp.next <= 0 && sp.ids.size < 6 && sp.t > 3) {   // une vague toutes les 12 secondes, depuis le bord de la place
        sp.next = 12;
        const grp = M.groups[sp.gi % M.groups.length]; sp.gi++;
        const lvl = Math.max(1, 1 + 2 * (this.owner.story.mi | 0) + (this.owner.story.stage - 1) * 4);
        for (const [type, count] of grp) {
          for (let i = 0; i < count; i++) {
            const a = rnd(0, TAU), x = W.x + Math.cos(a) * (W.r + 250), y = W.y + Math.sin(a) * (W.r + 250);
            const m = this.spawnMonster(this.variant(type, this.owner.story.stage | 0), lvl, x, y);
            m.target = this.nearestAlive(W.x, W.y) || this.owner; m.phase = 0;
            sp.ids.add(m.id);
          }
        }
        this.emit({ e: 'wave', x: W.x, y: W.y, n: sp.gi, boss: 0, nm: '' });
      }
      if (sp.t <= 0) {
        for (const id of sp.ids) { const m = this.monsters.get(id); if (m && !m.dead) { m.dead = true; this.monsters.delete(id); this.emit({ e: 'die', x: m.x, y: m.y, t: 0, r: m.r, boss: 0 }); } }
        this.completeMission();
      }
      return;
    }
  }

  /** Infos des quêtes spéciales pour l'écran : objets restants / drapeau suivant / temps restant. */
  specialInfo(M) {
    const sp = this.q.sp;
    if (!M || !M.kind || !sp || !sp.init || this.q.state !== 'active') return null;
    if (M.kind === 'fetch') { const left = sp.items.filter((i) => !i.got); return { qi: left.map((i) => [i.x, i.y, 0]), qo: `${M.obj}  (${sp.items.length - left.length}/${sp.items.length})` }; }
    if (M.kind === 'race') { const cp = sp.cps[sp.i]; return { qi: cp ? [[cp.x, cp.y, cp.h]] : [], qtm: sp.on ? Math.max(0, Math.ceil(sp.t)) : undefined, qo: `Drapeau ${sp.i + 1}/${sp.cps.length}${sp.on ? `  -  ${Math.max(0, Math.ceil(sp.t))} s` : '  -  le chrono démarre au premier'}` }; }
    if (M.kind === 'hold') return { qtm: Math.max(0, Math.ceil(sp.t)), qo: `Tiens la place : encore ${Math.max(0, Math.ceil(sp.t))} s` };
    return null;
  }

  // ---------------------------------------------------------------
  //  Combat de mêlée : coups légers enchaînés et coup puissant
  // ---------------------------------------------------------------
  melee(p, heavy) {
    if (!p.story.cls) return;
    if (p.riding) { p.riding = false; p.meDirty = true; }   // attaquer fait descendre de monture
    if (!this.canAct(p) || p.dashT > 0 || p.ultT > 0 || p.sdT > 0) return;
    if (p.mCd > 0) {   // trop tôt : le coup est gardé en mémoire et part dès que possible
      if (p.mCd <= R.STORY.buffer) p.mBuf = heavy ? 'h' : 'l';
      return;
    }
    const W = R.STORY_WEAPONS[p.story.wpn] || R.STORY_WEAPONS.sword;
    let step;
    let def;
    if (heavy) {
      def = W.heavy;
      step = -1;
    } else {
      step = (this.time - p.mLast <= R.STORY.comboWindow && p.mStep >= 0 && p.mStep < W.light.length - 1) ? p.mStep + 1 : 0;
      def = W.light[step];
    }
    if (p.pas && p.pas.range > 0) def = { ...def, range: def.range * (1 + Math.min(0.6, p.pas.range)) };   // stat Perception : portée
    // assistance : on se tourne vers l'ennemi verrouillé (ou le plus proche devant soi)
    let target = null;
    if (p.tgKind === 'm') { const t = this.monsters.get(p.tgId); if (t && !t.dead && hyp(t.x - p.x, t.y - p.y) <= def.range * R.STORY.assistRange + t.r + (def.lunge || 0)) target = t; }
    if (!target) {
      let bd = def.range * 1.5;
      for (const t of this.monsters.values()) {
        if (t.dead) continue;
        const d = hyp(t.x - p.x, t.y - p.y) - t.r;
        if (d < bd && Math.abs(angDiff(Math.atan2(t.y - p.y, t.x - p.x), p.aim)) < 1.2) { bd = d; target = t; }
      }
    }
    if (target) p.aim = Math.atan2(target.y - p.y, target.x - p.x);
    // petit bond vers l'avant (vers la cible, sans la traverser)
    let lunge = def.lunge || 0;
    if (target) lunge = Math.min(lunge, Math.max(0, hyp(target.x - p.x, target.y - p.y) - target.r - p.r - 20));
    if (!target) lunge = Math.min(lunge, 20);
    lunge = Math.min(lunge, 190);
    if (lunge > 0) { p.lgDist = lunge; p.lgT = 0.16; p.lgA = p.aim; }   // bond progressif (plus de téléportation)
    // dégâts
    const att = this.attOf(p);
    let mult = def.m;
    const counter = p.pdT > 0;
    if (counter) { mult *= R.STORY.counterMult; att.crit += 40; }
    if (def.critBonus) att.crit += def.critBonus;
    if (heavy && p.mStep >= 1 && this.time - p.mLast <= R.STORY.comboWindow) mult *= 1.25;   // coup puissant en fin de combo : plus fort
    if (heavy && p.pas && p.pas.heavy) mult *= 1 + p.pas.heavy;      // stat Force : coup puissant / sort chargé / tir chargé
    if (def.fin && p.pas && p.pas.fin) mult *= 1 + p.pas.fin;       // arbre de classe : coup final du combo
    let hits = 0;
    for (const t of this.targetsFor(p)) {
      if (!(def.spin ? hyp(t.x - p.x, t.y - p.y) <= def.range + t.r : this.inCone(p.x, p.y, p.aim, def.range, def.arc, t))) continue;
      const dealt = this.damage(p, att, t, mult, { kb: def.kb, k: def.fin || heavy ? 1 : counter ? 3 : 0 });
      if (dealt) {
        hits++;
        if (def.stun && t.hp > 0 && t.isMonster && t.d.tier !== 'boss') this.stunMonster(t, def.stun);
      }
    }
    if (hits) p.ult = Math.min(100, p.ult + hits * (heavy || def.fin ? R.STORY.ultHeavy : R.STORY.ultHit));
    if (counter && hits) p.pdT = 0;
    p.mStep = heavy ? -1 : (def.fin ? -1 : step);
    p.mLast = this.time;
    p.mCd = def.t;
    p.mBuf = null;
    this.emit({ e: 'mel', id: p.id, x: p.x, y: p.y, a: p.aim, bo: def.bolt ? def.range : 0, c: heavy ? 9 : step, w: R.STORY_WEAPON_IDS.indexOf(p.story.wpn), f: def.fin ? 1 : 0, sp: def.spin ? 1 : 0, ar: def.arrow ? 1 : 0, n: hits, ct: counter ? 1 : 0, k: p.story.cls });
  }

  /** Esquive parfaite : l'attaque ennemie arrive au tout début de l'esquive. */
  onDodged(p, src) {
    if (p.pdUsed || p.dodgeT < R.DODGE.invuln - R.STORY.perfect) return;
    p.pdUsed = true;
    p.pdT = R.STORY.counter;
    p.ult = Math.min(100, p.ult + R.STORY.ultPerfect);
    p.energy = Math.min(p.maxEnergy, p.energy + 20);
    this.slowT = R.STORY.perfectSlow;
    this.emit({ e: 'pdodge', id: p.id, x: p.x, y: p.y });
    // riposte : l'ennemi dont tu viens d'esquiver le coup reste ouvert un instant
    if (src && src.isMonster && !src.dead && src.d.story) {
      if (src.d.tier === 'boss') src.openUntil = Date.now() + 1400;
      else this.stunMonster(src, src.d.tier === 'elite' ? 0.9 : 1.2);
    }
  }

  /** Touche Q : « Onde de soin » du Soutien (les autres classes n'ont pas de pouvoir sur cette touche). */
  shadowStep(p) {
    if (p.story.cls === 'support') return this.healWave(p);
  }

  /** Soigne un joueur (jamais plus que sa vie max) et l'annonce par un effet. */
  healPlayer(src, q, amount) {
    if (!q || !q.alive || amount <= 0) return 0;
    if (src && src.pas && src.pas.heal) amount *= 1 + src.pas.heal;   // stat Intelligence : soins plus forts
    const before = q.hp;
    q.hp = Math.min(q.maxHp, q.hp + amount);
    const got = q.hp - before;
    if (got > 0) { q.dirty = true; q.meDirty = true; }
    return got;
  }

  /** Soutien : « Onde de soin » (touche Q) - soigne 28 % de la vie max de chaque allié proche (et de soi). Recharge 8 s. */
  healWave(p) {
    if (!this.canAct(p) || p.sdT > 0 || p.ultT > 0 || p.sdCd > 0) return;
    p.sdCd = 8 * (1 - Math.min(60, p.st.sp.haste) / 100);
    for (const q of this.players.values()) {
      if (q.alive && hyp(q.x - p.x, q.y - p.y) <= 800) this.healPlayer(p, q, q.maxHp * 0.28);
    }
    this.emit({ e: 'boom', x: p.x, y: p.y, r: 800, k: 'meteor' });
    p.ult = Math.min(100, p.ult + 8);
  }



  dodge(p) {
    if (p.sdT > 0) return;
    const before = p.dashT;
    super.dodge(p);
    if (p.dashT > 0 && before <= 0) { p.pdUsed = false; p.mStep = -1; p.mCd = 0; }
  }

  castSkill(p, idx, dist) {
    const before = p.cds[idx];
    // compétences d'histoire : débloquées par le niveau d'histoire (pas par le niveau ni les points des arènes)
    const sk = p.storyKit()[idx];
    if (!sk) return;
    const rank = R.storySkillRank(p.story.lvl, idx);
    if (!rank) return p.send({ t: 'note', m: `« ${sk.name} » se débloque au niveau d'histoire ${R.STORY_SLOT_UNLOCK[idx]}.` });
    if (p.kit[idx] !== sk) p.kit = p.storyKit();
    const sv = { skills: p.skills, level: p.level };
    p.skills = { [sk.id]: rank };
    p.level = 9999;   // la vérification du niveau des arènes ne s'applique pas ici
    const hp0 = p.hp;
    this._skillCast = true;
    try { super.castSkill(p, idx, dist); } finally { p.skills = sv.skills; p.level = sv.level; this._skillCast = false; }
    if (sk.kind === 'heal' && p.hp > hp0 && p.pas.heal) p.hp = Math.min(p.maxHp, p.hp + (p.hp - hp0) * p.pas.heal);   // stat Intelligence : soins
    // Prière de soin : soigne aussi les alliés proches (à plusieurs)
    if (sk.party && p.cds[idx] > before && this.multi) {
      for (const q of this.players.values()) {
        if (q === p || !q.alive || hyp(q.x - p.x, q.y - p.y) > sk.party) continue;
        q.hp = Math.min(q.maxHp, q.hp + q.maxHp * sk.pct * (1 + (p.pas.heal || 0)));
        q.dirty = true; q.meDirty = true;
        this.emit({ e: 'heal', id: q.id, x: q.x, y: q.y, tr: 1, k: sk.id });
      }
    }
    if (p.cds[idx] > before) p.ult = Math.min(100, p.ult + R.STORY.ultSkill);
  }

  /** Attaque ultime : jauge pleine -> déchaînement de l'ombre autour du héros. */
  ultimate(p) {
    if (!this.canAct(p) || p.ult < 100 || p.ultT > 0) return;
    p.ult = 0;
    p.ultT = R.STORY.ult.delay;
    p.invuln = Math.max(p.invuln, R.STORY.ult.invuln);
    this.slowT = Math.max(this.slowT, R.STORY.ult.delay);
    this.emit({ e: 'ult', id: p.id, x: p.x, y: p.y, a: p.aim, w: R.STORY_WEAPON_IDS.indexOf(p.story.wpn), k: p.story.cls });   // k : classe (mise en scène propre à chaque classe)
  }

  ultimateHit(p) {
    const U = R.STORY.ult;
    const att = this.attOf(p);
    att.crit += 30;
    for (const t of this.targetsFor(p)) {
      if (hyp(t.x - p.x, t.y - p.y) > U.radius + t.r) continue;
      this.damage(p, att, t, U.mult, { kb: U.kb, k: 1 });
      if (t.hp > 0 && t.isMonster && t.d.tier !== 'boss') this.stunMonster(t, U.stun);
    }
    this.emit({ e: 'ultboom', id: p.id, x: p.x, y: p.y, r: U.radius, k: p.story.cls });
    if (p.story.cls === 'support') {                       // Soutien : grand soin pour tout le groupe proche
      for (const q of this.players.values()) if (q.alive && hyp(q.x - p.x, q.y - p.y) <= 1100) this.healPlayer(p, q, q.maxHp * 0.55);
    }
  }

  /** Choix de la classe d'histoire (une seule fois) : elle donne l'arme, qui ne peut pas être changée. */
  /** Recommencer l'histoire depuis le début : niveau, classe et missions remis à zéro. */
  /** Ajoute des points dans une statistique (n points, 1000 = autant que possible). */
  buyTree(p, id, n) {
    if (!p || typeof id !== 'string') return;
    const S = p.story;
    S.tree = S.tree || {};
    let bought = 0;
    const want = Math.max(1, Math.min(1000, n | 0 || 1));
    for (let i = 0; i < want; i++) {
      if (ST.block(S.tree, id, S.lvl, S.bonusTp)) break;
      S.tree[id] = (S.tree[id] | 0) + 1;
      bought++;
    }
    if (bought) { p.recompute(); p.dirty = true; p.meDirty = true; p.urgent = true; }
    this.sendStory(p, false);
  }

  /** Reprend tous les points de statistiques (gratuit dans l'histoire). */
  respecTree(p) {
    if (!p) return;
    p.story.tree = {};
    p.recompute(); p.dirty = true; p.meDirty = true; p.urgent = true;
    this.sendStory(p, false);
  }

  /** Change d'emplacement de sauvegarde (0, 1 ou 2) : enregistre l'actuel, charge l'autre. */
  switchSlot(p, i) {
    i = i | 0;
    if (!p || i < 0 || i > 2 || i === p.slotCur) return;
    if (this.q.state === 'active' && this.foesLeft() > 0) { p.send({ t: 'note', m: "Termine d'abord le combat en cours avant de changer de sauvegarde." }); return; }
    const nx = p.slots[i];
    if (nx && nx.cls && this.takenClasses(p).includes(nx.cls)) { p.send({ t: 'note', m: `Cette sauvegarde est une classe (${R.STORY_CLASSES[nx.cls].name}) déjà prise dans la salle.` }); return; }
    p.slots[p.slotCur] = p.story;
    if (p.story.cls) require('./savefile').write(p.id, p.story, p.slotCur);
    p.story.pos = { x: Math.round(p.x), y: Math.round(p.y) };
    p.slotCur = i;
    p.loadStory(p.slots[i] || {});
    p.slots[i] = p.story;
    p.riding = false; p.mStep = -1; p.mBuf = null; p.ult = 0; p.talkT = 0; p.sdT = 0; p.sdCd = 0;
    for (const m of [...this.monsters.values()]) { m.dead = true; this.monsters.delete(m.id); }
    this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
    this.side = null; this.resetWild();
    p.recompute();
    this.respawn(p, false);
    this.resumeFromSave(p);
    p.dirty = true; p.meDirty = true; p.urgent = true;
    this.sendStory(p, true);
    p.send({ t: 'note', m: p.story.cls ? `Sauvegarde ${i + 1} chargée (${R.STORY_CLASSES[p.story.cls].name}, niveau ${p.story.lvl}).` : `Sauvegarde ${i + 1} : nouvelle partie. Choisis ta classe.` });
  }

  resetStory(p) {
    if (!p) return;
    p.story.tree = {};
    p.story.bonusTp = 0; p.story.gold = 0; p.story.wt = 0; p.story.mount = 0; p.story.mo = []; p.story.mk = ''; p.story.chests = []; p.story.fts = []; p.story.zd = []; p.story.lairs = {}; p.story.free = undefined; this.resetWild(); p.riding = false; p.story.lvl = 1; p.story.xp = 0; p.story.stage = 1; p.story.mi = 0; p.story.cls = ''; p.story.wpn = 'dagger'; p.story.pos = null; p.story.qs = null; p.story.sqd = []; p.story.sqa = ''; this.side = null;
    p.mStep = -1; p.mBuf = null; p.ult = 0; p.talkT = 0;
    for (const m of [...this.monsters.values()]) { m.dead = true; this.monsters.delete(m.id); }
    this.q = { state: 'idle', gi: 0, spawned: false, ids: new Set(), total: 0 };
    p.recompute();
    this.respawn(p, false);
    p.dirty = true; p.meDirty = true;
    this.sendStory(p, true);
    p.send({ t: 'note', m: "L'histoire recommence depuis le début. Choisis ta classe." });
  }

  chooseClass(p, k) {
    if (p.story.cls || !R.STORY_CLASSES[k]) return;
    if (this.takenClasses(p).includes(k)) { p.send({ t: 'note', m: `La classe ${R.STORY_CLASSES[k].name} est déjà prise par un autre joueur de la salle.` }); return; }
    p.story.cls = k;
    p.story.wpn = R.STORY_CLASSES[k].weapon;
    p.story.tree = ST.sanitize(p.story.tree, p.story.lvl, p.story.bonusTp);
    p.mStep = -1;
    p.recompute();
    p.hp = p.maxHp;
    p.dirty = true; p.meDirty = true;
    p.send({ t: 'note', m: `Classe choisie : ${R.STORY_CLASSES[k].name}. Ton arme : ${R.STORY_WEAPONS[p.story.wpn].name}.` });
    this.sendStory(p);
    if (p.story.stage <= 1 && (p.story.mi | 0) === 0 && (p.story.lvl | 0) <= 1) {   // première fois : on explique le contexte
      this.dlg(p, 'narr', City.TEXT.OPENING, { cine: 1 });
    }
  }

  // ---------------------------------------------------------------
  //  Boss à phases
  // ---------------------------------------------------------------
  updatePhases(dt) {
    for (const m of this.monsters.values()) {
      if (m.phaseInvuln > 0) m.phaseInvuln -= dt;
      const ph = m.d.phases;
      if (!ph || m.dead) continue;
      const frac = m.hp / m.maxHp;
      const next = ph[m.phase | 0];
      if (next && frac <= next.at) {
        // nouvelle phase : nouvelles attaques, plus rapide, onde de choc, bref instant d'invulnérabilité
        m.phase = (m.phase | 0) + 1;
        m.d = { ...m.d, abilities: next.abilities };
        m.speed = m.d.speed * (next.speed || 1);
        m.enraged = !!next.enrage || m.enraged;
        m.state = 'idle'; m.cur = null; m.dash = null; m.zones = null; m.acd = {};
        m.phaseInvuln = 1.6;
        m.stunT = 0;
        for (const p of this.players.values()) {
          const dx = p.x - m.x, dy = p.y - m.y, l = hyp(dx, dy) || 1;
          if (l < 380 && p.alive) { this.walkLine(p, p.x + (dx / l) * 220, p.y + (dy / l) * 220); }
        }
        this.emit({ e: 'phase', id: m.id, x: m.x, y: m.y, n: m.phase + 1, r: 380, nm: next.name, bk: m.type });
        for (const p of this.players.values()) p.send({ t: 'note', m: `⚠ ${next.name}` });
        const taunt = (City.TEXT.TAUNTS[m.type] || [])[m.phase - 1];
        if (taunt) setTimeout(() => { for (const p of this.players.values()) p.send({ t: 'note', m: taunt }); }, 1800);   // après l'annonce de la phase
      }
    }
  }

  shopList(p) {
    const S = p.story, names = WEAPON_TIERS[S.wpn] || WEAPON_TIERS.sword, wt = Math.min(3, S.wt | 0);
    return names.map((n, i) => ({ k: i + 1, n, pr: TIER_PRICE[i], own: wt >= i + 1 ? 1 : 0, eq: wt === i + 1 ? 1 : 0, lock: wt < i ? 1 : 0, mu: Math.round((TIER_MULT[i + 1] - 1) * 100), pn: passivesOf(S.wpn)[i].n, pd: passivesOf(S.wpn)[i].d }));
  }

  sendShop(p) { p.send({ t: 'sshop', gold: p.story.gold | 0, x: 7350, y: 560, base: (R.STORY_WEAPONS[p.story.wpn] || {}).name || '', bm: Math.round((TIER_MULT[Math.min(3, p.story.wt | 0)] - 1) * 100), l: this.shopList(p) }); }

  /** Dégâts : l'arme améliorée à la forge frappe plus fort. */
  attOf(p) {
    const a = super.attOf(p), wt = Math.min(3, p.story.wt | 0), w = p.story.wpn;
    if (this._skillCast && p.pas.skill) a.atk *= 1 + p.pas.skill;   // stat Intelligence : dégâts des compétences
    a.atk *= TIER_MULT[wt];
    const add = (k, v) => { a[k] = (a[k] || 0) + v; };
    if (w === 'dagger') { if (wt >= 1) add('lifesteal', 6); if (wt >= 2) { add('crit', 15); add('cdmg', 25); } if (wt >= 3) add('execute', 40); }
    else if (w === 'staff') { if (wt >= 1) add('lifesteal', 5); if (wt >= 2) a.atk *= 1.15; if (wt >= 3) { add('crit', 10); add('cdmg', 60); } }
    else if (w === 'axe') { if (wt >= 2) add('lifesteal', 5); if (wt >= 3 && p.hp < p.maxHp * 0.5) a.atk *= 1.3; }
    else if (w === 'bow') { if (wt >= 1) add('crit', 12); if (wt >= 2) a.atk *= 1.2; if (wt >= 3) { add('cdmg', 40); add('execute', 50); } }
    else { if (wt >= 1) add('lifesteal', 4); if (wt >= 2) { add('crit', 10); add('cdmg', 30); } if (wt >= 3) add('execute', 30); }
    return a;
  }

  /** Difficulté de l'histoire (0 facile, 1 normal, 2 difficile) : change la vie et les dégâts des ennemis qui apparaissent. */
  spawnMonster(typeId, level, x, y, o = {}) {
    const m = super.spawnMonster(typeId, level, x, y, o);
    let p = this.owner && this.players.has(this.owner.id) ? this.owner : null;
    if (!p) for (const q of this.players.values()) { p = q; break; }
    const df = p && p.story ? (p.story.diff == null ? 1 : p.story.diff | 0) : 1;
    const k = df === 0 ? [0.7, 0.7] : df === 2 ? [1.5, 1.35] : [1, 1];
    if (isNight()) { k[0] *= 1.25; k[1] *= 1.2; m.night = true; }
    if (this.multi) { const n = Math.max(1, this.players.size); k[0] *= 1 + 0.7 * (n - 1); k[1] *= 1 + 0.12 * (n - 1); }   // plus de joueurs : ennemis plus costauds
    m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp * k[0]));
    m.atk = m.atk * k[1];
    // combat « esquive et riposte » : ennemis plus agressifs, boss plus costauds
    if (m.d.story) {
      const boss = m.d.tier === 'boss';
      m.atk *= boss ? 1.1 : 1.15;
      m.hp = m.maxHp = Math.round(m.maxHp * (boss ? 1.25 : 1.1));
      m.cdK = boss ? 0.9 : 0.8;
      m.seqN = 0; m.light = 0;
      // pouvoir d'élite
      const prog = p && p.story ? ((p.story.stage | 0) - 1) * 3 + (p.story.mi | 0) : 0;
      if (!boss && !o.minion && (m.d.tier === 'elite' || (prog >= 2 && Math.random() < 0.15))) this.giveAffix(m, o.affix || m.d.affix || AFFIXES[Math.floor(Math.random() * AFFIXES.length)]);
    }
    return m;
  }

  /** Donne un pouvoir d'élite à un ennemi. */
  giveAffix(m, af) {
    if (!AFFIX_NAMES[af]) return;
    m.affix = af; m.afI = AFFIXES.indexOf(af) + 1;
    if (af === 'swift') { m.speed *= 1.35; m.cdK = (m.cdK || 1) * 0.85; }
    if (af === 'armored') m.mshield = Math.round(m.maxHp * 0.35);
    if (m.d.tier !== 'elite') { m.hp = m.maxHp = Math.round(m.maxHp * 1.3); if (m.mshield) m.mshield = Math.round(m.maxHp * 0.35); }   // ennemi normal avec un pouvoir : un peu plus costaud
  }

  /** Variété d'ennemis : certains soldats sont remplacés par des esquiveurs, des mages (zones au sol) ou des invocateurs ; le chapitre 2 a son propre boss. */
  variant(type, stage) {
    const r = Math.random(), hi = stage >= 2;
    if (type === 's_boss') return STAGE_BOSS[stage] || (stage >= 2 ? 's_boss2' : 's_boss');   // chaque chapitre a son Gardien ; les Portes résiduelles rejouent l'écho de Raiden
    if (stage >= 3) {   // chapitres 3 et plus : fantômes Onryō et armures possédées
      if (type === 's_knight' && r < (stage >= 4 ? 0.6 : 0.4)) return 's_armure';
      if ((type === 's_assassin' || type === 's_dodger') && r < 0.4) return 's_onryo';
      if (type === 's_grunt' && r < 0.2) return 's_onryo';
    }
    if (type === 's_archer' && r < (hi ? 0.5 : 0.3)) return 's_mage';
    if (type === 's_grunt' && r < (hi ? 0.3 : 0.15)) return 's_dodger';
    if (type === 's_assassin' && r < (hi ? 0.25 : 0)) return 's_dodger';
    if (type === 's_brute' && r < (hi ? 0.45 : 0.25)) return 's_summoner';
    return type;
  }

  /** Les esquiveurs (et le boss du chapitre 2) évitent parfois un coup : pas de dégâts, petit pas de côté. */
  damage(src, att, tgt, mult, o = {}) {
    if (tgt && tgt.isMonster && tgt.d && tgt.d.dodger && !tgt.dead && Date.now() > (tgt.dodgeCd || 0) && tgt.state !== 'dash' && Math.random() < tgt.d.dodger) {
      tgt.dodgeCd = Date.now() + 2200;
      const a = Math.atan2(tgt.y - src.y, tgt.x - src.x) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      const nx = tgt.x + Math.cos(a) * 130, ny = tgt.y + Math.sin(a) * 130;
      if (City.walkAt(nx, ny)) { tgt.x = nx; tgt.y = ny; }
      this.emit({ e: 'dodge', x: tgt.x, y: tgt.y, id: tgt.id });
      return 0;
    }
    // fenêtres de riposte : un ennemi qui vient de frapper fort (récupération longue) ou de rater une esquive subit plus
    if (tgt && tgt.isMonster && tgt.d && tgt.d.story && src && src.isPlayer) {
      if (tgt.state === 'rec' && tgt.recT > 0.35) mult *= 1.3;
      if (tgt.openUntil > Date.now()) mult *= 1.5;
    }
    const dealt = super.damage(src, att, tgt, mult, o);
    // Soutien : chaque coup donné soigne le joueur le plus blessé à proximité
    if (dealt > 0 && src && src.isPlayer && src.story && src.story.cls === 'support' && tgt && tgt.isMonster) {
      let best = null, br = 2;
      for (const q of this.players.values()) {
        if (!q.alive || hyp(q.x - src.x, q.y - src.y) > 900) continue;
        const rt = q.hp / q.maxHp;
        if (rt < br) { br = rt; best = q; }
      }
      if (best && br < 1) { best.hp = Math.min(best.maxHp, best.hp + Math.max(1, dealt * 0.4)); best.dirty = true; best.meDirty = true; }
    }
    return dealt;
  }

  /** Choix d'attaque : les boss suivent un rythme à apprendre (coups rapides, puis une attaque spéciale, puis une ouverture). */
  pickAbility(m, t, d, ready) {
    const isSpecial = (a) => !(a.shape === 'cone' || (a.shape === 'circle' && a.radius <= 200));
    if (m.d.tier === 'boss') {
      const specials = ready.filter(isSpecial), lights = ready.filter((a) => !isSpecial(a));
      // après deux séries de coups rapides, on lance la prochaine attaque spéciale, dans un ordre fixe
      if (specials.length && (m.light >= 2 || !lights.length)) {
        const all = m.d.abilities.filter((a) => isSpecial(a) && !a.chainOnly);
        let pick = null;
        for (let i = 0; i < all.length && !pick; i++) {
          const c = all[((m.seqN | 0) + i) % all.length];
          if (specials.includes(c)) { pick = c; m.seqN = ((m.seqN | 0) + i + 1) % all.length; }
        }
        m.light = 0;
        if (pick) { m.extraRec = pick.shape === 'summon' ? 0.2 : 0.5; return pick; }
      }
      if (lights.length) { m.light++; return lights[0]; }
      return null;
    }
    // ennemis normaux : attaques spéciales en priorité quand elles sont prêtes
    return super.pickAbility(m, t, d, ready);
  }

  /** Rôles : les lames furtives contournent pour frapper dans le dos, les soldats se répartissent autour du joueur. */
  roleMove(m, t, dx, dy, d, dt, mayAttack) {
    if (m.d.story && m.d.tier === 'boss') {
      // le boss recule pour lancer son attaque spéciale quand tu es trop près (sinon il ne ferait que du corps à corps)
      if ((m.light | 0) >= 2 && d < 280 && m.d.abilities.some((a) => !a.chainOnly && !(a.shape === 'cone' || (a.shape === 'circle' && a.radius <= 200)) && !(m.acd[a.id] > 0))) {
        this.moveMonster(m, m.x - dx, m.y - dy, 0.95, dt);
        m.retreatT = (m.retreatT || 0) + dt;
        if (m.retreatT > 1.6) { m.retreatT = 0; m.light = 0; }   // si coincé contre un mur, on reprend le combat
        return true;
      }
      m.retreatT = 0;
      return false;
    }
    if (!m.d.story || m.d.keep) return false;
    const id = m.type;
    if (id === 's_assassin' || id === 's_dodger' || id === 's_onryo') {
      if (d > m.r + t.r + 70) {
        const back = (t.aim === undefined ? m.ang : t.aim) + Math.PI;
        const bx = t.x + Math.cos(back) * 90, by = t.y + Math.sin(back) * 90;
        const near = d < 330;
        this.moveMonster(m, near ? bx : t.x, near ? by : t.y, 1.05, dt);
        return true;
      }
      return false;
    }
    // soldats et élites : places réparties régulièrement autour du joueur, qui changent de temps en temps
    m.slotT = (m.slotT || 0) - dt;
    if (m.slotT <= 0) {
      m.slotT = 1.2;
      const mates = [];
      for (const x of this.monsters.values()) if (x.target === t && x.d.story && !x.d.keep && x.d.tier !== 'boss') mates.push(x);
      const i = mates.indexOf(m);
      if (i >= 0) m.slot = (t.id * 0.7 + (i * Math.PI * 2) / mates.length + (Math.floor(this.time / 4) | 0) * 0.4) % (Math.PI * 2);
    }
    return false;
  }

  /** Après la mission : Haruka te laisse choisir ta récompense bonus (envoyée quand le dialogue est fini). */
  offerChoice(p) {
    const c = p.pendChoice || this.pendingChoice;
    if (!c || (p.choiceOpen && !p.choiceOpen.kind)) return;
    p.choiceOpen = c; p.pendChoice = null; if (c === this.pendingChoice) this.pendingChoice = null;
    if (c.kind) { p.send({ t: 'schoice', q: c.q, o: c.o }); return; }   // tableau de la guilde
    p.send({ t: 'schoice', q: `Haruka : « ${c.title} est terminée. Que veux-tu en plus pour ta peine ? »`, o: [
      { k: 1, n: `La bourse : +${c.gm} or`, d: 'Pour la forge et la boutique' },
      { k: 2, n: `L'entraînement : +${c.mxp} XP`, d: 'Pour monter de niveau plus vite' },
      { k: 3, n: 'Les fournitures', d: '+2 trousses de secours, +1 adrénaline, +1 plaque' },
    ] });
  }

  takeChoice(p, k) {
    const c = p.choiceOpen;
    if (!c) return;
    p.choiceOpen = null;
    k = k | 0;
    if (c.kind === 'guild') {   // contrat choisi au tableau
      const q = City.SIDE_QUESTS.find((x) => x.id === c.ids[k - 1]);
      if (q && !this.accepted() && this.contracts().includes(q)) {
        for (const x of (this.multi ? this.players.values() : [p])) { x.story.sqa = q.id; x.dirty = true; }
        this.dlg(p, 'hayato', [['hayato', this.gtext('accepted', q)]]);
        this.sendStoryAll();
      }
      return;
    }
    if (c.kind === 'guildbusy') { if (k === 2) this.dropContract(p); return; }
    if (k === 1) { p.story.gold = (p.story.gold | 0) + c.gm; p.send({ t: 'note', m: `Tu prends la bourse : +${c.gm} or` }); }
    else if (k === 2) { p.gainStoryXp(c.mxp); p.send({ t: 'note', m: `Tu t'entraînes : +${c.mxp} XP` }); }
    else if (k === 3) {
      p.potions = Math.min(MARKET_MAX, (p.potions | 0) + 2); p.adren = Math.min(MARKET_MAX, (p.adren | 0) + 1); p.plates = Math.min(MARKET_MAX, (p.plates | 0) + 1);
      p.meDirty = true; p.send({ t: 'note', m: 'Tu prends les fournitures : +2 trousses, +1 adrénaline, +1 plaque' });
    } else { p.choiceOpen = c; return; }
    p.dirty = true; p.urgent = true;
    this.sendStory(p);
  }

  setDifficulty(p, d) {
    if (d === 9) return this.toggleFree(p);   // (le client envoie 9 pour changer de suivi : histoire / exploration libre)
    d = Math.max(0, Math.min(2, d | 0));
    p.story.diff = d;
    try { p.save(); } catch (e) { /* ignore */ }
    p.send({ t: 'note', m: `Difficulté : ${['Facile', 'Normal', 'Difficile'][d]} (les prochains ennemis seront ${['plus faibles', 'normaux', 'plus forts'][d]})` });
    this.sendStory(p);
  }

  /** Hache : la Peau de pierre (niveau 1) réduit les dégâts subis de 8 %. */
  applyDamage(src, tgt, dmg, crit, o, att) {
    if (tgt.isMonster && tgt.mshield > 0 && dmg > 0) {   // Blindé : l'armure absorbe d'abord les coups
      const ab = Math.min(dmg, tgt.mshield);
      tgt.mshield -= ab; dmg -= ab;
      this.emit({ e: 'abs', x: tgt.x, y: tgt.y, v: Math.round(ab), id: tgt.id, m: 1 });
      if (tgt.mshield <= 0) { tgt.mshield = 0; this.emit({ e: 'afx', k: 'armorbreak', id: tgt.id, x: tgt.x, y: tgt.y }); }
      if (dmg <= 0) return 0;
    }
    if (tgt.isMonster && tgt.affix === 'berserk' && !tgt.berserk && tgt.hp - dmg < tgt.maxHp * 0.5 && tgt.hp - dmg > 0) {   // Enragé : sous 50 % de vie
      tgt.berserk = true; tgt.enraged = true; tgt.atk *= 1.25; tgt.speed *= 1.15;
      this.emit({ e: 'afx', k: 'berserk', id: tgt.id, x: tgt.x, y: tgt.y });
    }
    if (src && src.isMonster && src.affix === 'vampire' && tgt.isPlayer && !src.dead && dmg > 0) {   // Vampire : se soigne en frappant
      src.hp = Math.min(src.maxHp, src.hp + dmg * 0.35);
      this.emit({ e: 'afx', k: 'vampire', id: src.id, x: src.x, y: src.y });
    }
    if (tgt.isPlayer === true && tgt.story && tgt.story.wpn === 'axe' && (tgt.story.wt | 0) >= 1) dmg = Math.max(1, Math.round(dmg * 0.92));
    if (tgt.isPlayer === true && tgt.riding && tgt.rideKind === 'golem') dmg = Math.max(1, Math.round(dmg * (1 - MOUNTS.golem.dr)));
    return super.applyDamage(src, tgt, dmg, crit, o, att);
  }

  // ---- Boutique de Yuki : objets utilitaires (touches de l'arène : trousse, adrénaline, blindage, ration) ----
  marketList(p) { return MARKET.map((it, i) => ({ k: i + 1, id: it.id, n: it.n, pr: it.pr, d: it.d, have: it.mount ? ((p.story.mo || []).includes(it.mount) ? 1 : 0) : (p[it.col] | 0), max: it.mount ? 1 : MARKET_MAX })); }
  sendMarket(p) { p.send({ t: 'sshop', kind: 'shop', gold: p.story.gold | 0, x: 7350, y: 2360, l: this.marketList(p) }); }
  marketBuy(p, id) {
    const n = this.npc('yuki'), it = MARKET.find((m) => m.id === id);
    if (!p.alive || !n || !it || hyp(p.x - n.x, p.y - n.y) > 700) return;
    if (it.mount) {
      const S = p.story; S.mo = S.mo || [];
      if (S.mo.includes(it.mount)) { p.send({ t: 'note', m: 'Tu possèdes déjà cette monture.' }); return; }
      if ((S.gold | 0) < it.pr) { p.send({ t: 'note', m: "Pas assez d'or." }); return; }
      S.gold -= it.pr; S.mo.push(it.mount); S.mk = it.mount; p.dirty = true; p.urgent = true;
      p.send({ t: 'note', m: `Monture achetée : ${MOUNTS[it.mount].n} (-${it.pr} or). Touche N pour monter, touche U pour changer de monture.` });
      this.sendStory(p); this.sendMarket(p);
      return;
    }
    if ((p[it.col] | 0) >= MARKET_MAX) { p.send({ t: 'note', m: `Tu portes déjà ${MARKET_MAX} « ${it.n} ».` }); return; }
    if ((p.story.gold | 0) < it.pr) { p.send({ t: 'note', m: "Pas assez d'or." }); return; }
    p.story.gold -= it.pr; p[it.col] = (p[it.col] | 0) + 1; p.dirty = true; p.meDirty = true; p.urgent = true;
    p.send({ t: 'note', m: `Acheté : ${it.n} (-${it.pr} or)` });
    this.sendStory(p); this.sendMarket(p);
  }

  /** Trousse de secours (touche de soin) : soigne 40 % des PV. */
  usePotion(p) {
    if (!p.alive || p.potCd > 0) return;
    if ((p.potions | 0) <= 0) return p.send({ t: 'note', m: "Plus de trousse de secours ! Achètes-en à la boutique de Yuki." });
    if (p.hp >= p.maxHp) return;
    p.potions--; p.potCd = R.POTION.cd;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * R.POTION.pct);
    p.meDirty = true; p.dirty = true;
    this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y });
  }

  /** Objets de la boutique : adrénaline, blindage, ration (aucun niveau minimum en histoire). */
  useConsumable(p, id) {
    const c = R.CONSUMABLES[id];
    if (!c || !p.alive || id === 'drink' || (p.consCd[id] || 0) > 0) return;
    if ((p[c.col] | 0) <= 0) return p.send({ t: 'note', m: `Plus de « ${c.name} » ! Achètes-en à la boutique de Yuki.` });
    if (id === 'ration' && p.hp >= p.maxHp) return;
    p[c.col]--; p.consCd[id] = c.cd;
    if (id === 'adren') { p.rageT = c.dur; p.rageAtk = c.atk; this.emit({ e: 'sk', k: 'rage', id: p.id, x: p.x, y: p.y, a: p.aim, r: 90 }); }
    else if (id === 'plate') { p.shield = p.maxHp * c.pct; p.shieldT = c.dur; this.emit({ e: 'sk', k: 'barrier', id: p.id, x: p.x, y: p.y, a: p.aim, r: 70 }); }
    else if (id === 'ration') { p.regenT = c.dur; p.regenPct = c.regen; this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y }); }
    p.meDirty = true; p.dirty = true;
  }

  shopBuy(p, tier) {
    const n = this.npc('tetsu');
    tier = Number(tier) | 0;
    if (!p.alive || !n || hyp(p.x - n.x, p.y - n.y) > 700 || tier < 1 || tier > 3) return;
    const S = p.story, it = this.shopList(p).find((w) => w.k === tier);
    if (!it || it.own) return;
    if (it.lock) { p.send({ t: 'note', m: "Achète d'abord l'amélioration précédente." }); return; }
    if ((S.gold | 0) < it.pr) { p.send({ t: 'note', m: "Pas assez d'or pour cette amélioration." }); return; }
    S.gold -= it.pr; S.wt = tier; p.dirty = true; p.urgent = true;
    p.send({ t: 'note', m: `Arme améliorée : ${it.n}  (+${it.mu} % de dégâts, -${it.pr} or)` });
    this.sendStory(p); this.sendShop(p);
  }

  /** Portes des immeubles : marcher dessus fait entrer (forge, guilde) ; la porte de la salle fait ressortir. */
  /** Monture : le Kitsune apprivoisé (quête de Daigo). Touche de monture : monter / descendre. */
  ownedMounts(p) { const o = (p.story.mount | 0) ? ['kitsune'] : []; return o.concat(p.story.mo || []); }
  curMount(p) { const o = this.ownedMounts(p); return o.includes(p.story.mk) ? p.story.mk : (o[0] || 'kitsune'); }
  /** Change de monture (touche U) : passe à la suivante que tu possèdes. */
  cycleMount(p) {
    const o = this.ownedMounts(p);
    if (!p.alive || o.length < 2) { if (p.alive) p.send({ t: 'note', m: 'Tu n\'as qu\'une seule monture.' }); return; }
    p.story.mk = o[(o.indexOf(this.curMount(p)) + 1) % o.length];
    if (p.riding) p.rideKind = p.story.mk;
    p.dirty = true;
    p.send({ t: 'note', m: `Monture choisie : ${MOUNTS[p.story.mk].n}` });
  }

  toggleMount(p) {
    if (!p.alive || this.ownedMounts(p).length === 0) { if (p.alive) p.send({ t: 'note', m: "Tu n'as pas de monture : vaincs le Kitsune (quête de Daigo) ou achète-en une chez Yuki." }); return; }
    if (p.climb || p.air || p.sdT > 0) return;
    if (City.inRoom(p.x, p.y)) { p.send({ t: 'note', m: 'Pas de monture à l\'intérieur des bâtiments.' }); return; }
    p.riding = !p.riding;
    const mk = this.curMount(p);
    p.rideKind = mk;
    p.send({ t: 'note', m: p.riding ? `Tu montes : ${MOUNTS[mk].n} (+${Math.round((MOUNTS[mk].sp - 1) * 100)} % de vitesse).` : 'Tu descends de ta monture.' });
    this.emit({ e: 'tp', x: p.x, y: p.y, id: p.id });
  }

  /** Coffres secrets, sanctuaires, voyage rapide. */
  secrets(p) {
    const S = p.story; S.chests = S.chests || []; S.fts = S.fts || [];
    if (!p.alive || City.inRoom(p.x, p.y)) return;
    for (const c of CHESTS) {
      if (S.chests.includes(c.id) || hyp(p.x - c.x, p.y - c.y) > 110) continue;
      S.chests.push(c.id);
      const gold = Math.round((120 + Math.random() * 180) * (1 + (S.stage - 1) * 0.6)), xp = Math.round((30 + Math.random() * 30) * (1 + (S.stage - 1) * 0.5));
      S.gold = (S.gold | 0) + gold;
      let extra = '';
      if (Math.random() < 0.5) { p.potions = Math.min(MARKET_MAX, (p.potions | 0) + 1); extra = ' + 1 trousse de secours'; p.meDirty = true; }
      p.gainStoryXp(xp); p.dirty = true; p.urgent = true;
      this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y });
      p.send({ t: 'note', m: `Coffre secret ouvert ! +${gold} or, +${xp} XP${extra}  (${S.chests.length}/${CHESTS.length})` });
      this.sendStory(p);
    }
    for (const s of SHRINES) {
      if (S.fts.includes(s.id) || hyp(p.x - s.x, p.y - s.y) > 160) continue;
      S.fts.push(s.id); p.dirty = true; p.urgent = true;
      p.send({ t: 'note', m: `Sanctuaire activé : ${s.n}. Ouvre la carte (P) puis choisis-le (touches 1-9) pour t'y rendre.` });
      this.sendStory(p);
    }
  }

  fastTravel(p, i) {
    const S = p.story; i = i | 0;
    const sh = SHRINES[i];
    if (!p.alive || !sh || !(S.fts || []).includes(sh.id)) return;
    const danger = [...this.monsters.values()].some((m) => (m.target === p || !m.wild) && hyp(m.x - p.x, m.y - p.y) < 1500);
    if (danger || City.inRoom(p.x, p.y) || p.climb || p.air) { p.send({ t: 'note', m: 'Impossible de voyager pendant un combat ou à l\'intérieur.' }); return; }
    p.riding = false; p.x = sh.x + 60; p.y = sh.y; p.doorCd = 1.6;
    this.emit({ e: 'tp', x: p.x, y: p.y, id: p.id });
    p.send({ t: 'note', m: `Voyage rapide : ${sh.n}` });
    p.dirty = true;
  }

  doors(p, dt) {
    if (p.riding && (!p.alive || City.inRoom(p.x, p.y))) p.riding = false;
    p.doorCd = Math.max(0, (p.doorCd || 0) - dt);
    if (p.doorCd > 0 || !p.alive || p.climb || p.air) return;
    for (const d of City.DOORS) {
      if (hyp(p.x - d.x, p.y - d.y) < 110) {
        const r = City.ROOMS[d.id]; p.x = r.inn.x; p.y = r.inn.y; p.doorCd = 1.6; p.send({ t: 'note', m: r.name });
        this.emit({ e: 'tp', x: p.x, y: p.y, id: p.id });
        return;
      }
    }
    for (const d of City.DOORS) {
      const r = City.ROOMS[d.id];
      if (hyp(p.x - r.exit.x, p.y - r.exit.y) < 100) { p.x = d.back.x; p.y = d.back.y; p.doorCd = 1.6; this.emit({ e: 'tp', x: p.x, y: p.y, id: p.id }); return; }
    }
  }

  // ---------------------------------------------------------------
  //  MONDE OUVERT : campements, tanières, lieux à découvrir, brèches d'ombre et suivi « exploration libre »
  // ---------------------------------------------------------------
  resetWild() { this.camps = null; this.ev = null; this.evT = 90; }

  /** Un ennemi des terres sauvages : il ne voit pas loin et ne s'éloigne pas de son territoire. */
  spawnWild(type, lvl, x, y, camp) {
    const m = this.spawnMonster(type, lvl, x, y);
    m.wild = true; m.camp = camp;
    m.d = { ...m.d, aggro: Math.min(m.d.aggro, camp && camp.lair ? 700 : 620) };
    return m;
  }

  updateWild(dt) {
    if (!this.camps) this.camps = City.CAMPS.map((c) => ({ ...c, up: false, k: 0, n: 0, t: 0 }));
    this.wildT = (this.wildT || 0) - dt;
    for (const c of this.camps) if (c.t > 0) c.t -= dt;
    this.updateRift(dt);
    if (this.wildT > 0) return;
    this.wildT = 0.5;
    const ps = [...this.players.values()].filter((p) => p.alive && p.story && p.story.cls);
    for (const c of this.camps) {
      let near = 1e9, who = null;
      for (const p of ps) { const d = hyp(p.x - c.x, p.y - c.y); if (d < near) { near = d; who = p; } }
      if (!c.up) {
        if (near > 1650 || c.t > 0) continue;
        c.up = true; c.k = 0; c.n = 0;
        const total = c.l.reduce((a, [, q]) => a + q, 0);
        const lv = Math.max(c.lv, Math.floor((who.story.lvl | 0) * 0.5));   // jamais ridicule, même pour un héros très avancé
        for (const [type, q] of c.l) for (let i = 0; i < q; i++) {
          let x = c.x, y = c.y;
          if (!c.lair) for (let tr = 0; tr < 12; tr++) {
            const a = (c.n / total) * TAU + rnd(-0.5, 0.5), d = rnd(110, 260);
            x = c.x + Math.cos(a) * d; y = c.y + Math.sin(a) * d;
            if (City.walkAt(x, y)) break;
            x = c.x; y = c.y;
          }
          this.spawnWild(type, lv, x, y, c); c.n++;
        }
        continue;
      }
      if (c.k >= c.n) {   // campement nettoyé : il se repeuple plus tard
        c.up = false; c.t = c.lair ? 480 : 200;
        if (c.lair) this.lairDone(c);
        continue;
      }
      let alive = false;
      for (const m of this.monsters.values()) if (m.camp === c) { m.age = Math.min(m.age, 10); alive = true; if (c.lair && m.target && this.boss !== m && !c.seen) this.lairIntro(c, m); }
      if (near > 2600 || !alive) {
        for (const m of [...this.monsters.values()]) if (m.camp === c) { if (this.boss === m) this.boss = null; m.dead = true; this.monsters.delete(m.id); }
        c.up = false; c.seen = false;
      }
    }
    for (const p of ps) this.discover(p);
  }

  /** Le maître d'une tanière te remarque : barre de boss et annonce. */
  lairIntro(c, m) {
    if (this.boss && !this.boss.wild && this.monsters.has(this.boss.id)) return;   // un Gardien de l'histoire est déjà là : il garde la barre de boss
    c.seen = true;
    this.boss = m;
    this.emit({ e: 'wave', x: m.x, y: m.y, n: 1, boss: 1, nm: m.d.name, ph: m.d.phases ? m.d.phases.map((ph) => ph.at) : undefined });
  }

  lairDone(c) {
    c.seen = false;
    const z = City.ZONES.find((q) => q.id === c.lair);
    for (const p of this.players.values()) {
      if (hyp(p.x - c.x, p.y - c.y) > 1800) continue;
      const S = p.story; S.lairs = S.lairs || {};
      const first = !S.lairs[c.lair];
      S.lairs[c.lair] = (S.lairs[c.lair] | 0) + 1;
      const gold = Math.round((first ? 260 : 110) + c.lv * (first ? 26 : 12)), xp = Math.round((first ? 120 : 45) + c.lv * (first ? 22 : 9)), tp = first ? 4 : 0;
      S.gold = (S.gold | 0) + gold; S.bonusTp = Math.min(120, (S.bonusTp | 0) + tp);
      const lv = p.gainStoryXp(xp);
      p.potions = Math.min(MARKET_MAX, (p.potions | 0) + 1); p.meDirty = true;
      p.send({ t: 'qdone2', title: z.n, hd: first ? 'TANIÈRE CONQUISE' : 'TANIÈRE VIDÉE', xp, tp, gold });
      if (first && City.ZONES.every((q) => !q.lair || S.lairs[q.id])) {
        S.titles = [...new Set([...(S.titles || []), 'Maître des terres sauvages'])]; S.title = 'Maître des terres sauvages';
        p.send({ t: 'note', m: 'Nouveau titre : « Maître des terres sauvages » ! Les 5 tanières sont tombées.' });
      }
      if (lv) this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
      p.dirty = true; p.urgent = true;
      this.sendStory(p);
    }
    this.emit({ e: 'victory', x: c.x, y: c.y });
  }

  /** Nouveau lieu ou changement de région. */
  discover(p) {
    const S = p.story; S.zd = S.zd || [];
    const rg = City.regionAt(p.x, p.y);
    if (rg !== (p.rgPrev || '')) {
      p.rgPrev = rg;
      if (rg) p.send({ t: 'zone', n: City.REGIONS[rg], d: rg === 'mont' ? 'Région montagneuse, niveaux 3 à 20' : 'Région boisée, niveaux 2 à 9', new: 0 });
    }
    if (!rg) return;
    for (const z of City.ZONES) {
      if (S.zd.includes(z.id) || hyp(p.x - z.x, p.y - z.y) > (z.lair ? z.r + 700 : z.r * 0.95)) continue;   // tanière : annoncée dès le couloir, avant le combat
      S.zd.push(z.id);
      const xp = 30 + z.lv * 9;
      const lv = p.gainStoryXp(xp);
      p.send({ t: 'zone', n: z.n, d: z.d, new: 1, xp, lv: z.lv, hard: z.lv > (S.lvl | 0) + 3 ? 1 : 0, c: S.zd.length, t2: City.ZONES.length });
      if (lv) this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
      if (S.zd.length === City.ZONES.length) {
        S.bonusTp = Math.min(120, (S.bonusTp | 0) + 5);
        S.titles = [...new Set([...(S.titles || []), 'Explorateur'])]; S.title = 'Explorateur';
        p.send({ t: 'note', m: 'Tous les lieux sont découverts ! Nouveau titre « Explorateur » et +5 points de stats.' });
      }
      p.dirty = true; p.urgent = true;
      this.sendStory(p);
    }
  }

  /** Brèches d'ombre : de temps en temps, une faille s'ouvre près du héros. La refermer rapporte une récompense. */
  updateRift(dt) {
    const o = this.owner;
    if (!o || !o.story || !o.story.cls || !this.players.has(o.id)) return;
    const E = this.ev;
    if (!E) {
      this.evT = (this.evT === undefined ? 90 : this.evT) - dt;
      if (this.evT > 0) return;
      this.evT = 20;
      if (!o.alive || o.talkT > 0 || City.inRoom(o.x, o.y) || this.foesLeft() > 0 || (this.boss && this.monsters.has(this.boss.id))) return;
      for (let i = 0; i < 24; i++) {
        const a = rnd(0, TAU), d = rnd(650, 1100), x = Math.round(o.x + Math.cos(a) * d), y = Math.round(o.y + Math.sin(a) * d);
        if (![[0, 0], [170, 0], [-170, 0], [0, 170], [0, -170]].every(([u, v]) => City.walkAt(x + u, y + v)) || this.roofTopAt(x, y) >= 0) continue;
        if (City.CAMPS.some((c) => hyp(c.x - x, c.y - y) < (c.lair ? 1000 : 450))) continue;
        this.ev = { x, y, t: 150, up: false, w: 0, camp: { k: 0, n: 0 } };
        for (const p of this.players.values()) p.send({ t: 'note', m: 'Une brèche d\'ombre s\'ouvre près de toi ! Referme-la avant qu\'elle ne disparaisse.' });
        this.sendStoryAll();
        return;
      }
      return;
    }
    E.t -= dt;
    if (!E.up) {
      if (E.t <= 0) { this.ev = null; this.evT = rnd(120, 200); this.sendStoryAll(); return; }
      let close = false;
      for (const p of this.players.values()) if (p.alive && hyp(p.x - E.x, p.y - E.y) < 480) close = true;
      if (!close) return;
      E.up = true; E.t = 120;
    }
    if (E.t <= 0) {
      for (const m of [...this.monsters.values()]) if (m.camp === E.camp) { m.dead = true; this.monsters.delete(m.id); }
      for (const p of this.players.values()) p.send({ t: 'note', m: 'La brèche s\'est refermée toute seule...' });
      this.ev = null; this.evT = rnd(120, 200); this.sendStoryAll(); return;
    }
    for (const m of this.monsters.values()) if (m.camp === E.camp) m.age = Math.min(m.age, 10);
    if (E.camp.k < E.camp.n) return;
    if (E.w < 2) {
      E.w++;
      const lv = Math.max(1, Math.round((o.story.lvl | 0) * 0.85)), set = lv < 4 ? ['s_grunt', 's_grunt', 's_grunt', 's_dodger'] : lv < 10 ? ['s_grunt', 's_dodger', 's_archer', 's_assassin'] : ['s_onryo', 's_dodger', 's_mage', 's_assassin'];
      const n = 3 + E.w;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, x = E.x + Math.cos(a) * 130, y = E.y + Math.sin(a) * 130;
        const m = this.spawnWild(set[i % set.length], lv, x, y, E.camp);
        m.rift = true; m.target = this.nearestAlive(E.x, E.y); E.camp.n++;
      }
      this.emit({ e: 'wave', x: E.x, y: E.y, n: E.w, boss: 0, nm: '' });
      this.sendStoryAll();
      return;
    }
    for (const p of this.players.values()) {   // brèche refermée
      if (hyp(p.x - E.x, p.y - E.y) > 1800) continue;
      const S = p.story, xp = 40 + (S.lvl | 0) * 9, gold = 60 + (S.lvl | 0) * 8, tp = Math.random() < 0.34 ? 1 : 0;
      S.gold = (S.gold | 0) + gold; S.bonusTp = Math.min(120, (S.bonusTp | 0) + tp);
      const up = p.gainStoryXp(xp);
      p.send({ t: 'qdone2', title: 'Brèche d\'ombre', hd: 'BRÈCHE REFERMÉE', xp, tp, gold });
      if (up) this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
      p.dirty = true;
    }
    this.emit({ e: 'victory', x: E.x, y: E.y });
    this.ev = null; this.evT = rnd(150, 240);
    this.sendStoryAll();
  }

  /** Suivi affiché en haut à gauche : l'histoire, ou l'exploration (choisie par le joueur, ou automatique dans les terres sauvages). */
  explore(p) {
    const S = p.story, zd = S.zd || [], lairs = S.lairs || {}, rg = City.regionAt(p.x, p.y);
    const evn = this.ev ? this.ev.camp.n - this.ev.camp.k : 0;
    const lz = (this.camps || []).filter((c) => c.lair && c.t > 0).map((c) => c.lair);   // tanières vides pour l'instant
    const free = S.free === 1 || (S.free === undefined && !!rg && this.q.state !== 'active');
    if (!free) return { free, evn, lz };
    const nL = City.ZONES.filter((z) => z.lair).length, dL = City.ZONES.filter((z) => z.lair && lairs[z.id]).length;
    const near = (l) => l.reduce((b, z) => { const d = hyp(z.x - p.x, z.y - p.y); return !b || d < b.d ? { z, d } : b; }, null);
    const chap = `Exploration libre  -  lieux ${zd.length}/${City.ZONES.length}, tanières ${dL}/${nL}`;
    if (this.ev) return { free, evn, lz, chap, qt: 'Brèche d\'ombre', qo: this.ev.up ? `Élimine les ennemis (${evn})` : 'Approche-toi pour la refermer', qx: this.ev.x, qy: this.ev.y, qr: 200 };
    // d'abord la tanière déjà trouvée et à ton niveau, sinon le prochain lieu inconnu accessible
    const lv = S.lvl | 0;
    const la = near(City.ZONES.filter((z) => z.lair && zd.includes(z.id) && !lairs[z.id] && z.lv <= lv + 2));
    const un = near(City.ZONES.filter((z) => !zd.includes(z.id) && z.lv <= lv + 3)) || near(City.ZONES.filter((z) => !zd.includes(z.id)));
    const t = la && (!un || la.d < 2500) ? { z: la.z, qt: la.z.n, qo: `Vaincre le maître des lieux (niveau ${la.z.lv})` } : un ? { z: un.z, qt: 'Lieu inconnu', qo: `${City.REGIONS[un.z.g]}, niveau conseillé ${un.z.lv}` } : null;
    if (t) return { free, evn, lz, chap, qt: t.qt, qo: t.qo, qx: t.z.x, qy: t.z.y, qr: t.z.r };
    const rl = near(City.ZONES.filter((z) => z.lair && !lz.includes(z.id)));
    if (rl) return { free, evn, lz, chap, qt: rl.z.n, qo: 'La tanière est de nouveau occupée', qx: rl.z.x, qy: rl.z.y, qr: rl.z.r };
    return { free, evn, lz, chap, qt: 'Les terres sont calmes', qo: 'Promène-toi, une brèche finira par s\'ouvrir', qx: p.x, qy: p.y, qr: 100 };
  }

  toggleFree(p) {
    const now = this.explore(p).free;
    p.story.free = now ? 0 : 1; p.dirty = true;
    p.send({ t: 'note', m: now ? 'Suivi : histoire principale.' : 'Suivi : exploration libre. L\'histoire t\'attend, reprends-la quand tu veux.' });
    this.sendStory(p);
  }

  /** Les monstres des terres sauvages restent dans les sentiers et rentrent chez eux si on s'enfuit. */
  updateMonster(m, dt) {
    if (!m.wild) return super.updateMonster(m, dt);
    const ox = m.x, oy = m.y;
    if (m.goHome) {
      m.target = null; m.state = 'idle'; m.dash = null;
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
      m.ang = Math.atan2(m.hy - m.y, m.hx - m.x);
      this.moveMonster(m, m.hx, m.hy, 1.2, dt);
      m.homeT = (m.homeT || 0) + dt;
      if (m.homeT > 8) { m.x = m.hx; m.y = m.hy; }
      if (hyp(m.x - m.hx, m.y - m.hy) < 60) { m.goHome = false; m.homeT = 0; }
    } else {
      if (!m.target && m.hp < (m.hpSeen === undefined ? m.maxHp : m.hpSeen)) m.target = this.nearestAlive(m.x, m.y);   // touché de loin : il réagit
      super.updateMonster(m, dt);
      if (!m.rift && hyp(m.x - m.hx, m.y - m.hy) > (m.camp && m.camp.lair ? 1150 : 1050)) { m.goHome = true; if (this.boss === m) { this.boss = null; m.camp.seen = false; } }
    }
    m.hpSeen = m.hp;
    // murs de la montagne : on glisse le long
    if (!City.walkAt(m.x, m.y) && City.walkAt(ox, oy)) {
      if (City.walkAt(m.x, oy)) m.y = oy; else if (City.walkAt(ox, m.y)) m.x = ox; else { m.x = ox; m.y = oy; }
      m.kx = 0; m.ky = 0;
    }
  }

  tick(dt) {
    // ralenti des ennemis (esquive parfaite / ultime)
    if (this.slowT > 0) { this.slowT -= dt; this.monsterTimeScale = R.STORY.slowFactor; } else this.monsterTimeScale = 1;
    for (const q of this.players.values()) {
      if (q.talkT > 0) { q.talkT -= dt; q.invuln = Math.max(q.invuln || 0, 0.3); this.monsterTimeScale = 0; }
    }
    for (const p of this.players.values()) {
      p.mCd = Math.max(0, (p.mCd || 0) - dt);
      p.sdCd = Math.max(0, (p.sdCd || 0) - dt);
      this.doors(p, dt);
      this.secrets(p);
      this.whispers(p);
      if (p.climb) { p.input.mx = 0; p.input.my = 0; }
      if (p.pdT > 0) p.pdT -= dt;
      if (p.mBuf && p.mCd <= 0 && p.alive) this.melee(p, p.mBuf === 'h');
      if (p.ultT > 0) { p.ultT -= dt; if (p.ultT <= 0 && p.alive) this.ultimateHit(p); }
    }
    this.updatePhases(dt);
    this.updateBlasts(dt);
    super.tick(dt);
    this.updateMission(dt);
    this.updateWild(dt);
    this.sendT = (this.sendT || 0) - dt;
    if (this.sendT <= 0) { this.sendT = 1.0; for (const q of this.players.values()) { this.sendStory(q); this.trackSave(q); } }
  }

  /** Près de la Porte de l'Ombre, une voix murmure (une fois par étape de l'histoire). */
  whispers(p) {
    if (!p.alive || !p.story || hyp(p.x - City.GATE.x, p.y - City.GATE.y) > 1800) return;
    const key = (p.story.stage | 0) + ':' + (p.story.mi | 0);
    if (p.whisKey === key) return;
    p.whisKey = key;
    const w = City.whisper(p.story.stage | 0, p.story.mi | 0);
    if (w) p.send({ t: 'note', m: w });
  }

  /** Retient la position et la mission en cours pour la sauvegarde (enregistrées par l'enregistrement automatique). */
  trackSave(p) {
    const S = p.story;
    if (!S.cls) return;
    if (p.alive && (p.h || 0) < 1) {   // jamais la position d'un toit : on reprendrait dans la maison
      const pos = { x: Math.round(p.x), y: Math.round(p.y) };
      if (!S.pos || Math.hypot(S.pos.x - pos.x, S.pos.y - pos.y) > 120) { S.pos = pos; p.dirty = true; }
    }
    const qs = this.q.state === 'active' ? { mi: S.mi | 0, state: 'active', gi: this.q.gi | 0, ...(this.side ? { sq: this.side.id } : {}) } : null;
    if (JSON.stringify(S.qs || null) !== JSON.stringify(qs)) { S.qs = qs; p.dirty = true; p.urgent = true; }
  }

  /** Données en plus dans l'instantané : jauge d'ultime, contre-attaque, combo. */
  decorateSnap(p, snap) {
    snap.you.ult = Math.floor(p.ult || 0);
    snap.you.pd = p.pdT > 0 ? Math.round(p.pdT * 10) / 10 : 0;
    snap.you.ms = p.mStep;
    snap.you.sl = this.slowT > 0 ? 1 : 0;
    snap.you.sd = Math.round((p.sdCd || 0) * 10) / 10;
  }
}

module.exports = { StoryWorld };
