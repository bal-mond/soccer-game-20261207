// All drawing: striped pitch, goals, floodlit stands and crowd, players with
// kits and numbers, the ball, particles, scoreboard, banners and screens.
// One clear job: turn match state into a picture.

import { PITCH, COLORS, TEAMS } from './config.js';
import { clamp, lerp } from './random.js';
import { formatClock, PHASES, resultText } from './match.js';

export function makeParticles(rng) {
  const list = [];
  return {
    list,
    burst(x, y, colors, n, speed) {
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const v = speed * (0.4 + rng() * 0.8);
        list.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 120,
          life: 0.9 + rng() * 0.9,
          max: 1.8,
          color: colors[Math.floor(rng() * colors.length)],
          size: 3 + rng() * 4,
        });
      }
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) list.splice(i, 1);
      }
    },
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time, crowdSeed) {
  const m = PITCH.margin;
  const W = PITCH.width;
  const H = PITCH.height;

  // Night stands around the pitch.
  ctx.fillStyle = COLORS.nightSky;
  ctx.fillRect(0, 0, 1280, 720);
  // Floodlight glow.
  const glow = ctx.createRadialGradient(640, 330, 120, 640, 330, 620);
  glow.addColorStop(0, 'rgba(255,246,210,0.20)');
  glow.addColorStop(1, 'rgba(255,246,210,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 720);

  drawStands(ctx, m, W, H, time, crowdSeed);

  // Grass with mowing stripes.
  const stripes = 13;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(m + (i * W) / stripes, m, W / stripes + 1, H);
  }

  // Line markings.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(m, m, W, H);
  ctx.beginPath();
  ctx.moveTo(m + W / 2, m);
  ctx.lineTo(m + W / 2, m + H);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m + W / 2, m + H / 2, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(m + W / 2, m + H / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir > 0 ? m : m + W;
    const sign = dir > 0 ? 1 : -1;
    ctx.strokeRect(x0, m + H / 2 - PITCH.penaltyWidth / 2, sign * PITCH.penaltyDepth, PITCH.penaltyWidth);
    ctx.strokeRect(x0, m + H / 2 - 110, sign * 62, 220);
    ctx.beginPath();
    ctx.arc(x0 + sign * 84, m + H / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[m, m], [m + W, m], [m, m + H], [m + W, m + H]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, PITCH.cornerRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStands(ctx, m, W, H, time, crowdSeed) {
  // Four stands: darker bands with a seeded crowd of dots that bounce.
  const bands = [
    { x: 0, y: 0, w: 1280, h: m - 8 },
    { x: 0, y: m + H + 8, w: 1280, h: 720 - (m + H + 8) },
    { x: 0, y: m - 8, w: m - 8, h: H + 16 },
    { x: m + W + 8, y: m - 8, w: 1280 - (m + W + 8), h: H + 16 },
  ];
  bands.forEach((b, bi) => {
    ctx.fillStyle = bi % 2 === 0 ? COLORS.standA : COLORS.standB;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });
  // Crowd dots: deterministic pseudo-random from seed + index.
  const dots = 420;
  for (let i = 0; i < dots; i++) {
    const h1 = Math.sin(i * 127.1 + crowdSeed * 311.7) * 43758.5453;
    const r1 = h1 - Math.floor(h1);
    const h2 = Math.sin(i * 269.5 + crowdSeed * 183.3) * 28001.8384;
    const r2 = h2 - Math.floor(h2);
    const h3 = Math.sin(i * 97.3 + crowdSeed * 57.1) * 12345.6789;
    const r3 = h3 - Math.floor(h3);
    let x;
    let y;
    if (r1 < 0.45) {
      x = 8 + r2 * 1264;
      y = r3 < 0.5 ? 6 + r2 * 26 : m + H + 14 + r2 * 26;
    } else if (r1 < 0.72) {
      x = 6 + r2 * 28;
      y = m + r3 * H;
    } else {
      x = m + W + 14 + r2 * 28;
      y = m + r3 * H;
    }
    const bounce = Math.abs(Math.sin(time * 2.2 + i * 0.7)) * 2.2;
    ctx.fillStyle = COLORS.crowdDots[i % COLORS.crowdDots.length];
    ctx.fillRect(x, y - bounce, 3, 3);
  }
  // Hoardings: the fixture line sits under the scoreboard (drawScoreboard),
  // so the stands stay clean crowd bands with no text hidden behind it.
}

export function drawGoals(ctx) {
  const m = PITCH.margin;
  const H = PITCH.height;
  const gy0 = m + H / 2 - PITCH.goalWidth / 2;
  const gy1 = m + H / 2 + PITCH.goalWidth / 2;
  for (const [x, dir] of [[m, -1], [m + PITCH.width, 1]]) {
    // Net box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(Math.min(x, x + dir * PITCH.goalDepth), gy0, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= PITCH.goalDepth; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(x + dir * gx, gy0);
      ctx.lineTo(x + dir * gx, gy1);
      ctx.stroke();
    }
    for (let gy = gy0; gy <= gy1; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + dir * PITCH.goalDepth, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, gy0);
    ctx.lineTo(x, gy1);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, gy0, 4, 0, Math.PI * 2);
    ctx.arc(x, gy1, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  const bob = p.moving ? Math.sin(p.anim) * 2 : Math.sin(p.anim * 0.5) * 0.8;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 6, p.y - 40);
    ctx.lineTo(p.x + 6, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with trim ring.
  ctx.fillStyle = p.team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 3, p.y - 4 + bob * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = p.team.numberColor;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 6 + bob * 0.4);
  // Stamina bar when tired.
  if (p.stamina < 45 && p.team === TEAMS.home) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 12, p.y + 18, 24, 4);
    ctx.fillStyle = p.stamina < 20 ? '#e4572e' : '#f2c14e';
    ctx.fillRect(p.x - 12, p.y + 18, 24 * (p.stamina / 100), 4);
  }
  // Dive stretch.
  if (p.dive > 0) {
    ctx.strokeStyle = p.team.kit;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - Math.cos(p.diveAngle) * 18, p.y - Math.sin(p.diveAngle) * 18);
    ctx.stroke();
  }
}

