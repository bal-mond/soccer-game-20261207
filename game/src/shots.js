// Deterministic screenshot staging: ?shot=start|play|goal|end&seed=N puts the
// match into a fixed, readable state and freezes it after a short settle so
// re-taking the same shot reproduces the same pixels. One clear job: shots.

import { PHASES, startKickoff, startMatch } from './match.js';
import { PITCH } from './config.js';
import { placeTeam } from './ai.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot') || null,
    seed: Number(params.get('seed') || '1') || 1,
    frozen: params.get('shot') !== null,
  };
}

// Arrange a staged scene. Returns the number of fixed 1/60 steps to simulate
// before freezing (so players/ball settle into natural poses).
export function stageShot(match, shot, rng) {
  if (shot === 'start') {
    startKickoff(match, 'home');
    match.phase = PHASES.MENU;
    placeTeam(match.home, 1, true);
    placeTeam(match.away, -1, false);
    match.ball.x = PITCH.margin + PITCH.width / 2;
    match.ball.y = PITCH.margin + PITCH.height / 2;
    match.ball.owner = match.home.find((p) => p.role === 'FW');
    match.clock = 90;
    match.half = 1;
    return 12;
  }
  if (shot === 'play') {
    startMatch(match);
    match.phase = PHASES.PLAY;
    match.clock = 83;
    match.score = { home: 1, away: 0 };
    // Midfield duel: home forward dribbling at the Foxes' box, defenders closing.
    const fw = match.home.find((p) => p.role === 'FW' && p.index === 3);
    fw.x = PITCH.margin + PITCH.width * 0.68;
    fw.y = PITCH.margin + PITCH.height * 0.42;
    fw.face = 0;
    match.ball.owner = fw;
    match.ball.x = fw.x + 22;
    match.ball.y = fw.y;
    const df = match.away.find((p) => p.role === 'DF');
    df.x = fw.x + 70;
    df.y = fw.y + 26;
    match.controlled = fw;
    return 18;
  }
  if (shot === 'goal') {
    startMatch(match);
    match.phase = PHASES.GOAL;
    match.phaseTimer = 2.6;
    match.score = { home: 2, away: 1 };
    match.clock = 47;
    match.lastGoalTeam = 'home';
    const scorer = match.home.find((p) => p.role === 'FW' && p.index === 3);
    match.goalScorer = scorer;
    match.message = 'GOAL! Harbor Gulls — Tallow';
    match.messageTimer = 2.6;
    match.ball.x = PITCH.margin + PITCH.width + 18;
    match.ball.y = PITCH.margin + PITCH.height / 2 - 20;
    match.ball.owner = null;
    scorer.x = PITCH.margin + PITCH.width - 120;
    scorer.y = PITCH.margin + PITCH.height / 2 - 60;
    return 10;
  }
  if (shot === 'end') {
    startMatch(match);
    match.phase = PHASES.FULLTIME;
    match.score = { home: 3, away: 2 };
    match.clock = 0;
    match.half = 2;
    match.stats = { homeShots: 11, awayShots: 8, passes: 34, tackles: 12, possessionHome: 96, possessionAway: 84 };
    match.ball.x = PITCH.margin + PITCH.width / 2;
    match.ball.y = PITCH.margin + PITCH.height / 2;
    match.ball.owner = null;
    return 6;
  }
  return 0;
}
