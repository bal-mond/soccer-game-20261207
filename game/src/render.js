// All canvas drawing for Harbour Cup: the harbour arena (stands, crowd,
// floodlights), the striped pitch with line markings and netted goals,
// players with kit numbers, the ball, particles, and every screen.
import { PITCH } from './physics.js';
import { teamById } from './teams.js';
import { groupStandings, currentStageLabel, nextGroupOpponent } from './tournament.js';

const W = 1280;
const H = 720;

// Fixed crowd dots so the stands look the same every frame.
const CROWD = [];
{
  let s = 1234567;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const palette = ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b', '#e07a5f', '#ffffff', '#ffd60a'];
  for (let i = 0; i < 900; i++) {
    CROWD.push({ x: rnd(), y: rnd(), c: palette[i % palette.length], p: rnd() * Math.PI * 2 });
  }
}

// Crowd dots in world space, ringing the pitch so the arena surrounds it
// on every side no matter where the camera sits.
const CROWD_WORLD = [];
{
  let s = 987654;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const palette = ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b', '#ffffff', '#ffd60a'];
  for (let i = 0; i < 1400; i++) {
    const x = -520 + rnd() * 2120;
    const y = -260 + rnd() * 1200;
    if (x > -20 && x < PITCH.w + 20 && y > -20 && y < PITCH.h + 20) continue;
    CROWD_WORLD.push({ x, y, c: palette[i % palette.length], p: rnd() * Math.PI * 2 });
  }
}

function drawSurround(ctx, t, timeOfDay, now, excitement) {
  const sky = skyColours(timeOfDay);
  ctx.fillStyle = sky.stand;
  ctx.fillRect(t.toX(-560), t.toY(-300), 2160 * t.scale, 1280 * t.scale);
  for (const d of CROWD_WORLD) {
    const jump = excitement > 0.25 ? Math.abs(Math.sin(now / 130 + d.p)) * excitement * 8 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(t.toX(d.x), t.toY(d.y) - jump, 4, 5);
  }
}

