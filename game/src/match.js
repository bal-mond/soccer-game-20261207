// Match flow: menu, kickoff, play, goal, halftime, full-time, restart.
// One clear job: the clock, the score, and what phase the match is in.

import { PITCH, MATCH, PHYSICS, TEAMS, DIFFICULTY } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { makeBall, resetBall, stepBall, kickBall, dribble, clampPlayer, moveToward } from './physics.js';
import { makePlayer, placeTeam, runTeamAi, tryPickup } from './ai.js';

export const PHASES = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function makeMatch(seed, difficulty = 'normal') {
  const home = [];
  const away = [];
  for (let i = 0; i < 5; i++) {
    home.push(makePlayer(TEAMS.home, i, { role: ['GK', 'DF', 'DF', 'FW', 'FW'][i] }));
    away.push(makePlayer(TEAMS.away, i, { role: ['GK', 'DF', 'DF', 'FW', 'FW'][i] }));
  }
  home.forEach((p, i) => { p.name = ['Marlow', 'Kestrel', 'Brine', 'Tallow', 'Pip'][i]; });
  away.forEach((p, i) => { p.name = ['Ash', 'Rowan', 'Cinder', 'Flint', 'Sable'][i]; });
  // Deterministic idle animation phase: never Math.random here, or two
  // identical seeds would render different pixels.
  [...home, ...away].forEach((p, i) => { p.anim = (i * 1.37 + seed * 0.13) % 10; });
  return {
    seed,
    difficulty,
    phase: PHASES.MENU,
    prevPhase: PHASES.MENU,
    half: 1,
    clock: MATCH.halfSeconds,
    score: { home: 0, away: 0 },
    stats: { homeShots: 0, awayShots: 0, passes: 0, tackles: 0, possessionHome: 0, possessionAway: 0 },
    players: [...home, ...away],
    home,
    away,
    ball: makeBall(),
    controlled: null,
    lastGoalTeam: null,
    goalScorer: null,
    phaseTimer: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    kickoffTeam: 'home',
    events: [],
    time: 0,
    pausedFrom: null,
  };
}

export function startKickoff(match, teamKey) {
  match.kickoffTeam = teamKey;
  placeTeam(match.home, 1, teamKey === 'home');
  placeTeam(match.away, -1, teamKey === 'away');
  resetBall(match.ball, PITCH.margin + PITCH.width / 2, PITCH.margin + PITCH.height / 2);
  const taker = (teamKey === 'home' ? match.home : match.away).find((p) => p.role === 'FW');
  match.ball.owner = taker;
  match.ball.lastTouch = taker;
  match.controlled = pickControlled(match);
  match.phase = PHASES.KICKOFF;
  match.phaseTimer = MATCH.kickoffCountdownSeconds;
  match.message = teamKey === 'home' ? 'Kickoff — Harbor Gulls' : 'Kickoff — Ember Foxes';
  match.messageTimer = 1.6;
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.stats = { homeShots: 0, awayShots: 0, passes: 0, tackles: 0, possessionHome: 0, possessionAway: 0 };
  match.half = 1;
  match.clock = MATCH.halfSeconds;
  startKickoff(match, 'home');
}

