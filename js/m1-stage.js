/**
 * SOMNIA M1 ("Scoppio") — Tactile Canvas 2D Renderer & Input Controller
 *
 * Implements Blueprint V4 visual craft & game feel on top of M1Simulation:
 * - Uniformly scaled 360x640 logical playfield with subtle nocturnal glass boundary
 * - Strict z-order: interactive bubbles ALWAYS stay in front of fog, rain, and particles
 * - Distinct grayscale-readable silhouettes:
 *     * Free Singles: crisp pearl-mist body with single upper-left specular crescent
 *     * Ring Groups (Marea / Luce / Ricordo): clockwise luminous filament + traveling glint
 *     * C2 Memory Mark: subtle curved hairline comma-crack preserved on its miniature inside Resto
 *     * Resto ("La Bolla che Resta"): double rim + 3 concentric breath rings + 3/6/9 inertia miniatures
 * - Tactile press indentation (<= 9% radius), neighbor elastic wobble (2-4u),
 *   3-arc membrane retraction pop + brief negative-space void + fine droplets
 * - Exact trajectory preview from sim.predictTrajectory() + target tightening & future Resto preview
 * - 3-wave celebratory rain along chainPath + calm starlit sky when all 3 goals are reached
 * - Full Reduced Motion, Two-Tap, Relaxed Timer, Pause, and Keyboard navigation support
 */

import { M1Simulation } from './m1-simulation.js';
import { M1AudioEngine } from './m1-audio.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

