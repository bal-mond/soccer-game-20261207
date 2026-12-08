// Harbour Cup match engine: physics, AI, tactics, weather, stamina, subs,
// set pieces, VAR drama, shootouts, golden goal, tournament + season state.
import { makeRng, clamp, dist, lerp } from './rng.js';
import { buildSquad, FORMATIONS, MENTALITIES, TEAMS, applyResult } from './teams.js';

export const PITCH = { x: 115, y: 60, w: 1050, h: 680 };
export const GOAL = { y0: 300, y1: 500, depth: 34 }; // goal mouth in pitch coords (y 300..500)

export class Match {
  constructor(opts) {
    this.rng = makeRng(opts.seed || 20261208);
    this.mode = opts.mode || 'kickoff'; // kickoff | street | shootout | season | cup
    this.home = TEAMS[opts.home || 0];
    this.away = TEAMS[opts.away || 1];
    this.formation = opts.formation || '4-4-2';
    this.mentality = opts.mentality || 'Balanced';
    this.difficulty = opts.difficulty || 'Pro'; // Sunday | Pro | Legend
    this.userIsHome = opts.userIsHome !== false;
    this.street = this.mode === 'street';
    this.count = this.street ? 5 : 11;
    this.homeSquad = buildSquad(this.home, this.count, this.rng);
    this.awaySquad = buildSquad(this.away, this.count, this.rng);
    this.subs = this.street ? [] : [this.makeSub(0), this.makeSub(1), this.makeSub(2)];
    this.subsMade = 0;
    this.score = [0, 0];
    this.clock = 0; // seconds elapsed in current half
    this.half = 1;
    this.halfLen = this.street ? 90 : 75; // seconds per half
    this.phase = 'play'; // kickoff | play | goal | var | freekick | corner | throwin | goalkick | shootout | halftime | fulltime | extratime | golden
    this.phaseT = 0;
    this.ball = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0, carrier: null, lastTouch: 0 };
    this.possession = 0;
    this.momentum = 0; // -100 away .. +100 home
    this.crowd = 0.3;
    this.weather = 'clear'; // clear | drizzle | rain
    this.weatherT = 40 + this.rng() * 40;
    this.events = []; // commentary log {min, text}
    this.highlights = []; // {min, scorer, team, trail}
    this.trail = [];
    this.scorers = {};
    this.kickoffTeam = 0;
    this.setPiece = null;
    this.varReview = null;
    this.talk = null;
    this.shootout = null;
    this.goldenGoal = false;
    this.extraTime = false;
    this.result = null; // {home, away, winner}
    this.onEvent = null;
    this.placePlayers(true);
    this.log(`Kick-off at the Harbour — ${this.home.name} vs ${this.away.name}.`);
  }
  makeSub(i) {
    const names = ['Cole Bench', 'Rory Fresh', 'Sam Impact'];
    return { name: names[i], number: 12 + i, role: i === 0 ? 'MF' : 'FW', pace: 78 + i * 4, shot: 74 + i * 3, pass: 72 + i * 2, stamina: 100, x: 0, y: 0, vx: 0, vy: 0, homeX: 0, homeY: 0, hasBall: false, sub: true };
  }
  log(text) {
    const min = this.matchMinute();
    this.events.push({ min, text });
    if (this.events.length > 60) this.events.shift();
    if (this.onEvent) this.onEvent(text);
  }
  matchMinute() {
    const base = this.half === 1 ? 0 : 45;
    return base + Math.floor((this.clock / this.halfLen) * 45);
  }
  clockText() {
    const m = this.matchMinute();
    const s = Math.floor(((this.clock / this.halfLen) * 45 % 1) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  placePlayers(kickoff) {
    const f = FORMATIONS[this.formation];
    const setSide = (squad, flip) => {
      const spots = [f.gk, ...f.df, ...f.mf, ...f.fw].slice(0, squad.length);
      squad.forEach((p, i) => {
        const s = spots[i];
        const fx = flip ? 1 - s[0] : s[0];
        p.homeX = PITCH.x + fx * PITCH.w;
        p.homeY = PITCH.y + s[1] * PITCH.h;
        p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
      });
    };
    setSide(this.homeSquad, false);
    setSide(this.awaySquad, true);
    if (kickoff) {
      const c = this.kickoffTeam === 0 ? this.homeSquad : this.awaySquad;
      c[c.length - 1].x = PITCH.x + PITCH.w / 2 - (this.kickoffTeam === 0 ? 12 : -12);
      c[c.length - 1].y = PITCH.y + PITCH.h / 2;
      c[c.length - 2].x = PITCH.x + PITCH.w / 2 + (this.kickoffTeam === 0 ? 12 : -12);
      c[c.length - 2].y = PITCH.y + PITCH.h / 2;
      this.ball.x = PITCH.x + PITCH.w / 2; this.ball.y = PITCH.y + PITCH.h / 2;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.carrier = null;
    }
  }
  teamPlayers(t) { return t === 0 ? this.homeSquad : this.awaySquad; }
  nearestToBall(t) {
    let best = null; let bd = 1e9;
    for (const p of this.teamPlayers(t)) {
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  controlledPlayer() {
    // The user controls the outfield player of their team nearest the ball.
    const squad = this.teamPlayers(this.userIsHome ? 0 : 1).filter((p) => p.role !== 'GK');
    let best = squad[0]; let bd = 1e9;
    for (const p of squad) { const d = dist(p.x, p.y, this.ball.x, this.ball.y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  ballOwner() {
    if (this.ball.carrier) return this.ball.carrier;
    return null;
  }
  update(dt, input) {
    this.phaseT += dt;
    if (this.phase === 'play') {
      this.clock += dt;
      this.weatherT -= dt;
      if (this.weatherT <= 0) {
        this.weather = this.weather === 'clear' ? 'drizzle' : this.weather === 'drizzle' ? 'rain' : 'clear';
        this.weatherT = 35 + this.rng() * 45;
        this.log(this.weather === 'rain' ? 'Rain sweeps in off the harbour — the pitch turns slick.' : this.weather === 'drizzle' ? 'A light drizzle drifts across the floodlights.' : 'The rain clears — the crowd finds its voice again.');
      }
      this.updatePlayers(dt, input);
      this.updateBall(dt);
      this.checkGoalsAndOuts();
      if (this.clock >= this.halfLen) this.endHalf();
    } else if (this.phase === 'goal') {
      this.updateBall(dt);
      if (this.phaseT > 2.6) {
        if (this.varReview) { this.phase = 'var'; this.phaseT = 0; }
        else this.resumeAfterGoal();
      }
    } else if (this.phase === 'var') {
      if (this.phaseT > 2.4) { this.log('VAR confirms it — the goal stands! The harbour erupts.'); this.varReview = null; this.resumeAfterGoal(); }
    } else if (this.phase === 'corner') {
      // AI takes its own corner after a beat; the user takes theirs with SPACE.
      const userTeam = this.userIsHome ? 0 : 1;
      if (this.setPiece && this.setPiece.team !== userTeam && this.phaseT > 1.2) this.takeCorner();
    } else if (this.phase === 'halftime') {
      if (this.phaseT > 0.5 && this.talk) { /* waiting for main.js to start half 2 */ }
    } else if (this.phase === 'shootout') {
      this.updateShootout(dt);
    }
    // Crowd + momentum drift back toward the middle.
    this.momentum = lerp(this.momentum, 0, dt * 0.02);
    const target = 0.25 + Math.abs(this.momentum) / 220 + (this.phase === 'goal' ? 0.5 : 0);
    this.crowd = lerp(this.crowd, clamp(target, 0, 1), dt * 0.5);
  }
  endHalf() {
    if (this.half === 1) {
      this.half = 2; this.clock = 0;
      this.phase = 'halftime'; this.phaseT = 0;
      this.kickoffTeam = 1 - this.kickoffTeam;
      this.placePlayers(true);
      this.log(`Half-time: ${this.home.short} ${this.score[0]}–${this.score[1]} ${this.away.short}. Pick a team talk.`);
      if (this.onEvent) this.onEvent('HALFTIME');
    } else if (this.extraTime) {
      this.finishMatch();
    } else {
      this.finishMatch();
    }
  }
  startSecondHalf(talk) {
    this.talk = talk;
    if (talk === 'rally') { this.homeSquad.forEach((p) => { p.stamina = Math.min(100, p.stamina + 12); }); this.momentum += 12; this.log('Team talk: RALLY — the gaffer sends them out fired up!'); }
    if (talk === 'calm') { this.homeSquad.forEach((p) => { p.stamina = Math.min(100, p.stamina + 6); }); this.log('Team talk: CALM — keep the ball, pick the moment.'); }
    if (talk === 'tactical') { this.mentality = 'All-Out Attack'; this.log('Team talk: TACTICAL — shape switches to all-out attack.'); }
    this.phase = 'play'; this.phaseT = 0;
    this.log('Second half under way.');
  }
  finishMatch() {
    if (this.score[0] === this.score[1] && this.mode === 'cup') {
      if (!this.extraTime) {
        this.extraTime = true; this.goldenGoal = true; this.half = 1; this.clock = 0;
        this.phase = 'play'; this.phaseT = 0; this.kickoffTeam = 0;
        this.placePlayers(true);
        this.log('Level after 90 minutes — GOLDEN GOAL extra time. Next goal wins the tie!');
        return;
      }
      this.log('Still level after extra time — it goes to a PENALTY SHOOTOUT!');
      this.startShootout(true);
      return;
    }
    this.phase = 'fulltime'; this.phaseT = 0;
    const winner = this.score[0] > this.score[1] ? 0 : this.score[1] > this.score[0] ? 1 : -1;
    this.result = { home: this.score[0], away: this.score[1], winner };
    if (winner === 0) this.log(`Full time — ${this.home.name} win ${this.score[0]}–${this.score[1]}!`);
    else if (winner === 1) this.log(`Full time — ${this.away.name} win ${this.score[1]}–${this.score[0]}.`);
    else this.log(`Full time — honours even, ${this.score[0]}–${this.score[1]}.`);
    if (this.onEvent) this.onEvent('FULLTIME');
  }
  resumeAfterGoal() {
    this.kickoffTeam = 1 - this.kickoffTeam;
    this.placePlayers(true);
    this.phase = 'play'; this.phaseT = 0;
  }
  updatePlayers(dt, input) {
    const ment = MENTALITIES[this.mentality];
    const diffMul = this.difficulty === 'Sunday' ? 0.82 : this.difficulty === 'Legend' ? 1.14 : 1.0;
    const ball = this.ball;
    const carrier = ball.carrier;
    const userTeam = this.userIsHome ? 0 : 1;
    const controlled = this.controlledPlayer();
    for (let t = 0; t < 2; t++) {
      const squad = this.teamPlayers(t);
      const isUser = t === userTeam;
      const attacking = (t === 0 ? 1 : -1);
      for (const p of squad) {
        let tx = p.homeX; let ty = p.homeY; let speed = p.pace * 1.15;
        // Stamina: tired players slow down.
        const stamMul = p.stamina < 30 ? 0.72 : p.stamina < 55 ? 0.88 : 1;
        speed *= stamMul;
        if (p.role === 'GK') {
          const gx = t === 0 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
          tx = gx; ty = clamp(ball.y, GOAL.y0 + 20, GOAL.y1 - 20);
          speed = 150;
        } else if (carrier === p) {
          // Dribbling: user or AI steers.
          if (isUser && p === controlled) {
            const dir = input.dir;
            tx = p.x + dir.x * 60; ty = p.y + dir.y * 60;
            speed = p.pace * 1.35 * stamMul;
            if (input.sprint) speed *= 1.25;
          } else if (!isUser) {
            // AI carrier: drive at goal, pass if crowded, shoot in range.
            const gx = t === 0 ? PITCH.x + PITCH.w : PITCH.x;
            const gy = PITCH.y + PITCH.h / 2;
            const dGoal = dist(p.x, p.y, gx, gy);
            const press = this.nearestToBall(1 - t);
            const pressD = press ? dist(press.x, press.y, p.x, p.y) : 999;
            if (dGoal < 210 && this.rng() < 0.25) this.shoot(p, t);
            else if (pressD < 42 && this.rng() < 0.3) this.passBall(p, t);
            else { tx = p.x + attacking * 90; ty = gy + (p.y - gy) * 0.4; speed = p.pace * 1.3 * stamMul; }
          } else {
            tx = p.x + attacking * 60; ty = p.y; speed = p.pace * 1.2;
          }
        } else if (!carrier || this.nearestToBall(t) === p) {
          // Chase the loose ball.
          tx = ball.x; ty = ball.y; speed = p.pace * 1.45 * stamMul * (isUser ? 1 : diffMul);
        } else {
          // Hold shape, shifted toward the ball and pushed by mentality.
          const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22 * ment.push;
          tx = p.homeX + shift * (t === 0 ? 1 : 1);
          ty = p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.18;
          if (carrier && this.possession === t) { tx += attacking * 46 * ment.push; }
          speed = p.pace * 0.95 * stamMul;
        }
        // User-controlled player follows the stick directly.
        if (isUser && p === controlled && carrier !== p) {
          const dir = input.dir;
          if (dir.x || dir.y) { tx = p.x + dir.x * 80; ty = p.y + dir.y * 80; speed = p.pace * 1.5 * stamMul; }
        }
        const dx = tx - p.x; const dy = ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const step = Math.min(d, speed * dt);
          p.x += (dx / d) * step; p.y += (dy / d) * step;
          p.stamina = Math.max(0, p.stamina - dt * (speed > p.pace * 1.3 ? 0.55 : 0.16));
        } else {
          p.stamina = Math.min(100, p.stamina + dt * 0.5);
        }
        p.x = clamp(p.x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
        p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
      }
    }
    // Ball pickup.
    if (!ball.carrier) {
      for (let t = 0; t < 2; t++) {
        const near = this.nearestToBall(t);
        if (near && dist(near.x, near.y, ball.x, ball.y) < 16 && Math.abs(ball.vx) + Math.abs(ball.vy) < 260) {
          ball.carrier = near; ball.vx = 0; ball.vy = 0;
          this.possession = t;
          break;
        }
      }
    }
    // Carrier dribbles the ball.
    if (ball.carrier) {
      const c = ball.carrier;
      const dirx = c.x - (c.px || c.x); const diry = c.y - (c.py || c.y);
      ball.x = c.x + (Math.abs(dirx) + Math.abs(diry) > 0.1 ? (dirx / Math.hypot(dirx, diry)) * 14 : 10);
      ball.y = c.y + (Math.abs(dirx) + Math.abs(diry) > 0.1 ? (diry / Math.hypot(dirx, diry)) * 14 : 0);
      c.px = c.x; c.py = c.y;
    }
  }
  updateBall(dt) {
    const b = this.ball;
    if (b.carrier) return;
    const friction = this.weather === 'rain' ? 0.55 : this.weather === 'drizzle' ? 0.8 : 1.4;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= Math.max(0, 1 - friction * dt);
    b.vy *= Math.max(0, 1 - friction * dt);
    if (b.z > 0 || b.vz !== 0) {
      b.z += b.vz * dt; b.vz -= 900 * dt;
      if (b.z <= 0) { b.z = 0; b.vz = 0; }
    }
    this.trail.push({ x: b.x, y: b.y, t: this.clock });
    if (this.trail.length > 240) this.trail.shift();
    // Street mode: walls bounce.
    if (this.street) {
      if (b.y < PITCH.y + 8) { b.y = PITCH.y + 8; b.vy = Math.abs(b.vy) * 0.7; }
      if (b.y > PITCH.y + PITCH.h - 8) { b.y = PITCH.y + PITCH.h - 8; b.vy = -Math.abs(b.vy) * 0.7; }
      const inMouth = b.y > GOAL.y0 && b.y < GOAL.y1;
      if (!inMouth && b.x < PITCH.x + 8) { b.x = PITCH.x + 8; b.vx = Math.abs(b.vx) * 0.7; }
      if (!inMouth && b.x > PITCH.x + PITCH.w - 8) { b.x = PITCH.x + PITCH.w - 8; b.vx = -Math.abs(b.vx) * 0.7; }
    }
  }
  passBall(p, t) {
    // Best teammate ahead of the ball, with a lead.
    const mates = this.teamPlayers(t).filter((m) => m !== p && m.role !== 'GK');
    const dir = t === 0 ? 1 : -1;
    mates.sort((a, b) => (b.x * dir - a.x * dir));
    const target = mates.find((m) => (m.x - p.x) * dir > 20) || mates[0];
    if (!target) return;
    const lead = 26;
    const dx = target.x + lead * dir - this.ball.x;
    const dy = target.y - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = clamp(260 + d * 1.1, 300, 620);
    this.kickBall(dx / d * power, dy / d * power, 0);
    this.log(`${p.name} threads it to ${target.name}.`);
    if (this.onEvent) this.onEvent('PASS');
  }
  throughBall(p, t) {
    const mates = this.teamPlayers(t).filter((m) => m !== p && m.role !== 'GK');
    const dir = t === 0 ? 1 : -1;
    mates.sort((a, b) => (b.x * dir - a.x * dir));
    const target = mates[0];
    if (!target) return;
    const dx = target.x + 90 * dir - this.ball.x;
    const dy = target.y - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    this.kickBall(dx / d * 640, dy / d * 640, 0);
    this.log(`${p.name} slips a THROUGH BALL for ${target.name}!`);
    if (this.onEvent) this.onEvent('PASS');
  }
  shoot(p, t, chip) {
    const gx = t === 0 ? PITCH.x + PITCH.w + 6 : PITCH.x - 6;
    const gy = PITCH.y + PITCH.h / 2 + (this.rng() - 0.5) * 150;
    const dx = gx - this.ball.x; const dy = gy - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = clamp(430 + d * 0.9, 480, 880) * (0.9 + p.shot / 400);
    this.kickBall(dx / d * power, dy / d * power, chip ? 260 : (this.rng() < 0.3 ? 120 : 0));
    this.log(chip ? `${p.name} dinks a CHIP over the keeper!` : `${p.name} pulls the trigger!`);
    if (this.onEvent) this.onEvent('SHOOT');
  }
  kickBall(vx, vy, vz) {
    const b = this.ball;
    if (b.carrier) b.lastTouchName = b.carrier.name;
    b.carrier = null; b.vx = vx; b.vy = vy; b.vz = vz || 0;
    if (this.onEvent) this.onEvent('KICK');
  }
  skillMove(p, t) {
    // Step-over / roulette: burst past the nearest marker.
    const opp = this.nearestToBall(1 - t);
    if (!opp) return;
    const dir = t === 0 ? 1 : -1;
    p.x += dir * 26; p.y += (this.rng() - 0.5) * 60;
    this.log(`${p.name} pulls a step-over and skips past ${opp.name}!`);
    this.momentum += t === 0 ? 4 : -4;
    if (this.onEvent) this.onEvent('SKILL');
  }
  checkGoalsAndOuts() {
    const b = this.ball;
    const inMouth = b.y > GOAL.y0 && b.y < GOAL.y1;
    if (b.x > PITCH.x + PITCH.w + 4 && inMouth && !b.carrier) return this.goalScored(0);
    if (b.x < PITCH.x - 4 && inMouth && !b.carrier) return this.goalScored(1);
    // Keeper parry: ball near goal, keeper close and ball fast.
    for (let t = 0; t < 2; t++) {
      const gk = this.teamPlayers(t).find((p) => p.role === 'GK');
      if (gk && !b.carrier && Math.abs(b.vx) > 380 && dist(gk.x, gk.y, b.x, b.y) < 46) {
        const saveChance = 0.45 + (this.difficulty === 'Legend' ? 0.15 : 0);
        if (this.rng() < saveChance) {
          b.vx = -b.vx * 0.45; b.vy = (this.rng() - 0.5) * 420; b.vz = 60;
          this.log(`${gk.name} gets a glove to it — PARRIED away!`);
          if (this.onEvent) this.onEvent('SAVE');
          return;
        }
      }
    }
    // Post rattle.
    if (!b.carrier && Math.abs(b.vx) > 300 && ((b.y > GOAL.y0 - 8 && b.y < GOAL.y0 + 8) || (b.y > GOAL.y1 - 8 && b.y < GOAL.y1 + 8)) && (b.x > PITCH.x + PITCH.w - 14 || b.x < PITCH.x + 14)) {
      b.vx = -b.vx * 0.5; this.log('OFF THE WOODWORK! The post rattles!');
      if (this.onEvent) this.onEvent('POST');
      return;
    }
    // Out of bounds.
    if (this.street) return; // walls keep it in
    if (b.y < PITCH.y || b.y > PITCH.y + PITCH.h) {
      const team = this.possession;
      this.restartThrowIn(1 - team);
    } else if (b.x > PITCH.x + PITCH.w || b.x < PITCH.x) {
      const attackingRight = b.x > PITCH.x + PITCH.w;
      const last = this.possession;
      if ((attackingRight && last === 0) || (!attackingRight && last === 1)) this.restartCorner(last);
      else this.restartGoalKick(attackingRight ? 1 : 0);
    }
  }
  goalScored(t) {
    this.score[t]++;
    const scorer = this.ball.lastTouchName || (t === 0 ? this.homeSquad[this.homeSquad.length - 1].name : this.awaySquad[this.awaySquad.length - 1].name);
    const min = this.matchMinute();
    this.highlights.push({ min, scorer, team: t, trail: [...this.trail] });
    this.scorers[scorer] = (this.scorers[scorer] || 0) + 1;
    this.momentum += t === 0 ? 30 : -30;
    this.phase = 'goal'; this.phaseT = 0;
    this.ball.vx = 0; this.ball.vy = 0;
    const tight = this.rng() < 0.3;
    this.varReview = tight ? { min, scorer } : null;
    this.log(`GOOOAL! ${scorer} scores for ${t === 0 ? this.home.name : this.away.name} — ${this.score[0]}–${this.score[1]}!${tight ? ' The VAR room is checking it…' : ''}`);
    if (this.onEvent) this.onEvent(tight ? 'GOAL_VAR' : 'GOAL');
    if (this.goldenGoal) {
      this.log('GOLDEN GOAL! That wins the tie!');
      this.finishMatch();
    }
  }
  restartThrowIn(t) {
    this.phase = 'play';
    const b = this.ball;
    b.y = clamp(b.y, PITCH.y + 20, PITCH.y + PITCH.h - 20);
    b.x = clamp(b.x, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    b.vx = 0; b.vy = 0; b.carrier = this.nearestToBall(t);
    this.possession = t;
    this.log(`Throw-in to ${t === 0 ? this.home.short : this.away.short}.`);
  }
  restartCorner(t) {
    const b = this.ball;
    const right = t === 0;
    b.x = right ? PITCH.x + PITCH.w - 14 : PITCH.x + 14;
    b.y = this.rng() < 0.5 ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
    b.vx = 0; b.vy = 0; b.carrier = null;
    const taker = this.teamPlayers(t).find((p) => p.role === 'MF') || this.teamPlayers(t)[1];
    taker.x = b.x + (right ? -30 : 30); taker.y = b.y;
    // Crowd the box for the corner.
    for (const p of this.teamPlayers(t)) { if (p.role !== 'GK' && p !== taker) { p.x = PITCH.x + PITCH.w / 2 + (right ? 260 : -260) + this.rng() * 120; p.y = PITCH.y + 200 + this.rng() * 280; } }
    this.phase = 'corner'; this.phaseT = 0; this.setPiece = { type: 'corner', team: t, taker };
    this.log(`Corner for ${t === 0 ? this.home.name : this.away.name} — bodies flood the box.`);
    if (this.onEvent) this.onEvent('CORNER');
  }
  restartGoalKick(t) {
    const b = this.ball;
    const gk = this.teamPlayers(t).find((p) => p.role === 'GK');
    b.x = gk.x + (t === 0 ? 30 : -30); b.y = gk.y; b.vx = 0; b.vy = 0; b.carrier = gk;
    this.possession = t;
    this.log(`Goal kick — ${t === 0 ? this.home.short : this.away.short} build from the back.`);
  }
  takeCorner() {
    if (!this.setPiece) return;
    const { team } = this.setPiece;
    const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const gy = PITCH.y + PITCH.h / 2;
    const dx = gx - this.ball.x; const dy = gy - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    this.kickBall(dx / d * 520, dy / d * 520, 90);
    this.setPiece = null; this.phase = 'play';
    this.log('The corner swings in — heads up!');
  }
  startShootout(homeFirst) {
    this.phase = 'shootout'; this.phaseT = 0;
    this.shootout = { kicks: [], round: 1, turn: 0, score: [0, 0], taken: [0, 0], state: 'aim', aim: 0.5, keeperDive: 0, result: null, done: false };
    this.log('Penalty shootout — five kicks each, sudden death after that.');
    if (this.onEvent) this.onEvent('SHOOTOUT');
  }
  shootoutKick(aim) {
    const s = this.shootout;
    if (!s || s.state !== 'aim' || s.done) return;
    const keeperPick = this.rng();
    const keeperZone = keeperPick < 0.34 ? 0 : keeperPick < 0.67 ? 1 : 2;
    const aimZone = aim < 0.33 ? 0 : aim < 0.67 ? 1 : 2;
    const scored = keeperZone !== aimZone || this.rng() < 0.12;
    const team = s.turn;
    if (scored) s.score[team]++;
    s.taken[team]++;
    s.kicks.push({ team, round: s.round, scored });
    s.state = 'result'; s.result = scored ? 'GOAL' : 'SAVED'; s.keeperDive = keeperZone;
    this.log(scored ? `Shootout: ${team === 0 ? this.home.short : this.away.short} scores! (${s.score[0]}–${s.score[1]})` : `Shootout: SAVED! The keeper guessed right! (${s.score[0]}–${s.score[1]})`);
    if (this.onEvent) this.onEvent(scored ? 'GOAL' : 'SAVE');
    setTimeout(() => {
      if (!s) return;
      s.turn = 1 - s.turn;
      if (s.turn === 0) s.round++;
      const done = (s.taken[0] >= 5 && s.taken[1] >= 5 && s.score[0] !== s.score[1]) || (s.round > 5 && s.score[0] !== s.score[1]);
      if (s.taken[0] >= 5 && s.taken[1] >= 5 && s.score[0] === s.score[1]) { /* sudden death continues */ }
      if (done || (s.round > 5 && s.taken[0] === s.taken[1] && s.score[0] !== s.score[1])) {
        s.done = true;
        const winner = s.score[0] > s.score[1] ? 0 : 1;
        this.result = { home: s.score[0], away: s.score[1], winner, shootout: true };
        this.phase = 'fulltime'; this.phaseT = 0;
        this.log(`Shootout won ${s.score[0]}–${s.score[1]} by ${winner === 0 ? this.home.name : this.away.name}!`);
        if (this.onEvent) this.onEvent('FULLTIME');
      } else {
        s.state = 'aim';
      }
    }, 1400);
  }
  updateShootout(dt) { /* timing handled by setTimeout in shootoutKick */ }
  makeSubstitution() {
    if (this.street || this.subs.length === 0 || this.subsMade >= 3) return false;
    // Swap the most tired outfield player for the freshest sub.
    const squad = this.homeSquad;
    let worst = null; let worstStam = 101;
    for (const p of squad) { if (p.role !== 'GK' && p.stamina < worstStam) { worstStam = p.stamina; worst = p; } }
    if (!worst) return false;
    const sub = this.subs.shift();
    const idx = squad.indexOf(worst);
    sub.x = worst.x; sub.y = worst.y; sub.homeX = worst.homeX; sub.homeY = worst.homeY;
    squad[idx] = sub;
    this.subsMade++;
    this.log(`SUBSTITUTION: ${sub.name} replaces the exhausted ${worst.name} — fresh legs!`);
    if (this.onEvent) this.onEvent('SUB');
    return true;
  }
  // Debug / play-test hooks (also used by ?shot= staging).
  debugGoal(team) {
    this.ball.lastTouchName = this.teamPlayers(team)[this.teamPlayers(team).length - 1].name;
    this.ball.carrier = null;
    this.ball.x = team === 0 ? PITCH.x + PITCH.w + 10 : PITCH.x - 10;
    this.ball.y = PITCH.y + PITCH.h / 2;
    this.ball.vx = team === 0 ? 500 : -500; this.ball.vy = 0;
    this.checkGoalsAndOuts();
  }
  debugScore(team, goals) { for (let i = 0; i < goals; i++) { this.score[team]++; } }
}
