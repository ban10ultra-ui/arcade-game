// The screenshot scenes behind ?shot=start|play|boss|end. Each one plays the
// real rules forward from a fresh world, steered by an autopilot that hunts
// the shard closest to the bloom, dodges enemy fire and spends the nova when
// the screen fills — so every frame is what a real game looks like, and the
// same seed always gives the same frame. The play and boss scenes stop at the
// first moment that shows the fight at its richest: enemies, bullets,
// explosion particles and a powerup all on screen together.

import { CORE, FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestThreat(state) {
  let best = null;
  let bestScore = -Infinity;
  for (const e of state.enemies) {
    if (!e.active || e.harmless) continue;
    // The lowest shard is the one about to reach the core: kill it first.
    const score = e.y - Math.abs(e.x - state.player.x) * 0.35;
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function incomingBullet(state) {
  const p = state.player;
  let best = null;
  let bestDist = 155;
  for (const b of state.enemyBullets) {
    if (!b.active) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < bestDist) { bestDist = d; best = b; }
  }
  return best;
}

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const e of state.enemies) {
    if (!e.active || e.harmless) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best;
}

function nearestPowerup(state) {
  let best = null;
  let bestDist = Infinity;
  for (const pu of state.powerups) {
    if (!pu.active) continue;
    const d = Math.hypot(pu.x - state.player.x, pu.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = pu; }
  }
  return best;
}

/** One step of the autopilot: what a careful player would do right now. */
function autopilotInput(state, chasePowerups) {
  const p = state.player;
  const input = { moveX: 0, moveY: 0, fire: true, nova: false, pointer: null };
  let targetX = FIELD.width / 2;
  let targetY = 540;

  const threat = nearestThreat(state);
  if (state.boss.active && state.boss.entered) {
    targetX = state.boss.x;
    targetY = 535;
  } else if (threat) {
    // Sit under the threat and shoot up into it, backing away as it dives.
    targetX = threat.x;
    targetY = Math.min(588, Math.max(470, threat.y + 215));
  }

  const powerup = chasePowerups ? nearestPowerup(state) : null;
  if (powerup && !incomingBullet(state) && !nearestEnemy(state)) {
    targetX = powerup.x;
    targetY = powerup.y;
  } else if (powerup && !incomingBullet(state)) {
    const near = nearestEnemy(state);
    if (!near || Math.hypot(near.x - p.x, near.y - p.y) > 210) {
      targetX = powerup.x;
      targetY = powerup.y;
    }
  }

  // Dodge enemy fire sideways.
  const bullet = incomingBullet(state);
  if (bullet) {
    targetX = p.x + (p.x < bullet.x ? -190 : 190);
    targetY = p.y + (p.y < bullet.y ? -40 : 70);
  }

  // Never let a shard-creature close in: break away from the nearest one.
  const close = nearestEnemy(state);
  if (close) {
    const d = Math.hypot(close.x - p.x, close.y - p.y);
    if (d < 175) {
      const awayX = p.x >= close.x ? 1 : -1;
      targetX = p.x + awayX * 230;
      targetY = p.y + (close.y < p.y ? 130 : -110);
    }
  }

  targetX = Math.min(FIELD.width - 60, Math.max(60, targetX));
  targetY = Math.min(600, Math.max(180, targetY));
  // Keep clear of the core itself so the skiff never hides inside the bloom.
  if (Math.abs(targetX - CORE.x) < 80 && targetY > 560) targetY = 545;

  if (targetX > p.x + 10) input.moveX = 1;
  else if (targetX < p.x - 10) input.moveX = -1;
  if (targetY > p.y + 10) input.moveY = 1;
  else if (targetY < p.y - 10) input.moveY = -1;

  let enemies = 0;
  for (const e of state.enemies) if (e.active && !e.harmless) enemies += 1;
  if (state.nova >= 100 && (enemies >= 7 || (state.boss.active && state.boss.hp < state.boss.maxHp * 0.45))) {
    input.nova = true;
  }
  return input;
}

function counts(state) {
  let enemies = 0;
  let bullets = 0;
  let enemyBullets = 0;
  let particles = 0;
  let powerups = 0;
  for (const e of state.enemies) if (e.active && !e.harmless) enemies += 1;
  for (const b of state.bullets) if (b.active) bullets += 1;
  for (const b of state.enemyBullets) if (b.active) enemyBullets += 1;
  for (const pt of state.particles) if (pt.active) particles += 1;
  for (const pu of state.powerups) if (pu.active) powerups += 1;
  return { enemies, bullets, enemyBullets, particles, powerups };
}

/** Run the world forward for `seconds` of game time under the autopilot. */
function playForward(world, seconds, chasePowerups) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase !== 'play') break;
    world.step(STEP, autopilotInput(world.state, chasePowerups));
  }
}

