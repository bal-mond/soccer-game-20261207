// Team intelligence: formation holding, pressing, passing lanes, shooting,
// goalkeeper positioning and dives. One clear job: decide what every
// non-controlled player does each frame.

import { PITCH, PHYSICS, FORMATION, DIFFICULTY } from './config.js';
import { clamp, dist, angleTo, range } from './random.js';
import { moveToward, kickBall, tryTackle } from './physics.js';

export function makePlayer(team, index, formation) {
  return {
    team,
    index,
    role: formation.role,
    name: '',
    number: index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team.attackDir > 0 ? 0 : Math.PI,
    stamina: 100,
    moving: false,
    anim: 0,
    dive: 0,
    diveAngle: 0,
    kickCooldown: 0,
    homeX: 0,
    homeY: 0,
  };
}

// Place a team on its side of the pitch for kickoff. `dir` is +1 attacking right.
export function placeTeam(players, dir, withBall) {
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const f = FORMATION[i];
    const fx = dir > 0 ? f.x : 1 - f.x;
    let px = PITCH.margin + fx * PITCH.width;
    let py = PITCH.margin + f.y * PITCH.height;
    if (withBall && p.role === 'FW' && i === 3) {
      px = PITCH.margin + PITCH.width / 2 - 26 * dir;
      py = PITCH.margin + PITCH.height / 2;
    }
    if (withBall && p.role === 'FW' && i === 4) {
      px = PITCH.margin + PITCH.width / 2 - 60 * dir;
      py = PITCH.margin + PITCH.height / 2 + 40;
    }
    p.x = px;
    p.y = py;
    p.homeX = px;
    p.homeY = py;
    p.face = dir > 0 ? 0 : Math.PI;
    p.stamina = 100;
    p.dive = 0;
    p.kickCooldown = 0;
  }
}

function goalCenter(team, attacking) {
  // The goal this team is attacking: its own attack direction when
  // attacking, the other end when defending.
  const attackRight = attacking ? team.attackDir > 0 : team.attackDir < 0;
  const gx = attackRight ? PITCH.margin + PITCH.width : PITCH.margin;
  return { x: gx, y: PITCH.margin + PITCH.height / 2 };
}

function ownGoalX(team) {
  return team.attackDir > 0 ? PITCH.margin : PITCH.margin + PITCH.width;
}

// Where a player should stand when the ball is elsewhere: home spot shifted
// toward the ball, holding the team's shape instead of chasing.
function anchorPosition(p, ball, team) {
  const shift = 0.32;
  const bx = clamp(ball.x, PITCH.margin, PITCH.margin + PITCH.width);
  const by = clamp(ball.y, PITCH.margin, PITCH.margin + PITCH.height);
  let ax = p.homeX + (bx - (PITCH.margin + PITCH.width / 2)) * shift * 0.5;
  let ay = p.homeY + (by - (PITCH.margin + PITCH.height / 2)) * shift;
  if (p.role === 'FW') ax += team.attackDir * 46;
  if (p.role === 'DF') ax -= team.attackDir * 30;
  ax = clamp(ax, PITCH.margin - 10, PITCH.margin + PITCH.width + 10);
  ay = clamp(ay, PITCH.margin, PITCH.margin + PITCH.height);
  return { x: ax, y: ay };
}

function nearestToBall(players, ball) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return { player: best, dist: bd };
}

function bestPassTarget(carrier, teammates, ball, rng) {
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier) continue;
    const d = dist(carrier.x, carrier.y, t.x, t.y);
    if (d < 60 || d > 520) continue;
    const goal = goalCenter(carrier.team, true);
    const progress = (t.x - carrier.x) * carrier.team.attackDir;
    let score = progress * 1.2 + (520 - d) * 0.25 + rng() * 40;
    if (t.role === 'FW') score += 40;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

function shootAtGoal(carrier, ball, diff, rng) {
  const goal = goalCenter(carrier.team, true);
  const gy = PITCH.margin + PITCH.height / 2;
  const spread = (PITCH.goalWidth / 2 - 18) * (1 - diff.aiShotError * 2);
  const aimY = gy + range(rng, -spread, spread);
  const ang = angleTo(ball.x, ball.y, goal.x, aimY);
  const d = dist(ball.x, ball.y, goal.x, aimY);
  const power = clamp(380 + d * 0.55, 420, PHYSICS.shotPower);
  kickBall(ball, ang, power, range(rng, 120, 260));
}