// The human controls the nearest home outfield player to the ball.
export function pickControlled(match) {
  let best = null;
  let bd = Infinity;
  for (const p of match.home) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function otherTeamKey(key) {
  return key === 'home' ? 'away' : 'home';
}

function onGoal(match, teamKey, scorer, sound) {
  match.score[teamKey]++;
  match.lastGoalTeam = teamKey;
  match.goalScorer = scorer;
  match.phase = PHASES.GOAL;
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  match.shake = 14;
  const name = teamKey === 'home' ? TEAMS.home.name : TEAMS.away.name;
  match.message = `GOAL! ${name} — ${scorer ? scorer.name : ''}`;
  match.messageTimer = MATCH.goalCelebrationSeconds;
  if (sound) {
    sound.whistle('goal');
    sound.cheer(true);
  }
}

function endHalf(match, sound) {
  if (match.half === 1) {
    match.phase = PHASES.HALFTIME;
    match.phaseTimer = MATCH.halftimeSeconds;
    match.message = 'Half-time';
    match.messageTimer = MATCH.halftimeSeconds;
    if (sound) sound.whistle('short');
  } else {
    match.phase = PHASES.FULLTIME;
    match.phaseTimer = 0;
    match.message = 'Full-time';
    match.messageTimer = 0;
    if (sound) sound.whistle('long');
  }
}

function humanControl(match, input, dt, sound) {
  const p = match.controlled;
  const ball = match.ball;
  if (!p) return;
  p.anim += dt * (p.moving ? 11 : 3);
  const sprinting = input.sprint && p.stamina > 1;
  const speed = PHYSICS.playerMaxSpeed * (sprinting ? PHYSICS.sprintMultiplier : 1);
  if (sprinting) p.stamina = clamp(p.stamina - PHYSICS.sprintDrain * dt, 0, 100);
  else p.stamina = clamp(p.stamina + PHYSICS.staminaRegen * dt, 0, 100);
  if (input.moveX !== 0 || input.moveY !== 0) {
    p.x += input.moveX * speed * dt;
    p.y += input.moveY * speed * dt;
    p.face = Math.atan2(input.moveY, input.moveX);
    p.moving = true;
  } else {
    p.moving = false;
  }
  clampPlayer(p, false);

  if (ball.owner === p) {
    if (input.shootPressed) {
      const goalX = PITCH.margin + PITCH.width;
      const gy = PITCH.margin + PITCH.height / 2;
      const aimY = gy + (input.mouseY ? (input.mouseY / 720 - 0.5) * 120 : 0);
      const ang = angleTo(ball.x, ball.y, goalX, aimY);
      const power = 430 + input.shootPower * 220;
      kickBall(ball, ang, power, 140 + input.shootPower * 160);
      match.stats.homeShots++;
      if (sound) sound.kick(0.8 + input.shootPower * 0.4);
      match.events.push({ type: 'shot', by: p });
      p.kickCooldown = 0.6;
    } else if (input.passPressed) {
      passToBest(match, p, sound);
    } else if (input.mouseClicked) {
      mouseKick(match, p, input, sound);
    }
  } else if (input.mouseClicked) {
    // Click while chasing: sprint toward the clicked spot's ball-side point.
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < 60) {
      // Close enough to poke the ball toward the click.
      const ang = angleTo(ball.x, ball.y, input.clickX, input.clickY);
      kickBall(ball, ang, 300, 0);
      if (sound) sound.kick(0.5);
    }
  }
  if (input.shootPressed && ball.owner !== p) {
    // Tackle lunge: a short burst toward the ball.
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < 90) {
      const ang = angleTo(p.x, p.y, ball.x, ball.y);
      p.x += Math.cos(ang) * 26;
      p.y += Math.sin(ang) * 26;
    }
  }
}

