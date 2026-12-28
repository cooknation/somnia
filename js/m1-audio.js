/**
 * SOMNIA M1 ("Scoppio") — Procedural 3-Timbre Tactile Web Audio & Haptics Engine
 *
 * Designed specifically for Blueprint V4:
 * - Three immediately distinguishable material timbres:
 *     1. marea   (Group A — Water): round liquid pitch-rise resonance + droplet transient
 *     2. luce    (Group B — Glass): crisp dry crystalline chime + glassy partial
 *     3. ricordo (Group C — Amber): elastic velvety amber harmonic body with soft rebound
 * - Four-beat musical phrase per ring:
 *     Steps 0..2 climb in pitch with progressively tighter tails.
 *     Step 3 (480ms Resto birth) answers with a hushed, airy harmonic breath.
 * - Independent Sound (via shared TactileAudioEngine) and Haptics toggles.
 * - Strict polyphony/voice cap to guarantee clean output without clipping.
 */

export class M1AudioEngine {
  constructor(sharedAudioEngine) {
    this.audio = sharedAudioEngine;
    this.hapticsEnabled = true;
    this.activeVoices = 0;
    this.maxVoices = 14;
  }

  setHapticsEnabled(enabled) {
    this.hapticsEnabled = Boolean(enabled);
  }

  vibrate(pattern) {
    if (!this.hapticsEnabled) return;
    this.audio?.vibrate(pattern);
  }

  _withVoice(durationSec, fn) {
    if (!this.audio || this.audio.muted) return;
    if (this.activeVoices >= this.maxVoices) return;

    this.audio._runWithRunningContext((ctx, now) => {
      if (this.activeVoices >= this.maxVoices) return;
      this.activeVoices += 1;
      const dest = this.audio.dryBus || this.audio.master || ctx.destination;
      try {
        fn(ctx, now, dest);
      } finally {
        const ms = Math.max(40, Math.ceil((durationSec + 0.05) * 1000));
        setTimeout(() => {
          this.activeVoices = Math.max(0, this.activeVoices - 1);
        }, ms);
      }
    });
  }

  _playFilteredNoise(ctx, now, dest, { duration = 0.07, filterType = 'bandpass', freq = 1800, q = 2.0, gain = 0.08, attack = 0.004 }) {
    if (!this.audio.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  /**
   * Subtle tactile press feedback when depressing a bubble membrane.
   */
  playPress(isRest = false) {
    this.vibrate(isRest ? 14 : 7);
    this._withVoice(0.08, (ctx, now, dest) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isRest ? 165 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(isRest ? 118 : 145, now + 0.055);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(isRest ? 0.095 : 0.06, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.075);
    });
  }

  /**
   * Delicate luminous cue when Hold reaches 400ms.
   */
  playHoldArmed() {
    this.vibrate([12, 24, 16]);
    this._withVoice(0.24, (ctx, now, dest) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.16);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  /**
   * Playful, slightly lower "plop" for free single bubbles (so they feel distinct from ring steps).
   */
  playSinglePop({ isHold = false, reason = 'tap' } = {}) {
    if (reason === 'tap' || isHold) {
      this.vibrate(isHold ? [18, 20, 26] : 10);
    }
    const dur = isHold ? 0.26 : 0.17;
    this._withVoice(dur, (ctx, now, dest) => {
      const base = reason === 'rest_bloom' ? 235 : 196;
      const jitter = 0.96 + Math.random() * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.15 * jitter, now + 0.075);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45 * jitter, now + 0.14);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(isHold ? 0.22 : 0.16, now + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);

      this._playFilteredNoise(ctx, now, dest, {
        duration: 0.055,
        freq: 1250,
        q: 2.2,
        gain: isHold ? 0.09 : 0.055
      });

      if (isHold) {
        const ring = ctx.createOscillator();
        const rg = ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(528, now + 0.015);
        ring.frequency.exponentialRampToValueAtTime(792, now + 0.22);
        rg.gain.setValueAtTime(0.0001, now + 0.015);
        rg.gain.linearRampToValueAtTime(0.09, now + 0.04);
        rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        ring.connect(rg);
        rg.connect(dest);
        ring.start(now + 0.015);
        ring.stop(now + 0.26);
      }
    });
  }

