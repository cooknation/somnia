/**
 * SOMNIA — M1 Deterministic Simulation Engine (somnia.scoppio.m1)
 * Pure ES module with ZERO Canvas or DOM dependencies.
 * Implements the exact V4 contract:
 * - States: ready, chain, rest, aiming, flight, restoring, quiet_sky
 * - Shared swept circle-vs-segment solver for BOTH aim preview and real flight
 * - Frame-rate independent fixed-step physics (identical results at 30 / 60 / 120 FPS)
 * - Unambiguous gesture rules (Tap < 8u, Hold >= 400ms, Slingshot pull 12..68u -> 410..900 u/s)
 * - Two-tap & keyboard accessibility, relaxed timer, pause/focus freeze
 * - Subtle 3rd-Resto nudge invitation if first 2 Restos were popped in place
 */

const FIXED_STEP_MS = 1000 / 240; // 4.16667ms fixed internal step for FPS invariance

/**
 * Exact ray-segment vs circle intersection for t in [0, 1].
 * Returns smallest t in [0, 1] or null if no hit.
 */
export function intersectSegmentCircle(x0, y0, x1, y1, cx, cy, R) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const a = dx * dx + dy * dy;
  const c = fx * fx + fy * fy - R * R;

  if (c <= 0) return 0; // Already touching/overlapping at segment start
  if (a < 1e-12) return null;

  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  return null;
}

/**
 * Exact segment vs inner wall bounds [minX..maxX, minY..maxY].
 * Returns { t, axis: 'x'|'y', x, y } for earliest wall hit in (0, 1], or null.
 */
export function intersectSegmentWalls(x0, y0, x1, y1, minX, maxX, minY, maxY) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let bestT = Infinity;
  let axis = null;

  if (dx < -1e-9) {
    const t = (minX - x0) / dx;
    if (t >= 0 && t <= 1 && t < bestT) { bestT = t; axis = 'x'; }
  } else if (dx > 1e-9) {
    const t = (maxX - x0) / dx;
    if (t >= 0 && t <= 1 && t < bestT) { bestT = t; axis = 'x'; }
  }

  if (dy < -1e-9) {
    const t = (minY - y0) / dy;
    if (t >= 0 && t <= 1 && t < bestT) { bestT = t; axis = 'y'; }
  } else if (dy > 1e-9) {
    const t = (maxY - y0) / dy;
    if (t >= 0 && t <= 1 && t < bestT) { bestT = t; axis = 'y'; }
  }

  if (!axis) return null;
  return {
    t: bestT,
    axis,
    x: x0 + dx * bestT,
    y: y0 + dy * bestT
  };
}

export class M1Simulation {
  constructor(sceneConfig, opts = {}) {
    this.baseConfig = JSON.parse(JSON.stringify(sceneConfig));
    this.variant = opts.variant || 'prima';
    this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : null;

    // Accessibility / Preferences
    this.prefs = {
      twoTapMode: Boolean(opts.twoTapMode),
      relaxedTimer: Boolean(opts.relaxedTimer),
      reducedMotion: Boolean(opts.reducedMotion)
    };

    // Living Floating Motion ('calma' | 'respiro' | 'corrente')
    // Defaults to 'calma' when baseConfig.drift === 0 unless explicitly set (preserves V4 static tests!)
    this.motionMode = opts.motionMode || (this.baseConfig.drift > 0 ? 'respiro' : 'calma');
    this.driftScale = typeof opts.driftScale === 'number' ? opts.driftScale : 1.0;
    this.aimSlowMo = typeof opts.aimSlowMo === 'number' ? opts.aimSlowMo : 0.15;
    this.flightDriftRate = 0.25;
    this.driftClockMs = 0;

    this.paused = false;
    this._accumulatorMs = 0;
    this.simTimeMs = 0;

    // Persistent trial & session metrics (stored cleanly for V4 verification)
    this.currentGoalIndex = 0; // 0 -> Goal I (1), 1 -> Goal II (2), 2 -> Goal III (3)
    this.bestChainInTrial = 0;
    this.bestChainOverall = 0;
    this.bestBouncesOverall = 0;
    this.goalsCompleted = [false, false, false];
    this.quietSkyUnlocked = false;
    this.inPlacePopCount = 0; // Tracks first 2 Restos popped in place to trigger gentle 3rd-Resto invitation
    this.firstRestBornMs = null;
    this.firstRestGrabDelayMs = null; // Preserved pause between 1st Resto birth & 1st grab (V4 Night IV hook)

    this._initBoard(this.variant, true);
  }

  _emit(type, data = {}) {
    const evt = { type, timeMs: this.simTimeMs, ...data };
    this._eventLog.push(evt);
    if (this._eventLog.length > 300) this._eventLog.shift();
    if (this.onEvent) this.onEvent(evt);
  }

  getEventLog() {
    return this._eventLog;
  }

