// The match engine: kickoff, play, goals, set pieces, stamina and
// substitutions, golden-goal extra time, and the penalty shootout.
// A match lasts 120 seconds of play, shown on the clock as 90 minutes.
import { PITCH_W, PITCH_H, GOAL_HALF, makeBall, stepBall, kick } from './physics.js';
import { buildSquad } from './teams.js';
import { aiOutfield, aiKeeper, effectiveSpeed } from './ai.js';
import { range } from './rng.js';

export const MATCH_SECONDS = 120;
export const HALF_SECONDS = MATCH_SECONDS / 2;

export function formationSpots(side) {
  const dir = side === 0 ? 1 : -1;
  const base = side === 0 ? 120 : PITCH_W - 120;
  return [
    { x: side === 0 ? 44 : PITCH_W - 44, y: PITCH_H / 2 }, // GK
    { x: base + dir * 150, y: PITCH_H * 0.30 },
    { x: base + dir * 150, y: PITCH_H * 0.70 },
    { x: base + dir * 330, y: PITCH_H * 0.42 },
    { x: base + dir * 330, y: PITCH_H * 0.58 },
  ];
}

export class Match {
  constructor(homeTeam, awayTeam, opts) {
    this.homeTeam = homeTeam;
    this.awayTeam = awayTeam;
    this.rng = opts.rng;
    this.weather = opts.weather || 'night';
    this.difficulty = opts.difficulty || 'normal'; // easy | normal | hard
    this.playerSide = opts.playerSide ?? 0; // human controls home (side 0)
    this.autopilot = !!opts.autopilot; // both sides AI (demo / screenshots)
    this.knockout = !!opts.knockout;
    this.onEvent = opts.onEvent || (() => {});
    this.onGoal = opts.onGoal || (() => {});
    this.sounds = opts.sounds || null;

    const h = buildSquad(homeTeam, 0);
    const a = buildSquad(awayTeam, 1);
    this.squads = [h, a];
    this.players = [...h.squad, ...a.squad];
    this.ball = makeBall();
    this.score = [0, 0];
    this.clock = 0; // seconds of play elapsed
    this.phase = 'kickoff'; // kickoff | play | goal | setpiece | shootout | fulltime
    this.phaseTimer = 1.2;
    this.kickoffSide = 0;
    this.message = '';
    this.messageTimer = 0;
    this.events = []; // highlight log: {time, type, text, scorer}
    this.subsUsed = [0, 0];
    this.subLog = [];
    this.extraTime = false;
    this.goldenGoal = false;
    this.shootout = null;
    this.celebration = 0;
    this.shake = 0;
    this.rainDrops = [];
    this.spray = [];
    this.controlled = null; // human-controlled player
    this.placePlayers(true);
    this.resetBall(true);
  }

  placePlayers(kickoff) {
    for (const side of [0, 1]) {
      const spots = formationSpots(side);
      this.squads[side].squad.forEach((p, i) => {
        p.homeX = spots[i].x; p.homeY = spots[i].y;
        p.x = spots[i].x; p.y = spots[i].y;
        p.vx = 0; p.vy = 0; p.diving = 0;
        if (kickoff && i === 4) { p.x = PITCH_W / 2 + (side === 0 ? -40 : 40); p.y = PITCH_H / 2; }
      });
    }
  }

  resetBall(kickoff) {
    this.ball = makeBall();
    if (kickoff) {
      const taker = this.squads[this.kickoffSide].squad[4];
      taker.x = PITCH_W / 2 + (this.kickoffSide === 0 ? -26 : 26);
      taker.y = PITCH_H / 2;
      this.ball.x = PITCH_W / 2; this.ball.y = PITCH_H / 2;
      this.ball.owner = taker;
    }
  }

  closestToBall(side) {
    let best = null, bd = Infinity;
    for (const p of this.squads[side].squad) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  nearestOpponent(p) {
    let best = null, bd = Infinity;
    for (const q of this.players) {
      if (q.side === p.side) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = q; }
    }
    return best ? { p: best, d: bd } : null;
  }

  // --- human actions -------------------------------------------------
  shoot(p, tx, ty) {
    if (this.ball.owner !== p) return false;
    const power = 520 + p.shot * 3.4;
    const lift = 120 + this.rng() * 160;
    const spread = (this.rng() - 0.5) * (p.stamina < 40 ? 90 : 46);
    kick(this.ball, p.x, p.y, tx, ty + spread, power, lift);
    this.ball.lastTouch = p;
    this.sprayBurst(p.x, p.y, 6);
    if (this.sounds) this.sounds.kick(1);
    return true;
  }

