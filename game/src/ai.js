// Opponent and teammate intelligence for Harbour Cup. Three difficulty
// tiers change how fast the AI presses, how well it passes, and — most
// visibly — how the keeper behaves: Amateur keepers stay rooted, Pro
// keepers dive, Legend keepers dive early and parry shots wide.
import { PITCH, clamp, dist } from './physics.js';

export const DIFFICULTY = {
  amateur: { label: 'Amateur', press: 0.55, passError: 90, shootError: 70, keeperReach: 60, keeperDive: 0.25, keeperParry: 0.1, speed: 0.88 },
  pro: { label: 'Pro', press: 0.8, passError: 55, shootError: 45, keeperReach: 95, keeperDive: 0.6, keeperParry: 0.35, speed: 1.0 },
  legend: { label: 'Legend', press: 1.0, passError: 30, shootError: 28, keeperReach: 130, keeperDive: 0.9, keeperParry: 0.6, speed: 1.12 },
};

// Formation home spots for a 5-a-side side. side 0 attacks right, side 1 attacks left.
export function formationSpots(side) {
  const dir = side === 0 ? 1 : -1;
  const cx = PITCH.w / 2;
  const cy = PITCH.h / 2;
  return [
    { x: cx - dir * (PITCH.w / 2 - 46), y: cy },
    { x: cx - dir * 300, y: cy - 150 },
    { x: cx - dir * 300, y: cy + 150 },
    { x: cx - dir * 90, y: cy - 110 },
    { x: cx - dir * 60, y: cy + 120 },
  ];
}

// Where a player should stand when their team has the ball.
export function attackingSpot(p, ball, side) {
  const dir = side === 0 ? 1 : -1;
  const spread = (p.index - 2) * 130;
  const push = clamp((ball.x - PITCH.w / 2) * 0.35, -160, 160) * dir;
  return {
    x: clamp(p.homeX + push + dir * 90, 40, PITCH.w - 40),
    y: clamp(p.homeY + spread * 0.5 + (ball.y - PITCH.h / 2) * 0.25, 60, PITCH.h - 60),
  };
}

// Decide what an AI-controlled player does this tick. Returns a target
// point plus an optional action: 'pass', 'through', 'shoot' or 'chip'.
export function decideAiPlayer(p, ball, mates, foes, tier, rng, hasBall) {
  const cfg = DIFFICULTY[tier];
  const dir = p.team === 0 ? 1 : -1;
  const goalX = p.team === 0 ? PITCH.w : 0;
  const goalY = PITCH.h / 2;
  const dBall = dist(p.x, p.y, ball.x, ball.y);

  if (p.role === 'GK') return decideKeeper(p, ball, cfg, rng);

  if (hasBall) {
    const dGoal = dist(p.x, p.y, goalX, goalY);
    // Shoot when close and roughly facing the goal.
    if (dGoal < 300 && rng.next() < 0.02 + (300 - dGoal) * 0.00008) {
      return { x: p.x, y: p.y, action: rng.chance(0.25) ? 'chip' : 'shoot' };
    }
    // Through-ball when a mate is ahead and a lane is open.
    const ahead = mates.filter((m) => m !== p && m.role !== 'GK' && (m.x - p.x) * dir > 60);
    if (ahead.length && rng.next() < 0.012) {
      return { x: p.x, y: p.y, action: 'through', target: ahead[0] };
    }
    // Pass when pressed hard.
    const nearestFoe = Math.min(...foes.map((f) => dist(p.x, p.y, f.x, f.y)));
    if (nearestFoe < 55 && rng.next() < 0.05) {
      const open = mates.filter((m) => m !== p && m.role !== 'GK');
      if (open.length) return { x: p.x, y: p.y, action: 'pass', target: open[Math.floor(rng.next() * open.length)] };
    }
    // Otherwise dribble toward the goal with a little weave.
    const weave = Math.sin(Date.now() / 700 + p.index * 2) * 60;
    return { x: p.x + dir * 160, y: clamp(goalY + weave * 0.4 + (p.y - goalY) * 0.3, 60, PITCH.h - 60) };
  }

  // Off the ball: chase when closest, otherwise hold shape.
  const closest = mates.filter((m) => m.role !== 'GK').reduce((best, m) => (dist(m.x, m.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? m : best), mates[0]);
  if (closest === p && dBall < 420 * cfg.press) {
    return { x: ball.x, y: ball.y };
  }
  if (ball.lastTouch !== null && ball.lastTouch !== p.team) {
    // Opponent has it: press in pairs, others drop.
    if (dBall < 260 * cfg.press) return { x: ball.x, y: ball.y };
  }
  const spot = attackingSpot(p, ball, p.team);
  return { x: spot.x, y: spot.y };
}

function decideKeeper(p, ball, cfg, rng) {
  const goalX = p.team === 0 ? 26 : PITCH.w - 26;
  const goalTop = (PITCH.h - PITCH.goalW) / 2;
  const goalBottom = (PITCH.h + PITCH.goalW) / 2;
  const ballComing = p.team === 0 ? ball.vx < -120 : ball.vx > 120;
  const ballNear = dist(p.x, p.y, ball.x, ball.y) < 340;
  if (ballComing && ballNear && rng.next() < cfg.keeperDive * 0.35) {
    // Dive toward the ball's line: the higher the tier, the earlier and further.
    const diveY = clamp(ball.y + ball.vy * 0.35, goalTop - 20, goalBottom + 20);
    return { x: goalX, y: diveY, dive: true };
  }
  // Shuffle along the goal line, tracking the ball.
  const trackY = clamp(ball.y, goalTop + 10, goalBottom - 10);
  const homeY = PITCH.h / 2 + (trackY - PITCH.h / 2) * 0.45;
  return { x: goalX, y: homeY };
}

// Keeper save resolution when a shot is on target: tier decides reach,
// dive and parry. Returns 'goal', 'save' or 'parry'.
export function keeperSaveOutcome(tier, shotSpeed, shotY, keeperY, rng) {
  const cfg = DIFFICULTY[tier];
  const reach = cfg.keeperReach + (shotSpeed > 700 ? -25 : 0);
  const gap = Math.abs(shotY - keeperY);
  if (gap > reach) return 'goal';
  const roll = rng.next();
  if (roll < cfg.keeperParry) return 'parry';
  if (roll < cfg.keeperParry + cfg.keeperDive * 0.5) return 'save';
  return 'goal';
}

// Pick a pass target: the mate most open in the direction the passer faces.
export function pickPassTarget(passer, mates, ball, rng) {
  const open = mates.filter((m) => m !== passer && m.role !== 'GK');
  if (!open.length) return null;
  const scored = open.map((m) => {
    const d = dist(passer.x, passer.y, m.x, m.y);
    const forward = m.team === 0 ? m.x - passer.x : passer.x - m.x;
    return { m, score: forward * 1.2 - d * 0.4 + rng.next() * 40 };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].m;
}