export function drawBall(ctx, ball, time) {
  // Trail.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const a = (i / ball.trail.length) * 0.25;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, 4 + i * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  const scale = 1 + ball.z / 160;
  const by = ball.y - ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 9 * scale, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ball.x, by, 8 * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon patches, rotating with spin.
  ctx.fillStyle = '#1c2733';
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.rotate(ball.spin);
  ctx.beginPath();
  ctx.arc(0, 0, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 5.6 * scale, Math.sin(a) * 5.6 * scale, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawScoreboard(ctx, match) {
  const w = 470;
  const h = 46;
  const x = 640 - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8,20,32,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('GUL', x + 52, y + h / 2);
  ctx.fillText('FOX', x + w - 52, y + h / 2);
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(x + 88, y + 12, 16, 22);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(x + w - 104, y + 12, 16, 22);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, 640, y + h / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(formatClock(match.clock), x + w - 178, y + h / 2);
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3d8';
  ctx.fillText(match.half === 1 ? '1ST HALF' : '2ND HALF', x + 178, y + h / 2);
  // Team names under the board.
  ctx.textAlign = 'center';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Harbor Gulls  vs  Ember Foxes  •  Coastal Cup Final', 640, y + h + 16);
}

export function drawBanner(ctx, text, sub, time) {
  const scale = 1 + Math.sin(Math.min(1, time * 4) * Math.PI) * 0.04;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(8,20,32,0.82)';
  roundRect(ctx, -330, -58, 660, 116, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 3;
  roundRect(ctx, -330, -58, 660, 116, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(text, 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(sub, 0, 32);
  ctx.restore();
}

export function drawMenu(ctx, match, difficulty, muted) {
  ctx.fillStyle = 'rgba(6,16,28,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOUR CUP SOCCER', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Harbor Gulls  vs  Ember Foxes', 640, 210);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.fillText('5-a-side under the floodlights  •  2 × 90-second halves  •  first to the final whistle wins', 640, 246);
  // Difficulty buttons.
  const keys = ['easy', 'normal', 'hard'];
  keys.forEach((k, i) => {
    const bx = 640 - 300 + i * 210;
    const by = 300;
    const selected = difficulty === k;
    ctx.fillStyle = selected ? '#ffe14d' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, bx, by, 190, 56, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffe14d' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, 190, 56, 12);
    ctx.stroke();
    ctx.fillStyle = selected ? '#14202e' : '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(k.toUpperCase(), bx + 95, by + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(k === 'easy' ? 'Harbour League' : k === 'normal' ? 'Coastal Cup' : 'Storm Final', bx + 95, by + 40);
  });
  ctx.fillStyle = '#ffe14d';
  roundRect(ctx, 490, 390, 300, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#14202e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('▶  KICK OFF', 640, 420);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Move: WASD / Arrows    •    Shoot: Space (hold to charge)    •    Pass: X', 640, 490);
  ctx.fillText('Mouse: click to pass or shoot toward the pointer    •    Sprint: Shift    •    Pause: P', 640, 516);
  ctx.fillText(`Sound: ${muted ? 'muted (M to unmute)' : 'on (M to mute)'}    •    Click KICK OFF or press Enter`, 640, 542);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game: Harbor Gulls vs Ember Foxes — no real clubs, no borrowed art.', 640, 620);
}

export function drawFulltime(ctx, match) {
  ctx.fillStyle = 'rgba(6,16,28,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(resultText(match), 640, 210);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, 640, 290);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.fillText('Harbor Gulls  vs  Ember Foxes', 640, 340);
  const totalPoss = match.stats.possessionHome + match.stats.possessionAway;
  const possHome = totalPoss > 0 ? Math.round((match.stats.possessionHome / totalPoss) * 100) : 50;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Shots   Gulls ${match.stats.homeShots}  –  ${match.stats.awayShots} Foxes`, 640, 400);
  ctx.fillText(`Passes ${match.stats.passes}   •   Tackles ${match.stats.tackles}   •   Possession ${possHome}% – ${100 - possHome}%`, 640, 428);
  ctx.fillStyle = '#ffe14d';
  roundRect(ctx, 490, 470, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#14202e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('↻  PLAY AGAIN', 640, 499);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press Enter or click PLAY AGAIN for a rematch.', 640, 560);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,16,28,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.fillText('Press P or Esc to resume', 640, 380);
}

export function drawHint(ctx, match) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD move  •  Space shoot  •  X pass  •  Shift sprint  •  Click: kick toward pointer', 14, 699);
  if (match.controlled) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(`You: ${match.controlled.name} #${match.controlled.number}`, 1266, 699);
  }
}
