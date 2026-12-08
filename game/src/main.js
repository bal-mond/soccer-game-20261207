// Harbour Cup: Night of Legends — game orchestration.
// Screens: menu, bracket, match, highlights, trophy. Owns the tournament,
// the clock, the pause/mute state, touch controls, seeded demo mode and
// the ?shot= scenes the screenshots are taken from. Exposes window.__harbour
// so an automated play-test can drive a real match end to end.
import { makeRng, pick } from './rng.js';
import { TEAMS, teamById } from './teams.js';
import { Match } from './match.js';
import { SoundBank } from './audio.js';
import { Renderer, WEATHER_STYLE } from './render.js';
import { makeInput } from './input.js';
import { HighlightsReel } from './highlights.js';
import {
  makeTournament, simulateResult, recordFixture, nextPlayerFixture,
  seedKnockout, simulateOtherSemi, semiWinners, groupDone,
} from './tournament.js';
import { setupShotScene } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const rng = makeRng(seed);
const shotMode = params.get('shot') || null;

export const game = {
  screen: 'menu',
  weather: params.get('weather') || pick(rng, ['night', 'night', 'dusk', 'rain']),
  difficulty: params.get('difficulty') || 'normal',
  muted: false,
  paused: false,
  rng,
  sounds: new SoundBank(),
  tournament: null,
  match: null,
  reel: null,
  championName: null,
  menuIndex: 0,
  t: 0,
  menuItems: [
    { id: 'cup', label: '▶  Play the Harbour Cup' },
    { id: 'quick', label: 'Quick Match — under the lights' },
    { id: 'shootout', label: 'Penalty Shootout — sudden death' },
    { id: 'bracket', label: 'Cup Bracket & Tables' },
  ],
  modeLabel() {
    if (!this.tournament) return this.match && this.match.knockout ? 'KNOCKOUT' : 'QUICK MATCH';
    if (this.tournament.stage === 'final') return 'THE FINAL';
    if (this.tournament.stage === 'semi') return 'SEMI-FINAL';
    return `GROUP — ROUND ${this.tournament.playerRound + 1}`;
  },
};

const canvas = document.getElementById('pitch');
const renderer = new Renderer(canvas);
const inputCtl = makeInput();
const input = inputCtl.input;
game.renderer = renderer;

function setWeather(w) {
  game.weather = w;
  if (game.match) game.match.weather = w;
}

function startMatch(homeId, awayId, opts) {
  const home = teamById(homeId);
  const away = teamById(awayId);
  const weather = opts.weather || game.weather;
  const match = new Match(home, away, {
    rng: makeRng(seed + (opts.salt || 0)),
    weather,
    difficulty: game.difficulty,
    playerSide: 0,
    autopilot: !!opts.autopilot,
    knockout: !!opts.knockout,
    sounds: game.sounds,
    onGoal: (side) => { renderer.burstConfetti(0); },
  });
  // Difficulty: scale the away side's pace before kickoff.
  if (game.difficulty === 'easy') match.squads[1].squad.forEach((p) => { p.pace *= 0.88; });
  if (game.difficulty === 'hard') match.squads[1].squad.forEach((p) => { p.pace *= 1.1; });
  game.match = match;
  game.screen = 'match';
  game.paused = false;
  finishHandled = false; // a new match gets its own end-of-match handling
  game.sounds.ensure();
  game.sounds.startChant();
  match.announce(`${home.name} vs ${away.name} — ${WEATHER_STYLE[weather].label}`);
  return match;
}

function startCup() {
  if (!game.tournament) {
    game.tournament = makeTournament(makeRng(seed));
    game.tournament.buildFixtures(makeRng(seed + 1));
  }
  const tour = game.tournament;
  if (tour.stage === 'group') {
    const f = nextPlayerFixture(tour);
    if (!f) {
      // Groups done without a next fixture: seed the knockouts.
      seedKnockout(tour);
      return startCup();
    }
    game.currentFixture = f;
    const homeIsRovers = f.home === 'rovers';
    startMatch('rovers', homeIsRovers ? f.away : f.home, { knockout: false, salt: tour.playerRound });
    game.match.fixture = f;
  } else if (tour.stage === 'semi') {
    const idx = tour.semis.findIndex((s) => !s.played && (s.home === 'rovers' || s.away === 'rovers'));
    if (idx === -1) { tour.stage = 'final'; return startCup(); }
    const s = tour.semis[idx];
    game.currentSemi = s;
    startMatch('rovers', s.home === 'rovers' ? s.away : s.home, { knockout: true, weather: 'night', salt: 40 + idx });
    // Simulate the other semi so the final is ready.
    simulateOtherSemi(tour, 1 - idx, makeRng(seed + 50));
  } else if (tour.stage === 'final') {
    if (!tour.final) {
      const w = semiWinners(tour);
      tour.final = { home: w[0], away: w[1], hs: 0, as: 0, played: false };
    }
    const f = tour.final;
    game.currentFinal = f;
    startMatch('rovers', f.home === 'rovers' ? f.away : f.home, { knockout: true, weather: 'rain', salt: 80 });
  }
}

