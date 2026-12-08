// Harbour Cup — Festival of Football: screens, input, loop, staging (?shot=),
// campaign state (Cup bracket + Season league) and the CDP play-test hooks.
import { Match, PITCH } from './engine.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { TEAMS, FORMATIONS, MENTALITIES, emptyTable, applyResult } from './teams.js';
import { makeRng, hashSeed, clamp } from './rng.js';

const cv = document.getElementById('pitch');
const ctx = cv.getContext('2d');
const renderer = new Renderer(cv);
const sounds = new SoundBank();
const overlay = document.getElementById('overlay');
const bannerEl = document.getElementById('banner');
const tickerEl = document.getElementById('tickerText');
const hud = document.getElementById('hud');

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ? hashSeed(params.get('seed')) : (Date.now() % 2147483647);
const rng = makeRng(seed);
// Seeded mode: pin Math.random too, so staged screenshots (?shot=) replay the same.
if (params.get('seed')) { const seededRandom = makeRng(seed); Math.random = seededRandom; }

const state = {
  screen: 'menu',
  match: null,
  night: false,
  paused: false,
  sel: { mode: 'kickoff', home: 0, away: 1, formation: '4-4-2', mentality: 'Balanced', difficulty: 'Pro' },
  cup: null,      // {round: 'QF'|'SF'|'F', bracket: [...], userWon: bool}
  season: null,   // {table, round, fixtures}
  replay: null,   // {trail, t}
  shot: params.get('shot') || null,
  errors: [],
};
window.addEventListener('error', (e) => state.errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => state.errors.push(String(e.reason)));

const input = { dir: { x: 0, y: 0 }, sprint: false, keys: {} };
const keyMap = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

function showOverlay(html) { overlay.innerHTML = html; overlay.classList.remove('hidden'); }
function hideOverlay() { overlay.innerHTML = ''; overlay.classList.add('hidden'); }
function showBanner(text, sub, ms) {
  bannerEl.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  bannerEl.classList.remove('hidden');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => bannerEl.classList.add('hidden'), ms || 2200);
}
function tick(text) { tickerEl.textContent = text; }
function updateHud() {
  const m = state.match;
  if (!m) { hud.classList.add('hidden'); return; }
  hud.classList.remove('hidden');
  document.getElementById('homeName').textContent = m.home.short;
  document.getElementById('awayName').textContent = m.away.short;
  document.getElementById('homeScore').textContent = m.score[0];
  document.getElementById('awayScore').textContent = m.score[1];
  document.getElementById('clock').textContent = m.clockText();
  document.getElementById('phase').textContent =
    m.phase === 'fulltime' ? 'FULL TIME' : m.extraTime ? 'GOLDEN GOAL' : m.half === 1 ? '1ST HALF' : '2ND HALF';
  const mom = document.getElementById('momentumFill');
  mom.style.left = m.momentum >= 0 ? '50%' : `${50 + m.momentum / 2}%`;
  mom.style.width = `${Math.abs(m.momentum) / 2}%`;
  const crowd = document.getElementById('crowdFill');
  crowd.style.width = `${Math.round(m.crowd * 100)}%`;
}

