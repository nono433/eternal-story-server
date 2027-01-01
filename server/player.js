'use strict';
// ============================================================
//  Un joueur connecté : progression sauvegardée + état de combat.
//  Les statistiques sont TOUJOURS recalculées par le serveur
//  à partir du niveau et de l'équipement : le client ne peut pas les modifier.
// ============================================================
const R = require('./rules');
const ST = require('./storytree');
const SaveFile = require('./savefile');
const Items = require('./items');
const DB = require('./db');
const C = require('./config');
const Quests = require('./quests');

class Player {
  constructor(loaded, send) {
    const r = loaded.row;
    this.isPlayer = true;
    this.send = send;
    // --- progression (sauvegardée) ---
    this.id = r.account_id;
    this.name = r.name;
    this.level = r.level;
    this.xp = r.xp;
    this.gold = r.gold;
    this.crystals = r.crystals;
    this.materials = r.materials;
    this.stones = r.stones;
    this.relics = r.relics;
    this.potions = r.potions;
    this.adren = r.adren | 0; this.plates = r.plates | 0; this.rations = r.rations | 0; this.drinks = r.drinks | 0;
    this.consCd = {}; this.regenT = 0; this.regenPct = 0;
    this.cls = Object.hasOwn(R.CLASSES, r.class) ? r.class : R.DEFAULT_CLASS;
    this.classChanges = r.class_changes | 0;
    this.cl = R.CLASSES[this.cls];
    this.kit = this.cl.kit.map((id) => R.SKILL_DEFS[id]);
    this.skillPoints = r.skill_points;
    this.skills = r.skills || {};
    { // version 3D : conversion des anciennes compétences de corps à corps, puis remboursement de ce qui n'existe plus
      const map = R.SKILL_REMAP[this.cls] || {};
      for (const [from, to] of Object.entries(map)) {
        if (this.skills[from]) { this.skills[to] = Math.max(this.skills[to] | 0, this.skills[from] | 0); delete this.skills[from]; this.dirty = true; }
      }
      for (const sid of Object.keys(this.skills)) {
        if (!this.cl.kit.includes(sid)) { this.skillPoints = (this.skillPoints | 0) + (this.skills[sid] | 0); delete this.skills[sid]; this.dirty = true; }
      }
    }
    this.pveKills = r.pve_kills;
    this.bossKills = r.boss_kills;
    this.pvpKills = r.pvp_kills;
    this.pvpDeaths = r.pvp_deaths;
    this.deaths = r.deaths;
    this.dmgTotal = r.dmg_total;
    this.rating = r.rating;
    this.power = r.power;
    this.playtime = r.playtime;
    this.parries = r.parries | 0;
    this.bestCombo = r.best_combo | 0;
    this.kills = loaded.kills || {};
    this.killsPending = {};
    // --- boutique : achats du jour (sauvegardés) ; marchand et rachat (liés à la connexion) ---
    this.shopData = r.shop && typeof r.shop === 'object' ? r.shop : {};
    // --- mode histoire : progression totalement séparée (niveau, XP, étape, arme) ---
    const raw = r.story && typeof r.story === 'object' ? r.story : {};
    // emplacements de sauvegarde (3) : chacun a sa classe et sa progression
    if (Array.isArray(raw.slots)) {
      this.slots = [0, 1, 2].map((k) => (raw.slots[k] && typeof raw.slots[k] === 'object' && Object.keys(raw.slots[k]).length ? raw.slots[k] : null));
      this.slotCur = Math.max(0, Math.min(2, raw.cur | 0));
    } else {
      this.slots = [Object.keys(raw).length ? raw : null, null, null];   // ancienne sauvegarde : elle devient l'emplacement 1
      this.slotCur = 0;
    }
    let so = this.slots[this.slotCur] || {};
    const bk = SaveFile.read(r.account_id, this.slotCur);   // copie de sécurité : utilisée si elle est plus avancée que la base de données
    if (bk && (!so.cls || SaveFile.newer(bk, so))) { so = bk; console.log(`Progression de l'histoire du compte n°${r.account_id} (emplacement ${this.slotCur + 1}) restaurée depuis la copie de sécurité.`); }
    this.loadStory(so);
    this.inStory = false;
    this.buyback = [];
    this.bbSeq = 0;
    // --- quêtes quotidiennes (sauvegardées) ---
    this.questData = r.quests && typeof r.quests === 'object' ? r.quests : {};
    this.questDirty = false;
    // --- touches personnalisées (sauvegardées) ---
    this.keybinds = r.keybinds && typeof r.keybinds === 'object' ? r.keybinds : {};
    // --- points de caractéristiques répartis (sauvegardés) ---
    this.skin = Number.isInteger(r.skin) && r.skin >= 0 && r.skin <= R.SKIN_COUNT ? r.skin : 0;   // apparence (0 = tenue de la classe)
    this.skinColor = Number.isInteger(r.skincolor) && r.skincolor >= 0 && r.skincolor <= R.SKIN_COLOR_COUNT ? r.skincolor : 0;
    this.element = typeof r.element === 'string' && Object.hasOwn(R.ELEMENTS, r.element) ? r.element : '';
    this.elRanks = {};
    try {
      const er = typeof r.elranks === 'string' ? JSON.parse(r.elranks) : (r.elranks || {});
      for (const id of R.ELEMENT_IDS) { const n = Math.floor(Number(er[id])); if (n > 0) this.elRanks[id] = Math.min(n, R.ELEMENT_MAX_RANK); }
    } catch { /* données abîmées : on repart de zéro */ }
    if (this.element && !this.elRanks[this.element]) this.elRanks[this.element] = 1;   // anciens comptes : l'élément choisi passe au rang 1
    this.alloc = {};
    if (r.alloc && typeof r.alloc === 'object') {
      for (const k of R.STAT_IDS) { const n = Math.floor(Number(r.alloc[k])); if (n > 0) this.alloc[k] = Math.min(n, 100000); }
    }
    // --- arme du joueur (v1.73) : une seule arme, dont on améliore les composants à l'établi ---
    this.wpn = { ty: '', mods: {} };
    if (r.wpn && typeof r.wpn === 'object') {
      if (typeof r.wpn.ty === 'string' && Object.hasOwn(R.WEAPONS, r.wpn.ty) && r.wpn.ty !== 'none') this.wpn.ty = r.wpn.ty;
      const mm = r.wpn.mods && typeof r.wpn.mods === 'object' ? r.wpn.mods : {};
      for (const k of R.WEAPON_MOD_IDS) { const n = Math.floor(Number(mm[k])); if (n > 0) this.wpn.mods[k] = Math.min(n, R.WEAPON_MOD_MAX); }
    }
    this.ammo = 0; this.reloadT = 0; this.bloom = 0;
    this.stock = null;
    // --- objets : id -> données ---
    this.items = new Map();
    this.equipped = {}; // slot -> id
    for (const it of loaded.items) {
      this.items.set(it.id, it.data);
      if (it.equipped && R.EQUIP_SLOTS.includes(it.equipped) && !this.equipped[it.equipped]) this.equipped[it.equipped] = it.id;
    }
    // --- état de combat (non sauvegardé) ---
    this.r = R.PLAYER_RADIUS;
    this.x = 0; this.y = 0; this.aim = 0; this.pitch = 0; // pitch : visée haut/bas (radians)
    this.alive = true;
    this.hp = 1; this.energy = 100; this.maxEnergy = 100;
    this.input = { mx: 0, my: 0, atk: false };
    this.atkCd = 0; this.cds = R.SLOT_UNLOCK.map(() => 0); this.potCd = 0; this.dashCd = 0;
    this.dashT = 0; this.dashDx = 0; this.dashDy = 0;
    this.invuln = 0; this.respawnT = 0;
    this.rageT = 0; this.slowT = 0; this.slowAmt = 0;
    // --- adresse : parade, combo, charge, étourdissement ---
    this.parryT = 0; this.parryCd = 0; this.riposteT = 0;
    this.combo = 0; this.streak = 0; this.comboT = 0;
    this.charging = false; this.chargeT = 0; this.chargeHold = 0; this.chargeCd = 0;
    this.stunT = 0;
    this.warT = 0; this.warRed = 0; this.warAtk = 0; this.shield = 0; this.shieldT = 0;
    this.lastDmgT = -99;
    this.dirty = false; this.meDirty = true;
    this.lastSave = Date.now();
    this.lastChat = 0;
    this.connectedAt = Date.now();
    this.recompute();
    this.hp = this.maxHp;
  }