  pass(p) {
    if (this.ball.owner !== p) return false;
    // Best teammate: most forward, in space.
    let best = null, bs = -Infinity;
    for (const q of this.squads[p.side].squad) {
      if (q === p || q.role === 'GK') continue;
      const fwd = p.side === 0 ? q.x - p.x : p.x - q.x;
      const foe = this.nearestOpponent(q);
      const score = fwd * 1.4 + (foe ? foe.d : 200) - Math.hypot(q.x - p.x, q.y - p.y) * 0.4;
      if (score > bs) { bs = score; best = q; }
    }
    if (!best) return false;
    const d = Math.hypot(best.x - p.x, best.y - p.y);
    kick(this.ball, p.x, p.y, best.x, best.y, Math.min(560, 260 + d * 1.1), 0);
    this.ball.lastTouch = p;
    if (this.sounds) this.sounds.pass();
    return true;
  }

  skillMove(p) {
    if (this.ball.owner !== p || p.skillTimer > 0) return false;
    p.skillTimer = 0.9; // step-over burst: a short speed surge + swerve
    p.stamina = Math.max(0, p.stamina - 6);
    return true;
  }

  // Swap the most tired outfield player for a fresh substitute.
  substitute(side) {
    if (this.subsUsed[side] >= 2) return null;
    const squad = this.squads[side];
    if (squad.bench.length === 0) return null;
    let tired = null, ts = Infinity;
    for (const p of squad.squad) {
      if (p.role === 'GK') continue;
      if (p.stamina < ts) { ts = p.stamina; tired = p; }
    }
    if (!tired || tired.stamina > 55) return null; // nobody tired enough
    const sub = squad.bench.shift();
    const idx = squad.squad.indexOf(tired);
    sub.x = tired.x; sub.y = tired.y; sub.homeX = tired.homeX; sub.homeY = tired.homeY;
    sub.onBench = false;
    squad.squad[idx] = sub;
    this.players = [...this.squads[0].squad, ...this.squads[1].squad];
    if (this.ball.owner === tired) this.ball.owner = sub;
    this.subsUsed[side]++;
    const team = side === 0 ? this.homeTeam : this.awayTeam;
    const entry = { team: team.name, off: tired.name, on: sub.name, minute: this.clockMinute() };
    this.subLog.push(entry);
    this.announce(`${sub.name} ON — ${tired.name} OFF (${team.short})`);
    if (this.sounds) this.sounds.sub();
    return entry;
  }

  // --- flow -----------------------------------------------------------
  announce(text) {
    this.message = text;
    this.messageTimer = 3;
  }

  clockMinute() {
    return Math.min(90, Math.floor((this.clock / MATCH_SECONDS) * 90) + 1);
  }

