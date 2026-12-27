/**
 * SOMNIA — Lucid Sphere Stage Engine (Santuario Dock, Arena Onirica & Scenari Giocabili)
 * Completely independent dream-universe engine: zero brand tie-ins, zero chatbots.
 */

import { drawBubble } from './bubble-renderer.js';
import { getContentMeta } from './content-renderer.js';

export const SPHERE_LORE = {
  'alba-glass':     { title: 'Alba — Soglia del Risveglio', subtitle: 'Vetro lucido del primo istante in cui ti accorgi di stare sognando.', badge: 'SOGNO LUCIDO' },
  'ricordo-amber':  { title: 'Ricordo — Ambra della Memoria', subtitle: 'Gel caldo ed elastico che custodisce frammenti d’infanzia e nostalgia.', badge: 'SOGNO LUCIDO' },
  'marea-dew':      { title: 'Marea — Corrente Subconscia', subtitle: 'Menisco liquido trasparente: segue le onde silenziose del pensiero.', badge: 'SOGNO LUCIDO' },
  'eco-amethyst':   { title: 'Eco — Risonanza Interiore', subtitle: 'Opalescenza violetta che amplifica le vibrazioni emotive nello spazio.', badge: 'SOGNO LUCIDO' },
  'luce-pearl':     { title: 'Luce — Perla di Consapevolezza', subtitle: 'Nucleo di lucidità dorata: stabilizza il sogno e illumina il buio.', badge: 'SOGNO LUCIDO' },
  'brivido-heat':   { title: 'Brivido — Impulso Emotivo', subtitle: 'Gel termico in ebollizione: un battito improvviso nel cuore del sogno.', badge: 'SUBCONSCIO' },
  'quiete-frost':   { title: 'Quiete — Silenzio Cristallino', subtitle: 'Membrana di brina che sospende il rumore mentale in cristalli puri.', badge: 'SUBCONSCIO' },
  'nebbia-foam':    { title: 'Nebbia — Velo di Morfeo', subtitle: 'Micro-schiuma vellutata tra la veglia e il sonno profondo.', badge: 'SUBCONSCIO' },
  'scintilla-zest': { title: 'Scintilla — Intuizione Improvvisa', subtitle: 'Lampo creativo ad alta velocità che schiude nuove sinapsi.', badge: 'SUBCONSCIO' },
  'abisso-deep':    { title: 'Abisso — Sonno Profondo REM', subtitle: 'Densità notturna oceanica: risuona con un sub-drop cinematografico.', badge: 'SUBCONSCIO' },
  'prisma-film':    { title: 'Prisma — Percezione Mutevole', subtitle: 'Pellicola iridescente che cambia spettro seguendo il tuo sguardo.', badge: 'PARADOSSO' },
  'attrattore-mag': { title: 'Attrattore — Gravità Emotiva', subtitle: 'Attira o respinge sfere e particelle vicine come un pensiero ossessivo.', badge: 'PARADOSSO' },
  'crisalide-shell':{ title: 'Crisalide — Difesa & Nucleo', subtitle: 'Tap 1 dissolve la corazza esterna; Tap 2 libera il nucleo. Hold fa doppio scoppio!', badge: 'PARADOSSO' },
  'miraggio-ghost': { title: 'Miraggio — Illusione a 3 Echi', subtitle: 'Spettro cromatico: in Hold >= 400ms si moltiplica in una catena di 3 echi!', badge: 'PARADOSSO' }
};

export const GAME_SCENARIOS = {
  sandbox: {
    id: 'sandbox',
    name: 'Sandbox Onirico',
    tagline: 'Esplorazione libera: plasma sfere, gravità, contenuti e scale musicali.',
    payloadPool: null,
    labPatch: null,
    audioPatch: null
  },
  'memory-weaver': {
    id: 'memory-weaver',
    name: 'Tessitore di Ricordi',
    tagline: 'Ricomponi le Visioni Lucide raccogliendo i 3 simboli giusti (+1500 pt)!',
    payloadPool: ['dream-eye', 'crescent-moon', 'ancient-key', 'crystal-gem', 'butterfly', 'heart-elixir'],
    visions: [
      { name: 'Risveglio della Soglia', needs: ['dream-eye', 'ancient-key', 'crescent-moon'] },
      { name: 'Metamorfosi di Psiche', needs: ['butterfly', 'crystal-gem', 'heart-elixir'] },
      { name: 'Specchio d’Argento', needs: ['dream-eye', 'crystal-gem', 'crescent-moon'] },
      { name: 'Portone dell’Alba', needs: ['ancient-key', 'butterfly', 'dream-eye'] }
    ],
    labPatch: { motionMode: 'organic', gravity: 0.42, trails: 0.24, chainReaction: false, payloadMechanics: true },
    audioPatch: { scale: 'pentatonic-major', reverb: 0.45 }
  },
  'paradox-threshold': {
    id: 'paradox-threshold',
    name: 'Soglia del Paradosso',
    tagline: 'Gravità Zero: purifica i Frammenti d’Incubo con Hold dorato, usa Clessidre Bullet-Time e Sinapsi!',
    payloadPool: ['shadow-thorn', 'shadow-thorn', 'chrono-hourglass', 'lightning-bolt', 'plasma-bomb', 'golden-coin', 'ancient-key', 'mystery-dice'],
    labPatch: { motionMode: 'zero-g', gravity: 0.0, trails: 0.36, chainReaction: true, particleCountMul: 1.5, payloadMechanics: true },
    audioPatch: { scale: 'pentatonic-minor', reverb: 0.52, delay: 0.3 }
  },
  'firefly-sanctuary': {
    id: 'firefly-sanctuary',
    name: 'Santuario delle Lucciole',
    tagline: 'Zen Cosmico: libera Lucciole e Farfalle di Psiche — voleranno a comporre musica nell’orbita!',
    payloadPool: ['firefly-spirit', 'butterfly', 'music-note', 'mini-planet', 'crystal-gem'],
    labPatch: { motionMode: 'orbital', gravity: 0.0, cursorField: 'attract', timeScale: 0.78, trails: 0.54, payloadMechanics: true },
    audioPatch: { scale: 'lydian-gold', reverb: 0.8, delay: 0.4 }
  }
};

export const DEFAULT_LAB_PARAMS = {
  bubbleScale: 1.0,
  rimThickness: 1.0,
  specularGloss: 1.0,
  opticalDensity: 1.0,
  wobbleBoost: 1.0,
  trails: 0.0,
  contentScale: 1.0,
  contentAnim: 'float',
  payloadMechanics: true,
  motionMode: 'organic',
  gravity: 0.35,
  cursorField: 'parallax',
  timeScale: 1.0,
  holdThresholdMs: 400,
  respawnDelayMs: 650,
  particleCountMul: 1.0,
  explosionSpeedMul: 1.0,
  shakeMul: 1.0,
  chainReaction: false,
  globalDoubleShell: false,
  globalGhost: false,
  globalMagnetic: false
};

