// Harbour Cup: Road to the Final — bootstrap, screens, input and the main
// loop. Screens: title (pick club + difficulty) → hub (tournament bracket)
// → match → hub … → trophy. Seeded mode (?seed=) and staged screenshots
// (?shot=bracket|setpiece|night|goal) are built in for reproducible tests.
import { makeRng } from './rng.js';
import { TEAMS, teamById } from './teams.js';
import { createSoundEngine } from './audio.js';
import { Match } from './game.js';
import { createTournament, nextGroupOpponent, recordGroupResult, recordKnockoutResult, currentStageLabel } from './tournament.js';
import { drawButton, drawMatch, drawHub, drawTitle, drawTrophy, drawOut } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const rng = makeRng(seed);
const sound = createSoundEngine();

const app = {
  screen: 'title',
  selectedTeam: 'rovers',
  difficulty: 'pro',
  tournament: null,
  match: null,
  paused: false,
  ui: {
    buttons: [],
    hover: null,
    ticker: 'Welcome to the Harbour Cup — pick your club and chase the trophy.',
    excitement: 0,
  },
  keys: { up: false, down: false, left: false, right: false, sprint: false },
  pressed: [],
  lastTime: 0,
  tickerT: 0,
};

function setTicker(text) {
  app.ui.ticker = text;
  app.tickerT = 0;
}

function titleButtons() {
  const buttons = [];
  TEAMS.forEach((t, i) => {
    buttons.push({
      id: `team-${t.id}`, group: 'team', label: t.name,
      x: 90 + (i % 4) * 290, y: 326 + Math.floor(i / 4) * 52, w: 270, h: 42,
      active: app.selectedTeam === t.id,
    });
  });
  ['amateur', 'pro', 'legend'].forEach((d, i) => {
    buttons.push({
      id: `diff-${d}`, group: 'diff', label: d[0].toUpperCase() + d.slice(1),
      x: 90 + i * 200, y: 462, w: 180, h: 44, active: app.difficulty === d,
    });
  });
  buttons.push({ id: 'start', label: 'START THE CUP RUN', x: 440, y: 540, w: 400, h: 56 });
  return buttons;
}

function hubButtons() {
  const label = app.tournament.stage === 'champion' ? 'LIFT THE TROPHY' : app.tournament.stage === 'out' ? 'START A NEW RUN' : 'PLAY NEXT MATCH';
  return [{ id: 'next-match', label, x: 440, y: 636, w: 400, h: 56 }];
}

function trophyButtons() {
  return [{ id: 'again', label: 'PLAY AGAIN', x: 440, y: 620, w: 400, h: 56 }];
}

function refreshButtons() {
  if (app.screen === 'title') app.ui.buttons = titleButtons();
  else if (app.screen === 'hub') app.ui.buttons = hubButtons();
  else if (app.screen === 'trophy' || app.screen === 'out') app.ui.buttons = trophyButtons();
  else app.ui.buttons = [];
}

function timeOfDayForStage(stage) {
  if (stage === 'final') return 'night';
  if (stage === 'semi') return 'dusk';
  return 'day';
}

function startNextMatch() {
  const t = app.tournament;
  let opponent = null;
  let knockout = false;
  if (t.stage === 'group') opponent = nextGroupOpponent(t);
  else if (t.stage === 'semi') { opponent = t.semiOpponent; knockout = true; }
  else if (t.stage === 'final') { opponent = t.finalOpponent; knockout = true; }
  if (!opponent) return;
  sound.unlock();
  app.match = new Match({
    rng,
    sound,
    homeTeam: t.playerTeamId,
    awayTeam: opponent,
    difficulty: app.difficulty,
    timeOfDay: timeOfDayForStage(t.stage),
    knockout,
    stageLabel: currentStageLabel(t),
    onEvent: onMatchEvent,
  });
  app.screen = 'match';
  app.paused = false;
  refreshButtons();
}

function onMatchEvent(type, data) {
  if (type === 'commentary') {
    setTicker(data);
    return;
  }
  if (type === 'goal') {
    app.ui.excitement = 1;
    sound.crowdSwell(0.6);
    return;
  }
  if (type === 'fulltime') {
    setTimeout(() => finishMatch(), 2600);
    return;
  }
  if (type === 'shootout-done') {
    setTimeout(() => finishMatch(true), 2600);
  }
}

function finishMatch(fromShootout) {
  const t = app.tournament;
  const m = app.match;
  if (!m || !t) return;
  const playerGoals = m.score[0];
  const oppGoals = m.score[1];
  if (t.stage === 'group') {
    recordGroupResult(t, playerGoals, oppGoals, rng);
  } else {
    const shootoutWon = fromShootout ? m.shootout && m.shootout.winner === 'player' : false;
    recordKnockoutResult(t, playerGoals, oppGoals, shootoutWon);
  }
  if (t.stage === 'champion') {
    app.screen = 'trophy';
    setTicker('Champions! The Harbour Cup is lifted into the night sky!');
    sound.goalCheer();
  } else if (t.stage === 'out') {
    app.screen = 'out';
    setTicker('The cup run ends here — the harbour crowd applauds you off.');
  } else {
    app.screen = 'hub';
    setTicker(`Full time: ${teamById(t.playerTeamId).short} ${playerGoals}-${oppGoals} — ${currentStageLabel(t)} next.`);
  }
  app.match = null;
  refreshButtons();
}

function startCup() {
  sound.unlock();
  app.tournament = createTournament(app.selectedTeam, rng);
  app.screen = 'hub';
  setTicker(`${teamById(app.selectedTeam).name} enter the Harbour Cup — group stage first.`);
  refreshButtons();
}

