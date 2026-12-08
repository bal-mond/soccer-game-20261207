// Ball and player physics for Harbour Cup: top-down 2D, the ball carries a
// height (z) for chips and shots that rise, players are circles with
// momentum, and tackles are shoulder-to-shoulder contests.
export const PITCH = { w: 1080, h: 680, goalW: 190, goalDepth: 34 };

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function makeBall() {
  return { x: PITCH.w / 2, y: PITCH.h / 2, z: 0, vz: 0, vx: 0, vy: 0, lastTouch: null, spin: 0 };
}

export function makePlayer(team, index, x, y, squadEntry) {
  return {
    team, index, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    facing: team === 0 ? 0 : Math.PI,
    speed: 0,
    stamina: 100,
    number: squadEntry.number,
    name: squadEntry.name,
    role: squadEntry.role,
    pace: squadEntry.pace,
    hasBall: false,
    tackleCooldown: 0,
    diveT: 0, diveX: 0, diveY: 0,
    celebrate: 0,
  };
}

export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.55;
      ball.vy *= 0.55;
    }
  }
  const friction = ball.z > 0 ? 0.35 : 1.35;
  ball.vx -= ball.vx * friction * dt;
  ball.vy -= ball.vy * friction * dt;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
}

export function updatePlayer(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const sprinting = p.sprinting && p.stamina > 2;
  const speed = maxSpeed * (sprinting ? 1.45 : 1) * (0.75 + p.pace / 400);
  if (d > 4) {
    p.vx += (dx / d) * 900 * dt;
    p.vy += (dy / d) * 900 * dt;
    p.facing = Math.atan2(dy, dx);
  }
  const v = Math.hypot(p.vx, p.vy);
  if (v > speed) {
    p.vx = (p.vx / v) * speed;
    p.vy = (p.vy / v) * speed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(0.12, dt);
  p.vy *= Math.pow(0.12, dt);
  p.x = clamp(p.x, 14, PITCH.w - 14);
  p.y = clamp(p.y, 14, PITCH.h - 14);
  if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 9 * dt);
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  if (p.diveT > 0) p.diveT -= dt;
  if (p.celebrate > 0) p.celebrate -= dt;
}

export function ballOutStatus(ball) {
  const goalTop = (PITCH.h - PITCH.goalW) / 2;
  const goalBottom = (PITCH.h + PITCH.goalW) / 2;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (ball.x < -6) return inMouth ? 'goal-left' : 'goal-kick-left';
  if (ball.x > PITCH.w + 6) return inMouth ? 'goal-right' : 'goal-kick-right';
  if (ball.y < -6) return 'throw-top';
  if (ball.y > PITCH.h + 6) return 'throw-bottom';
  return null;
}