export class StageEngine {
  constructor({ canvas, holdRingEl, config, audio, particles, callbacks }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.holdRingEl = holdRingEl;
    this.holdCircleEl = holdRingEl.querySelector('.hold-ring-progress');
    this.holdGlowEl = holdRingEl.querySelector('.hold-ring-tip');
    this.holdLabelEl = holdRingEl.querySelector('.hold-ring-label');
    this.config = config;
    this.audio = audio;
    this.particles = particles;
    this.callbacks = callbacks || {};

    this.mode = 'dock';
    this.dockFamily = 'lucid';
    this.scenarioId = 'sandbox';
    this.bubbles = [];
    this.fireflies = [];
    this.pointer = { x: 0, y: 0, active: false };
    this.heldBubble = null;
    this.holdStartMs = 0;
    this.lastHoldTickMs = 0;
    this.idCounter = 1;

    this.lab = { ...DEFAULT_LAB_PARAMS };

    this.buffs = {
      chronoUntil: 0,
      doubleNextPop: false
    };

    this.arena = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      comboExpiresAt: 0,
      popped: 0,
      turboPops: 0,
      purified: 0,
      loot: 0,
      firefliesFreed: 0,
      visionsCompleted: 0,
      anchors: 0,
      vision: null,
      visionCollected: [],
      paused: false,
      frenzy: false,
      lockedSpecId: null,
      lastSpawnMs: 0
    };

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.suspended = false;