function startQuickMatch() {
  const opp = pick(rng, TEAMS.filter((t) => t.id !== 'rovers'));
  startMatch('rovers', opp.id, { knockout: false, weather: pick(rng, ['night', 'dusk', 'day']) });
}

function startShootoutMode() {
  const opp = pick(rng, TEAMS.filter((t) => t.id !== 'rovers'));
  const m = startMatch('rovers', opp.id, { knockout: true, weather: 'night' });
  m.startShootout();
}

// --- match end: record the result, then the highlights reel ------------
function finishMatch() {
  const m = game.match;
  const tour = game.tournament;
  let winner = null;
  if (m.phase === 'shootout' || m.shootout) winner = m.shootoutWinner();
  if (winner === null) winner = m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : null;
  game.lastResult = { score: [...m.score], winner, shootout: !!m.shootout };

  if (tour && game.currentFixture) {
    const f = game.currentFixture;
    const hs = f.home === 'rovers' ? m.score[0] : m.score[1];
    const as = f.home === 'rovers' ? m.score[1] : m.score[0];
    recordFixture(tour, f, hs, as, makeRng(seed + 100 + tour.playerRound));
    game.currentFixture = null;
    if (groupDone(tour, 0) && groupDone(tour, 1)) seedKnockout(tour);
  } else if (tour && game.currentSemi) {
    const s = game.currentSemi;
    const hs = s.home === 'rovers' ? m.score[0] : m.score[1];
    const as = s.home === 'rovers' ? m.score[1] : m.score[0];
    // A drawn semi is settled by the shootout the match already played.
    let finalHs = hs, finalAs = as;
    if (hs === as && m.shootout) {
      finalHs = m.shootout.kicks[s.home === 'rovers' ? 0 : 1];
      finalAs = m.shootout.kicks[s.home === 'rovers' ? 1 : 0];
    }
    s.hs = finalHs; s.as = finalAs; s.played = true;
    game.currentSemi = null;
    if (tour.semis.every((x) => x.played)) {
      const w = semiWinners(tour);
      tour.final = { home: w[0], away: w[1], hs: 0, as: 0, played: false };
      tour.stage = 'final';
    }
  } else if (tour && game.currentFinal) {
    const f = game.currentFinal;
    let hs = f.home === 'rovers' ? m.score[0] : m.score[1];
    let as = f.home === 'rovers' ? m.score[1] : m.score[0];
    if (hs === as && m.shootout) {
      hs = m.shootout.kicks[f.home === 'rovers' ? 0 : 1];
      as = m.shootout.kicks[f.home === 'rovers' ? 1 : 0];
    }
    f.hs = hs; f.as = as; f.played = true;
    tour.champion = hs > as ? f.home : f.away;
    tour.stage = 'done';
    game.championName = teamById(tour.champion).name;
    game.currentFinal = null;
  }

  game.reel = new HighlightsReel(m);
  game.screen = 'highlights';
  game.sounds.stopChant();
}

// --- input routing ------------------------------------------------------
function menuActivate() {
  const item = game.menuItems[game.menuIndex];
  game.sounds.ensure(); game.sounds.click();
  if (item.id === 'cup') startCup();
  else if (item.id === 'quick') startQuickMatch();
  else if (item.id === 'shootout') startShootoutMode();
  else if (item.id === 'bracket') game.screen = 'bracket';
}

