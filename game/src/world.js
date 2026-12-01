// VOID BLOOM's world: the prism skiff, the blooming crystal core it defends,
// waves of geometric shard-creatures, the Hollow Prism boss, powerups, the
// nova bomb, combos and particles. It is a pure simulation — createWorld
// builds it from a seed, step(dt, input) advances one fixed step and returns
// the events that happened (for sound) — so the same seed and inputs always
// give the same game, frame for frame.

import {
  BOSS, COMBO_MAX_MULT, COMBO_WINDOW, CORE, ENEMY, EXTRA_LIFE_EVERY, FIELD,
  LIVES_START, NOVA_BOSS_DAMAGE, NOVA_MAX, NOVA_PER_CARRIER, NOVA_PER_KILL,
  PLAYER, POOLS, POWERUP,
} from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_SHOOT = 'shoot';
export const EVENT_ENEMY_HIT = 'enemy-hit';
export const EVENT_EXPLODE = 'explode';
export const EVENT_BIG_EXPLODE = 'big-explode';
export const EVENT_PLAYER_HIT = 'player-hit';
export const EVENT_CORE_HIT = 'core-hit';
export const EVENT_POWERUP = 'powerup';
export const EVENT_NOVA = 'nova';
export const EVENT_WAVE = 'wave';
export const EVENT_BOSS = 'boss';
export const EVENT_BOSS_DOWN = 'boss-down';
export const EVENT_GAME_OVER = 'game-over';
export const EVENT_EXTRA_LIFE = 'extra-life';

export const POWER_TWIN = 'twin';
export const POWER_SHIELD = 'shield';
export const POWER_LIFE = 'life';
export const POWER_NOVA = 'nova';
const POWER_KINDS = [POWER_TWIN, POWER_SHIELD, POWER_NOVA, POWER_TWIN, POWER_SHIELD, POWER_LIFE];

function makePool(count, make) {
  const pool = [];
  for (let i = 0; i < count; i += 1) pool.push(make());
  return pool;
}

