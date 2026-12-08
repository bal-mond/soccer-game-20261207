// The match engine for Harbour Cup: 5-a-side play with a running clock,
// goals, celebrations, set pieces, stamina, skill moves, three AI tiers,
// slow-motion goals, screen shake, goal particles and a net that ripples.
import { PITCH, makeBall, makePlayer, updateBall, updatePlayer, ballOutStatus, clamp, dist } from './physics.js';
import { formationSpots, decideAiPlayer, keeperSaveOutcome, pickPassTarget, DIFFICULTY } from './ai.js';
import { makeSetPiece, makeShootout, shootoutKickResult } from './setpieces.js';
import { commentaryLine, goalScorerLine } from './commentary.js';
import { makeSquad, teamById } from './teams.js';

export const MATCH_SECONDS = 90;

export class Match {
  constructor(opts) {
    this.rng = opts.rng;
    this.sound = opts.sound;
    this.onEvent = opts.onEvent || (() => {});
    this.home = teamById(opts.homeTeam);
    this.away = teamById(opts.awayTeam);
    this.difficulty = opts.difficulty || 'pro';
    this.timeOfDay = opts.timeOfDay || 'day';
    this.knockout = !!opts.knockout;
    this.stageLabel = opts.stageLabel || 'Friendly';
    this.clock = MATCH_SECONDS;
    this.score = [0, 0];
    this.phase = 'intro';
    this.phaseT = 0;
    this.halftimeDone = false;
    this.slowMo = 0;
    this.shake = 0;
    this.netRipple = 0;
    this.particles = [];
    this.setPiece = null;
    this.shootout = null;
    this.shootoutAim = 0;
    this.keeperAim = 0;
    this.cam = { x: PITCH.w / 2, y: PITCH.h / 2, zoom: 1 };
    this.controlled = 2;
    this.switchT = 0;
    this.foulCount = [0, 0];
    this.shots = [0, 0];
    this.possession = [50, 50];
    this.possessionT = [0, 0];
    this.lastScorer = null;
    this.players = [];
    this.ball = makeBall();
    this.buildSquads();
    this.resetPositions(true);
    this.say('kickoff');
  }

  buildSquads() {
    const homeSquad = makeSquad(this.home, this.rng);
    const awaySquad = makeSquad(this.away, this.rng);
    const homeSpots = formationSpots(0);
    const awaySpots = formationSpots(1);
    this.players = [];
    for (let i = 0; i < 5; i++) {
      this.players.push(makePlayer(0, i, homeSpots[i].x, homeSpots[i].y, homeSquad[i]));
      this.players.push(makePlayer(1, i, awaySpots[i].x, awaySpots[i].y, awaySquad[i]));
    }
  }

  resetPositions(kickoff) {
    const homeSpots = formationSpots(0);
    const awaySpots = formationSpots(1);
    for (const p of this.players) {
      const spots = p.team === 0 ? homeSpots : awaySpots;
      p.x = spots[p.index].x;
      p.y = spots[p.index].y;
      p.vx = 0; p.vy = 0;
      p.facing = p.team === 0 ? 0 : Math.PI;
      p.hasBall = false;
      p.diveT = 0;
    }
    this.ball = makeBall();
    this.ball.lastTouch = null;
    if (kickoff) {
      // The team that conceded kicks off; at the start, the home side does.
      const kicker = this.players.find((p) => p.team === 0 && p.index === 4);
      kicker.x = PITCH.w / 2 - 24;
      kicker.y = PITCH.h / 2;
      this.ball.x = PITCH.w / 2;
      this.ball.y = PITCH.h / 2;
    }
    this.controlled = 2;
  }

  say(event, extra) {
    const line = event === 'goal-scorer' ? goalScorerLine(extra.name, extra.team, this.rng) : commentaryLine(event, this.rng);
    this.onEvent('commentary', line);
  }

  teamPlayers(team) {
    return this.players.filter((p) => p.team === team);
  }

  ballOwner() {
    return this.players.find((p) => p.hasBall) || null;
  }

