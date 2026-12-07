'use strict';
// ============================================================
//  Réglages du serveur (modifiables par variables d'environnement)
//  Exemple : PORT=8080 npm start
// ============================================================
const path = require('path');
const env = process.env;
const num = (key, def) => (env[key] !== undefined && env[key] !== '' ? Number(env[key]) : def);

module.exports = {
  PORT: num('PORT', 3000),
  HOST: env.HOST || '0.0.0.0',
  DB_PATH: env.DB_PATH || path.join(__dirname, '..', 'data', 'eternal-arena.db'),

  // --- Sauvegarde ---
  AUTOSAVE_SEC: num('EA_AUTOSAVE_SEC', 4),            // un joueur modifié est enregistré au plus tard toutes les N secondes
  BACKUP_DIR: env.EA_BACKUP_DIR || path.join(__dirname, '..', 'data', 'backups'),
  BACKUP_HOURS: num('EA_BACKUP_HOURS', 6),             // copie de sécurité automatique (0 = désactivée)
  BACKUP_KEEP: num('EA_BACKUP_KEEP', 8),               // nombre de copies conservées

  // --- Boucle de jeu ---
  TICK_RATE: 20,            // mises à jour du monde par seconde
  MAX_PLAYERS: num('EA_MAX_PLAYERS', 100),

  // --- Arène ---
  ARENA_RADIUS: 2200,       // rayon de l'arène des joueurs (PvP)
  PVE_RADIUS: 7800,         // rayon de la plaine des monstres (PvE)
  SAFE_RADIUS: 180,         // Sanctuaire central : aucun combat, soin rapide
  VIEW_RADIUS: 1500,        // distance à laquelle un joueur voit les autres entités

  // --- Combat ---
  NEWBIE_LEVEL: num('EA_NEWBIE_LEVEL', 5), // en dessous, un joueur ne peut pas être attaqué par un autre joueur
  PVP_DAMAGE_MULT: 0.5,     // les combats entre joueurs durent un peu plus longtemps

  // --- Monstres ---
  MAX_MONSTERS: 140,
  MONSTERS_PER_PLAYER: 7,   // nombre de monstres maintenus autour de chaque joueur (jamais d'arène vide)
  ZONE_BOSS_RESPAWN: num('EA_ZB_RESPAWN', 420),   // secondes avant le retour d'un boss de zone
  BOSS_INTERVAL: num('EA_BOSS_INTERVAL', 480),       // secondes entre deux boss
  BOSS_FIRST_DELAY: num('EA_BOSS_FIRST', 150),       // délai avant le premier boss
  BOSS_LIFETIME: 600,       // un boss repart s'il n'est pas vaincu

  // --- Boutique ---
  SHOP_ROTATION_MIN: num('EA_SHOP_ROTATION_MIN', 30),  // le marchand change son stock toutes les N minutes

  // --- Inventaire ---
  INVENTORY_SIZE: 80,

  // --- Récompenses des meilleurs joueurs ---
  REWARD_INTERVAL: num('EA_REWARD_INTERVAL', 24 * 3600), // en secondes

  // --- Sécurité ---
  MAX_PAYLOAD: 4096,        // taille maximale d'un message reçu
  SESSION_DAYS: 14,
  TRUST_PROXY: env.TRUST_PROXY === '1', // à activer derrière un hébergeur (Render, etc.)
};