// One AI tick for a whole team. `controlled` is the human's player (may be null).
export function runTeamAi(teamPlayers, allPlayers, ball, dt, rng, diffKey, controlled, events) {
  const diff = DIFFICULTY[diffKey];
  const team = teamPlayers[0].team;
  const hasBall = ball.owner && ball.owner.team === team;
  const presser = nearestToBall(teamPlayers, ball);
  const keeper = teamPlayers.find((p) => p.role === 'GK');

  for (const p of teamPlayers) {
    if (p === controlled) continue;
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.anim += dt * (p.moving ? 11 : 3);
    const speedBase = PHYSICS.playerMaxSpeed * diff.aiSpeed;

    if (p.role === 'GK') {
      goalkeeperAi(p, ball, dt, rng, diff, events);
      continue;
    }

    if (ball.owner === p) {
      // With the ball: drive at goal, pass when pressed, shoot in range.
      const goal = goalCenter(team, true);
      const dGoal = dist(ball.x, ball.y, goal.x, goal.y);
      const nearestFoe = nearestToBall(allPlayers.filter((q) => q.team !== team), ball);
      const pressed = nearestFoe.dist < 70;
      if (dGoal < 300 && p.kickCooldown <= 0) {
        shootAtGoal(p, ball, diff, rng);
        p.kickCooldown = 0.9;
        events.push({ type: 'shot', by: p });
      } else if (pressed && p.kickCooldown <= 0) {
        const target = bestPassTarget(p, teamPlayers, ball, rng);
        if (target) {
          const ang = angleTo(ball.x, ball.y, target.x, target.y);
          kickBall(ball, ang, PHYSICS.passPower, 0);
          ball.owner = null;
          events.push({ type: 'pass', by: p, to: target });
          p.kickCooldown = 0.7;
        } else {
          moveToward(p, goal.x, goal.y, speedBase, dt);
        }
      } else {
        moveToward(p, goal.x, goal.y, speedBase * 0.92, dt);
      }
      drainStamina(p, dt, 0.7);
    } else if (!hasBall && presser.player === p) {
      // Nearest outfield player presses the carrier.
      const carrier = ball.owner;
      if (carrier) {
        moveToward(p, carrier.x, carrier.y, speedBase * diff.aiPress * 1.08, dt);
        if (tryTackle(p, ball, rng)) events.push({ type: 'tackle', by: p });
        drainStamina(p, dt, 1.0);
      } else {
        moveToward(p, ball.x, ball.y, speedBase * diff.aiPress, dt);
      }
    } else {
      // Everyone else holds shape, drifting toward the ball's side.
      const anchor = anchorPosition(p, ball, team);
      const d = dist(p.x, p.y, anchor.x, anchor.y);
      if (d > 26) moveToward(p, anchor.x, anchor.y, speedBase * 0.62, dt);
      else p.moving = false;
      p.stamina = clamp(p.stamina + PHYSICS.staminaRegen * dt, 0, 100);
    }
  }
}

function goalkeeperAi(p, ball, dt, rng, diff, events) {
  const gx = ownGoalX(p.team);
  const gy = PITCH.margin + PITCH.height / 2;
  const ballComing = ball.owner && ball.owner.team !== p.team;
  const shotSpeed = Math.hypot(ball.vx, ball.vy);
  const towardGoal = (p.team.attackDir > 0 ? ball.vx < -120 : ball.vx > 120);
  if (p.dive > 0) {
    p.dive -= dt;
    p.x += Math.cos(p.diveAngle) * PHYSICS.goalkeeperDiveSpeed * dt;
    p.y += Math.sin(p.diveAngle) * PHYSICS.goalkeeperDiveSpeed * dt;
    return;
  }
  if (ballComing && shotSpeed > 260 && towardGoal && Math.abs(ball.x - gx) < 330) {
    // Dive at the ball's line.
    const t = clamp(Math.abs(ball.x - gx) / Math.max(1, Math.abs(ball.vx)), 0, 0.6);
    const predictY = ball.y + ball.vy * t;
    p.dive = 0.55;
    p.diveAngle = angleTo(p.x, p.y, gx, predictY);
    events.push({ type: 'dive', by: p });
    return;
  }
  // Shuffle along the line, tracking the ball.
  const tx = gx + (p.team.attackDir > 0 ? 14 : -14);
  const ty = gy + clamp(ball.y - gy, -PITCH.goalWidth / 2 + 8, PITCH.goalWidth / 2 - 8) * 0.55;
  const d = dist(p.x, p.y, tx, ty);
  if (d > 8) moveToward(p, tx, ty, PHYSICS.playerMaxSpeed * 0.9, dt);
  else p.moving = false;
}

function drainStamina(p, dt, rate) {
  p.stamina = clamp(p.stamina - PHYSICS.sprintDrain * 0.4 * rate * dt, 0, 100);
}

// The keeper (or any player) smothers a loose ball rolling close by —
// but only while the ball is still on the pitch: a ball behind the goal
// line is in the net, not playable.
export function tryPickup(players, ball, events) {
  if (ball.owner) return;
  const left = PITCH.margin;
  const right = PITCH.margin + PITCH.width;
  const top = PITCH.margin;
  const bottom = PITCH.margin + PITCH.height;
  if (ball.x < left || ball.x > right || ball.y < top || ball.y > bottom) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) return;
  let best = null;
  let bd = 24;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best;
    events.push({ type: 'pickup', by: best });
  }
}
