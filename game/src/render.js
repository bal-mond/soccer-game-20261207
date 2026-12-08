// Harbour Cup renderer: striped pitch, floodlit stands, crowd, weather,
// shadows, particles, confetti and the golden-hour sky over the harbour.
import { PITCH, GOAL } from './engine.js';
import { clamp, lerp } from './rng.js';

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.confetti = [];
    this.crowdSeed = [];
    for (let i = 0; i < 420; i++) {
      this.crowdSeed.push({ x: Math.random(), y: Math.random(), c: Math.random(), ph: Math.random() * 6.28 });
    }
  }
  burst(x, y, colour, n, speed) {
    for (let i = 0; i < (n || 24); i++) {
      const a = Math.random() * 6.28;
      const s = (speed || 220) * (0.4 + Math.random() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.9 + Math.random() * 0.6, colour: colour || '#ffd23e', size: 2 + Math.random() * 3 });
    }
  }
  rainBurst() {
    for (let i = 0; i < 6; i++) {
      this.particles.push({ x: 120 + Math.random() * 1040, y: 70, vx: -40, vy: 500 + Math.random() * 200, life: 1.1, colour: 'rgba(180,210,255,0.5)', size: 1.5, rain: true });
    }
  }
  confettiRain(n) {
    for (let i = 0; i < (n || 160); i++) {
      this.confetti.push({ x: 120 + Math.random() * 1040, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 90, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6, colour: ['#ffd23e', '#ff5c5c', '#2fd4c4', '#7a5cff', '#ffffff'][i % 5], size: 5 + Math.random() * 5 });
    }
  }
  draw(state, dt) {
    const c = this.ctx;
    const m = state.match;
    const night = state.night;
    // Sky + harbour backdrop above the pitch.
    const sky = c.createLinearGradient(0, 0, 0, 70);
    if (night) { sky.addColorStop(0, '#0a1230'); sky.addColorStop(1, '#1c2f5e'); }
    else { sky.addColorStop(0, '#ff9d5c'); sky.addColorStop(1, '#ffd23e'); }
    c.fillStyle = sky;
    c.fillRect(0, 0, 1280, 60);
    // Harbour cranes + waterline silhouette.
    c.fillStyle = night ? '#0d1b3d' : '#7a4a2e';
    c.fillRect(0, 44, 1280, 16);
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 180;
      c.fillRect(x, 18, 8, 30);
      c.fillRect(x, 18, 46, 5);
      c.fillStyle = night ? '#ffd23e' : '#fff3c4';
      c.fillRect(x + 40, 24, 4, 4);
      c.fillStyle = night ? '#0d1b3d' : '#7a4a2e';
    }
    // Stands.
    this.drawStands(c, m, night, dt);
    // Pitch.
    this.drawPitch(c, m);
    // Players, ball, goals.
    this.drawPlayers(c, m, dt);
    this.drawBall(c, m);
    this.drawParticles(c, dt);
    this.drawConfetti(c, dt);
    if (m && m.weather !== 'clear') this.drawWeather(c, m, dt);
    if (night) {
      const g = c.createRadialGradient(640, 400, 200, 640, 400, 800);
      g.addColorStop(0, 'rgba(255,240,180,0.05)');
      g.addColorStop(1, 'rgba(10,10,40,0.22)');
      c.fillStyle = g;
      c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    }
  }
  drawStands(c, m, night, dt) {
    const t = performance.now() / 1000;
    // Top stand.
    c.fillStyle = '#12263f';
    c.fillRect(0, 60, 1280, 0); // stands sit around the pitch edges
    const stand = (x, y, w, h) => {
      c.fillStyle = '#16283f';
      c.fillRect(x, y, w, h);
      c.fillStyle = '#0e1e30';
      c.fillRect(x, y + h - 6, w, 6);
    };
    stand(PITCH.x - 58, PITCH.y - 34, PITCH.w + 116, 30);
    stand(PITCH.x - 58, PITCH.y + PITCH.h + 4, PITCH.w + 116, 30);
    stand(PITCH.x - 58, PITCH.y - 34, 52, PITCH.h + 68);
    stand(PITCH.x + PITCH.w + 6, PITCH.y - 34, 52, PITCH.h + 68);
    // Crowd dots, jumping when the crowd is loud.
    const excitement = m ? m.crowd : 0.3;
    for (const d of this.crowdSeed) {
      const inTop = d.y < 0.5;
      const x = PITCH.x - 50 + d.x * (PITCH.w + 100);
      const y = inTop ? PITCH.y - 30 + d.y * 56 : PITCH.y + PITCH.h + 8 + (d.y - 0.5) * 56;
      const jump = excitement > 0.55 ? Math.abs(Math.sin(t * 6 + d.ph)) * 5 * excitement : 0;
      c.fillStyle = d.c < 0.25 ? '#ffd23e' : d.c < 0.45 ? '#ff5c5c' : d.c < 0.65 ? '#2fd4c4' : d.c < 0.85 ? '#ffffff' : '#7a5cff';
      c.fillRect(x, y - jump, 4, 4);
    }
    // Floodlight pylons.
    c.fillStyle = '#2a2a2a';
    for (const [x, y] of [[PITCH.x + 30, PITCH.y - 30], [PITCH.x + PITCH.w - 30, PITCH.y - 30], [PITCH.x + 30, PITCH.y + PITCH.h + 30], [PITCH.x + PITCH.w - 30, PITCH.y + PITCH.h + 30]]) {
      c.fillRect(x - 3, y - 6, 6, 12);
      c.fillStyle = night ? '#fff6c9' : '#ffe98a';
      c.beginPath(); c.arc(x, y - 8, 7, 0, 6.28); c.fill();
      c.fillStyle = '#2a2a2a';
    }
    // Flags along the top stand.
    const flagCols = ['#ffd23e', '#ff5c5c', '#2fd4c4', '#7a5cff'];
    for (let i = 0; i < 12; i++) {
      const x = PITCH.x + 40 + i * 88;
      const wave = Math.sin(t * 3 + i) * 4;
      c.fillStyle = flagCols[i % 4];
      c.beginPath();
      c.moveTo(x, PITCH.y - 34);
      c.lineTo(x + 26, PITCH.y - 30 + wave);
      c.lineTo(x, PITCH.y - 24);
      c.closePath(); c.fill();
    }
  }
  drawPitch(c, m) {
    const wet = m && m.weather === 'rain';
    // Mowing stripes.
    for (let i = 0; i < 14; i++) {
      c.fillStyle = i % 2 ? (wet ? '#1d7a3f' : '#2a9d4f') : (wet ? '#1a6e38' : '#258a46');
      c.fillRect(PITCH.x + (i * PITCH.w) / 14, PITCH.y, PITCH.w / 14 + 1, PITCH.h);
    }
    // Rain sheen.
    if (wet) {
      c.fillStyle = 'rgba(160,200,255,0.10)';
      c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    }
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 3;
    c.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line + centre circle + spot.
    c.beginPath(); c.moveTo(PITCH.x + PITCH.w / 2, PITCH.y); c.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h); c.stroke();
    c.beginPath(); c.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 86, 0, 6.28); c.stroke();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, 6.28); c.fill();
    // Boxes, six-yard boxes, penalty spots, arcs.
    for (const left of [true, false]) {
      const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
      const s = left ? 1 : -1;
      c.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 150, PITCH.y + 150, 150, PITCH.h - 300);
      c.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 62, PITCH.y + 240, 62, PITCH.h - 480);
      c.beginPath(); c.arc(x0 + s * 104, PITCH.y + PITCH.h / 2, 4, 0, 6.28); c.fill();
      c.beginPath(); c.arc(x0 + s * 150, PITCH.y + PITCH.h / 2, 70, left ? -1.05 : Math.PI - 1.05, left ? 1.05 : Math.PI + 1.05); c.stroke();
      // Corner arcs.
      for (const top of [true, false]) {
        const cy = top ? PITCH.y : PITCH.y + PITCH.h;
        c.beginPath(); c.arc(x0, cy, 14, 0, 6.28); c.stroke();
      }
      // Goal + net.
      const gy0 = GOAL.y0; const gy1 = GOAL.y1;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.fillRect(left ? PITCH.x - 10 : PITCH.x + PITCH.w, gy0, 10, gy1 - gy0);
      c.strokeStyle = 'rgba(255,255,255,0.95)';
      c.strokeRect(left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w, gy0, GOAL.depth, gy1 - gy0);
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        const gx = left ? PITCH.x - (GOAL.depth * i) / 5 : PITCH.x + PITCH.w + (GOAL.depth * i) / 5;
        c.beginPath(); c.moveTo(gx, gy0); c.lineTo(gx, gy1); c.stroke();
      }
      for (let i = 1; i < 8; i++) {
        const gy = gy0 + ((gy1 - gy0) * i) / 8;
        c.beginPath(); c.moveTo(left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w, gy); c.lineTo(left ? PITCH.x : PITCH.x + PITCH.w + GOAL.depth, gy); c.stroke();
      }
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.9)';
    }
  }
  drawPlayers(c, m, dt) {
    if (!m) return;
    const t = performance.now() / 1000;
    const drawSquad = (squad, team, isUser) => {
      for (const p of squad) {
        // Shadow.
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.beginPath(); c.ellipse(p.x + 3, p.y + 12, 12, 5, 0, 0, 6.28); c.fill();
        // Kit circle.
        c.fillStyle = team.colour;
        c.strokeStyle = team.trim;
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(p.x, p.y, 13, 0, 6.28); c.fill(); c.stroke();
        // Number.
        c.fillStyle = team.trim === '#ffffff' ? '#111' : '#fff';
        c.font = 'bold 11px Verdana';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(p.number), p.x, p.y + 0.5);
        // Stamina ring when tired.
        if (p.stamina < 35) {
          c.strokeStyle = '#ff5c5c'; c.lineWidth = 2;
          c.beginPath(); c.arc(p.x, p.y, 17, -1.57, -1.57 + 6.28 * (p.stamina / 100)); c.stroke();
        }
        // Controlled player ring.
        if (isUser && m.controlledPlayer && m.controlledPlayer() === p) {
          c.strokeStyle = '#ffd23e'; c.lineWidth = 3;
          const pulse = 18 + Math.sin(t * 6) * 2;
          c.beginPath(); c.arc(p.x, p.y, pulse, 0, 6.28); c.stroke();
          c.fillStyle = '#ffd23e';
          c.beginPath(); c.moveTo(p.x, p.y - 26); c.lineTo(p.x - 6, p.y - 36); c.lineTo(p.x + 6, p.y - 36); c.closePath(); c.fill();
        }
        // Captain armband on first outfield player.
        if (p.number === 2) {
          c.fillStyle = '#ffd23e';
          c.fillRect(p.x - 13, p.y - 4, 5, 8);
        }
      }
    };
    drawSquad(m.homeSquad, m.home, m.userIsHome);
    drawSquad(m.awaySquad, m.away, !m.userIsHome);
  }
  drawBall(c, m) {
    if (!m) return;
    const b = m.ball;
    const scale = 1 + (b.z || 0) / 260;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(b.x + 2, b.y + 9, 7 * scale, 3.5 * scale, 0, 0, 6.28); c.fill();
    const by = b.y - (b.z || 0) * 0.45;
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#111';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(b.x, by, 8 * scale, 0, 6.28); c.fill(); c.stroke();
    c.fillStyle = '#111';
    c.beginPath(); c.arc(b.x, by, 2.6 * scale, 0, 6.28); c.fill();
    c.beginPath(); c.arc(b.x - 5 * scale, by - 3 * scale, 1.4 * scale, 0, 6.28); c.fill();
    c.beginPath(); c.arc(b.x + 5 * scale, by + 3 * scale, 1.4 * scale, 0, 6.28); c.fill();
    // Speed trail.
    if (m.trail && m.trail.length > 4) {
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 2;
      c.beginPath();
      const n = Math.min(14, m.trail.length);
      for (let i = 0; i < n; i++) {
        const pt = m.trail[m.trail.length - 1 - i];
        if (i === 0) c.moveTo(pt.x, pt.y); else c.lineTo(pt.x, pt.y);
      }
      c.stroke();
    }
  }
  drawParticles(c, dt) {
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.rain) p.vy += 260 * dt;
      c.fillStyle = p.colour;
      c.fillRect(p.x, p.y, p.size, p.rain ? p.size * 5 : p.size);
    }
  }
  drawConfetti(c, dt) {
    this.confetti = this.confetti.filter((p) => p.y < 820);
    for (const p of this.confetti) {
      p.x += p.vx * dt + Math.sin(p.y / 30) * 0.6; p.y += p.vy * dt; p.rot += p.vr * dt;
      c.save();
      c.translate(p.x, p.y); c.rotate(p.rot);
      c.fillStyle = p.colour;
      c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      c.restore();
    }
  }
  drawWeather(c, m, dt) {
    if (m.weather === 'rain') {
      for (let i = 0; i < 4; i++) this.rainBurst();
      c.fillStyle = 'rgba(120,150,200,0.06)';
      c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    } else if (m.weather === 'drizzle') {
      c.fillStyle = 'rgba(160,190,230,0.05)';
      c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    }
  }
}