/**
 * Set `world` to the named scene (start, play, boss or end; any other name is
 * the title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;

  if (name === 'play') {
    // Hunt for the richest mid-wave moment: a real fight with a powerup
    // drifting down through it. The autopilot ignores powerups here so one
    // stays on screen for the frame.
    let fallback = null;
    const limit = Math.round(75 / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (state.phase !== 'play') break;
      world.step(STEP, autopilotInput(state, false));
      if (state.time < 11) continue;
      const c = counts(state);
      const rich = c.enemies >= 5 && c.bullets >= 3 && c.particles >= 9 && c.powerups >= 1 && state.combo >= 5;
      if (rich) return { screen: SCREEN_PLAY, best: 24800 };
      if (!fallback && c.enemies >= 5 && c.bullets >= 3 && c.particles >= 7) {
        fallback = i;
      }
    }
    void fallback;
    return { screen: state.phase === 'play' ? SCREEN_PLAY : SCREEN_OVER, best: 24800 };
  }

  if (name === 'boss') {
    // Fight through four waves to the Hollow Prism, then stop mid-duel with
    // its health bar dented and its fire on screen.
    const limit = Math.round(300 / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (state.phase !== 'play') break;
      world.step(STEP, autopilotInput(state, true));
      const boss = state.boss;
      if (boss.active && boss.entered && boss.hp < boss.maxHp * 0.72 && boss.hp > boss.maxHp * 0.3) {
        const c = counts(state);
        if (c.enemyBullets >= 4 && c.bullets >= 2 && c.particles >= 4) {
          return { screen: SCREEN_PLAY, best: 24800 };
        }
      }
    }
    return { screen: state.phase === 'play' ? SCREEN_PLAY : SCREEN_OVER, best: 24800 };
  }

  if (name === 'end') {
    // Play well for a while so the final score means something, then park in
    // a corner and let the shards take the bloom, as a beaten player watches.
    playForward(world, 27, false);
    const limit = Math.round(240 / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (state.phase !== 'play') break;
      const p = state.player;
      world.step(STEP, {
        moveX: p.x > 140 ? -1 : 0,
        moveY: p.y < 600 ? 1 : 0,
        fire: false,
        nova: false,
        pointer: null,
      });
    }
    // Let the wreckage settle until the restart prompt's blink is lit.
    for (let i = 0; i < 140 && Math.floor(state.time * 1.6) % 2 !== 0; i += 1) {
      world.step(STEP, { moveX: 0, moveY: 0, fire: false, nova: false, pointer: null });
    }
    return { screen: SCREEN_OVER, best: state.score };
  }

  // Title: let the attract drift run so the bloom is mid-breath, stopping
  // while the start prompt's blink is lit.
  for (let i = 0; i < Math.round(4.2 / STEP); i += 1) world.stepTitle(STEP);
  for (let i = 0; i < 140 && Math.floor(state.time * 1.6) % 2 !== 0; i += 1) world.stepTitle(STEP);
  return { screen: SCREEN_TITLE, best: 24800 };
}
