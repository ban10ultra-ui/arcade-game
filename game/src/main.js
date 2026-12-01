// VOID BLOOM's boot and one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over. World events become sounds.
//
// ?seed=N fixes the waves. ?shot=start|play|boss|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__game exposes the live state
// so automated checks can watch a real game being played.

import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_BIG_EXPLODE, EVENT_BOSS, EVENT_BOSS_DOWN, EVENT_CORE_HIT, EVENT_ENEMY_HIT, EVENT_EXPLODE, EVENT_EXTRA_LIFE, EVENT_GAME_OVER, EVENT_NOVA, EVENT_PLAYER_HIT, EVENT_POWERUP, EVENT_SHOOT, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NOVA, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game = { screen: scene.screen, world, state: world.state };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  status.textContent = `Screenshot scene: ${name}.`;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let novaQueued = false;

  window.__game = {
    get screen() { return screen; },
    world,
    state: world.state,
  };

  function announce(message) {
    status.textContent = message;
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event === EVENT_SHOOT) audio.shoot();
      else if (event === EVENT_ENEMY_HIT) audio.enemyHit();
      else if (event === EVENT_EXPLODE) audio.explode();
      else if (event === EVENT_BIG_EXPLODE) audio.bigExplode();
      else if (event === EVENT_PLAYER_HIT) audio.playerHit();
      else if (event === EVENT_CORE_HIT) audio.coreHit();
      else if (event === EVENT_POWERUP) audio.powerup();
      else if (event === EVENT_NOVA) audio.nova();
      else if (event === EVENT_WAVE) audio.wave();
      else if (event === EVENT_BOSS) audio.bossAlarm();
      else if (event === EVENT_BOSS_DOWN) audio.bossDown();
      else if (event === EVENT_EXTRA_LIFE) audio.extraLife();
      else if (event === EVENT_GAME_OVER) audio.gameOver();
    }
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Defend the bloom core.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Wave ${world.state.wave}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_NOVA) novaQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function buildInput() {
    const pointer = input.pointer();
    const built = {
      moveX: input.moveX(),
      moveY: input.moveY(),
      fire: input.firing(),
      nova: novaQueued,
      pointer: pointer ? { x: pointer.x, y: pointer.y } : null,
    };
    novaQueued = false;
    return built;
  }

  function stepOnce() {
    if (screen === SCREEN_TITLE) {
      world.stepTitle(STEP);
      return;
    }
    const events = world.step(STEP, buildInput());
    handleEvents(events);
    if (world.state.phase === 'over' && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('VOID BLOOM. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
