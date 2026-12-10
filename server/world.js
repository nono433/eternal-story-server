'use strict';
// ============================================================
//  LE MONDE : simulation autoritaire de l'arène.
//  Le serveur décide de tout (déplacements, dégâts, butin).
//  Les clients envoient seulement leurs touches.
// ============================================================
const R = require('./rules');
const Social = require('./social');
const Trade = require('./trade');
const C = require('./config');
const Terrain = require('./terrain');
const Obstacles = require('./obstacles');
const Items = require('./items');
const Quests = require('./quests');

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const hyp = Math.hypot;
const WEAPON_IDX = R.WEAPON_IDS;
const MONSTER_KEYS = Object.keys(R.MONSTERS);

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

/** Distance d'un point (px,py) au segment [(ax,ay),(bx,by)]. */
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

class World {
  constructor(mode = 'pve') {
    this.mode = mode === 'pvp' ? 'pvp' : 'pve';   // pve : arène des monstres · pvp : arène des joueurs
    this.R = this.mode === 'pvp' ? C.ARENA_RADIUS : C.PVE_RADIUS;   // la plaine des monstres est bien plus grande
    this.obs = Obstacles.build(this.mode);         // colonnes, arbres, rochers… (bloquent joueurs et tirs)
    this.hasTerrain = this.mode === 'pvp';         // étages et rampes seulement en PvP
    this.players = new Map();   // id compte -> Player
    this.monsters = new Map();  // id -> monstre
    this.projectiles = [];
    this.zones = [];            // impacts différés (météores des joueurs)
    this.events = [];           // effets visuels de ce tick
    this.nextId = 1;
    this.time = 0;
    this.tickNo = 0;
    this.boss = null;
    this.bossT = C.BOSS_FIRST_DELAY;
    this.bossRotation = 0;
    this.zoneBossAt = {};       // id du boss de zone -> temps de réapparition
    this.spawnT = 0;
    this.spawnIdx = 0;
    this.cleanT = 0;
    this.pvpLast = new Map();   // "tueur:victime" -> temps (anti-farm)
    this.saveT = 0;
  }

  // ---------------------------------------------------------------
  //  Gestion des joueurs
  // ---------------------------------------------------------------
  addPlayer(p) {
    p.world = this;
    this.players.set(p.id, p);
    p.knownPl = new Set();
    this.respawn(p, true);
  }
  removePlayer(p) {
    try { Social.leave(p, () => [...this.players.values()]); Trade.cancelFor(p, () => [...this.players.values()]); } catch (e) { console.error(e); }
    this.players.delete(p.id);
    try { p.save(); } catch (e) { console.error('Erreur de sauvegarde', e); }
  }
  broadcast(msg) { for (const p of this.players.values()) p.send(msg); }
  system(text) { this.broadcast({ t: 'chat', n: '', m: text, sys: 1 }); }
  emit(ev) { this.events.push(ev); }

  respawn(p, first) {
    const a = rnd(0, TAU), d = rnd(30, C.SAFE_RADIUS * 0.6);
    p.x = Math.cos(a) * d; p.y = Math.sin(a) * d;
    p.alive = true;
    p.hp = first ? p.maxHp : Math.ceil(p.maxHp * 0.5);   // on revient à moitié de vie après une mort
    p.energy = first ? p.maxEnergy : Math.ceil(p.maxEnergy * 0.5);
    p.invuln = first ? 3 : 2;
    p.dashT = 0; p.slowT = 0; p.rageT = 0;
    this.resetSkillState(p);
    p.input.atk = false;
    p.reloadT = 0; p.ammo = p.wst.mag; p.bloom = 0; this.sendAmmo(p);
    if (!first) p.send({ t: 'respawn' });
  }

  groundAt(x, y) { return this.hasTerrain ? Terrain.heightAt(x, y) : 0; }

  /** Hauteur du joueur (saut, escalade : surchargé par le mode histoire). */
  vertical(p, dt) { p.h = this.groundAt(p.x, p.y); }

