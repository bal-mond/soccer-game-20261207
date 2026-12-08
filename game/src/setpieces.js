// Set pieces for Harbour Cup: corners, free kicks, goal kicks, throw-ins
// and the penalty shootout that decides a drawn knockout tie.
import { PITCH } from './physics.js';

// Build the setup for a set piece: where the ball and taker stand, and
// where the other players line up. Returns a setup object the match
// engine uses to freeze play until the kick is taken.
export function makeSetPiece(kind, attackingTeam, defendingTeam, ball, players, rng) {
  const dir = attackingTeam === 0 ? 1 : -1;
  const goalX = attackingTeam === 0 ? PITCH.w : 0;
  const setup = { kind, attackingTeam, taken: false, timer: 0 };
  if (kind === 'corner') {
    const top = rng.next() < 0.5;
    ball.x = attackingTeam === 0 ? PITCH.w - 14 : 14;
    ball.y = top ? 14 : PITCH.h - 14;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    setup.takerSpot = { x: ball.x - dir * 34, y: ball.y + (top ? 34 : -34) };
    setup.target = { x: goalX - dir * 120, y: PITCH.h / 2 + rng.range(-70, 70) };
  } else if (kind === 'freekick') {
    ball.x = PITCH.w / 2 + dir * rng.range(120, 240);
    ball.y = PITCH.h / 2 + rng.range(-160, 160);
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    setup.takerSpot = { x: ball.x - dir * 30, y: ball.y + 30 };
    setup.target = { x: goalX, y: PITCH.h / 2 + rng.range(-70, 70) };
  } else if (kind === 'goalkick') {
    ball.x = defendingTeam === 0 ? 90 : PITCH.w - 90;
    ball.y = PITCH.h / 2;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    setup.takerSpot = { x: ball.x - dir * 26, y: ball.y + 40 };
    setup.target = { x: PITCH.w / 2, y: PITCH.h / 2 };
  } else if (kind === 'penalty') {
    ball.x = attackingTeam === 0 ? PITCH.w - 190 : 190;
    ball.y = PITCH.h / 2;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    setup.takerSpot = { x: ball.x - dir * 60, y: ball.y + 46 };
    setup.target = { x: goalX, y: PITCH.h / 2 };
  }
  // Line everyone else up: attackers crowd the box, defenders mark them.
  for (const p of players) {
    if (p.role === 'GK') {
      p.x = p.team === defendingTeam ? (defendingTeam === 0 ? 26 : PITCH.w - 26) : (p.team === 0 ? 60 : PITCH.w - 60);
      p.y = PITCH.h / 2;
      continue;
    }
    if (p.team === attackingTeam) {
      const i = p.index;
      p.x = goalX - dir * (70 + (i % 3) * 46);
      p.y = PITCH.h / 2 + (i - 2) * 62;
    } else {
      const i = p.index;
      p.x = goalX - dir * (110 + (i % 3) * 40);
      p.y = PITCH.h / 2 + (i - 2) * 58;
    }
  }
  return setup;
}

// Penalty shootout state machine: five rounds, alternating kicks, then
// sudden death. Returns a fresh shootout object.
export function makeShootout(playerTeam, rng) {
  return {
    round: 1,
    playerKicks: 0,
    playerScored: 0,
    oppKicks: 0,
    oppScored: 0,
    phase: 'player-kick', // player-kick | opp-kick | done
    winner: null,
    suddenDeath: false,
    log: [],
  };
}

export function shootoutKickResult(shootout, scored, isPlayer) {
  if (isPlayer) {
    shootout.playerKicks++;
    if (scored) shootout.playerScored++;
  } else {
    shootout.oppKicks++;
    if (scored) shootout.oppScored++;
  }
  shootout.log.push(`${isPlayer ? 'You' : 'Rival'} ${scored ? 'score' : 'miss'} — ${shootout.playerScored}-${shootout.oppScored}`);
  const pk = shootout.playerKicks;
  const ok = shootout.oppKicks;
  if (pk === ok && pk >= 5) {
    if (shootout.playerScored !== shootout.oppScored) {
      shootout.phase = 'done';
      shootout.winner = shootout.playerScored > shootout.oppScored ? 'player' : 'opp';
      return shootout;
    }
    shootout.suddenDeath = true;
  } else if (pk >= 5 && ok >= 5 && shootout.playerScored !== shootout.oppScored) {
    shootout.phase = 'done';
    shootout.winner = shootout.playerScored > shootout.oppScored ? 'player' : 'opp';
    return shootout;
  }
  // Early decision: one side cannot catch up.
  if (pk === 5 && ok < 5) {
    const remaining = 5 - ok;
    if (shootout.oppScored + remaining < shootout.playerScored) {
      shootout.phase = 'done';
      shootout.winner = 'player';
      return shootout;
    }
  }
  if (ok === 5 && pk < 5) {
    const remaining = 5 - pk;
    if (shootout.playerScored + remaining < shootout.oppScored) {
      shootout.phase = 'done';
      shootout.winner = 'opp';
      return shootout;
    }
  }
  shootout.phase = shootout.phase === 'player-kick' ? 'opp-kick' : 'player-kick';
  if (shootout.phase === 'player-kick') shootout.round++;
  return shootout;
}
