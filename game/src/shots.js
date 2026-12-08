// Deterministic screenshot scenes (?shot=). Each scene builds a real
// match state with the seeded rng, advances it a fixed number of steps,
// then freezes the game (game.frozen) so the frame the screenshot takes
// is the same every run from the same seed.
import { makeRng } from './rng.js';
import { teamById } from './teams.js';
import { recordFixture, seedKnockout } from './tournament.js';

const DUMMY_INPUT = { x: 0, y: 0, sprint: false, shoot: false, pass: false, skill: false, sub: false, aimX: 0, aimY: 0 };

function freeze(game) {
  game.frozen = true;
  game.t = 1.0; // fixed clock so crowd, flags and lights never drift
}

function stepMatch(match, seconds, t0) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) match.update(1 / 60, DUMMY_INPUT, t0 + i / 60);
}

export function setupShotScene(game, shot, api) {
  const seed = Number(new URLSearchParams(location.search).get('seed') || 7);
  const rng = makeRng(seed + 900);

  if (shot === 'shootout') {
    // Night shootout: the keeper is mid-dive, the ball is on its way in.
    // Salt 1 makes the seeded kick a goal (keeper reads it wrong).
    const m = api.startMatch('rovers', 'lanterns', { knockout: true, weather: 'night', autopilot: true, salt: 1 });
    m.startShootout();
    m.shootoutKick(0.8);
    stepMatch(m, 0.45, 0);
    freeze(game);
    return;
  }

  if (shot === 'rain') {
    // A rainy league night, ten seconds into a real autopilot match:
    // slick pitch, spray, players spread across the stripes.
    const m = api.startMatch('rovers', 'gulls', { knockout: false, weather: 'rain', autopilot: true });
    stepMatch(m, 10, 0);
    freeze(game);
    return;
  }

  if (shot === 'trophy') {
    // Trophy night: the cup, the champions' line-up and confetti frozen
    // mid-fall, placed with the seeded rng so it repeats exactly.
    const m = api.startMatch('rovers', 'lanterns', { knockout: true, weather: 'night', autopilot: true });
    game.championName = 'Harbour Rovers';
    game.screen = 'trophy';
    const crng = makeRng(seed + 31);
    game.renderer.confetti = [];
    for (let i = 0; i < 220; i++) {
      game.renderer.confetti.push({
        x: 60 + crng() * 1160, y: -40 + crng() * 640,
        vy: 60 + crng() * 120, vx: (crng() - 0.5) * 60,
        rot: crng() * Math.PI, vr: (crng() - 0.5) * 6,
        color: ['#ffd23f', '#e4572e', '#1d6fd1', '#f4f6f8', '#2e8b33'][Math.floor(crng() * 5)],
      });
    }
    freeze(game);
    return;
  }

  if (shot === 'bracket') {
    // The cup bracket after two rounds: tables with points, the Rovers
    // top of Group A, semi-finals seeded.
    api.startCup();
    const tour = game.tournament;
    const frng = makeRng(seed + 55);
    // Play the Rovers' first two group games with fixed-looking results.
    const mine = tour.fixtures.filter((f) => f.home === 'rovers' || f.away === 'rovers');
    recordFixture(tour, mine[0], mine[0].home === 'rovers' ? 3 : 1, mine[0].home === 'rovers' ? 1 : 3, frng);
    recordFixture(tour, mine[1], mine[1].home === 'rovers' ? 2 : 0, mine[1].home === 'rovers' ? 0 : 2, frng);
    game.match = null;
    game.screen = 'bracket';
    freeze(game);
    return;
  }

  // Default: a night match in full flow.
  const m = api.startMatch('rovers', 'sails', { knockout: false, weather: 'night', autopilot: true });
  stepMatch(m, 6, 0);
  freeze(game);
}