  clockText() {
    const total = Math.min(90, (this.clock / MATCH_SECONDS) * 90);
    const m = Math.floor(total);
    const s = Math.floor((total % 1) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  startShootout() {
    this.phase = 'shootout';
    this.shootout = {
      round: 1, kicks: [0, 0], taken: [0, 0], turn: 0,
      taker: null, keeper: null, aiming: false, result: null, done: false,
      suddenDeath: false, log: [],
    };
    this.setupShootoutKick();
    this.announce('PENALTY SHOOTOUT — sudden death after five rounds');
  }

  setupShootoutKick() {
    const s = this.shootout;
    const attSide = s.turn;
    const defSide = 1 - attSide;
    const attTeam = attSide === 0 ? this.homeTeam : this.awayTeam;
    const takerBase = attTeam.players[1 + (s.kicks[attSide] % 4)];
    const keeperBase = (defSide === 0 ? this.homeTeam : this.awayTeam).players[0];
    this.placePlayers(false);
    const taker = this.squads[attSide].squad.find((p) => p.name === takerBase.name) || this.squads[attSide].squad[4];
    const keeper = this.squads[defSide].squad[0];
    taker.x = PITCH_W / 2; taker.y = PITCH_H / 2 + 190;
    keeper.x = defSide === 0 ? 40 : PITCH_W - 40; keeper.y = PITCH_H / 2;
    keeper.diving = 0;
    this.ball.x = PITCH_W / 2; this.ball.y = PITCH_H / 2 + 120;
    this.ball.z = 0; this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
    this.ball.owner = taker;
    s.taker = taker; s.keeper = keeper; s.aiming = true; s.result = null;
    s.aimX = (this.rng() - 0.5) * 110; // keeper mind-game shuffle target
    this.phaseTimer = 0;
  }

  // Take the shootout kick toward a spot in the goal mouth (-1..1 across).
  shootoutKick(aim) {
    const s = this.shootout;
    if (!s || !s.aiming) return null;
    s.aiming = false;
    const attSide = s.turn;
    const goalX = attSide === 0 ? PITCH_W - 18 : 18;
    const cy = PITCH_H / 2;
    const targetY = cy + aim * (GOAL_HALF - 12);
    // Keeper mind games: the keeper commits early to a side, sometimes wrong.
    const keeperGuess = this.rng() < 0.55 ? Math.sign(aim || 1) : -Math.sign(aim || 1);
    const keeperReads = Math.abs(keeperGuess - Math.sign(aim || 1)) < 0.1;
    const taker = s.taker;
    const quality = 0.55 + taker.shot / 220;
    const scored = !keeperReads || this.rng() < quality * 0.55;
    const power = 640;
    kick(this.ball, taker.x, taker.y, goalX, targetY, power, 90 + this.rng() * 90);
    s.keeper.diving = 0.5;
    s.keeper.diveY = cy + keeperGuess * (GOAL_HALF + 20);
    s.keeper.y = s.keeper.diveY;
    s.result = scored ? 'GOAL' : 'SAVED';
    s.taken[attSide]++;
    if (scored) s.kicks[attSide]++;
    s.log.push({ round: s.round, team: attSide === 0 ? this.homeTeam.short : this.awayTeam.short, result: s.result });
    if (scored) { if (this.sounds) this.sounds.cheer(); this.shake = 6; }
    else if (this.sounds) this.sounds.groan();
    this.phaseTimer = 1.4;
    return s.result;
  }

  shootoutAdvance() {
    const s = this.shootout;
    s.turn = 1 - s.turn;
    if (s.turn === 0) s.round++;
    const a = s.kicks[0], b = s.kicks[1];
    const ta = s.taken[0], tb = s.taken[1];
    // Decided early? Or sudden death after five rounds each.
    if (s.round > 5 || (s.round <= 5 && ta === 5 && tb === 5)) {
      if (a !== b) { s.done = true; return; }
      s.suddenDeath = true;
    } else if (s.round <= 5) {
      const remA = 5 - ta, remB = 5 - tb;
      if (a > b + remB || b > a + remA) { s.done = true; return; }
    }
    if (s.suddenDeath && ta === tb && ta >= 5) {
      if (a !== b) { s.done = true; return; }
    }
    this.setupShootoutKick();
  }

  shootoutWinner() {
    if (!this.shootout || !this.shootout.done) return null;
    return this.shootout.kicks[0] > this.shootout.kicks[1] ? 0 : 1;
  }

  onKeeperSave(keeper) {
    this.sprayBurst(this.ball.x, this.ball.y, 8);
    if (this.sounds) this.sounds.groan();
  }

  sprayBurst(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.spray.push({ x, y, vx: (this.rng() - 0.5) * 160, vy: -40 - this.rng() * 120, life: 0.5 + this.rng() * 0.4, max: 0.9 });
    }
  }

  goalScored(side) {
    this.score[side]++;
    const scorer = this.ball.lastTouch;
    const team = side === 0 ? this.homeTeam : this.awayTeam;
    const text = scorer ? `GOAL! ${scorer.name} (${team.short})` : `GOAL! ${team.short}`;
    this.events.push({ time: this.clock, type: 'goal', text, scorer: scorer ? scorer.name : team.short, side });
    this.announce(this.extraTime ? `GOLDEN GOAL! ${text}` : text);
    this.phase = 'goal';
    this.phaseTimer = 2.2;
    this.celebration = 2.2;
    this.shake = 8;
    if (this.sounds) { this.sounds.cheer(); this.sounds.horn(); this.sounds.chantSwell(); }
    this.onGoal(side, scorer);
    this.kickoffSide = 1 - side;
  }

  update(dt, input, t) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    if (this.celebration > 0) this.celebration -= dt;
    // Rain drops recycle.
    if (this.weather === 'rain') {
      while (this.rainDrops.length < 130) {
        this.rainDrops.push({ x: this.rng() * PITCH_W, y: -this.rng() * 200, v: 520 + this.rng() * 260 });
      }
      for (const d of this.rainDrops) { d.y += d.v * dt; d.x += 60 * dt; if (d.y > PITCH_H) { d.y = -20; d.x = this.rng() * PITCH_W; } }
    }
    for (const s of this.spray) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; }
    this.spray = this.spray.filter((s) => s.life > 0);

