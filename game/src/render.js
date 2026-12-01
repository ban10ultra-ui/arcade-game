// VOID BLOOM's renderer: everything the player sees, drawn with canvas paths
// from world state alone — nebula and parallax stars, the blooming core, the
// prism skiff, shard-creatures, the Hollow Prism, particles, the HUD with
// score, lives and wave, and the title, pause and game-over screens. It reads
// no clock and rolls no dice: the same state always paints the same frame.

import { BOSS, CORE, FIELD, FONT, NOVA_MAX, PALETTE } from './config.js';
import { comboMultiplier } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const W = FIELD.width;
const H = FIELD.height;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight || 700} ${size}px ${FONT}`;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = 'rgba(111, 227, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, back) {
    ctx.fillStyle = back || 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    if (frac > 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
      ctx.fill();
    }
  }

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, PALETTE.space);
    grad.addColorStop(0.55, '#0a0d26');
    grad.addColorStop(1, PALETTE.spaceDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const nebulaColors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
    for (const n of state.nebulae) {
      const nx = n.x + Math.sin(state.time * 0.05 * n.drift) * 18;
      const ny = n.y + Math.cos(state.time * 0.04 * n.drift) * 12;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      g.addColorStop(0, nebulaColors[n.kind]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
    }

    for (const s of state.stars) {
      const speed = [9, 20, 38][s.layer];
      const y = ((s.y + state.starScroll * (speed / 26)) % H + H) % H;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 2.2 + s.twinkle);
      ctx.globalAlpha = [0.4, 0.65, 0.95][s.layer] * tw;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(s.x, y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // A faint horizon glow behind the bloom, grounding the arena floor.
    const floor = ctx.createRadialGradient(CORE.x, H + 60, 0, CORE.x, H + 60, 560);
    floor.addColorStop(0, 'rgba(255, 122, 200, 0.16)');
    floor.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H - 260, W, 260);
  }

  function drawCore(state, showBar) {
    const t = state.time;
    const hpFrac = state.coreHp / CORE.maxHp;
    const open = 0.62 + Math.sin(t * 1.15) * 0.16 + (state.coreFlash > 0 ? 0.2 : 0);
    ctx.save();
    ctx.translate(CORE.x, CORE.y);

    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 130);
    glow.addColorStop(0, state.coreFlash > 0 ? 'rgba(255,93,143,0.5)' : 'rgba(255,122,200,0.34)');
    glow.addColorStop(1, 'rgba(255,122,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-130, -130, 260, 260);

    // Blooming petals: six crystal leaves breathing open and closed.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.sin(t * 0.4) * 0.06;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -30 * open);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(15, -6, 0, 16);
      ctx.quadraticCurveTo(-15, -6, 0, -34);
      ctx.closePath();
      const petalGrad = ctx.createLinearGradient(0, -34, 0, 16);
      petalGrad.addColorStop(0, i % 2 ? PALETTE.corePetal : PALETTE.corePetalB);
      petalGrad.addColorStop(1, 'rgba(30, 20, 80, 0.9)');
      ctx.fillStyle = petalGrad;
      ctx.globalAlpha = 0.92;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // The gem heart.
    const pulse = 1 + Math.sin(t * 2.3) * 0.07;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(17, -4);
    ctx.lineTo(9, 20);
    ctx.lineTo(-9, 20);
    ctx.lineTo(-17, -4);
    ctx.closePath();
    const gemGrad = ctx.createLinearGradient(0, -26, 0, 20);
    gemGrad.addColorStop(0, '#ffe3f4');
    gemGrad.addColorStop(0.45, PALETTE.coreGem);
    gemGrad.addColorStop(1, '#a8327e');
    ctx.fillStyle = gemGrad;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 20);
    ctx.moveTo(-17, -4);
    ctx.lineTo(17, -4);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Cracks when the bloom is hurt.
    if (hpFrac < 0.55) {
      ctx.strokeStyle = 'rgba(20, 8, 30, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -18);
      ctx.lineTo(1, -4);
      ctx.lineTo(-4, 8);
      if (hpFrac < 0.3) { ctx.moveTo(10, -10); ctx.lineTo(3, 2); ctx.lineTo(9, 14); }
      ctx.stroke();
    }
    ctx.restore();

    // Core integrity bar, floating above the bloom where the fight is.
    if (showBar) {
      const bw = 230;
      text('BLOOM CORE', CORE.x, CORE.y - 90, 13, PALETTE.muted, 'center', 700);
      bar(CORE.x - bw / 2, CORE.y - 80, bw, 9, hpFrac, hpFrac > 0.35 ? PALETTE.coreGem : PALETTE.danger);
    }
  }

  function drawSkiff(x, y, tilt, thrust, t, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale || 1, scale || 1);
    // Engine flame.
    const flame = 10 + thrust * 14 + Math.sin(t * 31) * 3;
    ctx.beginPath();
    ctx.moveTo(-5, 13);
    ctx.lineTo(0, 13 + flame);
    ctx.lineTo(5, 13);
    ctx.closePath();
    const flameGrad = ctx.createLinearGradient(0, 12, 0, 13 + flame);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.4, PALETTE.playerGlow);
    flameGrad.addColorStop(1, 'rgba(111,227,255,0)');
    ctx.fillStyle = flameGrad;
    ctx.fill();
    // Wings.
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-9, 13);
    ctx.closePath();
    ctx.moveTo(6, 2);
    ctx.lineTo(24, 15);
    ctx.lineTo(9, 13);
    ctx.closePath();
    ctx.fillStyle = PALETTE.playerWing;
    ctx.fill();
    // Prism hull.
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(9, 2);
    ctx.lineTo(6, 14);
    ctx.lineTo(-6, 14);
    ctx.lineTo(-9, 2);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(0, -21, 0, 14);
    hullGrad.addColorStop(0, '#ffffff');
    hullGrad.addColorStop(0.5, PALETTE.playerHull);
    hullGrad.addColorStop(1, PALETTE.playerWing);
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Cockpit heart.
    ctx.beginPath();
    ctx.arc(0, -5, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.coreGem;
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (!p.alive) return;
    if (p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    drawSkiff(p.x, p.y, p.tilt, Math.max(0.25, p.thrust), state.time, 1);
    ctx.globalAlpha = 1;
    if (p.shield) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(141, 255, 176, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 4) * 2, state.time * 2, state.time * 2 + 1.4);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  function drawShard(e, flash) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.beginPath();
    const points = 7;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const r = e.radius * (i % 2 ? 0.62 : 1.05);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.shardDark;
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : PALETTE.shard;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = flash ? PALETTE.shard : '#ffd6dd';
    ctx.fill();
    ctx.restore();
  }

  function drawMini(e, flash) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle * 1.7);
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius * 0.85, e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.85, e.radius * 0.8);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.mini;
    ctx.fill();
    ctx.strokeStyle = PALETTE.shard;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawDart(e, flash) {
    const heading = Math.atan2(e.vy, Math.cos(e.t * 3.1 + e.phase) * 60) + Math.PI / 2;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(heading * 0.35 + Math.sin(e.t * 3.1 + e.phase) * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(9, -4);
    ctx.lineTo(17, -14);
    ctx.lineTo(4, -9);
    ctx.lineTo(-4, -9);
    ctx.lineTo(-17, -14);
    ctx.lineTo(-9, -4);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.dartDark;
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : PALETTE.dart;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.restore();
  }

  function drawCarrier(e, flash) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(Math.sin(e.t * 0.8 + e.phase) * 0.12);
    // Armoured hexagon shell.
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.carrierDark;
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : PALETTE.carrier;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Inner plates.
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * e.radius * 0.62;
      const py = Math.sin(a) * e.radius * 0.62;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(199,125,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Glowing cargo core (it carries a powerup).
    const pulse = 8 + Math.sin(e.t * 5) * 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.carrierCore;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, pulse * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    // Armour pips.
    const frac = Math.max(0, e.hp / e.maxHp);
    bar(e.x - 24, e.y - e.radius - 13, 48, 5, frac, PALETTE.carrier, 'rgba(255,255,255,0.18)');
  }

  function drawEnemies(state) {
    for (const e of state.enemies) {
      if (!e.active) continue;
      const flash = e.flash > 0;
      if (e.type === 'shard') drawShard(e, flash);
      else if (e.type === 'mini') drawMini(e, flash);
      else if (e.type === 'dart') drawDart(e, flash);
      else drawCarrier(e, flash);
    }
  }

  function drawBoss(state) {
    const boss = state.boss;
    if (!boss.active) return;
    const flash = boss.flash > 0;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
    glow.addColorStop(0, 'rgba(199,125,255,0.35)');
    glow.addColorStop(1, 'rgba(199,125,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-150, -150, 300, 300);
    // Outer rotating prism ring.
    for (let ring = 0; ring < 2; ring += 1) {
      ctx.save();
      ctx.rotate(boss.angle * (ring === 0 ? 1 : -1.4));
      ctx.beginPath();
      const sides = ring === 0 ? 6 : 3;
      const r = ring === 0 ? BOSS.radius : BOSS.radius * 0.68;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = ring === 0 ? (flash ? '#8b5cf6' : PALETTE.bossDark) : (flash ? 'rgba(196,181,253,0.75)' : 'rgba(61,26,110,0.55)');
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : PALETTE.boss;
      ctx.lineWidth = ring === 0 ? 4 : 2.6;
      ctx.stroke();
      if (ring === 0) {
        ctx.beginPath();
        for (let i = 0; i < sides; i += 1) {
          const a = (i / sides) * Math.PI * 2;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.strokeStyle = 'rgba(199,125,255,0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
    // The hollow eye.
    const eyePulse = 15 + Math.sin(boss.t * 3.4) * 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, eyePulse, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0618';
    ctx.fill();
    ctx.strokeStyle = PALETTE.bossEye;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.bossEye;
    ctx.fill();
    ctx.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      if (!b.active) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
      ctx.beginPath();
      ctx.roundRect(-3, -11, 6, 22, 3);
      ctx.fillStyle = PALETTE.bullet;
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-1.4, -8, 2.8, 14, 1.4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }
    for (const b of state.enemyBullets) {
      if (!b.active) continue;
      const pulse = 1 + Math.sin(state.time * 16 + b.x * 0.05) * 0.18;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * pulse, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.enemyBullet;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  function drawPowerups(state) {
    const styles = {
      twin: { color: PALETTE.powerTwin, label: 'T' },
      shield: { color: PALETTE.powerShield, label: 'S' },
      life: { color: PALETTE.powerLife, label: '+' },
      nova: { color: PALETTE.powerNova, label: 'N' },
    };
    for (const pu of state.powerups) {
      if (!pu.active) continue;
      const style = styles[pu.kind];
      const bob = Math.sin(pu.t * 5) * 2;
      ctx.save();
      ctx.translate(pu.x, pu.y + bob);
      ctx.rotate(Math.sin(pu.t * 2) * 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,14,34,0.85)';
      ctx.fill();
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 21, pu.t * 3, pu.t * 3 + 1.8);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      text(style.label, 0, 1, 19, style.color, 'center', 800);
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      if (!pt.active) continue;
      const frac = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'ring' || pt.kind === 'nova-ring') {
        const maxR = pt.kind === 'nova-ring' ? 520 : 54;
        const r = (1 - frac) * maxR + 6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = pt.color;
        ctx.globalAlpha = frac * 0.85;
        ctx.lineWidth = pt.kind === 'nova-ring' ? 5 : 3;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'glow') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.6 + frac), 0, Math.PI * 2);
        ctx.globalAlpha = frac * 0.75;
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * frac + 0.6, 0, Math.PI * 2);
        ctx.globalAlpha = Math.min(1, frac * 1.6);
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawPopups(state) {
    for (const pop of state.popups) {
      if (!pop.active) continue;
      const frac = Math.max(0, pop.life / pop.maxLife);
      ctx.globalAlpha = Math.min(1, frac * 2);
      text(pop.text, pop.x, pop.y, pop.size, pop.color, 'center', 800);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud(state, best) {
    // Score at the top centre, hi-score beneath it.
    text('SCORE', W / 2, 24, 15, PALETTE.muted, 'center', 700);
    text(String(state.score).padStart(6, '0'), W / 2, 52, 36, PALETTE.text, 'center', 800);
    text(`HI-SCORE ${String(Math.max(best, state.score)).padStart(6, '0')}`, W / 2, 80, 15, PALETTE.gold, 'center', 700);

    // Combo multiplier with its draining timer.
    if (state.combo >= 2) {
      const mult = comboMultiplier(state.combo);
      text(`COMBO x${mult}  ·  ${state.combo} CHAIN`, W / 2, 104, 17, mult >= 4 ? PALETTE.gold : PALETTE.playerGlow, 'center', 800);
      bar(W / 2 - 70, 114, 140, 5, state.comboTimer / 2.6, PALETTE.playerGlow);
    }

    // Wave at the top right.
    text(`WAVE ${state.wave}`, W - 26, 34, 28, PALETTE.text, 'right', 800);
    let hostiles = state.spawnLeft;
    for (const e of state.enemies) if (e.active && !e.harmless) hostiles += 1;
    text(state.boss.active ? 'BOSS FIGHT' : `HOSTILES ${hostiles}`, W - 26, 62, 14, PALETTE.muted, 'right', 700);

    // Lives at the bottom left: skiff icons plus the count.
    text('LIVES', 26, H - 66, 14, PALETTE.muted, 'left', 700);
    const shown = Math.min(state.lives, 6);
    for (let i = 0; i < shown; i += 1) {
      drawSkiff(44 + i * 34, H - 34, 0, 0.4, state.time + i, 0.72);
    }
    text(`x${state.lives}`, 44 + shown * 34 + 4, H - 34, 20, PALETTE.text, 'left', 800);

    // Nova meter at the bottom right.
    const novaReady = state.nova >= NOVA_MAX;
    text(novaReady ? 'NOVA READY — PRESS X' : 'NOVA', W - 26, H - 66, 14, novaReady ? PALETTE.gold : PALETTE.muted, 'right', 800);
    bar(W - 226, H - 50, 200, 13, state.nova / NOVA_MAX, novaReady ? PALETTE.gold : '#c77dff');

    // Weapon timer, when twin shot is running.
    if (state.player.weapon === 'twin') {
      text('TWIN SHOT', W - 26, H - 86, 13, PALETTE.playerGlow, 'right', 700);
      bar(W - 146, H - 76, 120, 5, state.player.weaponTimer / 14, PALETTE.playerGlow);
    }

    // Boss health bar under the score.
    if (state.boss.active && state.boss.entered) {
      const frac = Math.max(0, state.boss.hp / state.boss.maxHp);
      text('THE HOLLOW PRISM', W / 2, 128, 16, '#e3b8ff', 'center', 800);
      bar(W / 2 - 210, 138, 420, 11, frac, PALETTE.bossEye, 'rgba(255,255,255,0.16)');
    }

    // Wave banner.
    if (state.banner.t > 0) {
      const fade = Math.min(1, state.banner.t / 0.4, (state.banner.max - state.banner.t) / 0.25 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      text(state.banner.title, W / 2, 250, state.banner.title === 'WARNING' ? 44 : 40, state.banner.title === 'WARNING' ? PALETTE.danger : PALETTE.text, 'center', 800);
      text(state.banner.sub, W / 2, 288, 18, PALETTE.muted, 'center', 700);
      ctx.globalAlpha = 1;
    }

    text('Arrows / WASD or mouse — move · Space / hold mouse — fire · X / right-click — nova · P — pause · M — mute', W / 2, H - 12, 13, 'rgba(147,164,196,0.75)', 'center', 600);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 5, 16, 0.42)';
    ctx.fillRect(0, 0, W, H);
    const t = state.time;

    // The bloom emblem above the title.
    ctx.save();
    ctx.translate(W / 2, 196);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + t * 0.22;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -52 - Math.sin(t * 1.6 + i) * 5);
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(13, -4, 0, 14);
      ctx.quadraticCurveTo(-13, -4, 0, -30);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? PALETTE.corePetal : PALETTE.corePetalB;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(16, -3);
    ctx.lineTo(8, 18);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-16, -3);
    ctx.closePath();
    ctx.fillStyle = PALETTE.coreGem;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    try { ctx.letterSpacing = '8px'; } catch { /* older canvas: spacing is a nicety */ }
    text('VOID BLOOM', W / 2, 316, 84, PALETTE.text, 'center', 800);
    ctx.restore();
    text('Defend the last bloom of the void. Break the shards. Feed the nova.', W / 2, 362, 20, PALETTE.muted, 'center', 600);
    if (best > 0) text(`HI-SCORE ${String(best).padStart(6, '0')}`, W / 2, 394, 17, PALETTE.gold, 'center', 700);

    panel(W / 2 - 330, 420, 660, 148, 14);
    text('HOW TO PLAY', W / 2, 444, 16, PALETTE.playerGlow, 'center', 800);
    text('Move — Arrow keys / WASD, or steer with the mouse', W / 2, 472, 17, PALETTE.text, 'center', 600);
    text('Fire — Space, or hold the mouse button', W / 2, 498, 17, PALETTE.text, 'center', 600);
    text('Nova — X or right-click when the meter is full · P — pause · M — mute', W / 2, 524, 17, PALETTE.text, 'center', 600);
    text('Shard-creatures dive for the Bloom Core — do not let them reach it.', W / 2, 550, 16, PALETTE.muted, 'center', 600);

    // Enemy legend.
    const legend = [
      { type: 'shard', name: 'SHARD — splits when broken', x: W / 2 - 300 },
      { type: 'dart', name: 'DART — weaves fast', x: W / 2 },
      { type: 'carrier', name: 'CARRIER — drops powerups', x: W / 2 + 300 },
    ];
    for (const item of legend) {
      const fake = { x: item.x, y: 588, radius: item.type === 'carrier' ? 26 : 17, angle: 0.5, t: 1.2, phase: 1, vy: 100, hp: 5, maxHp: 8 };
      if (item.type === 'shard') drawShard(fake, false);
      else if (item.type === 'dart') drawDart(fake, false);
      else drawCarrier(fake, false);
      text(item.name, item.x, 624, 13, PALETTE.muted, 'center', 700);
    }

    if (Math.floor(t * 1.6) % 2 === 0) {
      text('PRESS ENTER OR CLICK TO START', W / 2, 686, 22, PALETTE.gold, 'center', 800);
    }
  }

  function drawPaused(state) {
    ctx.fillStyle = 'rgba(4, 5, 16, 0.62)';
    ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, 300, 54, PALETTE.text, 'center', 800);
    text(`Score ${state.score} · Wave ${state.wave} · Lives ${state.lives}`, W / 2, 348, 20, PALETTE.muted, 'center', 600);
    text('Press P or Enter to keep defending the bloom', W / 2, 392, 19, PALETTE.gold, 'center', 700);
    text('Move — arrows / WASD / mouse · Fire — Space / mouse · Nova — X · Mute — M', W / 2, 428, 16, PALETTE.muted, 'center', 600);
  }

  function drawGameOver(state, best) {
    ctx.fillStyle = 'rgba(4, 5, 16, 0.66)';
    ctx.fillRect(0, 0, W, H);
    text('GAME OVER', W / 2, 168, 76, PALETTE.danger, 'center', 800);
    text(state.overReason === 'core' ? 'The bloom has shattered.' : 'The last skiff has fallen.', W / 2, 220, 21, PALETTE.muted, 'center', 600);

    text('FINAL SCORE', W / 2, 278, 17, PALETTE.muted, 'center', 700);
    text(String(state.score).padStart(6, '0'), W / 2, 322, 58, PALETTE.text, 'center', 800);
    if (state.score > 0 && state.score >= best) {
      text('NEW BEST!', W / 2, 362, 22, PALETTE.gold, 'center', 800);
    } else {
      text(`HI-SCORE ${String(best).padStart(6, '0')}`, W / 2, 362, 18, PALETTE.gold, 'center', 700);
    }

    panel(W / 2 - 250, 396, 500, 150, 14);
    const rows = [
      ['WAVE REACHED', String(state.wave)],
      ['SHARDS BROKEN', String(state.kills)],
      ['BEST COMBO', `${state.bestCombo} chain (x${comboMultiplier(state.bestCombo)})`],
      ['CORE INTEGRITY', `${Math.max(0, Math.round(state.coreHp))}%`],
    ];
    rows.forEach((row, i) => {
      text(row[0], W / 2 - 220, 428 + i * 30, 16, PALETTE.muted, 'left', 700);
      text(row[1], W / 2 + 220, 428 + i * 30, 18, PALETTE.text, 'right', 800);
    });

    if (Math.floor(state.time * 1.6) % 2 === 0) {
      text('PRESS ENTER OR CLICK TO PLAY AGAIN', W / 2, 594, 22, PALETTE.gold, 'center', 800);
    }
    text('Tip: chain kills without a pause to raise the combo multiplier — risk pays.', W / 2, 688, 16, PALETTE.muted, 'center', 600);
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBackground(state);

    // Screen shake moves the world, never the HUD.
    let sx = 0;
    let sy = 0;
    if (state.shakeT > 0 && state.shakeMag > 0) {
      const decay = Math.min(1, state.shakeT / 0.3);
      sx = Math.sin(state.time * 91.7) * state.shakeMag * decay;
      sy = Math.cos(state.time * 113.3) * state.shakeMag * decay;
    }
    ctx.save();
    ctx.translate(sx, sy);
    drawCore(state, screen === SCREEN_PLAY || screen === SCREEN_PAUSED);
    drawPowerups(state);
    drawEnemies(state);
    drawBoss(state);
    drawBullets(state);
    drawPlayer(state);
    drawParticles(state);
    drawPopups(state);
    ctx.restore();

    if (state.novaFlash > 0) {
      ctx.fillStyle = `rgba(255, 240, 200, ${Math.min(0.5, state.novaFlash)})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else {
      drawHud(state, best);
      if (screen === SCREEN_PAUSED) drawPaused(state);
      else if (screen === SCREEN_OVER) drawGameOver(state, best);
    }

    // Vignette to keep the eye on the fight.
    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  return { draw };
}