// ---------- Screens ----------
function menuScreen() {
  state.screen = 'menu';
  state.match = null;
  hud.classList.add('hidden');
  const s = state.sel;
  const teamOptions = TEAMS.map((t, i) => `<option value="${i}" ${i === s.home ? 'selected' : ''}>${t.name}</option>`).join('');
  const awayOptions = TEAMS.map((t, i) => `<option value="${i}" ${i === s.away ? 'selected' : ''}>${t.name}</option>`).join('');
  showOverlay(`<div class="panel">
    <h1>⚽ HARBOUR CUP</h1>
    <p class="sub">Festival of Football — golden hour on the docks, floodlights by night</p>
    <h2>Choose your festival</h2>
    <div class="modes">
      <div class="mode ${s.mode === 'kickoff' ? 'sel' : ''}" data-mode="kickoff"><b>🏟️ KICK-OFF · 11v11</b><span>Full match, two 45-minute halves. Tactics, weather, subs, golden goal.</span></div>
      <div class="mode ${s.mode === 'street' ? 'sel' : ''}" data-mode="street"><b>🧱 STREET · 5v5</b><span>Cage football on the quay — walls keep the ball in, first to three or most goals wins.</span></div>
      <div class="mode ${s.mode === 'shootout' ? 'sel' : ''}" data-mode="shootout"><b>🎯 SHOOTOUT</b><span>Five kicks each from the spot. Out-think the keeper, then sudden death.</span></div>
      <div class="mode ${s.mode === 'cup' ? 'sel' : ''}" data-mode="cup"><b>🏆 HARBOUR CUP</b><span>Knockout bracket: quarter-final, semi, then the final under lights.</span></div>
      <div class="mode ${s.mode === 'season' ? 'sel' : ''}" data-mode="season"><b>📋 SEASON</b><span>Seven rounds of league football. Table, fixtures and a top-scorer race.</span></div>
    </div>
    <h2>Your club</h2>
    <div class="row">
      <select id="homeSel" style="flex:2;padding:10px;font-size:15px;border-radius:8px">${teamOptions}</select>
      <select id="awaySel" style="flex:2;padding:10px;font-size:15px;border-radius:8px">${awayOptions}</select>
    </div>
    <h2>Tactics board</h2>
    <div class="row">${Object.keys(FORMATIONS).map((f) => `<div class="chip ${s.formation === f ? 'sel' : ''}" data-formation="${f}">${f}</div>`).join('')}</div>
    <div class="row">${Object.keys(MENTALITIES).map((f) => `<div class="chip ${s.mentality === f ? 'sel' : ''}" data-mentality="${f}" title="${MENTALITIES[f].label}">${f}</div>`).join('')}</div>
    <div class="row">${['Sunday', 'Pro', 'Legend'].map((f) => `<div class="chip ${s.difficulty === f ? 'sel' : ''}" data-difficulty="${f}">${f}</div>`).join('')}</div>
    <p class="k" style="margin-top:10px">Formation shapes your team. Mentality pushes the line up or drops it deep. Pressing, stamina and fresh subs change games — tired legs get beaten.</p>
    <button class="btn" id="playBtn">PLAY — HARBOUR AWAITS</button>
  </div>`);
  overlay.querySelectorAll('[data-mode]').forEach((el) => el.addEventListener('click', () => { state.sel.mode = el.dataset.mode; menuScreen(); }));
  overlay.querySelectorAll('[data-formation]').forEach((el) => el.addEventListener('click', () => { state.sel.formation = el.dataset.formation; menuScreen(); }));
  overlay.querySelectorAll('[data-mentality]').forEach((el) => el.addEventListener('click', () => { state.sel.mentality = el.dataset.mentality; menuScreen(); }));
  overlay.querySelectorAll('[data-difficulty]').forEach((el) => el.addEventListener('click', () => { state.sel.difficulty = el.dataset.difficulty; menuScreen(); }));
  document.getElementById('homeSel').addEventListener('change', (e) => { state.sel.home = Number(e.target.value); });
  document.getElementById('awaySel').addEventListener('change', (e) => { state.sel.away = Number(e.target.value); });
  document.getElementById('playBtn').addEventListener('click', () => startFestival());
}

