// All drawing for Harbour Cup: striped floodlit pitch, netted goals,
// kit-numbered players with shadows, the ball with its shadow, a crowd
// that swells, rain spray, confetti, and every screen (menu, bracket,
// shootout, highlights, trophy). Canvas 2D only, no images.
import { PITCH_W, PITCH_H, GOAL_HALF } from './physics.js';
import { makeRng } from './rng.js';
import { standings } from './tournament.js';

const W = 1280, H = 720;
const HUD_H = 64;

export const WEATHER_STYLE = {
  day: { sky: '#7ec8f7', stand: '#3b4a5a', pitchA: '#3da33d', pitchB: '#379437', light: 0, label: 'Sunny afternoon' },
  dusk: { sky: '#f2a35e', stand: '#4a3a52', pitchA: '#4a9a3f', pitchB: '#438f3a', light: 0.25, label: 'Golden dusk' },
  rain: { sky: '#5d6d7e', stand: '#37424e', pitchA: '#2f7d33', pitchB: '#2b7230', light: 0.15, label: 'Rain — slick pitch' },
  night: { sky: '#0c1a33', stand: '#1d2b45', pitchA: '#2e8b33', pitchB: '#2a7f2f', light: 1, label: 'Under the floodlights' },
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowdRng = makeRng(20261207);
    this.crowd = [];
    // A fixed crowd: 900 dots across the four stands, seeded once.
    for (let i = 0; i < 900; i++) {
      this.crowd.push({
        x: this.crowdRng() * W, y: this.crowdRng() * 1,
        c: ['#f4f6f8', '#ffd23f', '#e4572e', '#7fc8f8', '#f4841e'][Math.floor(this.crowdRng() * 5)],
        s: 2 + this.crowdRng() * 2.5, wave: this.crowdRng() * Math.PI * 2,
      });
    }
    this.confetti = [];
    this.flags = [];
    for (let i = 0; i < 24; i++) {
      this.flags.push({ x: 60 + i * 52, c: ['#ffd23f', '#e4572e', '#1d6fd1', '#f4f6f8'][i % 4], ph: i * 0.7 });
    }
  }

  // Fit the pitch into the canvas under the HUD, following the ball a little.
  camera(ball, shake) {
    const scale = Math.min((W - 70) / PITCH_W, (H - HUD_H - 60) / PITCH_H);
    const ox = (W - PITCH_W * scale) / 2 + (ball ? (ball.x - PITCH_W / 2) * 0.03 * scale : 0);
    const oy = HUD_H + 18 + (H - HUD_H - PITCH_H * scale) / 2 - 8 + (ball ? (ball.y - PITCH_H / 2) * 0.03 * scale : 0);
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    return { scale, ox: ox + sx, oy: oy + sy };
  }

  toPitch(sx, sy, ball) {
    const c = this.camera(ball, 0);
    return { x: (sx - c.ox) / c.scale, y: (sy - c.oy) / c.scale };
  }

  clear(weather) {
    const st = WEATHER_STYLE[weather] || WEATHER_STYLE.night;
    const g = this.ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, st.sky);
    g.addColorStop(1, '#0a1424');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, W, H);
    return st;
  }

  drawStands(ctx, st, t, excitement) {
    // Four stands: top, bottom, left, right of the pitch area.
    ctx.fillStyle = st.stand;
    ctx.fillRect(28, HUD_H + 2, W - 56, 26);
    ctx.fillRect(28, H - 30, W - 56, 26);
    ctx.fillRect(8, HUD_H + 30, 20, H - HUD_H - 64);
    ctx.fillRect(W - 28, HUD_H + 30, 20, H - HUD_H - 64);
    // Crowd dots, bobbing when the crowd is excited.
    const amp = 1 + excitement * 3;
    for (const d of this.crowd) {
      const bob = Math.sin(t * 6 + d.wave) * amp * (excitement > 0.4 ? 1 : 0.3);
      ctx.fillStyle = d.c;
      ctx.fillRect(34 + (d.x % (W - 68)), HUD_H + 6 + (d.y % 18) + bob, d.s, d.s);
      ctx.fillRect(34 + ((d.x * 1.7) % (W - 68)), H - 26 + (d.y % 18) - bob, d.s, d.s);
    }
    // Flags along the top stand, waving.
    for (const f of this.flags) {
      const wave = Math.sin(t * 3 + f.ph) * 4;
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.moveTo(f.x, HUD_H + 4);
      ctx.lineTo(f.x + 16, HUD_H + 8 + wave);
      ctx.lineTo(f.x, HUD_H + 14);
      ctx.closePath(); ctx.fill();
    }
    // Floodlight glow at night.
    if (st.light > 0.3) {
      const glow = ctx.createRadialGradient(W / 2, 0, 40, W / 2, 0, 520);
      glow.addColorStop(0, 'rgba(255,244,200,0.20)');
      glow.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H * 0.6);
      for (const lx of [90, W - 90]) {
        ctx.fillStyle = '#fff8d6';
        ctx.beginPath(); ctx.arc(lx, 26, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawPitch(ctx, cam, st) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy);
    ctx.scale(cam.scale, cam.scale);
    // Stripes.
    const stripeW = PITCH_W / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? st.pitchA : st.pitchB;
      ctx.fillRect(i * stripeW, 0, stripeW + 1, PITCH_H);
    }
    // Border and markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, PITCH_W, PITCH_H);
    ctx.beginPath(); ctx.moveTo(PITCH_W / 2, 0); ctx.lineTo(PITCH_W / 2, PITCH_H); ctx.stroke();
    ctx.beginPath(); ctx.arc(PITCH_W / 2, PITCH_H / 2, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(PITCH_W / 2, PITCH_H / 2, 4, 0, Math.PI * 2); ctx.fill();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : PITCH_W;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_H / 2 - 190, 150, 380);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_H / 2 - 110, 62, 220);
      ctx.beginPath(); ctx.arc(x0 + dir * 110, PITCH_H / 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x0 + dir * 110, PITCH_H / 2, 70, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3); ctx.stroke();
    }
    ctx.restore();
  }

  drawGoals(ctx, cam) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy);
    ctx.scale(cam.scale, cam.scale);
    for (const side of [0, 1]) {
      const x = side === 0 ? 0 : PITCH_W;
      const dir = side === 0 ? -1 : 1;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x, x + dir * 26), PITCH_H / 2 - GOAL_HALF, 26, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = -GOAL_HALF; i <= GOAL_HALF; i += 13) {
        ctx.beginPath(); ctx.moveTo(Math.min(x, x + dir * 26), PITCH_H / 2 + i); ctx.lineTo(Math.max(x, x + dir * 26), PITCH_H / 2 + i); ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, PITCH_H / 2 - GOAL_HALF); ctx.lineTo(x, PITCH_H / 2 + GOAL_HALF); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, PITCH_H / 2 - GOAL_HALF); ctx.lineTo(x + dir * 26, PITCH_H / 2 - GOAL_HALF); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, PITCH_H / 2 + GOAL_HALF); ctx.lineTo(x + dir * 26, PITCH_H / 2 + GOAL_HALF); ctx.stroke();
    }
    ctx.restore();
  }

  drawShadow(ctx, cam, x, y, r) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy); ctx.scale(cam.scale, cam.scale);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + 12, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawPlayer(ctx, cam, p, isControlled, t) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy); ctx.scale(cam.scale, cam.scale);
    const team = p.teamColor;
    const r = 15;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    // Diving keeper: stretched sideways.
    if (p.diving > 0) {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.side === 0 ? 1.2 : -1.2);
      ctx.fillStyle = team;
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // Body: kit-coloured circle with trim ring and number. The number is
    // dark on light kits (white shirts) so it stays readable.
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = team; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = p.trim || '#ffffff'; ctx.stroke();
    const light = (() => {
      const n = parseInt(team.slice(1), 16);
      const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
      return lum > 165;
    })();
    ctx.fillStyle = p.role === 'GK' ? (light ? '#20242a' : '#ffd23f') : (light ? '#20242a' : '#ffffff');
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Stamina ring: thin arc that drains as the player tires.
    if (p.stamina < 60) {
      ctx.strokeStyle = p.stamina < 30 ? '#ff5252' : '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100)); ctx.stroke();
    }
    // Skill-move burst.
    if (p.skillTimer > 0) {
      ctx.strokeStyle = 'rgba(255,210,63,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 9 + Math.sin(t * 20) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    // Controlled-player marker (screen space, above the head).
    if (isControlled) {
      ctx.save();
      ctx.translate(cam.ox, cam.oy); ctx.scale(cam.scale, cam.scale);
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y - 26); ctx.lineTo(p.x + 8, p.y - 26); ctx.lineTo(p.x, p.y - 16);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  drawBall(ctx, cam, ball) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy); ctx.scale(cam.scale, cam.scale);
    // Shadow on the ground, shrinking as the ball rises.
    const sh = Math.max(0.4, 1 - ball.z / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 8, 9 * sh, 4.5 * sh, 0, 0, Math.PI * 2); ctx.fill();
    const by = ball.y - ball.z * 0.55;
    ctx.beginPath(); ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f8f8'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#20242a'; ctx.stroke();
    // Pentagons: a few dark patches so the ball reads at speed.
    ctx.fillStyle = '#20242a';
    ctx.beginPath(); ctx.arc(ball.x - 2, by - 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ball.x + 3, by + 3, 1.8, 0, Math.PI * 2); ctx.fill();
    // Motion trail when it is moving fast.
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 380) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ball.x, by);
      ctx.lineTo(ball.x - (ball.vx / sp) * 42, by - (ball.vy / sp) * 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRain(ctx, cam, match) {
    ctx.save();
    ctx.translate(cam.ox, cam.oy); ctx.scale(cam.scale, cam.scale);
    ctx.strokeStyle = 'rgba(200,220,255,0.5)';
    ctx.lineWidth = 1.4;
    for (const d of match.rainDrops) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 6, d.y + 16); ctx.stroke();
    }
    // Spray on the pitch.
    for (const s of match.spray) {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, s.life)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawConfetti(ctx, t) {
    const c = this.ctx;
    for (const p of this.confetti) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      c.fillRect(-4, -2, 8, 4);
      c.restore();
    }
  }

  burstConfetti(n) {
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: 200 + Math.random() * 880, y: -20 - Math.random() * 120,
        vy: 60 + Math.random() * 120, vx: (Math.random() - 0.5) * 60,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6,
        color: ['#ffd23f', '#e4572e', '#1d6fd1', '#f4f6f8', '#2e8b33'][Math.floor(Math.random() * 5)],
      });
    }
  }

  updateConfetti(dt) {
    for (const p of this.confetti) {
      p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(p.y * 0.05) * 20 * dt;
      p.rot += p.vr * dt;
    }
    this.confetti = this.confetti.filter((p) => p.y < H + 30);
  }

  // --- HUD -------------------------------------------------------------
  drawHUD(ctx, game) {
    const m = game.match;
    const st = WEATHER_STYLE[m.weather] || WEATHER_STYLE.night;
    ctx.fillStyle = 'rgba(8,16,32,0.92)';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, HUD_H - 3, W, 3);
    // Scoreboard.
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffffff';
    const home = m.homeTeam, away = m.awayTeam;
    ctx.fillText(home.short, 24, HUD_H / 2);
    ctx.fillStyle = home.home;
    ctx.fillRect(96, HUD_H / 2 - 13, 26, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${m.score[0]}  -  ${m.score[1]}`, 132, HUD_H / 2 + 1);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(away.short, 236, HUD_H / 2);
    ctx.fillStyle = away.home;
    ctx.fillRect(308, HUD_H / 2 - 13, 26, 26);
    // Clock.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(m.clockText(), W / 2, HUD_H / 2 + 1);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#b8c4d4';
    ctx.fillText(m.extraTime ? 'GOLDEN GOAL' : 'HARBOUR CUP', W / 2, HUD_H - 14);
    // Weather + phase on the right.
    ctx.textAlign = 'right';
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(st.label, W - 24, HUD_H / 2 - 10);
    ctx.fillStyle = '#b8c4d4';
    ctx.font = '13px sans-serif';
    const phase = m.phase === 'shootout' ? `SHOOTOUT ${m.shootout.kicks[0]}-${m.shootout.kicks[1]}` :
      m.phase === 'fulltime' ? 'FULL TIME' :
      m.phase === 'goal' ? 'GOAL!' : game.modeLabel();
    ctx.fillText(phase, W - 24, HUD_H / 2 + 12);
    // Announcement banner (the shootout overlay has its own title).
    if (m.messageTimer > 0 && m.message && m.phase !== 'shootout') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px sans-serif';
      const w = ctx.measureText(m.message).width + 48;
      ctx.fillStyle = 'rgba(8,16,32,0.85)';
      ctx.fillRect((W - w) / 2, 84, w, 48);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(m.message, W / 2, 109);
    }
    // Substitution hint / stamina bar for the controlled player.
    if (m.controlled && game.screen === 'match') {
      const p = m.controlled;
      ctx.textAlign = 'left';
      ctx.font = '13px sans-serif';
      ctx.fillStyle = '#b8c4d4';
      ctx.fillText(`${p.name}  #${p.num}  STAMINA`, 24, H - 18);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(210, H - 26, 160, 10);
      ctx.fillStyle = p.stamina < 30 ? '#ff5252' : p.stamina < 60 ? '#ffd23f' : '#4ade80';
      ctx.fillRect(210, H - 26, 160 * (p.stamina / 100), 10);
      ctx.fillStyle = '#b8c4d4';
      ctx.textAlign = 'right';
      ctx.fillText(`SUBS ${m.subsUsed[0]}/2  [B] substitute  •  [M] mute  •  [P] pause`, W - 24, H - 18);
    }
  }

  // --- Screens ---------------------------------------------------------
  drawMenu(ctx, game, t) {
    const st = this.clear(game.weather);
    this.drawStands(ctx, st, t, 0.3);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('HARBOUR CUP', W / 2, 190);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Night of Legends', W / 2, 238);
    ctx.fillStyle = '#dfe7f2';
    ctx.font = '20px sans-serif';
    ctx.fillText('Five-a-side under the floodlights — group stage, knockouts,', W / 2, 300);
    ctx.fillText('golden goal, penalties, rain, stamina and substitutions.', W / 2, 330);
    const items = game.menuItems;
    items.forEach((it, i) => {
      const y = 400 + i * 52;
      const sel = i === game.menuIndex;
      if (sel) {
        ctx.fillStyle = 'rgba(255,210,63,0.18)';
        ctx.fillRect(W / 2 - 260, y - 26, 520, 44);
        ctx.fillStyle = '#ffd23f';
      } else ctx.fillStyle = '#ffffff';
      ctx.font = (sel ? 'bold ' : '') + '24px sans-serif';
      ctx.fillText(it.label, W / 2, y + 2);
    });
    ctx.fillStyle = '#b8c4d4';
    ctx.font = '16px sans-serif';
    ctx.fillText('WASD move  •  SPACE shoot  •  X pass  •  C skill move  •  SHIFT sprint  •  B substitute', W / 2, 640);
    ctx.fillText('Click a menu item or press ENTER. Touch: left stick + PASS / SHOOT buttons.', W / 2, 668);
  }

  drawBracket(ctx, game, t) {
    const st = this.clear('night');
    this.drawStands(ctx, st, t, 0.2);
    const tour = game.tournament;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('HARBOUR CUP — BRACKET', 48, 108);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#b8c4d4';
    ctx.fillText('Top two from each group reach the semi-finals. Harbour Rovers are in Group A.', 48, 136);
    // Group tables.
    tour.groups.forEach((rows, g) => {
      const x = 48 + g * 420;
      ctx.fillStyle = 'rgba(8,16,32,0.85)';
      ctx.fillRect(x, 160, 380, 220);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`GROUP ${g === 0 ? 'A' : 'B'}`, x + 16, 190);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#b8c4d4';
      ctx.fillText('TEAM          P   W   D   L   GD  PTS', x + 16, 214);
      standings(rows).forEach((r, i) => {
        const y = 240 + i * 32;
        ctx.fillStyle = r.team.id === 'rovers' ? '#ffd23f' : '#ffffff';
        ctx.font = (r.team.id === 'rovers' ? 'bold ' : '') + '16px sans-serif';
        ctx.fillText(`${i + 1}. ${r.team.name}`, x + 16, y);
        ctx.fillText(`${r.p}   ${r.w}   ${r.d}   ${r.l}   ${r.gf - r.ga >= 0 ? '+' : ''}${r.gf - r.ga}   ${r.pts}`, x + 216, y);
      });
    });
    // Knockout side.
    const x = 908;
    ctx.fillStyle = 'rgba(8,16,32,0.85)';
    ctx.fillRect(x, 160, 324, 220);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('KNOCKOUT', x + 16, 190);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#ffffff';
    if (tour.stage === 'group') {
      ctx.fillText('Semi-finals unlock when', x + 16, 230);
      ctx.fillText('the groups finish.', x + 16, 256);
    } else {
      tour.semis.forEach((s, i) => {
        const y = 228 + i * 44;
        const hn = s ? this.teamShort(s.home) : '—';
        const an = s ? this.teamShort(s.away) : '—';
        ctx.fillText(`SF${i + 1}: ${hn} vs ${an}`, x + 16, y);
        if (s && s.played) ctx.fillText(`      ${s.hs} - ${s.as}`, x + 16, y + 20);
      });
      if (tour.final) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillText(`FINAL: ${this.teamShort(tour.final.home)} vs ${this.teamShort(tour.final.away)}`, x + 16, 330);
      }
      if (tour.champion) {
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(`CHAMPIONS: ${this.teamShort(tour.champion)}`, x + 16, 360);
      }
    }
    // Fixtures the player still has.
    ctx.fillStyle = 'rgba(8,16,32,0.85)';
    ctx.fillRect(48, 404, 1184, 130);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('YOUR FIXTURES', 64, 434);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#ffffff';
    const mine = tour.fixtures.filter((f) => f.home === 'rovers' || f.away === 'rovers');
    mine.forEach((f, i) => {
      const y = 464 + i * 26;
      const label = `${this.teamShort(f.home)} ${f.played ? f.hs + ' - ' + f.as : 'vs'} ${this.teamShort(f.away)}`;
      ctx.fillStyle = f.played ? '#b8c4d4' : '#ffffff';
      ctx.fillText((f.played ? '✓  ' : '▶  ') + label, 64 + (i % 3) * 380, y - (Math.floor(i / 3)) * 0);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8c4d4';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press ENTER to play your next match — or click a fixture.', W / 2, 580);
  }

  teamShort(id) {
    const map = { rovers: 'ROV', gulls: 'GUL', lanterns: 'LAN', tide: 'TID', ferrymen: 'FER', cranes: 'CRA', sails: 'NOR', buoys: 'BUO' };
    return map[id] || id;
  }

  drawShootoutOverlay(ctx, game) {
    const m = game.match;
    const s = m.shootout;
    if (!s) return;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,16,32,0.8)';
    ctx.fillRect(W / 2 - 320, 84, 640, 92);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`PENALTY SHOOTOUT${s.suddenDeath ? ' — SUDDEN DEATH' : ''}`, W / 2, 116);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`${m.homeTeam.short} ${s.kicks[0]}  —  ${s.kicks[1]} ${m.awayTeam.short}    (round ${Math.min(s.round, 5)})`, W / 2, 148);
    if (s.aiming) {
      ctx.fillStyle = '#dfe7f2';
      ctx.font = '17px sans-serif';
      ctx.fillText('Aim with ← → or the mouse, press SPACE to shoot. The keeper is reading you…', W / 2, H - 52);
    } else if (s.result) {
      ctx.fillStyle = s.result === 'GOAL' ? '#4ade80' : '#ff7070';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText(s.result === 'GOAL' ? 'GOAL!' : 'SAVED!', W / 2, H / 2 - 40);
    }
    // Kick dots.
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 5; i++) {
        const x = W / 2 - 110 + side * 130 + i * 22;
        const y = 168;
        const done = i < s.taken[side];
        const scored = done && s.log.filter((l) => l.team === (side === 0 ? m.homeTeam.short : m.awayTeam.short))[i]?.result === 'GOAL';
        ctx.fillStyle = !done ? 'rgba(255,255,255,0.35)' : scored ? '#4ade80' : '#ff7070';
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawHighlights(ctx, game, t) {
    const st = this.clear(game.match.weather);
    this.drawStands(ctx, st, t, 0.5);
    const reel = game.reel;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('MATCH HIGHLIGHTS', W / 2, 130);
    if (reel && reel.current()) {
      const g = reel.current();
      const p = reel.progress();
      // A little animated replay: a ball travels across a mini pitch.
      const mx = 240, my = 220, mw = 800, mh = 300;
      ctx.fillStyle = '#2e8b33';
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx, my, mw, mh);
      ctx.beginPath(); ctx.moveTo(mx + mw / 2, my); ctx.lineTo(mx + mw / 2, my + mh); ctx.stroke();
      const bx = mx + 60 + p * (mw - 140);
      const by = my + mh / 2 + Math.sin(p * Math.PI * 2) * 60 * (1 - p);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#20242a';
      ctx.beginPath(); ctx.arc(bx - 3, by - 3, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(reel.caption(), W / 2, 580);
      ctx.fillStyle = '#b8c4d4';
      ctx.font = '16px sans-serif';
      ctx.fillText(`Highlight ${reel.index + 1} of ${reel.goals.length} — press ENTER to continue`, W / 2, 616);
    } else {
      ctx.fillStyle = '#dfe7f2';
      ctx.font = '22px sans-serif';
      ctx.fillText('No goals to replay — a goalless classic.', W / 2, 300);
      ctx.fillText('Press ENTER to continue.', W / 2, 340);
    }
  }

  drawTrophy(ctx, game, t) {
    const st = this.clear('night');
    this.drawStands(ctx, st, t, 1);
    this.drawConfetti(ctx, t);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('CHAMPIONS!', W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`${game.championName || 'Harbour Rovers'} lift the Harbour Cup`, W / 2, 205);
    // The cup.
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(-34, -52); ctx.lineTo(34, -52); ctx.lineTo(26, 10); ctx.lineTo(-26, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-38, -32, 18, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(38, -32, 18, Math.PI * 1.5, Math.PI * 2.4); ctx.stroke();
    ctx.fillRect(-8, 10, 16, 34);
    ctx.fillRect(-30, 44, 60, 10);
    ctx.restore();
    // The team lined up under the cup.
    const m = game.match;
    if (m) {
      const cam = { scale: 1, ox: 0, oy: 0 };
      m.squads[0].squad.forEach((p, i) => {
        const q = { ...p, x: W / 2 - 220 + i * 110, y: 520, teamColor: m.homeTeam.home, trim: m.homeTeam.trim };
        this.drawPlayer(ctx, cam, q, false, t);
      });
    }
    ctx.fillStyle = '#dfe7f2';
    ctx.font = '20px sans-serif';
    ctx.fillText('Confetti over the Old Quay — the night belongs to the legends.', W / 2, 600);
    ctx.fillStyle = '#b8c4d4';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press ENTER for the menu.', W / 2, 640);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(8,16,32,0.75)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.fillStyle = '#b8c4d4';
    ctx.font = '20px sans-serif';
    ctx.fillText('Press P to resume.', W / 2, H / 2 + 34);
  }
}
