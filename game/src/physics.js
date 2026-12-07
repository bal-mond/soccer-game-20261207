// Ball and player physics: friction, bouncing, goal detection, tackles.
// One clear job: move the ball and the bodies, and report what happened.

import { PITCH, PHYSICS } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    lastTouch: null,
    spin: 0,
    trail: [],
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.spin = 0;
  ball.trail.length = 0;
}

export function kickBall(ball, angle, power, lift = 0) {
  const speed = clamp(power, 0, PHYSICS.ballMaxSpeed);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.spin = (Math.random() - 0.5) * 6;
}

// Step the ball one frame. Returns 'goal-home' | 'goal-away' | 'out' | null.
export function stepBall(ball, dt, onBounce) {
  const damp = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height arc: a lifted ball rises then falls back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      if (Math.abs(ball.vx) + Math.abs(ball.vy) > 200 && onBounce) onBounce();
    }
  }
  ball.spin += (ball.vx * 0.002 + ball.vy * 0.002) * dt * 60;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  const left = PITCH.margin;
  const top = PITCH.margin;
  const right = PITCH.margin + PITCH.width;
  const bottom = PITCH.margin + PITCH.height;
  const gy0 = PITCH.margin + PITCH.height / 2 - PITCH.goalWidth / 2;
  const gy1 = PITCH.margin + PITCH.height / 2 + PITCH.goalWidth / 2;
  const inMouth = ball.y > gy0 && ball.y < gy1;

  // Goal lines: a ball crossing the line inside the mouth is a goal — the
  // line itself decides, not how far into the net the ball travels.
  if (inMouth && ball.x < left - 4) return 'goal-away';
  if (inMouth && ball.x > right + 4) return 'goal-home';
  if (ball.x < left - PITCH.goalDepth) return 'goal-away';
  if (ball.x > right + PITCH.goalDepth) return 'goal-home';
  if (ball.x < left && !inMouth) {
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.55;
    if (onBounce) onBounce();
  }
  if (ball.x > right && !inMouth) {
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.55;
    if (onBounce) onBounce();
  }
  // Goal mouth side walls: the net catches the ball behind the line.
  if ((ball.x < left || ball.x > right) && inMouth) {
    if (ball.y < gy0 + 6) ball.y = gy0 + 6;
    if (ball.y > gy1 - 6) ball.y = gy1 - 6;
    ball.vx *= 0.86;
    ball.vy *= 0.86;
  }
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
    if (onBounce) onBounce();
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
    if (onBounce) onBounce();
  }
  return null;
}

// Keep a player inside the pitch (goalkeepers may step a little behind the line).
export function clampPlayer(p, isKeeper) {
  const pad = isKeeper ? PITCH.goalDepth - 6 : 4;
  p.x = clamp(p.x, PITCH.margin - pad, PITCH.margin + PITCH.width + pad);
  p.y = clamp(p.y, PITCH.margin - 2, PITCH.margin + PITCH.height + 2);
}

// Move a player toward a target at up to `speed`; returns distance left.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return 0;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.face = Math.atan2(dy, dx);
  p.moving = step > 0.5;
  return d - step;
}

// Steal check: a defender overlapping the ball carrier can win it.
export function tryTackle(defender, ball, rng) {
  if (!ball.owner || ball.owner === defender) return false;
  const owner = ball.owner;
  if (owner.team !== defender.team && dist(defender.x, defender.y, owner.x, owner.y) < PHYSICS.tackleRange) {
    if (rng() < 0.35) {
      ball.owner = defender;
      ball.lastTouch = defender;
      return true;
    }
  }
  return false;
}

// The ball sticks to its owner's feet while dribbling.
export function dribble(ball, owner) {
  if (!owner) return;
  const ahead = PHYSICS.dribbleDistance;
  ball.x = owner.x + Math.cos(owner.face) * ahead;
  ball.y = owner.y + Math.sin(owner.face) * ahead;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
}