    if (this.phase === 'shootout') {
      this.phaseTimer -= dt;
      const s = this.shootout;
      if (!s.aiming && this.phaseTimer <= 0 && !s.done) this.shootoutAdvance();
      if (s.done && this.phaseTimer <= 0) this.phase = 'fulltime';
      stepBall(this.ball, dt, this.weather);
      return;
    }
    if (this.phase === 'fulltime') return;
    if (this.phase === 'goal' || this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === 'goal') {
          if (this.extraTime) {
            // Golden goal: the match ends right here.
            this.phase = 'fulltime';
            if (this.sounds) this.sounds.whistle(true);
            return;
          }
          this.placePlayers(true);
          this.resetBall(true);
          this.phase = 'kickoff'; this.phaseTimer = 0.8;
        } else {
          this.phase = 'play';
          this.ball.owner = this.squads[this.kickoffSide].squad[4];
          this.announce(this.extraTime ? 'GOLDEN GOAL — next goal wins!' : 'Play!');
        }
      }
      return;
    }

    // --- play ---
    this.clock += dt;
    // AI subs: the away side swaps a tired player after the hour mark.
    if (!this.autopilot && this.clock > 60 && this.subsUsed[1] < 1) {
      const away = this.squads[1];
      if (away.squad.some((p) => p.role !== 'GK' && p.stamina < 45)) this.substitute(1);
    }
    if (this.autopilot && this.clock > 60 && this.subsUsed[0] < 1) this.substitute(0);

    // Human control: nearest outfield player to the ball on the human side.
    let human = null;
    if (!this.autopilot) {
      human = this.closestToBall(this.playerSide);
      this.controlled = human;
      if (human && this.ball.owner === human) {
        const sp = effectiveSpeed(human) * (input.sprint ? 1.22 : 0.85) * (human.skillTimer > 0 ? 1.35 : 1);
        let mx = input.x, my = input.y;
        const m = Math.hypot(mx, my);
        if (m > 0.01) {
          human.x += (mx / m) * sp * dt;
          human.y += (my / m) * sp * dt;
        }
        if (input.sprint) human.stamina = Math.max(0, human.stamina - dt * 10);
        if (input.shoot) { this.shoot(human, input.aimX, input.aimY); input.shoot = false; }
        if (input.pass) { this.pass(human); input.pass = false; }
        if (input.skill) { this.skillMove(human); input.skill = false; }
        if (input.sub) { this.substitute(this.playerSide); input.sub = false; }
        human.x = Math.max(24, Math.min(PITCH_W - 24, human.x));
        human.y = Math.max(24, Math.min(PITCH_H - 24, human.y));
        if (human.skillTimer > 0) human.skillTimer -= dt;
      } else if (human) {
        // Off the ball: drift toward the ball to press.
        const d = Math.hypot(this.ball.x - human.x, this.ball.y - human.y);
        if (d > 30) {
          const sp = effectiveSpeed(human) * 0.9;
          human.x += ((this.ball.x - human.x) / d) * sp * dt;
          human.y += ((this.ball.y - human.y) / d) * sp * dt;
        }
        if (input.sub) { this.substitute(this.playerSide); input.sub = false; }
      }
    }

    // AI for everyone else.
    for (const p of this.players) {
      if (p === human) continue;
      if (p.role === 'GK') aiKeeper(p, this, dt, this.rng, t);
      else aiOutfield(p, this, dt, this.rng);
      if (p.skillTimer > 0) p.skillTimer -= dt;
    }

    // Ball carrier dribble: the ball sticks to its owner.
    if (this.ball.owner) {
      const o = this.ball.owner;
      this.ball.x = o.x + (o.side === 0 ? 16 : -16);
      this.ball.y = o.y + 8;
      this.ball.z = 0;
    } else {
      const res = stepBall(this.ball, dt, this.weather);
      if (res === 'goal-left') { this.goalScored(1); return; }
      if (res === 'goal-right') { this.goalScored(0); return; }
      if (res === 'post' && this.sounds) this.sounds.post();
      // A loose ball is picked up by the nearest player who reaches it.
      for (const p of this.players) {
        if (p.role === 'GK' && Math.abs(p.x - this.ball.x) > 120) continue;
        if (Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 20 && this.ball.z < 26) {
          this.ball.owner = p;
          p.hasBall = true;
          break;
        }
      }
    }

    // Half-time whistle and full-time.
    if (!this.extraTime && this.clock >= MATCH_SECONDS) {
      if (this.score[0] === this.score[1] && this.knockout) {
        this.extraTime = true;
        this.goldenGoal = true;
        this.clock = MATCH_SECONDS; // extra time runs on golden goal
        this.announce('FULL TIME — level! GOLDEN GOAL extra time');
        if (this.sounds) this.sounds.whistle(true);
        this.phase = 'kickoff'; this.phaseTimer = 1.0;
        this.placePlayers(true); this.resetBall(true);
      } else if (this.score[0] === this.score[1] && !this.knockout) {
        this.phase = 'fulltime';
        if (this.sounds) this.sounds.whistle(true);
      } else {
        this.phase = 'fulltime';
        if (this.sounds) this.sounds.whistle(true);
      }
      return;
    }
    if (this.extraTime) {
      // Golden goal: the next goal ends it; if none in 30s, shootout.
      if (this.clock > MATCH_SECONDS + 30) {
        this.startShootout();
      }
    }
  }
}