  _initBoard(variant = this.variant, resetSingles = true) {
    const cfg = this.baseConfig;
    this.variant = variant;
    this._eventLog = [];
    this.state = 'ready'; // ready | chain | rest | aiming | flight | restoring
    this.entities = [];
    this.entityMap = new Map();
    this.ringCenters = {};

    // Build rings A, B, C (indices 0..3 clockwise)
    const ringOrder = ['A', 'B', 'C'];
    ringOrder.forEach((groupId) => {
      const coords = cfg.rings[groupId];
      const cx = coords.reduce((s, p) => s + p[0], 0) / coords.length;
      const cy = coords.reduce((s, p) => s + p[1], 0) / coords.length;
      this.ringCenters[groupId] = { x: cx, y: cy };

      const meta = (cfg.ringMeta && cfg.ringMeta[groupId]) || {
        name: groupId,
        material: 'glass-bubble',
        color: '#2ED5FF',
        rimColor: '#E3FAFF',
        timbre: 'marea'
      };
      coords.forEach(([x, y], idx) => {
        const id = `${groupId}${idx}`;
        const ent = {
          id,
          kind: 'ring',
          group: groupId,
          index: idx,
          homeX: x,
          homeY: y,
          x,
          y,
          radius: cfg.radius,
          alive: true,
          isRest: false,
          material: meta.material,
          color: meta.color,
          rimColor: meta.rimColor,
          timbre: meta.timbre,
          hasComma: meta.commaIndex === idx
        };
        this.entities.push(ent);
        this.entityMap.set(id, ent);
      });
    });

    // Build singles S0..S5 applying variant overrides cleanly onto a fresh copy
    const variantOverrides = (cfg.variants && cfg.variants[variant]) || {};
    cfg.singles.forEach(([bx, by], idx) => {
      const id = `S${idx}`;
      const [x, y] = variantOverrides[id] || [bx, by];
      const prevAlive = !resetSingles && this._prevSingleAlive ? this._prevSingleAlive.get(id) : true;
      const ent = {
        id,
        kind: 'single',
        group: null,
        index: idx,
        homeX: x,
        homeY: y,
        x,
        y,
        radius: cfg.radius,
        alive: prevAlive !== undefined ? prevAlive : true,
        isRest: false,
        material: 'glass-bubble',
        color: '#8EA8C3',
        rimColor: '#DCE8F5',
        timbre: 'single',
        hasComma: false
      };
      this.entities.push(ent);
      this.entityMap.set(id, ent);
    });

    // Dynamic chain/rest/aim/flight/restore state
    this.activeChain = null;   // { group, order: [id0,id1,id2,id3], stepIndex, elapsedMs, sourcePoint }
    this.visitedGroups = new Set();
    this.chainPath = [];       // Records center coordinates visited for celebratory path constellation
    this.memory = [];          // Miniatures: [{ sourceId, group, color, rimColor, hasComma }]
    this.restEntityId = null;
    this.restRemainingMs = 0;
    this.restTimerSuspended = false;
    this.restNudgeDone = false;

    this.pointer = null;       // Single captured pointer state
    this.twoTapSelectedRest = false;
    this.keyboardFocusId = 'A3';
    this.flight = null;        // { x, y, vx, vy, elapsedMs, bounces, radius, originId }
    this.restore = null;       // { elapsedMs, durationMs, restoreSinglesAfter, groupsToRestore: [] }
    this.bouncesInCurrentChain = 0;
    this._lastGoalCountBeforeRun = this.goalsCompleted.filter(Boolean).length;
    this._updateFloatingPositions();
  }

  setVariant(variant) {
    if (!this.baseConfig.variants[variant]) return;
    this.variant = variant;
    this.currentGoalIndex = 0;
    this.bestChainInTrial = 0;
    this.goalsCompleted = [false, false, false];
    this.quietSkyUnlocked = false;
    this._prevSingleAlive = null;
    this._initBoard(variant, true);
    this._emit('variant_change', { variant });
  }

  restartTrial(resetAllGoals = false) {
    if (resetAllGoals) {
      this.currentGoalIndex = 0;
      this.goalsCompleted = [false, false, false];
      this.quietSkyUnlocked = false;
    }
    this.bestChainInTrial = 0;
    this._prevSingleAlive = null;
    this._initBoard(this.variant, true);
    this._emit('trial_reset', { variant: this.variant, goalIndex: this.currentGoalIndex });
  }

  setMotionConfig({ motionMode, driftScale, aimSlowMo } = {}) {
    if (motionMode && ['calma', 'respiro', 'corrente'].includes(motionMode)) {
      this.motionMode = motionMode;
    }
    if (typeof driftScale === 'number' && Number.isFinite(driftScale)) {
      this.driftScale = Math.max(0, Math.min(1.6, driftScale));
    }
    if (typeof aimSlowMo === 'number' && Number.isFinite(aimSlowMo)) {
      this.aimSlowMo = Math.max(0, Math.min(1, aimSlowMo));
    }
    this._updateFloatingPositions();
    this._emit('motion_change', {
      motionMode: this.motionMode,
      driftScale: this.driftScale,
      aimSlowMo: this.aimSlowMo
    });
  }

  setPrefs(partial) {
    Object.assign(this.prefs, partial);
    if (!this.prefs.twoTapMode) this.twoTapSelectedRest = false;
    if (this.prefs.reducedMotion) {
      this._updateFloatingPositions();
    }
  }

  setPaused(paused) {
    const next = Boolean(paused);
    if (this.paused === next) return;
    this.paused = next;
    if (this.paused) {
      this._releasePointerWithoutPop('pause');
      this._emit('pause', {});
    } else {
      this._emit('resume', {});
    }
  }

  /**
   * Called on focus loss, blur, orientation change, or pointer cancel:
   * freezes match and releases grip without popping!
   */
  handleInterrupt(reason = 'blur') {
    this._releasePointerWithoutPop(reason);
    if (reason === 'blur' || reason === 'visibility') {
      this.setPaused(true);
    }
  }

  _releasePointerWithoutPop(reason) {
    if (this.pointer) {
      const wasAiming = this.state === 'aiming';
      this.pointer = null;
      if (wasAiming && this.restEntityId) {
        this.state = 'rest';
        this._emit('aim_cancel', { reason });
      }
    }
    this.twoTapSelectedRest = false;
  }

  getEntity(id) {
    return this.entityMap.get(id) || null;
  }

  getRestEntity() {
    return this.restEntityId ? this.entityMap.get(this.restEntityId) : null;
  }

  /**
   * Returns the future Resto node ID if a ring node is pressed/targeted.
   * Rule: always the node immediately preceding the touched node clockwise: (index + 3) % 4.
   */
  getFutureRestId(nodeId) {
    const ent = this.entityMap.get(nodeId);
    if (!ent || ent.kind !== 'ring') return null;
    const prevIdx = (ent.index + 3) % 4;
    return `${ent.group}${prevIdx}`;
  }