function startFestival() {
  const s = state.sel;
  sounds.ensure();
  if (s.mode === 'cup') {
    state.cup = { round: 'QF', stage: 0, bracket: makeBracket() };
    startMatch({ mode: 'cup', home: s.home, away: pickCupOpponent('QF') });
    tick('Harbour Cup quarter-final — win and the semi-final waits.');
  } else if (s.mode === 'season') {
    state.season = { table: emptyTable(), round: 1, fixtures: makeFixtures() };
    const fix = state.season.fixtures[0].find((f) => f[0] === s.home || f[1] === s.home) || state.season.fixtures[0][0];
    startMatch({ mode: 'season', home: fix[0], away: fix[1] });
    tick(`Season round 1 of 7 — ${TEAMS[fix[0]].name} vs ${TEAMS[fix[1]].name}.`);
  } else {
    startMatch({ mode: s.mode, home: s.home, away: s.away });
  }
}
function makeBracket() {
  const ids = [0, 1, 2, 3, 4, 5, 6, 7];
  const pairs = [];
  for (let i = 0; i < 4; i++) pairs.push([ids[i * 2], ids[i * 2 + 1]]);
  return pairs;
}
function pickCupOpponent(round) {
  // User always plays; opponent is the next team in the bracket order.
  const order = [1, 2, 3, 4, 5, 6, 7];
  return order[state.cup ? state.cup.stage : 0] || 1;
}
function makeFixtures() {
  // Round-robin-lite: 7 rounds, each team plays once per round (4 matches).
  const rounds = [];
  const ids = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let r = 0; r < 7; r++) {
    const rot = [...ids.slice(1)];
    for (let i = 0; i < r; i++) rot.push(rot.shift());
    const round = [];
    for (let i = 0; i < 4; i++) round.push([ids[0], rot[i]].map((x, j) => (j === 0 ? x : rot[3 - i] ?? x)));
    rounds.push([[ids[0], rot[0]], [rot[1], rot[2]], [rot[3], rot[4]], [rot[5], rot[6]]]);
  }
  return rounds;
}

function startMatch(opts) {
  const s = state.sel;
  const m = new Match({ seed: seed + (opts.home * 31 + opts.away * 7), mode: opts.mode, home: opts.home, away: opts.away, formation: s.formation, mentality: s.mentality, difficulty: s.difficulty, userIsHome: true });
  state.match = m;
  state.screen = 'match';
  state.night = false;
  hideOverlay();
  m.onEvent = (ev) => onMatchEvent(ev);
  if (opts.mode === 'shootout') {
    m.phase = 'shootout';
    m.startShootout(true);
    showBanner('PENALTY SHOOTOUT', 'Aim left, centre or right — 1 · 2 · 3 or click', 2600);
  } else {
    showBanner(m.mode === 'street' ? 'STREET FOOTBALL' : 'KICK-OFF', `${m.home.name} vs ${m.away.name}`, 2200);
  }
  updateHud();
  tick(`${m.home.name} vs ${m.away.name} — ${m.mode === 'street' ? 'first to three' : 'two halves, golden goal if level in the Cup'}.`);
  sounds.whistle(1);
}

function onMatchEvent(ev) {
  const m = state.match;
  if (!m) return;
  if (ev === 'GOAL' || ev === 'GOAL_VAR') {
    sounds.goalCheer();
    renderer.burst(m.ball.x, m.ball.y, '#ffd23e', 40, 320);
    if (ev === 'GOAL_VAR') { showBanner('GOOOAL?', 'VAR is checking it…', 2400); }
    else showBanner('GOOOAL!', `${m.score[0]} – ${m.score[1]}`, 2400);
    tick(m.events[m.events.length - 1].text);
  } else if (ev === 'SAVE') { sounds.save(); tick(m.events[m.events.length - 1].text); }
  else if (ev === 'POST') { sounds.post(); tick(m.events[m.events.length - 1].text); }
  else if (ev === 'KICK') { sounds.kick(0.6); }
  else if (ev === 'PASS') { sounds.pass(); }
  else if (ev === 'SHOOT') { sounds.kick(1); }
  else if (ev === 'SKILL') { sounds.chant(); }
  else if (ev === 'SUB') { showBanner('SUBSTITUTION', 'Fresh legs on the pitch', 1800); tick(m.events[m.events.length - 1].text); }
  else if (ev === 'CORNER') { tick(m.events[m.events.length - 1].text); showBanner('CORNER', 'Press SPACE to swing it in', 1600); }
  else if (ev === 'SHOOTOUT') { tick('Shootout — pick your spot.'); }
  else if (ev === 'HALFTIME') { halftimeScreen(); }
  else if (ev === 'FULLTIME') { fulltimeScreen(); }
  else tick(m.events[m.events.length - 1].text);
  updateHud();
}