function freeSlot(pool) {
  for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
  return null;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function comboMultiplier(combo) {
  return Math.min(COMBO_MAX_MULT, 1 + Math.floor(combo / 5));
}

export function createWorld(seed) {
  const random = createRandom(seed);

  // The starfield and nebula are part of the world state, generated once
  // from the seed, so every render of the same moment is identical.
  const stars = [];
  for (let i = 0; i < 190; i += 1) {
    const layer = i % 3;
    stars.push({
      x: range(random, 0, FIELD.width),
      y: range(random, 0, FIELD.height),
      layer,
      size: layer === 2 ? range(random, 1.6, 2.6) : range(random, 0.7, 1.6),
      twinkle: range(random, 0, Math.PI * 2),
    });
  }
  const nebulae = [
    { x: 250, y: 150, r: 340, kind: 0, drift: 3.1 },
    { x: 1030, y: 210, r: 390, kind: 1, drift: 2.2 },
    { x: 640, y: 560, r: 460, kind: 2, drift: 1.4 },
    { x: 130, y: 520, r: 260, kind: 1, drift: 2.6 },
    { x: 1160, y: 540, r: 280, kind: 0, drift: 1.9 },
  ];

  const state = {
    seed,
    time: 0,
    phase: 'play', // play | over
    score: 0,
    lives: LIVES_START,
    wave: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    nova: 0,
    coreHp: CORE.maxHp,
    coreFlash: 0,
    nextLifeAt: EXTRA_LIFE_EVERY,
    starScroll: 0,
    shakeT: 0,
    shakeMag: 0,
    novaFlash: 0,
    banner: { title: '', sub: '', t: 0, max: 0 },
    waveTimer: 0,
    spawnLeft: 0,
    spawnTimer: 0,
    spawnedThisWave: 0,
    bossWave: false,
    overReason: '',
    player: {
      x: FIELD.width / 2, y: 540, vx: 0, vy: 0, radius: PLAYER.radius,
      invuln: 0, fireCd: 0, weapon: 'single', weaponTimer: 0, shield: false,
      alive: true, tilt: 0, thrust: 0,
    },
    boss: { active: false, x: 640, y: -90, hp: 0, maxHp: 1, t: 0, angle: 0, flash: 0, fireCd: 0, burstCd: 0, spawnCd: 0, entered: false },
    stars,
    nebulae,
    bullets: makePool(POOLS.bullets, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 5 })),
    enemyBullets: makePool(POOLS.enemyBullets, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 6 })),
    enemies: makePool(POOLS.enemies, () => ({
      active: false, type: 'shard', x: 0, y: 0, vx: 0, vy: 0, radius: 20,
      hp: 1, maxHp: 1, t: 0, phase: 0, baseX: 0, angle: 0, spin: 0, flash: 0, fireCd: 0, harmless: false,
    })),
    particles: makePool(POOLS.particles, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff', kind: 'spark',
    })),
    popups: makePool(POOLS.popups, () => ({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#ffffff', size: 17 })),
    powerups: makePool(POOLS.powerups, () => ({ active: false, kind: POWER_TWIN, x: 0, y: 0, vy: 0, t: 0 })),
  };

  const events = [];

  function addShake(mag, seconds) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeT = Math.max(state.shakeT, seconds);
  }

  function setBanner(title, sub, seconds) {
    state.banner.title = title;
    state.banner.sub = sub;
    state.banner.t = seconds;
    state.banner.max = seconds;
  }

  function spawnParticle(x, y, vx, vy, life, size, color, kind) {
    const p = freeSlot(state.particles);
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.kind = kind || 'spark';
  }

  function explode(x, y, colorA, colorB, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const sp = speed * (0.25 + random() * 0.95);
      spawnParticle(
        x, y, Math.cos(angle) * sp, Math.sin(angle) * sp,
        range(random, 0.3, 0.85), range(random, 1.6, 4.2),
        random() < 0.6 ? colorA : colorB, 'spark',
      );
    }
    spawnParticle(x, y, 0, 0, 0.38, 6, colorA, 'ring');
    spawnParticle(x, y, 0, 0, 0.22, 10, '#ffffff', 'glow');
  }

  function addPopup(x, y, text, color, size) {
    const p = freeSlot(state.popups);
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.text = text; p.color = color || '#f2f6ff'; p.size = size || 17;
    p.life = 0.95; p.maxLife = 0.95;
  }

  function addScore(base, x, y, color) {
    const mult = comboMultiplier(state.combo);
    const points = base * mult;
    state.score += points;
    if (x !== undefined) addPopup(x, y, mult > 1 ? `+${points} x${mult}` : `+${points}`, color, mult >= 4 ? 21 : 17);
    if (state.score >= state.nextLifeAt) {
      state.nextLifeAt += EXTRA_LIFE_EVERY;
      state.lives += 1;
      addPopup(state.player.x, state.player.y - 44, 'EXTRA LIFE', '#ff7ac8', 24);
      events.push(EVENT_EXTRA_LIFE);
    }
    return points;
  }

  function spawnPowerup(kind, x, y) {
    const p = freeSlot(state.powerups);
    if (!p) return;
    p.active = true;
    p.kind = kind; p.x = x; p.y = y; p.vy = POWERUP.fallSpeed; p.t = 0;
  }

  function spawnEnemy(type, x, y, harmless) {
    const e = freeSlot(state.enemies);
    if (!e) return null;
    const spec = ENEMY[type];
    const waveScale = 1 + Math.max(0, state.wave - 1) * 0.07;
    e.active = true;
    e.type = type;
    e.x = x; e.y = y; e.baseX = x;
    e.radius = spec.radius;
    e.maxHp = type === 'carrier' ? spec.hp + Math.floor(state.wave * 1.2) : spec.hp;
    e.hp = e.maxHp;
    e.t = 0;
    e.phase = random() * Math.PI * 2;
    e.angle = random() * Math.PI * 2;
    e.spin = range(random, -1.6, 1.6);
    e.flash = 0;
    e.fireCd = range(random, 1.6, 3.2);
    e.harmless = !!harmless;
    if (type === 'dart') { e.vx = 0; e.vy = spec.speed * waveScale; }
    else if (type === 'mini') { e.vx = range(random, -80, 80); e.vy = spec.speed; }
    else if (type === 'carrier') { e.vx = range(random, -14, 14); e.vy = spec.speed * waveScale; }
    else { e.vx = range(random, -30, 30); e.vy = spec.speed * waveScale * range(random, 0.85, 1.2); }
    return e;
  }

  function pickSpawnType() {
    const n = state.spawnedThisWave;
    if (state.wave >= 2 && n % 7 === 5) return 'carrier';
    const roll = random();
    if (state.wave >= 2 && roll < 0.3) return 'dart';
    if (state.wave >= 4 && roll < 0.42) return 'carrier';
    return 'shard';
  }

  function startWave(wave) {
    state.wave = wave;
    state.spawnedThisWave = 0;
    state.bossWave = wave % 5 === 0;
    if (state.bossWave) {
      state.spawnLeft = 0;
      const tier = wave / 5;
      state.boss.active = true;
      state.boss.entered = false;
      state.boss.x = FIELD.width / 2;
      state.boss.y = -90;
      state.boss.maxHp = BOSS.baseHp + (tier - 1) * BOSS.hpPerTier;
      state.boss.hp = state.boss.maxHp;
      state.boss.t = 0;
      state.boss.flash = 0;
      state.boss.fireCd = 2.2;
      state.boss.burstCd = 3.4;
      state.boss.spawnCd = 5;
      setBanner('WARNING', 'THE HOLLOW PRISM APPROACHES', 2.6);
      events.push(EVENT_BOSS);
    } else {
      state.spawnLeft = 7 + wave * 3;
      state.spawnTimer = 0.4;
      setBanner(`WAVE ${wave}`, wave === 1 ? 'DEFEND THE BLOOM' : 'THE SHARDS GATHER', 2.0);
      events.push(EVENT_WAVE);
    }
  }

  function activeEnemies() {
    let count = 0;
    for (const e of state.enemies) if (e.active && !e.harmless) count += 1;
    return count;
  }

  function fireBullet(x, y, vx, vy) {
    const b = freeSlot(state.bullets);
    if (!b) return;
    b.active = true;
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.radius = 5;
  }

  function fireEnemyBullet(x, y, vx, vy) {
    const b = freeSlot(state.enemyBullets);
    if (!b) return;
    b.active = true;
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.radius = 6;
  }

  function killEnemy(e, byNova) {
    e.active = false;
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    state.nova = Math.min(NOVA_MAX, state.nova + (e.type === 'carrier' ? NOVA_PER_CARRIER : NOVA_PER_KILL));
    const colors = {
      shard: ['#ff4d6d', '#ffb3c1'], mini: ['#ff8fa3', '#ffd6dd'],
      dart: ['#ffb347', '#ffe3b3'], carrier: ['#9b6bff', '#ffd166'],
    }[e.type];
    explode(e.x, e.y, colors[0], colors[1], e.type === 'carrier' ? 30 : 16, e.type === 'carrier' ? 260 : 210);
    addScore(ENEMY[e.type].score, e.x, e.y - 8, colors[0]);
    events.push(e.type === 'carrier' ? EVENT_BIG_EXPLODE : EVENT_EXPLODE);
    if (e.type === 'carrier') addShake(5, 0.25);
    if (e.type === 'shard' && !byNova) {
      spawnEnemy('mini', e.x - 10, e.y, false);
      spawnEnemy('mini', e.x + 10, e.y, false);
    }
    if (e.type === 'carrier') {
      spawnPowerup(POWER_KINDS[Math.floor(random() * POWER_KINDS.length) % POWER_KINDS.length], e.x, e.y);
    } else if (random() < POWERUP.dropChance) {
      spawnPowerup(POWER_KINDS[Math.floor(random() * POWER_KINDS.length) % POWER_KINDS.length], e.x, e.y);
    }
  }

  function damageBoss(amount) {
    const boss = state.boss;
    if (!boss.active) return;
    boss.hp -= amount;
    boss.flash = 0.08;
    events.push(EVENT_ENEMY_HIT);
    if (boss.hp <= 0) {
      boss.active = false;
      explode(boss.x, boss.y, '#c77dff', '#ff3860', 70, 340);
      explode(boss.x, boss.y, '#ffd166', '#ffffff', 40, 220);
      addShake(13, 0.6);
      state.kills += 1;
      state.combo += 1;
      state.comboTimer = COMBO_WINDOW;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      addScore(BOSS.score, boss.x, boss.y, '#ffd166');
      spawnPowerup(POWER_LIFE, boss.x - 30, boss.y);
      spawnPowerup(POWER_NOVA, boss.x + 30, boss.y);
      events.push(EVENT_BOSS_DOWN);
    }
  }

  function gameOver(reason) {
    if (state.phase === 'over') return;
    state.phase = 'over';
    state.overReason = reason;
    events.push(EVENT_GAME_OVER);
  }

  function hitPlayer(sourceX, sourceY) {
    const p = state.player;
    if (!p.alive || p.invuln > 0 || state.phase !== 'play') return;
    if (p.shield) {
      p.shield = false;
      p.invuln = PLAYER.invulnerable;
      explode(p.x, p.y, '#8dffb0', '#ffffff', 18, 200);
      addPopup(p.x, p.y - 40, 'SHIELD DOWN', '#8dffb0', 19);
      events.push(EVENT_PLAYER_HIT);
      return;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    p.weapon = 'single';
    p.weaponTimer = 0;
    explode(p.x, p.y, '#6fe3ff', '#ffffff', 34, 280);
    addShake(10, 0.45);
    events.push(EVENT_PLAYER_HIT);
    if (state.lives <= 0) {
      p.alive = false;
      explode(p.x, p.y, '#ff7ac8', '#6fe3ff', 60, 340);
      gameOver('skiff');
    } else {
      p.invuln = PLAYER.invulnerable + 0.6;
      p.x = FIELD.width / 2;
      p.y = 540;
      p.vx = 0; p.vy = 0;
      addPopup(p.x, p.y - 46, state.lives === 1 ? 'LAST SKIFF' : 'SKIFF LOST', '#ff5d8f', 21);
    }
    void sourceX; void sourceY;
  }

  function hitCore(e) {
    const damage = ENEMY[e.type].coreDamage;
    state.coreHp = Math.max(0, state.coreHp - damage);
    state.coreFlash = 0.35;
    explode(e.x, e.y, '#ff7ac8', '#7be0ff', 20, 230);
    addPopup(CORE.x, CORE.y - 66, `CORE -${damage}`, '#ff5d8f', 19);
    addShake(7, 0.35);
    events.push(EVENT_CORE_HIT);
    if (state.coreHp <= 0) {
      explode(CORE.x, CORE.y, '#ff7ac8', '#ffd166', 80, 360);
      explode(CORE.x, CORE.y, '#7be0ff', '#ffffff', 50, 240);
      addShake(16, 0.8);
      gameOver('core');
    }
  }

  function fireNova() {
    if (state.nova < NOVA_MAX || state.phase !== 'play' || !state.player.alive) return;
    state.nova = 0;
    state.novaFlash = 0.5;
    addShake(14, 0.55);
    spawnParticle(state.player.x, state.player.y, 0, 0, 0.7, 14, '#ffd166', 'nova-ring');
    spawnParticle(CORE.x, CORE.y, 0, 0, 0.9, 10, '#ff7ac8', 'nova-ring');
    for (const e of state.enemies) {
      if (e.active && !e.harmless) killEnemy(e, true);
    }
    for (const b of state.enemyBullets) b.active = false;
    if (state.boss.active) damageBoss(NOVA_BOSS_DAMAGE);
    addPopup(state.player.x, state.player.y - 54, 'NOVA!', '#ffd166', 28);
    events.push(EVENT_NOVA);
  }

  function applyPowerup(kind, x, y) {
    const p = state.player;
    if (kind === POWER_TWIN) {
      p.weapon = 'twin';
      p.weaponTimer = PLAYER.weaponSeconds;
      addPopup(x, y - 18, 'TWIN SHOT', '#6fe3ff', 20);
    } else if (kind === POWER_SHIELD) {
      p.shield = true;
      addPopup(x, y - 18, 'SHIELD UP', '#8dffb0', 20);
    } else if (kind === POWER_LIFE) {
      state.lives += 1;
      addPopup(x, y - 18, 'EXTRA LIFE', '#ff7ac8', 22);
      events.push(EVENT_EXTRA_LIFE);
    } else {
      state.nova = NOVA_MAX;
      addPopup(x, y - 18, 'NOVA CHARGED', '#ffd166', 20);
    }
    explode(x, y, '#ffffff', '#ffd166', 10, 130);
    events.push(EVENT_POWERUP);
  }

  function stepPlayer(dt, input) {
    const p = state.player;
    if (!p.alive) return;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.weaponTimer > 0) {
      p.weaponTimer -= dt;
      if (p.weaponTimer <= 0) p.weapon = 'single';
    }

    let ax = input.moveX * PLAYER.accel;
    let ay = input.moveY * PLAYER.accel;
    if (input.moveX === 0 && input.moveY === 0 && input.pointer) {
      const dx = input.pointer.x - p.x;
      const dy = input.pointer.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const pull = Math.min(1, d / 130);
        ax = (dx / d) * PLAYER.accel * pull * 1.6;
        ay = (dy / d) * PLAYER.accel * pull * 1.6;
      }
    }
    p.vx += ax * dt;
    p.vy += ay * dt;
    const damp = Math.exp(-6.5 * dt);
    if (input.moveX === 0) p.vx *= damp;
    if (input.moveY === 0) p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.speed) {
      p.vx = (p.vx / speed) * PLAYER.speed;
      p.vy = (p.vy / speed) * PLAYER.speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.min(FIELD.width - 26, Math.max(26, p.x));
    p.y = Math.min(FIELD.height - 96, Math.max(70, p.y));
    p.tilt += ((Math.max(-1, Math.min(1, p.vx / PLAYER.speed)) * 0.32) - p.tilt) * Math.min(1, dt * 12);
    p.thrust = Math.min(1, speed / PLAYER.speed);

    // Engine trail: a soft particle every other step while moving.
    if (speed > 60 && random() < 0.65) {
      spawnParticle(p.x - p.vx * 0.02, p.y + 16, -p.vx * 0.25 + range(random, -12, 12), 70, range(random, 0.2, 0.4), range(random, 2, 3.6), '#6fe3ff', 'glow');
    }

    if (input.fire && p.fireCd <= 0) {
      if (p.weapon === 'twin') {
        fireBullet(p.x - 10, p.y - 14, -26, -PLAYER.bulletSpeed);
        fireBullet(p.x + 10, p.y - 14, 26, -PLAYER.bulletSpeed);
        p.fireCd = PLAYER.twinFireInterval;
      } else {
        fireBullet(p.x, p.y - 18, 0, -PLAYER.bulletSpeed);
        p.fireCd = PLAYER.fireInterval;
      }
      spawnParticle(p.x, p.y - 20, 0, -60, 0.09, 5, '#aef4ff', 'glow');
      events.push(EVENT_SHOOT);
    }
    if (input.nova) fireNova();
  }

  function stepSpawning(dt) {
    if (state.bossWave) {
      const boss = state.boss;
      if (boss.active && boss.entered) {
        boss.spawnCd -= dt;
        if (boss.spawnCd <= 0 && activeEnemies() < 5) {
          boss.spawnCd = range(random, 3.6, 5.2);
          spawnEnemy(random() < 0.4 ? 'dart' : 'shard', range(random, 120, FIELD.width - 120), -30, false);
        }
      }
      return;
    }
    if (state.spawnLeft <= 0) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    const interval = Math.max(0.34, 1.05 - state.wave * 0.055);
    state.spawnTimer = interval * range(random, 0.7, 1.25);
    state.spawnLeft -= 1;
    state.spawnedThisWave += 1;
    spawnEnemy(pickSpawnType(), range(random, 60, FIELD.width - 60), -34, false);
  }

  function stepEnemies(dt) {
    const p = state.player;
    for (const e of state.enemies) {
      if (!e.active) continue;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      e.angle += e.spin * dt;
      if (e.type === 'dart') {
        e.x = e.baseX + Math.sin(e.t * 3.1 + e.phase) * 74;
        e.baseX += (CORE.x - e.baseX) * 0.16 * dt;
        e.y += e.vy * dt;
      } else {
        // Drift toward the core so every shard is a threat to the bloom.
        e.vx += (CORE.x - e.x) * (e.type === 'carrier' ? 0.05 : 0.22) * dt;
        e.vx = Math.max(-120, Math.min(120, e.vx));
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      if (e.x < -60 || e.x > FIELD.width + 60 || e.y > FIELD.height + 70) {
        e.active = false;
        continue;
      }
      if (e.harmless) {
        if (e.y > CORE.y - 30) {
          explode(e.x, e.y, '#ff4d6d', '#ff7ac8', 8, 120);
          e.active = false;
        }
        continue;
      }
      if (e.type === 'carrier' && state.wave >= 2 && e.y > 30 && e.y < 430) {
        e.fireCd -= dt;
        if (e.fireCd <= 0) {
          e.fireCd = range(random, 2.3, 3.1);
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          fireEnemyBullet(e.x, e.y + 24, (dx / d) * 205, (dy / d) * 205);
        }
      }
      // Reaching the bloom core wounds it.
      const coreDist = CORE.radius + e.radius * 0.55;
      if (dist2(e.x, e.y, CORE.x, CORE.y) < coreDist * coreDist) {
        e.active = false;
        hitCore(e);
        continue;
      }
      // Ramming the skiff wounds the skiff.
      if (p.alive && p.invuln <= 0) {
        const hitDist = e.radius + p.radius - 4;
        if (dist2(e.x, e.y, p.x, p.y) < hitDist * hitDist) {
          e.active = false;
          explode(e.x, e.y, '#ff4d6d', '#ffb3c1', 14, 200);
          hitPlayer(e.x, e.y);
        }
      }
    }
  }

  function stepBoss(dt) {
    const boss = state.boss;
    if (!boss.active) return;
    boss.t += dt;
    boss.angle += dt * 0.55;
    if (boss.flash > 0) boss.flash -= dt;
    if (!boss.entered) {
      boss.y += 95 * dt;
      if (boss.y >= 138) { boss.y = 138; boss.entered = true; }
      return;
    }
    boss.x = FIELD.width / 2 + Math.sin(boss.t * 0.42) * 330;
    boss.y = 138 + Math.sin(boss.t * 0.9) * 26;
    const p = state.player;
    boss.fireCd -= dt;
    if (boss.fireCd <= 0) {
      boss.fireCd = range(random, 1.5, 2.0);
      const base = Math.atan2(p.y - boss.y, p.x - boss.x);
      for (let i = -1; i <= 1; i += 1) {
        const a = base + i * 0.17;
        fireEnemyBullet(boss.x, boss.y + 30, Math.cos(a) * 235, Math.sin(a) * 235);
      }
    }
    boss.burstCd -= dt;
    if (boss.burstCd <= 0) {
      boss.burstCd = range(random, 3.8, 4.8);
      const count = 14;
      const offset = boss.angle;
      for (let i = 0; i < count; i += 1) {
        const a = offset + (i / count) * Math.PI * 2;
        fireEnemyBullet(boss.x, boss.y, Math.cos(a) * 168, Math.sin(a) * 168);
      }
      spawnParticle(boss.x, boss.y, 0, 0, 0.4, 12, '#c77dff', 'ring');
    }
  }

  function stepBullets(dt) {
    for (const b of state.bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.active = false; continue; }
      // Against the boss first: it is the biggest target on screen.
      const boss = state.boss;
      if (boss.active && boss.entered) {
        const rr = BOSS.radius + b.radius;
        if (dist2(b.x, b.y, boss.x, boss.y) < rr * rr) {
          b.active = false;
          spawnParticle(b.x, b.y, range(random, -60, 60), range(random, -40, 80), 0.25, 3, '#c77dff', 'spark');
          damageBoss(1);
          continue;
        }
      }
      for (const e of state.enemies) {
        if (!e.active || e.harmless) continue;
        const rr = e.radius + b.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.active = false;
          e.hp -= 1;
          e.flash = 0.09;
          spawnParticle(b.x, b.y, range(random, -90, 90), range(random, -60, 60), 0.22, 2.6, '#ffffff', 'spark');
          if (e.hp <= 0) killEnemy(e, false);
          else events.push(EVENT_ENEMY_HIT);
          break;
        }
      }
    }
    const p = state.player;
    for (const b of state.enemyBullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -24 || b.y > FIELD.height + 24 || b.x < -24 || b.x > FIELD.width + 24) { b.active = false; continue; }
      if (p.alive && p.invuln <= 0) {
        const rr = p.radius + b.radius - 3;
        if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
          b.active = false;
          hitPlayer(b.x, b.y);
        }
      }
    }
  }

  function stepPowerups(dt) {
    const p = state.player;
    for (const pu of state.powerups) {
      if (!pu.active) continue;
      pu.t += dt;
      pu.y += pu.vy * dt;
      pu.x += Math.sin(pu.t * 2.4) * 14 * dt;
      if (pu.y > FIELD.height + 30) { pu.active = false; continue; }
      if (p.alive) {
        const rr = POWERUP.radius + p.radius + 6;
        if (dist2(pu.x, pu.y, p.x, p.y) < rr * rr) {
          pu.active = false;
          applyPowerup(pu.kind, pu.x, pu.y);
        }
      }
    }
  }

  function stepParticles(dt) {
    for (const pt of state.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.active = false; continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-2.2 * dt);
      pt.vy *= Math.exp(-2.2 * dt);
    }
    for (const pop of state.popups) {
      if (!pop.active) continue;
      pop.life -= dt;
      pop.y -= 42 * dt;
      if (pop.life <= 0) pop.active = false;
    }
  }

  function stepCommon(dt) {
    state.time += dt;
    state.starScroll += dt * 26;
    if (state.shakeT > 0) {
      state.shakeT -= dt;
      if (state.shakeT <= 0) state.shakeMag = 0;
    }
    if (state.novaFlash > 0) state.novaFlash -= dt;
    if (state.coreFlash > 0) state.coreFlash -= dt;
    if (state.banner.t > 0) state.banner.t -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    // Ambient petals rise from the bloom so the core always feels alive.
    if (random() < 0.3) {
      spawnParticle(
        CORE.x + range(random, -36, 36), CORE.y - 18,
        range(random, -14, 14), range(random, -46, -22),
        range(random, 0.8, 1.6), range(random, 1.8, 3.2),
        random() < 0.5 ? '#ff7ac8' : '#7be0ff', 'glow',
      );
    }
  }

  function reset() {
    state.time = 0;
    state.phase = 'play';
    state.score = 0;
    state.lives = LIVES_START;
    state.wave = 0;
    state.kills = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.bestCombo = 0;
    state.nova = 0;
    state.coreHp = CORE.maxHp;
    state.coreFlash = 0;
    state.nextLifeAt = EXTRA_LIFE_EVERY;
    state.starScroll = 0;
    state.shakeT = 0;
    state.shakeMag = 0;
    state.novaFlash = 0;
    state.overReason = '';
    state.waveTimer = 0;
    const p = state.player;
    p.x = FIELD.width / 2; p.y = 540; p.vx = 0; p.vy = 0;
    p.invuln = 0; p.fireCd = 0; p.weapon = 'single'; p.weaponTimer = 0;
    p.shield = false; p.alive = true; p.tilt = 0; p.thrust = 0;
    state.boss.active = false;
    for (const pool of [state.bullets, state.enemyBullets, state.enemies, state.particles, state.popups, state.powerups]) {
      for (const item of pool) item.active = false;
    }
    events.length = 0;
    startWave(1);
  }

  /** Title-screen drift: shards fall past the bloom and burst harmlessly. */
  function stepTitle(dt) {
    events.length = 0;
    stepCommon(dt);
    state.player.x = FIELD.width / 2 + Math.sin(state.time * 0.6) * 60;
    state.player.y = 540 + Math.sin(state.time * 1.7) * 8;
    state.player.tilt = Math.sin(state.time * 0.6) * 0.18;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = range(random, 0.7, 1.5);
      spawnEnemy(random() < 0.25 ? 'dart' : 'shard', range(random, 80, FIELD.width - 80), -30, true);
    }
    stepEnemies(dt);
    stepParticles(dt);
    return events;
  }

  /**
   * One fixed step of real play. `input` is { moveX, moveY, fire, nova,
   * pointer } where pointer is { x, y } in field coordinates or null.
   * Returns the event names that happened this step (for sound).
   */
  function step(dt, input) {
    events.length = 0;
    if (state.phase === 'over') {
      stepCommon(dt);
      stepParticles(dt);
      return events;
    }
    stepCommon(dt);
    stepPlayer(dt, input);
    stepSpawning(dt);
    stepEnemies(dt);
    stepBoss(dt);
    stepBullets(dt);
    stepPowerups(dt);
    stepParticles(dt);

    // Wave cleared? Celebrate, breathe, then send the next wave.
    const bossDone = !state.bossWave || !state.boss.active;
    if (state.phase === 'play' && bossDone && state.spawnLeft <= 0 && activeEnemies() === 0) {
      if (state.waveTimer === 0) {
        const bonus = 100 * state.wave;
        addScore(bonus, FIELD.width / 2, 300, '#ffd166');
        setBanner(`WAVE ${state.wave} CLEAR`, `BONUS +${bonus}`, 2.0);
        state.waveTimer = 2.0;
        events.push(EVENT_WAVE);
      }
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.waveTimer = 0;
        startWave(state.wave + 1);
      }
    } else if (state.waveTimer > 0) {
      state.waveTimer = 0;
    }
    return events;
  }

  reset();
  // The title screen should open calm, not mid-wave-1: clear the banner and
  // spawn clock the reset armed; startWave runs again when play begins.
  state.banner.t = 0;
  state.spawnTimer = 0.8;

  return { state, reset, step, stepTitle, activeEnemies };
}