function hexToRgba(hex, alpha = 1) {
  const clean = (hex || '#D8E8FF').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class M1StageController {
  constructor({ canvas, sceneConfig, sharedAudio, callbacks = {} }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sceneConfig = sceneConfig;
    this.callbacks = callbacks;
    this.m1Audio = new M1AudioEngine(sharedAudio);

    this.active = false;
    this.rafId = 0;
    this.lastFrameTs = 0;
    this.visualTime = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Logical-to-screen transform (updated on resize / render)
    this.view = { width: 800, height: 600, scale: 1, offsetX: 0, offsetY: 0 };

    // Tactile transient visual FX (purely cosmetic, never alters M1Simulation physics)
    this.wobbles = new Map();       // entityId -> { x, y, vx, vy, scaleVel, scaleOff }
    this.retractionPops = [];       // 3-arc membrane peel + brief negative void
    this.droplets = [];             // fine crisp burst droplets
    this.ripples = [];              // radial hold / bloom / impact waves
    this.flightWake = [];           // recent flight positions for crisp wake
    this.currentArcs = [];          // luminous color current wave on group impact
    this.celebrationWaves = [];     // 3-wave celebratory rain along chainPath
    this.groupPulses = new Map();   // group -> intensity [0..1]
    this.nudgeAnim = null;          // { entityId, dirX, dirY, elapsed, duration }
    this.screenShake = { x: 0, y: 0, mag: 0 };
    this.quietSkyBlend = 0;         // smoothly blends 0 -> 1 when quietSkyUnlocked

    // Resto internal miniature inertia state
    this.miniInertia = { x: 0, y: 0, vx: 0, vy: 0 };

    // Subtle procedural starfield (deterministic, becomes clearer in quiet sky)
    this.stars = this._generateStars(78);

    // Instantiate deterministic M1Simulation
    this.sim = new M1Simulation(sceneConfig, {
      variant: 'prima',
      onEvent: (ev) => this._handleSimEvent(ev)
    });

    // Bound event handlers
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerCancel = this._onPointerCancel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    this._onWindowBlur = this._onWindowBlur.bind(this);
    this._onWindowResize = this._onWindowResize.bind(this);
    this._frame = this._frame.bind(this);
  }

  _generateStars(count) {
    let seed = 104729;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({
        x: rand(),
        y: rand(),
        r: 0.6 + rand() * 1.45,
        phase: rand() * Math.PI * 2,
        speed: 0.4 + rand() * 1.1,
        tint: rand() > 0.72 ? '#FFF3C4' : (rand() > 0.4 ? '#C9EAFF' : '#FFFFFF')
      });
    }
    return out;
  }

  // =========================================================================
  // LIFECYCLE & PUBLIC CONTROLS
  // =========================================================================

  activate() {
    if (this.active) return;
    this.active = true;
    this._resize();
    this._bindEvents();
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._ro = new ResizeObserver(() => {
        if (this.active) this._resize();
      });
      this._ro.observe(this.canvas.parentElement);
    }
    this.lastFrameTs = performance.now();
    this._notifyState();
    this.rafId = requestAnimationFrame(this._frame);
  }

  deactivate() {
    if (!this.active) return;
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this._ro) {
      this._ro.disconnect();
      this._ro = null;
    }
    this._unbindEvents();
  }

  setVariant(variantName) {
    this.sim.setVariant(variantName);
    this._clearTransientFx();
    this.quietSkyBlend = 0;
    this._notifyState();
  }

  restart() {
    this.sim.restartTrial();
    this._clearTransientFx();
    this.quietSkyBlend = 0;
    this._notifyState();
  }

  togglePause() {
    this.sim.setPaused(!this.sim.paused);
    this._notifyState();
    return this.sim.paused;
  }

  setPaused(paused) {
    this.sim.setPaused(paused);
    this._notifyState();
  }

  setPreference(key, value) {
    if (key === 'hapticsEnabled') {
      this.m1Audio.setHapticsEnabled(value);
      this._notifyState();
      return;
    }
    this.sim.setPrefs({ [key]: Boolean(value) });
    this._notifyState();
  }

  getPublicState() {
    return {
      variant: this.sim.variant,
      state: this.sim.state,
      paused: this.sim.paused,
      goalsCompleted: [...this.sim.goalsCompleted],
      activeChainCount: this.sim.visitedGroups.size,
      memoryCount: this.sim.memory.length,
      quietSkyUnlocked: this.sim.quietSkyUnlocked,
      prefs: {
        ...this.sim.prefs,
        hapticsEnabled: this.m1Audio.hapticsEnabled
      },
      metrics: {
        simTimeMs: this.sim.simTimeMs,
        firstRestBornMs: this.sim.firstRestBornMs,
        bouncesInCurrentChain: this.sim.bouncesInCurrentChain,
        entityCount: this.sim.entities.length
      }
    };
  }

  _clearTransientFx() {
    this.wobbles.clear();
    this.retractionPops.length = 0;
    this.droplets.length = 0;
    this.ripples.length = 0;
    this.flightWake.length = 0;
    this.currentArcs.length = 0;
    this.celebrationWaves.length = 0;
    this.groupPulses.clear();
    this.nudgeAnim = null;
    this.screenShake = { x: 0, y: 0, mag: 0 };
    this.miniInertia = { x: 0, y: 0, vx: 0, vy: 0 };
  }

  _notifyState() {
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(this.getPublicState());
    }
  }

  // =========================================================================
  // EVENTS & VIEWPORT SCALING
  // =========================================================================

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('blur', this._onWindowBlur);
    window.addEventListener('resize', this._onWindowResize);
  }

  _unbindEvents() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    window.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    window.removeEventListener('blur', this._onWindowBlur);
    window.removeEventListener('resize', this._onWindowResize);
  }

  _resize() {
    const parent = this.canvas.parentElement || this.canvas;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(240, rect.width || window.innerWidth);
    const h = Math.max(320, rect.height || window.innerHeight - 120);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const [fw, fh] = this.sceneConfig.field;
    const padX = Math.max(12, Math.min(28, w * 0.03));
    const padY = Math.max(10, Math.min(20, h * 0.025));
    const scale = Math.min((w - padX * 2) / fw, (h - padY * 2) / fh);
    const offsetX = (w - fw * scale) * 0.5;
    const offsetY = (h - fh * scale) * 0.5;

    this.view = { width: w, height: h, scale, offsetX, offsetY };
  }

  _onWindowResize() {
    if (!this.active) return;
    if (this.sim.pointer || this.sim.state === 'aiming') {
      this.sim.handleInterrupt('resize');
      this._notifyState();
    }
    this._resize();
  }

  _onVisibilityChange() {
    if (!this.active) return;
    if (document.visibilityState === 'hidden') {
      this.sim.handleInterrupt('visibilitychange');
      this._notifyState();
    }
  }

  _onWindowBlur() {
    if (!this.active) return;
    if (this.sim.state === 'aiming' || this.sim.state === 'flight' || this.sim.state === 'chain' || this.sim.pointer) {
      this.sim.handleInterrupt('blur');
      this._notifyState();
    }
  }

  _clientToField(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.view.offsetX) / this.view.scale,
      y: (sy - this.view.offsetY) / this.view.scale
    };
  }

  _onPointerDown(e) {
    if (!this.active || e.button > 0) return;
    const pt = this._clientToField(e.clientX, e.clientY);
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    this.sim.pointerDown(pt.x, pt.y, e.pointerId);
    this._notifyState();
  }

  _onPointerMove(e) {
    if (!this.active || !this.sim.pointer || this.sim.pointer.id !== e.pointerId) return;
    const pt = this._clientToField(e.clientX, e.clientY);
    this.sim.pointerMove(pt.x, pt.y, e.pointerId);
  }

  _onPointerUp(e) {
    if (!this.active || !this.sim.pointer || this.sim.pointer.id !== e.pointerId) return;
    const pt = this._clientToField(e.clientX, e.clientY);
    try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    this.sim.pointerUp(pt.x, pt.y, e.pointerId);
    this._notifyState();
  }

  _onPointerCancel(e) {
    if (!this.active) return;
    if (this.sim.pointer && this.sim.pointer.id === e.pointerId) {
      this.sim._releasePointerWithoutPop('pointercancel');
      this._notifyState();
    }
  }

  _onKeyDown(e) {
    if (!this.active) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      this.togglePause();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      this.restart();
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape'].includes(e.key)) {
      const handled = this.sim.handleKey(e.key);
      if (handled) {
        e.preventDefault();
        this._notifyState();
      }
    }
  }

  // =========================================================================
  // SIMULATION EVENT REACTIONS (AUDIO + TACTILE FX)
  // =========================================================================

  _applyNeighborWobble(cx, cy, strength = 3.2, radius = 148) {
    if (this.sim.prefs.reducedMotion) return;
    for (const ent of this.sim.entities) {
      if (!ent.alive) continue;
      const dx = ent.x - cx;
      const dy = ent.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d <= radius) {
        const falloff = (1 - d / radius);
        const push = strength * falloff;
        const w = this._getWobble(ent.id);
        w.vx += (dx / d) * push * 18;
        w.vy += (dy / d) * push * 18;
        w.scaleVel += 0.35 * falloff;
      }
    }
  }

  _getWobble(id) {
    let w = this.wobbles.get(id);
    if (!w) {
      w = { x: 0, y: 0, vx: 0, vy: 0, scaleOff: 0, scaleVel: 0 };
      this.wobbles.set(id, w);
    }
    return w;
  }

  _spawnPopFx(x, y, radius, color, rimColor, { count = 11, withVoid = true, comma = false } = {}) {
    this.retractionPops.push({
      x,
      y,
      radius,
      color,
      rimColor,
      elapsed: 0,
      duration: 0.16,
      withVoid,
      rotOffset: (x * 0.03 + y * 0.05) % (Math.PI * 2)
    });

    const reduced = this.sim.prefs.reducedMotion;
    const dropCount = reduced ? Math.min(5, count) : count;
    for (let i = 0; i < dropCount; i++) {
      const angle = (Math.PI * 2 * i) / dropCount + (Math.random() - 0.5) * 0.45;
      const speed = (reduced ? 32 : 70) + Math.random() * (reduced ? 35 : 95);
      this.droplets.push({
        x: x + Math.cos(angle) * radius * 0.62,
        y: y + Math.sin(angle) * radius * 0.62,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.6 + Math.random() * 2.4,
        color: i % 3 === 0 ? rimColor : color,
        elapsed: 0,
        duration: 0.34 + Math.random() * 0.24,
        comma: comma && i === 0
      });
    }
  }

  _addMicroShake(mag) {
    if (this.sim.prefs.reducedMotion) return;
    this.screenShake.mag = Math.min(4.5, Math.max(this.screenShake.mag, mag));
  }

  _handleSimEvent(ev) {
    const type = ev.type;
    const data = ev;

    if (type === 'press') {
      this.m1Audio.playPress(data.isRest);
      return;
    }

    if (type === 'hold_armed') {
      this.m1Audio.playHoldArmed();
      const ent = this.sim.getEntity(data.entityId);
      if (ent) {
        this.ripples.push({
          x: ent.x,
          y: ent.y,
          startR: ent.radius * 0.85,
          endR: this.sceneConfig.popRadius,
          color: ent.rimColor || '#FFF5CC',
          elapsed: 0,
          duration: 0.32,
          lineWidth: 1.5,
          dashed: true
        });
      }
      return;
    }

    if (type === 'pop_single') {
      this.m1Audio.playSinglePop({ isHold: data.isHold, reason: data.reason || 'tap' });
      const color = '#AFC8E6';
      const rimColor = '#EEF6FF';
      this._spawnPopFx(data.x, data.y, this.sceneConfig.radius, color, rimColor, {
        count: data.isHold ? 14 : 9
      });
      this._applyNeighborWobble(data.x, data.y, data.isHold ? 3.8 : 2.6, data.isHold ? 155 : 125);
      if (data.isHold) {
        this.ripples.push({
          x: data.x,
          y: data.y,
          startR: 18,
          endR: this.sceneConfig.popRadius,
          color: '#E5F2FF',
          elapsed: 0,
          duration: 0.36,
          lineWidth: 2.0
        });
      }
      return;
    }

    if (type === 'group_pulse') {
      this.groupPulses.set(data.group, 1.0);
      this.m1Audio.playPress(false);
      return;
    }

    if (type === 'chain_pop') {
      const ent = this.sim.getEntity(data.entityId);
      const color = ent?.color || '#2ED5FF';
      const rimColor = ent?.rimColor || '#FFFFFF';
      this.m1Audio.playRingStep(data.timbre, data.stepIndex, this.sim.visitedGroups.size);
      this._spawnPopFx(data.x, data.y, this.sceneConfig.radius, color, rimColor, {
        count: 11,
        comma: data.hasComma
      });
      this._applyNeighborWobble(data.x, data.y, 3.2, 145);
      this._addMicroShake(1.4 + data.stepIndex * 0.3);
      return;
    }

    if (type === 'rest_born') {
      const ent = this.sim.getEntity(data.entityId);
      const timbre = ent?.timbre || 'marea';
      this.m1Audio.playRestBorn(timbre, data.chainLength);
      if (ent) {
        const w = this._getWobble(ent.id);
        w.scaleVel += 1.4;
        this.ripples.push({
          x: ent.x,
          y: ent.y,
          startR: this.sceneConfig.radius,
          endR: this.sceneConfig.restRadius * 1.95,
          color: ent.rimColor || '#FFF9DB',
          elapsed: 0,
          duration: 0.44,
          lineWidth: 1.8
        });
      }
      this._notifyState();
      return;
    }

    if (type === 'rest_nudge_hint') {
      const rest = this.sim.getEntity(data.entityId);
      const targetCenter = this._getGroupCenter(data.targetGroup);
      if (rest && targetCenter) {
        const dx = targetCenter.x - rest.x;
        const dy = targetCenter.y - rest.y;
        const d = Math.hypot(dx, dy) || 1;
        this.nudgeAnim = {
          entityId: rest.id,
          dirX: dx / d,
          dirY: dy / d,
          elapsed: 0,
          duration: 0.9
        };
      }
      return;
    }

    if (type === 'launch') {
      const ratio = (data.speed - this.sceneConfig.speedMin) /
        Math.max(1, this.sceneConfig.speedMax - this.sceneConfig.speedMin);
      this.m1Audio.playLaunch(ratio);
      this.flightWake.length = 0;
      this.miniInertia.vx -= data.vx * 0.035;
      this.miniInertia.vy -= data.vy * 0.035;
      this._notifyState();
      return;
    }

    if (type === 'wall_bounce') {
      this.m1Audio.playWallBounce();
      this._addMicroShake(2.2);
      this.ripples.push({
        x: data.x,
        y: data.y,
        startR: 6,
        endR: 36,
        color: '#DCEBFF',
        elapsed: 0,
        duration: 0.28,
        lineWidth: 1.6
      });
      return;
    }

    if (type === 'impact_group') {
      const ent = this.sim.getEntity(data.entityId);
      const color = ent?.color || '#F5D76E';
      this.m1Audio.playGroupImpact(ent?.timbre || 'luce');
      this._addMicroShake(3.0);
      this.ripples.push({
        x: data.x,
        y: data.y,
        startR: 16,
        endR: 92,
        color,
        elapsed: 0,
        duration: 0.42,
        lineWidth: 2.4
      });
      this.currentArcs.push({
        x: data.x,
        y: data.y,
        color,
        elapsed: 0,
        duration: 0.48
      });
      this._notifyState();
      return;
    }

    if (type === 'impact_single') {
      this.m1Audio.playSinglePop({ reason: 'impact' });
      this._spawnPopFx(data.x, data.y, this.sceneConfig.radius, '#AFC8E6', '#FFFFFF', { count: 10 });
      this._applyNeighborWobble(data.x, data.y, 3.0, 130);
      return;
    }

    if (type === 'launch_miss') {
      this.m1Audio.playSoftReturn();
      this._spawnPopFx(data.x, data.y, this.sceneConfig.restRadius, '#C5D8F2', '#FFFFFF', { count: 10 });
      this.flightWake.length = 0;
      this._notifyState();
      return;
    }

    if (type === 'rest_bloom') {
      const isComplete = Boolean(data.isFinalThree);
      this.m1Audio.playRestBloom({ isComplete, memoryCount: data.memory.length });
      this._addMicroShake(isComplete ? 3.2 : 2.0);
      this.ripples.push({
        x: data.x,
        y: data.y,
        startR: this.sceneConfig.restRadius,
        endR: this.sceneConfig.popRadius * (isComplete ? 1.35 : 1.05),
        color: isComplete ? '#FFF5CC' : '#D9ECFF',
        elapsed: 0,
        duration: isComplete ? 0.65 : 0.44,
        lineWidth: isComplete ? 2.6 : 1.9
      });
      this._spawnPopFx(data.x, data.y, this.sceneConfig.restRadius, '#FFF1C1', '#FFFFFF', {
        count: isComplete ? 18 : 12
      });
      this._applyNeighborWobble(data.x, data.y, 3.6, 165);

      if (isComplete) {
        this._spawnCelebratoryRain(data.chainPath, data.memory);
      }
      this._notifyState();
      return;
    }

    if (type === 'restore_complete') {
      this._notifyState();
    }
  }

  _spawnCelebratoryRain(chainPath, memory) {
    const colors = memory.length
      ? memory.map(m => m.color)
      : ['#2ED5FF', '#F5D76E', '#FF9F43'];

    const reduced = this.sim.prefs.reducedMotion;
    const perWave = reduced ? 8 : 16;

    for (let w = 0; w < 3; w++) {
      const droplets = [];
      for (let i = 0; i < perWave; i++) {
        const anchor = chainPath.length
          ? chainPath[i % chainPath.length]
          : { x: 60 + Math.random() * 240, y: 120 + Math.random() * 380 };
        droplets.push({
          x: anchor.x + (Math.random() - 0.5) * 95,
          y: anchor.y + (Math.random() - 0.5) * 70,
          vx: (Math.random() - 0.5) * (reduced ? 8 : 26),
          vy: (reduced ? 10 : 32) + Math.random() * (reduced ? 14 : 42),
          r: 2.0 + Math.random() * 2.8,
          color: colors[(w * 3 + i) % colors.length],
          hasComma: memory[(w * 3 + i) % memory.length]?.hasComma || false
        });
      }
      this.celebrationWaves.push({
        delay: w * 0.28,
        elapsed: 0,
        duration: 1.25,
        droplets
      });
    }
  }

  _getGroupCenter(group) {
    const nodes = this.sim.entities.filter(e => e.group === group && e.alive);
    if (!nodes.length) return null;
    const x = nodes.reduce((s, n) => s + n.x, 0) / nodes.length;
    const y = nodes.reduce((s, n) => s + n.y, 0) / nodes.length;
    return { x, y };
  }

  _findNearestIntactGroupCenter(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const g of ['A', 'B', 'C']) {
      if (this.sim.visitedGroups.has(g)) continue;
      const c = this._getGroupCenter(g);
      if (!c) continue;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // =========================================================================
  // MAIN FRAME LOOP
  // =========================================================================

  _frame(nowTs) {
    if (!this.active) return;
    const rawDtMs = Math.max(0, Math.min(80, nowTs - this.lastFrameTs));
    this.lastFrameTs = nowTs;

    this.sim.step(rawDtMs);
    this._updateVisuals(rawDtMs / 1000);
    this._render();

    this.rafId = requestAnimationFrame(this._frame);
  }

  _updateVisuals(dt) {
    if (!this.sim.paused) {
      this.visualTime += dt;
    }

    // Quiet sky gentle luminance rise
    const skyTarget = this.sim.quietSkyUnlocked ? 1 : 0;
    this.quietSkyBlend = lerp(this.quietSkyBlend, skyTarget, Math.min(1, dt * 1.4));

    // Spring wobbles on neighbor bubbles
    for (const [id, w] of this.wobbles.entries()) {
      const k = 150;
      const damp = Math.exp(-11 * dt);
      w.vx = (w.vx - w.x * k * dt) * damp;
      w.vy = (w.vy - w.y * k * dt) * damp;
      w.x += w.vx * dt;
      w.y += w.vy * dt;

      w.scaleVel = (w.scaleVel - w.scaleOff * 190 * dt) * Math.exp(-12 * dt);
      w.scaleOff += w.scaleVel * dt;

      if (Math.hypot(w.x, w.y, w.vx, w.vy) < 0.02 && Math.abs(w.scaleOff) < 0.002) {
        this.wobbles.delete(id);
      }
    }

    // Group pulse decay
    for (const [g, val] of this.groupPulses.entries()) {
      const next = val - dt * 2.6;
      if (next <= 0) this.groupPulses.delete(g);
      else this.groupPulses.set(g, next);
    }

    // Screen shake decay
    if (this.screenShake.mag > 0.05) {
      this.screenShake.mag *= Math.exp(-18 * dt);
      this.screenShake.x = (Math.random() - 0.5) * 2 * this.screenShake.mag;
      this.screenShake.y = (Math.random() - 0.5) * 2 * this.screenShake.mag;
    } else {
      this.screenShake.mag = 0;
      this.screenShake.x = 0;
      this.screenShake.y = 0;
    }

    // Nudge hint animation
    if (this.nudgeAnim) {
      this.nudgeAnim.elapsed += dt;
      if (this.nudgeAnim.elapsed >= this.nudgeAnim.duration) {
        this.nudgeAnim = null;
      }
    }

    // Resto internal miniature inertia (leans subtly toward nearest intact group or opposite slingshot pull)
    const rest = this.sim.getRestEntity();
    let targetIx = 0;
    let targetIy = 0;
    if (this.sim.state === 'aiming' && this.sim.pointer) {
      const dx = this.sim.pointer.x - this.sim.pointer.startX;
      const dy = this.sim.pointer.y - this.sim.pointer.startY;
      const d = Math.hypot(dx, dy) || 1;
      const ratio = clamp(d / this.sceneConfig.fullPull, 0, 1);
      // Miniatures lean slightly back toward finger pull (elastic tension!)
      targetIx = (dx / d) * ratio * 5.2;
      targetIy = (dy / d) * ratio * 5.2;
    } else if (this.sim.state === 'flight' && this.sim.flight) {
      const speed = Math.hypot(this.sim.flight.vx, this.sim.flight.vy) || 1;
      targetIx = -(this.sim.flight.vx / speed) * 4.5;
      targetIy = -(this.sim.flight.vy / speed) * 4.5;
      if (!this.sim.prefs.reducedMotion) {
        this.flightWake.push({ x: this.sim.flight.x, y: this.sim.flight.y, age: 0 });
        if (this.flightWake.length > 14) this.flightWake.shift();
      }
    } else if (rest) {
      const nearest = this._findNearestIntactGroupCenter(rest.x, rest.y);
      if (nearest) {
        const dx = nearest.x - rest.x;
        const dy = nearest.y - rest.y;
        const d = Math.hypot(dx, dy) || 1;
        targetIx = (dx / d) * 2.8;
        targetIy = (dy / d) * 2.8;
      }
    }
    const ik = 95;
    const idamp = Math.exp(-10 * dt);
    this.miniInertia.vx = (this.miniInertia.vx + (targetIx - this.miniInertia.x) * ik * dt) * idamp;
    this.miniInertia.vy = (this.miniInertia.vy + (targetIy - this.miniInertia.y) * ik * dt) * idamp;
    this.miniInertia.x += this.miniInertia.vx * dt;
    this.miniInertia.y += this.miniInertia.vy * dt;

    // Flight wake decay
    for (let i = this.flightWake.length - 1; i >= 0; i--) {
      this.flightWake[i].age += dt;
      if (this.flightWake[i].age > 0.24) this.flightWake.splice(i, 1);
    }

    // 3-arc membrane retractions
    for (let i = this.retractionPops.length - 1; i >= 0; i--) {
      this.retractionPops[i].elapsed += dt;
      if (this.retractionPops[i].elapsed >= this.retractionPops[i].duration) {
        this.retractionPops.splice(i, 1);
      }
    }

    // Droplets
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.elapsed += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.exp(-4.5 * dt);
      d.vy = d.vy * Math.exp(-4.5 * dt) + 22 * dt;
      if (d.elapsed >= d.duration) this.droplets.splice(i, 1);
    }

    // Ripples & impact arcs
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].elapsed += dt;
      if (this.ripples[i].elapsed >= this.ripples[i].duration) this.ripples.splice(i, 1);
    }
    for (let i = this.currentArcs.length - 1; i >= 0; i--) {
      this.currentArcs[i].elapsed += dt;
      if (this.currentArcs[i].elapsed >= this.currentArcs[i].duration) this.currentArcs.splice(i, 1);
    }

    // 3-wave celebratory rain
    for (let i = this.celebrationWaves.length - 1; i >= 0; i--) {
      const wave = this.celebrationWaves[i];
      wave.elapsed += dt;
      if (wave.elapsed > wave.delay) {
        for (const p of wave.droplets) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }
      if (wave.elapsed >= wave.delay + wave.duration) {
        this.celebrationWaves.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // RENDERING PIPELINE (Strict Z-Order: Bubbles Always In Front!)
  // =========================================================================

  _render() {
    const ctx = this.ctx;
    const { width, height, scale, offsetX, offsetY } = this.view;
    const [fw, fh] = this.sceneConfig.field;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Deep nocturnal blue expanse (softens into clearer quiet sky once all 3 goals complete)
    const bgGrad = ctx.createRadialGradient(
      width * 0.5, height * 0.34, 24,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.8
    );
    const qb = this.quietSkyBlend;
    bgGrad.addColorStop(0, qb > 0.05 ? `rgba(${Math.round(lerp(15, 24, qb))}, ${Math.round(lerp(24, 42, qb))}, ${Math.round(lerp(46, 74, qb))}, 1)` : '#0F182E');
    bgGrad.addColorStop(0.55, qb > 0.05 ? `rgba(${Math.round(lerp(9, 13, qb))}, ${Math.round(lerp(14, 23, qb))}, ${Math.round(lerp(28, 44, qb))}, 1)` : '#090E1C');
    bgGrad.addColorStop(1, '#050811');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Subtle quiet-sky stars (very whisper-quiet initially, clearly luminous when quietSkyUnlocked)
    const starBaseAlpha = lerp(0.11, 0.55, qb);
    for (const s of this.stars) {
      const twinkle = this.sim.prefs.reducedMotion
        ? 0.85
        : 0.65 + 0.35 * Math.sin(this.visualTime * s.speed + s.phase);
      ctx.globalAlpha = starBaseAlpha * twinkle;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Enter logical 360x640 playfield coordinate space
    ctx.save();
    ctx.translate(offsetX + this.screenShake.x, offsetY + this.screenShake.y);
    ctx.scale(scale, scale);

    // 3. Subtle playfield boundary (shows exact bounce walls cleanly without heavy chrome)
    this._drawFieldFrame(ctx, fw, fh);

    // 4. Celebratory 3-wave rain (behind active bubbles!)
    this._drawCelebratoryRain(ctx);

    // 5. Intact ring luminous clockwise filaments + traveling glint
    this._drawRingFilaments(ctx);

    // 6. Trajectory preview (if aiming or two-tap hovering)
    const preview = this._computeActivePreview();
    if (preview) {
      this._drawTrajectoryPreview(ctx, preview);
    }

    // 7. Flight wake, ripples, droplets, and 3-arc membrane retractions (behind live bubbles)
    this._drawFlightWake(ctx);
    this._drawRipplesAndArcs(ctx);
    this._drawDroplets(ctx);
    this._drawRetractionPops(ctx);

    // 8. ALL INTERACTIVE BUBBLES ALWAYS IN FRONT!
    const targetHighlightId = preview?.hitEntity?.id || null;
    const futureRestId = preview?.futureRestId || this.sim.pointer?.futureRestId || null;

    // Draw restoring bubbles gliding from edges during 850ms restore
    const restoreProgress = this.sim.state === 'restoring' && this.sim.restore
      ? easeOutCubic(this.sim.restore.elapsedMs / this.sim.restore.durationMs)
      : 1;

    for (const ent of this.sim.entities) {
      if (ent.isRest) continue; // Draw Resto on very top
      if (!ent.alive) {
        if (this.sim.state === 'restoring' && this.sim.restore) {
          const isRestoringGroup = ent.kind === 'ring' && this.sim.restore.groupsToRestore.includes(ent.group);
          const isRestoringSingle = ent.kind === 'single' && this.sim.restore.restoreSinglesAfter;
          if (isRestoringGroup || isRestoringSingle) {
            this._drawRestoringEntity(ctx, ent, restoreProgress);
          }
        }
        continue;
      }
      this._drawBubbleEntity(ctx, ent, {
        isTarget: ent.id === targetHighlightId,
        isFutureRest: ent.id === futureRestId,
        isKeyboardFocus: ent.id === this.sim.keyboardFocusId
      });
    }

    // Draw Resto (or in-flight Resto) on absolute top layer
    if (this.sim.state === 'flight' && this.sim.flight) {
      this._drawFlyingRest(ctx, this.sim.flight);
    } else {
      const rest = this.sim.getRestEntity();
      if (rest && rest.alive) {
        this._drawRestEntity(ctx, rest, {
          isKeyboardFocus: rest.id === this.sim.keyboardFocusId,
          preview
        });
      }
    }

    // 9. Pause veil (subtle, keeps field visible behind)
    if (this.sim.paused) {
      ctx.fillStyle = 'rgba(5, 8, 17, 0.48)';
      ctx.fillRect(0, 0, fw, fh);
      ctx.fillStyle = 'rgba(245, 225, 153, 0.92)';
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('IN PAUSA', fw * 0.5, fh * 0.5 - 4);
      ctx.fillStyle = 'rgba(218, 228, 245, 0.72)';
      ctx.font = '400 10.5px system-ui, -apple-system, sans-serif';
      ctx.fillText('Premi Riprendi o P per continuare', fw * 0.5, fh * 0.5 + 14);
    }

    ctx.restore();
    ctx.restore();
  }

  _drawFieldFrame(ctx, fw, fh) {
    ctx.save();
    ctx.strokeStyle = `rgba(176, 206, 245, ${lerp(0.11, 0.22, this.quietSkyBlend)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(1, 1, fw - 2, fh - 2, 18);
    ctx.stroke();

    // Soft subtle corner ticks to anchor spatial reading
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
    ctx.lineWidth = 1.2;
    const len = 10;
    const corners = [
      [8, 8, 1, 1],
      [fw - 8, 8, -1, 1],
      [8, fh - 8, 1, -1],
      [fw - 8, fh - 8, -1, -1]
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRingFilaments(ctx) {
    const groups = ['A', 'B', 'C'];
    for (const g of groups) {
      if (this.sim.visitedGroups.has(g)) continue;
      const nodes = [0, 1, 2, 3].map(i => this.sim.getEntity(`${g}${i}`)).filter(e => e && e.alive);
      if (nodes.length !== 4) continue;

      const meta = this.sceneConfig.ringMeta?.[g] || { color: '#2ED5FF', rimColor: '#FFFFFF' };
      const pulse = this.groupPulses.get(g) || 0;

      ctx.save();
      // Thin luminous square loop joining the 4 ring nodes
      ctx.strokeStyle = hexToRgba(meta.color, 0.28 + pulse * 0.45);
      ctx.lineWidth = 1.45 + pulse * 1.4;
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      ctx.lineTo(nodes[1].x, nodes[1].y);
      ctx.lineTo(nodes[2].x, nodes[2].y);
      ctx.lineTo(nodes[3].x, nodes[3].y);
      ctx.closePath();
      ctx.stroke();

      // Subtle clockwise traveling light glint (communicates clockwise flow without text!)
      if (!this.sim.prefs.reducedMotion) {
        const cycle = ((this.visualTime * 0.42 + (g === 'A' ? 0 : g === 'B' ? 0.33 : 0.66)) % 1) * 4;
        const seg = Math.floor(cycle);
        const frac = cycle - seg;
        const from = nodes[seg];
        const to = nodes[(seg + 1) % 4];
        const gx = lerp(from.x, to.x, frac);
        const gy = lerp(from.y, to.y, frac);

        const glintGrad = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, 9);
        glintGrad.addColorStop(0, hexToRgba(meta.rimColor, 0.92));
        glintGrad.addColorStop(0.5, hexToRgba(meta.color, 0.42));
        glintGrad.addColorStop(1, hexToRgba(meta.color, 0));
        ctx.fillStyle = glintGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Reduced Motion: static subtle clockwise arrowheads at midpoints
        ctx.fillStyle = hexToRgba(meta.rimColor, 0.42);
        for (let i = 0; i < 4; i++) {
          const from = nodes[i];
          const to = nodes[(i + 1) % 4];
          const mx = (from.x + to.x) * 0.5;
          const my = (from.y + to.y) * 0.5;
          const ang = Math.atan2(to.y - from.y, to.x - from.x);
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(3.5, 0);
          ctx.lineTo(-2.5, -2.5);
          ctx.lineTo(-2.5, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  _computeActivePreview() {
    if (this.sim.state === 'aiming' && this.sim.pointer) {
      const dx = this.sim.pointer.x - this.sim.pointer.startX;
      const dy = this.sim.pointer.y - this.sim.pointer.startY;
      if (Math.hypot(dx, dy) >= this.sceneConfig.minPull) {
        return this.sim.predictTrajectory(dx, dy);
      }
    }
    return null;
  }

  _drawTrajectoryPreview(ctx, preview) {
    const pts = preview.points;
    if (!pts || pts.length < 2) return;

    const isGroupHit = preview.hitEntity &&
      preview.hitEntity.kind === 'ring' &&
      !this.sim.visitedGroups.has(preview.hitEntity.group);

    ctx.save();
    const dotColor = isGroupHit ? '#FFF5CC' : 'rgba(202, 224, 250, 0.78)';

    // Sample evenly spaced luminous dots along exact predicted segments
    const spacing = 11.5;
    let carry = 10;
    let dotIndex = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].x;
      const ay = pts[i].y;
      const bx = pts[i + 1].x;
      const by = pts[i + 1].y;
      const segLen = Math.hypot(bx - ax, by - ay);
      if (segLen < 1e-4) continue;
      let d = carry;
      while (d <= segLen) {
        const t = d / segLen;
        const px = lerp(ax, bx, t);
        const py = lerp(ay, by, t);
        const fade = clamp(1 - dotIndex * 0.018, 0.22, 0.94);
        ctx.fillStyle = isGroupHit ? hexToRgba('#FFF4C4', fade) : `rgba(202, 224, 250, ${fade * 0.72})`;
        ctx.beginPath();
        ctx.arc(px, py, isGroupHit ? 2.15 : 1.75, 0, Math.PI * 2);
        ctx.fill();
        d += spacing;
        dotIndex += 1;
      }
      carry = d - segLen;
    }

    // Wall bounce marker diamond
    if (preview.bouncePoint) {
      const bp = preview.bouncePoint;
      ctx.strokeStyle = 'rgba(255, 245, 204, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y - 4.5);
      ctx.lineTo(bp.x + 4.5, bp.y);
      ctx.lineTo(bp.x, bp.y + 4.5);
      ctx.lineTo(bp.x - 4.5, bp.y);
      ctx.closePath();
      ctx.stroke();
    }

    // Contact point ghost halo
    const last = pts[pts.length - 1];
    ctx.strokeStyle = dotColor;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(last.x, last.y, this.sceneConfig.restRadius * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawRestoringEntity(ctx, ent, progress) {
    const [fw, fh] = this.sceneConfig.field;
    // Glide in smoothly from the nearest edge of the field
    const dLeft = ent.homeX;
    const dRight = fw - ent.homeX;
    const dTop = ent.homeY;
    const dBottom = fh - ent.homeY;
    const minD = Math.min(dLeft, dRight, dTop, dBottom);

    let startX = ent.homeX;
    let startY = ent.homeY;
    if (minD === dLeft) startX = -ent.radius * 1.4;
    else if (minD === dRight) startX = fw + ent.radius * 1.4;
    else if (minD === dTop) startY = -ent.radius * 1.4;
    else startY = fh + ent.radius * 1.4;

    const x = lerp(startX, ent.homeX, progress);
    const y = lerp(startY, ent.homeY, progress);

    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * progress;
    this._drawSphereVisual(ctx, x, y, ent.radius * (0.72 + 0.28 * progress), {
      color: ent.color,
      rimColor: ent.rimColor,
      kind: ent.kind,
      timbre: ent.timbre,
      hasComma: ent.hasComma
    });
    ctx.restore();
  }

  _drawBubbleEntity(ctx, ent, { isTarget = false, isFutureRest = false, isKeyboardFocus = false } = {}) {
    const wobble = this.wobbles.get(ent.id);
    const wx = wobble ? wobble.x : 0;
    const wy = wobble ? wobble.y : 0;
    const scaleOff = wobble ? wobble.scaleOff : 0;

    // Tactile press indentation (<= 9% radius toward touch point) + specular opposite shift
    let indentX = 0;
    let indentY = 0;
    let pressDepth = 0;
    let holdProgress = 0;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    const p = this.sim.pointer;
    if (p && p.entityId === ent.id) {
      const heldMs = Math.max(0, this.sim.simTimeMs - p.downTimeMs);
      pressDepth = clamp(0.4 + heldMs / 220, 0, 1);
      const pdx = p.x - ent.x;
      const pdy = p.y - ent.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 0.5) {
        indentX = (pdx / pd) * clamp(pd / ent.radius, 0, 1);
        indentY = (pdy / pd) * clamp(pd / ent.radius, 0, 1);
      }
      if (!p.exceededSlop) {
        holdProgress = clamp(heldMs / this.sceneConfig.holdMs, 0, 1);
      } else {
        // Normal bubble dragged past slop deforms slightly toward finger before snapping back on release
        const ddx = p.x - p.startX;
        const ddy = p.y - p.startY;
        const dd = Math.hypot(ddx, ddy) || 1;
        const pull = Math.min(dd, 18) * 0.28;
        dragOffsetX = (ddx / dd) * pull;
        dragOffsetY = (ddy / dd) * pull;
      }
    }

    const cx = ent.x + wx + dragOffsetX;
    const cy = ent.y + wy + dragOffsetY;
    const radius = ent.radius * (1 + scaleOff) * (1 - pressDepth * 0.085);

    ctx.save();
    this._drawSphereVisual(ctx, cx, cy, radius, {
      color: ent.color,
      rimColor: ent.rimColor,
      kind: ent.kind,
      timbre: ent.timbre,
      hasComma: ent.hasComma,
      indentX,
      indentY,
      pressDepth,
      tightRim: isTarget
    });

    // Target bubble rim tightening when aimed at
    if (isTarget) {
      ctx.strokeStyle = 'rgba(255, 248, 214, 0.92)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Future Resto preview (delicate dashed double rim so player sees which node will stay!)
    if (isFutureRest) {
      ctx.strokeStyle = hexToRgba(ent.rimColor || '#FFF5CC', 0.85);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Local tactile hold progress arc (fills smoothly to 400ms, lights up at 400ms)
    if (holdProgress > 0.06) {
      const armed = holdProgress >= 1;
      ctx.strokeStyle = armed ? '#FFF4B8' : 'rgba(245, 215, 110, 0.85)';
      ctx.lineWidth = armed ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 5.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdProgress);
      ctx.stroke();
    }

    // Keyboard accessibility focus ring
    if (isKeyboardFocus) {
      this._drawKeyboardFocusHalo(ctx, cx, cy, radius + 7);
    }
    ctx.restore();
  }

  _drawRestEntity(ctx, rest, { isKeyboardFocus = false } = {}) {
    const wobble = this.wobbles.get(rest.id);
    const wx = wobble ? wobble.x : 0;
    const wy = wobble ? wobble.y : 0;
    const scaleOff = wobble ? wobble.scaleOff : 0;

    let stretchX = 0;
    let stretchY = 0;
    let pullRatio = 0;
    const p = this.sim.pointer;
    const isAiming = this.sim.state === 'aiming' && p && p.entityId === rest.id;

    if (isAiming) {
      const dx = p.x - p.startX;
      const dy = p.y - p.startY;
      const d = Math.hypot(dx, dy);
      pullRatio = clamp(d / this.sceneConfig.fullPull, 0, 1);
      if (d > 0.5) {
        stretchX = (dx / d) * pullRatio * 9.5;
        stretchY = (dy / d) * pullRatio * 9.5;
      }
    }

    // Subtle 3rd-Resto self-tug nudge invitation (once if first 2 Restos were popped in place)
    let nudgeX = 0;
    let nudgeY = 0;
    if (this.nudgeAnim && this.nudgeAnim.entityId === rest.id) {
      const t = this.nudgeAnim.elapsed / this.nudgeAnim.duration;
      const wave = Math.sin(t * Math.PI) * Math.sin(t * Math.PI * 2);
      nudgeX = this.nudgeAnim.dirX * wave * 4.5;
      nudgeY = this.nudgeAnim.dirY * wave * 4.5;

      // 4 subtle fading dotted sparks pointing gently toward nearest intact group
      ctx.save();
      for (let i = 1; i <= 4; i++) {
        const alpha = Math.sin(t * Math.PI) * (1 - i * 0.18) * 0.72;
        ctx.fillStyle = `rgba(255, 245, 204, ${Math.max(0, alpha)})`;
        ctx.beginPath();
        ctx.arc(
          rest.x + this.nudgeAnim.dirX * (rest.radius + i * 9),
          rest.y + this.nudgeAnim.dirY * (rest.radius + i * 9),
          1.7,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    const cx = rest.x + wx + stretchX * 0.35 + nudgeX;
    const cy = rest.y + wy + stretchY * 0.35 + nudgeY;
    const baseR = rest.radius * (1 + scaleOff);

    // 3 concentric breathing rings (contract smoothly with remaining time; stay calm if suspended/relaxed)
    const timeFrac = clamp(this.sim.restRemainingMs / this.sceneConfig.restMs, 0, 1);
    const timerPaused = this.sim.restTimerSuspended || this.sim.prefs.relaxedTimer || this.sim.twoTapSelectedRest;
    const breathPulse = this.sim.prefs.reducedMotion ? 0 : Math.sin(this.visualTime * 3.1) * 1.4;

    ctx.save();
    for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
      const ringSpread = (ringIdx + 1) * (3.8 + timeFrac * 5.2) + breathPulse * (0.4 + ringIdx * 0.25);
      const ringAlpha = (timerPaused ? 0.34 : 0.16 + timeFrac * 0.28) * (1 - ringIdx * 0.24);
      ctx.strokeStyle = hexToRgba(rest.rimColor || '#FFF6D1', ringAlpha);
      ctx.lineWidth = ringIdx === 0 ? 1.4 : 1.0;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + ringSpread, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Slingshot elastic membrane tether when pulling
    if (isAiming && pullRatio > 0.08) {
      const tipX = rest.x + stretchX * 2.2;
      const tipY = rest.y + stretchY * 2.2;
      ctx.strokeStyle = hexToRgba(rest.rimColor || '#FFF6D1', 0.45 + pullRatio * 0.35);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = hexToRgba('#FFF6D1', 0.72);
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Resto sphere with subtle elongation along pull axis
    ctx.save();
    ctx.translate(cx, cy);
    if (isAiming && pullRatio > 0.05) {
      const ang = Math.atan2(stretchY, stretchX);
      ctx.rotate(ang);
      ctx.scale(1 + pullRatio * 0.16, 1 - pullRatio * 0.1);
      ctx.rotate(-ang);
    }

    this._drawSphereVisual(ctx, 0, 0, baseR, {
      color: rest.color,
      rimColor: rest.rimColor,
      kind: 'rest',
      timbre: rest.timbre,
      hasComma: rest.hasComma,
      isDoubleRim: true
    });

    // Draw simplified internal memory miniatures (3, 6, or 9 max — zero recursive contents!)
    this._drawRestMiniatures(ctx, baseR, this.sim.memory, this.miniInertia.x, this.miniInertia.y);
    ctx.restore();

    // Two-tap selected halo
    if (this.sim.twoTapSelectedRest) {
      ctx.strokeStyle = '#FFF5C2';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isKeyboardFocus) {
      this._drawKeyboardFocusHalo(ctx, cx, cy, baseR + 9);
    }
    ctx.restore();
  }

  _drawFlyingRest(ctx, flight) {
    const speed = Math.hypot(flight.vx, flight.vy) || 1;
    const ang = Math.atan2(flight.vy, flight.vx);
    const stretch = this.sim.prefs.reducedMotion ? 1.03 : 1 + clamp((speed - 350) / 2600, 0.04, 0.18);
    const squash = 1 / Math.sqrt(stretch);

    ctx.save();
    ctx.translate(flight.x, flight.y);
    ctx.rotate(ang);
    ctx.scale(stretch, squash);
    ctx.rotate(-ang);

    const leadColor = this.sim.memory.length
      ? this.sim.memory[this.sim.memory.length - 1].color
      : '#F5D76E';

    this._drawSphereVisual(ctx, 0, 0, flight.radius, {
      color: leadColor,
      rimColor: '#FFF9DB',
      kind: 'rest',
      isDoubleRim: true,
      tightRim: true
    });

    this._drawRestMiniatures(ctx, flight.radius, this.sim.memory, this.miniInertia.x, this.miniInertia.y);
    ctx.restore();
  }

  _drawRestMiniatures(ctx, restRadius, memory, inertiaX, inertiaY) {
    const count = Math.min(9, memory.length);
    if (!count) return;

    const miniR = count <= 3 ? 4.3 : (count <= 6 ? 3.5 : 2.9);
    const orbitR = count <= 3 ? restRadius * 0.36 : (count <= 6 ? restRadius * 0.44 : restRadius * 0.50);

    for (let i = 0; i < count; i++) {
      const m = memory[i];
      let mx = 0;
      let my = 0;
      if (count <= 6) {
        const ang = (Math.PI * 2 * i) / count - Math.PI / 2 + this.visualTime * 0.35;
        mx = Math.cos(ang) * orbitR;
        my = Math.sin(ang) * orbitR;
      } else {
        // 9 miniatures: 3 inner + 6 outer ring (crisp, non-overlapping, readable!)
        if (i < 3) {
          const ang = (Math.PI * 2 * i) / 3 + this.visualTime * 0.45;
          mx = Math.cos(ang) * (restRadius * 0.21);
          my = Math.sin(ang) * (restRadius * 0.21);
        } else {
          const ang = (Math.PI * 2 * (i - 3)) / 6 - Math.PI / 6 - this.visualTime * 0.28;
          mx = Math.cos(ang) * orbitR;
          my = Math.sin(ang) * orbitR;
        }
      }

      // Clamp inertia so miniatures stay comfortably inside the Resto shell
      const ix = clamp(mx + inertiaX, -(restRadius - miniR - 3.5), restRadius - miniR - 3.5);
      const iy = clamp(my + inertiaY, -(restRadius - miniR - 3.5), restRadius - miniR - 3.5);

      const mg = ctx.createRadialGradient(ix - miniR * 0.35, iy - miniR * 0.35, 0.3, ix, iy, miniR);
      mg.addColorStop(0, '#FFFFFF');
      mg.addColorStop(0.45, m.color);
      mg.addColorStop(1, hexToRgba(m.color, 0.65));

      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(ix, iy, miniR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hexToRgba(m.rimColor || '#FFFFFF', 0.8);
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Preserve C2's hairline comma-crack memory mark inside the miniature!
      if (m.hasComma) {
        ctx.strokeStyle = 'rgba(255, 250, 232, 0.95)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(ix + miniR * 0.1, iy - miniR * 0.05, miniR * 0.58, -0.8, 0.55);
        ctx.stroke();
      }
    }
  }

  /**
   * Core 3D tactile sphere renderer (faithful to SOMNIA material optics + grayscale legibility).
   */
  _drawSphereVisual(ctx, x, y, r, {
    color = '#AFC8E6',
    rimColor = '#EEF6FF',
    kind = 'single',
    timbre = 'single',
    hasComma = false,
    indentX = 0,
    indentY = 0,
    pressDepth = 0,
    isDoubleRim = false,
    tightRim = false
  }) {
    ctx.save();

    // Subtle soft ambient drop glow (keeps foreground crisp)
    const aura = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.45);
    aura.addColorStop(0, hexToRgba(color, isDoubleRim ? 0.28 : 0.17));
    aura.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Main translucent 3D body gradient
    const lightOffX = -r * 0.32 - indentX * r * 0.22 * pressDepth;
    const lightOffY = -r * 0.34 - indentY * r * 0.22 * pressDepth;
    const bodyGrad = ctx.createRadialGradient(
      x + lightOffX, y + lightOffY, r * 0.08,
      x, y, r
    );

    if (kind === 'single') {
      // Free single: misty luminous pearl-slate with airy transparent center
      bodyGrad.addColorStop(0, 'rgba(242, 249, 255, 0.65)');
      bodyGrad.addColorStop(0.36, 'rgba(155, 184, 218, 0.26)');
      bodyGrad.addColorStop(0.76, 'rgba(110, 145, 190, 0.22)');
      bodyGrad.addColorStop(1, 'rgba(220, 238, 255, 0.54)');
    } else if (isDoubleRim) {
      // Resto: luminous deeper translucent shell so internal miniatures shine clearly
      bodyGrad.addColorStop(0, hexToRgba('#FFFFFF', 0.42));
      bodyGrad.addColorStop(0.42, hexToRgba(color, 0.22));
      bodyGrad.addColorStop(0.82, hexToRgba(color, 0.36));
      bodyGrad.addColorStop(1, hexToRgba(rimColor, 0.78));
    } else {
      // Ring bubbles (Marea / Luce / Ricordo): rich glowing tactile liquid/glass/amber
      bodyGrad.addColorStop(0, hexToRgba('#FFFFFF', 0.58));
      bodyGrad.addColorStop(0.32, hexToRgba(color, 0.38));
      bodyGrad.addColorStop(0.74, hexToRgba(color, 0.54));
      bodyGrad.addColorStop(1, hexToRgba(rimColor, 0.85));
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer luminous meniscus rim
    ctx.strokeStyle = hexToRgba(rimColor, tightRim ? 0.96 : (kind === 'single' ? 0.66 : 0.86));
    ctx.lineWidth = tightRim ? 2.2 : (kind === 'single' ? 1.35 : 1.75);
    ctx.beginPath();
    ctx.arc(x, y, r - 0.6, 0, Math.PI * 2);
    ctx.stroke();

    // Resto unmistakable double inner rim (grayscale legible!)
    if (isDoubleRim) {
      ctx.strokeStyle = hexToRgba('#FFF8DC', 0.68);
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(x, y, r - 3.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle material texture accent (differentiates A=Marea, B=Luce, C=Ricordo even in grayscale)
    if (kind === 'ring') {
      if (timbre === 'marea') {
        // Liquid lower caustic arc
        ctx.strokeStyle = hexToRgba(rimColor, 0.45);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.72, 0.45, 1.55);
        ctx.stroke();
      } else if (timbre === 'luce') {
        // Crisp glass micro-facet diamond glint
        ctx.fillStyle = 'rgba(255, 253, 238, 0.72)';
        const fx = x + r * 0.34;
        const fy = y + r * 0.32;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 3.2);
        ctx.lineTo(fx + 2.4, fy);
        ctx.lineTo(fx, fy + 3.2);
        ctx.lineTo(fx - 2.4, fy);
        ctx.closePath();
        ctx.fill();
      } else if (timbre === 'ricordo') {
        // Warm amber inner glow core
        const amberCore = ctx.createRadialGradient(x, y + r * 0.14, 1, x, y + r * 0.14, r * 0.52);
        amberCore.addColorStop(0, 'rgba(255, 224, 178, 0.45)');
        amberCore.addColorStop(1, 'rgba(255, 159, 67, 0)');
        ctx.fillStyle = amberCore;
        ctx.beginPath();
        ctx.arc(x, y + r * 0.14, r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Upper-left crescent specular reflection (shifts subtly opposite press indentation!)
    ctx.save();
    ctx.translate(x - indentX * r * 0.14 * pressDepth, y - indentY * r * 0.14 * pressDepth);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = Math.max(1.5, r * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.71, -Math.PI * 0.86, -Math.PI * 0.48);
    ctx.stroke();

    // Small secondary specular pinpoint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(-r * 0.38, -r * 0.34, Math.max(1.4, r * 0.085), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // C2 Signature Detail (V4 Section 9): subtle curved hairline comma-crack inside upper-right rim!
    if (hasComma) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 246, 222, 0.88)';
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x + r * 0.16, y - r * 0.08, r * 0.52, -0.78, 0.34);
      ctx.stroke();
      // Tiny luminous dot at comma tip
      ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
      ctx.beginPath();
      ctx.arc(x + r * 0.16 + Math.cos(-0.78) * r * 0.52, y - r * 0.08 + Math.sin(-0.78) * r * 0.52, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawKeyboardFocusHalo(ctx, x, y, r) {
    ctx.save();
    ctx.strokeStyle = '#FFF7CC';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawFlightWake(ctx) {
    if (!this.flightWake.length) return;
    ctx.save();
    for (let i = 0; i < this.flightWake.length; i++) {
      const pt = this.flightWake[i];
      const frac = clamp(1 - pt.age / 0.24, 0, 1);
      ctx.fillStyle = `rgba(255, 244, 200, ${frac * 0.24})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4 + frac * 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRetractionPops(ctx) {
    for (const p of this.retractionPops) {
      const t = clamp(p.elapsed / p.duration, 0, 1);
      ctx.save();

      // Brief clean negative-space void (first 55% of pop)
      if (p.withVoid && t < 0.55) {
        const voidAlpha = (1 - t / 0.55) * 0.42;
        ctx.fillStyle = `rgba(5, 8, 17, ${voidAlpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.92 - t * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }

      // 3-arc membrane peel retraction (crisp arcs pulling outward and thinning)
      const r = p.radius * (1 + t * 0.34);
      const span = (1 - t) * 1.18;
      ctx.strokeStyle = hexToRgba(p.rimColor, (1 - t) * 0.92);
      ctx.lineWidth = Math.max(0.6, (1 - t) * 2.5);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const base = p.rotOffset + (Math.PI * 2 * i) / 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, base, base + span);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawDroplets(ctx) {
    ctx.save();
    for (const d of this.droplets) {
      const t = clamp(d.elapsed / d.duration, 0, 1);
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, Math.max(0.6, d.r * (1 - t * 0.55)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _drawRipplesAndArcs(ctx) {
    ctx.save();
    for (const r of this.ripples) {
      const t = easeOutCubic(r.elapsed / r.duration);
      const rad = lerp(r.startR, r.endR, t);
      ctx.strokeStyle = hexToRgba(r.color, (1 - t) * 0.72);
      ctx.lineWidth = r.lineWidth * (1 - t * 0.5);
      if (r.dashed) ctx.setLineDash([5, 5]);
      else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const a of this.currentArcs) {
      const t = easeOutCubic(a.elapsed / a.duration);
      ctx.strokeStyle = hexToRgba(a.color, (1 - t) * 0.85);
      ctx.lineWidth = 2.6 * (1 - t);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 16 + t * 52, -0.4 + t * 2, 1.4 + t * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCelebratoryRain(ctx) {
    if (!this.celebrationWaves.length) return;
    ctx.save();
    for (const wave of this.celebrationWaves) {
      if (wave.elapsed < wave.delay) continue;
      const t = clamp((wave.elapsed - wave.delay) / wave.duration, 0, 1);
      const alpha = Math.sin(t * Math.PI) * 0.82;
      for (const d of wave.droplets) {
        ctx.globalAlpha = alpha;
        const g = ctx.createRadialGradient(d.x, d.y, 0.4, d.x, d.y, d.r * 2.2);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.45, d.color);
        g.addColorStop(1, hexToRgba(d.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