function onConfirm() {
  if (game.screen === 'menu') menuActivate();
  else if (game.screen === 'bracket') { game.screen = 'menu'; }
  else if (game.screen === 'highlights') {
    if (game.tournament && game.tournament.stage === 'done') {
      game.screen = 'trophy';
      renderer.burstConfetti(220);
      game.sounds.cheer(); game.sounds.horn();
    } else if (game.tournament) game.screen = 'bracket';
    else game.screen = 'menu';
  } else if (game.screen === 'trophy') game.screen = 'menu';
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    game.muted = !game.muted;
    game.sounds.setMuted(game.muted);
    return;
  }
  if ((e.code === 'KeyP' || e.code === 'Escape') && game.screen === 'match') {
    game.paused = !game.paused;
    return;
  }
  if (e.code === 'Enter') { onConfirm(); return; }
  if (game.screen === 'menu') {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') game.menuIndex = (game.menuIndex + game.menuItems.length - 1) % game.menuItems.length;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') game.menuIndex = (game.menuIndex + 1) % game.menuItems.length;
    return;
  }
  if (game.screen === 'match' && game.match && game.match.phase === 'shootout') {
    const s = game.match.shootout;
    if (s && s.aiming) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.aimX = Math.max(-1, (s.aimX || 0) - 0.2);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') s.aimX = Math.min(1, (s.aimX || 0) + 0.2);
      if (e.code === 'Space') game.match.shootoutKick(s.aimX || 0);
    }
  }
});

// Mouse: menu clicks, shoot toward the click point, shootout aim.
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  game.sounds.ensure();
  if (game.screen === 'menu') {
    game.menuItems.forEach((it, i) => {
      const y = 400 + i * 52;
      if (Math.abs(sx - 640) < 260 && Math.abs(sy - y) < 24) {
        game.menuIndex = i;
        menuActivate();
      }
    });
    return;
  }
  if (game.screen === 'match' && game.match) {
    const m = game.match;
    if (m.phase === 'shootout' && m.shootout && m.shootout.aiming) {
      const p = renderer.toPitch(sx, sy, m.ball);
      const aim = Math.max(-1, Math.min(1, (p.y - 340) / 70));
      m.shootoutKick(aim);
      return;
    }
    if (m.phase === 'play' && m.ball.owner && m.ball.owner.side === 0) {
      const p = renderer.toPitch(sx, sy, m.ball);
      input.aimX = p.x; input.aimY = p.y;
      input.shoot = true;
    }
  }
});

// Touch controls: virtual stick + action buttons.
const stick = document.getElementById('stick');
const stickKnob = document.getElementById('stick-knob');
function touchPos(e) {
  const t = e.changedTouches[0];
  const rect = canvas.getBoundingClientRect();
  return { x: (t.clientX - rect.left) * (canvas.width / rect.width), y: (t.clientY - rect.top) * (canvas.height / rect.height) };
}
if (stick) {
  stick.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const p = touchPos(e);
    inputCtl.beginStick(e.changedTouches[0].identifier, p.x, p.y);
    document.getElementById('touch-ui').style.display = 'block';
  }, { passive: false });
  stick.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const p = touchPos(e);
    inputCtl.moveStick(e.changedTouches[0].identifier, p.x, p.y);
    stickKnob.style.transform = `translate(${input.stickDX * 34}px, ${input.stickDY * 34}px)`;
  }, { passive: false });
  stick.addEventListener('touchend', (e) => {
    inputCtl.endStick(e.changedTouches[0].identifier);
    stickKnob.style.transform = 'translate(0,0)';
  });
}
document.querySelectorAll('[data-btn]').forEach((btn) => {
  btn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    inputCtl.pressButton(btn.dataset.btn);
    if (btn.dataset.btn === 'shoot' && game.match) {
      // Touch shoot aims at the far goal by default.
      input.aimX = game.match.playerSide === 0 ? 1050 : 0;
      input.aimY = 340;
    }
  }, { passive: false });
  btn.addEventListener('click', () => inputCtl.pressButton(btn.dataset.btn));
});