  // Un obstacle fixe bloque le pas, sauf si on s'en éloigne (pour ne jamais rester coincé dedans).
  hitsObstacle(p, x, y) {
    const pr = p.r || 18;
    for (const o of this.obs) {
      const R2 = (o.r + pr) * (o.r + pr);
      const dx = x - o.x, dy = y - o.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const ox = p.x - o.x, oy = p.y - o.y; if (d2 < ox * ox + oy * oy) return true; }
    }
    return false;
  }

  // Déplace p vers (nx, ny) : falaises et obstacles bloquent, on glisse le long du mur.
  walk(p, nx, ny) {
    const h0 = p.h || 0, ter = this.hasTerrain;
    const ok = (x, y) => (!ter || Terrain.heightAt(x, y) - h0 <= Terrain.STEP) && !this.hitsObstacle(p, x, y);
    if (ok(nx, ny)) { p.x = nx; p.y = ny; }
    else if (ok(nx, p.y)) p.x = nx;
    else if (ok(p.x, ny)) p.y = ny;
  }

  // Déplacement instantané (translation, charge) : on avance par petits pas et on s'arrête devant un mur.
  walkLine(p, nx, ny) {
    const sx = p.x, sy = p.y, n = 12;
    for (let i = 1; i <= n; i++) {
      const bx = p.x, by = p.y;
      this.walk(p, sx + (nx - sx) * i / n, sy + (ny - sy) * i / n);
      if (p.x === bx && p.y === by) break;
    }
    if (this.mode !== 'story') p.h = this.groundAt(p.x, p.y);   // en histoire la hauteur vient du saut / des toits
  }

  inSafe(e) { return e.x * e.x + e.y * e.y < C.SAFE_RADIUS * C.SAFE_RADIUS; }

  // ---------------------------------------------------------------
  //  Entrées des joueurs (validées : on ne fait jamais confiance au client)
  // ---------------------------------------------------------------
  setInput(p, m) {
    let mx = Number(m.mx), my = Number(m.my), aim = Number(m.aim);
    if (!Number.isFinite(mx)) mx = 0;
    if (!Number.isFinite(my)) my = 0;
    mx = clamp(mx, -1, 1); my = clamp(my, -1, 1);
    const l = hyp(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    p.input.mx = mx; p.input.my = my;
    if (Number.isFinite(aim)) p.aim = Math.atan2(Math.sin(aim), Math.cos(aim));   // ramène l'angle dans [-π, π] (un clamp faussait la direction après un tour complet)
    const pit = Number(m.pit);
    if (Number.isFinite(pit)) p.pitch = clamp(pit, -1.2, 1.2);
    if (p.cheats && p.cheats.aim) {          // triche admin : visée automatique sur la cible la plus proche
      let best = null, bd = 2200;
      for (const t of this.targetsFor(p)) {
        if (t.hp <= 0 || t.dead) continue;
        const d = hyp(t.x - p.x, t.y - p.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (best) p.aim = Math.atan2(best.y - p.y, best.x - p.x);
    }
    // cible sous le viseur, vue par le client (validée plus tard au moment du tir)
    const tg = Number(m.tg);
    if (Number.isFinite(tg) && tg > 0 && (m.tk === 'm' || m.tk === 'p')) { p.tgId = tg; p.tgKind = m.tk; p.tgAt = Date.now(); }
    else { p.tgId = 0; p.tgKind = ''; }
    p.input.atk = m.atk === true || m.atk === 1;
    p.input.jmp = m.jmp === true || m.jmp === 1;
  }

  attOf(p) {
    const rage = (p.rageT > 0 ? p.rageAtk : 0) + (p.warT > 0 ? p.warAtk : 0);
    return { atk: p.st.atk * (1 + rage), crit: p.st.crit, cdmg: p.st.cdmg, execute: p.st.sp.execute, lifesteal: p.st.sp.lifesteal, src: p };
  }

  /** Remet à zéro parade / combo / charge / étourdissement (mort, réapparition). */
  resetSkillState(p) {
    p.parryT = 0; p.parryCd = 0; p.riposteT = 0;
    p.combo = 0; p.streak = 0; p.comboT = 0;
    p.charging = false; p.chargeT = 0; p.chargeHold = 0; p.chargeCd = 0;
    p.stunT = 0;
    p.warT = 0; p.warRed = 0; p.warAtk = 0; p.shield = 0; p.shieldT = 0; p.regenT = 0;
  }
  cancelCharge(p) { p.charging = false; p.chargeT = 0; p.chargeHold = 0; }
  /** Un joueur peut-il agir (attaquer, lancer un sort, esquiver...) ? */
  canAct(p) { return p.alive && p.stunT <= 0; }

  targetsFor(src) {
    const out = [];
    if (src.isPlayer) {
      for (const m of this.monsters.values()) if (!m.dead) out.push(m);
      if (this.mode === 'pvp') for (const q of this.players.values()) if (q !== src && q.alive) out.push(q);
    } else {
      for (const q of this.players.values()) if (q.alive) out.push(q);
    }
    return out;
  }

  inCone(ox, oy, ang, range, arc, t) {
    const dx = t.x - ox, dy = t.y - oy;
    const d = hyp(dx, dy);
    if (d > range + t.r) return false;
    if (d < t.r + 6) return true;
    const half = (arc * Math.PI) / 360 + Math.asin(Math.min(1, t.r / d));
    return Math.abs(angDiff(Math.atan2(dy, dx), ang)) <= half;
  }

  // ---------------------------------------------------------------
  //  Dégâts
  // ---------------------------------------------------------------
  damage(src, att, tgt, mult, o = {}) {
    if (tgt.dead || tgt.hp <= 0) return 0;
    const tp = tgt.isPlayer === true;
    if (this.mode === 'story' && !o.proj && src && Math.abs((src.h || 0) - (tgt.h || 0)) > 120) return 0;   // histoire : pas de corps à corps entre le sol et un toit
    if (tp) {
      if (!tgt.alive || this.inSafe(tgt)) return 0;
      if (!o.proj && src.isPlayer && Math.abs((src.h || 0) - (tgt.h || 0)) > 120) return 0;   // corps à corps : pas à travers un étage
      if (tgt.invuln > 0) {
        if (tgt.dodgeT > 0) {
          this.emit({ e: 'dodge', x: tgt.x, y: tgt.y, id: tgt.id });
          if (this.onDodged) this.onDodged(tgt, src, o);   // mode histoire : esquive parfaite
        }
        return 0;
      }
      if (src.isPlayer && (src === tgt || this.mode !== 'pvp')) return 0;
      if (o.parry && tgt.parryT > 0 && this.tryParry(src, tgt, o)) return 0;
    }
    if (!tp && tgt.phaseInvuln > 0) return 0;     // boss qui change de phase : intouchable un court instant
    let raw = att.atk * mult * rnd(0.92, 1.08);
    // mécanique propre à l'arme (coups de base d'un joueur)
    const wp = src.isPlayer && o.basic ? R.WEAPONS[src.st && src.st.weapon] : null;
    let critP = att.crit;
    if (wp) {
      if (wp.critBonus) critP += wp.critBonus;
      const d0 = hyp(tgt.x - src.x, tgt.y - src.y);
      if (wp.nearDist && d0 <= wp.nearDist) raw *= wp.nearMult;
      if (wp.farDist && d0 >= wp.farDist) raw *= wp.farMult;
    }
    const crit = Math.random() * 100 < critP;
    if (crit) raw *= att.cdmg / 100;
    const red = Math.max(att.atk / (att.atk + 0.7 * tgt.def), 0.08);
    let dmg = raw * red;
    if (tp && src.isPlayer) dmg *= C.PVP_DAMAGE_MULT;
    if (src.isPlayer && att.execute && tgt.hp < tgt.maxHp * 0.3) dmg *= 1 + att.execute / 100;
    // passifs de classe et effets de compétence
    if (tp) {
      if (tgt.pas.dmgTaken) dmg *= tgt.pas.dmgTaken;      // Guerrier : Peau de fer
      if (tgt.element === 'terre') { const es = R.elementStats('terre', tgt.elRanks.terre); dmg *= es.dmgTaken; if (es.reflect && src.isMonster && src.hp > 0) tgt._reflect = (tgt._reflect || 0) + dmg * es.reflect; }   // élément Terre
      if (tgt.warT > 0) dmg *= 1 - tgt.warRed;                           // Cri de guerre
    }
    if (src.isPlayer) {
      const pa = src.pas;
      if (pa.farDmg > 1 && hyp(tgt.x - src.x, tgt.y - src.y) > pa.farDist) dmg *= pa.farDmg; // Archer : Œil d'aigle · arbre : Tireur d'élite
      if (pa.dmgPct) dmg *= 1 + pa.dmgPct;                                                  // arbre : Tir soutenu
    }
    let kind = o.k | 0;
    if (!tp && tgt.stunT > 0) { dmg *= R.PARRY.stunDmg; if (!kind) kind = 4; }
    dmg = Math.max(1, Math.floor(dmg));
    const res = this.applyDamage(src, tgt, dmg, crit, { ...o, k: kind }, att);
    if (tp && tgt._reflect) {                      // élément Blindé (rang 25+) : une part des dégâts revient à l'attaquant
      const rf = Math.floor(tgt._reflect); tgt._reflect = 0;
      if (rf > 0 && src.isMonster && src.hp > 0 && !src.dead) this.applyDamage(tgt, src, rf, false, { noElem: true }, this.attOf(tgt));
    }
    if (res && src.isPlayer && src.element && !tp && !o.noElem) this.applyElement(src, tgt, res, att);
    if (res && wp && !tp) {
      if (wp.energyHit) { src.energy = Math.min(src.maxEnergy, src.energy + wp.energyHit); src.meDirty = true; }
      if (wp.finStun && o.k === 1 && tgt.hp > 0 && tgt.isMonster) this.stunMonster(tgt, wp.finStun);
    }
    return res;
  }

  // ---------------------------------------------------------------
  //  Parade, étourdissement, combo, charge
  // ---------------------------------------------------------------
  /** Le joueur `tgt` est en garde : tente de parer un coup venant de `src`. Renvoie true si le coup est annulé. */
  tryParry(src, tgt, o) {
    const from = o.proj || src;
    // un projectile rapide peut déjà avoir dépassé la cible pendant le tick : on prend la direction d'où il ARRIVE
    const toward = o.proj ? o.proj.a + Math.PI : Math.atan2(from.y - tgt.y, from.x - tgt.x);
    if (Math.abs(angDiff(toward, tgt.aim)) > (R.PARRY.arc * Math.PI) / 360) return false; // coup dans le dos : pas de parade
    const P = R.PARRY;
    tgt.parryT = 0;
    tgt.parryCd = P.successCd;
    tgt.invuln = Math.max(tgt.invuln, P.grace);
    tgt.energy = Math.min(tgt.maxEnergy, tgt.energy + P.energy);
    tgt.riposteT = P.riposte;
    tgt.parries++;
    if (src && src.isMonster) Quests.progress(tgt, 'parry');
    tgt.dirty = true; tgt.meDirty = true;
    let reflected = 0;
    if (o.proj) {
      // le projectile repart vers son tireur
      reflected = 1;
      const a = src && src.x !== undefined ? Math.atan2(src.y - tgt.y, src.x - tgt.x) : o.proj.a + Math.PI;
      const pr = o.proj;
      this.spawnProjectile(tgt, this.attOf(tgt), {
        a, speed: Math.max(620, pr.speed) * 1.1, range: 820, r: pr.r, aoe: pr.aoe || 0, mult: P.reflectMult, pr: pr.pr, parry: false,
      });
    } else if (src.isMonster) {
      this.stunMonster(src, src.d.tier === 'boss' ? P.stun.boss : src.d.tier === 'elite' ? P.stun.elite : P.stun.normal);
    } else if (src.isPlayer) {
      this.stunPlayer(src, P.stun.player);
    }
    this.emit({ e: 'parry', id: tgt.id, x: tgt.x, y: tgt.y, a: toward, rf: reflected });
    return true;
  }

  stunMonster(m, dur) {
    if (m.dead) return;
    if (m.d.tier === 'boss') {
      if (m.stunImm > 0) return;
      m.stunImm = dur + R.PARRY.bossImmunity;
    }
    m.stunT = Math.max(m.stunT, dur);
    m.state = 'idle'; m.dash = null; m.zones = null; m.cur = null;
    this.emit({ e: 'stun', x: m.x, y: m.y, id: m.id, m: 1, d: dur, r: m.r });
  }

  stunPlayer(p, dur) {
    if (!p.alive) return;
    p.stunT = Math.max(p.stunT, dur);
    p.parryT = 0;
    this.cancelCharge(p);
    this.emit({ e: 'stun', x: p.x, y: p.y, id: p.id, m: 0, d: dur, r: p.r });
  }

  /** Chaque coup réussi (attaque normale ou chargée) allonge la série. */
  registerHit(p) {
    p.streak++;
    if (p.streak > p.bestCombo) { p.bestCombo = p.streak; p.dirty = true; }
    Quests.progress(p, 'combo', p.streak);
    p.comboT = Math.max(p.comboT, R.COMBO.grace);
  }

  /** Touche « Parade ». */
  parry(p) {
    if (p.level < R.ABILITY_UNLOCK.parry) return p.send({ t: 'note', m: `La parade se débloque au niveau ${R.ABILITY_UNLOCK.parry}.` });
    if (!this.canAct(p) || p.parryCd > 0 || p.dashT > 0 || p.energy < R.PARRY.cost) return;
    this.cancelCharge(p);
    p.energy -= R.PARRY.cost;
    p.parryT = R.PARRY.window * (p.pas.parryWindow || 1);
    p.parryCd = R.PARRY.cd;
    this.emit({ e: 'guard', id: p.id, x: p.x, y: p.y, a: p.aim });
  }

  /** Touche « Charge » : on = début de la charge, off = relâchement (l'attaque part). */
  charge(p, on) {
    if (!on) return this.releaseCharge(p);
    if (p.level < R.ABILITY_UNLOCK.charge) return p.send({ t: 'note', m: `L'attaque chargée se débloque au niveau ${R.ABILITY_UNLOCK.charge}.` });
    if (p.charging || !this.canAct(p) || p.chargeCd > 0 || p.parryT > 0 || p.dashT > 0 || this.inSafe(p)) return;
    if (p.energy < R.CHARGE.cost) return p.send({ t: 'note', m: "Pas assez d'énergie pour charger." });
    p.charging = true; p.chargeT = 0; p.chargeHold = 0;
  }

  releaseCharge(p) {
    if (!p.charging) return;
    const K = R.CHARGE;
    const held = p.chargeT;
    this.cancelCharge(p);
    if (held < K.min || !this.canAct(p) || this.inSafe(p) || p.energy < K.cost) return;
    const frac = clamp(held / K.max, 0, 1);
    const full = frac >= 0.97;
    p.energy -= K.cost;
    p.chargeCd = K.cd;
    p.atkCd = Math.max(p.atkCd, 0.35);
    const w = R.WEAPONS[p.st.weapon];
    const att = this.attOf(p);
    if (p.riposteT > 0) { att.atk *= R.PARRY.riposteMult; p.riposteT = 0; }
    const mult = w.mult * (K.base + K.gain * frac);
    const kind = 2;
    this.emit({ e: 'atk', id: p.id, x: p.x, y: p.y, a: p.aim, w: WEAPON_IDX.indexOf(p.st.weapon), r: p.vis[1], hv: 1, fr: Math.round(frac * 100) });
    let hit = false;
    if (w.kind === 'melee') {
      const range = w.range * K.range, arc = Math.min(230, w.arc + K.arcAdd);
      for (const t of this.targetsFor(p)) {
        if (!this.inCone(p.x, p.y, p.aim, range, arc, t)) continue;
        const dealt = this.damage(p, att, t, mult, { kb: K.kb, k: kind, heavy: true });
        if (dealt) {
          hit = true;
          if (full && t.hp > 0) { if (t.isMonster) this.stunMonster(t, K.fullStun); else if (t.isPlayer) this.stunPlayer(t, K.fullStun * 0.6); }
        }
      }
    } else {
      this.spawnProjectile(p, att, {
        a: p.aim, speed: w.aoe ? w.speed * 0.9 : w.speed * 1.3, range: w.range * 1.2, r: w.r * 1.5,
        aoe: w.aoe ? w.aoe * 1.8 : 0, mult, pr: w.pr || 'bolt',
        pierce: !w.aoe, heavy: true, k: kind, parry: false,
        stun: full ? K.fullStun : 0, quest: 'charged',
      });
      hit = true;                              // (la quête « attaque chargée » n'avance que si le projectile touche)
    }
    if (hit && w.kind === 'melee') Quests.progress(p, 'charged');
    if (!hit) { p.streak = 0; p.combo = 0; }
    p.comboT = Math.max(p.comboT, R.COMBO.grace + 0.3);
  }

  applyDamage(src, tgt, dmg, crit, o, att) {
    const tp = tgt.isPlayer === true;
    if (tp && tgt.cheats && tgt.cheats.god) return 0;                                  // triche admin : invincible
    if (src.isPlayer && src.cheats && src.cheats.onehit && !tp) dmg = 1e9;              // triche admin : tue en un coup
    // barrière arcanique : le bouclier absorbe d'abord
    if (tp && tgt.shield > 0) {
      const ab = Math.min(dmg, Math.ceil(tgt.shield));
      tgt.shield -= ab; dmg -= ab;
      if (tgt.shield <= 0) { tgt.shield = 0; tgt.shieldT = 0; }
      this.emit({ e: 'abs', x: tgt.x, y: tgt.y, v: ab, id: tgt.id });
      if (dmg <= 0) {
        tgt.lastDmgT = this.time;
        if (src.isPlayer) { src.dmgTotal += ab; src.dirty = true; if (o.basic || o.heavy) this.registerHit(src); }
        return ab;
      }
    }
    dmg = Math.min(dmg, Math.ceil(tgt.hp));
    tgt.hp -= dmg;
    tgt.lastDmgT = this.time;
    const ev = { e: 'd', x: tgt.x, y: tgt.y, v: dmg, c: crit ? 1 : 0, tp: tp ? 1 : 0, id: tgt.id };
    if (o.k) ev.k = o.k;
    this.emit(ev);
    if (tp) { tgt.combo = 0; tgt.streak = 0; tgt.comboT = 0; this.cancelCharge(tgt); }
    if (src.isPlayer) {
      src.dmgTotal += dmg;
      src.dirty = true;
      if (o.basic || o.heavy) this.registerHit(src);
      if (att && att.lifesteal && src.alive) src.hp = Math.min(src.maxHp, src.hp + dmg * att.lifesteal / 100);
    }
    if (!tp) {
      // mémorise les contributions pour partager la récompense
      if (src.isPlayer) tgt.dmgBy[src.id] = (tgt.dmgBy[src.id] || 0) + dmg;
      if (!tgt.target && src.isPlayer && src.alive) tgt.target = src;
      if (o.kb && tgt.d.tier !== 'boss') {
        const dx = tgt.x - src.x, dy = tgt.y - src.y, l = hyp(dx, dy) || 1;
        tgt.kx += (dx / l) * o.kb; tgt.ky += (dy / l) * o.kb;
      }
    } else if (!o.noReflect) {
      // épines du porteur
      const th = tgt.st.sp.thorns;
      if (th && src && src.hp > 0 && !src.dead) {
        const back = Math.max(1, Math.floor(dmg * th / 100));
        this.applyDamage(tgt, src, back, false, { noReflect: true }, null);
      }
    }
    if (tgt.hp <= 0) {
      if (tp) this.killPlayer(tgt, src);
      else this.killMonster(tgt, src);
    }
    return dmg;
  }

  // ---------------------------------------------------------------
  //  Attaques et compétences des joueurs
  // ---------------------------------------------------------------
  /** Munitions : envoie au joueur ses balles restantes (petit message, pas tout le profil). */
  sendAmmo(p) { p.send({ t: 'ammo', a: p.ammo, m: p.wst.mag, r: p.reloadT > 0 ? Math.round(p.reloadT * 100) / 100 : 0, rt: Math.round(p.wst.reload * 100) / 100 }); }
  startReload(p) {
    if (p.reloadT > 0 || p.ammo >= p.wst.mag || !p.alive) return;
    this.cancelCharge(p);
    p.reloadT = p.wst.reload;
    this.emit({ e: 'rld', id: p.id });
    this.sendAmmo(p);
  }

  playerAttack(p) {
    const w = R.WEAPONS[p.st.weapon];
    const ws = p.wst;
    if (p.ammo <= 0) return this.startReload(p);
    const K = R.COMBO;
    const spdBonus = p.st.spd + (p.rageT > 0 ? R.SKILL_DEFS.rage.spd : 0);
    const interval = Math.max(0.06, ws.interval / (Math.min(2.2, 1 + spdBonus / 100) * (1 + (p.st.rof || 0) / 100)));
    const step = p.combo + 1;                 // 1, 2 ou 3
    const fin = step >= K.steps;              // 3e coup = coup final
    p.atkCd = interval * (fin ? K.finishRecover : 1);
    p.comboT = p.atkCd + K.grace;
    const att = this.attOf(p);
    let kind = fin ? 1 : 0;
    if (p.riposteT > 0) { att.atk *= R.PARRY.riposteMult; p.riposteT = 0; kind = 3; }
    const streakMult = 1 + Math.min(K.streakCap, p.streak * K.streakStep);
    const mult = w.mult * streakMult * (fin ? K.finishMult : 1 + (step - 1) * K.stepBonus);
    this.emit({ e: 'atk', id: p.id, x: p.x, y: p.y, a: p.aim, w: WEAPON_IDX.indexOf(p.st.weapon), r: p.vis[1], c: step });
    if (w.kind === 'melee') {
      const range = w.range * (fin ? K.finishRange : 1), arc = Math.min(230, w.arc * (fin ? 1.25 : 1));
      let hit = false;
      for (const t of this.targetsFor(p)) {
        if (!this.inCone(p.x, p.y, p.aim, range, arc, t)) continue;
        if (this.damage(p, att, t, mult, { kb: fin ? K.kbFinish : 120, k: kind, basic: true, parry: true })) hit = true;
      }
      if (hit) { p.combo = fin ? 0 : step; if (fin) Quests.progress(p, 'finisher'); }
      else { p.combo = 0; p.streak = 0; }      // coup dans le vide : la série est brisée
    } else {
      const n = w.count || 1;
      const jit = (Math.random() - 0.5) * p.bloom;   // le recul fait dévier le tir quand on tire en rafale
      for (let i = 0; i < n; i++) {
        this.spawnProjectile(p, att, {
          a: p.aim + jit + (n > 1 ? (i - (n - 1) / 2) * (w.spread || 0.06) : 0), speed: w.speed * (fin ? 1.15 : 1), range: w.range * ws.rangeMul, r: w.r * (fin ? 1.4 : 1),
          aoe: fin ? (w.aoe || (w.pierce ? 0 : 55)) * 1.4 : w.aoe || 0, mult,
          pr: w.pr || 'bolt', basic: true, k: kind, parry: true, pierce: !!w.pierce, quest: fin ? 'finisher' : null,
        });
      }
      p.combo = fin ? 0 : step;                // (la quête « coup final » n'avance que si le projectile touche)
    }
    if (w.kind !== 'melee') {
      p.bloom = Math.min(ws.bloomMax, p.bloom + ws.bloomPerShot);
      p.ammo--;
      if (p.ammo <= 0) this.startReload(p); else if (p.ammo % 5 === 0 || p.ammo <= 3) this.sendAmmo(p);
    }
  }

  castSkill(p, idx, dist) {
    const sk = p.kit[idx];
    if (!sk || !this.canAct(p) || p.parryT > 0) return;
    const rank = p.skills[sk.id] | 0;
    if (!rank || p.level < R.SLOT_UNLOCK[idx]) return p.send({ t: 'note', m: 'Compétence non apprise.' });
    if (p.cds[idx] > 0) return;
    const pass = p.pas;
    const sm = p.cl.skillMods[sk.id] || {};
    const cost = Math.ceil(sk.cost * (pass.skillCost || 1));
    if (p.energy < cost) return p.send({ t: 'note', m: "Pas assez d'énergie." });
    const offensive = !['heal', 'buff', 'warcry', 'barrier', 'blink'].includes(sk.kind);
    if (offensive && this.inSafe(p)) return p.send({ t: 'note', m: 'Combat interdit dans la Base.' });
    p.energy -= cost;
    this.cancelCharge(p);
    const tier = R.skillTier(rank), tb = tier - 1;          // palier d'évolution du pouvoir (1 à 5)
    const rs = 1 + 0.08 * tb;                               // portée des zones : +8 % par palier
    p.cds[idx] = sk.cd * (sm.cd || 1) * (1 - 0.04 * tb) * (1 - p.st.sp.haste / 100);   // recharge : -4 % par palier
    Quests.progress(p, 'skill');
    const att = this.attOf(p);
    const rm = R.skillRankMult(rank) * (sm.dmg || 1);
    const a = p.aim;
    switch (sk.kind) {
      case 'cone':
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: sk.range, arc: sk.arc, tr: tier });
        for (const t of this.targetsFor(p)) if (this.inCone(p.x, p.y, a, sk.range, sk.arc, t)) this.damage(p, att, t, sk.mult * rm, { kb: 260, parry: true });
        break;
      case 'circle':
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: sk.radius * rs, tr: tier });
        for (const t of this.targetsFor(p)) {
          if (hyp(t.x - p.x, t.y - p.y) <= sk.radius * rs + t.r) {
            const dealt = this.damage(p, att, t, sk.mult * rm, { kb: sk.kb || 200 });
            if (dealt && t.hp > 0) {
              if (sk.slow) { t.slowT = sk.slowT; t.slowAmt = sk.slow; }
              if (sk.stun) { if (t.isMonster) this.stunMonster(t, sk.stun); else if (t.isPlayer) this.stunPlayer(t, sk.stun * 0.6); }
            }
          }
        }
        break;
      case 'proj': {
        // une ou plusieurs flèches / projectiles en éventail
        const n = (sk.count || 1) + (sk.count > 1 && tier >= 4 ? 1 : 0), spread = sk.spread || 0;   // palier Maître : une salve de plus
        const a2 = sk.crit ? { ...att, crit: 100 } : att; // « Tir précis » : critique garanti
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: 0, tr: tier });
        for (let i = 0; i < n; i++) {
          this.spawnProjectile(p, a2, {
            a: a + (i - (n - 1) / 2) * spread, speed: sk.speed, range: sk.range, r: sk.r, aoe: sk.aoe ? sk.aoe * rs : sk.aoe, mult: sk.mult * rm, tier,
            pr: sk.pr || 'fireball', parry: true, pierce: !!sk.pierce, stun: sk.stun || 0,
          });
        }
        break;
      }
      case 'heal': {
        const pct = Math.min(0.85, (sk.pct + (rank - 1) * 0.005) * (1 + 0.05 * tb));
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * pct);
        this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y, tr: tier });
        break;
      }
      case 'buff':
        p.rageT = sk.dur * (1 + 0.05 * tb);
        p.rageAtk = sk.atk * (1 + 0.02 * (rank - 1));
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: 90, tr: tier });
        break;
      case 'warcry':
        p.warT = sk.dur * (1 + 0.05 * tb);
        p.warRed = Math.min(0.6, sk.red + 0.004 * (rank - 1));
        p.warAtk = sk.atk * (1 + 0.02 * (rank - 1));
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: 130, tr: tier });
        break;
      case 'barrier':
        p.shield = p.maxHp * Math.min(0.8, sk.pct + (rank - 1) * 0.006);
        p.shieldT = sk.dur * (1 + 0.05 * tb);
        this.emit({ e: 'sk', k: sk.id, id: p.id, x: p.x, y: p.y, a, r: 70, tr: tier });
        break;
      case 'meteor': {
        const d = clamp(Number(dist) || sk.range * 0.6, 60, sk.range);
        const tx = p.x + Math.cos(a) * d, ty = p.y + Math.sin(a) * d;
        this.zones.push({ x: tx, y: ty, r: sk.radius * rs, t: sk.delay, att, src: p, mult: sk.mult * rm, fx: sk.fx || 'meteor', tr: tier });
        this.emit({ e: 'tele', s: 'circle', x: tx, y: ty, a: 0, r: sk.radius * rs, d: sk.delay, c: sk.fx || 'meteor', tr: tier });
        break;
      }
      case 'blink': {
        // déplacement instantané (Translation vers la visée, Saut arrière dans le dos)
        const maxD = sk.dist;
        const d = sk.back ? maxD : clamp(Number(dist) || maxD, 80, maxD);
        const dir = sk.back ? a + Math.PI : a;
        const sx = p.x, sy = p.y;
        let nx = sx + Math.cos(dir) * d, ny = sy + Math.sin(dir) * d;
        const lim = this.R - p.r - 6, dc = hyp(nx, ny);
        if (dc > lim) { nx *= lim / dc; ny *= lim / dc; }
        this.walkLine(p, nx, ny); nx = p.x; ny = p.y;
        p.invuln = Math.max(p.invuln, sk.invuln || 0);
        this.emit({ e: 'blink', id: p.id, x: sx, y: sy, x2: nx, y2: ny, k: sk.id, tr: tier });
        if (sk.blast && hyp(sx, sy) >= C.SAFE_RADIUS) {           // « Saut de recul » : explosion au point de départ
          this.emit({ e: 'boom', x: sx, y: sy, r: sk.blast, k: 'shell' });
          for (const t of this.targetsFor(p)) {
            if (hyp(t.x - sx, t.y - sy) > sk.blast + t.r) continue;
            const dealt = this.damage(p, att, t, sk.mult * rm, { kb: 260 });
            if (dealt && sk.stun && t.hp > 0) { if (t.isMonster) this.stunMonster(t, sk.stun); else if (t.isPlayer) this.stunPlayer(t, sk.stun * 0.6); }
          }
        }
        if (sk.slow) {
          for (const t of this.targetsFor(p)) {
            if (!this.inSafe(t) && hyp(t.x - sx, t.y - sy) <= sk.slowR + t.r) { t.slowT = Math.max(t.slowT || 0, sk.slowT); t.slowAmt = sk.slow; }
          }
        }
        break;
      }
      case 'lunge': {
        // charge en ligne droite : frappe et étourdit tout ce qui se trouve sur le trajet
        const sx = p.x, sy = p.y;
        let nx = sx + Math.cos(a) * sk.dist, ny = sy + Math.sin(a) * sk.dist;
        const lim = this.R - p.r - 6, dc = hyp(nx, ny);
        if (dc > lim) { nx *= lim / dc; ny *= lim / dc; }
        for (const t of this.targetsFor(p)) {
          if (distToSegment(t.x, t.y, sx, sy, nx, ny) > sk.width + t.r) continue;
          const dealt = this.damage(p, att, t, sk.mult * rm, { kb: 220 });
          if (dealt && t.hp > 0) { if (t.isMonster) this.stunMonster(t, sk.stun); else if (t.isPlayer) this.stunPlayer(t, sk.stun * 0.6); }
        }
        this.walkLine(p, nx, ny);
        p.invuln = Math.max(p.invuln, sk.invuln || 0);
        this.emit({ e: 'blink', id: p.id, x: sx, y: sy, x2: p.x, y2: p.y, k: sk.id });
        break;
      }
      default: break;
    }
  }

  dodge(p) {
    if (!this.canAct(p) || p.dashCd > 0 || p.dashT > 0 || p.energy < R.DODGE.cost) return;
    this.cancelCharge(p);
    p.parryT = 0;
    let dx = p.input.mx, dy = p.input.my;
    if (hyp(dx, dy) < 0.1) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    const l = hyp(dx, dy) || 1;
    p.dashDx = dx / l; p.dashDy = dy / l;
    p.dashT = R.DODGE.dur;
    p.invuln = Math.max(p.invuln, R.DODGE.invuln);
    p.dodgeT = R.DODGE.invuln;
    p.dashCd = R.DODGE.cd * (1 - p.st.sp.haste / 100);
    p.energy -= R.DODGE.cost;
    this.emit({ e: 'dash', id: p.id, x: p.x, y: p.y, a: Math.atan2(p.dashDy, p.dashDx) });
  }

  usePotion(p) {
    if (!p.alive || p.potCd > 0) return;
    if (p.potions <= 0) return p.send({ t: 'note', m: 'Plus de trousse de soins ! Achetez-en à l\'intendance (touche B).' });
    if (p.hp >= p.maxHp) return;
    p.potions--;
    p.potCd = R.POTION.cd;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * R.POTION.pct);
    p.meDirty = true; p.dirty = true;
    this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y });
  }

  /** Objets consommables (adrénaline, plaque de blindage, ration, boisson) : un exemplaire, un effet, un temps de recharge propre. */
  useConsumable(p, id) {
    const c = R.CONSUMABLES[id];
    if (!c || !p.alive) return;
    if (p.level < (R.CONSUMABLE_UNLOCK[id] || 1)) return p.send({ t: 'note', m: `« ${c.name} » se débloque au niveau ${R.CONSUMABLE_UNLOCK[id]}.` });
    if ((p.consCd[id] || 0) > 0) return;
    if ((p[c.col] | 0) <= 0) return p.send({ t: 'note', m: `Plus de « ${c.name} » ! Achètes-en à l'intendance (touche B).` });
    if (id === 'drink' && p.energy >= p.maxEnergy - 1) return;
    if (id === 'ration' && p.hp >= p.maxHp) return;
    p[c.col]--;
    p.consCd[id] = c.cd;
    if (id === 'adren') { p.rageT = c.dur; p.rageAtk = c.atk; this.emit({ e: 'sk', k: 'rage', id: p.id, x: p.x, y: p.y, a: p.aim, r: 90 }); }
    else if (id === 'plate') { p.shield = p.maxHp * c.pct; p.shieldT = c.dur; this.emit({ e: 'sk', k: 'barrier', id: p.id, x: p.x, y: p.y, a: p.aim, r: 70 }); }
    else if (id === 'ration') { p.regenT = c.dur; p.regenPct = c.regen; this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y }); }
    else if (id === 'drink') { p.energy = p.maxEnergy; this.emit({ e: 'heal', id: p.id, x: p.x, y: p.y }); }
    p.meDirty = true; p.dirty = true;
  }

  // ---------------------------------------------------------------
  //  Projectiles
  // ---------------------------------------------------------------
  spawnProjectile(src, att, o) {
    // Système de visée : le tir part exactement là où pointe le viseur ; s'il y a une cible dans l'axe (petite tolérance),
    // le tir est légèrement guidé vers elle : on corrige l'angle, on anticipe son mouvement et on vise le torse (haut/bas).
    const isP = src.isPlayer === true;
    const pitchTilt = isP ? Math.tan(clamp(src.pitch || 0, -1.2, 1.2)) : 0;
    let tilt = pitchTilt;
    if (isP && o.assist !== false) {
      const base = o.a - src.aim;                          // éventail (plusieurs balles) : on le garde
      let best = null, bs = Infinity;
      // 1) la cible que le client dit avoir sous le viseur : on la valide (vivante, à portée, pas trop de travers, info récente)
      if (src.tgId && Date.now() - (src.tgAt || 0) < 400) {
        const t = src.tgKind === 'm' ? this.monsters.get(src.tgId) : (this.mode === 'pvp' ? this.players.get(src.tgId) : null);
        if (t && t !== src && !t.dead && (t.isMonster || t.alive)) {
          const dx = t.x - src.x, dy = t.y - src.y, d = hyp(dx, dy);
          if (d >= 20 && d <= o.range * 1.05 && Math.abs(angDiff(Math.atan2(dy, dx), src.aim)) < 0.3) best = t;
        }
      }
      for (const t of (best ? [] : this.targetsFor(src))) {
        const dx = t.x - src.x, dy = t.y - src.y, d = hyp(dx, dy);
        if (d < 40 || d > o.range) continue;
        const da = angDiff(Math.atan2(dy, dx), src.aim);   // écart entre le viseur et la cible
        const tol = Math.atan2(t.r + 26, d) + 0.035;       // la taille de la cible + ~2° de tolérance
        if (Math.abs(da) > tol) continue;
        // la cible doit aussi être à peu près à la hauteur visée (sinon on tire vraiment au-dessus / en dessous)
        const zAim = (src.h || 0) + 70 + d * pitchTilt, th = t.h || 0;
        const lo = th - 20, hi = th + 2 * Math.max(40, t.r * 1.7) + 30;
        if (zAim < lo - 40 || zAim > hi + 40) continue;
        const sc = Math.abs(da) / tol + d / 4000;          // la plus proche du centre du viseur gagne
        if (sc < bs) { bs = sc; best = t; }
      }
      if (best) {
        let tx = best.x, ty = best.y;
        const tf = Math.min(0.6, hyp(tx - src.x, ty - src.y) / Math.max(1, o.speed));    // temps de vol : on vise là où elle sera
        tx += (best.mvx || 0) * tf; ty += (best.mvy || 0) * tf;
        const dd = Math.max(1, hyp(tx - src.x, ty - src.y));
        o.a = Math.atan2(ty - src.y, tx - src.x) + base;
        tilt = ((best.h || 0) + Math.max(30, best.r * 0.9) - (src.h || 0) - 70) / dd;
      }
    }
    this.projectiles.push({
      z: (src.h || 0) + (isP ? 70 : 45), vz: o.speed * tilt,
      id: this.nextId++, src, att, x: src.x + Math.cos(o.a) * (src.r || 18), y: src.y + Math.sin(o.a) * (src.r || 18),
      vx: Math.cos(o.a) * o.speed, vy: Math.sin(o.a) * o.speed, a: o.a, speed: o.speed,
      range: o.range, r: o.r, aoe: o.aoe || 0, mult: o.mult, pr: o.pr || 'bolt', pl: src.isPlayer === true,
      parry: !!o.parry, basic: !!o.basic, heavy: !!o.heavy, k: o.k | 0, pierce: !!o.pierce, hit: o.pierce ? new Set() : null, stun: o.stun || 0, quest: o.quest || null,
    });
  }

  /** Quête liée à un projectile (coup final, attaque chargée) : comptée une seule fois, au premier ennemi touché. */
  projQuest(pr) {
    pr.didHit = true;
    if (pr.quest && pr.src && pr.src.isPlayer) { Quests.progress(pr.src, pr.quest); pr.quest = null; }
  }

  explode(pr) {
    this.emit({ e: 'boom', x: pr.x, y: pr.y, r: pr.aoe, k: pr.pr });
    for (const t of this.targetsFor(pr.src)) {
      if (hyp(t.x - pr.x, t.y - pr.y) <= pr.aoe + t.r && this.damage(pr.src, pr.att, t, pr.mult, { kb: 160, parry: pr.parry, proj: pr, basic: pr.basic, heavy: pr.heavy, k: pr.k })) this.projQuest(pr);
    }
  }

  updateProjectiles(dt) {
    const keep = [];
    for (const pr of this.projectiles) {
      const step = pr.speed * dt;
      const ox = pr.x, oy = pr.y;           // position précédente : on teste tout le segment parcouru (flèches très rapides)
      const zo = pr.z;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
      pr.range -= step;
      let done = false;
      if (pr.x * pr.x + pr.y * pr.y > this.R * this.R) done = true;
      if (!done) {
        for (const t of this.targetsFor(pr.src)) {
          if (distToSegment(t.x, t.y, ox, oy, pr.x, pr.y) <= t.r + pr.r) {
            // hauteur : le tir doit passer dans le corps de la cible (marge large pour qu'un tir à l'horizontale touche toujours)
            const th = t.h || 0, top = th + 2 * Math.max(40, t.r * 1.7) + 20;
            if (Math.max(zo, pr.z) < th - 5 || Math.min(zo, pr.z) > top) continue;
            if (pr.pierce && pr.hit.has(t)) continue;
            if (t.isPlayer && (t.invuln > 0 || this.inSafe(t))) { if (t.invuln > 0 && t.dodgeT > 0) this.damage(pr.src, pr.att, t, 0); continue; }
            if (pr.pierce) {                 // flèche perforante : traverse les cibles
              pr.hit.add(t);
              const dealt = this.damage(pr.src, pr.att, t, pr.mult, { kb: 140, heavy: pr.heavy, k: pr.k, basic: pr.basic });
              if (dealt) this.projQuest(pr);
              if (dealt && pr.stun && t.hp > 0) { if (t.isMonster) this.stunMonster(t, pr.stun); else if (t.isPlayer) this.stunPlayer(t, pr.stun * 0.6); }
              continue;
            }
            if (pr.aoe) this.explode(pr);
            else if (this.damage(pr.src, pr.att, t, pr.mult, { kb: 100, parry: pr.parry, proj: pr, basic: pr.basic, heavy: pr.heavy, k: pr.k })) this.projQuest(pr);
            done = true;
            pr.exploded = true;
            break;
          }
        }
      }
      if (!done) for (const o of this.obs) { const dx = pr.x - o.x, dy = pr.y - o.y; if (dx * dx + dy * dy < o.r * o.r && pr.z - this.groundAt(pr.x, pr.y) < o.h) { done = true; break; } }
      if (!done && (pr.range <= 0 || pr.z <= this.groundAt(pr.x, pr.y) || pr.z > 900)) done = true;   // fin de portée, sol ou ciel
      if (done) {
        if (pr.aoe && !pr.exploded) this.explode(pr);
        // tir de base qui ne touche personne : la série de coups est brisée (le combo en 3 coups, lui, continue)
        if (pr.basic && pr.pl && !pr.didHit && pr.src && pr.src.isPlayer) pr.src.streak = 0;
        continue;
      }
      keep.push(pr);
    }
    this.projectiles = keep;
  }

  updateZones(dt) {
    const keep = [];
    for (const z of this.zones) {
      z.t -= dt;
      if (z.t > 0) { keep.push(z); continue; }
      this.emit({ e: 'boom', x: z.x, y: z.y, r: z.r, k: z.fx || 'meteor', tr: z.tr || 1 });
      for (const t of this.targetsFor(z.src)) {
        if (hyp(t.x - z.x, t.y - z.y) <= z.r + t.r) this.damage(z.src, z.att, t, z.mult, { kb: 300 });
      }
    }
    this.zones = keep;
  }

  // ---------------------------------------------------------------
  //  Monstres
  // ---------------------------------------------------------------
  spawnMonster(typeId, level, x, y, o = {}) {
    const d = R.MONSTERS[typeId];
    const champion = !!o.champion;
    const s = R.monsterStats(level, d, champion);
    const m = {
      id: this.nextId++, type: typeId, d, level, x, y, hx: x, hy: y,
      zone: (this.mode === 'pve' && !o.minion && d.tier !== 'boss') ? R.zoneIndex(hyp(x, y)) : undefined, // zone d'origine : le monstre n'en sort pas
      r: d.r * (champion ? 1.15 : 1), hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, speed: d.speed,
      champion, minion: !!o.minion, ang: rnd(0, TAU), state: 'idle', acd: {}, windT: 0, windMax: 1, recT: 0,
      cur: null, target: null, scanT: rnd(0, 0.3), age: 0, dmgBy: {}, kx: 0, ky: 0, slowT: 0, slowAmt: 0,
      enraged: false, wanderT: rnd(1, 4), wx: x, wy: y, noTargetT: 0, dead: false, isMonster: true, dash: null, zones: null,
      stunT: 0, stunImm: 0,
    };
    this.monsters.set(m.id, m);
    return m;
  }

  spawnNearPlayer(p) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const a = rnd(0, TAU), d = rnd(520, 950);
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const dc = hyp(x, y);
      if (dc > this.R - 80 || dc < C.SAFE_RADIUS + 140) continue;
      // le niveau et le type dépendent de la zone (de plus en plus dur en s'éloignant du centre)
      const zone = R.PVE_ZONES[R.zoneIndex(dc)];
      const level = Math.max(1, Math.round(R.zoneLevel(dc) * rnd(0.92, 1.08)));
      const ids = zone.types.filter((id) => R.MONSTERS[id]);
      let total = 0;
      for (const id of ids) total += R.MONSTERS[id].weight;
      let t = Math.random() * total, typeId = ids[0];
      for (const id of ids) { t -= R.MONSTERS[id].weight; if (t <= 0) { typeId = id; break; } }
      this.spawnMonster(typeId, level, x, y, { champion: Math.random() < zone.champ });
      return true;
    }
    return false;
  }

  updateSpawner(dt) {
    this.spawnT -= dt;
    if (this.spawnT > 0 || this.players.size === 0) return;
    this.spawnT = 0.35;
    if (this.monsters.size >= C.MAX_MONSTERS) return;
    const list = [...this.players.values()];
    const p = list[this.spawnIdx++ % list.length];
    if (!p.alive) return;
    let near = 0;
    for (const m of this.monsters.values()) {
      if (!m.minion && m.d.tier !== 'boss' && hyp(m.x - p.x, m.y - p.y) < 1050) near++;
    }
    if (near < C.MONSTERS_PER_PLAYER) this.spawnNearPlayer(p);
  }

  cleanup(dt) {
    this.cleanT -= dt;
    if (this.cleanT > 0) return;
    this.cleanT = 2;
    for (const m of this.monsters.values()) {
      if (m.d.tier === 'boss') continue;
      if (m.age < 20) continue;
      let close = false;
      for (const p of this.players.values()) if (hyp(m.x - p.x, m.y - p.y) < 1700) { close = true; break; }
      if (!close) this.monsters.delete(m.id);
    }
  }

  // --- Boss ---
  updateBoss(dt) {
    if (this.boss && !this.monsters.has(this.boss.id)) this.boss = null;
    if (this.boss) {
      if (this.players.size === 0 || this.time - this.boss.born > C.BOSS_LIFETIME) {
        this.monsters.delete(this.boss.id);
        if (this.players.size) this.system(`${this.boss.d.name} a quitté l'arène...`);
        this.boss = null;
        this.bossT = C.BOSS_INTERVAL;
      }
      return;
    }
    if (this.players.size === 0) return;
    this.bossT -= dt;
    if (this.bossT > 0) return;
    this.spawnBoss();
  }

  /** Boss de zone : un par zone (2 à 6), toujours au même endroit, il réapparaît quelque temps après sa défaite. */
  zoneBossPos(def) {
    const z = R.PVE_ZONES[def.zone];
    const r1 = Math.min(z.r1, C.PVE_RADIUS - 300);
    const d = (z.r0 + r1) / 2;
    const a = (def.zone * 1.9 + 0.6) % TAU;       // angle fixe, différent pour chaque zone
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  }

  updateZoneBosses() {
    if (this.players.size === 0) return;
    for (const id of R.ZONE_BOSS_IDS) {
      const def = R.MONSTERS[id];
      let alive = false;
      for (const m of this.monsters.values()) if (m.type === id) { alive = true; break; }
      if (alive) continue;
      if (this.time < (this.zoneBossAt[id] || 0)) continue;
      const z = R.PVE_ZONES[def.zone];
      const pos = this.zoneBossPos(def);
      const lvl = Math.round(z.lmin + (z.lmax - z.lmin) * 0.7);
      const m = this.spawnMonster(id, lvl, pos.x, pos.y);
      m.zone = def.zone;               // il ne quitte pas sa zone
      m.zb = def.zone;
      this.system(`⚔ ${def.name} (niv. ${lvl}) garde la zone ${def.zone + 1} : ${z.name}. Un coffre l'attend !`);
      this.emit({ e: 'bossSpawn', x: m.x, y: m.y });
    }
  }

  spawnBoss(typeId) {
    let top = 1;
    for (const p of this.players.values()) top = Math.max(top, p.level);
    const id = typeId || R.BOSS_IDS[this.bossRotation++ % R.BOSS_IDS.length];
    const a = rnd(0, TAU);
    const m = this.spawnMonster(id, Math.ceil(top * 1.1), Math.cos(a) * this.R * 0.8, Math.sin(a) * this.R * 0.8);
    m.born = this.time;
    this.boss = m;
    this.bossT = C.BOSS_INTERVAL;
    this.system(`⚔ ${m.d.name} (niv. ${m.level}) est apparu dans l'arène ! Récompenses légendaires pour ceux qui l'affrontent.`);
    this.emit({ e: 'bossSpawn', x: m.x, y: m.y });
    return m;
  }

  // --- Intelligence artificielle ---
  acquireTarget(m, dt) {
    let t = m.target;
    const boss = m.d.tier === 'boss';
    if (t && (!this.players.has(t.id) || !t.alive || this.inSafe(t) || !this.inMonsterZone(m, t) || (this.mode === 'story' && (t.h || 0) > 160) || (!boss && hyp(t.x - m.x, t.y - m.y) > m.d.aggro * 2.2))) t = null;
    m.scanT -= dt;
    if (!t && m.scanT <= 0) {
      m.scanT = 0.3;
      let best = Infinity;
      for (const p of this.players.values()) {
        if (!p.alive || this.inSafe(p) || !this.inMonsterZone(m, p) || (this.mode === 'story' && (p.h || 0) > 160)) continue;   // histoire : un joueur sur un toit est hors de portée
        const d = hyp(p.x - m.x, p.y - m.y);
        if (d < m.d.aggro && d < best) { best = d; t = p; }
      }
    }
    m.target = t;
  }

  /** Le joueur est-il dans la zone d'origine du monstre ? (les monstres ne suivent pas d'une zone à l'autre) */
  inMonsterZone(m, p) {
    return m.zone === undefined || R.zoneIndex(hyp(p.x, p.y)) === m.zone;
  }

  moveMonster(m, tx, ty, factor, dt) {
    const dx = tx - m.x, dy = ty - m.y, l = hyp(dx, dy);
    if (l < 1) return;
    const slow = m.slowT > 0 ? 1 - m.slowAmt : 1;
    const sp = m.speed * factor * slow * dt;
    const k = Math.min(sp, l) / l;
    const nx = m.x + dx * k, ny = m.y + dy * k;
    // frontière de zone : le monstre s'arrête au bord (sauf s'il est déjà dehors, pour pouvoir rentrer)
    if (m.zone !== undefined && R.zoneIndex(hyp(nx, ny)) !== m.zone && R.zoneIndex(hyp(m.x, m.y)) === m.zone) return;
    m.x = nx; m.y = ny;
  }

  startWindup(m, ab, t) {
    const enr = m.enraged ? 0.85 : 1;
    m.state = 'wind';
    m.cur = ab;
    m.windMax = ab.wind * enr;
    m.windT = m.windMax;
    m.wAng = Math.atan2(t.y - m.y, t.x - m.x);
    m.acd[ab.id] = ab.cd * (m.enraged ? 0.7 : 1) * (m.cdK || 1);
    m.ang = m.wAng;
    const d = m.windMax;
    const pa = R.parryable(ab) ? 1 : 0;
    if (ab.danger) this.emit({ e: 'danger', x: m.x, y: m.y, id: m.id, d });   // attaque rouge : à esquiver au bon moment
    const BX = this.bxOf(m);   // le client habille les attaques (boss, élites et ennemis de l'histoire : animations stylées)
    switch (ab.shape) {
      case 'cone':   this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'cone', x: m.x, y: m.y, a: m.wAng, r: ab.range, arc: ab.arc, d, pa, ...BX }); break;
      case 'circle': this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'circle', x: m.x, y: m.y, a: 0, r: ab.radius, d, pa, ...BX }); break;
      case 'lunge':  this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'line', x: m.x, y: m.y, a: m.wAng, r: ab.dist, w: m.r * 2, d, pa, ...BX }); break;
      case 'proj':   this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'aim', x: m.x, y: m.y, a: m.wAng, r: Math.min(ab.range, 360), d, pa, ...BX }); break;
      case 'summon': this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'circle', x: m.x, y: m.y, a: 0, r: m.r + 80, d, c: 'summon', ...BX }); break;
      case 'zone': {
        m.zones = [];
        for (let i = 0; i < ab.count; i++) {
          const z = i === 0 ? { x: t.x, y: t.y } : { x: t.x + rnd(-ab.scatter, ab.scatter), y: t.y + rnd(-ab.scatter, ab.scatter) };
          if (hyp(z.x, z.y) > this.R - 40) { const s = (this.R - 40) / hyp(z.x, z.y); z.x *= s; z.y *= s; }
          m.zones.push(z);
          this.emit({ e: 'tele', id: m.id, ab: ab.id, s: 'circle', x: z.x, y: z.y, a: 0, r: ab.radius, d, c: 'zone', ...BX });
        }
        break;
      }
    }
  }

  /** Habillage des attaques pour le client : bs = 1 boss, 2 élite de l'histoire, 3 ennemi normal de l'histoire (bk = type). */
  bxOf(m) {
    if (m.d.tier === 'boss') return { bs: 1, bk: m.type };
    if (m.d.story) return { bs: m.d.tier === 'elite' ? 2 : 3, bk: m.type };
    return {};
  }

  execAbility(m, ab) {
    const att = { atk: m.atk, crit: 5, cdmg: 150, src: m };
    const players = [...this.players.values()].filter((q) => q.alive);
    if (m.d.tier === 'boss') {
      this.emit({ e: 'bx', id: m.id, bk: m.type, ab: ab.id, s: ab.shape, x: m.x, y: m.y, a: m.wAng, r: ab.range || 0, rr: ab.radius || 0, arc: ab.arc || 0, dist: ab.dist || 0, n: ab.count || 0, z: (m.zones || []).map((z) => [Math.round(z.x), Math.round(z.y)]) });
    }
    switch (ab.shape) {
      case 'cone':
        for (const q of players) if (this.inCone(m.x, m.y, m.wAng, ab.range, ab.arc, q)) this.damage(m, att, q, ab.mult, { parry: true });
        this.emit({ e: 'mhit', s: 'cone', x: m.x, y: m.y, a: m.wAng, r: ab.range, arc: ab.arc, ...this.bxOf(m) });
        break;
      case 'circle':
        for (const q of players) if (hyp(q.x - m.x, q.y - m.y) <= ab.radius + q.r) this.damage(m, att, q, ab.mult, { parry: R.parryable(ab) });
        this.emit({ e: 'mhit', s: 'circle', x: m.x, y: m.y, a: 0, r: ab.radius, ...this.bxOf(m) });
        break;
      case 'proj': {
        const n = ab.count || 1, spread = ((ab.spread || 0) * Math.PI) / 180;
        for (let i = 0; i < n; i++) {
          const a = m.wAng + (n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0);
          this.spawnProjectile(m, att, { a, speed: ab.speed, range: ab.range, r: 12, aoe: ab.aoe || 0, mult: ab.mult, pr: ab.pr, parry: true });
        }
        break;
      }
      case 'lunge':
        m.dash = { vx: (Math.cos(m.wAng) * ab.dist) / ab.dur, vy: (Math.sin(m.wAng) * ab.dist) / ab.dur, t: ab.dur, hit: new Set(), mult: ab.mult, rec: ab.rec };
        m.state = 'dash';
        return;
      case 'zone':
        for (const z of m.zones || []) {
          this.emit({ e: 'boom', x: z.x, y: z.y, r: ab.radius, k: 'meteor', ...this.bxOf(m) });
          for (const q of players) if (hyp(q.x - z.x, q.y - z.y) <= ab.radius + q.r) this.damage(m, att, q, ab.mult);
        }
        break;
      case 'summon': {
        let minions = 0;
        for (const x of this.monsters.values()) if (x.minion) minions++;
        for (let i = 0; i < ab.count && minions < 12; i++, minions++) {
          const a = rnd(0, TAU), d = m.r + 50;
          this.spawnMonster(ab.minion, Math.max(1, Math.floor(m.level * 0.6)), m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, { minion: true });
        }
        break;
      }
    }
  }

  /** Effet de l'élément choisi par le joueur, déclenché à chaque coup qui touche un monstre. */
  applyElement(src, tgt, dmg, att) {
    if (!R.ELEMENTS[src.element]) return;
    const E = R.elementStats(src.element, src.elRanks[src.element]);
    if (tgt.hp <= 0) {
      if (E.killHeal && src.alive) src.hp = Math.min(src.maxHp, src.hp + src.maxHp * E.killHeal);
      return;
    }
    if (E.lifesteal && src.alive) src.hp = Math.min(src.maxHp, src.hp + dmg * E.lifesteal);
    if (E.burn) {
      const dps = dmg * E.burn;
      const fresh = !tgt.burn;
      if (!tgt.burn || dps >= tgt.burn.dps) tgt.burn = { dps, t: E.burnT, tick: 1, src };
      else tgt.burn.t = E.burnT;
      if (E.spread && fresh) {
        for (const m of this.monsters.values()) {
          if (m === tgt || m.dead || m.hp <= 0 || m.burn) continue;
          if (hyp(m.x - tgt.x, m.y - tgt.y) <= E.spreadR) m.burn = { dps: dps * E.spread, t: E.burnT, tick: 1, src };
        }
      }
    }
    if (E.slow && (tgt.d.tier !== 'boss' || E.bossSlow)) {
      const amt = tgt.d.tier === 'boss' ? E.slow * 0.5 : E.slow;
      tgt.slowT = Math.max(tgt.slowT || 0, E.slowT); tgt.slowAmt = Math.max(tgt.slowAmt || 0, amt);
    }
    if (E.freeze && tgt.d.tier !== 'boss' && Math.random() < E.freeze) this.stunMonster(tgt, 1.0);
    if (E.chain && Math.random() < E.chain) {
      const used = new Set([tgt]);
      let from = tgt;
      for (let c = 0; c < E.chains; c++) {
        let best = null, bd = E.chainR;
        for (const m of this.monsters.values()) {
          if (used.has(m) || m.dead || m.hp <= 0) continue;
          const d = hyp(m.x - from.x, m.y - from.y);
          if (d < bd) { bd = d; best = m; }
        }
        if (!best) break;
        used.add(best);
        this.emit({ e: 'zap', x: from.x, y: from.y, x2: best.x, y2: best.y });
        this.applyDamage(src, best, Math.max(1, Math.floor(dmg * E.chainMult)), false, { noElem: true }, att);
        from = best;
      }
    }
  }

  updateMonster(m, dt) {
    m.age += dt;
    if (m.burn) {                                // brûlure (élément Feu)
      const b = m.burn;
      b.t -= dt; b.tick -= dt;
      if (b.tick <= 0) {
        b.tick += 1;
        if (b.src && this.players.get(b.src.id) === b.src) this.applyDamage(b.src, m, Math.max(1, Math.floor(b.dps)), false, { noElem: true }, this.attOf(b.src));
        if (m.hp <= 0 || m.dead) return;
      }
      if (b.t <= 0) m.burn = null;
    }
    for (const k in m.acd) if (m.acd[k] > 0) m.acd[k] -= dt;
    if (m.slowT > 0) m.slowT -= dt;
    if (m.kx || m.ky) {
      m.x += m.kx * dt; m.y += m.ky * dt;
      const f = Math.pow(0.0005, dt);
      m.kx *= f; m.ky *= f;
      if (Math.abs(m.kx) < 2) m.kx = 0;
      if (Math.abs(m.ky) < 2) m.ky = 0;
    }
    if (m.stunImm > 0) m.stunImm -= dt;
    if (m.stunT > 0) {                       // étourdi : ne bouge pas, n'attaque pas
      m.stunT -= dt;
      m.state = 'idle'; m.dash = null;
      return;
    }
    if (!m.enraged && m.d.tier === 'boss' && m.hp < m.maxHp * 0.5) {
      m.enraged = true;
      m.atk *= 1.2; m.speed *= 1.25;
      this.emit({ e: 'boom', x: m.x, y: m.y, r: 300, k: 'enrage' });
      this.system(`${m.d.name} entre en rage !`);
    }
    if (m.state === 'dash') {
      const ds = m.dash;
      const step = Math.min(dt, ds.t);
      m.x += ds.vx * step; m.y += ds.vy * step;
      ds.t -= dt;
      const att = { atk: m.atk, crit: 5, cdmg: 150, src: m };
      for (const q of this.players.values()) {
        if (q.alive && !ds.hit.has(q.id) && hyp(q.x - m.x, q.y - m.y) <= m.r + q.r + 6) {
          ds.hit.add(q.id);
          this.damage(m, att, q, ds.mult, { parry: true });
          if (m.stunT > 0) break;            // parade réussie : la charge est interrompue
        }
      }
      if (m.stunT > 0) { m.state = 'idle'; m.dash = null; return; }
      if (ds.t <= 0) { m.state = 'rec'; m.recT = ds.rec || 0.6; m.dash = null; }
      return;
    }
    if (m.state === 'wind') {
      m.windT -= dt;
      if (m.windT <= 0) {
        const ab = m.cur;
        m.state = 'rec';
        m.recT = (ab.rec || 0.4) + (m.extraRec || 0);
        m.extraRec = 0;
        this.execAbility(m, ab);
        if (m.comboNext && m.state === 'rec') { m.combo = { ab: m.comboNext }; m.recT = Math.min(m.recT, 0.18); }
        m.comboNext = null;
        if (ab.then) {                                   // enchaînement écrit à l'avance : les coups se suivent toujours dans le même ordre
          const nx = m.d.abilities.find((a) => a.id === ab.then);
          if (nx) { m.combo = { ab: nx, fixed: true }; if (m.state === 'rec') m.recT = Math.min(m.recT, 0.12); }
        }
      }
      return;
    }
    if (m.state === 'rec') {
      m.recT -= dt;
      if (m.recT <= 0) m.state = 'idle';
      return;
    }
    this.acquireTarget(m, dt);
    const t = m.target;
    if (!t) {
      m.noTargetT += dt;
      if (m.noTargetT > 6 && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.08 * dt);
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = rnd(2.5, 6);
        const a = rnd(0, TAU), d = rnd(40, 160);
        m.wx = clamp(m.hx + Math.cos(a) * d, -this.R, this.R);
        m.wy = clamp(m.hy + Math.sin(a) * d, -this.R, this.R);
      }
      if (hyp(m.wx - m.x, m.wy - m.y) > 8) {
        m.ang = Math.atan2(m.wy - m.y, m.wx - m.x);
        this.moveMonster(m, m.wx, m.wy, 0.35, dt);
      }
      return;
    }
    m.noTargetT = 0;
    const dx = t.x - m.x, dy = t.y - m.y, d = hyp(dx, dy);
    m.ang = Math.atan2(dy, dx);
    // --- Combat plus vivant : jeton d'attaque, contournement, esquive latérale, enchaînements ---
    const boss = m.d.tier === 'boss';
    if (m.strafeDir === undefined) { m.strafeDir = Math.random() < 0.5 ? -1 : 1; m.strafeT = rnd(1, 2.5); m.slot = rnd(0, TAU); }
    m.strafeT -= dt;
    if (m.strafeT <= 0) { m.strafeT = rnd(1.2, 3); if (Math.random() < 0.6) m.strafeDir = -m.strafeDir; }
    // enchaînement : juste après un coup, une seconde attaque rapide (30 %, jamais deux fois de suite)
    if (m.combo) {
      const cb = m.combo; m.combo = null;
      if (cb.ab && d - t.r <= cb.ab.range + 60) { const sc = cb.fixed ? 0.85 : 0.65; m.comboChain = true; this.startWindup(m, cb.ab, t); m.windT *= sc; m.windMax *= sc; m.acd[cb.ab.id] = cb.ab.cd; return; }
    }
    // jeton d'attaque : au plus 2 monstres normaux attaquent le même joueur en même temps, les autres tournent autour
    let busy = 0;
    if (!boss) for (const x of this.monsters.values()) if (x !== m && x.target === t && (x.state === 'wind' || x.state === 'dash')) busy++;
    const mayAttack = boss || busy < 2;
    // choix d'une capacité : on préfère les attaques spéciales quand elles sont prêtes
    let ab = null;
    const ready = [];
    for (const a of m.d.abilities) {
      if (m.acd[a.id] > 0 || a.chainOnly) continue;
      if (d - t.r <= a.range && d >= (a.minRange || 0)) ready.push(a);
    }
    if (ready.length && mayAttack) ab = this.pickAbility(m, t, d, ready);
    if (ab) {
      this.startWindup(m, ab, t);
      m.windT *= rnd(0.85, 1.2);                  // rythme variable : plus facile de feinter à l'oreille, plus dur de tout minuter
      m.windMax = Math.max(m.windMax, m.windT);
      m.comboNext = !m.comboChain && !boss && (ab.shape === 'cone' || ab.shape === 'circle') && Math.random() < 0.3 ? ab : null;
      m.comboChain = false;
      return;
    }
    // déplacement
    if (this.roleMove && this.roleMove(m, t, dx, dy, d, dt, mayAttack)) return;
    const keep = m.d.keep;
    const tang = (f) => {                           // pas de côté autour du joueur
      const nx = -dy / (d || 1), ny = dx / (d || 1);
      this.moveMonster(m, m.x + nx * m.strafeDir * 100, m.y + ny * m.strafeDir * 100, f, dt);
    };
    if (keep) {
      if (d < keep[0]) this.moveMonster(m, m.x - dx, m.y - dy, 0.9, dt);
      else if (d > keep[1]) this.moveMonster(m, t.x, t.y, 1, dt);
      else tang(0.45);                              // les tireurs bougent au lieu de rester plantés
    } else if (!mayAttack) {
      // attend son tour en rôdant autour du joueur, à portée moyenne
      if (d < m.r + t.r + 130) this.moveMonster(m, m.x - dx, m.y - dy, 0.55, dt);
      else tang(0.7);
    } else if (d > m.r + t.r + 10) {
      // approche en arc vers sa place autour du joueur (évite l'empilement sur une seule ligne)
      const sx = t.x + Math.cos(m.slot) * (m.r + t.r + 30), sy = t.y + Math.sin(m.slot) * (m.r + t.r + 30);
      this.moveMonster(m, d > 260 ? t.x : sx, d > 260 ? t.y : sy, 1, dt);
    } else if (Object.values(m.acd).some((c) => c > 0.3)) {
      tang(0.5);                                    // au contact mais en recharge : contourne au lieu de rester immobile
    }
  }

  /** Choix de l'attaque parmi celles qui sont prêtes (le mode histoire le remplace). */
  pickAbility(m, t, d, ready) {
    return ready.length > 1 && Math.random() < 0.65 ? ready[1 + Math.floor(Math.random() * (ready.length - 1))] : ready[0];
  }

  separateMonsters() {
    const list = [...this.monsters.values()];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x;
        if (dx > 160 || dx < -160) continue;
        const dy = b.y - a.y;
        const min = (a.r + b.r) * 0.8;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), push = (min - d) * 0.5;
        const ax = (dx / d) * push, ay = (dy / d) * push;
        const wa = a.d.tier === 'boss' ? 0 : 1, wb = b.d.tier === 'boss' ? 0 : 1;
        if (wa) { a.x -= ax * (wb ? 1 : 2); a.y -= ay * (wb ? 1 : 2); }
        if (wb) { b.x += ax * (wa ? 1 : 2); b.y += ay * (wa ? 1 : 2); }
      }
    }
    // frontières : arène + Sanctuaire
    const lim = this.R - 30, safe = C.SAFE_RADIUS;
    for (const m of list) {
      const dc = hyp(m.x, m.y) || 1;
      if (dc > lim - m.r) { const s = (lim - m.r) / dc; m.x *= s; m.y *= s; }
      else if (dc < safe + m.r) { const s = (safe + m.r) / dc; m.x *= s; m.y *= s; }
    }
  }

  // ---------------------------------------------------------------
  //  Morts et récompenses
  // ---------------------------------------------------------------
  killMonster(m, src) {
    if (m.dead) return;
    m.dead = true;
    this.monsters.delete(m.id);
    this.emit({ e: 'die', x: m.x, y: m.y, t: MONSTER_KEYS.indexOf(m.type), r: m.r, boss: m.d.tier === 'boss' ? 1 : 0 });
    // récompense : le tueur + tous ceux qui ont infligé au moins 8% des PV
    const winners = new Set();
    if (src && src.isPlayer) winners.add(src.id);
    for (const [pid, dmg] of Object.entries(m.dmgBy)) {
      if (dmg >= m.maxHp * 0.08) winners.add(Number(pid));
    }
    if (m.d.zoneBoss) {
      this.zoneBossAt[m.type] = this.time + C.ZONE_BOSS_RESPAWN;
      this.emit({ e: 'chest', x: m.x, y: m.y, z: m.zb });
    }
    if (m.d.tier === 'boss' && !m.d.zoneBoss) {
      const names = [];
      for (const pid of winners) { const p = this.players.get(pid); if (p) names.push(p.name); }
      this.system(`🏆 ${m.d.name} a été vaincu par ${names.join(', ') || 'un héros'} !`);
      this.boss = null;
      this.bossT = C.BOSS_INTERVAL;
    } else if (m.d.zoneBoss) {
      const names = [];
      for (const pid of winners) { const p = this.players.get(pid); if (p) names.push(p.name); }
      this.system(`🏆 ${m.d.name} est tombé ! ${names.join(', ') || 'Un héros'} ouvre le coffre de la zone ${m.zb + 1}.`);
    }
    const wp = [];
    for (const pid of winners) {
      const p = this.players.get(pid);
      if (p) { this.awardMonster(p, m); wp.push(p); }
    }
    if (wp.length && !m.minion) Social.shareXp(wp, m, this, () => [...this.players.values()]);
  }

  awardMonster(p, m) {
    const d = m.d;
    const boss = d.tier === 'boss';
    const rw = R.monsterRewards(m.level, d, m.champion);
    if (m.minion) { rw.xp = Math.floor(rw.xp * 0.2); rw.gold = Math.floor(rw.gold * 0.2); }
    const lf = R.levelFactor(m.level - p.level);      // monstre bien plus faible que toi : récompense réduite
    rw.xp = Math.max(1, Math.floor(rw.xp * lf * (p.pas.xp || 1) * Social.xpBonus(p, m.x, m.y, () => [...this.players.values()])));      // Aventurier : Débrouillard
    rw.gold = Math.max(1, Math.floor(rw.gold * lf * (p.pas.gold || 1)));
    const loot = { t: 'loot', xp: rw.xp, gold: rw.gold, mat: 0, stones: 0, crystals: 0, relics: 0, items: [], sold: 0, from: d.zoneBoss ? 'Coffre : ' + d.name : d.name };
    p.gold += rw.gold;
    p.pveKills++;
    if (boss) p.bossKills++;
    if (!m.minion) {
      Quests.progress(p, 'kill');
      if (d.tier === 'elite' || m.champion) Quests.progress(p, 'elite');
      if (boss) Quests.progress(p, 'boss');
    }
    p.addKill(m.type);
    if (!m.minion) {
      // ressources
      const matChance = boss ? 1 : d.tier === 'elite' ? 0.8 : 0.35;
      if (Math.random() < matChance) loot.mat = 1 + Math.floor(Math.random() * (2 + m.level / 30)) * (boss ? 6 : d.tier === 'elite' ? 3 : 1);
      if (Math.random() < (d.stone !== undefined ? d.stone : 0.06)) loot.stones = boss ? 3 + Math.floor(Math.random() * 4) : 1;
      if (Math.random() < (d.crystal || 0)) loot.crystals = boss ? 5 + Math.floor(Math.random() * 6) : 1 + Math.floor(Math.random() * 2);
      if (boss && Math.random() < (d.relic || 0)) loot.relics = 1 + (Math.random() < 0.3 ? 1 : 0);
      p.materials += loot.mat; p.stones += loot.stones; p.crystals += loot.crystals; p.relics += loot.relics;
      // objets
      const rolls = [];
      if (boss) {
        rolls.push({ min: 2, max: d.maxRar, bias: 1 });
        if (Math.random() < 0.2) rolls.push({ min: 1, max: Math.min(5, d.maxRar), bias: 1 });
        if (d.zoneBoss) { for (let i = 0; i < 2; i++) rolls.push({ min: 3, max: d.maxRar, bias: 1.1 }); }   // le coffre de zone
      } else if (Math.random() < d.drop * 0.3 * Math.min(1, lf) * (m.champion ? 1.5 : 1)) {
        rolls.push({ min: 0, max: Math.min(7, d.maxRar), bias: 1 });
      }
      for (const rr of rolls) {
        const item = Items.generateItem({ ilvl: m.level, rarity: Items.rollRarity(rr) });
        if (p.inventoryCount() >= C.INVENTORY_SIZE) {
          const v = Items.sellValue(item); // inventaire plein : vente automatique
          p.gold += v; loot.sold += v;
        } else {
          const id = p.addItem(item);
          loot.items.push(p.clientItem(id));
          if (item.r >= 5) this.system(`✨ ${p.name} a obtenu ${item.nm} (${R.RARITIES[item.r].name}) !`);
        }
      }
    }
    const lv = p.gainXp(rw.xp);
    if (lv) {
      loot.lvl = p.level;
      this.emit({ e: 'lvl', x: p.x, y: p.y, id: p.id });
    }
    p.meDirty = true; p.dirty = true;
    if (loot.items.length || boss) { try { p.save(); } catch (e) { console.error(e); } }
    p.send(loot);
  }

  killPlayer(p, src) {
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    // v1.37 : la mort coûte cher. Attente plus longue (monte avec le niveau et les morts rapprochées),
    // perte de crédits et d'XP, et on revient affaibli.
    const nowT = this.time;
    p.recentDeaths = (p.recentDeaths || []).filter((t) => nowT - t < 120);
    p.recentDeaths.push(nowT);
    p.respawnT = Math.min(25, 6 + Math.min(8, p.level * 0.1) + 3 * (p.recentDeaths.length - 1));
    p.killStreak = 0;
    this.resetSkillState(p);
    p.deaths++;
    p.input.atk = false;
    p.dirty = true; p.meDirty = true;
    this.emit({ e: 'die', x: p.x, y: p.y, t: -1, r: p.r, boss: 0 });
    let killer = '';
    if (src && src.isPlayer) {
      killer = src.name;
      this.pvpKill(src, p);
    } else if (src) {
      killer = src.d ? src.d.name : '???';
    }
    const goldLoss = Math.floor(p.gold * (src && src.isPlayer ? 0.05 : 0.1));
    p.gold -= goldLoss;
    const xpLoss = Math.floor(p.xp * 0.25);   // 25 % de l'XP du niveau en cours (on ne perd jamais de niveau)
    p.xp -= xpLoss;
    p.send({ t: 'dead', by: killer, wait: p.respawnT });
    p.send({ t: 'note', m: `Mort : -${goldLoss} crédits, -${xpLoss} XP. Tu reviens affaibli.` });
  }

  pvpKill(k, v) {
    k.pvpKills++;
    v.pvpDeaths++;
    const key = k.id + ':' + v.id;
    const last = this.pvpLast.get(key) || -999;
    this.pvpLast.set(key, this.time);
    let note;
    if (this.time - last < 120) {
      note = 'Même adversaire vaincu récemment : pas de récompense.';
    } else {
      const exp = 1 / (1 + Math.pow(10, (v.rating - k.rating) / 400));
      const delta = Math.round(32 * (1 - exp));
      k.rating += delta;
      v.rating = Math.max(0, v.rating - Math.round(delta * 0.6));
      // v1.29 : récompenses d'arène nettement plus généreuses + série de victoires
      k.killStreak = (k.killStreak || 0) + 1;
      const ks = Math.min(k.killStreak - 1, 10);
      const lvRatio = clamp(v.level / k.level, 0.3, 2.5);
      let gold = Math.floor((40 + 14 * v.level) * (1 + 0.15 * ks) * lvRatio);
      const xp = Math.floor(R.xpToNext(k.level) * 0.06 * clamp(v.level / k.level, 0.2, 3) * (1 + 0.1 * ks));
      let bonus = '';
      const vs = v.killStreak || 0;
      if (vs >= 3) { const b = vs * 60; gold += b; bonus += ` Prime pour la série brisée de ${v.name} : +${b} crédits.`; }
      let cr = 0;
      if (Math.random() < 0.25 + 0.05 * ks) { cr = 1 + (ks >= 4 ? 1 : 0); k.crystals += cr; bonus += ` +${cr} cristal${cr > 1 ? 'ux' : ''}.`; }
      k.gold += gold;
      const lv = k.gainXp(xp);
      if (lv) this.emit({ e: 'lvl', x: k.x, y: k.y, id: k.id });
      note = `Victoire : +${gold} crédits, +${xp} XP, ${delta >= 0 ? '+' : ''}${delta} points de classement.${k.killStreak >= 2 ? ` Série : ${k.killStreak} !` : ''}${bonus}`;
      if (k.killStreak >= 3) this.broadcast({ t: 'feed', m: `🔥 ${k.name} est en série de ${k.killStreak} victoires !` });
    }
    v.killStreak = 0;
    k.send({ t: 'note', m: note });
    this.broadcast({ t: 'feed', m: `⚔ ${k.name} a vaincu ${v.name}` });
    k.meDirty = true; k.dirty = true;
    v.meDirty = true; v.dirty = true;
  }

  // ---------------------------------------------------------------
  //  Boucle principale
  // ---------------------------------------------------------------
  tick(dt) {
    this.time += dt;
    this.tickNo++;
    for (const p of this.players.values()) this.updatePlayer(p, dt);
    if (this.mode === 'pve') { this.updateSpawner(dt); this.updateBoss(dt); this.updateZoneBosses(); }
    const mdt = dt * (this.monsterTimeScale ?? 1);
    for (const m of [...this.monsters.values()]) if (!m.dead) this.updateMonster(m, mdt);
    this.separateMonsters();
    // vitesse réelle des cibles (sert à anticiper leur mouvement quand on les vise)
    const sm = Math.min(1, dt * 12);
    for (const e of [...this.monsters.values(), ...this.players.values()]) {
      if (e.lx === undefined) { e.lx = e.x; e.ly = e.y; e.mvx = 0; e.mvy = 0; }
      e.mvx += ((e.x - e.lx) / dt - e.mvx) * sm; e.mvy += ((e.y - e.ly) / dt - e.mvy) * sm;
      e.lx = e.x; e.ly = e.y;
    }
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.cleanup(dt);
    this.sendSnapshots();
    this.events.length = 0;
    this.autosave(dt);
  }

  updatePlayer(p, dt) {
    p.playtime += dt;
    if (this.mode === 'pve' && p.alive) {
      const zi = R.zoneIndex(hyp(p.x, p.y));
      if (zi !== p.zoneIdx) {
        const first = p.zoneIdx === undefined;
        p.zoneIdx = zi;
        const z = R.PVE_ZONES[zi];
        if (!first || zi > 0) p.send({ t: 'note', m: `Zone ${zi + 1} : ${z.name} (monstres niv. ${z.lmin}-${z.lmax})${zi >= 2 ? ' - attention, ça devient dangereux !' : ''}` });
      }
    }
    if (!p.alive) {
      p.respawnT -= dt;
      if (p.respawnT <= 0) this.respawn(p, false);
      return;
    }
    p.atkCd = Math.max(0, p.atkCd - dt);
    p.bloom = Math.max(0, p.bloom - 0.45 * dt);
    if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloadT = 0; p.ammo = p.wst.mag; this.sendAmmo(p); } }
    p.potCd = Math.max(0, p.potCd - dt);
    for (const k in p.consCd) if (p.consCd[k] > 0) p.consCd[k] = Math.max(0, p.consCd[k] - dt);
    if (p.regenT > 0) { p.regenT -= dt; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * p.regenPct * dt); }
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.dodgeT = Math.max(0, (p.dodgeT || 0) - dt);
    p.parryT = Math.max(0, p.parryT - dt);
    p.parryCd = Math.max(0, p.parryCd - dt);
    p.chargeCd = Math.max(0, p.chargeCd - dt);
    p.riposteT = Math.max(0, p.riposteT - dt);
    p.stunT = Math.max(0, p.stunT - dt);
    if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) { p.combo = 0; p.streak = 0; } }
    if (p.charging) {
      p.chargeT = Math.min(R.CHARGE.max, p.chargeT + dt);
      p.chargeHold += dt;
      if (p.chargeHold > R.CHARGE.holdLimit || p.stunT > 0) this.cancelCharge(p);
    }
    for (let i = 0; i < p.cds.length; i++) if (p.cds[i] > 0) p.cds[i] = Math.max(0, p.cds[i] - dt);
    if (p.cheats) {                           // options de triche de l'admin
      if (p.cheats.god) p.hp = p.maxHp;
      if (p.cheats.energy) p.energy = p.maxEnergy;
      if (p.cheats.nocd) { p.cds.fill(0); p.atkCd = 0; p.dashCd = 0; p.parryCd = 0; p.potCd = 0; }
    }
    if (p.rageT > 0) p.rageT -= dt;
    if (p.warT > 0) p.warT -= dt;
    if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) p.shield = 0; }
    if (p.slowT > 0) p.slowT -= dt;
    // mouvement
    if (p.lgT > 0) {
      const step = Math.min(dt, p.lgT);
      const d = p.lgDist * step / 0.16;
      this.walk(p, p.x + Math.cos(p.lgA) * d, p.y + Math.sin(p.lgA) * d);
      p.lgT -= dt;
    } else if (p.sdT > 0 && this.shadowMove) {
      this.shadowMove(p, dt);   // mode histoire : bond de l'assassin
    } else if (p.dashT > 0) {
      const sp = R.DODGE.dist / R.DODGE.dur;
      const step = Math.min(dt, p.dashT);
      this.walk(p, p.x + p.dashDx * sp * step, p.y + p.dashDy * sp * step);
      p.dashT -= dt;
    } else {
      const bonus = p.st.spd + (p.rageT > 0 ? R.SKILL_DEFS.rage.spd : 0);
      const slow = p.slowT > 0 ? 1 - p.slowAmt : 1;
      const act = p.stunT > 0 ? 0 : p.charging ? R.CHARGE.moveMult : p.parryT > 0 ? R.PARRY.moveMult : 1;
      const speed = R.PLAYER_SPEED * (1 + bonus / 100) * slow * act * (p.riding ? ({ wolf: 1.6, golem: 1.35 }[p.rideKind] || 1.85) : 1) * (p.cheats && p.cheats.speed ? 2.2 : 1);
      this.walk(p, p.x + p.input.mx * speed * dt, p.y + p.input.my * speed * dt);
    }
    const dc = hyp(p.x, p.y), lim = this.R - p.r - 6;
    if (dc > lim) { p.x *= lim / dc; p.y *= lim / dc; }
    this.vertical(p, dt);
    // attaque automatique tant que le clic est maintenu
    const safe = this.inSafe(p);
    if (p.input.atk && p.atkCd <= 0 && !safe && p.stunT <= 0 && p.parryT <= 0 && !p.charging && p.reloadT <= 0) this.playerAttack(p);
    // régénération
    p.energy = Math.min(p.maxEnergy, p.energy + 14 * (p.pas.energyRegen || 1) * dt);
    if (p.pas.regen && !safe) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * p.pas.regen * dt);   // arbre : Trousse de secours
    if (safe) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1 * dt);
    else if (this.time - p.lastDmgT > 5) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.012 * dt);
  }

  sendSnapshots() {
    const vr = C.VIEW_RADIUS;
    const mmNow = this.tickNo % 10 === 0;
    let mmPlayers = null;
    if (mmNow) {
      mmPlayers = [];
      for (const q of this.players.values()) if (q.alive) mmPlayers.push([Math.round(q.x), Math.round(q.y), q.id]);
    }
    const bs = this.boss && this.monsters.has(this.boss.id)
      ? { n: this.boss.d.name, k: MONSTER_KEYS.indexOf(this.boss.type), h: Math.ceil(this.boss.hp), H: this.boss.maxHp, x: Math.round(this.boss.x), y: Math.round(this.boss.y), l: this.boss.level }
      : null;
    for (const p of this.players.values()) {
      const pl = [], mo = [], pr = [], ev = [];
      const seen = new Set();
      for (const q of this.players.values()) {
        if (q === p) continue;
        if (hyp(q.x - p.x, q.y - p.y) > vr) continue;
        seen.add(q.id);
        const e = {
          i: q.id, x: Math.round(q.x), y: Math.round(q.y), z: Math.round(q.h || 0), a: Math.round(q.aim * 100) / 100, h: Math.ceil(q.hp), H: q.maxHp, l: q.level, v: q.vis,
          f: (q.alive ? 0 : 1) | (q.invuln > 0 ? 2 : 0) | (q.rageT > 0 ? 4 : 0) | (q.slowT > 0 ? 8 : 0) | (q.parryT > 0 ? 16 : 0) | (q.stunT > 0 ? 32 : 0) | (q.shield > 0 ? 64 : 0) | (q.warT > 0 ? 128 : 0),
          cl: R.CLASS_IDS.indexOf(q.cls), sk: q.skin | 0, sc: q.skinColor | 0,
        };
        if (this.mode === 'story' && q.story && q.story.cls) { e.sy = q.story.cls; e.sw = q.story.wpn; }   // histoire à plusieurs : modèle et arme de la classe
        if (q.smHash) e.sm = q.smHash;
        if (q.charging) e.ch = Math.round((q.chargeT / R.CHARGE.max) * 100);
        if (!p.knownPl.has(q.id)) { e.n = q.name; p.knownPl.add(q.id); }
        pl.push(e);
      }
      for (const id of p.knownPl) if (!seen.has(id)) p.knownPl.delete(id);
      for (const m of this.monsters.values()) {
        if (hyp(m.x - p.x, m.y - p.y) > vr + m.r) continue;
        mo.push({
          i: m.id, t: MONSTER_KEYS.indexOf(m.type), x: Math.round(m.x), y: Math.round(m.y), a: Math.round(m.ang * 100) / 100,
          h: Math.ceil(m.hp), H: m.maxHp, l: m.level,
          s: m.state === 'wind' ? 2 : m.state === 'rec' || m.state === 'dash' ? 3 : m.target ? 1 : 0,
          w: m.state === 'wind' ? Math.round((1 - m.windT / m.windMax) * 100) / 100 : 0,
          c: (m.champion ? 1 : 0) | (m.d.tier === 'boss' ? 2 : 0) | (m.enraged ? 4 : 0) | (m.slowT > 0 ? 8 : 0) | (m.minion ? 16 : 0) | (m.d.tier === 'elite' ? 32 : 0) | (m.stunT > 0 ? 64 : 0),
        });
      }
      for (const b of this.projectiles) {
        if (hyp(b.x - p.x, b.y - p.y) > vr) continue;
        pr.push({ i: b.id, x: Math.round(b.x), y: Math.round(b.y), a: Math.round(b.a * 100) / 100, k: b.pr, r: b.r, z: Math.round(b.z), e: Math.round(Math.atan2(b.vz, b.speed) * 100) / 100 });
      }
      for (const e of this.events) {
        if (hyp(e.x - p.x, e.y - p.y) <= vr + 300) ev.push(e);
      }
      const snap = {
        t: 's', k: this.tickNo,
        you: {
          x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.h || 0), jm: p.jm | 0, ca: p.climb ? Math.round(p.climb.ang * 100) / 100 : undefined, h: Math.ceil(p.hp), H: p.maxHp,
          en: Math.floor(p.energy), E: p.maxEnergy,
          cd: p.cds.map((c) => Math.round(c * 10) / 10), pot: Math.round(p.potCd * 10) / 10, cc: [p.consCd.adren || 0, p.consCd.plate || 0, p.consCd.ration || 0, p.consCd.drink || 0].map((x) => Math.round(x)), dash: Math.round(p.dashCd * 10) / 10,
          rd: p.riding ? 1 : 0, rk: p.riding ? (p.rideKind || 'kitsune') : undefined, dead: p.alive ? 0 : 1, rt: Math.round(p.respawnT * 10) / 10, inv: p.invuln > 0 ? 1 : 0,
          rage: p.rageT > 0 ? Math.round(p.rageT * 10) / 10 : 0, slow: p.slowT > 0 ? 1 : 0,
          gd: Math.round(p.parryT * 100) / 100, pcd: Math.round(p.parryCd * 10) / 10, rip: Math.round(p.riposteT * 10) / 10,
          cmb: p.combo, str: p.streak, cmt: Math.round(Math.max(0, p.comboT) * 10) / 10,
          chg: p.charging ? Math.round((p.chargeT / R.CHARGE.max) * 100) : -1, ccd: Math.round(p.chargeCd * 10) / 10, stn: Math.round(p.stunT * 10) / 10,
          v: p.vis,
          shd: p.shield > 0 ? Math.ceil(p.shield) : 0, war: p.warT > 0 ? Math.round(p.warT * 10) / 10 : 0,
        },
        pl, mo, pr, ev, bs,
      };
      if (mmNow) snap.mm = mmPlayers;
      if (this.decorateSnap) this.decorateSnap(p, snap);
      p.send(snap);
      if (p.meDirty && this.tickNo % 5 === 0) {
        p.meDirty = false;
        p.send({ t: 'me', me: p.me() });
      }
      if (p.questDirty && this.tickNo % 10 === 0) {
        p.questDirty = false;
        p.send(Quests.view(p));
      }
    }
  }

  autosave(dt) {
    this.saveT += dt;
    if (this.saveT < 2) return;
    this.saveT = 0;
    const now = Date.now();
    const every = C.AUTOSAVE_SEC * 1000;
    for (const p of this.players.values()) {
      // enregistrement immédiat après un gain de niveau, sinon toutes les AUTOSAVE_SEC secondes
      if (p.dirty && (p.urgent || now - p.lastSave > every)) {
        try { p.save(); if (this.mode === 'story') p.send({ t: 'saved' }); } catch (e) { console.error('Erreur de sauvegarde automatique', e); }
      }
    }
  }

  saveAll() {
    for (const p of this.players.values()) {
      try { p.save(); } catch (e) { console.error('Erreur de sauvegarde', e); }
    }
  }
}

module.exports = { World, MONSTER_KEYS };