function halftimeScreen() {
  state.screen = 'halftime';
  const m = state.match;
  showOverlay(`<div class="panel">
    <h1>HALF-TIME</h1>
    <p class="sub">${m.home.name} ${m.score[0]} – ${m.score[1]} ${m.away.name} · ${m.weather === 'rain' ? 'Rain falling on the harbour' : m.weather === 'drizzle' ? 'Light drizzle' : 'Golden hour over the docks'}</p>
    <h2>Team talk — pick one</h2>
    <div class="modes">
      <div class="mode" data-talk="rally"><b>🔥 RALLY</b><span>Fire them up. +stamina, momentum swings your way.</span></div>
      <div class="mode" data-talk="calm"><b>🧘 CALM</b><span>Keep the ball, pick the moment. Small stamina lift.</span></div>
      <div class="mode" data-talk="tactical"><b>🧠 TACTICAL</b><span>Switch to All-Out Attack for the second half.</span></div>
    </div>
    <h2>Match so far</h2>
    <p>${m.events.slice(-5).map((e) => `${e.min}' — ${e.text}`).join('<br>') || 'A quiet first half.'}</p>
    <button class="btn" id="talkBtn">SECOND HALF — GO</button>
  </div>`);
  let talk = 'rally';
  overlay.querySelectorAll('[data-talk]').forEach((el) => el.addEventListener('click', () => {
    overlay.querySelectorAll('[data-talk]').forEach((x) => x.classList.remove('sel'));
    el.classList.add('sel'); talk = el.dataset.talk;
  }));
  document.getElementById('talkBtn').addEventListener('click', () => {
    state.screen = 'match';
    hideOverlay();
    m.startSecondHalf(talk);
    state.night = true;
    showBanner('SECOND HALF', 'Under the floodlights', 1800);
  });
}

function fulltimeScreen() {
  state.screen = 'fulltime';
  const m = state.match;
  const r = m.result;
  const userWon = r.winner === 0;
  const title = r.winner === -1 ? 'DRAW' : userWon ? 'VICTORY!' : 'DEFEAT';
  const scorers = Object.entries(m.scorers).map(([n, g]) => `${n} ${g}`).join(' · ') || 'No goalscorers';
  let next = '';
  if (state.cup && userWon) {
    next = `<button class="btn" id="nextBtn">NEXT ROUND — ${state.cup.round === 'QF' ? 'SEMI-FINAL' : state.cup.round === 'SF' ? 'THE FINAL' : 'LIFT THE CUP'}</button>`;
  } else if (state.cup && !userWon) {
    next = `<p style="margin-top:12px">The Cup run ends here. The harbour will remember the fight.</p><button class="btn ghost" id="menuBtn">BACK TO MENU</button>`;
  } else if (state.season) {
    next = `<button class="btn" id="nextBtn">NEXT ROUND — TABLE & FIXTURES</button>`;
  } else {
    next = `<button class="btn" id="againBtn">PLAY AGAIN</button><button class="btn ghost" id="menuBtn">BACK TO MENU</button>`;
  }
  showOverlay(`<div class="panel">
    <h1>${title}</h1>
    <p class="sub">${m.home.name} ${r.home} – ${r.away} ${m.away.name}${r.shootout ? ' (on penalties)' : ''}${m.goldenGoal && r.winner !== -1 ? ' · golden goal' : ''}</p>
    <h2>Goalscorers</h2><p>${scorers}</p>
    <h2>Match events</h2>
    <p>${m.events.slice(-8).map((e) => `${e.min}' — ${e.text}`).join('<br>')}</p>
    <div class="row"><button class="btn ghost" id="hlBtn">▶ HIGHLIGHTS REEL (${m.highlights.length} goals)</button></div>
    ${next}
  </div>`);
  const hl = document.getElementById('hlBtn');
  if (hl) hl.addEventListener('click', () => highlightsScreen());
  const again = document.getElementById('againBtn');
  if (again) again.addEventListener('click', () => startMatch({ mode: state.sel.mode, home: state.sel.home, away: state.sel.away }));
  const menu = document.getElementById('menuBtn');
  if (menu) menu.addEventListener('click', () => { state.cup = null; state.season = null; menuScreen(); });
  const nx = document.getElementById('nextBtn');
  if (nx) nx.addEventListener('click', () => advanceCampaign());
}

function advanceCampaign() {
  const m = state.match;
  if (state.cup) {
    if (state.cup.round === 'QF') { state.cup.round = 'SF'; state.cup.stage = 1; startMatch({ mode: 'cup', home: state.sel.home, away: pickCupOpponent('SF') }); tick('Semi-final — ninety minutes from the final.'); }
    else if (state.cup.round === 'SF') { state.cup.round = 'F'; state.cup.stage = 2; state.night = true; startMatch({ mode: 'cup', home: state.sel.home, away: pickCupOpponent('F') }); tick('THE FINAL — under the lights, harbour roaring.'); }
    else { trophyScreen(); }
  } else if (state.season) {
    const fix = state.season.fixtures[state.season.round - 1];
    for (const [h, a] of fix) {
      if (h === state.sel.home || a === state.sel.home) continue;
      const hg = Math.floor(rng() * 4); const ag = Math.floor(rng() * 4);
      applyResult(state.season.table, h, a, hg, ag);
    }
    // Apply the user's own result with the real team ids.
    const homeId = TEAMS.indexOf(m.home);
    const awayId = TEAMS.indexOf(m.away);
    applyResult(state.season.table, homeId, awayId, m.score[0], m.score[1]);
    seasonTableScreen(m);
  }
}

function seasonTableScreen(m) {
  state.screen = 'season';
  const s = state.season;
  const rows = s.table.map((r, i) => `<tr><td>${i + 1}</td><td>${r.name}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}–${r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('');
  const nextRound = s.round + 1;
  showOverlay(`<div class="panel">
    <h1>LEAGUE TABLE</h1>
    <p class="sub">After round ${s.round} of 7 · ${m ? `${m.home.name} ${m.score[0]}–${m.score[1]} ${m.away.name}` : ''}</p>
    <table><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>${rows}</table>
    ${nextRound <= 7 ? `<button class="btn" id="seasonNext">ROUND ${nextRound} — PLAY</button>` : `<button class="btn" id="seasonEnd">SEASON OVER — SEE WHERE YOU FINISHED</button>`}
    <button class="btn ghost" id="menuBtn2">BACK TO MENU</button>
  </div>`);
  document.getElementById('menuBtn2').addEventListener('click', () => { state.season = null; menuScreen(); });
  const sn = document.getElementById('seasonNext');
  if (sn) sn.addEventListener('click', () => {
    s.round = nextRound;
    const fix = s.fixtures[nextRound - 1].find((f) => f[0] === state.sel.home || f[1] === state.sel.home) || s.fixtures[nextRound - 1][0];
    startMatch({ mode: 'season', home: fix[0], away: fix[1] });
  });
  const se = document.getElementById('seasonEnd');
  if (se) se.addEventListener('click', () => { state.season = null; menuScreen(); });
}

function trophyScreen() {
  state.screen = 'trophy';
  const m = state.match;
  renderer.confettiRain(220);
  sounds.goalCheer();
  showOverlay(`<div class="panel" style="text-align:center">
    <h1>🏆 CHAMPIONS!</h1>
    <p class="sub">${m.home.name} lift the Harbour Cup — confetti over the docks, floodlights blazing.</p>
    <p style="margin-top:14px">Final: ${m.home.name} ${m.score[0]} – ${m.score[1]} ${m.away.name}</p>
    <p>Goalscorers: ${Object.entries(m.scorers).map(([n, g]) => `${n} ${g}`).join(' · ') || '—'}</p>
    <button class="btn" id="menuBtn3">BACK TO MENU</button>
  </div>`);
  document.getElementById('menuBtn3').addEventListener('click', () => { state.cup = null; menuScreen(); });
}

function highlightsScreen() {
  const m = state.match;
  const items = m.highlights.map((h, i) => `<tr><td>${h.min}'</td><td>${h.scorer}</td><td>${h.team === 0 ? m.home.short : m.away.short}</td><td><button class="btn ghost" data-replay="${i}" style="padding:4px 10px;margin:0">WATCH</button></td></tr>`).join('');
  showOverlay(`<div class="panel">
    <h1>HIGHLIGHTS REEL</h1>
    <p class="sub">Every goal, in order — pick one to watch it again in slow motion.</p>
    <table><tr><th>Min</th><th>Scorer</th><th>Team</th><th></th></tr>${items || '<tr><td colspan="4">No goals yet — go and score one.</td></tr>'}</table>
    <button class="btn ghost" id="backBtn">BACK TO RESULT</button>
  </div>`);
  document.getElementById('backBtn').addEventListener('click', () => fulltimeScreen());
  overlay.querySelectorAll('[data-replay]').forEach((b) => b.addEventListener('click', () => {
    const h = m.highlights[Number(b.dataset.replay)];
    hideOverlay();
    state.replay = { trail: h.trail, t: 0 };
    state.screen = 'replay';
    showBanner('REPLAY', `${h.min}' — ${h.scorer}`, 2000);
  }));
}

// ---------- Input ----------
function computeDir() {
  let x = 0; let y = 0;
  for (const k in keyMap) if (input.keys[k]) { x += keyMap[k][0]; y += keyMap[k][1]; }
  const len = Math.hypot(x, y) || 1;
  input.dir = { x: x / len, y: y / len };
  input.sprint = !!(input.keys.ShiftLeft || input.keys.ShiftRight);
}
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  input.keys[e.code] = true;
  computeDir();
  sounds.ensure();
  if (e.repeat) return;
  const m = state.match;
  if (e.code === 'KeyM') { const muted = sounds.toggleMute(); tick(muted ? 'Sound muted.' : 'Sound on.'); return; }
  if (e.code === 'KeyP' && state.screen === 'match') { state.paused = !state.paused; tick(state.paused ? 'Paused — press P to resume.' : 'Back under way.'); return; }
  if (state.screen !== 'match' || !m || state.paused) return;
  if (m.phase === 'corner' && (e.code === 'Space' || e.code === 'Enter')) { m.takeCorner(); return; }
  if (m.phase === 'shootout') {
    if (e.code === 'Digit1') m.shootoutKick(0.15);
    if (e.code === 'Digit2') m.shootoutKick(0.5);
    if (e.code === 'Digit3') m.shootoutKick(0.85);
    return;
  }
  if (m.phase !== 'play') return;
  const ctrl = m.controlledPlayer();
  const carrier = m.ball.carrier;
  const userHasBall = carrier && (m.userIsHome ? m.homeSquad.includes(carrier) : m.awaySquad.includes(carrier));
  if (e.code === 'Space' && userHasBall) m.passBall(carrier, m.userIsHome ? 0 : 1);
  if (e.code === 'Enter' && userHasBall) m.shoot(carrier, m.userIsHome ? 0 : 1, false);
  if (e.code === 'KeyC' && userHasBall) m.shoot(carrier, m.userIsHome ? 0 : 1, true);
  if (e.code === 'KeyQ' && userHasBall) m.throughBall(carrier, m.userIsHome ? 0 : 1);
  if (e.code === 'KeyE' && userHasBall) m.skillMove(carrier, m.userIsHome ? 0 : 1);
  if (e.code === 'KeyS') m.makeSubstitution();
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; computeDir(); });
cv.addEventListener('click', (e) => {
  sounds.ensure();
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (1280 / rect.width);
  const y = (e.clientY - rect.top) * (800 / rect.height);
  const m = state.match;
  if (!m || state.screen !== 'match') return;
  if (m.phase === 'shootout') {
    m.shootoutKick(x < 520 ? 0.15 : x > 760 ? 0.85 : 0.5);
    return;
  }
  if (m.phase === 'corner') { m.takeCorner(); return; }
  if (m.phase !== 'play') return;
  const carrier = m.ball.carrier;
  const userHasBall = carrier && (m.userIsHome ? m.homeSquad.includes(carrier) : m.awaySquad.includes(carrier));
  if (userHasBall) {
    const dx = x - m.ball.x; const dy = y - m.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    m.kickBall((dx / d) * 560, (dy / d) * 560, 0);
    m.log(`${carrier.name} passes toward the click.`);
  }
});
// Touch controls.
const touchEl = document.getElementById('touch');
if ('ontouchstart' in window) touchEl.classList.remove('hidden');
const stick = document.getElementById('stick');
const nub = document.getElementById('nub');
let stickActive = false;
stick.addEventListener('touchstart', (e) => { stickActive = true; e.preventDefault(); }, { passive: false });
window.addEventListener('touchmove', (e) => {
  if (!stickActive) return;
  const t = e.touches[0];
  const r = stick.getBoundingClientRect();
  let dx = (t.clientX - (r.left + r.width / 2)) / 45;
  let dy = (t.clientY - (r.top + r.height / 2)) / 45;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  nub.style.left = `${45 + dx * 40}px`; nub.style.top = `${45 + dy * 40}px`;
  input.dir = { x: dx, y: dy };
}, { passive: true });
window.addEventListener('touchend', () => { stickActive = false; nub.style.left = '45px'; nub.style.top = '45px'; input.dir = { x: 0, y: 0 }; });
const bindBtn = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false }); };
bindBtn('btnPass', () => { const m = state.match; if (m && m.ball.carrier) m.passBall(m.ball.carrier, m.userIsHome ? 0 : 1); });
bindBtn('btnShoot', () => { const m = state.match; if (m && m.ball.carrier) m.shoot(m.ball.carrier, m.userIsHome ? 0 : 1, false); });
bindBtn('btnThru', () => { const m = state.match; if (m && m.ball.carrier) m.throughBall(m.ball.carrier, m.userIsHome ? 0 : 1); });
bindBtn('btnSkill', () => { const m = state.match; if (m && m.ball.carrier) m.skillMove(m.ball.carrier, m.userIsHome ? 0 : 1); });