// ---- input ---------------------------------------------------------------
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) {
    app.keys[KEYMAP[e.code]] = true;
    e.preventDefault();
    if (app.screen === 'match' && app.match && app.match.phase === 'shootout') {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') app.match.playerAction('up');
      if (e.code === 'ArrowDown' || e.code === 'KeyS') app.match.playerAction('down');
    }
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) app.pressed.push('shoot');
    sound.unlock();
  }
  if (e.code === 'KeyX' && !e.repeat) app.pressed.push('pass');
  if (e.code === 'KeyZ' && !e.repeat) app.pressed.push('through');
  if (e.code === 'KeyC' && !e.repeat) app.pressed.push('chip');
  if (e.code === 'KeyP' && !e.repeat && app.screen === 'match') app.paused = !app.paused;
  if (e.code === 'KeyM' && !e.repeat) sound.setMuted(!sound.isMuted());
  if (e.code === 'Enter' && !e.repeat) {
    if (app.screen === 'title') startCup();
    else if (app.screen === 'hub') startNextMatch();
    else if (app.screen === 'trophy' || app.screen === 'out') { app.screen = 'title'; refreshButtons(); }
  }
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) app.keys[KEYMAP[e.code]] = false;
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  app.ui.hover = null;
  for (const b of app.ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) app.ui.hover = b.id;
  }
});

canvas.addEventListener('click', (e) => {
  const p = canvasPos(e);
  sound.unlock();
  for (const b of app.ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id.startsWith('team-')) { app.selectedTeam = b.id.slice(5); refreshButtons(); return; }
      if (b.id.startsWith('diff-')) { app.difficulty = b.id.slice(5); refreshButtons(); return; }
      if (b.id === 'start') { startCup(); return; }
      if (b.id === 'next-match') { startNextMatch(); return; }
      if (b.id === 'again') { app.screen = 'title'; refreshButtons(); return; }
    }
  }
  // Click on the pitch during a set piece takes the kick.
  if (app.screen === 'match' && app.match && app.match.phase === 'setpiece') {
    app.match.playerAction('pass');
  }
});

// ---- staged screenshots ---------------------------------------------------
function stageShot(kind) {
  if (kind === 'bracket') {
    app.tournament = createTournament('rovers', rng);
    // Stage a mid-tournament state: one group result recorded.
    recordGroupResult(app.tournament, 2, 1, rng);
    app.screen = 'hub';
    setTicker('Harbour Cup — group stage: Harbour Rovers top of Group A after a 2-1 win.');
  } else if (kind === 'setpiece') {
    app.tournament = createTournament('rovers', rng);
    startNextMatch();
    app.match.phase = 'setpiece';
    app.match.setPiece = null;
    app.match.startSetPiece('corner', 0);
    app.match.clock = 62;
    setTicker('Corner for Harbour Rovers — the big men crowd the box.');
  } else if (kind === 'night') {
    app.tournament = createTournament('rovers', rng);
    app.tournament.stage = 'final';
    app.tournament.finalOpponent = 'gullwing';
    startNextMatch();
    app.match.clock = 40;
    app.match.score = [1, 1];
    app.match.phase = 'play';
    app.match.ball.x = 820;
    app.match.ball.y = 300;
    app.match.ball.vx = 120;
    app.match.possessionT = [15, 15];
    setTicker('The Final under the floodlights — 1-1, and Harbour Rovers are pressing.');
  } else if (kind === 'goal') {
    app.tournament = createTournament('rovers', rng);
    startNextMatch();
    app.match.clock = 55;
    app.match.goalScored(0);
    app.match.score = [1, 0];
    setTicker('GOAL! The net ripples and the crowd erupts!');
  } else {
    // Default staged play scene.
    app.tournament = createTournament('rovers', rng);
    startNextMatch();
    app.match.clock = 70;
    app.match.phase = 'play';
  }
  refreshButtons();
}

// ---- debug hooks for automated play-tests ---------------------------------
window.__harbour = {
  app,
  version: 'harbour-cup-v2',
  startCup,
  startNextMatch,
  finishMatch,
  state() {
    const m = app.match;
    return {
      screen: app.screen,
      stage: app.tournament ? app.tournament.stage : null,
      groupRound: app.tournament ? app.tournament.groupRound : null,
      phase: m ? m.phase : null,
      clock: m ? m.clock : null,
      score: m ? [...m.score] : null,
      results: app.tournament ? app.tournament.results.length : 0,
    };
  },
  setClock(s) {
    if (app.match) app.match.clock = s;
  },
  scoreGoal(team) {
    if (app.match) app.match.goalScored(team);
  },
  setPiece(kind) {
    if (app.match) app.match.startSetPiece(kind, 0);
  },
  takeSetPiece() {
    if (app.match) app.match.takeSetPiece('pass');
  },
  press(action) {
    if (app.match) app.match.playerAction(action);
  },
};

// ---- main loop -------------------------------------------------------------
function frame(now) {
  const dt = Math.min(0.05, (now - app.lastTime) / 1000 || 0.016);
  app.lastTime = now;
  app.ui.excitement = Math.max(0, app.ui.excitement - dt * 0.25);
  sound.update(dt);
  if (app.screen === 'match' && app.match && !app.paused) {
    app.match.update(dt, app.keys, app.pressed);
  }
  app.pressed = [];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (app.screen === 'title') drawTitle(ctx, app, now);
  else if (app.screen === 'hub') drawHub(ctx, app, now);
  else if (app.screen === 'match' && app.match) drawMatch(ctx, app.match, app.ui, now);
  else if (app.screen === 'trophy') drawTrophy(ctx, app, now);
  else if (app.screen === 'out') drawOut(ctx, app, now);
  requestAnimationFrame(frame);
}

refreshButtons();
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