// --- main loop ----------------------------------------------------------
let last = performance.now();
let finishHandled = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) game.t += dt;
  const ctx = renderer.ctx;

  if (game.screen === 'match' && game.match) {
    const m = game.match;
    if (!game.paused && !game.frozen) {
      if (m.phase === 'shootout' && m.shootout && m.shootout.aiming && game.autopilotShootout) {
        // Demo autopilot takes the kick for the screenshots.
        if (Math.random() < 0.02) m.shootoutKick((Math.random() - 0.5) * 1.6);
      }
      m.update(dt, input, game.t);
      // The human player's aim defaults to the far goal.
      if (m.ball.owner && m.ball.owner.side === 0) {
        input.aimX = m.playerSide === 0 ? 1050 : 0;
        input.aimY = 340;
      }
      renderer.updateConfetti(dt);
    }
    const st = renderer.clear(m.weather);
    const cam = renderer.camera(m.ball, m.shake);
    renderer.drawStands(ctx, st, game.t, m.celebration > 0 ? 1 : m.phase === 'goal' ? 0.8 : 0.25);
    renderer.drawPitch(ctx, cam, st);
    renderer.drawGoals(ctx, cam);
    for (const p of m.players) {
      const team = p.side === 0 ? m.homeTeam : m.awayTeam;
      renderer.drawPlayer(ctx, cam, { ...p, teamColor: team.home, trim: team.trim }, p === m.controlled && !m.autopilot, game.t);
    }
    renderer.drawBall(ctx, cam, m.ball);
    if (m.weather === 'rain') renderer.drawRain(ctx, cam, m);
    renderer.drawHUD(ctx, game);
    if (m.phase === 'shootout') renderer.drawShootoutOverlay(ctx, game);
    if (game.paused) renderer.drawPaused(ctx);
    if (m.phase === 'fulltime' && !finishHandled) {
      finishHandled = true;
      setTimeout(finishMatch, 600);
    }
  } else if (game.screen === 'menu') {
    renderer.drawMenu(ctx, game, game.t);
  } else if (game.screen === 'bracket') {
    if (!game.tournament) {
      game.tournament = makeTournament(makeRng(seed));
      game.tournament.buildFixtures(makeRng(seed + 1));
    }
    renderer.drawBracket(ctx, game, game.t);
  } else if (game.screen === 'highlights') {
    if (game.reel) game.reel.update(dt);
    renderer.drawHighlights(ctx, game, game.t);
  } else if (game.screen === 'trophy') {
    if (!game.frozen) renderer.updateConfetti(dt);
    renderer.drawTrophy(ctx, game, game.t);
  }

  requestAnimationFrame(frame);
}

// --- test hooks (used by the automated play-test, not by players) -------
window.__harbour = {
  game,
  startMatch, startCup, startQuickMatch, startShootoutMode,
  state() {
    const m = game.match;
    return {
      screen: game.screen,
      weather: game.weather,
      score: m ? [...m.score] : null,
      clock: m ? m.clock : null,
      clockText: m ? m.clockText() : null,
      phase: m ? m.phase : null,
      subsUsed: m ? [...m.subsUsed] : null,
      subLog: m ? m.subLog : null,
      shootout: m && m.shootout ? {
        kicks: [...m.shootout.kicks], taken: [...m.shootout.taken],
        round: m.shootout.round, done: m.shootout.done, suddenDeath: m.shootout.suddenDeath,
        log: m.shootout.log,
      } : null,
      tournament: game.tournament ? {
        stage: game.tournament.stage,
        champion: game.tournament.champion,
        fixturesPlayed: game.tournament.fixtures.filter((f) => f.played).length,
      } : null,
      events: m ? m.events.map((e) => e.text) : [],
      controlled: m && m.controlled ? m.controlled.name : null,
    };
  },
  forceGoal(side) {
    const m = game.match;
    if (!m) return false;
    m.ball.owner = null;
    m.ball.x = side === 0 ? 900 : 150;
    m.ball.y = 340;
    m.ball.vx = side === 0 ? 700 : -700;
    m.ball.vy = 0;
    return true;
  },
  doSub(side) { return game.match ? game.match.substitute(side) : null; },
  takeShootoutKick(aim) { return game.match ? game.match.shootoutKick(aim) : null; },
  finishNow() {
    const m = game.match;
    if (!m) return;
    // Stop the ball dead at the centre spot so a forced goal cannot
    // score twice on the way out (its x is already past the goal line).
    m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0; m.ball.owner = null;
    m.ball.x = 525; m.ball.y = 340; m.ball.z = 0;
    m.clock = 999; m.phase = 'play';
  },
};

// --- boot ---------------------------------------------------------------
if (shotMode) {
  setupShotScene(game, shotMode, { startMatch, startCup, startShootoutMode, renderer });
  // Shot scenes render one frozen frame; the loop still runs but the
  // scene is set up to be deterministic (see shots.js).
  game.shotMode = shotMode;
} else {
  game.screen = 'menu';
}
requestAnimationFrame(frame);
