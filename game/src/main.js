// Harbour Cup Soccer — bootstrap, game loop, camera, menus and test hooks.
// One clear job: wire every module together and run the match.

import { makeRng, hashSeed, clamp } from './random.js';
import { SoundSynth } from './audio.js';
import { InputState } from './input.js';
import { makeMatch, updateMatch, startMatch, startKickoff, PHASES, pauseMatch, resumeMatch } from './match.js';
import { drawPitch, drawGoals, drawBall, drawScoreboard, drawBanner, drawMenu, drawFulltime, drawPause, drawHint, makeParticles } from './render.js';
import { parseShotParams, stageShot } from './shots.js';
import { PITCH } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = parseShotParams(window.location.search);
const rng = makeRng(hashSeed(`harbour-cup-${params.seed}`));
const sound = new SoundSynth();
const input = new InputState(canvas);
const particles = makeParticles(rng);

let match = makeMatch(params.seed, 'normal');
let difficulty = 'normal';
let muted = false;
let frozen = false;
let frozenTime = 0;
let lastGoalKey = '';
let viewTime = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr;
  canvas.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

// Camera: gentle follow of the ball, clamped so the whole pitch stays readable.
function cameraOffset() {
  const bx = match.ball.x - (PITCH.margin + PITCH.width / 2);
  const by = match.ball.y - (PITCH.margin + PITCH.height / 2);
  return { x: clamp(bx * 0.045, -26, 26), y: clamp(by * 0.045, -16, 16) };
}

function render(time) {
  ctx.clearRect(0, 0, 1280, 720);
  const cam = cameraOffset();
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawPitch(ctx, time, params.seed);
  drawGoals(ctx);
  // Players, sorted by y so nearer ones draw on top.
  const ordered = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(p, time);
  drawBall(ctx, match.ball, time);
  drawParticles(ctx);
  ctx.restore();
  drawScoreboard(ctx, match);
  if (match.phase === PHASES.GOAL) {
    drawBanner(ctx, 'GOAL!', match.message.replace('GOAL! ', ''), match.phaseTimer);
  } else if (match.phase === PHASES.KICKOFF) {
    drawBanner(ctx, match.half === 1 ? 'KICK OFF' : 'SECOND HALF', match.message, 1.2 - match.phaseTimer);
  } else if (match.phase === PHASES.HALFTIME) {
    drawBanner(ctx, 'HALF-TIME', `${match.score.home} – ${match.score.away}  •  Harbor Gulls vs Ember Foxes`, 1);
  }
  if (match.phase === PHASES.MENU) drawMenu(ctx, match, difficulty, muted);
  if (match.phase === PHASES.FULLTIME) drawFulltime(ctx, match);
  if (match.phase === PHASES.PAUSED) drawPause(ctx);
  if (match.phase === PHASES.PLAY || match.phase === PHASES.KICKOFF) drawHint(ctx, match);
}

function drawPlayer(p, time) {
  // Local wrapper so render.js stays the only file that knows player art.
  const bob = p.moving ? Math.sin(p.anim) * 2 : Math.sin(p.anim * 0.5) * 0.8;
  const isControlled = match.controlled === p && match.phase === PHASES.PLAY;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.fillStyle = p.team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 3, p.y - 4 + bob * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.team.numberColor;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 6 + bob * 0.4);
  if (p.stamina < 45 && p.team.key === 'home') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 12, p.y + 18, 24, 4);
    ctx.fillStyle = p.stamina < 20 ? '#e4572e' : '#f2c14e';
    ctx.fillRect(p.x - 12, p.y + 18, 24 * (p.stamina / 100), 4);
  }
}

