/**
 * Cook Nation — Procedural Web Audio API Synthesizer, FX Rack & Musical Scale Engine
 * - 16 distinct tactile sound profiles (14 JSON originals + harp-celesta & sub-drop-cinematic)
 * - Procedural Convolver Reverb (in-memory stereo impulse response) + Feedback Delay
 * - Musical Scale Quantizer (Pentatonic Major/Minor, Lydian Gold, Hirajoshi, Chromatic)
 * - Global pitch shift, master volume, haptics, and resilient autoplay/sleep recovery
 */

const MUSICAL_SCALES = {
  'pentatonic-major': [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
  'pentatonic-minor': [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24],
  'lydian-gold':      [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 24],
  'hirajoshi':        [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24],
  'chromatic':        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
};

export class TactileAudioEngine {
  constructor() {
    this.ctx = null;
    this.dryBus = null;
    this.master = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.delaySend = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.chargeNodes = null;
    this.onStateChange = null;
    this.hapticsSupported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

    // Customizable Studio Synth Parameters
    this.params = {
      volume: 0.85,
      pitch: 1.0,
      reverb: 0.18,
      delay: 0.0,
      scale: 'free' // 'free' | 'pentatonic-major' | 'pentatonic-minor' | 'lydian-gold' | 'hirajoshi' | 'chromatic'
    };
    this._scaleStep = 0;

    this._installUnlockHooks();
  }

  setParams(partial) {
    Object.assign(this.params, partial);
    this._applyFxParams();
  }

  _applyFxParams() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    if (this.master) {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.params.volume, now, 0.02);
    }
    if (this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(Math.max(0, Math.min(1, this.params.reverb)) * 0.72, now, 0.03);
    }
    if (this.delaySend && this.delayFeedback) {
      const d = Math.max(0, Math.min(0.85, this.params.delay));
      this.delaySend.gain.setTargetAtTime(d * 0.55, now, 0.03);
      this.delayFeedback.gain.setTargetAtTime(Math.min(0.68, d * 0.62), now, 0.03);
    }
  }

  _installUnlockHooks() {
    if (typeof window === 'undefined') return;
    const unlockOnGesture = () => {
      if (this.muted) return;
      this.unlock();
    };
    ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, unlockOnGesture, { capture: true, passive: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.stopCharge();
      } else if (!this.muted && this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
      this._notifyState();
    });
  }

  _notifyState() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange({
        muted: this.muted,
        state: this.ctx ? this.ctx.state : 'uninitialized'
      });
    }
  }

  _createReverbImpulse(ctx, seconds = 2.1, decay = 2.8) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  _buildContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 16;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.15;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.params.volume;

    // Dry bus where all voices connect -> splits to dry + procedural reverb + stereo delay
    this.dryBus = this.ctx.createGain();
    this.dryBus.gain.value = 1.0;
    this.dryBus.connect(this.master);

    // Procedural Convolver Reverb send
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this._createReverbImpulse(this.ctx, 2.2, 2.7);
    const revFilter = this.ctx.createBiquadFilter();
    revFilter.type = 'lowpass';
    revFilter.frequency.value = 4200;
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = this.params.reverb * 0.72;
    this.dryBus.connect(this.reverbSend);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(revFilter);
    revFilter.connect(this.master);

    // Rhythmic Damped Delay send
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.24;
    this.delayFeedback = this.ctx.createGain();
    this.delayFeedback.gain.value = this.params.delay * 0.62;
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2600;
    this.delaySend = this.ctx.createGain();
    this.delaySend.gain.value = this.params.delay * 0.55;

    this.dryBus.connect(this.delaySend);
    this.delaySend.connect(this.delayNode);
    this.delayNode.connect(delayFilter);
    delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    delayFilter.connect(this.master);

    this.master.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);
    this.noiseBuffer = this._createNoiseBuffer(this.ctx);

    this.ctx.onstatechange = () => this._notifyState();
    this._notifyState();
    return this.ctx;
  }

  unlock() {
    if (this.muted) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this._buildContext();
    }
    if (!this.ctx) return null;

    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => this._notifyState()).catch(() => {});
      try {
        const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    this._applyFxParams();
    return this.ctx;
  }

  ensureContext() {
    if (this.muted) return null;
    return this.unlock();
  }

  _createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) this.stopCharge();
    else this.unlock();
    this._applyFxParams();
    this._notifyState();
  }

  toggleMute() {
    if (!this.muted && this.ctx && this.ctx.state !== 'running') {
      this.unlock();
      this.playPop('gold-bell', { turbo: false });
      return false;
    }
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playPop('gold-bell', { turbo: false });
    }
    return this.muted;
  }

  vibrate(pattern) {
    if (this.hapticsSupported) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  _runWithRunningContext(fn) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    if (ctx.state === 'running') {
      fn(ctx, ctx.currentTime);
    } else {
      ctx.resume().then(() => {
        if (!this.muted && this.ctx && this.ctx.state === 'running') {
          fn(this.ctx, this.ctx.currentTime);
        }
      }).catch(() => {});
    }
  }

  playPress() {
    this.vibrate(10);
    this._runWithRunningContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const p = this.params.pitch;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190 * p, now);
      osc.frequency.exponentialRampToValueAtTime(125 * p, now + 0.055);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(this.dryBus);
      osc.start(now);
      osc.stop(now + 0.065);
    });
  }

  startCharge() {
    this.stopCharge();
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const p = this.params.pitch;

    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(175 * p, now);
    sub.frequency.setValueAtTime(87.5 * p, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, now);
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.14);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain).connect(this.dryBus);
    osc.start(now);
    sub.start(now);
    this.chargeNodes = { osc, sub, filter, gain };
  }

  updateCharge(progress) {
    if (this.muted) return;
    if (!this.chargeNodes && this.ctx && this.ctx.state === 'running') this.startCharge();
    if (!this.chargeNodes || !this.ctx || this.ctx.state !== 'running') return;
    const p = Math.max(0, Math.min(1, progress));
    const now = this.ctx.currentTime;
    const baseFreq = (185 + p * 390) * this.params.pitch;
    this.chargeNodes.osc.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.chargeNodes.sub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);
    this.chargeNodes.filter.frequency.setTargetAtTime(420 + p * 1850, now, 0.03);
    this.chargeNodes.gain.gain.setTargetAtTime(0.05 + p * 0.12, now, 0.03);
  }

  stopCharge() {
    if (!this.chargeNodes) return;
    const { osc, sub, gain } = this.chargeNodes;
    this.chargeNodes = null;
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.018);
      osc.stop(now + 0.08);
      sub.stop(now + 0.08);
    } catch (_) {}
  }

  playRespawn() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = this.params.pitch;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 * p, now);
    osc.frequency.exponentialRampToValueAtTime(520 * p, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playUIHover() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = this.params.pitch;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760 * p, now);
    osc.frequency.exponentialRampToValueAtTime(920 * p, now + 0.035);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playPop(profile, opts = {}) {
    const turbo = Boolean(opts.turbo);
    const stage = opts.stage || 1;
    const combo = Math.max(1, opts.combo || 1);
    const normX = typeof opts.normX === 'number' ? opts.normX : null;
    const pitchBoost = (1 + Math.min(combo - 1, 10) * 0.032) * this.params.pitch;

    if (turbo) this.vibrate([22, 24, 52]);
    else if (profile === 'double-pop' && stage === 1) this.vibrate([14, 18, 12]);
    else this.vibrate(16);

    this._runWithRunningContext((ctx, now) => {
      switch (profile) {
        case 'pop-crisp': this._synthCrisp(ctx, now, turbo, pitchBoost); break;
        case 'plop-warm': this._synthWarmPlop(ctx, now, turbo, pitchBoost); break;
        case 'bloop-aqua': this._synthAquaBloop(ctx, now, turbo, pitchBoost); break;
        case 'synth-chime': this._synthChime(ctx, now, turbo, pitchBoost); break;
        case 'gold-bell': this._synthGoldBell(ctx, now, turbo, pitchBoost); break;
        case 'sizzle-pop': this._synthSizzlePop(ctx, now, turbo, pitchBoost); break;
        case 'frost-snap': this._synthFrostSnap(ctx, now, turbo, pitchBoost); break;
        case 'foam-thump': this._synthFoamThump(ctx, now, turbo, pitchBoost); break;
        case 'zest-ping': this._synthZestPing(ctx, now, turbo, pitchBoost); break;
        case 'espresso-pop': this._synthEspressoPop(ctx, now, turbo, pitchBoost); break;
        case 'prism-sweep': this._synthPrismSweep(ctx, now, turbo, pitchBoost); break;
        case 'mag-pulse': this._synthMagPulse(ctx, now, turbo, pitchBoost); break;
        case 'double-pop': this._synthDoublePop(ctx, now, turbo, stage, pitchBoost); break;
        case 'glitch-blip': this._synthGlitchBlip(ctx, now, turbo, pitchBoost); break;
        case 'harp-celesta': this._synthHarpCelesta(ctx, now, turbo, pitchBoost); break;
        case 'sub-drop-cinematic': this._synthSubDrop(ctx, now, turbo, pitchBoost); break;
        default: this._synthCrisp(ctx, now, turbo, pitchBoost);
      }

      if (this.params.scale !== 'free' && MUSICAL_SCALES[this.params.scale]) {
        this._playScaleNote(ctx, now, turbo, combo, normX);
      }

      if (turbo) {
        this._addTurboGoldHalo(ctx, now, pitchBoost);
      }
    });
  }

  _playScaleNote(ctx, now, turbo, combo, normX) {
    const scale = MUSICAL_SCALES[this.params.scale];
    const idx = normX !== null
      ? Math.min(scale.length - 1, Math.max(0, Math.floor(normX * scale.length)))
      : (this._scaleStep++ + combo - 1) % scale.length;
    const semitone = scale[idx];
    const baseFreq = 261.63 * Math.pow(2, semitone / 12) * this.params.pitch; // C4 root
    const chord = turbo ? [1, 1.5, 2] : [1, 2];

    chord.forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.025;
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, t);
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime((turbo ? 0.16 : 0.12) / (1 + i * 0.45), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + (turbo ? 0.85 : 0.48));
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  _noiseBurst(ctx, time, duration, filterType, freq, q, peakGain) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.min(18000, Math.max(80, freq)), time);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);
    src.connect(filter).connect(gain).connect(this.dryBus);
    src.start(time);
    src.stop(time + duration + 0.02);
  }

  _addTurboGoldHalo(ctx, now, pb) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.028;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * pb, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  _synthCrisp(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, 210 * pb), now + 0.075);
    gain.gain.setValueAtTime(turbo ? 0.34 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.1);
    this._noiseBurst(ctx, now, turbo ? 0.11 : 0.065, 'bandpass', 3600 * pb, 2.2, turbo ? 0.28 : 0.18);
  }

  _synthWarmPlop(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(480 * pb, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(280 * pb, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(turbo ? 0.36 : 0.27, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (turbo ? 0.24 : 0.17));
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  _synthAquaBloop(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(1120 * pb, now + 0.095);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 * pb, now);
    filter.Q.value = 3.5;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(turbo ? 0.34 : 0.26, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter).connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  _synthChime(ctx, now, turbo, pb) {
    (turbo ? [1, 1.25, 1.5, 2, 2.5] : [1, 1.5, 2]).forEach((r, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.018;
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(520 * r * pb, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14 / (1 + i * 0.25), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + (turbo ? 0.45 : 0.26));
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  _synthGoldBell(ctx, now, turbo, pb) {
    [1, 2.0, 2.756, 4.07].forEach((p, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660 * p * pb, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((turbo ? 0.22 : 0.16) / (idx + 1), now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + (turbo ? 0.62 : 0.36) / (1 + idx * 0.35));
      osc.connect(gain).connect(this.dryBus);
      osc.start(now);
      osc.stop(now + 0.66);
    });
  }

  _synthSizzlePop(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.12);
    osc.frequency.setValueAtTime(240 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, 92 * pb), now + 0.11);
    gain.gain.setValueAtTime(turbo ? 0.28 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(lp).connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.14);
    this._noiseBurst(ctx, now + 0.01, turbo ? 0.38 : 0.2, 'highpass', 3200, 0.9, turbo ? 0.24 : 0.15);
  }

  _synthFrostSnap(ctx, now, turbo, pb) {
    this._noiseBurst(ctx, now, 0.045, 'highpass', 6200, 1.5, turbo ? 0.3 : 0.22);
    (turbo ? [1760, 2349, 3136, 4186] : [1760, 2637]).forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.022;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * pb, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + (turbo ? 0.26 : 0.14));
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  _synthFoamThump(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, 58 * pb), now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(turbo ? 0.42 : 0.3, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (turbo ? 0.24 : 0.16));
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.26);
    this._noiseBurst(ctx, now + 0.01, turbo ? 0.22 : 0.12, 'lowpass', 950, 0.8, 0.14);
  }

  _synthZestPing(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1280 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(1880 * pb, now + 0.05);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.15);
    this._noiseBurst(ctx, now, turbo ? 0.18 : 0.09, 'bandpass', 5800, 1.8, 0.18);
  }

  _synthEspressoPop(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, 74 * pb), now + 0.13);
    gain.gain.setValueAtTime(turbo ? 0.4 : 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.2);
    this._noiseBurst(ctx, now + 0.02, turbo ? 0.24 : 0.12, 'bandpass', 1400, 1.4, 0.13);
  }

  _synthPrismSweep(ctx, now, turbo, pb) {
    (turbo ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98] : [587.33, 783.99, 1046.5, 1318.5]).forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.028;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * pb, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  _synthMagPulse(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(340 * pb, now + 0.18);
    lfo.frequency.value = 34;
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain).connect(osc.frequency);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.value = 4;
    gain.gain.setValueAtTime(turbo ? 0.34 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (turbo ? 0.34 : 0.2));
    osc.connect(filter).connect(gain).connect(this.dryBus);
    osc.start(now); lfo.start(now);
    osc.stop(now + 0.36); lfo.stop(now + 0.36);
  }

  _synthDoublePop(ctx, now, turbo, stage, pb) {
    const hit = (t, startF, endF, vol) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startF * pb, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endF * pb), t + 0.085);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 0.12);
    };
    if (turbo) {
      hit(now, 820, 310, 0.26);
      this._noiseBurst(ctx, now, 0.05, 'bandpass', 3800, 2, 0.16);
      hit(now + 0.14, 540, 175, 0.34);
      hit(now + 0.14, 1080, 740, 0.16);
    } else if (stage === 1) {
      hit(now, 880, 380, 0.23);
      this._noiseBurst(ctx, now, 0.045, 'highpass', 4200, 1.6, 0.15);
    } else {
      hit(now, 510, 170, 0.3);
      hit(now, 1020, 620, 0.14);
    }
  }

  _synthGlitchBlip(ctx, now, turbo, pb) {
    for (let e = 0; e < (turbo ? 3 : 1); e++) {
      const baseT = now + e * 0.135;
      const decay = Math.pow(0.76, e);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const f0 = Math.max(90, (680 - e * 110) * pb);
      osc.frequency.setValueAtTime(f0, baseT);
      osc.frequency.setValueAtTime(f0 * 1.48, baseT + 0.025);
      osc.frequency.setValueAtTime(f0 * 0.72, baseT + 0.055);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 1.6;
      gain.gain.setValueAtTime(0.16 * decay, baseT);
      gain.gain.exponentialRampToValueAtTime(0.001, baseT + 0.095);
      osc.connect(filter).connect(gain).connect(this.dryBus);
      osc.start(baseT);
      osc.stop(baseT + 0.11);
    }
  }

  _synthHarpCelesta(ctx, now, turbo, pb) {
    const notes = turbo ? [523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98] : [523.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.036;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * pb, t);
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(0.15 / (1 + i * 0.18), t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + (turbo ? 0.95 : 0.55));
      osc.connect(gain).connect(this.dryBus);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  _synthSubDrop(ctx, now, turbo, pb) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * pb, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (turbo ? 0.48 : 0.26));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(turbo ? 0.52 : 0.36, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + (turbo ? 0.54 : 0.3));
    osc.connect(gain).connect(this.dryBus);
    osc.start(now);
    osc.stop(now + 0.58);
    if (turbo) this._synthGoldBell(ctx, now + 0.04, false, pb * 1.25);
  }
}