  nearestToBall(team, excludeGk) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.teamPlayers(team)) {
      if (excludeGk && p.role === 'GK') continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // ---- actions -----------------------------------------------------------
  playerAction(action) {
    if (this.phase === 'shootout') { this.shootoutAction(action); return; }
    if (this.phase !== 'play' && this.phase !== 'setpiece') return;
    if (this.phase === 'setpiece') {
      if (this.setPiece && this.setPiece.attackingTeam === 0) this.takeSetPiece(action);
      return;
    }
    const me = this.teamPlayers(0)[this.controlled];
    if (!me) return;
    if (me.hasBall) {
      if (action === 'shoot') this.shoot(me, false);
      else if (action === 'chip') this.shoot(me, true);
      else if (action === 'pass') this.pass(me, false);
      else if (action === 'through') this.pass(me, true);
    } else if (action === 'shoot') {
      this.tackle(me);
    }
  }

  shoot(p, chip) {
    const goalX = p.team === 0 ? PITCH.w : 0;
    const goalY = PITCH.h / 2 + this.rng.range(-70, 70);
    const d = dist(p.x, p.y, goalX, goalY);
    const power = clamp(560 + (420 - Math.min(d, 420)) * 0.9, 520, 980);
    const angle = Math.atan2(goalY - p.y, goalX - p.x);
    const err = (this.rng.next() - 0.5) * 0.12;
    this.ball.vx = Math.cos(angle + err) * power;
    this.ball.vy = Math.sin(angle + err) * power;
    this.ball.vz = chip ? 260 : 60;
    this.ball.lastTouch = p.team;
    p.hasBall = false;
    this.shots[p.team]++;
    this.sound.kick(chip ? 0.7 : 1);
    this.onEvent('kick', { team: p.team, chip });
  }

  pass(p, through) {
    const mates = this.teamPlayers(p.team);
    const target = pickPassTarget(p, mates, this.ball, this.rng);
    if (!target) return;
    const dir = p.team === 0 ? 1 : -1;
    let tx = target.x;
    let ty = target.y;
    if (through) {
      tx = clamp(target.x + dir * 130, 40, PITCH.w - 40);
      ty = clamp(target.y + (target.y - PITCH.h / 2) * 0.3, 50, PITCH.h - 50);
      this.say('skill');
    }
    const d = dist(p.x, p.y, tx, ty);
    const speed = clamp(d * 2.4, 380, 760);
    const angle = Math.atan2(ty - p.y, tx - p.x);
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
    this.ball.vz = through ? 30 : 0;
    this.ball.lastTouch = p.team;
    p.hasBall = false;
    this.sound.pass();
    this.onEvent('pass', { team: p.team, through });
  }

  tackle(p) {
    if (p.tackleCooldown > 0) return;
    p.tackleCooldown = 0.9;
    const owner = this.ballOwner();
    if (!owner || owner.team === p.team) return;
    if (dist(p.x, p.y, owner.x, owner.y) > 40) return;
    const roll = this.rng.next();
    if (roll < 0.12) {
      // Foul — a free kick for the other side.
      this.foulCount[p.team]++;
      this.startSetPiece('freekick', owner.team);
      this.say('freekick');
      this.sound.whistle(1);
    } else if (roll < 0.78) {
      owner.hasBall = false;
      p.hasBall = true;
      this.ball.x = p.x + Math.cos(p.facing) * 18;
      this.ball.y = p.y + Math.sin(p.facing) * 18;
      this.ball.vx = 0; this.ball.vy = 0;
      this.onEvent('tackle', { team: p.team });
    }
  }

  takeSetPiece(action) {
    const sp = this.setPiece;
    if (!sp || sp.taken) return;
    const taker = this.teamPlayers(sp.attackingTeam).find((p) => p.index === 2) || this.teamPlayers(sp.attackingTeam)[1];
    if (!taker) return;
    sp.taken = true;
    const dir = sp.attackingTeam === 0 ? 1 : -1;
    if (sp.kind === 'corner' || sp.kind === 'freekick') {
      const shootDirect = action === 'shoot' || action === 'chip';
      const tx = shootDirect ? (sp.attackingTeam === 0 ? PITCH.w : 0) : sp.target.x;
      const ty = shootDirect ? PITCH.h / 2 + this.rng.range(-60, 60) : sp.target.y;
      const d = dist(this.ball.x, this.ball.y, tx, ty);
      const speed = clamp(d * 2.2, 420, 820);
      const angle = Math.atan2(ty - this.ball.y, tx - this.ball.x);
      this.ball.vx = Math.cos(angle) * speed;
      this.ball.vy = Math.sin(angle) * speed;
      this.ball.vz = sp.kind === 'corner' ? 200 : (action === 'chip' ? 240 : 40);
      this.ball.lastTouch = sp.attackingTeam;
      if (shootDirect) this.shots[sp.attackingTeam]++;
      this.sound.kick(0.9);
    } else if (sp.kind === 'goalkick') {
      this.ball.vx = dir * 640;
      this.ball.vy = this.rng.range(-120, 120);
      this.ball.vz = 60;
      this.ball.lastTouch = sp.attackingTeam;
      this.sound.kick(0.8);
    } else if (sp.kind === 'penalty') {
      this.penaltyKick(sp.attackingTeam, this.shootoutAim);
      return;
    }
    this.phase = 'play';
    this.setPiece = null;
  }

  penaltyKick(team, aimY) {
    const goalX = team === 0 ? PITCH.w : 0;
    const goalY = PITCH.h / 2 + aimY * 78;
    const d = dist(this.ball.x, this.ball.y, goalX, goalY);
    const angle = Math.atan2(goalY - this.ball.y, goalX - this.ball.x);
    this.ball.vx = Math.cos(angle) * 880;
    this.ball.vy = Math.sin(angle) * 880;
    this.ball.vz = 30;
    this.ball.lastTouch = team;
    this.sound.kick(1);
    this.phase = 'play';
    this.setPiece = null;
  }

  startSetPiece(kind, attackingTeam) {
    const defending = attackingTeam === 0 ? 1 : 0;
    this.setPiece = makeSetPiece(kind, attackingTeam, defending, this.ball, this.players, this.rng);
    this.phase = 'setpiece';
    this.phaseT = 0;
    if (kind === 'corner') this.say('corner');
    if (kind === 'penalty') this.say('penalty');
  }

  // ---- goals -------------------------------------------------------------
  goalScored(team) {
    this.score[team]++;
    this.phase = 'goal';
    this.phaseT = 0;
    this.slowMo = 1.1;
    this.shake = 14;
    this.netRipple = 1;
    this.spawnGoalBurst(team);
    const scorer = this.lastScorer || this.teamPlayers(team)[4];
    if (scorer) scorer.celebrate = 2.4;
    this.sound.goalCheer();
    this.say('goal-scorer', { name: scorer ? scorer.name : 'The striker', team: team === 0 ? this.home.short : this.away.short });
    this.onEvent('goal', { team, score: [...this.score] });
  }

  spawnGoalBurst(team) {
    const gx = team === 0 ? PITCH.w - 20 : 20;
    const gy = PITCH.h / 2;
    const colours = ['#ffd60a', '#ffffff', '#ff5d8f', '#4cc9f0', '#80ed99'];
    for (let i = 0; i < 90; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const sp = this.rng.range(60, 420);
      this.particles.push({
        x: gx, y: gy, z: this.rng.range(0, 60),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: this.rng.range(40, 260),
        life: this.rng.range(0.7, 1.6), maxLife: 1.6,
        color: colours[i % colours.length], size: this.rng.range(2, 6),
      });
    }
  }

  // ---- shootout ----------------------------------------------------------
  beginShootout() {
    this.shootout = makeShootout(0, this.rng);
    this.phase = 'shootout';
    this.phaseT = 0;
    this.shootoutAim = 0;
    this.say('shootout');
    this.sound.whistle(2);
    this.setupShootoutKick();
  }

  setupShootoutKick() {
    const s = this.shootout;
    if (!s || s.phase === 'done') return;
    const isPlayer = s.phase === 'player-kick';
    const attacking = isPlayer ? 0 : 1;
    this.startSetPiece('penalty', attacking);
    this.phase = 'shootout';
    this.phaseT = 0;
  }

  shootoutAction(action) {
    const s = this.shootout;
    if (!s || s.phase === 'done') return;
    if (s.phase === 'player-kick') {
      if (action === 'up') this.shootoutAim = clamp(this.shootoutAim - 0.5, -1, 1);
      else if (action === 'down') this.shootoutAim = clamp(this.shootoutAim + 0.5, -1, 1);
      else if (action === 'shoot' || action === 'pass') {
        // Keeper dives by tier: Legend reads the aim better.
        const cfg = DIFFICULTY[this.difficulty];
        const keeperDive = this.rng.next() < cfg.keeperDive ? (this.rng.next() < 0.5 ? -1 : 1) * this.rng.range(0.5, 1) : 0;
        const scored = Math.abs(keeperDive - this.shootoutAim) > 0.45 || this.rng.next() < 0.12;
        this.penaltyKick(0, this.shootoutAim);
        shootoutKickResult(s, scored, true);
        this.onEvent('shootout-kick', { scored, by: 'player', score: [s.playerScored, s.oppScored] });
        if (scored) { this.sound.goalCheer(); } else { this.sound.save(); }
        this.phaseT = 0;
        this.phase = 'shootout-wait';
        this.shootoutAim = 0;
      }
    } else if (s.phase === 'opp-kick') {
      if (action === 'up') this.keeperAim = clamp(this.keeperAim - 0.5, -1, 1);
      else if (action === 'down') this.keeperAim = clamp(this.keeperAim + 0.5, -1, 1);
      else if (action === 'shoot' || action === 'pass') {
        const shooterAim = (this.rng.next() * 2 - 1) * 0.9;
        const scored = Math.abs(this.keeperAim - shooterAim) > 0.5;
        this.penaltyKick(1, shooterAim);
        shootoutKickResult(s, scored, false);
        this.onEvent('shootout-kick', { scored, by: 'opp', score: [s.playerScored, s.oppScored] });
        if (scored) { this.sound.goalCheer(); } else { this.sound.save(); }
        this.phaseT = 0;
        this.phase = 'shootout-wait';
        this.keeperAim = 0;
      }
    }
  }

  // ---- main update -------------------------------------------------------
  update(rawDt, keys, pressed) {
    const dt = rawDt * (this.slowMo > 0 ? 0.35 : 1);
    if (this.slowMo > 0) this.slowMo -= rawDt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 22);
    if (this.netRipple > 0) this.netRipple = Math.max(0, this.netRipple - rawDt * 0.5);
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vz -= 500 * dt;
      if (pt.z < 0) { pt.z = 0; pt.vz = 0; }
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    this.updateCamera(dt);

    if (this.phase === 'intro') {
      this.phaseT += rawDt;
      if (this.phaseT > 2.2) { this.phase = 'play'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'goal') {
      this.phaseT += rawDt;
      updateBall(this.ball, dt * 0.3);
      for (const p of this.players) {
        if (p.celebrate > 0) {
          p.x += Math.sin(this.phaseT * 10 + p.index) * 20 * dt;
        }
      }
      if (this.phaseT > 2.4) {
        this.resetPositions(false);
        this.phase = 'play';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'halftime' || this.phase === 'fulltime' || this.phase === 'shootout-end') {
      this.phaseT += rawDt;
      if (this.phase === 'halftime' && this.phaseT > 2.6) {
        this.resetPositions(false);
        this.phase = 'play';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'shootout-wait') {
      this.phaseT += rawDt;
      updateBall(this.ball, dt);
      if (this.phaseT > 1.4) {
        if (this.shootout.phase === 'done') {
          this.phase = 'shootout-end';
          this.phaseT = 0;
          this.onEvent('shootout-done', { winner: this.shootout.winner, score: [this.shootout.playerScored, this.shootout.oppScored] });
        } else {
          this.setupShootoutKick();
        }
      }
      return;
    }
    if (this.phase === 'setpiece') {
      this.phaseT += rawDt;
      const sp = this.setPiece;
      if (sp && sp.attackingTeam === 1 && this.phaseT > 1.1 && !sp.taken) {
        // AI taker: corners cross in, free kicks shoot or pass, penalties aim.
        const act = sp.kind === 'freekick' && this.rng.next() < 0.5 ? 'shoot' : 'pass';
        this.takeSetPiece(act);
      }
      if (sp && sp.kind === 'penalty' && sp.attackingTeam === 1 && this.phaseT > 1.1 && !sp.taken) {
        this.shootoutAim = (this.rng.next() * 2 - 1) * 0.8;
        this.takeSetPiece('shoot');
      }
      return;
    }
    if (this.phase !== 'play' && this.phase !== 'shootout') return;

    // Clock runs during open play.
    if (this.phase === 'play') {
      const prevClock = this.clock;
      this.clock -= rawDt;
      if (!this.halftimeDone && prevClock > MATCH_SECONDS / 2 && this.clock <= MATCH_SECONDS / 2) {
        this.halftimeDone = true;
        this.phase = 'halftime';
        this.phaseT = 0;
        this.say('halftime');
        this.sound.whistle(1);
        return;
      }
      if (this.clock <= 0) {
        this.clock = 0;
        this.phase = 'fulltime';
        this.phaseT = 0;
        this.say('fulltime');
        this.sound.whistle(3);
        this.onEvent('fulltime', { score: [...this.score] });
        return;
      }
    }

    // During a shootout only the ball moves; players hold their spots.
    if (this.phase === 'shootout') {
      updateBall(this.ball, dt);
      return;
    }

    // Possession: the ball sticks to a nearby player when it is slow and low.
    const owner = this.ballOwner();
    if (!owner && this.ball.z < 40 && Math.hypot(this.ball.vx, this.ball.vy) < 320) {
      for (const p of this.players) {
        if (dist(p.x, p.y, this.ball.x, this.ball.y) < 26) {
          p.hasBall = true;
          this.ball.lastTouch = p.team;
          this.lastScorer = p;
          break;
        }
      }
    }
    const ballOwner = this.ballOwner();
    if (ballOwner) {
      this.ball.x = ballOwner.x + Math.cos(ballOwner.facing) * 20;
      this.ball.y = ballOwner.y + Math.sin(ballOwner.facing) * 20;
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.possessionT[ballOwner.team] += rawDt;
    }

    // Player control: move the controlled outfield player.
    this.switchT -= rawDt;
    if (this.switchT <= 0) {
      this.switchT = 0.4;
      const near = this.nearestToBall(0, true);
      if (near && !ballOwner) this.controlled = near.index;
      else if (near && ballOwner && ballOwner.team === 1) this.controlled = near.index;
    }
    const me = this.teamPlayers(0)[this.controlled];
    if (me) {
      me.sprinting = !!keys.sprint && me.stamina > 2;
      let mx = 0;
      let my = 0;
      if (keys.up) my -= 1;
      if (keys.down) my += 1;
      if (keys.left) mx -= 1;
      if (keys.right) mx += 1;
      if (mx || my) {
        const len = Math.hypot(mx, my);
        updatePlayer(me, me.x + (mx / len) * 90, me.y + (my / len) * 90, dt, 235);
      } else {
        updatePlayer(me, me.x, me.y, dt, 235);
      }
      if (me.hasBall) {
        me.facing = Math.atan2((keys.down ? 1 : 0) - (keys.up ? 1 : 0), (keys.right ? 1 : 0) - (keys.left ? 1 : 0)) || me.facing;
        if (!mx && !my) me.facing = me.team === 0 ? 0 : Math.PI;
      }
    }
    for (const a of pressed) this.playerAction(a);

    // AI for everyone else.
    for (const p of this.players) {
      if (p.team === 0 && p.index === this.controlled) continue;
      const decision = decideAiPlayer(p, this.ball, this.teamPlayers(p.team), this.teamPlayers(p.team === 0 ? 1 : 0), this.difficulty, this.rng, p.hasBall);
      const speed = 235 * DIFFICULTY[this.difficulty].speed;
      if (decision.dive) {
        p.diveT = 0.5;
        p.diveX = decision.x - p.x;
        p.diveY = decision.y - p.y;
      }
      updatePlayer(p, decision.x, decision.y, dt, speed);
      if (decision.action && p.hasBall) {
        if (decision.action === 'shoot') this.shoot(p, false);
        else if (decision.action === 'chip') this.shoot(p, true);
        else if (decision.action === 'pass') this.pass(p, false);
        else if (decision.action === 'through') this.pass(p, true);
      }
    }

    updateBall(this.ball, dt);

    // Keeper dive animation moves the keeper toward the dive point.
    for (const p of this.players) {
      if (p.role === 'GK' && p.diveT > 0) {
        p.x += p.diveX * dt * 2;
        p.y += p.diveY * dt * 2;
      }
    }

    // Out of play / goals.
    const status = ballOutStatus(this.ball);
    if (status) this.handleOutOfPlay(status);
    const total = this.possessionT[0] + this.possessionT[1];
    if (total > 0) {
      this.possession = [Math.round((this.possessionT[0] / total) * 100), Math.round((this.possessionT[1] / total) * 100)];
    }
  }

  handleOutOfPlay(status) {
    const ball = this.ball;
    const last = ball.lastTouch === null ? 0 : ball.lastTouch;
    if (status === 'goal-left' || status === 'goal-right') {
      // High ball over the bar is not a goal.
      if (ball.z >= 90) {
        this.startSetPiece('goalkick', status === 'goal-left' ? 1 : 0);
        return;
      }
      const scoringTeam = status === 'goal-left' ? 1 : 0;
      const defendingKeeper = this.teamPlayers(scoringTeam === 0 ? 1 : 0).find((p) => p.role === 'GK');
      const outcome = keeperSaveOutcome(this.difficulty, Math.hypot(ball.vx, ball.vy), ball.y, defendingKeeper ? defendingKeeper.y : PITCH.h / 2, this.rng);
      if (outcome === 'goal') {
        this.goalScored(scoringTeam);
        return;
      }
      // Save or parry: the keeper gets a touch and the ball stays in play.
      this.say('save');
      this.sound.save();
      if (defendingKeeper) {
        defendingKeeper.diveT = 0.6;
        defendingKeeper.diveX = 0;
        defendingKeeper.diveY = ball.y - defendingKeeper.y;
        defendingKeeper.y = clamp(ball.y, (PITCH.h - PITCH.goalW) / 2, (PITCH.h + PITCH.goalW) / 2);
      }
      ball.x = status === 'goal-left' ? 30 : PITCH.w - 30;
      ball.vx = (status === 'goal-left' ? 1 : -1) * (outcome === 'parry' ? 420 : 180);
      ball.vy = (this.rng.next() - 0.5) * (outcome === 'parry' ? 700 : 240);
      ball.vz = 20;
      ball.lastTouch = defendingKeeper ? defendingKeeper.team : last;
      return;
    }
    if (status === 'goal-kick-left' || status === 'goal-kick-right') {
      const defending = status === 'goal-kick-left' ? 0 : 1;
      this.startSetPiece('goalkick', defending);
      return;
    }
    if (status === 'throw-top' || status === 'throw-bottom') {
      // Quick throw-in: the team that did not touch it last takes it.
      const throwing = last === 0 ? 1 : 0;
      ball.x = clamp(ball.x, 40, PITCH.w - 40);
      ball.y = status === 'throw-top' ? 20 : PITCH.h - 20;
      ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
      const taker = this.nearestToBall(throwing, true);
      if (taker) {
        taker.x = ball.x;
        taker.y = ball.y + (status === 'throw-top' ? 26 : -26);
        taker.hasBall = true;
      }
      ball.lastTouch = throwing;
      this.phase = 'play';
      return;
    }
  }

  updateCamera(dt) {
    const attacking = this.ball.x > PITCH.w * 0.62 || this.ball.x < PITCH.w * 0.38;
    const targetZoom = attacking ? 1.18 : 1.0;
    const tx = clamp(this.ball.x, PITCH.w * 0.32, PITCH.w * 0.68);
    const ty = clamp(this.ball.y, PITCH.h * 0.35, PITCH.h * 0.65);
    this.cam.zoom += (targetZoom - this.cam.zoom) * Math.min(1, dt * 1.2);
    this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 2);
    this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 2);
  }

  clockText() {
    // The scoreboard clock counts down from 01:30 to 00:00.
    const total = Math.max(0, Math.ceil(this.clock));
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  scoreText() {
    return `${this.score[0]} - ${this.score[1]}`;
  }
}