  _getStepFreq(baseFreq, stepIndex = 0, chainGroups = 1) {
    const pitchMul = Math.max(0.5, Math.min(2.0, this.audio?.params?.pitch || 1.0));
    const scaleName = this.audio?.params?.scale || 'free';
    if (scaleName !== 'free') {
      const scales = {
        'pentatonic-major': [0, 2, 4, 7, 9, 12, 14, 16, 19],
        'pentatonic-minor': [0, 3, 5, 7, 10, 12, 15, 17, 19],
        'lydian-gold':      [0, 2, 4, 6, 7, 9, 11, 12, 14],
        'hirajoshi':        [0, 2, 3, 7, 8, 12, 14, 15, 19],
        'chromatic':        [0, 1, 2, 3, 4, 5, 6, 7, 8]
      };
      const semis = scales[scaleName] || scales['pentatonic-major'];
      const degree = Math.min(semis.length - 1, Math.max(0, (chainGroups - 1) * 3 + stepIndex));
      return baseFreq * Math.pow(2, semis[degree] / 12) * pitchMul;
    }
    const stepMult = [1.0, 1.22, 1.49][Math.min(2, Math.max(0, stepIndex))];
    const groupLift = [1.0, 1.09, 1.19][Math.min(2, Math.max(0, chainGroups - 1))];
    return baseFreq * stepMult * groupLift * pitchMul;
  }

  /**
   * Ring step 0, 1, or 2: climbs in pitch & tightens tail across the 3 pops.
   * Distinct synthesis per material timbre: marea | luce | ricordo.
   */
  playRingStep(timbre = 'marea', stepIndex = 0, chainGroups = 1) {
    const hapticMs = [12, 14, 18][stepIndex] || 12;
    this.vibrate(hapticMs);

    const stepMult = [1.0, 1.22, 1.49][Math.min(2, Math.max(0, stepIndex))];
    const tailScale = [1.0, 0.86, 0.72][Math.min(2, Math.max(0, stepIndex))];

    if (timbre === 'marea') {
      // WATER: warm round liquid resonance + droplet pitch-scoop
      const dur = 0.28 * tailScale;
      this._withVoice(dur, (ctx, now, dest) => {
        const f0 = this._getStepFreq(262, stepIndex, chainGroups);
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0 * 0.78, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.12, now + dur);

        sub.type = 'sine';
        sub.frequency.setValueAtTime(f0 * 0.5, now);
        sub.frequency.exponentialRampToValueAtTime(f0 * 0.62, now + 0.08);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1900, now);
        filter.Q.setValueAtTime(3.2, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(g);
        g.connect(dest);

        osc.start(now);
        sub.start(now);
        osc.stop(now + dur + 0.02);
        sub.stop(now + dur + 0.02);

        this._playFilteredNoise(ctx, now, dest, {
          duration: 0.045,
          freq: 2200 * stepMult,
          q: 3.5,
          gain: 0.045
        });
      });
      return;
    }

    if (timbre === 'luce') {
      // GLASS: dry crisp crystal chime + glassy inharmonic overtone (2.756x)
      const dur = 0.24 * tailScale;
      this._withVoice(dur, (ctx, now, dest) => {
        const f0 = this._getStepFreq(523.25, stepIndex, chainGroups);
        const partials = [
          { ratio: 1.0, amp: 0.17, decay: dur },
          { ratio: 2.0, amp: 0.09, decay: dur * 0.72 },
          { ratio: 2.756, amp: 0.065, decay: dur * 0.52 }
        ];
        partials.forEach(({ ratio, amp, decay }) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f0 * ratio, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(amp, now + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
          osc.connect(g);
          g.connect(dest);
          osc.start(now);
          osc.stop(now + decay + 0.02);
        });

        this._playFilteredNoise(ctx, now, dest, {
          duration: 0.025,
          filterType: 'highpass',
          freq: 3600,
          q: 1.4,
          gain: 0.06,
          attack: 0.002
        });
      });
      return;
    }