function drawFloodlights(ctx, timeOfDay) {
  const sky = skyColours(timeOfDay);
  if (!sky.flood) return;
  ctx.fillStyle = 'rgba(255, 244, 200, 0.08)';
  for (const fx of [120, 640, 1160]) {
    ctx.beginPath();
    ctx.moveTo(fx, 40);
    ctx.lineTo(fx - 260, 700);
    ctx.lineTo(fx + 260, 700);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fff3b0';
  for (const fx of [120, 640, 1160]) {
    ctx.beginPath();
    ctx.arc(fx, 42, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}
function skyColours(timeOfDay) {
  if (timeOfDay === 'night') return { top: '#0b1026', bottom: '#1b2a4a', stand: '#232946', flood: true };
  if (timeOfDay === 'dusk') return { top: '#ff9e57', bottom: '#5a3d6e', stand: '#3a2b4a', flood: true };
  return { top: '#7ec8e3', bottom: '#cfeef7', stand: '#4a6b8a', flood: false };
}

export function drawButton(ctx, b, hover) {
  ctx.save();
  ctx.fillStyle = b.active ? '#ffd60a' : hover ? '#f4f1de' : '#ffffff';
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#14213d';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function worldTransform(match) {
  const cam = match ? match.cam : { x: PITCH.w / 2, y: PITCH.h / 2, zoom: 1 };
  const scale = 0.82 * cam.zoom;
  return {
    scale,
    toX(wx) { return W / 2 + (wx - cam.x) * scale; },
    toY(wy) { return 400 + (wy - cam.y) * scale; },
  };
}

function drawStands(ctx, t, timeOfDay, now, excitement) {
  const sky = skyColours(timeOfDay);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stands: two banks above and below the pitch in world space.
  ctx.fillStyle = sky.stand;
  ctx.fillRect(0, 60, W, 78);
  ctx.fillRect(0, 640, W, 80);
  // Crowd dots in the stands.
  for (const d of CROWD) {
    const topBank = d.y < 0.5;
    const x = 20 + d.x * (W - 40);
    const baseY = topBank ? 72 + (d.y * 2) * 56 : 652 + ((d.y - 0.5) * 2) * 56;
    const jump = excitement > 0.25 ? Math.abs(Math.sin(now / 130 + d.p)) * excitement * 9 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(x, baseY - jump, 4, 5);
  }
  // Arena name board.
  ctx.fillStyle = 'rgba(20, 33, 61, 0.85)';
  roundRect(ctx, W / 2 - 210, 8, 420, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOUR ARENA', W / 2, 26);
}

function drawPitch(ctx, t, match, now) {
  // Striped grass.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3d';
    ctx.fillRect(t.toX(i * 90), t.toY(0), 90 * t.scale + 1, PITCH.h * t.scale);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(t.toX(0), t.toY(0), PITCH.w * t.scale, PITCH.h * t.scale);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(t.toX(PITCH.w / 2), t.toY(0));
  ctx.lineTo(t.toX(PITCH.w / 2), t.toY(PITCH.h));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(t.toX(PITCH.w / 2), t.toY(PITCH.h / 2), 70 * t.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(t.toX(PITCH.w / 2), t.toY(PITCH.h / 2), 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  // Boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(t.toX(Math.min(x0, x0 + dir * 150)), t.toY(PITCH.h / 2 - 170), 150 * t.scale, 340 * t.scale);
    ctx.strokeRect(t.toX(Math.min(x0, x0 + dir * 60)), t.toY(PITCH.h / 2 - 100), 60 * t.scale, 200 * t.scale);
    ctx.beginPath();
    ctx.arc(t.toX(x0 + dir * 105), t.toY(PITCH.h / 2), 60 * t.scale, side === 0 ? -Math.PI / 2.4 : Math.PI - Math.PI / 2.4, side === 0 ? Math.PI / 2.4 : Math.PI + Math.PI / 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(t.toX(x0 + dir * 105), t.toY(PITCH.h / 2), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[0, 0], [PITCH.w, 0], [0, PITCH.h], [PITCH.w, PITCH.h]]) {
    ctx.beginPath();
    ctx.arc(t.toX(cx), t.toY(cy), 16 * t.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx, t, match) {
  const goalTop = (PITCH.h - PITCH.goalW) / 2;
  const ripple = match ? match.netRipple : 0;
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net: a mesh box behind the goal line, sagging with the ripple.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    const sag = ripple * 10 * Math.sin(Date.now() / 90);
    ctx.fillRect(t.toX(gx + (side === 0 ? -PITCH.goalDepth : 0)) , t.toY(goalTop), PITCH.goalDepth * t.scale, PITCH.goalW * t.scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const y = goalTop + (i / 6) * PITCH.goalW;
      ctx.beginPath();
      ctx.moveTo(t.toX(gx), t.toY(y));
      ctx.lineTo(t.toX(gx + dir * PITCH.goalDepth) + sag, t.toY(y));
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const x = gx + dir * (i / 4) * PITCH.goalDepth;
      ctx.beginPath();
      ctx.moveTo(t.toX(x), t.toY(goalTop));
      ctx.lineTo(t.toX(x), t.toY(goalTop + PITCH.goalW));
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(t.toX(gx) - 3, t.toY(goalTop) - 3, 6, 6);
    ctx.fillRect(t.toX(gx) - 3, t.toY(goalTop + PITCH.goalW) - 3, 6, 6);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(t.toX(gx) - 2, t.toY(goalTop), 4, PITCH.goalW * t.scale);
  }
}

function drawPlayers(ctx, t, match, now) {
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = p.team === 0 ? match.home : match.away;
    const x = t.toX(p.x);
    const y = t.toY(p.y);
    const r = 15 * t.scale + 3;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + r * 0.8, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (p.team === 0 && match.players[0] && match.controlled === p.index && match.phase === 'play') {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body.
    ctx.fillStyle = team.home;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.role === 'GK' ? '#ffd60a' : '#14213d';
    ctx.lineWidth = p.role === 'GK' ? 3 : 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(p.facing) * r, y + Math.sin(p.facing) * r);
    ctx.stroke();
    // Kit number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(10, Math.round(r))}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), x, y + 1);
    // Stamina bar above the controlled player.
    if (p.team === 0 && match.controlled === p.index && match.phase === 'play') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 18, y - r - 12, 36, 5);
      ctx.fillStyle = p.stamina > 30 ? '#80ed99' : '#ff5d8f';
      ctx.fillRect(x - 18, y - r - 12, 36 * (p.stamina / 100), 5);
    }
  }
}

function drawBall(ctx, t, match) {
  const b = match.ball;
  const x = t.toX(b.x);
  const y = t.toY(b.y);
  const lift = b.z * t.scale * 0.55;
  const r = 8 * t.scale + 2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + r * 0.8, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#14213d';
  ctx.beginPath();
  ctx.arc(x + Math.cos(b.spin) * r * 0.35, y - lift + Math.sin(b.spin) * r * 0.35, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, t, match) {
  for (const pt of match.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(t.toX(pt.x) - pt.size / 2, t.toY(pt.y) - pt.size / 2 - pt.z * t.scale * 0.55, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, match, ui) {
  const bx = 24;
  const by = 56;
  ctx.fillStyle = 'rgba(20, 33, 61, 0.92)';
  roundRect(ctx, bx, by, 430, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.home.short, bx + 16, by + 22);
  ctx.textAlign = 'right';
  ctx.fillText(match.away.short, bx + 414, by + 22);
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(match.scoreText(), bx + 215, by + 22);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = '#a8dadc';
  ctx.fillText(`${match.stageLabel}  •  ${match.clockText()}`, bx + 215, by + 48);
  // Difficulty + time-of-day chips.
  ctx.fillStyle = 'rgba(20, 33, 61, 0.92)';
  roundRect(ctx, W - 300, by, 276, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.difficulty.toUpperCase()}  •  ${match.timeOfDay.toUpperCase()}`, W - 162, by + 24);
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = '#a8dadc';
  ctx.fillText(`Possession ${match.possession[0]}% - ${match.possession[1]}%`, W - 162, by + 46);
  if (ui.muted) {
    ctx.fillStyle = '#ff5d8f';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('MUTED (M)', W - 162, by + 62);
  }
}

function drawTicker(ctx, ui) {
  ctx.fillStyle = 'rgba(20, 33, 61, 0.92)';
  ctx.fillRect(0, H - 34, W, 34);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎙', 14, H - 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText(ui.ticker || '', 44, H - 17);
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(20, 33, 61, 0.82)';
  roundRect(ctx, W / 2 - 320, H / 2 - 70, 640, 140, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, H / 2 - 22);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px Arial, sans-serif';
    ctx.fillText(sub, W / 2, H / 2 + 28);
  }
}

export function drawMatch(ctx, match, ui, now) {
  const shakeX = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
  const shakeY = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  const excitement = ui.excitement || 0;
  drawStands(ctx, null, match.timeOfDay, now, excitement);
  const t = worldTransform(match);
  drawSurround(ctx, t, match.timeOfDay, now, excitement);
  drawPitch(ctx, t, match, now);
  drawGoals(ctx, t, match);
  drawPlayers(ctx, t, match, now);
  drawBall(ctx, t, match);
  drawParticles(ctx, t, match);
  drawFloodlights(ctx, match.timeOfDay);
  ctx.restore();
  drawScoreboard(ctx, match, ui);
  if (match.phase === 'intro') drawBanner(ctx, `${match.home.name}  vs  ${match.away.name}`, `${match.stageLabel} — ${match.difficulty.toUpperCase()} • ${match.timeOfDay.toUpperCase()} — first to the final whistle wins`);
  if (match.phase === 'goal') drawBanner(ctx, 'GOAL!', `${match.scoreText()} — ${match.home.short} vs ${match.away.short}`);
  if (match.phase === 'halftime') drawBanner(ctx, 'HALF TIME', `${match.scoreText()} — the second half starts soon`);
  if (match.phase === 'setpiece' && match.setPiece) {
    const sp = match.setPiece;
    const label = sp.kind === 'corner' ? 'CORNER' : sp.kind === 'freekick' ? 'FREE KICK' : sp.kind === 'penalty' ? 'PENALTY' : 'GOAL KICK';
    const hint = sp.attackingTeam === 0 ? 'SPACE shoot / X pass — aim with arrows' : 'The taker lines up...';
    drawBanner(ctx, label, hint);
  }
  if (match.phase === 'shootout' && match.shootout) {
    const s = match.shootout;
    const turn = s.phase === 'player-kick' ? 'Your kick — aim with UP/DOWN, SPACE to shoot' : 'Their kick — move the keeper with UP/DOWN, SPACE to dive';
    drawBanner(ctx, `PENALTY SHOOTOUT  ${s.playerScored}-${s.oppScored}`, turn);
  }
  if (match.phase === 'fulltime') drawBanner(ctx, 'FULL TIME', `${match.scoreText()} — ${match.home.short} vs ${match.away.short}`);
  if (match.phase === 'shootout-end' && match.shootout) {
    const won = match.shootout.winner === 'player';
    drawBanner(ctx, won ? 'YOU WIN THE SHOOTOUT!' : 'SHOOTOUT LOST', `${match.shootout.playerScored} - ${match.shootout.oppScored} on penalties`);
  }
  if (ui.paused) drawBanner(ctx, 'PAUSED', 'Press P to resume');
  drawTicker(ctx, ui);
}

function drawTable(ctx, x, y, w, title, rows) {
  ctx.fillStyle = 'rgba(20, 33, 61, 0.92)';
  roundRect(ctx, x, y, w, 34 + rows.length * 30, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + 14, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  rows.forEach((r, i) => {
    ctx.fillText(r, x + 14, y + 52 + i * 30);
  });
}

export function drawHub(ctx, app, now) {
  const t = app.tournament;
  ctx.fillStyle = '#14213d';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1d3557');
  grad.addColorStop(1, '#14213d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOUR CUP', W / 2, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Road to the Final — win your group, then the knockouts', W / 2, 98);
  // Group tables.
  const groups = [
    { title: 'GROUP A', ids: t.groupA },
    { title: 'GROUP B', ids: t.groupB },
  ];
  groups.forEach((g, gi) => {
    const rows = groupStandings(t, g.ids).map((s, i) => {
      const team = teamById(s.id);
      const mark = s.id === t.playerTeamId ? ' ★ YOU' : '';
      return `${i + 1}. ${team.name}   P${s.played}  W${s.won}  D${s.drawn}  L${s.lost}  ${s.gf}-${s.ga}  ${s.points} pts${mark}`;
    });
    drawTable(ctx, 90 + gi * 620, 140, 580, g.title, rows);
  });
  // Bracket / next match.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 90, 360, 1100, 150, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(currentStageLabel(t), 120, 392);
  ctx.font = '17px Arial, sans-serif';
  const lines = [];
  if (t.stage === 'group') {
    const oppId = nextGroupOpponent(t);
    lines.push(`Next opponent: ${oppId ? teamById(oppId).name : '—'}`);
    lines.push('Win the group or finish second to reach the semi-final.');
  } else if (t.stage === 'semi') {
    lines.push(`Semi-final opponent: ${teamById(t.semiOpponent).name}`);
    lines.push('A draw goes to a penalty shootout. Win and you reach The Final.');
  } else if (t.stage === 'final') {
    lines.push(`The Final opponent: ${teamById(t.finalOpponent).name}`);
    lines.push('Ninety seconds. One trophy. Night match under the floodlights.');
  } else if (t.stage === 'champion') {
    lines.push('You are Harbour Cup champions!');
  } else {
    lines.push('Your cup run is over — but the harbour never forgets a fighter.');
  }
  lines.forEach((l, i) => ctx.fillText(l, 120, 424 + i * 28));
  // Recent results.
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Recent results:', 120, 544);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  t.results.slice(-3).forEach((r, i) => {
    const h = teamById(r.home);
    const a = teamById(r.away);
    ctx.fillText(`${r.stage}: ${h.short} ${r.homeGoals}-${r.awayGoals} ${a.short}`, 120, 570 + i * 22);
  });
  for (const b of app.ui.buttons) drawButton(ctx, b, app.ui.hover === b.id);
  drawTicker(ctx, app.ui);
}

export function drawTitle(ctx, app, now) {
  ctx.fillStyle = '#14213d';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1d3557');
  grad.addColorStop(0.55, '#14213d');
  grad.addColorStop(1, '#0b1026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Decorative pitch stripes at the bottom.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(47,158,68,0.5)' : 'rgba(43,138,61,0.5)';
    ctx.fillRect(i * 160, 560, 160, 160);
  }
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOUR CUP', W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('Road to the Final', W / 2, 196);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#a8dadc';
  ctx.fillText('A 5-a-side tournament: group stage, semi-final, final — corners, free kicks,', W / 2, 240);
  ctx.fillText('penalties, skill moves, three AI tiers, and a crowd that roars when you score.', W / 2, 266);
  // Team picker.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Pick your club:', 90, 316);
  for (const b of app.ui.buttons.filter((b) => b.group === 'team')) drawButton(ctx, b, app.ui.hover === b.id);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('Difficulty:', 90, 452);
  for (const b of app.ui.buttons.filter((b) => b.group === 'diff')) drawButton(ctx, b, app.ui.hover === b.id);
  for (const b of app.ui.buttons.filter((b) => !b.group)) drawButton(ctx, b, app.ui.hover === b.id);
  ctx.fillStyle = '#a8dadc';
  ctx.font = '15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Move: WASD / arrows  •  Shoot: SPACE  •  Chip: C  •  Pass: X  •  Through-ball: Z  •  Sprint: SHIFT  •  Pause: P  •  Mute: M', W / 2, 660);
  drawTicker(ctx, app.ui);
}

export function drawTrophy(ctx, app, now) {
  ctx.fillStyle = '#0b1026';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1d3557');
  grad.addColorStop(1, '#0b1026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Confetti.
  for (let i = 0; i < 120; i++) {
    const x = (i * 97 + now / 12) % W;
    const y = (i * 53 + now / 7) % H;
    ctx.fillStyle = ['#ffd60a', '#ff5d8f', '#4cc9f0', '#80ed99', '#ffffff'][i % 5];
    ctx.fillRect(x, y, 6, 9);
  }
  // The cup.
  ctx.save();
  ctx.translate(W / 2, 300);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.moveTo(-90, -80);
  ctx.quadraticCurveTo(-90, 40, 0, 60);
  ctx.quadraticCurveTo(90, 40, 90, -80);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e9c46a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-95, -40, 34, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(95, -40, 34, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(-14, 60, 28, 50);
  ctx.fillRect(-46, 110, 92, 16);
  ctx.restore();
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHAMPIONS!', W / 2, 520);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px Arial, sans-serif';
  const team = teamById(app.tournament.playerTeamId);
  ctx.fillText(`${team.name} lift the Harbour Cup — ${app.tournament.results.length} matches, road to the final complete.`, W / 2, 560);
  for (const b of app.ui.buttons) drawButton(ctx, b, app.ui.hover === b.id);
  drawTicker(ctx, app.ui);
}

export function drawOut(ctx, app, now) {
  ctx.fillStyle = '#14213d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('The cup run ends here', W / 2, 260);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#a8dadc';
  ctx.fillText('The harbour crowd applauds you off — start a new run and chase the trophy again.', W / 2, 310);
  for (const b of app.ui.buttons) drawButton(ctx, b, app.ui.hover === b.id);
  drawTicker(ctx, app.ui);
}