function passToBest(match, carrier, sound) {
  let best = null;
  let bestScore = -Infinity;
  for (const t of match.home) {
    if (t === carrier || t.role === 'GK') continue;
    const d = dist(carrier.x, carrier.y, t.x, t.y);
    if (d < 50 || d > 480) continue;
    const progress = t.x - carrier.x;
    const score = progress * 1.4 + (480 - d) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  if (!best) return;
  const ang = angleTo(match.ball.x, match.ball.y, best.x, best.y);
  kickBall(match.ball, ang, PHYSICS.passPower, 0);
  match.stats.passes++;
  if (sound) sound.kick(0.5);
  match.events.push({ type: 'pass', by: carrier, to: best });
}

function mouseKick(match, p, input, sound) {
  const ball = match.ball;
  const goalX = PITCH.margin + PITCH.width;
  const dGoal = dist(ball.x, ball.y, goalX, PITCH.margin + PITCH.height / 2);
  const ang = angleTo(ball.x, ball.y, input.clickX, input.clickY);
  if (dGoal < 320) {
    kickBall(ball, ang, PHYSICS.shotPower * 0.9, 150);
    match.stats.homeShots++;
    match.events.push({ type: 'shot', by: p });
  } else {
    kickBall(ball, ang, PHYSICS.passPower, 0);
    match.stats.passes++;
    match.events.push({ type: 'pass', by: p });
  }
  if (sound) sound.kick(0.7);
}

// One fixed update step. `input` is the polled InputState (null in menu).
export function updateMatch(match, dt, input, rng, sound) {
  match.time += dt;
  match.messageTimer = Math.max(0, match.messageTimer - dt);
  match.shake = Math.max(0, match.shake - dt * 30);

  if (match.phase === PHASES.MENU || match.phase === PHASES.FULLTIME) {
    idlePlayers(match, dt);
    return;
  }
  if (match.phase === PHASES.PAUSED) return;

  if (match.phase === PHASES.KICKOFF) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.phase = PHASES.PLAY;
      if (sound) sound.whistle('short');
    }
    return;
  }

  if (match.phase === PHASES.GOAL) {
    match.phaseTimer -= dt;
    stepBall(match.ball, dt, () => sound && sound.bounce());
    if (match.phaseTimer <= 0) {
      if (match.clock <= 0) endHalf(match, sound);
      else startKickoff(match, otherTeamKey(match.lastGoalTeam));
    }
    return;
  }

  if (match.phase === PHASES.HALFTIME) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.half = 2;
      match.clock = MATCH.halfSeconds;
      startKickoff(match, 'away');
    }
    return;
  }

  // PLAY
  match.clock -= dt;
  if (match.ball.owner) {
    if (match.ball.owner.team === TEAMS.home) match.stats.possessionHome += dt;
    else match.stats.possessionAway += dt;
  }

  if (input) humanControl(match, input, dt, sound);
  runTeamAi(match.home, match.players, match.ball, dt, rng, match.difficulty, match.controlled, match.events);
  runTeamAi(match.away, match.players, match.ball, dt, rng, match.difficulty, null, match.events);

  // Ball: owned balls dribble, loose balls roll and can be picked up.
  if (match.ball.owner) {
    dribble(match.ball, match.ball.owner);
  } else {
    const result = stepBall(match.ball, dt, () => sound && sound.bounce());
    if (result === 'goal-home') onGoal(match, 'home', match.ball.lastTouch, sound);
    else if (result === 'goal-away') onGoal(match, 'away', match.ball.lastTouch, sound);
    else if (result === 'out') {
      // Quick restart from the middle — keep the game flowing.
      startKickoff(match, match.ball.lastTouch && match.ball.lastTouch.team === TEAMS.home ? 'away' : 'home');
      return;
    }
    tryPickup(match.players, match.ball, match.events);
  }

  // Tackles from AI pressing are handled inside runTeamAi; count them.
  for (const e of match.events) {
    if (e.type === 'tackle') match.stats.tackles++;
    if (e.type === 'shot' && e.by.team === TEAMS.away) match.stats.awayShots++;
  }
  match.events.length = 0;

  // Auto-switch control to the home player nearest the ball when we lose it.
  if (!match.ball.owner || match.ball.owner.team !== TEAMS.home || match.controlled === null) {
    const next = pickControlled(match);
    if (next !== match.controlled) match.controlled = next;
  } else if (match.ball.owner === match.controlled) {
    // keep control while dribbling
  } else if (match.ball.owner.team === TEAMS.home && match.ball.owner !== match.controlled) {
    match.controlled = match.ball.owner;
  }

  if (match.clock <= 0) {
    match.clock = 0;
    endHalf(match, sound);
  }
}

function idlePlayers(match, dt) {
  for (const p of match.players) {
    p.anim += dt * 2;
    p.moving = false;
  }
}

export function pauseMatch(match) {
  if (match.phase === PHASES.PLAY || match.phase === PHASES.KICKOFF) {
    match.pausedFrom = match.phase;
    match.phase = PHASES.PAUSED;
  }
}

export function resumeMatch(match) {
  if (match.phase === PHASES.PAUSED && match.pausedFrom) {
    match.phase = match.pausedFrom;
    match.pausedFrom = null;
  }
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function resultText(match) {
  const { home, away } = match.score;
  if (home > away) return 'HARBOR GULLS WIN';
  if (away > home) return 'EMBER FOXES WIN';
  return 'IT ENDS ALL SQUARE';
}
