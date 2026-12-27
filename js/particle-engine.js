/**
 * Cook Nation — High-Performance Particle & Special Effects Engine (Atelier-Ready)
 * Supports all 14 JSON tap/hold effects + 3 new Atelier effects (supernova-gold,
 * shock-chain, culinary-sparks), live particle density/speed/shake multipliers,
 * slow-motion timeScale, and luminous chain-reaction energy arcs.
 */

import { hslToCss, rgba } from './bubble-renderer.js';

export class ParticleEngine {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.stains = [];
    this.arcs = [];
    this.texts = [];
    this.scheduled = [];
    this.shake = 0;

    // Live Atelier customization parameters
    this.params = {
      countMul: 1.0,
      speedMul: 1.0,
      shakeMul: 1.0,
      timeScale: 1.0
    };
  }

  setParams(partial) {
    Object.assign(this.params, partial);
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.stains.length = 0;
    this.arcs.length = 0;
    this.texts.length = 0;
    this.scheduled.length = 0;
    this.shake = 0;
  }

  addFloatingText(x, y, text, color = '#F5E199', scale = 1) {
    this.texts.push({ x, y, vy: -1.35 * scale, text, color, scale, life: 1, decay: 0.022 });
  }

  addChainArc(x1, y1, x2, y2, color = '#F5E199') {
    const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * 34;
    const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * 34;
    this.arcs.push({ x1, y1, mx, my, x2, y2, color, life: 1, decay: 0.045 });
  }

  _cnt(n) {
    return Math.max(4, Math.min(130, Math.round(n * this.params.countMul)));
  }

  _spd(v) {
    return v * this.params.speedMul;
  }

  emit(spec, x, y, r, opts = {}) {
    const turbo = Boolean(opts.turbo);
    const stage = opts.stage || 1;
    const effect = opts.overrideEffect || (turbo ? spec.holdEffect : spec.tapEffect);
    const baseCol = spec.color === 'rainbow' ? '#F5D76E' : spec.color;
    const rimCol = spec.rimColor || '#FFFFFF';

    if (turbo) {
      this.shake = Math.min(14, this.shake + 6.5 * this.params.shakeMul);
      this._pushRing(x, y, r * 0.7, r * 2.8 * this.params.speedMul, '#D4AF37', 3.2, 0.032);
    } else {
      this.shake = Math.min(6, this.shake + 1.8 * this.params.shakeMul);
      this._pushRing(x, y, r * 0.65, r * 1.7 * this.params.speedMul, rimCol, 1.8, 0.048);
    }

    switch (effect) {
      case 'glass-shards':
        this._burstShards(x, y, this._cnt(18), baseCol, rimCol, this._spd(2.5), this._spd(6.2), false);
        break;
      case 'gold-crack-shockwave':
        this._burstShards(x, y, this._cnt(30), baseCol, '#D4AF37', this._spd(3.4), this._spd(9.2), true);
        this._pushRing(x, y, r * 0.4, r * 3.4 * this.params.speedMul, '#F5E199', 4, 0.028);
        this._crackRays(x, y, 10, r * 2.2 * this.params.speedMul, '#D4AF37');
        break;
      case 'gel-droplets':
        this._burstDroplets(x, y, this._cnt(16), baseCol, rimCol, 0.14);
        break;
      case 'triple-warm-rings':
        this._burstDroplets(x, y, this._cnt(26), baseCol, '#F5D76E', 0.16);
        [0, 95, 190].forEach((delay, idx) => {
          this.scheduled.push({
            at: performance.now() + delay / Math.max(0.25, this.params.timeScale),
            fn: () => this._pushRing(x, y, r * 0.5, r * (2.3 + idx * 0.65) * this.params.speedMul, idx === 1 ? '#D4AF37' : baseCol, 3 - idx * 0.5, 0.03)
          });
        });
        break;
      case 'dew-ripples':
        this._pushRing(x, y, r * 0.5, r * 2.2 * this.params.speedMul, baseCol, 2.2, 0.034);
        this._pushRing(x, y, r * 0.3, r * 1.65 * this.params.speedMul, rimCol, 1.4, 0.044);
        this._burstDots(x, y, this._cnt(14), baseCol, rimCol, this._spd(1.8), this._spd(4.4), 0.04);
        break;
      case 'vortex-crown':
        this._burstOrbit(x, y, this._cnt(28), baseCol, rimCol, true);
        this._pushRing(x, y, r * 0.4, r * 3.1 * this.params.speedMul, '#2ED5FF', 3, 0.026);
        break;
      case 'spiral-echo':
        this._burstOrbit(x, y, this._cnt(18), baseCol, rimCol, false);
        break;
      case 'orbit-starburst':
        this._burstOrbit(x, y, this._cnt(28), baseCol, '#F5E199', true);
        this._crackRays(x, y, 12, r * 2.5 * this.params.speedMul, rimCol);
        break;
      case 'gold-pollen':
        this._burstPollen(x, y, this._cnt(26), '#F5D76E', '#FFF9DB');
        break;
      case 'orbit-pull-pop':
        this._burstPollen(x, y, this._cnt(38), '#D4AF37', '#FFF9DB', true);
        this._pushRing(x, y, r * 2.1, r * 0.3, '#F5D76E', 2.4, 0.055);
        this.scheduled.push({
          at: performance.now() + 140 / Math.max(0.25, this.params.timeScale),
          fn: () => {
            this._pushRing(x, y, r * 0.4, r * 3.5 * this.params.speedMul, '#D4AF37', 3.6, 0.025);
            this._burstPollen(x, y, this._cnt(28), '#FFF9DB', '#D4AF37');
          }
        });
        break;
      case 'heat-splash':
        this._burstEmbers(x, y, this._cnt(22), '#E63946', '#FF9F43');
        break;
      case 'thermal-stain':
        this._burstEmbers(x, y, this._cnt(36), '#FF5252', '#FFD166');
        this.stains.push({ x, y, r: r * 1.9, maxR: r * 2.7 * this.params.speedMul, color: '#E63946', life: 1, decay: 0.012 });
        break;
      case 'mist-pop':
        this._burstMist(x, y, this._cnt(18), '#2EC4B6', '#E0FFF9');
        break;
      case 'ice-prism-shatter':
        this._burstShards(x, y, this._cnt(32), '#2EC4B6', '#E0FFF9', this._spd(3.2), this._spd(8.8), true);
        this._burstMist(x, y, this._cnt(16), '#E0FFF9', '#FFFFFF');
        break;
      case 'soft-puff':
        this._burstMist(x, y, this._cnt(16), '#D4A373', '#FAEDCD', 1.3);
        break;
      case 'cloud-plop':
        this._burstMist(x, y, this._cnt(30), '#FAEDCD', '#D4A373', 1.9);
        this._pushRing(x, y, r * 0.5, r * 2.5 * this.params.speedMul, '#FAEDCD', 5, 0.024);
        break;
      case 'citrus-spray':
        this._burstSpray(x, y, this._cnt(28), '#FFE66D', '#FFFDF0');
        break;
      case 'double-speed-ring':
        this._burstSpray(x, y, this._cnt(42), '#FFE66D', '#D4AF37');
        this._pushRing(x, y, r * 0.5, r * 3.2 * this.params.speedMul, '#FFE66D', 2.8, 0.042);
        this._pushRing(x, y, r * 0.3, r * 2.3 * this.params.speedMul, '#FFFDF0', 2, 0.052);
        break;
      case 'deep-pop':
        this._burstDroplets(x, y, this._cnt(18), '#6F4E37', '#E6CCB2', 0.12);
        break;
      case 'amber-vortex':
        this._burstOrbit(x, y, this._cnt(32), '#D4A373', '#6F4E37', true);
        this.stains.push({ x, y, r: r * 1.5, maxR: r * 2.3 * this.params.speedMul, color: '#6F4E37', life: 0.9, decay: 0.014 });
        break;
      case 'fan-spectrum':
        this._burstRainbowFan(x, y, this._cnt(26), false);
        break;
      case 'spindle-confetti':
        this._burstRainbowFan(x, y, this._cnt(44), true);
        this._pushRing(x, y, r * 0.5, r * 3.3 * this.params.speedMul, '#FFFFFF', 2.6, 0.028);
        break;
      case 'pull-repel':
        this._burstMagnetic(x, y, this._cnt(22), '#4A90E2', '#D4AF37', false);
        break;
      case 'swarm-burst':
        this._burstMagnetic(x, y, this._cnt(38), '#4A90E2', '#D4AF37', true);
        this._pushRing(x, y, r * 2.6, r * 0.25, '#4A90E2', 2.4, 0.045);
        this.scheduled.push({
          at: performance.now() + 150 / Math.max(0.25, this.params.timeScale),
          fn: () => this._pushRing(x, y, r * 0.4, r * 3.8 * this.params.speedMul, '#D4AF37', 3.5, 0.024)
        });
        break;
      case 'outer-pop-only':
        if (stage === 1) {
          this._burstShards(x, y, this._cnt(16), baseCol, '#FFFFFF', this._spd(2.4), this._spd(5.8), false);
          this._pushRing(x, y, r * 0.85, r * 1.85 * this.params.speedMul, '#FFFFFF', 2.4, 0.045);
        } else {
          this._burstPollen(x, y, this._cnt(24), baseCol, '#FFD4E8');
          this._pushRing(x, y, r * 0.4, r * 2.4 * this.params.speedMul, baseCol, 3.2, 0.032);
        }
        break;
      case 'sequential-double-pop':
        this._burstShards(x, y, this._cnt(22), baseCol, '#FFFFFF', this._spd(3.1), this._spd(7.2), false);
        this._pushRing(x, y, r * 0.7, r * 2.3 * this.params.speedMul, '#FFFFFF', 2.6, 0.04);
        this.scheduled.push({
          at: performance.now() + 145 / Math.max(0.25, this.params.timeScale),
          fn: () => {
            this.shake = Math.min(14, this.shake + 5.5 * this.params.shakeMul);
            this._burstPollen(x, y, this._cnt(34), baseCol, '#F5D76E');
            this._pushRing(x, y, r * 0.3, r * 3.4 * this.params.speedMul, baseCol, 4, 0.026);
            this._pushRing(x, y, r * 0.3, r * 2.7 * this.params.speedMul, '#D4AF37', 2.4, 0.032);
          }
        });
        break;
      case 'blink-trail-pop':
        this._burstGlitch(x, y, this._cnt(18), baseCol, '#2ED5FF');
        break;
      case 'triple-echo-chain':
        [0, 140, 280].forEach((delay, idx) => {
          const angle = (idx * Math.PI * 2) / 3 + Math.random() * 0.6;
          const ex = idx === 0 ? x : x + Math.cos(angle) * (r * (1.2 + idx * 0.45));
          const ey = idx === 0 ? y : y + Math.sin(angle) * (r * (1.0 + idx * 0.35));
          this.scheduled.push({
            at: performance.now() + delay / Math.max(0.25, this.params.timeScale),
            fn: () => {
              this.shake = Math.min(12, this.shake + 3 * this.params.shakeMul);
              this._burstGlitch(ex, ey, this._cnt(18 - idx * 3), idx % 2 === 0 ? baseCol : '#2ED5FF', '#FF4FD8');
              this._pushRing(ex, ey, r * 0.35, r * (2.5 - idx * 0.35) * this.params.speedMul, idx % 2 === 0 ? '#2ED5FF' : baseCol, 2.6, 0.036);
              if (opts.onEchoPop) opts.onEchoPop(ex, ey, idx + 1);
            }
          });
        });
        break;

      // 3 NEW ATELIER SIGNATURE EFFECTS
      case 'supernova-gold':
        this._crackRays(x, y, 18, r * 3.1 * this.params.speedMul, '#F5E199');
        this._burstPollen(x, y, this._cnt(48), '#D4AF37', '#FFF9DB');
        this._burstOrbit(x, y, this._cnt(24), baseCol, '#F5D76E', true);
        this._pushRing(x, y, r * 0.3, r * 4.2 * this.params.speedMul, '#D4AF37', 4.4, 0.022);
        this._pushRing(x, y, r * 0.2, r * 2.8 * this.params.speedMul, '#FFFFFF', 2.4, 0.032);
        break;
      case 'shock-chain':
        this._burstShards(x, y, this._cnt(22), '#2ED5FF', '#D4AF37', this._spd(3.5), this._spd(8.5), true);
        this._pushRing(x, y, r * 0.4, r * 3.8 * this.params.speedMul, '#2ED5FF', 3.4, 0.028);
        this._pushRing(x, y, r * 0.6, r * 2.9 * this.params.speedMul, '#F5E199', 2.2, 0.036);
        break;
      case 'culinary-sparks':
        this._burstCulinarySparks(x, y, this._cnt(36), baseCol, '#FFD166');
        this._pushRing(x, y, r * 0.5, r * 2.6 * this.params.speedMul, '#FF9F43', 2.8, 0.034);
        break;

      default:
        this._burstDots(x, y, this._cnt(16), baseCol, rimCol, this._spd(2), this._spd(5.5), 0.05);
    }
  }

  applyMagneticField(mx, my, strength = 0.28, radius = 240) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const dx = mx - p.x;
      const dy = my - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 14 && d < radius) {
        const f = (1 - d / radius) * strength * this.params.timeScale;
        p.vx += (dx / d) * f;
        p.vy += (dy / d) * f;
      }
    }
  }

  _pushRing(x, y, r, maxR, color, lineWidth, decay) {
    this.rings.push({ x, y, r, maxR, color, lineWidth, life: 1, decay });
  }

  _burstDots(x, y, count, col1, col2, minV, maxV, gravity) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = minV + Math.random() * (maxV - minV);
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 2 + Math.random() * 3.8, color: i % 3 === 0 ? col2 : col1, gravity, drag: 0.96, life: 1, decay: 0.02 + Math.random() * 0.018 });
    }
  }

  _burstShards(x, y, count, col1, col2, minV, maxV, goldEdge) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = minV + Math.random() * (maxV - minV);
      this.particles.push({ kind: 'shard', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 4 + Math.random() * 6, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.25, color: i % 3 === 0 ? col2 : col1, stroke: goldEdge ? '#D4AF37' : '#FFFFFF', gravity: 0.09, drag: 0.955, life: 1, decay: 0.018 + Math.random() * 0.014 });
    }
  }

  _burstDroplets(x, y, count, col1, col2, gravity) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = this._spd(2.1 + Math.random() * 5.2);
      this.particles.push({ kind: 'droplet', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.2, size: 3 + Math.random() * 4.5, color: i % 4 === 0 ? col2 : col1, gravity, drag: 0.965, life: 1, decay: 0.017 + Math.random() * 0.015 });
    }
  }

  _burstOrbit(x, y, count, col1, col2, intense) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = this._spd((intense ? 3.2 : 2.2) + Math.random() * 3.8);
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spin: (intense ? 0.11 : 0.08) * (i % 2 === 0 ? 1 : -1), size: 2.2 + Math.random() * 3.5, color: i % 2 === 0 ? col1 : col2, gravity: 0, drag: 0.975, life: 1, decay: 0.016 + Math.random() * 0.012 });
    }
  }

  _burstPollen(x, y, count, col1, col2, inward = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = inward ? 45 + Math.random() * 55 : Math.random() * 14;
      const spd = this._spd(inward ? -(2.2 + Math.random() * 2.8) : (1.2 + Math.random() * 4.4));
      this.particles.push({ kind: 'sparkle', x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - (inward ? 0 : 0.6), size: 2.2 + Math.random() * 4.2, rot: Math.random() * Math.PI, vrot: 0.08, color: i % 2 === 0 ? col1 : col2, gravity: inward ? 0 : -0.025, drag: 0.965, life: 1, decay: 0.014 + Math.random() * 0.014 });
    }
  }

  _burstEmbers(x, y, count, col1, col2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = this._spd(2 + Math.random() * 5.2);
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.8, size: 2.2 + Math.random() * 3.8, color: i % 2 === 0 ? col1 : col2, gravity: -0.09, drag: 0.96, life: 1, decay: 0.019 + Math.random() * 0.015 });
    }
  }

  _burstCulinarySparks(x, y, count, col1, col2) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      const spd = this._spd(3.6 + Math.random() * 7.4);
      this.particles.push({ kind: 'streak', x, y, px: x, py: y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.4, size: 2 + Math.random() * 2.4, color: i % 3 === 0 ? '#FFF4C2' : (i % 2 === 0 ? col2 : col1), gravity: 0.14, drag: 0.965, life: 1, decay: 0.017 + Math.random() * 0.014 });
    }
  }

  _burstMist(x, y, count, col1, col2, sizeMul = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = this._spd(0.9 + Math.random() * 3.1);
      this.particles.push({ kind: 'mist', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 0.35, size: (8 + Math.random() * 14) * sizeMul, color: i % 2 === 0 ? col1 : col2, gravity: -0.015, drag: 0.94, life: 1, decay: 0.016 + Math.random() * 0.012 });
    }
  }

  _burstSpray(x, y, count, col1, col2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = this._spd(4.2 + Math.random() * 6.8);
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 1.5 + Math.random() * 2.4, color: i % 3 === 0 ? col2 : col1, gravity: 0.04, drag: 0.92, life: 1, decay: 0.026 + Math.random() * 0.018 });
    }
  }

  _burstRainbowFan(x, y, count, confetti) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = this._spd((confetti ? 3.2 : 2.6) + Math.random() * 4.8);
      const hue = (i / count) * 360;
      this.particles.push({ kind: confetti ? 'confetti' : 'shard', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - (confetti ? 1.2 : 0), size: confetti ? (5 + Math.random() * 5) : (3.5 + Math.random() * 4.5), rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.32, color: hslToCss(hue, 96, 65, 1), stroke: '#FFFFFF', gravity: confetti ? 0.08 : 0.02, drag: 0.96, life: 1, decay: 0.014 + Math.random() * 0.012 });
    }
  }

  _burstMagnetic(x, y, count, col1, col2, swarm) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = this._spd((swarm ? 5.2 : 3.4) + Math.random() * 3.5);
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spin: swarm ? 0.13 : 0.06, size: 2.5 + Math.random() * 3.4, color: i % 3 === 0 ? col2 : col1, gravity: 0, drag: 0.965, life: 1, decay: 0.017 + Math.random() * 0.012 });
    }
  }

  _burstGlitch(x, y, count, col1, col2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = this._spd(2.2 + Math.random() * 5.8);
      this.particles.push({ kind: 'glitch', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 3 + Math.random() * 6, color: i % 2 === 0 ? col1 : col2, gravity: 0, drag: 0.94, life: 1, decay: 0.024 + Math.random() * 0.018 });
    }
  }

  _crackRays(x, y, count, length, color) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      this.particles.push({ kind: 'ray', x, y, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, rot: a, size: length * (0.65 + Math.random() * 0.45), color, gravity: 0, drag: 0.95, life: 1, decay: 0.045 });
    }
  }

  update(now) {
    const ts = Math.max(0.15, Math.min(2.4, this.params.timeScale));

    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      if (now >= this.scheduled[i].at) {
        const fn = this.scheduled[i].fn;
        this.scheduled.splice(i, 1);
        fn();
      }
    }

    this.shake *= Math.pow(0.84, ts);
    if (this.shake < 0.15) this.shake = 0;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.kind === 'streak') {
        p.px = p.x;
        p.py = p.y;
      }
      if (p.spin) {
        const c = Math.cos(p.spin * ts);
        const s = Math.sin(p.spin * ts);
        const nvx = p.vx * c - p.vy * s;
        const nvy = p.vx * s + p.vy * c;
        p.vx = nvx;
        p.vy = nvy;
      }
      p.x += p.vx * ts;
      p.y += p.vy * ts;
      const dragPow = Math.pow(p.drag, ts);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * ts;
      if (p.vrot) p.rot += p.vrot * ts;
      p.life -= p.decay * ts;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.r += (rg.maxR - rg.r) * Math.min(0.45, 0.18 * ts);
      rg.life -= rg.decay * ts;
      if (rg.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.stains.length - 1; i >= 0; i--) {
      const st = this.stains[i];
      st.r += (st.maxR - st.r) * Math.min(0.3, 0.08 * ts);
      st.life -= st.decay * ts;
      if (st.life <= 0) this.stains.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= this.arcs[i].decay * ts;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * ts;
      t.vy *= Math.pow(0.96, ts);
      t.life -= t.decay * ts;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.stains.length; i++) {
      const st = this.stains[i];
      const grad = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r);
      grad.addColorStop(0, rgba(st.color, st.life * 0.34));
      grad.addColorStop(0.65, rgba(st.color, st.life * 0.12));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.life);
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 2.6 * a.life;
      ctx.shadowColor = a.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.quadraticCurveTo(a.mx, a.my, a.x2, a.y2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.rings.length; i++) {
      const rg = this.rings[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.life);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, Math.max(1, rg.r), 0, Math.PI * 2);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(0.8, rg.lineWidth * rg.life);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * p.life), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.kind === 'streak') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * p.life);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px - p.vx * 1.4, p.py - p.vy * 1.4);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (p.kind === 'droplet') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.35 * p.life, p.size * 0.72 * p.life, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.size * (0.4 + p.life * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.72, s * 0.55);
        ctx.lineTo(-s * 0.65, s * 0.4);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.28, p.size * 1.2, p.size * 0.56);
      } else if (p.kind === 'sparkle') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.size * p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.28, -s * 0.28); ctx.lineTo(s, 0); ctx.lineTo(s * 0.28, s * 0.28);
        ctx.lineTo(0, s); ctx.lineTo(-s * 0.28, s * 0.28); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.28, -s * 0.28);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'mist') {
        const rad = p.size * (1.4 - p.life * 0.5);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
        g.addColorStop(0, rgba(p.color, p.life * 0.45));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'glitch') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.7, p.y - p.size * 0.25, p.size * 1.4, p.size * 0.5);
      } else if (p.kind === 'ray') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2 * p.life;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(p.size * (1.1 - p.life * 0.25), 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.2));
      ctx.font = `700 ${Math.round(13 * t.scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(12, 14, 17, 0.75)';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