  /** Arme utilisée : celle choisie à l'établi si elle est débloquée, sinon l'arme de départ de la classe. */
  weaponType() {
    const ok = (t) => t && t !== 'none' && (R.WEAPON_UNLOCK[t] || 1) <= this.level;
    if (ok(this.wpn.ty)) return this.wpn.ty;
    return ok(this.cl.starter) ? this.cl.starter : 'pistol4';
  }

  /** Anciens comptes : les armes-objets disparaissent. Celle qui était équipée devient l'arme du joueur, le reste est recyclé. */
  migrateWeapons() {
    let mat = 0, cry = 0, n = 0;
    for (const [id, it] of [...this.items.entries()]) {
      if (R.ITEM_TYPES[it.ty] && R.ITEM_TYPES[it.ty].slot === 'weapon') {
        if (this.equipped.weapon === id && !this.wpn.ty && R.WEAPONS[it.ty] && it.ty !== 'sword') this.wpn.ty = it.ty;
        const y = Items.salvageYield(it);
        mat += y.materials; cry += y.crystals; n++;
        if (this.equipped.weapon === id) delete this.equipped.weapon;
        this.removeItem(id);
      }
    }
    if (n) { this.materials += mat; this.crystals += cry; this.dirty = true; this.urgent = true; this.recompute(); this.legacyNote = `Nouvel établi : tes ${n} anciennes armes ont été recyclées (+${mat} matériaux${cry ? `, +${cry} cristaux` : ''}). Améliore ton arme à l'établi !`; }
  }