function drawParticles(ctx2) {
  for (const p of particles.list) {
    ctx2.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx2.fillStyle = p.color;
    ctx2.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx2.globalAlpha = 1;
}

function goalBurst() {
  const gx = match.lastGoalTeam === 'home'
    ? PITCH.margin + PITCH.width + 10
    : PITCH.margin - 10;
  particles.burst(gx, PITCH.margin + PITCH.height / 2, ['#ffe14d', '#17b6a4', '#ffffff', '#e8632c'], 90, 320);
  match.shake = 12;
}

function announce(text) {
  statusEl.textContent = text;
}

function handleMenuClick(x, y) {
  // Difficulty buttons.
  const keys = ['easy', 'normal', 'hard'];
  for (let i = 0; i < keys.length; i++) {
    const bx = 640 - 300 + i * 210;
    if (x >= bx && x <= bx + 190 && y >= 300 && y <= 356) {
      difficulty = keys[i];
      match.difficulty = difficulty;
      sound.ensure();
      return true;
    }
  }
  if (x >= 490 && x <= 790 && y >= 390 && y <= 448) {
    sound.ensure();
    sound.whistle('short');
    startMatch(match);
    announce('Match started. Harbor Gulls versus Ember Foxes.');
    return true;
  }
  return false;
}

function handleFulltimeClick(x, y) {
  if (x >= 490 && x <= 790 && y >= 470 && y <= 526) {
    sound.ensure();
    match = makeMatch(params.seed, difficulty);
    startMatch(match);
    return true;
  }
  return false;
}

canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (1280 / r.width);
  const y = (e.clientY - r.top) * (720 / r.height);
  if (match.phase === PHASES.MENU) handleMenuClick(x, y);
  else if (match.phase === PHASES.FULLTIME) handleFulltimeClick(x, y);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) viewTime += dt;
  const t = frozen ? frozenTime : viewTime;
  const polled = input.poll();
  if (input.consumeKey('m')) {
    muted = !muted;
    sound.setMuted(muted);
  }
  if (input.consumeKey('p') || input.consumeKey('escape')) {
    if (match.phase === PHASES.PAUSED) resumeMatch(match);
    else pauseMatch(match);
  }
  if ((input.consumeKey('enter') || input.consumeKey(' ')) && match.phase === PHASES.MENU) {
    sound.ensure();
    startMatch(match);
  } else if (input.consumeKey('enter') && match.phase === PHASES.FULLTIME) {
    match = makeMatch(params.seed, difficulty);
    startMatch(match);
  }
  if (!frozen && (match.phase === PHASES.PLAY || match.phase === PHASES.KICKOFF || match.phase === PHASES.GOAL || match.phase === PHASES.HALFTIME)) {
    updateMatch(match, dt, match.phase === PHASES.PLAY ? polled : null, rng, sound);
    const goalKey = `${match.score.home}-${match.score.away}`;
    if (match.phase === PHASES.GOAL && goalKey !== lastGoalKey) {
      lastGoalKey = goalKey;
      goalBurst();
    }
    particles.update(dt);
  }
  render(t);
  input.endFrame();
  if (!frozen) requestAnimationFrame(frame);
}

// Staged shots: settle a fixed number of steps, then freeze the picture.
if (params.frozen) {
  const steps = stageShot(match, params.shot, rng);
  for (let i = 0; i < steps; i++) {
    updateMatch(match, 1 / 60, null, rng, null);
    particles.update(1 / 60);
  }
  if (params.shot === 'goal') {
    goalBurst();
    for (let i = 0; i < 24; i++) particles.update(1 / 60);
  }
  frozen = true;
  frozenTime = 1.6;
  render(frozenTime);
  announce(`Harbour Cup Soccer — ${params.shot} scene.`);
} else {
  startKickoff(match, 'home');
  match.phase = PHASES.MENU;
  requestAnimationFrame(frame);
}

// Test and automation hooks (also how screenshots are staged in CI).
window.__soccer = {
  match: () => match,
  phase: () => match.phase,
  score: () => ({ ...match.score }),
  clock: () => match.clock,
  ball: () => ({ x: match.ball.x, y: match.ball.y, owner: match.ball.owner ? match.ball.owner.name : null }),
  start: () => startMatch(match),
  forceGoal: (team) => {
    match.ball.owner = null;
    match.ball.x = team === 'home' ? PITCH.margin + PITCH.width + 5 : PITCH.margin - 5;
    match.ball.y = PITCH.margin + PITCH.height / 2;
    match.ball.vx = team === 'home' ? 200 : -200;
    match.ball.vy = 0;
  },
  setClock: (s) => { match.clock = s; },
  players: () => match.players.map((p) => ({ name: p.name, team: p.team.key, x: Math.round(p.x), y: Math.round(p.y), stamina: Math.round(p.stamina) })),
  difficulty: () => difficulty,
};