// ---------- ?shot= staging (seeded, deterministic) ----------
function stageShot(name) {
  const s = state.sel;
  if (name === 'tactics') { menuScreen(); return; }
  if (name === 'season') {
    state.season = { table: emptyTable(), round: 3, fixtures: makeFixtures() };
    applyResult(state.season.table, 0, 1, 3, 1);
    applyResult(state.season.table, 2, 3, 2, 2);
    applyResult(state.season.table, 4, 5, 1, 0);
    applyResult(state.season.table, 6, 7, 0, 2);
    applyResult(state.season.table, 0, 2, 2, 0);
    applyResult(state.season.table, 1, 4, 1, 1);
    seasonTableScreen(null);
    return;
  }
  if (name === 'cover') {
    startMatch({ mode: 'cup', home: 0, away: 1 });
    const m = state.match;
    m.score = [3, 1]; m.half = 2; m.clock = 74; m.phase = 'fulltime';
    m.result = { home: 3, away: 1, winner: 0 };
    m.scorers = { 'Maro Kett': 2, 'Ben Okafor': 1, 'Pete Crane': 1 };
    m.highlights = [{ min: 23, scorer: 'Maro Kett', team: 0, trail: [] }, { min: 51, scorer: 'Ben Okafor', team: 0, trail: [] }, { min: 78, scorer: 'Maro Kett', team: 0, trail: [] }];
    m.weather = 'clear';
    state.night = true;
    renderer.confettiRain(200);
    state.screen = 'trophy';
    showOverlay(`<div class="panel" style="text-align:center"><h1>🏆 CHAMPIONS!</h1><p class="sub">Harbour Athletic lift the Harbour Cup — 3–1 under the floodlights.</p><p style="margin-top:12px">Maro Kett 23' 78' · Ben Okafor 51' · Pete Crane 64'</p></div>`);
    tick('CHAMPIONS — Harbour Athletic 3–1 Dockside Rovers.');
    updateHud();
    return;
  }
  if (name === 'match') {
    startMatch({ mode: 'kickoff', home: 0, away: 1 });
    const m = state.match;
    m.score = [2, 1]; m.half = 2; m.clock = 38; m.weather = 'rain'; m.momentum = 42; m.crowd = 0.8;
    m.ball.x = PITCH.x + PITCH.w - 260; m.ball.y = PITCH.y + 320;
    m.ball.carrier = m.homeSquad[9];
    m.homeSquad[9].x = m.ball.x; m.homeSquad[9].y = m.ball.y;
    m.log(`67' — Maro Kett drives at the Dockside box in the rain.`);
    state.night = true;
    updateHud();
    return;
  }
  if (name === 'shootout') {
    startMatch({ mode: 'shootout', home: 0, away: 1 });
    const m = state.match;
    m.shootout.score = [2, 2]; m.shootout.taken = [3, 3]; m.shootout.round = 4;
    state.night = true;
    updateHud();
    return;
  }
  menuScreen();
}