  statPointsSpent() { let n = 0; for (const k of R.STAT_IDS) n += (this.alloc[k] | 0) * R.TREE[k].cost; return n; }
  statPointsFree() { return Math.max(0, R.statPointsTotal(this.level) - this.statPointsSpent()); }

  isEquipped(id) { return Object.values(this.equipped).includes(id); }
  slotOfItem(id) { for (const [s, i] of Object.entries(this.equipped)) if (i === id) return s; return null; }
  inventoryCount() { let n = 0; for (const id of this.items.keys()) if (!this.isEquipped(id)) n++; return n; }

  /** Recalcule toutes les statistiques à partir du niveau et de l'équipement. */
  /** Remplit this.story à partir des données d'un emplacement (valeurs vérifiées). */
  loadStory(so) {
    this.story = {
      lvl: Math.max(1, so.lvl | 0 || 1), xp: Math.max(0, Number(so.xp) || 0), stage: Math.max(1, so.stage | 0 || 1),
      cls: R.STORY_CLASSES[so.cls] ? so.cls : '', wpn: R.STORY_CLASSES[so.cls] ? ((typeof so.wpn === 'string' && R.STORY_WEAPONS[so.wpn] && ((Array.isArray(so.own) && so.own.includes(so.wpn)) || so.wpn === R.STORY_CLASSES[so.cls].weapon)) ? so.wpn : R.STORY_CLASSES[so.cls].weapon) : 'dagger', clears: so.clears | 0, best: so.best | 0,
      mi: Math.max(0, Math.min(3, so.mi | 0)),   // prochaine mission de l'histoire (3 = chapitre terminé)
      pos: so.pos && Number.isFinite(Number(so.pos.x)) && Number.isFinite(Number(so.pos.y)) ? { x: Number(so.pos.x), y: Number(so.pos.y) } : null,   // dernière position dans la ville
      qs: so.qs && so.qs.state === 'active' ? { mi: so.qs.mi | 0, state: 'active', gi: Math.max(0, so.qs.gi | 0), ...(typeof so.qs.sq === 'string' ? { sq: so.qs.sq.slice(0, 20) } : {}) } : null,
      gold: Math.max(0, Math.min(9999999, so.gold | 0)), wt: Math.max(0, Math.min(3, so.wt | 0)), mount: so.mount ? 1 : 0, mo: Array.isArray(so.mo) ? so.mo.filter((x) => x === 'wolf' || x === 'golem') : [], mk: ['kitsune', 'wolf', 'golem'].includes(so.mk) ? so.mk : '', chests: Array.isArray(so.chests) ? so.chests.filter((x) => typeof x === 'string').slice(0, 40).map((x) => x.slice(0, 8)) : [], fts: Array.isArray(so.fts) ? so.fts.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 8)) : [], diff: Math.max(0, Math.min(2, so.diff == null ? 1 : so.diff | 0)),
      bonusTp: Math.max(0, Math.min(120, so.bonusTp | 0)),   // points de progression gagnés avec les quêtes annexes
      sqd: Array.isArray(so.sqd) ? so.sqd.filter((x) => typeof x === 'string').slice(0, 30).map((x) => x.slice(0, 20)) : [],   // quêtes annexes terminées
      zd: Array.isArray(so.zd) ? so.zd.filter((x) => typeof x === 'string').slice(0, 40).map((x) => x.slice(0, 12)) : [],   // lieux découverts
      lairs: so.lairs && typeof so.lairs === 'object' ? Object.fromEntries(Object.entries(so.lairs).slice(0, 20).map(([k, v]) => [String(k).slice(0, 12), Math.max(0, Math.min(9999, v | 0))])) : {},   // tanières vidées (nombre de fois)
      free: so.free === 1 ? 1 : so.free === 0 ? 0 : undefined,   // suivi : 1 = exploration libre, 0 = histoire, rien = automatique
      sqa: typeof so.sqa === 'string' ? so.sqa.slice(0, 20) : '',
      titles: Array.isArray(so.titles) ? so.titles.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 40)) : [],   // titres gagnés (quêtes annexes)
      title: typeof so.title === 'string' ? so.title.slice(0, 40) : '',
      auras: Array.isArray(so.auras) ? so.auras.filter((x) => ['leaf', 'wind', 'light'].includes(x)) : [],   // auras gagnées
      aura: ['leaf', 'wind', 'light', ''].includes(so.aura) ? (so.aura || '') : '',   // contrat pris à la guilde (un seul à la fois)   // mission en cours (groupe d'ennemis atteint)
    };
    this.story.tree = ST.sanitize(so.tree, this.story.lvl, this.story.bonusTp, this.story.cls);   // points de statistiques (les rangs de l'ancien arbre sont rendus)
  }

  /** Ce qui est enregistré dans la base : les 3 emplacements. */
  storyBlob() {
    this.slots[this.slotCur] = this.story;
    return { v: 2, cur: this.slotCur, slots: this.slots };
  }

  recompute() {
    if (this.inStory) return this.recomputeStory();
    this.kit = this.cl.kit.map((id) => R.SKILL_DEFS[id]);   // retour aux arènes : compétences de la classe normale
    const b = R.baseStats(this.level);
    const cm = this.cl.mods;
    let hp = b.hp * cm.hp, atk = b.atk * cm.atk, def = b.def * cm.def, crit = b.crit + cm.crit, cdmg = b.cdmg + cm.cdmg, spd = cm.spd;
    // arbre de compétences : somme des effets (par rang)
    const tb = { dmgPct: 0, hpPct: 0, farDmg: 0, dmgRed: 0, regen: 0, energyRegen: 0, skillCost: 0, xp: 0, gold: 0, execute: 0, thorns: 0, lifesteal: 0, haste: 0, cdmg: 0, rof: 0 };
    for (const k of R.STAT_IDS) {
      const rk = this.alloc[k] | 0;
      if (!rk) continue;
      for (const [f, per] of Object.entries(R.TREE[k].fx)) {
        const v = rk * per;
        if (f === 'hp') hp += v; else if (f === 'atk') atk += v; else if (f === 'def') def += v; else if (f === 'crit') crit += v; else if (f === 'spd') spd += v; else if (f === 'cdmg') cdmg += v; else tb[f] += v;
      }
    }
    hp *= 1 + tb.hpPct;
    const sp = { lifesteal: tb.lifesteal, thorns: tb.thorns, execute: tb.execute, haste: tb.haste };
    let weapon = this.weaponType();
    const wsx = R.weaponStats(weapon, this.wpn.mods);
    atk += (5 + 2.4 * this.level) * 1.5 * (wsx.dmgMul);
    crit += wsx.crit;
    const vis = { w: 0, wr: 0, a: -1, h: -1, b: -1, m: -1 };
    for (const slot of R.EQUIP_SLOTS) {
      const id = this.equipped[slot];
      const it = id && this.items.get(id);
      if (!it) continue;
      const e = Items.effectiveStats(it);
      hp += e.hp || 0; atk += e.atk || 0; def += e.def || 0;
      crit += e.crit || 0; cdmg += e.cdmg || 0; spd += e.spd || 0;
      if (it.sp) sp[it.sp] += Items.specialValue(it);
      if (slot === 'weapon') continue;   // plus d'armes-objets
      if (slot === 'armor') vis.a = it.r;
      else if (slot === 'helmet') vis.h = it.r;
      else if (slot === 'boots') vis.b = it.r;
      else if (slot === 'amulet') vis.m = it.r;
    }
    vis.w = R.WEAPON_IDS.indexOf(weapon); vis.wr = R.weaponVisTier(this.wpn.mods);
    for (const k of R.SPECIAL_IDS) sp[k] = Math.min(sp[k], R.SPECIALS[k].cap);
    crit = Math.min(crit, 80);
    spd = Math.min(spd, 50);
    this.st = {
      maxHp: Math.floor(hp), atk: Math.floor(atk), def: Math.floor(def),
      crit: Math.round(crit * 10) / 10, cdmg: Math.round(cdmg * 10) / 10, spd: Math.round(spd * 10) / 10,
      sp, weapon, rof: Math.round(tb.rof * 10) / 10,
    };
    this.wst = wsx;
    if (this.ammo > wsx.mag || this.ammo === 0 && this.reloadT <= 0) this.ammo = wsx.mag;
    this.maxHp = this.st.maxHp;
    // passifs : ceux de la classe + ceux de l'arbre (lus par world.js)
    const cp = this.cl.passive;
    this.pas = {
      ...cp,
      dmgTaken: (cp.dmgTaken || 1) * (1 - Math.min(tb.dmgRed, 0.5)),
      xp: (cp.xp || 1) + tb.xp, gold: (cp.gold || 1) + tb.gold,
      energyRegen: (cp.energyRegen || 1) * (1 + tb.energyRegen),
      skillCost: (cp.skillCost || 1) * (1 - Math.min(tb.skillCost, 0.5)),
      farDmg: (cp.farDmg || 1) + tb.farDmg, farDist: cp.farDist || 320,
      dmgPct: tb.dmgPct, regen: tb.regen,
    };
    this.def = this.st.def;
    this.vis = [vis.w, vis.wr, vis.a, vis.h, vis.b, vis.m];
    this.power = Math.floor(
      this.st.atk * 3 + this.st.def * 2.5 + this.st.maxHp * 0.25 +
      (this.st.crit / 100) * this.st.atk * 3 + ((this.st.cdmg - 150) / 100) * this.st.atk + this.st.spd * 8,
    );
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    this.meDirty = true;
    this.dirty = true;
  }

  /** Mode histoire : statistiques tirées du NIVEAU D'HISTOIRE seulement (ni équipement, ni arbre, ni arme à feu).
   *  La classe, les compétences et l'élément du joueur restent les siens. */
  /** Compétences du mode histoire de la classe choisie (7, débloquées par le niveau d'histoire). */
  storyKit() { return R.STORY_SKILLS[this.story.cls] || R.STORY_SKILLS.tank; }
  /** Rangs des compétences d'histoire { id: rang } (0 = pas encore débloquée). */
  storyRanks() {
    const out = {};
    this.storyKit().forEach((sk, i) => { const r = R.storySkillRank(this.story.lvl, i); if (r > 0) out[sk.id] = r; });
    return out;
  }

  recomputeStory() {
    this.kit = this.storyKit();
    const L = this.story.lvl;
    const b = R.baseStats(L);
    const sc = R.STORY_CLASSES[this.story.cls];
    const cm = sc ? sc.mods : this.cl.mods;
    const tb = ST.bonuses(this.story.tree || {});     // bonus des points de statistiques (storytree.js)
    const atk = (b.atk * cm.atk + (5 + 2.4 * L) * 1.5 + tb.atk);
    this.st = {
      maxHp: Math.floor((b.hp * cm.hp * 1.5 + tb.hp) * (1 + tb.hpPct)), atk: Math.floor(atk), def: Math.floor(b.def * cm.def + tb.def),
      crit: Math.round(Math.min(80, b.crit + cm.crit + 5 + tb.crit) * 10) / 10, cdmg: Math.round((b.cdmg + cm.cdmg + tb.cdmg) * 10) / 10, spd: Math.round(Math.min(50, cm.spd + tb.spd) * 10) / 10,
      sp: { lifesteal: tb.lifesteal, thorns: tb.thorns, execute: tb.execute, haste: Math.min(60, tb.haste) }, weapon: 'none', rof: 0,
    };
    this.wst = R.weaponStats('none', {});
    this.ammo = this.wst.mag;
    this.maxHp = this.st.maxHp;
    const cp = this.cl.passive;
    this.pas = { ...cp, dmgTaken: (cp.dmgTaken || 1) * (1 - Math.min(tb.dmgRed, 0.5)), xp: 1 + tb.xp, gold: 1, energyRegen: (cp.energyRegen || 1) * 1.4 * (1 + tb.energyRegen), skillCost: (cp.skillCost || 1) * (1 - Math.min(tb.skillCost, 0.5)), farDmg: cp.farDmg || 1, farDist: cp.farDist || 320, dmgPct: tb.dmgPct, regen: tb.regen, heal: tb.heal, range: tb.range, heavy: tb.heavy, fin: tb.fin, skill: tb.skill };
    this.def = this.st.def;
    this.vis = [R.WEAPON_IDS.indexOf('none'), 0, -1, -1, -1, -1];
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    this.meDirty = true;
    this.dirty = true;
  }

  /** XP du mode histoire (ne touche jamais au niveau normal). */
  gainStoryXp(amount) {
    const S = this.story;
    S.xp += amount;
    let gained = 0;
    const before = { hp: this.maxHp, atk: this.st ? this.st.atk : 0, def: this.st ? this.st.def : 0 };
    const lv0 = S.lvl;
    while (S.xp >= R.storyXpToNext(S.lvl) && gained < 200) { S.xp -= R.storyXpToNext(S.lvl); S.lvl++; gained++; }
    if (gained) {
      // nouvelles compétences débloquées par ce niveau
      this.storyKit().forEach((sk, i) => {
        const u = R.STORY_SLOT_UNLOCK[i];
        if (u > lv0 && u <= S.lvl) this.send({ t: 'note', m: `Nouvelle compétence : ${sk.name} (emplacement ${i + 1}). ${sk.desc}` });
      });
      this.recompute(); this.hp = this.maxHp; this.urgent = true;
      // fanfare de niveau : ce que le niveau t'apporte, et les points à répartir dans les stats
      this.send({ t: 'lvlup', lvl: S.lvl, n: gained, hp: this.maxHp - before.hp, atk: this.st.atk - before.atk, def: this.st.def - before.def, tp: ST.free(S.tree || {}, S.lvl, S.bonusTp) });
    }
    this.dirty = true; this.meDirty = true;
    return gained;
  }

  /** Ajoute un objet (écrit en base de données immédiatement). */
  addItem(data) {
    const id = DB.insertItem(this.id, data, null);
    this.items.set(id, data);
    return id;
  }
  removeItem(id) {
    DB.deleteItem(this.id, id);
    this.items.delete(id);
  }
  clientItem(id) { return Items.toClient(id, this.items.get(id), this.slotOfItem(id)); }
  clientItems() { return [...this.items.keys()].map((id) => this.clientItem(id)); }

  /** Profil envoyé au client (jamais modifiable par le client). */
  me() {
    return {
      sy: { lvl: this.story.lvl, stage: this.story.stage, wpn: this.story.wpn, cls: this.story.cls },
      ssk: this.inStory ? { k: this.storyKit().map((sk) => sk.id), n: this.storyKit().map((sk) => sk.name), d: this.storyKit().map((sk) => sk.desc), c: this.storyKit().map((sk) => sk.cd), e: this.storyKit().map((sk) => sk.cost), u: R.STORY_SLOT_UNLOCK, r: this.storyRanks() } : undefined,
      id: this.id, name: this.name, level: this.level, xp: Math.floor(this.xp), xpn: R.xpToNext(this.level),
      gold: this.gold, crystals: this.crystals, materials: this.materials, stones: this.stones, relics: this.relics,
      potions: this.potions, adren: this.adren, plates: this.plates, rations: this.rations, drinks: this.drinks, sp: this.skillPoints, skills: this.skills,
      ap: this.statPointsFree(), alloc: this.alloc, sk: this.skin, sc: this.skinColor, sm: this.smHash || '', el: this.element, elr: this.elRanks, elu: Object.fromEntries(R.ELEMENT_IDS.map((id) => [id, (this.elRanks[id] || 0) >= R.ELEMENT_MAX_RANK ? null : R.elementUpCost(this.elRanks[id] || 0)])), elp: this.element ? R.elementPrice(this.level) : 0, respec: R.respecPrice(this.level),
      st: this.st, power: this.power,
      wp: { ty: this.weaponType(), melee: R.WEAPONS[this.weaponType()].kind === 'melee', mods: this.wpn.mods, am: this.ammo, mag: this.wst.mag, rl: this.reloadT > 0 ? Math.round(this.reloadT * 10) / 10 : 0, rlt: Math.round(this.wst.reload * 10) / 10, cap: R.weaponModCap(this.level), cost: Object.fromEntries(R.WEAPON_MOD_IDS.map((k) => [k, (this.wpn.mods[k] | 0) >= R.WEAPON_MOD_MAX ? null : R.weaponModCost(this.wpn.mods[k] | 0, this.level)])), st: { interval: Math.round(this.wst.interval * 100) / 100, mag: this.wst.mag, reload: Math.round(this.wst.reload * 10) / 10, bloom: Math.round(this.wst.bloomPerShot * 1000) / 1000, range: Math.round(R.WEAPONS[this.weaponType()].range * this.wst.rangeMul), dmg: Math.round(this.wst.dmgMul * 100), crit: this.wst.crit }, base: { interval: R.WEAPONS[this.weaponType()].interval, mag: this.wst.magBase, reload: Math.round(this.wst.reloadBase * 10) / 10, bloom: Math.round((0.010 + 0.02 * Math.min(1, R.WEAPONS[this.weaponType()].mult)) * 1000) / 1000, range: R.WEAPONS[this.weaponType()].range, dmg: 100, crit: 0 } },
      stats: {
        pve: this.pveKills, boss: this.bossKills, pvp: this.pvpKills, pvpd: this.pvpDeaths, deaths: this.deaths,
        dmg: Math.floor(this.dmgTotal), parry: this.parries, combo: this.bestCombo, rating: this.rating, time: Math.floor(this.playtime), kills: this.mergedKills(),
      },
      shop: {
        potion: R.potionPrice(this.level), stone: R.stonePrice(this.level), mat10: R.materialsPrice10(this.level),
      },
      cls: this.cls, clsFree: this.classChanges === 0, clsCost: R.classChangeCost(this.level),
      qa: Quests.claimable(this),
      invCap: C.INVENTORY_SIZE,
    };
  }
  mergedKills() {
    const out = { ...this.kills };
    for (const [k, n] of Object.entries(this.killsPending)) out[k] = (out[k] || 0) + n;
    return out;
  }
  addKill(mtype) {
    this.killsPending[mtype] = (this.killsPending[mtype] || 0) + 1;
  }

  /** Gagne de l'expérience ; renvoie le nombre de niveaux gagnés. */
  gainXp(amount) {
    this.xp += amount;
    const oldLevel = this.level;
    let gained = 0;
    while (this.xp >= R.xpToNext(this.level) && gained < 500) {
      this.xp -= R.xpToNext(this.level);
      this.level++;
      this.skillPoints++;
      gained++;
    }
    if (gained) {
      this.recompute();
      this.hp = this.maxHp;
      this.urgent = true; // un niveau gagné est enregistré tout de suite
      try {
        const list = R.unlocksBetween(this.kit, oldLevel, this.level);
        if (list.length) this.send({ t: 'unlock', l: list.slice(0, 14), more: Math.max(0, list.length - 14) });
      } catch (e) { console.error(e); }
    }
    this.meDirty = true;
    this.dirty = true;
    return gained;
  }

  save() {
    DB.savePlayerRow(this);
    if (this.story && this.story.cls) SaveFile.write(this.id, this.story, this.slotCur);
    if (this.inStory) this.send({ t: 'saved' });
    this.dirty = false;
    this.urgent = false;
    this.lastSave = Date.now();
  }
}

module.exports = { Player };