    this._bindEvents();
    this.resize();
    this._rebuildDockBubbles();
    requestAnimationFrame((t) => this._loop(t));
  }

  setSuspended(suspended) {
    this.suspended = Boolean(suspended);
    if (this.suspended) {
      if (this.heldBubble) this._cancelHold();
      this.pointer.active = false;
      this.canvas.style.cursor = 'default';
    } else {
      this.resize();
      if (this.mode === 'dock') this._layoutDockBubbles();
    }
  }

  getEffectiveTimeScale(now = performance.now()) {
    if (now < this.buffs.chronoUntil) return Math.min(this.lab.timeScale, 0.34);
    return this.lab.timeScale;
  }

  setLabParams(partial) {
    Object.assign(this.lab, partial);
    this.particles.setParams({
      countMul: this.lab.particleCountMul,
      speedMul: this.lab.explosionSpeedMul,
      shakeMul: this.lab.shakeMul,
      timeScale: this.getEffectiveTimeScale()
    });
  }

  setScenario(scenarioId) {
    const sc = GAME_SCENARIOS[scenarioId] || GAME_SCENARIOS.sandbox;
    this.scenarioId = sc.id;
    this.fireflies.length = 0;
    this.buffs.chronoUntil = 0;
    this.buffs.doubleNextPop = false;

    if (sc.labPatch) this.setLabParams(sc.labPatch);
    if (sc.audioPatch) this.audio.setParams(sc.audioPatch);

    if (sc.id === 'memory-weaver') {
      this._pickNextVision();
    } else {
      this.arena.vision = null;
      this.arena.visionCollected = [];
    }

    if (sc.id !== 'sandbox' && this.mode !== 'arena') {
      this.setMode('arena');
    } else if (this.mode === 'arena') {
      this.bubbles = [];
      this._seedArenaInitial();
    }

    this.callbacks.onScenarioChange?.(sc);
    this._emitHudUpdate();
  }

  _pickNextVision() {
    const visions = GAME_SCENARIOS['memory-weaver'].visions;
    this.arena.vision = visions[this.arena.visionsCompleted % visions.length];
    this.arena.visionCollected = [];
  }

  updateBubbleSpec(specId, patch) {
    const spec = this.config.bubbles.find(b => b.id === specId);
    if (!spec) return null;
    Object.assign(spec, patch);
    this.bubbles.forEach(b => {
      if (b.spec.id === specId) {
        b.spec = spec;
        b.scaleVel += 0.14;
      }
    });
    return spec;
  }

  addCustomBubble(spec) {
    this.config.bubbles.push(spec);
    SPHERE_LORE[spec.id] = {
      title: `${spec.label} — Creazione Onirica`,
      subtitle: `Sfera forgiata nell'Atelier (${spec.material}, contenuto: ${getContentMeta(spec.content).label}).`,
      badge: 'ATELIER • CUSTOM'
    };
    if (this.mode === 'arena') {
      this.spawnTestBubble(spec.id, false);
    } else {
      this.dockFamily = 'all';
      this._rebuildDockBubbles();
    }
    return spec;
  }

  applyBulkContents(mode) {
    const thematic = {
      'alba-glass': 'dream-eye',
      'ricordo-amber': 'crescent-moon',
      'marea-dew': 'chrono-hourglass',
      'eco-amethyst': 'music-note',
      'luce-pearl': 'butterfly',
      'brivido-heat': 'shadow-thorn',
      'quiete-frost': 'crystal-gem',
      'nebbia-foam': 'heart-elixir',
      'scintilla-zest': 'lightning-bolt',
      'abisso-deep': 'mini-planet',
      'prisma-film': 'firefly-spirit',
      'attrattore-mag': 'golden-coin',
      'crisalide-shell': 'ancient-key',
      'miraggio-ghost': 'mystery-dice'
    };
    this.config.bubbles.forEach(b => {
      if (mode === 'empty') {
        b.content = 'none';
      } else if (mode === 'thematic') {
        b.content = thematic[b.id] || 'dream-eye';
      } else if (mode === 'random') {
        const pool = ['dream-eye', 'butterfly', 'crescent-moon', 'shadow-thorn', 'golden-coin', 'crystal-gem', 'ancient-key', 'heart-elixir', 'chrono-hourglass', 'plasma-bomb', 'lightning-bolt', 'mystery-dice', 'mini-planet', 'firefly-spirit', 'music-note'];
        b.content = pool[Math.floor(Math.random() * pool.length)];
      }
    });
    this.bubbles.forEach(b => { b.scaleVel += 0.16; });
  }

  _bindEvents() {
    window.addEventListener('resize', () => { if (!this.suspended) this.resize(); });
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => { if (!this.suspended) this.resize(); });
      this._ro.observe(this.canvas.parentElement);
    }

    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.suspended) return;
      const pos = getPos(e);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.active = true;

      let hitAny = false;
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        const hit = b.visible && !hitAny && this._hitTest(b, pos.x, pos.y);
        if (hit && !b.hovered) this.audio.playUIHover();
        b.hovered = hit;
        if (hit) hitAny = true;
      }
      this.canvas.style.cursor = hitAny ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (this.suspended) return;
      this.pointer.active = false;
      this.bubbles.forEach(b => { b.hovered = false; });
      if (this.heldBubble) this._cancelHold();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.suspended) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const pos = getPos(e);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.active = true;

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (b.visible && this._hitTest(b, pos.x, pos.y)) {
          this.canvas.setPointerCapture?.(e.pointerId);
          this._startHold(b);
          break;
        }
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.suspended) return;
      if (!this.heldBubble) return;
      const pos = getPos(e);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this._releaseHold();
    });

    this.canvas.addEventListener('pointercancel', () => {
      if (this.suspended) return;
      this._cancelHold();
    });
  }

  _hitTest(b, x, y) {
    const isDouble = b.spec.doublePop || this.lab.globalDoubleShell;
    const r = b.r * Math.max(0.55, b.scale) * this.lab.bubbleScale * (isDouble && !b.shellIntact ? 0.72 : 1.04);
    return Math.hypot(x - b.x, y - b.y) <= r;
  }

  resize() {
    if (this.suspended) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(300, rect.width);
    this.height = Math.max(260, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.mode === 'dock') this._layoutDockBubbles();
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this._cancelHold();
    this.mode = mode;
    this.particles.clear();
    this.fireflies.length = 0;
    if (mode === 'dock') {
      this._rebuildDockBubbles();
    } else {
      this.bubbles = [];
      this.arena.paused = false;
      this.arena.lastSpawnMs = 0;
      this._seedArenaInitial();
    }
    this.callbacks.onModeChange?.(mode);
    this._emitHudUpdate();
  }

  setDockFamily(family) {
    this.dockFamily = family;
    if (this.mode === 'dock') {
      this._cancelHold();
      this._rebuildDockBubbles();
    }
  }

  toggleArenaPause() { this.arena.paused = !this.arena.paused; return this.arena.paused; }
  toggleArenaFrenzy() { this.arena.frenzy = !this.arena.frenzy; return this.arena.frenzy; }

  resetArena() {
    this._cancelHold();
    this.particles.clear();
    this.fireflies.length = 0;
    this.bubbles = [];
    this.buffs.chronoUntil = 0;
    this.buffs.doubleNextPop = false;
    this.arena.score = 0;
    this.arena.combo = 0;
    this.arena.popped = 0;
    this.arena.turboPops = 0;
    this.arena.purified = 0;
    this.arena.loot = 0;
    this.arena.firefliesFreed = 0;
    this.arena.visionsCompleted = 0;
    this.arena.anchors = 0;
    this.arena.lockedSpecId = null;
    if (this.scenarioId === 'memory-weaver') this._pickNextVision();
    this._seedArenaInitial();
    this._emitHudUpdate();
  }

  spawnTestBubble(specId, lockOnly = false) {
    const spec = this.config.bubbles.find(b => b.id === specId);
    if (!spec) return;

    if (this.mode === 'arena') {
      if (lockOnly) this.arena.lockedSpecId = this.arena.lockedSpecId === specId ? null : specId;
      const cx = this.width * 0.5 + (Math.random() - 0.5) * Math.min(140, this.width * 0.22);
      const cy = this.height * 0.46 + (Math.random() - 0.5) * 60;
      const b = this._createBubbleEntity(spec, cx, cy, this.width < 600 ? 40 : 48, true, true);
      b.vx = (Math.random() - 0.5) * 0.65;
      b.vy = -0.35;
      this.bubbles.push(b);
      this.audio.playRespawn();
      this.particles.addFloatingText(cx, cy - b.r - 12, spec.label, '#F5E199', 0.95);
      this.callbacks.onBubbleSelect?.(spec, { source: 'quick-spawn' });
      this._emitHudUpdate();
    } else {
      if (this.dockFamily !== 'all' && this.dockFamily !== spec.family) {
        this.setDockFamily(spec.family);
      }
      const target = this.bubbles.find(b => b.spec.id === specId);
      if (target) {
        target.scaleVel += 0.24;
        this.callbacks.onBubbleSelect?.(spec, { source: 'dock-focus' });
      }
    }
  }

  triggerPreviewPop(specId, turbo = false) {
    const spec = this.config.bubbles.find(b => b.id === specId) || this.config.bubbles[0];
    const target = this.bubbles.find(b => b.visible && b.spec.id === spec.id);
    if (target) {
      this._popBubble(target, turbo, 0);
    } else {
      const cx = this.width * 0.46;
      const cy = this.height * 0.48;
      this.audio.playPop(spec.soundProfile, { turbo, normX: 0.46 });
      this.particles.emit(spec, cx, cy, 48 * this.lab.bubbleScale, { turbo });
      if (spec.content === 'firefly-spirit' || spec.content === 'butterfly') this._spawnFreedFirefly(cx, cy, spec.content === 'butterfly');
      this.particles.addFloatingText(cx, cy - 30, turbo ? `TURBO ${spec.label.toUpperCase()}!` : spec.label.toUpperCase(), '#F5E199', turbo ? 1.15 : 0.95);
    }
  }

  _getDockSpecs() {
    if (this.dockFamily === 'all') return this.config.bubbles;
    return this.config.bubbles.filter(b => b.family === this.dockFamily);
  }

  _rebuildDockBubbles() {
    const specs = this._getDockSpecs();
    this.bubbles = specs.map((spec) => this._createBubbleEntity(spec, this.width * 0.5, this.height * 0.5, 52, false, true));
    this._layoutDockBubbles();
    this.bubbles.forEach((b, i) => {
      b.scale = 0.01;
      b.respawnAt = performance.now() + i * 40;
      b.visible = false;
    });
  }

  _layoutDockBubbles() {
    const count = this.bubbles.length;
    if (!count) return;
    const isNarrow = this.width < 680;
    const padX = isNarrow ? 36 : 72;
    const usableW = Math.max(220, this.width - padX * 2);
    const usableH = Math.max(220, this.height - 92);

    if (count <= 5) {
      if (isNarrow && count > 3) {
        const rows = [this.bubbles.slice(0, 3), this.bubbles.slice(3)];
        const r = Math.min(44, usableW / 7.2);
        rows.forEach((row, rIdx) => {
          const cy = this.height * (rIdx === 0 ? 0.34 : 0.67);
          row.forEach((b, idx) => {
            const spacing = usableW / Math.max(1, row.length);
            b.anchorX = padX + spacing * (idx + 0.5);
            b.anchorY = cy;
            b.r = r;
            b.showInsideLabel = false;
          });
        });
      } else {
        const r = Math.min(60, Math.max(38, usableW / (count * 2.55)));
        const spacing = usableW / count;
        this.bubbles.forEach((b, idx) => {
          const norm = count > 1 ? (idx / (count - 1)) * 2 - 1 : 0;
          b.anchorX = padX + spacing * (idx + 0.5);
          b.anchorY = this.height * 0.48 + (1 - norm * norm) * -22;
          b.r = b.spec.id === 'luce-pearl' ? r * 1.07 : r;
          b.showInsideLabel = false;
        });
      }
    } else {
      const cols = this.width >= 980 ? 7 : (this.width >= 620 ? 5 : 3);
      const rows = Math.ceil(count / cols);
      const cellW = usableW / cols;
      const cellH = usableH / rows;
      const r = Math.min(40, Math.max(24, Math.min(cellW, cellH) * 0.33));
      this.bubbles.forEach((b, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const rowItems = row === rows - 1 ? count - row * cols : cols;
        const rowOffset = ((cols - rowItems) * cellW) * 0.5;
        b.anchorX = padX + rowOffset + cellW * (col + 0.5);
        b.anchorY = 48 + cellH * (row + 0.5);
        b.r = r;
        b.showInsideLabel = false;
      });
    }

    this.bubbles.forEach(b => { b.x = b.anchorX; b.y = b.anchorY; });
  }

  _createBubbleEntity(baseSpec, x, y, r, isArena, preserveOwnContent = false) {
    let spec = baseSpec;
    if (isArena && !preserveOwnContent) {
      const sc = GAME_SCENARIOS[this.scenarioId];
      if (sc && sc.payloadPool && sc.payloadPool.length) {
        let contentPick = sc.payloadPool[Math.floor(Math.random() * sc.payloadPool.length)];
        if (sc.id === 'memory-weaver' && this.arena.vision) {
          const missing = this.arena.vision.needs.filter(n => !this.arena.visionCollected.includes(n));
          if (missing.length && Math.random() < 0.58) {
            contentPick = missing[Math.floor(Math.random() * missing.length)];
          }
        }
        spec = { ...baseSpec, content: contentPick };
      }
    }

    return {
      uid: this.idCounter++,
      spec,
      x, y,
      anchorX: x,
      anchorY: y,
      vx: isArena ? (Math.random() - 0.5) * 1.4 : 0,
      vy: isArena ? -(0.42 + Math.random() * 0.72) : 0,
      r,
      scale: isArena ? 0.05 : 1,
      scaleVel: 0,
      targetScale: 1,
      squashX: 1,
      squashY: 1,
      hovered: false,
      holdProgress: 0,
      shellIntact: true,
      visible: true,
      respawnAt: 0,
      seed: Math.random() * 1000,
      showInsideLabel: isArena
    };
  }

  _seedArenaInitial() {
    const initialCount = this.width < 600 ? 7 : 12;
    for (let i = 0; i < initialCount; i++) {
      const spec = this.config.bubbles[i % this.config.bubbles.length];
      const r = (this.width < 600 ? 32 : 38) + Math.random() * 13;
      const x = r + 24 + Math.random() * Math.max(40, this.width - (r + 24) * 2);
      const y = r + 60 + Math.random() * Math.max(60, this.height - 150);
      const b = this._createBubbleEntity(spec, x, y, r, true, false);
      b.scale = 0.05;
      this.bubbles.push(b);
    }
  }

  _spawnArenaBubble() {
    const maxBubbles = this.arena.frenzy ? 24 : (this.width < 600 ? 11 : 16);
    if (this.bubbles.length >= maxBubbles) return;

    const spec = this.arena.lockedSpecId
      ? (this.config.bubbles.find(b => b.id === this.arena.lockedSpecId) || this.config.bubbles[0])
      : this.config.bubbles[Math.floor(Math.random() * this.config.bubbles.length)];

    const r = (this.width < 600 ? 32 : 36) + Math.random() * 15;
    const x = r + 24 + Math.random() * Math.max(40, this.width - (r + 24) * 2);
    const spawnTop = this.lab.gravity < -0.15;
    const y = spawnTop ? -r - 8 : this.height + r + 10;
    const b = this._createBubbleEntity(spec, x, y, r, true, Boolean(this.arena.lockedSpecId));
    b.scale = 0.2;
    b.vy = spawnTop ? (0.6 + Math.random() * 0.8) : -(0.55 + Math.random() * (this.arena.frenzy ? 1.15 : 0.7));
    this.bubbles.push(b);
  }

  _spawnFreedFirefly(x, y, isButterfly = false) {
    this.arena.firefliesFreed += 1;
    const angle = Math.random() * Math.PI * 2;
    this.fireflies.push({
      x, y,
      vx: Math.cos(angle) * 2.8,
      vy: Math.sin(angle) * 2.8 - 1.2,
      life: 1,
      bornAt: performance.now(),
      seed: Math.random() * 1000,
      hasPoppedOne: false,
      isButterfly
    });
  }

  _startHold(b) {
    this.heldBubble = b;
    this.holdStartMs = performance.now();
    this.lastHoldTickMs = this.holdStartMs;
    b.targetScale = 0.87;
    b.squashX = 1.09;
    b.squashY = 0.91;
    this.audio.playPress();
    this.audio.startCharge();
  }

  _cancelHold() {
    if (!this.heldBubble) return;
    this.heldBubble.targetScale = 1;
    this.heldBubble.holdProgress = 0;
    this.heldBubble = null;
    this.audio.stopCharge();
    this._hideHoldRing();
  }

  _releaseHold() {
    const b = this.heldBubble;
    if (!b) return;
    const now = performance.now();
    const elapsed = now - this.holdStartMs;
    const isTurbo = elapsed >= this.lab.holdThresholdMs;

    this.heldBubble = null;
    b.holdProgress = 0;
    b.targetScale = 1;
    this.audio.stopCharge();
    this._hideHoldRing();

    this._popBubble(b, isTurbo, 0);
  }

  _executePayloadMechanic(contentId, popX, popY, popR, spec, isTurbo, chainDepth, now) {
    if (!this.lab.payloadMechanics || !contentId || contentId === 'none') return;

    if (this.mode === 'arena' && this.scenarioId === 'memory-weaver' && this.arena.vision) {
      if (this.arena.vision.needs.includes(contentId) && !this.arena.visionCollected.includes(contentId)) {
        this.arena.visionCollected.push(contentId);
        this.particles.addFloatingText(popX, popY - 34, `✓ ${getContentMeta(contentId).label.split(' ')[0]}!`, '#52B788', 1.05);
        if (this.arena.visionCollected.length >= this.arena.vision.needs.length) {
          this.arena.visionsCompleted += 1;
          this.arena.score += 1500;
          this.particles.emit(spec, this.width * 0.5, this.height * 0.44, 64, { turbo: true, overrideEffect: 'supernova-gold' });
          this.particles.addFloatingText(this.width * 0.5, this.height * 0.36, `✦ VISIONE RICOMPOSTA! +1500`, '#F5E199', 1.42);
          this.audio.playPop('harp-celesta', { turbo: true, normX: 0.5 });
          this._pickNextVision();
        }
      }
    }

    const triggerMystery = () => {
      const rolls = ['dream-eye', 'chrono-hourglass', 'lightning-bolt', 'butterfly', 'ancient-key'];
      const picked = rolls[Math.floor(Math.random() * rolls.length)];
      this.particles.addFloatingText(popX, popY - 36, `PARADOSSO: ${getContentMeta(picked).label.split(' ')[0].toUpperCase()}!`, '#F5E199', 1.1);
      this._executePayloadMechanic(picked, popX, popY, popR, spec, isTurbo, chainDepth, now);
    };

    switch (contentId) {
      case 'dream-eye':
        this.arena.score += 250;
        this.particles.emit(spec, popX, popY, popR, { turbo: false, overrideEffect: 'orbit-starburst' });
        this.particles.addFloatingText(popX, popY - 30, '✦ LUCIDITÀ +250', '#E3FAFF', 1.08);
        break;
      case 'butterfly':
        this._spawnFreedFirefly(popX, popY, true);
        if (isTurbo) this._spawnFreedFirefly(popX - 10, popY - 8, true);
        this.particles.addFloatingText(popX, popY - 30, '✦ PSICHE LIBERATA!', '#E8D6FF', 1.12);
        break;
      case 'crescent-moon':
        this.arena.combo = Math.min(16, this.arena.combo + 2);
        this.arena.comboExpiresAt = now + 3500;
        this.particles.addFloatingText(popX, popY - 30, '☾ +2 COMBO LUNARE', '#F5E199', 1.08);
        break;
      case 'shadow-thorn':
        if (isTurbo) {
          this.arena.score += 500;
          this.arena.purified += 1;
          this.particles.emit(spec, popX, popY, popR * 1.1, { turbo: true, overrideEffect: 'supernova-gold' });
          this.particles.addFloatingText(popX, popY - 34, '✦ INCUBO PURIFICATO! +500', '#F5E199', 1.24);
          this.audio.playPop('harp-celesta', { turbo: true, normX: 0.5 });
        } else {
          this.particles.emit(spec, popX, popY, popR, { turbo: false, overrideEffect: 'blink-trail-pop' });
          this.particles.addFloatingText(popX, popY - 30, 'OMBRA! (USA HOLD PER PURIFICARE)', '#FF6B81', 0.96);
        }
        break;
      case 'golden-coin':
        this.arena.score += 300;
        this.arena.loot += 1;
        this.particles.addFloatingText(popX, popY - 28, '+300 SIGILLO!', '#F5E199', 1.08);
        break;
      case 'crystal-gem':
        this.buffs.doubleNextPop = true;
        this.arena.loot += 1;
        this.particles.emit(spec, popX, popY, popR, { turbo: false, overrideEffect: 'fan-spectrum' });
        this.particles.addFloatingText(popX, popY - 30, 'CRISTALLO 2× PROSSIMO POP!', '#E3FAFF', 1.08);
        break;
      case 'ancient-key':
        this.arena.loot += 2;
        if (this.mode === 'arena') {
          const nearby = this.bubbles.filter(o => o.visible && Math.hypot(o.x - popX, o.y - popY) < 280).slice(0, 3);
          nearby.forEach(nb => {
            nb.spec = { ...nb.spec, color: '#F5D76E', rimColor: '#FFF9DB', material: 'liquid-pearl', content: 'golden-coin' };
            nb.scaleVel += 0.22;
            this.particles.addChainArc(popX, popY, nb.x, nb.y, '#F5E199');
          });
          this.particles.addFloatingText(popX, popY - 32, 'TRASMUTAZIONE AUREA!', '#F5E199', 1.15);
        }
        break;
      case 'heart-elixir':
        this.arena.anchors += 1;
        this.particles.addFloatingText(popX, popY - 28, '+1 ANCORA VITALE', '#FF7EB6', 1.08);
        break;
      case 'chrono-hourglass':
        this.buffs.chronoUntil = now + 3500;
        this.particles.addFloatingText(popX, popY - 34, '⏳ BULLET-TIME 3.5s!', '#2ED5FF', 1.22);
        this.audio.playPop('sub-drop-cinematic', { turbo: false, normX: 0.5 });
        break;
      case 'plasma-bomb':
        this.particles.emit(spec, popX, popY, popR * 1.25, { turbo: true, overrideEffect: 'gold-crack-shockwave' });
        this.particles.addFloatingText(popX, popY - 34, 'COLPO A CATENA!', '#FF5252', 1.2);
        if (this.mode === 'arena' && chainDepth < 3) this._detonateNearby(popX, popY, 260, 4, chainDepth, now, '#FF5252');
        break;
      case 'lightning-bolt':
        this.particles.emit(spec, popX, popY, popR, { turbo: true, overrideEffect: 'shock-chain' });
        this.particles.addFloatingText(popX, popY - 34, '⚡ SINAPSI ×3!', '#2ED5FF', 1.2);
        if (this.mode === 'arena' && chainDepth < 3) this._detonateNearby(popX, popY, 320, 3, chainDepth, now, '#2ED5FF');
        break;
      case 'mystery-dice':
        triggerMystery();
        break;
      case 'mini-planet':
        if (this.mode === 'arena') {
          this.bubbles.forEach(o => {
            if (!o.visible) return;
            const dx = o.x - popX, dy = o.y - popY, d = Math.hypot(dx, dy) || 1;
            if (d < 340) { o.vx += (-dy / d) * 3.8; o.vy += (dx / d) * 3.8; }
          });
          this.particles.addFloatingText(popX, popY - 30, 'ONDA ORBITALE!', '#A55EEA', 1.1);
        }
        break;
      case 'firefly-spirit':
        this._spawnFreedFirefly(popX, popY, false);
        if (isTurbo) this._spawnFreedFirefly(popX + 12, popY - 8, false);
        this.particles.addFloatingText(popX, popY - 30, '✨ LUCCIOLA LIBERATA!', '#FFF4C2', 1.12);
        break;
      case 'music-note':
        this.audio.playPop('harp-celesta', { turbo: true, normX: popX / Math.max(1, this.width) });
        this.particles.addFloatingText(popX, popY - 28, '♪ ARMONIA CELESTA!', '#F5E199', 1.08);
        break;
      default: break;
    }
  }

  _detonateNearby(popX, popY, radius, maxTargets, chainDepth, now, arcColor) {
    const ts = Math.max(0.25, this.getEffectiveTimeScale(now));
    const targets = this.bubbles
      .filter(other => other.visible && Math.hypot(other.x - popX, other.y - popY) < radius)
      .sort((a, c) => Math.hypot(a.x - popX, a.y - popY) - Math.hypot(c.x - popX, c.y - popY))
      .slice(0, maxTargets);

    targets.forEach((neighbor, idx) => {
      this.particles.addChainArc(popX, popY, neighbor.x, neighbor.y, arcColor);
      this.particles.scheduled.push({
        at: now + (90 + idx * 70) / ts,
        fn: () => {
          if (neighbor.visible && this.bubbles.includes(neighbor)) this._popBubble(neighbor, false, chainDepth + 1);
        }
      });
    });
  }

  _popBubble(b, isTurbo, chainDepth = 0) {
    if (!b || !b.visible) return;
    const spec = b.spec;
    const now = performance.now();
    const isDouble = Boolean(spec.doublePop || this.lab.globalDoubleShell);

    if (isDouble && b.shellIntact && !isTurbo && chainDepth === 0) {
      b.shellIntact = false;
      b.scaleVel = 0.28; b.squashX = 1.24; b.squashY = 0.78;
      this.audio.playPop(spec.soundProfile, { turbo: false, stage: 1, combo: this.arena.combo + 1, normX: b.x / Math.max(1, this.width) });
      this.particles.emit(spec, b.x, b.y, b.r * this.lab.bubbleScale, { turbo: false, stage: 1, overrideEffect: 'outer-pop-only' });
      this.particles.addFloatingText(b.x, b.y - b.r * 0.8, 'CRISALIDE APERTA • TAP NUCLEO!', '#FFD4E8', 0.95);
      this.callbacks.onBubblePop?.(spec, { turbo: false, stage: 1, label: 'Guscio dissolto — tocca ancora per liberare il nucleo!' });
      return;
    }

    const stage = (isDouble && !b.shellIntact) ? 2 : 1;
    const popX = b.x, popY = b.y, popR = b.r * this.lab.bubbleScale;

    if (this.mode === 'arena') {
      this.arena.combo = now < this.arena.comboExpiresAt ? Math.min(16, this.arena.combo + 1) : 1;
      this.arena.comboExpiresAt = now + 2800;
      if (this.arena.combo > this.arena.maxCombo) this.arena.maxCombo = this.arena.combo;

      const basePts = isTurbo ? 250 : (chainDepth > 0 ? 150 : (stage === 2 ? 180 : 100));
      const gemMul = this.buffs.doubleNextPop ? 2 : 1;
      this.buffs.doubleNextPop = false;
      const earned = Math.round(basePts * gemMul * (1 + (this.arena.combo - 1) * 0.35));
      this.arena.score += earned;
      this.arena.popped += 1;
      if (isTurbo) this.arena.turboPops += 1;

      const callout = chainDepth > 0 ? `CATENA! +${earned}` : (isTurbo ? `TURBO POP! +${earned}` : (this.arena.combo >= 3 ? `+${earned}  ×${this.arena.combo}` : `+${earned}`));
      this.particles.addFloatingText(popX, popY - 10, callout, chainDepth > 0 ? '#2ED5FF' : (isTurbo ? '#F5E199' : '#FFFFFF'), isTurbo ? 1.2 : 1);
    } else {
      const callout = isTurbo ? (spec.holdEffect === 'triple-echo-chain' || this.lab.globalGhost ? 'CATENA 3 ECHI!' : (isDouble ? 'DOPPIO TURBO POP!' : 'TURBO POP!')) : (stage === 2 ? 'NUCLEO LIBERO!' : spec.label.toUpperCase());
      this.particles.addFloatingText(popX, popY - popR * 0.55, callout, isTurbo ? '#F5E199' : (spec.rimColor || '#FFFFFF'), isTurbo ? 1.15 : 0.95);
    }

    this.audio.playPop(spec.soundProfile, { turbo: isTurbo, stage, combo: Math.max(1, this.arena.combo), normX: popX / Math.max(1, this.width) });

    const effectOverride = (this.lab.globalGhost && isTurbo) ? 'triple-echo-chain' : null;
    this.particles.emit(spec, popX, popY, popR, {
      turbo: isTurbo, stage, overrideEffect: effectOverride,
      onEchoPop: (ex, ey, echoNum) => {
        if (echoNum > 1) {
          this.particles.addFloatingText(ex, ey - 10, `ECO ${echoNum}/3`, '#2ED5FF', 0.92);
          if (this.mode === 'arena') { this.arena.score += 75 * echoNum; this._emitHudUpdate(); }
        }
      }
    });

    if (this.mode === 'dock') {
      b.visible = false; b.scale = 0.01; b.shellIntact = true;
      b.respawnAt = now + this.lab.respawnDelayMs;
    } else {
      const idx = this.bubbles.indexOf(b);
      if (idx !== -1) this.bubbles.splice(idx, 1);
    }

    this._executePayloadMechanic(spec.content, popX, popY, popR, spec, isTurbo, chainDepth, now);

    if ((spec.id === 'attrattore-mag' || spec.isMagnetic || this.lab.globalMagnetic) && this.mode === 'arena') {
      const forceSign = isTurbo ? 1 : -0.6;
      this.bubbles.forEach(other => {
        if (!other.visible) return;
        const dx = other.x - popX, dy = other.y - popY, d = Math.hypot(dx, dy) || 1;
        if (d < 340) { const imp = (1 - d / 340) * (isTurbo ? 7.5 : 3.2) * forceSign; other.vx += (dx / d) * imp; other.vy += (dy / d) * imp; }
      });
    }

    const activeEffect = isTurbo ? spec.holdEffect : spec.tapEffect;
    if (this.mode === 'arena' && chainDepth < 3 && (this.lab.chainReaction || activeEffect === 'shock-chain')) {
      this._detonateNearby(popX, popY, (isTurbo ? 230 : 175) * this.lab.explosionSpeedMul, isTurbo ? 3 : 2, chainDepth, now, '#F5E199');
    }

    this.callbacks.onBubblePop?.(spec, { turbo: isTurbo, stage, mode: this.mode, arena: { ...this.arena } });
    this._emitHudUpdate();
  }

  _updateHoldRing(b, progress, elapsed) {
    const rect = this.canvas.getBoundingClientRect();
    const size = (b.r * b.scale * this.lab.bubbleScale + 20) * 2;
    const cx = rect.left + b.x, cy = rect.top + b.y;
    this.holdRingEl.style.display = 'block';
    this.holdRingEl.style.width = `${size}px`;
    this.holdRingEl.style.height = `${size}px`;
    this.holdRingEl.style.transform = `translate(${cx - size / 2}px, ${cy - size / 2}px)`;
    const circumference = 2 * Math.PI * 46;
    this.holdCircleEl.style.strokeDasharray = `${circumference}`;
    this.holdCircleEl.style.strokeDashoffset = `${circumference * (1 - progress)}`;
    const angle = -Math.PI / 2 + progress * Math.PI * 2;
    this.holdGlowEl.setAttribute('cx', (50 + Math.cos(angle) * 46).toFixed(1));
    this.holdGlowEl.setAttribute('cy', (50 + Math.sin(angle) * 46).toFixed(1));
    const armed = elapsed >= this.lab.holdThresholdMs;
    this.holdRingEl.classList.toggle('is-armed', armed);
    if (this.holdLabelEl) this.holdLabelEl.textContent = armed ? 'TURBO PRONTO!' : 'CARICA...';
  }

  _hideHoldRing() {
    this.holdRingEl.style.display = 'none';
    this.holdRingEl.classList.remove('is-armed');
  }

  _emitHudUpdate() {
    const now = performance.now();
    this.callbacks.onHudUpdate?.({
      mode: this.mode,
      scenarioId: this.scenarioId,
      chronoActive: now < this.buffs.chronoUntil,
      arena: { ...this.arena }
    });
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    if (this.suspended) return;
    this._update(now);
    this._render(now);
  }

  _update(now) {
    const threshold = this.lab.holdThresholdMs;
    const holdMax = Math.max(threshold + 400, 1200);
    const ts = Math.max(0.15, Math.min(2.4, this.getEffectiveTimeScale(now)));
    this.particles.setParams({ timeScale: ts });

    if (this.heldBubble && this.heldBubble.visible) {
      const elapsed = now - this.holdStartMs;
      const progress = Math.min(1, elapsed / holdMax);
      this.heldBubble.holdProgress = progress;
      this.heldBubble.targetScale = elapsed < 120 ? 0.87 : (0.9 + progress * 0.16);
      this.audio.updateCharge(progress);
      if (elapsed >= 90) this._updateHoldRing(this.heldBubble, progress, elapsed);
      if (elapsed >= threshold && now - this.lastHoldTickMs > 180) { this.lastHoldTickMs = now; this.audio.vibrate(12); }
    }

    if (this.mode === 'arena' && !this.arena.paused) {
      if (this.arena.combo > 0 && now > this.arena.comboExpiresAt) { this.arena.combo = 0; this._emitHudUpdate(); }
      const spawnInterval = (this.arena.frenzy ? 440 : 860) / Math.max(0.4, ts);
      if (now - this.arena.lastSpawnMs > spawnInterval) { this.arena.lastSpawnMs = now; this._spawnArenaBubble(); }
    }

    // Update Living Freed Fireflies & Butterflies
    for (let i = this.fireflies.length - 1; i >= 0; i--) {
      const ff = this.fireflies[i];
      const age = now - ff.bornAt;
      ff.life = Math.max(0, 1 - age / 4200);
      if (ff.life <= 0) { this.fireflies.splice(i, 1); continue; }

      if (this.mode === 'arena' && !ff.hasPoppedOne && age > 450) {
        let nearest = null, bestD = 320;
        for (const cand of this.bubbles) {
          if (!cand.visible) continue;
          const d = Math.hypot(cand.x - ff.x, cand.y - ff.y);
          if (d < bestD) { bestD = d; nearest = cand; }
        }
        if (nearest) {
          const dx = nearest.x - ff.x, dy = nearest.y - ff.y, d = Math.hypot(dx, dy) || 1;
          ff.vx += (dx / d) * 0.34; ff.vy += (dy / d) * 0.34;
          if (d < nearest.r * this.lab.bubbleScale + 10) {
            ff.hasPoppedOne = true;
            this._popBubble(nearest, false, 1);
          }
        }
      }
      ff.vx += Math.sin(now * 0.008 + ff.seed) * 0.16;
      ff.vy += Math.cos(now * 0.009 + ff.seed) * 0.16 - 0.04;
      const spd = Math.hypot(ff.vx, ff.vy);
      if (spd > 4.6) { ff.vx = (ff.vx / spd) * 4.6; ff.vy = (ff.vy / spd) * 4.6; }
      ff.x += ff.vx; ff.y += ff.vy;
      if (Math.random() < 0.35) {
        this.particles.particles.push({
          kind: 'dot', x: ff.x, y: ff.y, vx: (Math.random() - 0.5) * 0.5, vy: 0.25,
          size: 2.2, color: ff.isButterfly ? '#E8D6FF' : '#FFF4C2', gravity: -0.01, drag: 0.95, life: 0.85, decay: 0.04
        });
      }
    }

    const magnets = this.bubbles.filter(b => b.visible && (b.spec.id === 'attrattore-mag' || b.spec.isMagnetic || this.lab.globalMagnetic));
    magnets.forEach(m => this.particles.applyMagneticField(m.x, m.y, m.holdProgress > 0 ? 0.55 : 0.24, 260));
    if (this.pointer.active && this.lab.cursorField !== 'parallax') {
      this.particles.applyMagneticField(this.pointer.x, this.pointer.y, this.lab.cursorField === 'repel' ? -0.42 : 0.36, 240);
    }

    const cxStage = this.width * 0.5, cyStage = this.height * 0.5;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b.visible) {
        if (this.mode === 'dock' && b.respawnAt && now >= b.respawnAt) {
          b.visible = true; b.respawnAt = 0; b.scale = 0.06; b.scaleVel = 0.24; b.squashX = 1.22; b.squashY = 0.82;
          this.audio.playRespawn();
        }
        continue;
      }

      const target = b.hovered && !this.heldBubble ? b.targetScale * 1.06 : b.targetScale;
      b.scaleVel = (b.scaleVel + (target - b.scale) * 0.22 * ts) * Math.pow(0.72, ts);
      b.scale = Math.max(0.02, b.scale + b.scaleVel);
      b.squashX += (1 - b.squashX) * 0.16;
      b.squashY += (1 - b.squashY) * 0.16;

      if (this.mode === 'dock') {
        const speedMul = this.lab.motionMode === 'boil' ? 2.4 : (this.lab.motionMode === 'zero-g' ? 0.65 : 1);
        const floatAmp = this.lab.motionMode === 'orbital' ? 14 : 6.5;
        const floatX = Math.sin(now * 0.0014 * speedMul * ts + b.seed) * (floatAmp * 0.8);
        const floatY = Math.cos(now * 0.0018 * speedMul * ts + b.seed * 1.3) * floatAmp;
        let pullX = 0, pullY = 0;
        if (this.pointer.active) {
          const dx = this.pointer.x - b.anchorX, dy = this.pointer.y - b.anchorY, d = Math.hypot(dx, dy) || 1;
          if (d < 260) {
            const k = (1 - d / 260);
            if (this.lab.cursorField === 'repel') { pullX = -(dx / d) * k * 28; pullY = -(dy / d) * k * 28; }
            else if (this.lab.cursorField === 'attract') { pullX = (dx / d) * k * 26; pullY = (dy / d) * k * 26; }
            else if (this.lab.cursorField === 'vortex') { pullX = (-dy / d) * k * 24; pullY = (dx / d) * k * 24; }
            else { pullX = (dx / d) * k * 9; pullY = (dy / d) * k * 9; }
          }
        }
        b.x += (b.anchorX + floatX + pullX - b.x) * 0.12;
        b.y += (b.anchorY + floatY + pullY - b.y) * 0.12;
      } else if (!this.arena.paused && b !== this.heldBubble) {
        for (const m of magnets) {
          if (m === b) continue;
          const dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy) || 1;
          if (d < 280 && d > b.r + m.r + 6) {
            const f = (1 - d / 280) * (m.holdProgress > 0 ? 0.16 : 0.055) * ts;
            b.vx += (dx / d) * f; b.vy += (dy / d) * f;
          }
        }
        if (this.pointer.active && this.lab.cursorField !== 'parallax') {
          const dx = this.pointer.x - b.x, dy = this.pointer.y - b.y, d = Math.hypot(dx, dy) || 1;
          if (d < 280) {
            const k = (1 - d / 280) * 0.22 * ts;
            if (this.lab.cursorField === 'attract') { b.vx += (dx / d) * k; b.vy += (dy / d) * k; }
            else if (this.lab.cursorField === 'repel') { b.vx -= (dx / d) * k * 1.4; b.vy -= (dy / d) * k * 1.4; }
            else if (this.lab.cursorField === 'vortex') { b.vx += (-dy / d) * k * 1.15 + (dx / d) * k * 0.22; b.vy += (dx / d) * k * 1.15 + (dy / d) * k * 0.22; }
          }
        }
        const mode = this.lab.motionMode;
        if (mode === 'orbital') {
          const dx = cxStage - b.x, dy = cyStage - b.y, d = Math.hypot(dx, dy) || 1;
          b.vx = (b.vx + (-dy / d * 0.09 + dx / d * 0.04) * ts) * 0.985;
          b.vy = (b.vy + (dx / d * 0.09 + dy / d * 0.04) * ts) * 0.985;
        } else if (mode === 'zero-g') {
          b.vx = (b.vx + Math.sin(now * 0.0011 + b.seed) * 0.008 * ts) * 0.996;
          b.vy = (b.vy + Math.cos(now * 0.0013 + b.seed) * 0.008 * ts) * 0.996;
        } else if (mode === 'boil') {
          b.vx = (b.vx + Math.sin(now * 0.006 + b.seed) * 0.06 * ts) * 0.98;
          b.vy = (b.vy - (0.04 + Math.max(0, this.lab.gravity) * 0.05) * ts) * 0.99;
        } else if (mode === 'swarm') {
          const tx = this.pointer.active ? this.pointer.x : cxStage + Math.sin(now * 0.001) * 140;
          const ty = this.pointer.active ? this.pointer.y : cyStage + Math.cos(now * 0.0012) * 80;
          const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
          b.vx = (b.vx + (dx / d) * 0.075 * ts) * 0.975;
          b.vy = (b.vy + (dy / d) * 0.075 * ts) * 0.975;
        } else {
          b.vx = (b.vx + Math.sin(now * 0.0016 + b.seed) * 0.012 * ts) * 0.992;
          b.vy = b.vy * 0.994 - (this.lab.gravity * 0.022) * ts;
        }
        const maxSpd = (this.arena.frenzy ? 4.4 : 3.0) * (mode === 'boil' ? 1.45 : 1);
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > maxSpd) { b.vx = (b.vx / spd) * maxSpd; b.vy = (b.vy / spd) * maxSpd; }
        b.x += b.vx * ts; b.y += b.vy * ts;

        const rad = b.r * this.lab.bubbleScale;
        if (b.x - rad < 12) { b.x = 12 + rad; b.vx = Math.abs(b.vx) * 0.88; }
        else if (b.x + rad > this.width - 12) { b.x = this.width - 12 - rad; b.vx = -Math.abs(b.vx) * 0.88; }
        if (mode === 'zero-g' || mode === 'orbital' || mode === 'swarm') {
          if (b.y - rad < 12) { b.y = 12 + rad; b.vy = Math.abs(b.vy) * 0.88; }
          else if (b.y + rad > this.height - 12) { b.y = this.height - 12 - rad; b.vy = -Math.abs(b.vy) * 0.88; }
        } else {
          if (b.y + rad < -32) { b.y = this.height + rad + 12; b.x = rad + 20 + Math.random() * Math.max(40, this.width - (rad + 20) * 2); }
          else if (b.y - rad > this.height + 36) { b.y = -rad - 10; b.x = rad + 20 + Math.random() * Math.max(40, this.width - (rad + 20) * 2); }
        }
      }
    }

    if (this.mode === 'arena' && !this.arena.paused) {
      for (let i = 0; i < this.bubbles.length; i++) {
        const a = this.bubbles[i]; if (!a.visible) continue;
        for (let j = i + 1; j < this.bubbles.length; j++) {
          const c = this.bubbles[j]; if (!c.visible) continue;
          const dx = c.x - a.x, dy = c.y - a.y, dist = Math.hypot(dx, dy) || 0.001;
          const minDist = (a.r * a.scale + c.r * c.scale) * this.lab.bubbleScale * 0.98;
          if (dist < minDist) {
            const nx = dx / dist, ny = dy / dist, overlap = (minDist - dist) * 0.5;
            if (a !== this.heldBubble) { a.x -= nx * overlap; a.y -= ny * overlap; a.vx -= nx * 0.14; a.vy -= ny * 0.14; }
            if (c !== this.heldBubble) { c.x += nx * overlap; c.y += ny * overlap; c.vx += nx * 0.14; c.vy += ny * 0.14; }
          }
        }
      }
    }
    this.particles.update(now);
  }

  _render(now) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.lab.trails > 0.02) {
      ctx.fillStyle = `rgba(15, 18, 24, ${Math.max(0.08, 1 - this.lab.trails)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    } else {
      ctx.clearRect(0, 0, this.width, this.height);
    }

    if (now < this.buffs.chronoUntil) {
      const vg = ctx.createRadialGradient(this.width * 0.5, this.height * 0.5, this.height * 0.25, this.width * 0.5, this.height * 0.5, this.width * 0.65);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(46, 213, 255, 0.15)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    if (this.particles.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.particles.shake, (Math.random() - 0.5) * this.particles.shake);
    }

    if (this.mode === 'arena') {
      const magnets = this.bubbles.filter(b => b.visible && (b.spec.id === 'attrattore-mag' || b.spec.isMagnetic || this.lab.globalMagnetic));
      magnets.forEach(m => {
        this.bubbles.forEach(other => {
          if (other === m || !other.visible) return;
          const d = Math.hypot(other.x - m.x, other.y - m.y);
          if (d < 230) {
            ctx.save();
            ctx.strokeStyle = `rgba(212, 175, 55, ${(1 - d / 230) * 0.28})`;
            ctx.lineWidth = 1.2; ctx.setLineDash([4, 5]);
            ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(other.x, other.y); ctx.stroke();
            ctx.restore();
          }
        });
      });
    }

    this.particles.draw(ctx);

    for (const b of this.bubbles) {
      drawBubble(ctx, b, now, this.pointer, this.lab);
      if (this.mode === 'dock' && b.visible && b.scale > 0.35) {
        const labelY = b.y + b.r * b.scale * this.lab.bubbleScale + 22;
        ctx.save();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `600 ${this.bubbles.length > 5 ? 12 : 13.5}px "Plus Jakarta Sans", -apple-system, sans-serif`;
        ctx.fillStyle = b.hovered ? '#F5E199' : '#ECEAE4';
        ctx.fillText(b.spec.label, b.x, labelY);
        if (this.bubbles.length <= 5) {
          ctx.font = `500 10.5px "Plus Jakarta Sans", -apple-system, sans-serif`;
          const isDouble = b.spec.doublePop || this.lab.globalDoubleShell;
          ctx.fillStyle = isDouble && !b.shellIntact ? '#FF7EB6' : 'rgba(197, 160, 89, 0.78)';
          const subText = isDouble && !b.shellIntact
            ? 'Nucleo esposto'
            : (b.spec.content && b.spec.content !== 'none' ? getContentMeta(b.spec.content).label.split(' ')[0] : b.spec.material.replace('-', ' '));
          ctx.fillText(subText, b.x, labelY + 16);
        }
        ctx.restore();
      }
    }

    for (const ff of this.fireflies) {
      const flap = Math.sin(now * 0.032 + ff.seed) * 0.55;
      ctx.save();
      ctx.translate(ff.x, ff.y);
      ctx.globalAlpha = Math.min(1, ff.life * 1.4);
      ctx.fillStyle = ff.isButterfly ? 'rgba(186, 130, 255, 0.85)' : 'rgba(227, 250, 255, 0.75)';
      ctx.save(); ctx.rotate(-0.5 + flap); ctx.beginPath(); ctx.ellipse(-7, -2, ff.isButterfly ? 10 : 8, ff.isButterfly ? 5 : 3.2, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(0.5 - flap); ctx.beginPath(); ctx.ellipse(7, -2, ff.isButterfly ? 10 : 8, ff.isButterfly ? 5 : 3.2, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      glow.addColorStop(0, '#FFFFFF');
      glow.addColorStop(0.4, ff.isButterfly ? '#E8D6FF' : '#F5D76E');
      glow.addColorStop(1, 'rgba(245, 215, 110, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