// ---------- Main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const m = state.match;
  if (state.screen === 'match' && m && !state.paused) {
    m.update(dt, input);
    state.night = m.half === 2 || m.phase === 'fulltime' || m.extraTime;
    sounds.setCrowd(m.crowd);
    updateHud();
  }
  if (state.replay) {
    state.replay.t += dt;
    const tr = state.replay.trail;
    if (tr.length > 0 && m) {
      const idx = Math.min(tr.length - 1, Math.floor((state.replay.t / 4) * tr.length));
      m.ball.x = tr[idx].x; m.ball.y = tr[idx].y;
    }
    if (state.replay.t > 4.2) { state.replay = null; fulltimeScreen(); }
  }
  renderer.draw(state, dt);
  // Shootout overlay text drawn on canvas.
  if (m && m.phase === 'shootout' && m.shootout) {
    const s = m.shootout;
    ctx.fillStyle = 'rgba(3,12,24,0.85)';
    ctx.fillRect(340, 640, 600, 90);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`SHOOTOUT — ${m.home.short} ${s.score[0]} : ${s.score[1]} ${m.away.short}`, 640, 672);
    ctx.fillStyle = '#eaf4ff';
    ctx.font = '16px Verdana';
    ctx.fillText(s.done ? 'Shootout over' : s.state === 'aim' ? `Round ${s.round} — ${s.turn === 0 ? m.home.short : m.away.short} to kick · press 1 / 2 / 3 or click a side` : s.result, 640, 700);
  }
  if (m && m.phase === 'var') {
    ctx.fillStyle = 'rgba(3,12,24,0.85)';
    ctx.fillRect(340, 120, 600, 70);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('VAR CHECK…', 640, 165);
  }
  requestAnimationFrame(frame);
}

// ---------- Boot ----------
if (state.shot) stageShot(state.shot);
else menuScreen();
requestAnimationFrame(frame);

// CDP play-test hooks.
window.__harbour = {
  state,
  startMatch: (opts) => startMatch(opts || { mode: 'kickoff', home: 0, away: 1 }),
  stageShot,
  menu: () => menuScreen(),
  errors: state.errors,
  match: () => state.match,
};
