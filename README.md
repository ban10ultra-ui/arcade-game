# VOID BLOOM

You pilot a prism skiff, the last gardener of a dying starfield, defending a
blooming crystal core from waves of geometric shard-creatures that dive out
of the dark to shatter it. Break the shards, chain your kills into combos,
feed the nova, and every fifth wave face THE HOLLOW PRISM — a rotating
fortress with a hollow eye that fills the screen with fire.

## How to play

Shard-creatures spawn at the top of the arena and dive for the Bloom Core at
the bottom. Shoot them before they reach it: every shard that lands wounds
the core, and if the core's integrity hits zero the bloom shatters. Your
skiff has its own lives — ram a shard or eat a bullet and you lose one.
Survive the wave to advance; waves grow denser and faster, and every fifth
wave the Hollow Prism arrives with a health bar, aimed spreads, radial
bursts and a trickle of reinforcements.

Kills chain into a combo: keep killing within 2.6 seconds to raise the score
multiplier up to x8. Kills also charge the nova meter; at full charge the
nova clears the screen and wounds the boss. Armoured carriers drop powerups:
**T** twin shot, **S** shield, **+** extra life, **N** instant nova charge.
Every 15,000 points also earns an extra life.

## Controls

- **Move** — Arrow keys or WASD, or steer with the mouse
- **Fire** — Space, or hold the left mouse button
- **Nova** — X or right-click, when the meter is full
- **Pause** — P or Escape
- **Mute** — M
- **Start / restart** — Enter, Space or click

## Features

- Four enemy kinds with distinct behaviour: splitting shards, weaving darts,
  armoured carriers that shoot back, and the splinters shards break into
- A boss every five waves with a health bar, three attack patterns and
  escalating hit points
- Combo multiplier that pays for aggressive, risky play
- Nova bomb charged by kills, four powerups, extra lives by score
- Particle explosions, screen shake, floating score popups, parallax
  starfield and drifting nebulae — all drawn in canvas code
- Synthesised WebAudio sound: shots, explosions, powerup chimes, boss alarm
  and game-over jingle, no audio files
- Title screen with enemy legend, pause screen, and a game-over screen with
  final score, wave reached, best combo and hi-score (kept in localStorage)

## Tech notes

Plain static files, no build step and no network requests: `game/index.html`
loads ES modules from `game/src/` (`config.js` tuning, `random.js` seeded
RNG, `input.js`, `audio.js`, `world.js` simulation, `render.js` canvas
drawing, `shots.js` screenshot scenes, `main.js` loop). The simulation runs
at a fixed 60 steps per second from a seeded mulberry32 stream, so the same
seed and inputs always produce the same game — which is how the four
screenshots are staged repeatably via `?shot=start|play|boss|end&seed=1`.

Serve it locally with `node serve.ts` and open http://localhost:8080. The
hand-in program is `main.ts` at the repository root: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored make.fun library.
