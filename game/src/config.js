// VOID BLOOM tuning: every number and colour the game uses, in one place.
// The playfield is a fixed 1280x720 logical arena; the renderer draws in
// these coordinates whatever the window size, so no rule depends on pixels.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 445,
  accel: 2600,
  fireInterval: 0.155,
  twinFireInterval: 0.15,
  bulletSpeed: 800,
  invulnerable: 2.2,
  weaponSeconds: 14,
};

export const LIVES_START = 3;
export const EXTRA_LIFE_EVERY = 15000;

export const CORE = { x: 640, y: 656, radius: 44, maxHp: 100 };

export const NOVA_MAX = 100;
export const NOVA_PER_KILL = 5;
export const NOVA_PER_CARRIER = 12;
export const NOVA_BOSS_DAMAGE = 55;

export const COMBO_WINDOW = 2.6;
export const COMBO_MAX_MULT = 8;

export const ENEMY = {
  shard: { radius: 21, hp: 3, speed: 74, score: 100, coreDamage: 8 },
  mini: { radius: 11, hp: 1, speed: 128, score: 50, coreDamage: 4 },
  dart: { radius: 14, hp: 1, speed: 158, score: 150, coreDamage: 6 },
  carrier: { radius: 31, hp: 11, speed: 36, score: 400, coreDamage: 18 },
};

export const BOSS = { radius: 66, baseHp: 240, hpPerTier: 90, score: 5000, coreDamage: 40 };

export const POWERUP = { radius: 15, fallSpeed: 92, dropChance: 0.09 };

export const POOLS = { bullets: 160, enemyBullets: 220, enemies: 90, particles: 420, popups: 40, powerups: 12 };

export const PALETTE = {
  space: '#070a1c',
  spaceDeep: '#04050e',
  nebulaA: 'rgba(88, 40, 160, 0.30)',
  nebulaB: 'rgba(16, 120, 140, 0.24)',
  nebulaC: 'rgba(190, 40, 110, 0.18)',
  star: '#dfe9ff',
  playerHull: '#bfe9ff',
  playerWing: '#3fa7e0',
  playerGlow: '#6fe3ff',
  bullet: '#aef4ff',
  enemyBullet: '#ff5d8f',
  shard: '#ff4d6d',
  shardDark: '#8f1d3a',
  mini: '#ff8fa3',
  dart: '#ffb347',
  dartDark: '#9a5a12',
  carrier: '#9b6bff',
  carrierDark: '#4c2a8f',
  carrierCore: '#ffd166',
  boss: '#c77dff',
  bossDark: '#3d1a6e',
  bossEye: '#ff3860',
  coreGem: '#ff7ac8',
  corePetal: '#7be0ff',
  corePetalB: '#c77dff',
  powerTwin: '#6fe3ff',
  powerShield: '#8dffb0',
  powerLife: '#ff7ac8',
  powerNova: '#ffd166',
  text: '#f2f6ff',
  muted: '#93a4c4',
  panel: 'rgba(10, 14, 34, 0.78)',
  danger: '#ff3860',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-bloom.best';