    // RICORDO (AMBER): elastic, warm, slightly resonant amber pluck with velvet rebound
    const dur = 0.29 * tailScale;
    this._withVoice(dur, (ctx, now, dest) => {
      const f0 = this._getStepFreq(330, stepIndex, chainGroups);
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0 * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.04, now + dur);

      harm.type = 'sine';
      harm.frequency.setValueAtTime(f0 * 1.5, now);
      harm.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + dur);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450 * stepMult, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + dur);
      filter.Q.setValueAtTime(2.6, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      harm.connect(filter);
      filter.connect(g);
      g.connect(dest);

      osc.start(now);
      harm.start(now);
      osc.stop(now + dur + 0.02);
      harm.stop(now + dur + 0.02);
    });
  }

  /**
   * 4th beat (480ms): The bubble that STAYS ("il Resto") answers with a hushed, airy breath.
   */
  playRestBorn(timbre = 'marea', chainGroups = 1) {
    this.vibrate([10, 35, 14]);
    const dur = 0.56;
    this._withVoice(dur, (ctx, now, dest) => {
      const roots = { marea: 293.66, luce: 440, ricordo: 349.23 };
      const lift = [1.0, 1.122, 1.26][Math.min(2, Math.max(0, chainGroups - 1))];
      const root = (roots[timbre] || 329.63) * lift;

      // Soft airy breath
      this._playFilteredNoise(ctx, now, dest, {
        duration: 0.36,
        filterType: 'bandpass',
        freq: 1150 * lift,
        q: 1.6,
        gain: 0.055,
        attack: 0.09
      });

      // Hushed fifth harmonic swell (lower volume than pops — unmistakable "staying" breath)
      [1.0, 1.5].forEach((ratio, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(root * ratio, now);
        osc.frequency.exponentialRampToValueAtTime(root * ratio * 1.015, now + dur);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.11 : 0.065, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      });
    });
  }

  /**
   * Slingshot launch of the Resto.
   */
  playLaunch(speedRatio = 0.7) {
    this.vibrate(14);
    const dur = 0.22;
    this._withVoice(dur, (ctx, now, dest) => {
      const r = Math.max(0, Math.min(1, speedRatio));
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 + r * 90, now);
      osc.frequency.exponentialRampToValueAtTime(420 + r * 260, now + 0.12);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 + r * 0.05, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);

      this._playFilteredNoise(ctx, now, dest, {
        duration: 0.15,
        filterType: 'bandpass',
        freq: 900 + r * 1100,
        q: 1.5,
        gain: 0.05 + r * 0.03,
        attack: 0.015
      });
    });
  }

  /**
   * Elastic reflection off one of the 4 walls.
   */
  playWallBounce() {
    this.vibrate(9);
    this._withVoice(0.11, (ctx, now, dest) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.11);
    });
  }

  /**
   * Resto collides with a new intact group — luminous current transfer!
   */
  playGroupImpact(timbre = 'luce') {
    this.vibrate([16, 18, 22]);
    this._withVoice(0.28, (ctx, now, dest) => {
      const freqMap = { marea: 392, luce: 587.33, ricordo: 440 };
      const f = freqMap[timbre] || 440;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.82, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.09);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.27);
    });
  }

  /**
   * Resto bloom (either popping early with 3/6 memories, or completing all 3 groups -> 3-wave celebratory rain!).
   */
  playRestBloom({ isComplete = false, memoryCount = 3 } = {}) {
    if (!isComplete) {
      this.vibrate(18);
      this._withVoice(0.45, (ctx, now, dest) => {
        const chord = memoryCount >= 6 ? [330, 440, 554.37, 659.25] : [293.66, 440, 587.33];
        chord.forEach((freq, idx) => {
          const t = now + idx * 0.032;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.11, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
          osc.connect(g);
          g.connect(dest);
          osc.start(t);
          osc.stop(t + 0.38);
        });
      });
      return;
    }

    // Complete 3-group celebratory rain: 3 luminous harmonic waves across 1.1 seconds
    this.vibrate([16, 45, 20, 45, 32]);
    const waves = [
      { delay: 0.0, notes: [329.63, 440.0, 523.25] },
      { delay: 0.28, notes: [392.0, 523.25, 659.25] },
      { delay: 0.58, notes: [523.25, 659.25, 783.99, 1046.5] }
    ];
    waves.forEach((wave) => {
      this._withVoice(1.15, (ctx, now, dest) => {
        wave.notes.forEach((freq, idx) => {
          const t = now + wave.delay + idx * 0.045;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          osc.frequency.exponentialRampToValueAtTime(freq * 1.006, t + 0.55);

          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.095, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);

          osc.connect(g);
          g.connect(dest);
          osc.start(t);
          osc.stop(t + 0.62);
        });
      });
    });
  }

  /**
   * Gentle soft exhale when a missed flight or expired Resto triggers board restore.
   */
  playSoftReturn() {
    this._withVoice(0.28, (ctx, now, dest) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.24);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }
}
