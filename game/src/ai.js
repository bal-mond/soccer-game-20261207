// Player AI: chasing, support runs, shooting decisions, and the keeper.
// Keepers position themselves by the shooter's angle to the goal mouth and
// dive with a parry: a saved shot rebounds loose instead of being caught.
import { PITCH_W, PITCH_H, GOAL_HALF, distToBall } from './physics.js';

// Effective speed: base pace scaled by stamina. A tired player (stamina
// under 40) loses up to a third of their pace.
export function effectiveSpeed(p) {
  const tired = p.stamina < 40 ? 0.67 + (p.stamina / 40) * 0.33 : 1;
  return (150 + p.pace * 1.15) * tired;
}

function moveToward(p, tx, ty, dt, speedScale) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const sp = effectiveSpeed(p) * (speedScale || 1);
  p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
  p.x += p.vx * dt; p.y += p.vy * dt;
}

function clampToPitch(p) {
  p.x = Math.max(24, Math.min(PITCH_W - 24, p.x));
  p.y = Math.max(24, Math.min(PITCH_H - 24, p.y));
}

// The keeper's home position: on the line between the ball and the centre
// of the goal, pulled a few units out, so the angle the shooter sees is
// always partly covered. The keeper also shuffles side to side.
export function keeperHome(keeper, ball, rng, t) {
  const goalX = keeper.side === 0 ? 18 : PITCH_W - 18;
  const cy = PITCH_H / 2;
  const dx = goalX - ball.x, dy = cy - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const out = Math.min(46, d * 0.14);
  const shuffle = Math.sin(t * 1.7 + keeper.index * 2.1) * 14;
  return {
    x: goalX + (keeper.side === 0 ? out : -out) * (dx / d),
    y: cy + (dy / d) * out * 0.5 + shuffle,
  };
}

// Keeper dive: pick a dive target near the ball's crossing point, with a
// chance to read the shot wrong (mind games). Returns true if the keeper
// gets a touch: a parry sends the ball back out, a clean catch holds it.
export function keeperDive(keeper, ball, rng, shotQuality) {
  const goalX = keeper.side === 0 ? 18 : PITCH_W - 18;
  const reach = 96 + keeper.pace * 0.35;
  const crossingY = ball.y + (ball.vy / (ball.vx || 1)) * (goalX - ball.x);
  const readWrong = rng() < 0.22; // keeper guesses the wrong corner
  const targetY = readWrong
    ? crossingY + (rng() < 0.5 ? -1 : 1) * (GOAL_HALF + 40)
    : crossingY + (rng() - 0.5) * 26;
  const dist = Math.abs(targetY - keeper.y);
  const saveChance = Math.max(0.12, Math.min(0.82, 0.75 - dist / (reach * 2) - shotQuality * 0.25));
  keeper.diving = 0.45;
  keeper.diveX = goalX;
  keeper.diveY = targetY;
  keeper.y = targetY;
  if (rng() < saveChance) {
    // Parry: ball rebounds out at a random angle instead of going in.
    const dir = keeper.side === 0 ? 1 : -1;
    ball.vx = dir * (140 + rng() * 160);
    ball.vy = (rng() - 0.5) * 320;
    ball.vz = 60 + rng() * 120;
    ball.x = goalX + dir * 30;
    ball.owner = null;
    return 'parry';
  }
  return 'beaten';
}

// Decide what an AI-controlled outfield player does this tick.
export function aiOutfield(p, match, dt, rng) {
  const ball = match.ball;
  const myGoalX = p.side === 0 ? 18 : PITCH_W - 18;
  const oppGoalX = p.side === 0 ? PITCH_W - 18 : 18;
  const cy = PITCH_H / 2;
  const dBall = distToBall(p, ball);
  const myTeamHasBall = ball.owner && ball.owner.side === p.side;
  const iAmClosest = match.closestToBall(p.side) === p;

  // Sprint drains stamina; AI sprints only when chasing a loose ball.
  p.sprinting = !myTeamHasBall && iAmClosest && dBall < 260 && p.stamina > 25;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - dt * 9);
  else p.stamina = Math.min(100, p.stamina + dt * 1.6);

  if (ball.owner === p) {
    // I have the ball: dribble upfield, shoot when close, pass when pressed.
    const goalDist = Math.hypot(oppGoalX - p.x, cy - p.y);
    const nearestFoe = match.nearestOpponent(p);
    if (goalDist < 300 && (p.shot > 70 || rng() < 0.02)) {
      match.shoot(p, oppGoalX + (rng() - 0.5) * 40, cy + (rng() - 0.5) * GOAL_HALF * 1.4);
      return;
    }
    if (nearestFoe && nearestFoe.d < 46 && rng() < 0.06) {
      match.pass(p);
      return;
    }
    // Dribble: toward the goal, veering away from the nearest opponent.
    let tx = oppGoalX, ty = cy + (p.homeY - cy) * 0.4;
    if (nearestFoe && nearestFoe.d < 90) {
      ty += (p.y < nearestFoe.p.y ? -70 : 70);
    }
    moveToward(p, tx, ty, dt, 0.82);
  } else if (!ball.owner && iAmClosest) {
    // Loose ball: chase it.
    moveToward(p, ball.x, ball.y, dt, p.sprinting ? 1.18 : 1);
  } else if (myTeamHasBall) {
    // Support run: push upfield into space ahead of the carrier.
    const carrier = ball.owner;
    const aheadX = carrier.x + (p.side === 0 ? 130 : -130) * (0.5 + p.index * 0.18);
    const laneY = p.homeY + (carrier.y - p.homeY) * 0.25;
    moveToward(p, aheadX, laneY, dt, 0.7);
  } else {
    // Defending: drop between the ball and our goal, press when close.
    const gx = myGoalX + (p.side === 0 ? 60 : -60);
    const t = 0.35 + p.index * 0.12;
    const hx = gx + (ball.x - gx) * t;
    const hy = PITCH_H / 2 + (ball.y - PITCH_H / 2) * t;
    moveToward(p, hx, hy, dt, dBall < 130 ? 1.05 : 0.7);
  }
  clampToPitch(p);
}

// Keeper AI each tick: hold the angle, react to a shot with a dive.
export function aiKeeper(keeper, match, dt, rng, t) {
  const ball = match.ball;
  if (keeper.diving > 0) {
    keeper.diving -= dt;
    return;
  }
  const home = keeperHome(keeper, ball, rng, t);
  const d = Math.hypot(home.x - keeper.x, home.y - keeper.y);
  if (d > 3) {
    const sp = 190;
    keeper.x += ((home.x - keeper.x) / d) * sp * dt;
    keeper.y += ((home.y - keeper.y) / d) * sp * dt;
  }
  // A shot on target toward this keeper: dive for it.
  const towardMe = keeper.side === 0 ? ball.vx < -260 : ball.vx > 260;
  const onTarget = Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF + 60;
  const close = keeper.side === 0 ? ball.x < 320 : ball.x > PITCH_W - 320;
  if (towardMe && onTarget && close && ball.z < 60) {
    keeperDive(keeper, ball, rng, 0.4);
    match.onKeeperSave(keeper);
  }
}
