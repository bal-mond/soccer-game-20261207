// Ball physics for Harbour Cup. The ball has a height (z) so shots rise
// and drop, and the pitch friction changes with the weather: a rainy pitch
// is slick, the ball slides further and spray kicks up on hard kicks.
export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_HALF = 78; // half the goal mouth, in pitch units
export const GOAL_DEPTH = 26;

export function makeBall() {
  return { x: PITCH_W / 2, y: PITCH_H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null };
}

// Friction per second: dry 0.90^dt-ish via exponential damping, rain slicker.
export function frictionFor(weather) {
  if (weather === 'rain') return 0.55; // slick: loses speed slowly
  if (weather === 'dusk') return 0.72;
  return 0.8;
}

export function stepBall(ball, dt, weather) {
  const f = Math.exp(-frictionFor(weather) * dt);
  ball.vx *= f; ball.vy *= f;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: gravity pulls the ball back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 620 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // Side walls: the ball stays in play off the touchlines (5-a-side boards).
  if (ball.y < 14) { ball.y = 14; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH_H - 14) { ball.y = PITCH_H - 14; ball.vy = -Math.abs(ball.vy) * 0.55; }
  // Goal-line ends: posts and net. Returns 'goal-left' / 'goal-right' /
  // 'post' / 'behind' so the match engine can react.
  const cy = PITCH_H / 2;
  if (ball.x < 16) {
    if (Math.abs(ball.y - cy) < GOAL_HALF && ball.z < 46) return 'goal-left';
    ball.x = 16; ball.vx = Math.abs(ball.vx) * 0.5;
    return Math.abs(ball.y - cy) < GOAL_HALF + 14 ? 'post' : 'behind-left';
  }
  if (ball.x > PITCH_W - 16) {
    if (Math.abs(ball.y - cy) < GOAL_HALF && ball.z < 46) return 'goal-right';
    ball.x = PITCH_W - 16; ball.vx = -Math.abs(ball.vx) * 0.5;
    return Math.abs(ball.y - cy) < GOAL_HALF + 14 ? 'post' : 'behind-right';
  }
  return null;
}

// Kick the ball from (x, y) toward (tx, ty) with power and lift.
export function kick(ball, x, y, tx, ty, power, lift) {
  const dx = tx - x, dy = ty - y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.vz = lift || 0;
  ball.owner = null;
}

// Distance from a point to the ball, counting height loosely.
export function distToBall(p, ball) {
  return Math.hypot(p.x - ball.x, p.y - ball.y);
}