  /**
   * Hit test in logical field coordinates (360 x 640) using grabRadius (24) / restRadius (27).
   * Stable deterministic priority: Resto first, then closest center, then stable ID.
   */
  pickEntityAt(x, y) {
    let best = null;
    let bestDist = Infinity;

    for (const ent of this.entities) {
      if (!ent.alive) continue;
      const hitR = ent.isRest ? Math.max(this.baseConfig.restRadius, this.baseConfig.grabRadius) : this.baseConfig.grabRadius;
      const d = Math.hypot(x - ent.x, y - ent.y);
      if (d <= hitR) {
        if (ent.isRest) return ent;
        if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && (!best || ent.id < best.id))) {
          best = ent;
          bestDist = d;
        }
      }
    }
    return best;
  }

  /**
   * Computes launch velocity from finger displacement (dx, dy) = (pointerPos - grabPoint).
   * Launch direction is OPPOSITE to finger displacement.
   * Pull < minPull (12) returns null (no launch).
   * Pull in [12..68] scales speed linearly from 410 to 900 u/s, saturated at 900 above 68.
   */
  computeLaunchVelocity(pullDx, pullDy) {
    const cfg = this.baseConfig;
    const pullMag = Math.hypot(pullDx, pullDy);
    if (pullMag < cfg.minPull) return null;

    const clamped = Math.min(pullMag, cfg.fullPull);
    const t = (clamped - cfg.minPull) / Math.max(1e-6, cfg.fullPull - cfg.minPull);
    const speed = cfg.speedMin + t * (cfg.speedMax - cfg.speedMin);
    const dirX = -pullDx / pullMag;
    const dirY = -pullDy / pullMag;
    return {
      vx: dirX * speed,
      vy: dirY * speed,
      speed,
      pullMag,
      ratio: Math.min(1, pullMag / cfg.fullPull)
    };
  }

  /**
   * Computes exact finger pull (dx, dy) needed to launch Resto directly toward (tx, ty) at full speed.
   * Used by Two-Tap accessibility mode and keyboard targeting.
   */
  computeFullPullToward(originX, originY, targetX, targetY) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy) || 1;
    const full = this.baseConfig.fullPull;
    return {
      dx: -(dx / dist) * full,
      dy: -(dy / dist) * full
    };
  }

  /**
   * Shared deterministic swept-collision step used IDENTICALLY by BOTH predictTrajectory() and real flight!
   * Advances state { x, y, vx, vy, elapsedMs, bounces } by dtSec seconds.
   * Returns { event: null | { kind: 'impact'|'wall_bounce'|'wall_stop'|'timeout', ... } }
   */
  _stepFlightCore(f, dtSec, targets, maxFlightMs) {
    const cfg = this.baseConfig;
    const [fieldW, fieldH] = cfg.field;
    const restR = cfg.restRadius;
    const minX = restR;
    const maxX = fieldW - restR;
    const minY = restR;
    const maxY = fieldH - restR;

    let remDt = dtSec;
    const events = [];

    for (let iter = 0; iter < 4 && remDt > 1e-7; iter++) {
      const remainingMs = maxFlightMs - f.elapsedMs;
      if (remainingMs <= 1e-6) {
        events.push({ kind: 'timeout', x: f.x, y: f.y });
        return events;
      }

      const stepSec = Math.min(remDt, remainingMs / 1000);
      const x1 = f.x + f.vx * stepSec;
      const y1 = f.y + f.vy * stepSec;

      // 1. Check all alive targets via swept circle intersection
      let hitTarget = null;
      let hitT = Infinity;
      for (const tEnt of targets) {
        const R = restR + tEnt.radius;
        const t = intersectSegmentCircle(f.x, f.y, x1, y1, tEnt.x, tEnt.y, R);
        if (t !== null) {
          if (t < hitT - 1e-9 || (Math.abs(t - hitT) <= 1e-9 && (!hitTarget || tEnt.id < hitTarget.id))) {
            hitT = t;
            hitTarget = tEnt;
          }
        }
      }

      // 2. Check inner wall bounds
      const wallHit = intersectSegmentWalls(f.x, f.y, x1, y1, minX, maxX, minY, maxY);

      // Compare earliest event (bubble impact wins tie over wall)
      if (hitTarget && (!wallHit || hitT <= wallHit.t + 1e-9)) {
        f.x = f.x + (x1 - f.x) * hitT;
        f.y = f.y + (y1 - f.y) * hitT;
        f.elapsedMs += stepSec * hitT * 1000;
        events.push({ kind: 'impact', target: hitTarget, x: f.x, y: f.y });
        return events;
      }

      if (wallHit) {
        f.x = Math.max(minX, Math.min(maxX, wallHit.x));
        f.y = Math.max(minY, Math.min(maxY, wallHit.y));
        f.elapsedMs += stepSec * wallHit.t * 1000;
        remDt -= stepSec * wallHit.t;

        if (f.bounces < cfg.wallBounces) {
          f.bounces += 1;
          if (wallHit.axis === 'x') f.vx = -f.vx;
          else f.vy = -f.vy;
          // Nudge slightly inward to avoid re-triggering the same wall at t=0
          f.x = Math.max(minX + 1e-4, Math.min(maxX - 1e-4, f.x));
          f.y = Math.max(minY + 1e-4, Math.min(maxY - 1e-4, f.y));
          events.push({ kind: 'wall_bounce', x: f.x, y: f.y, axis: wallHit.axis, bounceCount: f.bounces });
        } else {
          events.push({ kind: 'wall_stop', x: f.x, y: f.y, axis: wallHit.axis });
          return events;
        }
      } else {
        f.x = x1;
        f.y = y1;
        f.elapsedMs += stepSec * 1000;
        remDt -= stepSec;
      }
    }

    if (f.elapsedMs >= maxFlightMs - 1e-6) {
      events.push({ kind: 'timeout', x: f.x, y: f.y });
    }
    return events;
  }

  /**
   * Pure deterministic floating position for any entity at a given driftClockSec.
   * Zero randomness — identical at 30 / 60 / 120 FPS and shared between live flight & aim preview!
   */
  _computeFloatingPos(ent, clockSec) {
    if (this.motionMode === 'calma' || this.prefs.reducedMotion || this.driftScale <= 0.001) {
      return { x: ent.homeX, y: ent.homeY };
    }

    const [fw, fh] = this.baseConfig.field;
    const isCorrente = this.motionMode === 'corrente';
    const s = this.driftScale;

    let x = ent.homeX;
    let y = ent.homeY;

    if (ent.kind === 'ring' && ent.group) {
      const center = this.ringCenters[ent.group] || { x: ent.homeX, y: ent.homeY };
      const groupIdx = ent.group === 'A' ? 0 : (ent.group === 'B' ? 1 : 2);
      const ph = groupIdx * 2.094 + 0.45;

      // Coherent constellation sway (gentle Lissajous float + subtle slow rotation + radial breath)
      const ampX = (isCorrente ? 13.0 : 8.2) * s;
      const ampY = (isCorrente ? 15.0 : 10.2) * s;
      const freqX = isCorrente ? 0.78 : 0.46;
      const freqY = isCorrente ? 0.61 : 0.37;
      const gx = Math.sin(clockSec * freqX + ph) * ampX;
      const gy = Math.cos(clockSec * freqY + ph * 1.25) * ampY;

      const rotAmp = (isCorrente ? 0.105 : 0.062) * s;
      const rot = Math.sin(clockSec * (isCorrente ? 0.56 : 0.38) + ph) * rotAmp;
      const breath = 1 + Math.sin(clockSec * (isCorrente ? 0.98 : 0.72) + ph) * (isCorrente ? 0.042 : 0.028) * s;

      const rx = (ent.homeX - center.x) * breath;
      const ry = (ent.homeY - center.y) * breath;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      // Subtle individual droplet micro-bob so every bubble feels organically buoyant
      const bobAmp = (isCorrente ? 3.0 : 1.9) * s;
      const mx = Math.sin(clockSec * (isCorrente ? 1.45 : 1.05) + ent.index * 1.65 + ph) * bobAmp;
      const my = Math.cos(clockSec * (isCorrente ? 1.25 : 0.92) + ent.index * 2.05 + ph) * bobAmp;

      x = center.x + (rx * cosR - ry * sinR) + gx + mx;
      y = center.y + (rx * sinR + ry * cosR) + gy + my;
    } else {
      // Free singles drift along wider dreamy orbital / wave currents, opening & closing lanes!
      const idx = ent.index || 0;
      const ph = idx * 1.37 + 0.8;
      const ampX = (isCorrente ? 23.0 : 13.5) * s;
      const ampY = (isCorrente ? 25.0 : 16.5) * s;
      const fx = (isCorrente ? 0.86 : 0.54) + idx * 0.055;
      const fy = (isCorrente ? 0.71 : 0.44) + idx * 0.048;

      x = ent.homeX + Math.sin(clockSec * fx + ph) * ampX + Math.cos(clockSec * fx * 0.48 + idx) * (ampX * 0.28);
      y = ent.homeY + Math.cos(clockSec * fy + ph * 1.2) * ampY + Math.sin(clockSec * fy * 0.52 + idx) * (ampY * 0.22);
    }

    const margin = (ent.isRest ? this.baseConfig.restRadius : this.baseConfig.radius) + 6;
    x = Math.max(margin, Math.min(fw - margin, x));
    y = Math.max(margin, Math.min(fh - margin, y));
    return { x, y };
  }

  _updateFloatingPositions() {
    if (!this.entities) return;
    const clockSec = this.driftClockMs / 1000;
    const lockRestWhileAiming = this.state === 'aiming' && this.restEntityId;

    for (const ent of this.entities) {
      if (!ent.alive) continue;
      if (lockRestWhileAiming && ent.id === this.restEntityId) continue;
      const pos = this._computeFloatingPos(ent, clockSec);
      ent.x = pos.x;
      ent.y = pos.y;
    }
  }

  _getFlightTargets(excludeId) {
    return this.entities.filter(e => e.alive && e.id !== excludeId);
  }

  /**
   * Predicts exact trajectory using the IDENTICAL fixed-step solver and moving-target
   * floating positions as real flight!
   * Returns { points: [{x,y}], hitEntity, futureRestId, bouncePoint, outcome, launch }
   */
  predictTrajectory(pullDx, pullDy) {
    const rest = this.getRestEntity();
    if (!rest) return null;
    const launch = this.computeLaunchVelocity(pullDx, pullDy);
    if (!launch) return null;

    const cfg = this.baseConfig;
    const rawTargets = this._getFlightTargets(rest.id);
    const isFloating = this.motionMode !== 'calma' && !this.prefs.reducedMotion && this.driftScale > 0.001;
    const targets = isFloating
      ? rawTargets.map(t => ({ ...t, _orig: t }))
      : rawTargets;

    const sim = {
      x: rest.x,
      y: rest.y,
      vx: launch.vx,
      vy: launch.vy,
      elapsedMs: 0,
      bounces: 0
    };

    const points = [{ x: sim.x, y: sim.y }];
    let bouncePoint = null;
    let hitEntity = null;
    let outcome = 'timeout';
    const dtSec = FIXED_STEP_MS / 1000;
    let simDriftMs = this.driftClockMs;

    for (let step = 0; step < 600; step++) {
      if (isFloating) {
        simDriftMs += FIXED_STEP_MS * this.flightDriftRate;
        const cSec = simDriftMs / 1000;
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          const pos = this._computeFloatingPos(t._orig, cSec);
          t.x = pos.x;
          t.y = pos.y;
        }
      }

      const evts = this._stepFlightCore(sim, dtSec, targets, cfg.flightMs);
      if (step % 4 === 0) points.push({ x: sim.x, y: sim.y });

      let done = false;
      for (const ev of evts) {
        if (ev.kind === 'wall_bounce') {
          bouncePoint = { x: ev.x, y: ev.y };
          points.push({ x: ev.x, y: ev.y });
        } else if (ev.kind === 'impact') {
          hitEntity = ev.target._orig || ev.target;
          outcome = 'impact';
          points.push({ x: ev.x, y: ev.y });
          done = true;
          break;
        } else if (ev.kind === 'wall_stop' || ev.kind === 'timeout') {
          outcome = ev.kind;
          points.push({ x: ev.x, y: ev.y });
          done = true;
          break;
        }
      }
      if (done) break;
    }

    const futureRestId = hitEntity && hitEntity.kind === 'ring' && !this.visitedGroups.has(hitEntity.group)
      ? this.getFutureRestId(hitEntity.id)
      : null;

    return {
      points,
      hitEntity,
      futureRestId,
      bouncePoint,
      outcome,
      launch
    };
  }

  // =========================================================================
  // POINTER INPUT CONTRACT (Single Captured Pointer, Zero Ambiguity)
  // =========================================================================

  pointerDown(x, y, pointerId = 1) {
    if (this.paused) return;
    if (this.pointer && this.pointer.id !== pointerId) return; // Single pointer capture!

    const hit = this.pickEntityAt(x, y);

    // Two-Tap Accessibility Mode handling when a Resto is already selected
    if (this.prefs.twoTapMode && this.state === 'rest' && this.twoTapSelectedRest) {
      const rest = this.getRestEntity();
      if (!hit) {
        this.twoTapSelectedRest = false;
        this._emit('aim_cancel', { reason: 'two_tap_empty' });
        return;
      }
      if (rest && hit.id === rest.id) {
        this.twoTapSelectedRest = false;
        this._bloomRest('tap');
        return;
      }
      if (rest) {
        this.twoTapSelectedRest = false;
        const pull = this.computeFullPullToward(rest.x, rest.y, hit.x, hit.y);
        this._launchRest(pull.dx, pull.dy);
        return;
      }
    }

    if (!hit) return;

    // During chain, flight, or restoring: tactile press feedback only, never open a 2nd group!
    if (this.state === 'chain' || this.state === 'flight' || this.state === 'restoring') {
      this._emit('press_blocked', { entityId: hit.id, x, y });
      return;
    }

    // During rest state: touching another intact group pulses it without starting a 2nd chain
    if (this.state === 'rest' && hit.kind === 'ring' && !hit.isRest) {
      this._emit('group_pulse', { entityId: hit.id, group: hit.group });
      return;
    }

    // First still press on Resto suspends its expiry timer!
    if (this.state === 'rest' && hit.isRest) {
      this.restTimerSuspended = true;
    }

    const futureRestId = (this.state === 'ready' && hit.kind === 'ring')
      ? this.getFutureRestId(hit.id)
      : null;

    this.pointer = {
      id: pointerId,
      entityId: hit.id,
      startX: x,
      startY: y,
      x,
      y,
      downTimeMs: this.simTimeMs,
      exceededSlop: false,
      holdTriggered: false,
      futureRestId
    };

    this._emit('press', { entityId: hit.id, x, y, futureRestId, isRest: hit.isRest });
  }

  pointerMove(x, y, pointerId = 1) {
    if (this.paused || !this.pointer || this.pointer.id !== pointerId) return;
    const p = this.pointer;
    p.x = x;
    p.y = y;

    const dx = x - p.startX;
    const dy = y - p.startY;
    const dist = Math.hypot(dx, dy);

    if (dist >= this.baseConfig.dragSlop) {
      p.exceededSlop = true;
      const ent = this.getEntity(p.entityId);
      if (ent && ent.isRest && (this.state === 'rest' || this.state === 'aiming')) {
        if (this.state !== 'aiming') {
          this.state = 'aiming';
          this._emit('aim_start', { entityId: ent.id });
        }
      }
    }
  }

  pointerUp(x, y, pointerId = 1) {
    if (this.paused || !this.pointer || this.pointer.id !== pointerId) return;
    const p = this.pointer;
    p.x = x;
    p.y = y;
    const dx = x - p.startX;
    const dy = y - p.startY;
    const dist = Math.hypot(dx, dy);
    const heldMs = this.simTimeMs - p.downTimeMs;
    const ent = this.getEntity(p.entityId);
    this.pointer = null;

    if (!ent || !ent.alive) {
      if (this.state === 'aiming') this.state = 'rest';
      return;
    }

    const cfg = this.baseConfig;

    // Case 1: Aiming or interacting with Resto
    if (ent.isRest && (this.state === 'rest' || this.state === 'aiming')) {
      const wasAiming = this.state === 'aiming';
      if (wasAiming) {
        if (dist >= cfg.minPull) {
          this._launchRest(dx, dy);
        } else {
          // Returned under minPull after exceeding dragSlop -> cancel aim WITHOUT popping!
          this.state = 'rest';
          this._emit('aim_cancel', { reason: 'under_min_pull' });
        }
        return;
      }

      // Still release on Resto (< dragSlop)
      if (dist >= cfg.dragSlop) {
        // Moved >= 8 but < 12 -> cancel without popping
        this.state = 'rest';
        this._emit('aim_cancel', { reason: 'under_min_pull' });
        return;
      }

      if (heldMs >= cfg.holdMs) {
        // Still release after 400ms preserves Resto without popping!
        this.state = 'rest';
        this._emit('rest_preserved', { entityId: ent.id, heldMs });
        return;
      }

      // Two-tap mode: first tap selects Resto (unless it's already the final 3rd Resto!)
      if (this.prefs.twoTapMode && this.visitedGroups.size < cfg.maxGroups) {
        this.twoTapSelectedRest = true;
        this._emit('aim_start', { entityId: ent.id, twoTap: true });
        return;
      }

      // Quick tap on Resto -> bloom!
      this._bloomRest('tap');
      return;
    }

    // Case 2: Normal bubble (free single or intact ring node)
    // Dragging beyond dragSlop (8) on a normal bubble deforms and snaps back WITHOUT popping!
    if (p.exceededSlop || dist >= cfg.dragSlop) {
      this._emit('drag_release_cancel', { entityId: ent.id });
      return;
    }

    const isHold = heldMs >= cfg.holdMs;

    if (ent.kind === 'single') {
      this._popSingle(ent, isHold);
      return;
    }

    if (ent.kind === 'ring' && this.state === 'ready') {
      if (isHold) {
        // Hold >= 400ms on a group adds radial wave on free singles within popRadius AND starts normal chain!
        this._popSinglesInRadius(ent.x, ent.y, cfg.popRadius, 'hold_wave');
      }
      this._startChain(ent, isHold);
    }
  }

  // Keyboard spatial navigation (Arrow keys, Enter, Escape)
  handleKey(key) {
    if (this.paused) return false;
    const alive = this.entities.filter(e => e.alive);
    if (!alive.length) return false;

    if (key === 'Escape') {
      if (this.twoTapSelectedRest || this.state === 'aiming') {
        this._releasePointerWithoutPop('escape');
        return true;
      }
      return false;
    }

    if (key === 'Enter' || key === ' ') {
      const target = this.getEntity(this.keyboardFocusId) || alive[0];
      if (!target || !target.alive) return false;
      const prevTwoTap = this.prefs.twoTapMode;
      if (this.state === 'rest') this.prefs.twoTapMode = true;
      this.pointerDown(target.x, target.y, 99);
      this.pointerUp(target.x, target.y, 99);
      if (this.state !== 'rest') this.prefs.twoTapMode = prevTwoTap;
      return true;
    }

    const dirs = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    };
    const dir = dirs[key];
    if (!dir) return false;

    const cur = this.getEntity(this.keyboardFocusId) || this.getRestEntity() || alive[0];
    let best = null;
    let bestScore = Infinity;
    for (const cand of alive) {
      if (cand.id === cur.id) continue;
      const vx = cand.x - cur.x;
      const vy = cand.y - cur.y;
      const proj = vx * dir[0] + vy * dir[1];
      if (proj <= 8) continue;
      const perp = Math.abs(vx * -dir[1] + vy * dir[0]);
      const score = proj + perp * 2.2;
      if (score < bestScore) { bestScore = score; best = cand; }
    }
    if (best) {
      this.keyboardFocusId = best.id;
      this._emit('focus_move', { entityId: best.id });
    }
    return true;
  }

  // =========================================================================
  // GAMEPLAY TRANSITIONS
  // =========================================================================

  _popSingle(ent, isHold) {
    if (!ent.alive) return;
    ent.alive = false;
    this._emit('pop_single', {
      entityId: ent.id,
      x: ent.x,
      y: ent.y,
      isHold,
      nearestGroup: this._findNearestIntactGroup(ent.x, ent.y)
    });

    if (isHold) {
      this._popSinglesInRadius(ent.x, ent.y, this.baseConfig.popRadius, 'hold_wave');
    }
  }

  _popSinglesInRadius(cx, cy, radius, reason) {
    const popped = [];
    for (const ent of this.entities) {
      if (ent.kind !== 'single' || !ent.alive) continue;
      if (Math.hypot(ent.x - cx, ent.y - cy) <= radius + 1e-6) {
        ent.alive = false;
        popped.push(ent.id);
        this._emit('pop_single', { entityId: ent.id, x: ent.x, y: ent.y, reason });
      }
    }
    return popped;
  }

  _findNearestIntactGroup(x, y) {
    let bestGroup = null;
    let bestDist = Infinity;
    for (const g of ['A', 'B', 'C']) {
      if (this.visitedGroups.has(g)) continue;
      const nodes = this.entities.filter(e => e.group === g && e.alive);
      if (!nodes.length) continue;
      const cx = nodes.reduce((s, n) => s + n.x, 0) / nodes.length;
      const cy = nodes.reduce((s, n) => s + n.y, 0) / nodes.length;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestDist) { bestDist = d; bestGroup = g; }
    }
    return bestGroup;
  }

  _startChain(startEnt, triggeredByHold = false) {
    const g = startEnt.group;
    if (this.visitedGroups.has(g)) return;

    this.visitedGroups.add(g);
    this.state = 'chain';
    const order = [0, 1, 2, 3].map(offset => `${g}${(startEnt.index + offset) % 4}`);
    this.chainPath.push({ x: startEnt.x, y: startEnt.y, group: g, entityId: startEnt.id });

    this.activeChain = {
      group: g,
      order,
      stepIndex: 0,
      elapsedMs: 0,
      triggeredByHold
    };

    this._emit('chain_start', {
      group: g,
      order,
      groupsVisited: this.visitedGroups.size,
      triggeredByHold
    });

    // Step 0 happens immediately at t = 0ms!
    this._executeChainStep(0);
  }

  _executeChainStep(stepIdx) {
    const ch = this.activeChain;
    if (!ch) return;
    const ent = this.getEntity(ch.order[stepIdx]);
    if (!ent) return;

    if (stepIdx < 3) {
      ent.alive = false;
      this.memory.push({
        sourceId: ent.id,
        group: ent.group,
        color: ent.color,
        rimColor: ent.rimColor,
        timbre: ent.timbre,
        hasComma: ent.hasComma
      });
      this._emit('chain_pop', {
        entityId: ent.id,
        group: ent.group,
        stepIndex: stepIdx,
        timbre: ent.timbre,
        x: ent.x,
        y: ent.y,
        hasComma: ent.hasComma,
        memoryCount: this.memory.length
      });
      ch.stepIndex = stepIdx + 1;
    } else {
      // Step 3 (480ms): 4th node swells into the Resto!
      ent.isRest = true;
      ent.radius = this.baseConfig.restRadius;
      this.restEntityId = ent.id;
      this.restRemainingMs = this.baseConfig.restMs;
      this.restTimerSuspended = false;
      this.restNudgeDone = false;
      this.activeChain = null;
      this.state = 'rest';
      this.keyboardFocusId = ent.id;

      if (this.firstRestBornMs === null) {
        this.firstRestBornMs = this.simTimeMs;
      }

      const chainLen = this.visitedGroups.size;
      const reachedGoals = this._recordChainProgress(chainLen);

      this._emit('rest_born', {
        entityId: ent.id,
        group: ent.group,
        x: ent.x,
        y: ent.y,
        timbre: ent.timbre,
        chainLength: chainLen,
        memoryCount: this.memory.length,
        reachedGoals,
        isFinalThird: chainLen >= this.baseConfig.maxGroups,
        nearestGroup: this._findNearestIntactGroup(ent.x, ent.y)
      });
    }
  }

  _recordChainProgress(chainLen) {
    if (chainLen > this.bestChainInTrial) this.bestChainInTrial = chainLen;
    if (
      chainLen > this.bestChainOverall ||
      (chainLen === this.bestChainOverall && this.bouncesInCurrentChain > this.bestBouncesOverall)
    ) {
      this.bestChainOverall = chainLen;
      this.bestBouncesOverall = this.bouncesInCurrentChain;
    }

    const newlyReached = [];
    this.baseConfig.goals.forEach((goalReq, idx) => {
      if (chainLen >= goalReq && !this.goalsCompleted[idx]) {
        this.goalsCompleted[idx] = true;
        newlyReached.push(idx);
        this._emit('goal_reached', { goalIndex: idx, goalValue: goalReq, chainLength: chainLen });
      }
    });

    // Advance active trial pointer past any conquered goals
    while (this.currentGoalIndex < 2 && this.goalsCompleted[this.currentGoalIndex]) {
      this.currentGoalIndex += 1;
    }
    return newlyReached;
  }

  _launchRest(pullDx, pullDy) {
    const rest = this.getRestEntity();
    if (!rest) return;
    const launch = this.computeLaunchVelocity(pullDx, pullDy);
    if (!launch) {
      this.state = 'rest';
      this._emit('aim_cancel', { reason: 'under_min_pull' });
      return;
    }

    if (this.firstRestGrabDelayMs === null && this.firstRestBornMs !== null) {
      this.firstRestGrabDelayMs = Math.max(0, this.simTimeMs - this.firstRestBornMs);
    }

    rest.alive = false;
    rest.isRest = false;
    this.restEntityId = null;
    this.state = 'flight';

    this.flight = {
      originId: rest.id,
      group: rest.group,
      color: rest.color,
      rimColor: rest.rimColor,
      x: rest.x,
      y: rest.y,
      vx: launch.vx,
      vy: launch.vy,
      speed: launch.speed,
      elapsedMs: 0,
      bounces: 0,
      radius: this.baseConfig.restRadius
    };

    this._emit('launch', {
      originId: rest.id,
      x: rest.x,
      y: rest.y,
      vx: launch.vx,
      vy: launch.vy,
      speed: launch.speed,
      memoryCount: this.memory.length
    });
  }

  _bloomRest(reason = 'tap') {
    const rest = this.getRestEntity();
    if (!rest) return;
    const cx = rest.x;
    const cy = rest.y;
    const isFinalThree = this.visitedGroups.size >= this.baseConfig.maxGroups;

    if (reason === 'tap' && this.visitedGroups.size === 1) {
      this.inPlacePopCount += 1;
    }

    rest.alive = false;
    rest.isRest = false;
    this.restEntityId = null;

    // Pop free singles within popRadius = 100 (center-to-center, no cascading radial pops)
    const clearedSingles = this._popSinglesInRadius(cx, cy, this.baseConfig.popRadius, 'rest_bloom');

    if (isFinalThree) {
      this.quietSkyUnlocked = true;
    }

    this._emit('rest_bloom', {
      entityId: rest.id,
      x: cx,
      y: cy,
      reason,
      chainLength: this.visitedGroups.size,
      isFinalThree,
      memory: [...this.memory],
      chainPath: [...this.chainPath],
      clearedSingles
    });

    this._beginRestore(isFinalThree);
  }

  _concludeFlightMiss(x, y, reason, hitSingle = null) {
    if (hitSingle) {
      hitSingle.alive = false;
      this._emit('impact_single', { entityId: hitSingle.id, x: hitSingle.x, y: hitSingle.y });
    }
    this._emit('launch_miss', {
      x,
      y,
      reason,
      chainLength: this.visitedGroups.size,
      memory: [...this.memory]
    });
    this.flight = null;
    this._beginRestore(false);
  }

  _beginRestore(advanceTrialSingles) {
    const groupsToRestore = Array.from(this.visitedGroups);
    const goalConqueredThisRun = this.goalsCompleted.some((done, idx) => done && idx >= this._lastGoalCountBeforeRun);
    const shouldRestoreSingles = Boolean(advanceTrialSingles || goalConqueredThisRun);

    this.state = 'restoring';
    this.restore = {
      elapsedMs: 0,
      durationMs: this.baseConfig.restoreMs,
      restoreSinglesAfter: shouldRestoreSingles,
      groupsToRestore
    };

    this._emit('restore_start', {
      durationMs: this.baseConfig.restoreMs,
      groups: groupsToRestore,
      restoreSingles: shouldRestoreSingles
    });
  }

  _completeRestore() {
    const r = this.restore;
    this.restore = null;
    const cfg = this.baseConfig;

    // Reset used ring nodes cleanly in place — NEVER duplicate entities!
    for (const ent of this.entities) {
      if (ent.kind === 'ring') {
        ent.alive = true;
        ent.isRest = false;
        ent.radius = cfg.radius;
        ent.x = ent.homeX;
        ent.y = ent.homeY;
      } else if (ent.kind === 'single' && r && r.restoreSinglesAfter) {
        ent.alive = true;
        ent.x = ent.homeX;
        ent.y = ent.homeY;
      }
    }

    this.visitedGroups.clear();
    this.memory.length = 0;
    this.chainPath.length = 0;
    this.restEntityId = null;
    this.activeChain = null;
    this.flight = null;
    this.bouncesInCurrentChain = 0;
    this._lastGoalCountBeforeRun = this.goalsCompleted.filter(Boolean).length;
    this.state = 'ready';
    this._updateFloatingPositions();

    this._emit('restore_complete', {
      entityCount: this.entities.length,
      goalsCompleted: [...this.goalsCompleted],
      quietSkyUnlocked: this.quietSkyUnlocked
    });
  }

  // =========================================================================
  // FIXED-STEP SIMULATION ADVANCE (Identical at 30 / 60 / 120 FPS!)
  // =========================================================================

  step(deltaMs) {
    if (this.paused || deltaMs <= 0) return;
    // Clamp giant tab-resume jumps cleanly
    const clamped = Math.min(deltaMs, 250);
    this._accumulatorMs += clamped;

    while (this._accumulatorMs >= FIXED_STEP_MS - 1e-9) {
      this._stepFixed(FIXED_STEP_MS);
      this._accumulatorMs -= FIXED_STEP_MS;
    }
  }

  _stepFixed(dtMs) {
    this.simTimeMs += dtMs;
    const cfg = this.baseConfig;

    // Advance deterministic harmonic floating drift (slows gracefully during aim & flight!)
    if (this.motionMode !== 'calma' && !this.prefs.reducedMotion && this.driftScale > 0.001) {
      const driftRate = (this.state === 'aiming' || this.twoTapSelectedRest)
        ? this.aimSlowMo
        : (this.state === 'flight' ? this.flightDriftRate : 1.0);
      this.driftClockMs += dtMs * driftRate;
      this._updateFloatingPositions();
    }

    // Track hold threshold feedback on active pointer
    if (this.pointer && !this.pointer.holdTriggered && !this.pointer.exceededSlop) {
      if (this.simTimeMs - this.pointer.downTimeMs >= cfg.holdMs) {
        this.pointer.holdTriggered = true;
        this._emit('hold_armed', { entityId: this.pointer.entityId });
      }
    }

    // 1. Chain progression (0, 160, 320, 480ms)
    if (this.state === 'chain' && this.activeChain) {
      this.activeChain.elapsedMs += dtMs;
      const targetTime = this.activeChain.stepIndex * cfg.stepMs;
      if (this.activeChain.elapsedMs >= targetTime - 1e-6) {
        this._executeChainStep(this.activeChain.stepIndex);
      }
      return;
    }

    // 2. Resto waiting state (4500ms timer, suspended during aim/pause/relaxed/still press)
    if (this.state === 'rest' && this.restEntityId) {
      // Gentle self-tug nudge on 3rd Resto if first 2 were popped in place
      if (
        !this.restNudgeDone &&
        this.inPlacePopCount >= 2 &&
        this.visitedGroups.size === 1 &&
        this.restRemainingMs <= cfg.restMs - 650
      ) {
        this.restNudgeDone = true;
        const rest = this.getRestEntity();
        const nearestG = rest ? this._findNearestIntactGroup(rest.x, rest.y) : null;
        if (rest && nearestG) {
          this._emit('rest_nudge_hint', { entityId: rest.id, targetGroup: nearestG });
        }
      }

      const timerPaused = this.restTimerSuspended || this.prefs.relaxedTimer || this.twoTapSelectedRest;
      if (!timerPaused) {
        this.restRemainingMs -= dtMs;
        if (this.restRemainingMs <= 0) {
          this.restRemainingMs = 0;
          this._bloomRest('timeout');
        }
      }
      return;
    }

    // 3. Flight state (swept circle collision + 1 wall bounce + 1500ms cap)
    if (this.state === 'flight' && this.flight) {
      const f = this.flight;
      const targets = this._getFlightTargets(f.originId);
      const evts = this._stepFlightCore(f, dtMs / 1000, targets, cfg.flightMs);

      for (const ev of evts) {
        if (ev.kind === 'wall_bounce') {
          this.bouncesInCurrentChain += 1;
          this._emit('wall_bounce', { x: ev.x, y: ev.y, axis: ev.axis, bounces: ev.bounceCount });
        } else if (ev.kind === 'impact') {
          const t = ev.target;
          if (t.kind === 'ring' && !this.visitedGroups.has(t.group)) {
            this.flight = null;
            this._emit('impact_group', {
              entityId: t.id,
              group: t.group,
              x: t.x,
              y: t.y,
              memoryCount: this.memory.length
            });
            this._startChain(t, false);
          } else {
            this._concludeFlightMiss(ev.x, ev.y, 'hit_single', t);
          }
          return;
        } else if (ev.kind === 'wall_stop' || ev.kind === 'timeout') {
          this._concludeFlightMiss(ev.x, ev.y, ev.kind, null);
          return;
        }
      }
      return;
    }

    // 4. Restore transition (850ms)
    if (this.state === 'restoring' && this.restore) {
      this.restore.elapsedMs += dtMs;
      if (this.restore.elapsedMs >= this.restore.durationMs - 1e-6) {
        this._completeRestore();
      }
    }
  }
}
