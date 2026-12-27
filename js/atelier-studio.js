/**
 * SOMNIA — Atelier Onirico Studio Controller
 * Manages 5 Dream Presets, 5 Studio Tabs (Materia, Contenuti, Fisica, Esplosioni, Audio),
 * Custom Sphere Forge, Random Alchemy, and Game-Ready JSON Export.
 */

import { DEFAULT_LAB_PARAMS, GAME_SCENARIOS } from './stage-engine.js';
import { BUBBLE_CONTENTS, getContentMeta } from './content-renderer.js';

export const MATERIALS = [
  ['glass-bubble', 'Vetro Lucido'],
  ['gel-squash', 'Ambra Elastica'],
  ['liquid-meniscus', 'Menisco Liquido'],
  ['neon-opalescent', 'Opalescenza Onirica'],
  ['liquid-pearl', 'Perla Lunare Oro'],
  ['simmering-gel', 'Gel Termico'],
  ['frost-membrane', 'Brina Cristallina'],
  ['micro-foam', 'Nebbia di Morfeo'],
  ['zest-shell', 'Scorza Scintilla'],
  ['dark-crema', 'Abisso REM'],
  ['iridescent-film', 'Pellicola Iridescente'],
  ['magnetic-alloy', 'Lega Attrattore Oro'],
  ['double-shell', 'Crisalide Doppio Guscio'],
  ['chromatic-ghost', 'Spettro Miraggio']
];

export const EFFECTS = [
  ['glass-shards', 'Schegge di Vetro'],
  ['gold-crack-shockwave', 'Frattura & Onda Oro'],
  ['gel-droplets', 'Gocce d’Ambra'],
  ['triple-warm-rings', 'Triplo Anello Caldo'],
  ['dew-ripples', 'Increspature Marea'],
  ['vortex-crown', 'Corona Vortice'],
  ['spiral-echo', 'Eco a Spirale'],
  ['orbit-starburst', 'Esplosione Stellare'],
  ['gold-pollen', 'Polvere di Stelle Oro'],
  ['orbit-pull-pop', 'Implosione & Bloom Oro'],
  ['heat-splash', 'Brivido Scarlatto'],
  ['thermal-stain', 'Alone Emotivo'],
  ['mist-pop', 'Nebbia di Quiete'],
  ['ice-prism-shatter', 'Cristalli di Ghiaccio'],
  ['soft-puff', 'Sbuffo di Nebbia'],
  ['cloud-plop', 'Nuvola Onirica'],
  ['citrus-spray', 'Pioggia di Scintille'],
  ['double-speed-ring', 'Doppio Anello Rapido'],
  ['deep-pop', 'Onda Abissale'],
  ['amber-vortex', 'Vortice Profondo'],
  ['fan-spectrum', 'Ventaglio Prisma'],
  ['spindle-confetti', 'Frammenti Iridescenti'],
  ['pull-repel', 'Impulso Magnetico'],
  ['swarm-burst', 'Esplosione Sciame'],
  ['outer-pop-only', 'Apertura Crisalide'],
  ['sequential-double-pop', 'Doppio Pop Sequenziale'],
  ['blink-trail-pop', 'Scia Miraggio'],
  ['triple-echo-chain', 'Catena 3 Echi Spettrali'],
  ['supernova-gold', '★ Supernova Dorata'],
  ['shock-chain', '★ Sinapsi a Catena'],
  ['culinary-sparks', '★ Scie di Cometa']
];

export const SOUND_PROFILES = [
  ['pop-crisp', 'Vetro Croccante'],
  ['plop-warm', 'Ambra Calda'],
  ['bloop-aqua', 'Goccia di Marea'],
  ['synth-chime', 'Risonanza Sintetica'],
  ['gold-bell', 'Campana di Luce'],
  ['sizzle-pop', 'Brivido Termico'],
  ['frost-snap', 'Schiocco di Brina'],
  ['foam-thump', 'Soffio di Nebbia'],
  ['zest-ping', 'Scintilla Cristallina'],
  ['espresso-pop', 'Eco Profondo'],
  ['prism-sweep', 'Arpeggio Prisma'],
  ['mag-pulse', 'Impulso Attrattore'],
  ['double-pop', 'Doppio Guscio'],
  ['glitch-blip', 'Eco Miraggio'],
  ['harp-celesta', '★ Arpa Celesta Zen'],
  ['sub-drop-cinematic', '★ Sub-Drop Abissale']
];

export const DREAM_PRESETS = {
  lucid: {
    name: 'Sogno Lucido',
    lab: { ...DEFAULT_LAB_PARAMS },
    audio: { volume: 0.85, pitch: 1.0, reverb: 0.25, delay: 0.0, scale: 'free' }
  },
  zen: {
    name: 'Zen Zero-G',
    lab: { ...DEFAULT_LAB_PARAMS, motionMode: 'zero-g', gravity: 0.0, cursorField: 'attract', timeScale: 0.65, trails: 0.5, wobbleBoost: 1.4, rimThickness: 1.35, particleCountMul: 1.35 },
    audio: { volume: 0.85, pitch: 1.05, reverb: 0.8, delay: 0.35, scale: 'pentatonic-major' }
  },
  synapse: {
    name: 'Sinapsi Domino',
    lab: { ...DEFAULT_LAB_PARAMS, motionMode: 'boil', gravity: 0.9, cursorField: 'repel', timeScale: 1.15, trails: 0.32, particleCountMul: 2.0, explosionSpeedMul: 1.45, shakeMul: 1.4, chainReaction: true },
    audio: { volume: 0.9, pitch: 0.95, reverb: 0.35, delay: 0.22, scale: 'pentatonic-minor' }
  },
  slowmo: {
    name: 'Cristallo Slow-Mo',
    lab: { ...DEFAULT_LAB_PARAMS, motionMode: 'zero-g', gravity: 0.08, timeScale: 0.35, trails: 0.64, rimThickness: 1.9, specularGloss: 1.5, particleCountMul: 2.3, explosionSpeedMul: 1.25 },
    audio: { volume: 0.85, pitch: 1.15, reverb: 0.85, delay: 0.45, scale: 'lydian-gold' }
  },
  vortex: {
    name: 'Vortice REM',
    lab: { ...DEFAULT_LAB_PARAMS, motionMode: 'orbital', cursorField: 'vortex', timeScale: 1.1, trails: 0.54, globalMagnetic: true, chainReaction: true, particleCountMul: 1.65 },
    audio: { volume: 0.85, pitch: 1.0, reverb: 0.6, delay: 0.62, scale: 'hirajoshi' }
  }
};

export class AtelierStudio {
  constructor({ drawerEl, toggleBtn, closeBtn, stage, audio, config, onBubblesChanged }) {
    this.drawerEl = drawerEl;
    this.toggleBtn = toggleBtn;
    this.closeBtn = closeBtn;
    this.stage = stage;
    this.audio = audio;
    this.config = config;
    this.onBubblesChanged = onBubblesChanged;

    this.isOpen = false;
    this.selectedBubbleId = config.bubbles[0].id;
    this.originalBubblesSnapshot = JSON.parse(JSON.stringify(config.bubbles));
    this.customCount = 0;

    this._populateSelects();
    this._bindEvents();
    this.syncControlsFromState();
  }

  _populateSelects() {
    const fill = (id, items) => {
      const sel = this.drawerEl.querySelector(`#${id}`);
      if (!sel) return;
      sel.innerHTML = '';
      items.forEach(([val, label]) => {
        const opt = document.createElement('option');
        opt.value = val; opt.textContent = label;
        sel.appendChild(opt);
      });
    };

    fill('at-material', MATERIALS);
    fill('at-tap-effect', EFFECTS);
    fill('at-hold-effect', EFFECTS);
    fill('at-sound-profile', SOUND_PROFILES);

    const contentSel = this.drawerEl.querySelector('#at-content');
    if (contentSel) {
      contentSel.innerHTML = '';
      const groups = {};
      BUBBLE_CONTENTS.forEach(item => {
        if (!groups[item.group]) {
          groups[item.group] = document.createElement('optgroup');
          groups[item.group].label = item.group;
          contentSel.appendChild(groups[item.group]);
        }
        const opt = document.createElement('option');
        opt.value = item.id; opt.textContent = item.label;
        groups[item.group].appendChild(opt);
      });
    }
    this.refreshBubblePicker();
  }

  refreshBubblePicker() {
    const sel = this.drawerEl.querySelector('#at-bubble-target');
    if (!sel) return;
    sel.innerHTML = '';
    this.config.bubbles.forEach((b) => {
      const opt = document.createElement('option');
      opt.value = b.id; opt.textContent = `${b.label} (${b.family})`;
      sel.appendChild(opt);
    });
    sel.value = this.selectedBubbleId;
  }

  open() {
    this.isOpen = true;
    this.drawerEl.classList.add('is-open');
    this.toggleBtn.classList.add('is-active');
    this.toggleBtn.setAttribute('aria-expanded', 'true');
    this.syncControlsFromState();
  }

  close() {
    this.isOpen = false;
    this.drawerEl.classList.remove('is-open');
    this.toggleBtn.classList.remove('is-active');
    this.toggleBtn.setAttribute('aria-expanded', 'false');
  }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  selectBubble(specId) {
    if (!this.config.bubbles.some(b => b.id === specId)) return;
    this.selectedBubbleId = specId;
    this.syncBubbleFields();
  }

  _getSelectedSpec() {
    return this.config.bubbles.find(b => b.id === this.selectedBubbleId) || this.config.bubbles[0];
  }

  _bindEvents() {
    this.toggleBtn.addEventListener('click', () => { this.audio.playUIHover(); this.toggle(); });
    this.closeBtn.addEventListener('click', () => this.close());

    this.drawerEl.querySelectorAll('[data-at-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.atTab;
        this.drawerEl.querySelectorAll('[data-at-tab]').forEach(t => t.classList.toggle('is-active', t === tab));
        this.drawerEl.querySelectorAll('[data-at-pane]').forEach(p => p.classList.toggle('is-active', p.dataset.atPane === target));
      });
    });

    this.drawerEl.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = DREAM_PRESETS[btn.dataset.preset];
        if (!preset) return;
        this.stage.setLabParams(preset.lab);
        this.audio.setParams(preset.audio);
        this.drawerEl.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('is-active', b === btn));
        this.syncControlsFromState();
        this.audio.playPop('gold-bell', { turbo: false });
        this._toast(`Atmosfera "${preset.name}" attiva!`);
      });
    });

    const targetSel = this.drawerEl.querySelector('#at-bubble-target');
    targetSel.addEventListener('change', () => {
      this.selectedBubbleId = targetSel.value;
      this.syncBubbleFields();
      this.stage.spawnTestBubble(this.selectedBubbleId, false);
    });

    const onBubbleInput = (selector, key, transform = v => v) => {
      const el = this.drawerEl.querySelector(selector);
      if (!el) return;
      const handler = () => {
        const val = transform(el.type === 'checkbox' ? el.checked : el.value);
        this.stage.updateBubbleSpec(this.selectedBubbleId, { [key]: val });
        this.onBubblesChanged?.();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    };

    const colorInput = this.drawerEl.querySelector('#at-color');
    const rainbowCheck = this.drawerEl.querySelector('#at-rainbow');
    colorInput.addEventListener('input', () => {
      rainbowCheck.checked = false;
      this.stage.updateBubbleSpec(this.selectedBubbleId, { color: colorInput.value });
      this.onBubblesChanged?.();
    });
    rainbowCheck.addEventListener('change', () => {
      this.stage.updateBubbleSpec(this.selectedBubbleId, { color: rainbowCheck.checked ? 'rainbow' : colorInput.value });
      this.onBubblesChanged?.();
    });

    onBubbleInput('#at-rim-color', 'rimColor');
    onBubbleInput('#at-material', 'material');
    onBubbleInput('#at-tap-effect', 'tapEffect');
    onBubbleInput('#at-hold-effect', 'holdEffect');
    onBubbleInput('#at-sound-profile', 'soundProfile');
    onBubbleInput('#at-bubble-double', 'doublePop', Boolean);

    const contentSel = this.drawerEl.querySelector('#at-content');
    const customGlyphWrap = this.drawerEl.querySelector('#at-custom-glyph-wrap');
    const customGlyphInput = this.drawerEl.querySelector('#at-custom-glyph');
    const mechanicHint = this.drawerEl.querySelector('#at-content-mechanic');

    const updateContentUI = (contentId) => {
      const meta = getContentMeta(contentId);
      if (mechanicHint) mechanicHint.textContent = meta.mechanic;
      if (customGlyphWrap) customGlyphWrap.style.display = contentId === 'custom-glyph' ? 'flex' : 'none';
    };

    contentSel.addEventListener('change', () => {
      const cid = contentSel.value;
      this.stage.updateBubbleSpec(this.selectedBubbleId, { content: cid, customGlyph: customGlyphInput.value.trim() || '✦' });
      updateContentUI(cid);
      this.onBubblesChanged?.();
    });

    customGlyphInput.addEventListener('input', () => {
      this.stage.updateBubbleSpec(this.selectedBubbleId, { content: 'custom-glyph', customGlyph: customGlyphInput.value.trim() || '✦' });
      contentSel.value = 'custom-glyph';
      updateContentUI('custom-glyph');
    });

    this.drawerEl.querySelector('#at-fill-thematic').addEventListener('click', () => {
      this.stage.applyBulkContents('thematic');
      this.syncBubbleFields();
      this.onBubblesChanged?.();
      this.audio.playPop('harp-celesta', { turbo: false });
      this._toast('Sfere popolate con archetipi onirici!');
    });
    this.drawerEl.querySelector('#at-fill-random').addEventListener('click', () => {
      this.stage.applyBulkContents('random');
      this.syncBubbleFields();
      this.onBubblesChanged?.();
      this.audio.playPop('prism-sweep', { turbo: false });
      this._toast('Contenuti casuali inseriti in tutte le sfere!');
    });
    this.drawerEl.querySelector('#at-fill-empty').addEventListener('click', () => {
      this.stage.applyBulkContents('empty');
      this.syncBubbleFields();
      this.onBubblesChanged?.();
      this._toast('Sfere svuotate (pura materia)');
    });

    this.drawerEl.querySelectorAll('[data-scenario]').forEach((card) => {
      card.addEventListener('click', () => {
        const sid = card.dataset.scenario;
        this.stage.setScenario(sid);
        this.syncControlsFromState();
        this.audio.playPop('gold-bell', { turbo: true });
        this._toast(`Scenario "${GAME_SCENARIOS[sid].name}" avviato!`);
      });
    });

    this.drawerEl.querySelectorAll('[data-swatch]').forEach((sw) => {
      sw.addEventListener('click', () => {
        const col = sw.dataset.swatch;
        rainbowCheck.checked = col === 'rainbow';
        if (col !== 'rainbow') colorInput.value = col;
        this.stage.updateBubbleSpec(this.selectedBubbleId, { color: col });
        this.onBubblesChanged?.();
      });
    });

    this.drawerEl.querySelector('#at-forge-btn').addEventListener('click', () => {
      const nameInput = this.drawerEl.querySelector('#at-custom-name');
      const base = this._getSelectedSpec();
      this.customCount += 1;
      const label = (nameInput.value.trim() || `Sogno #${this.customCount}`).slice(0, 18);
      const customSpec = {
        ...JSON.parse(JSON.stringify(base)),
        id: `custom-${Date.now()}-${this.customCount}`,
        family: 'paradox',
        label
      };
      this.stage.addCustomBubble(customSpec);
      this.selectedBubbleId = customSpec.id;
      nameInput.value = '';
      this.refreshBubblePicker();
      this.syncBubbleFields();
      this.onBubblesChanged?.();
      this.audio.playPop(customSpec.soundProfile, { turbo: true });
      this._toast(`Sfera "${label}" forgiata e lanciata!`);
    });

    this.drawerEl.querySelector('#at-preview-tap').addEventListener('click', () => this.stage.triggerPreviewPop(this.selectedBubbleId, false));
    this.drawerEl.querySelector('#at-preview-turbo').addEventListener('click', () => this.stage.triggerPreviewPop(this.selectedBubbleId, true));
    this.drawerEl.querySelector('#at-preview-sound').addEventListener('click', () => {
      this.audio.playPop(this._getSelectedSpec().soundProfile, { turbo: false, normX: 0.5 });
    });

    const bindLabRange = (id, key, format = v => `${v}`) => {
      const el = this.drawerEl.querySelector(`#${id}`);
      const out = this.drawerEl.querySelector(`#${id}-val`);
      if (!el) return;
      el.addEventListener('input', () => {
        const num = parseFloat(el.value);
        this.stage.setLabParams({ [key]: num });
        if (out) out.textContent = format(num);
      });
    };

    bindLabRange('at-scale', 'bubbleScale', v => `${v.toFixed(2)}×`);
    bindLabRange('at-rim', 'rimThickness', v => `${v.toFixed(2)}×`);
    bindLabRange('at-gloss', 'specularGloss', v => `${Math.round(v * 100)}%`);
    bindLabRange('at-density', 'opticalDensity', v => `${Math.round(v * 100)}%`);
    bindLabRange('at-content-scale', 'contentScale', v => `${Math.round(v * 100)}%`);
    bindLabRange('at-wobble', 'wobbleBoost', v => `${Math.round(v * 100)}%`);
    bindLabRange('at-gravity', 'gravity', v => (v > 0.05 ? `+${v.toFixed(2)} ↑` : (v < -0.05 ? `${v.toFixed(2)} ↓` : '0.00 Zero-G')));
    bindLabRange('at-timescale', 'timeScale', v => `${v.toFixed(2)}×`);
    bindLabRange('at-hold-ms', 'holdThresholdMs', v => `${Math.round(v)} ms`);
    bindLabRange('at-respawn-ms', 'respawnDelayMs', v => `${Math.round(v)} ms`);
    bindLabRange('at-part-count', 'particleCountMul', v => `${v.toFixed(1)}×`);
    bindLabRange('at-part-speed', 'explosionSpeedMul', v => `${v.toFixed(2)}×`);
    bindLabRange('at-trails', 'trails', v => `${Math.round(v * 100)}%`);
    bindLabRange('at-shake', 'shakeMul', v => `${Math.round(v * 100)}%`);

    const bindLabSelect = (id, key) => {
      const el = this.drawerEl.querySelector(`#${id}`);
      if (el) el.addEventListener('change', () => this.stage.setLabParams({ [key]: el.value }));
    };
    bindLabSelect('at-motion-mode', 'motionMode');
    bindLabSelect('at-cursor-field', 'cursorField');
    bindLabSelect('at-content-anim', 'contentAnim');

    const bindLabCheck = (id, key) => {
      const el = this.drawerEl.querySelector(`#${id}`);
      if (el) el.addEventListener('change', () => this.stage.setLabParams({ [key]: el.checked }));
    };
    bindLabCheck('at-payload-mechanics', 'payloadMechanics');
    bindLabCheck('at-chain', 'chainReaction');
    bindLabCheck('at-global-double', 'globalDoubleShell');
    bindLabCheck('at-global-ghost', 'globalGhost');
    bindLabCheck('at-global-magnet', 'globalMagnetic');

    const bindAudioRange = (id, key, format) => {
      const el = this.drawerEl.querySelector(`#${id}`);
      const out = this.drawerEl.querySelector(`#${id}-val`);
      if (!el) return;
      el.addEventListener('input', () => {
        const num = parseFloat(el.value);
        this.audio.setParams({ [key]: num });
        if (out) out.textContent = format(num);
      });
    };
    bindAudioRange('at-audio-vol', 'volume', v => `${Math.round(v * 100)}%`);
    bindAudioRange('at-audio-pitch', 'pitch', v => `${v.toFixed(2)}×`);
    bindAudioRange('at-audio-reverb', 'reverb', v => `${Math.round(v * 100)}%`);
    bindAudioRange('at-audio-delay', 'delay', v => `${Math.round(v * 100)}%`);

    const scaleSel = this.drawerEl.querySelector('#at-audio-scale');
    scaleSel.addEventListener('change', () => {
      this.audio.setParams({ scale: scaleSel.value });
      this.audio.playPop('harp-celesta', { turbo: false, normX: 0.45 });
    });

    this.drawerEl.querySelector('#at-random-btn').addEventListener('click', () => {
      const pick = arr => arr[Math.floor(Math.random() * arr.length)];
      const palette = ['#FF5E62', '#FF9F43', '#2ED5FF', '#A55EEA', '#F5D76E', '#2EC4B6', '#FF7EB6', '#FFE66D', '#4A90E2', 'rainbow'];
      const col = pick(palette);
      const contentObj = pick(BUBBLE_CONTENTS.filter(c => c.id !== 'custom-glyph'));
      this.stage.updateBubbleSpec(this.selectedBubbleId, {
        color: col,
        rimColor: col === 'rainbow' ? '#FFFFFF' : '#FFF4C2',
        material: pick(MATERIALS)[0],
        content: contentObj.id,
        tapEffect: pick(EFFECTS)[0],
        holdEffect: pick(EFFECTS)[0],
        soundProfile: pick(SOUND_PROFILES)[0]
      });
      this.stage.setLabParams({
        motionMode: pick(['organic', 'zero-g', 'orbital', 'boil', 'swarm']),
        cursorField: pick(['parallax', 'attract', 'repel', 'vortex']),
        trails: +(Math.random() * 0.6).toFixed(2),
        particleCountMul: +(1 + Math.random() * 1.4).toFixed(1),
        chainReaction: Math.random() > 0.45
      });
      this.audio.setParams({
        reverb: +(0.25 + Math.random() * 0.65).toFixed(2),
        delay: +(Math.random() * 0.5).toFixed(2),
        scale: pick(['free', 'pentatonic-major', 'pentatonic-minor', 'lydian-gold', 'hirajoshi'])
      });
      this.syncControlsFromState();
      this.onBubblesChanged?.();
      this.stage.triggerPreviewPop(this.selectedBubbleId, true);
      this._toast('Alchimia onirica generata!');
    });

    this.drawerEl.querySelector('#at-export-btn').addEventListener('click', () => {
      const payload = JSON.stringify({
        universe: this.config.universe,
        scenario: this.stage.scenarioId,
        atelier: this.stage.lab,
        audio: this.audio.params,
        spheres: this.config.bubbles
      }, null, 2);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(payload).then(
          () => this._toast('JSON SOMNIA copiato negli appunti!'),
          () => this._downloadJson(payload)
        );
      } else {
        this._downloadJson(payload);
      }
    });

    this.drawerEl.querySelector('#at-reset-btn').addEventListener('click', () => {
      this.config.bubbles.length = 0;
      JSON.parse(JSON.stringify(this.originalBubblesSnapshot)).forEach(b => this.config.bubbles.push(b));
      this.selectedBubbleId = this.config.bubbles[0].id;
      this.stage.setLabParams({ ...DEFAULT_LAB_PARAMS });
      this.stage.setScenario('sandbox');
      this.audio.setParams({ volume: 0.85, pitch: 1.0, reverb: 0.25, delay: 0.0, scale: 'free' });
      if (this.stage.mode === 'dock') this.stage._rebuildDockBubbles();
      this.refreshBubblePicker();
      this.syncControlsFromState();
      this.onBubblesChanged?.();
      this._toast('Parametri ripristinati a Sogno Lucido');
    });
  }

  _downloadJson(payload) {
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'somnia-lucid-config.json';
    a.click();
    URL.revokeObjectURL(a.href);
    this._toast('JSON scaricato!');
  }

  _toast(msg) {
    const el = this.drawerEl.querySelector('#at-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2300);
  }

  syncBubbleFields() {
    const spec = this._getSelectedSpec();
    const q = sel => this.drawerEl.querySelector(sel);
    q('#at-bubble-target').value = spec.id;
    q('#at-rainbow').checked = spec.color === 'rainbow';
    if (spec.color !== 'rainbow' && /^#[0-9a-f]{6}$/i.test(spec.color)) q('#at-color').value = spec.color;
    if (/^#[0-9a-f]{6}$/i.test(spec.rimColor || '')) q('#at-rim-color').value = spec.rimColor;
    q('#at-material').value = spec.material;
    q('#at-tap-effect').value = spec.tapEffect;
    q('#at-hold-effect').value = spec.holdEffect;
    q('#at-sound-profile').value = spec.soundProfile;
    q('#at-bubble-double').checked = Boolean(spec.doublePop);

    const cid = spec.content || 'none';
    q('#at-content').value = cid;
    q('#at-custom-glyph').value = spec.customGlyph || '';
    const meta = getContentMeta(cid);
    const hint = q('#at-content-mechanic');
    if (hint) hint.textContent = meta.mechanic;
    const glyphWrap = q('#at-custom-glyph-wrap');
    if (glyphWrap) glyphWrap.style.display = cid === 'custom-glyph' ? 'flex' : 'none';
  }

  syncControlsFromState() {
    this.syncBubbleFields();
    const lab = this.stage.lab;
    const ap = this.audio.params;
    const setVal = (id, val, labelText) => {
      const el = this.drawerEl.querySelector(`#${id}`);
      if (el) {
        if (el.type === 'checkbox') el.checked = Boolean(val);
        else el.value = val;
      }
      if (labelText !== undefined) {
        const out = this.drawerEl.querySelector(`#${id}-val`);
        if (out) out.textContent = labelText;
      }
    };

    setVal('at-scale', lab.bubbleScale, `${lab.bubbleScale.toFixed(2)}×`);
    setVal('at-rim', lab.rimThickness, `${lab.rimThickness.toFixed(2)}×`);
    setVal('at-gloss', lab.specularGloss, `${Math.round(lab.specularGloss * 100)}%`);
    setVal('at-density', lab.opticalDensity, `${Math.round(lab.opticalDensity * 100)}%`);
    setVal('at-content-scale', lab.contentScale, `${Math.round(lab.contentScale * 100)}%`);
    setVal('at-content-anim', lab.contentAnim);
    setVal('at-payload-mechanics', lab.payloadMechanics);
    setVal('at-wobble', lab.wobbleBoost, `${Math.round(lab.wobbleBoost * 100)}%`);
    setVal('at-motion-mode', lab.motionMode);
    setVal('at-cursor-field', lab.cursorField);
    setVal('at-gravity', lab.gravity, lab.gravity > 0.05 ? `+${lab.gravity.toFixed(2)} ↑` : (lab.gravity < -0.05 ? `${lab.gravity.toFixed(2)} ↓` : '0.00 Zero-G'));
    setVal('at-timescale', lab.timeScale, `${lab.timeScale.toFixed(2)}×`);
    setVal('at-hold-ms', lab.holdThresholdMs, `${Math.round(lab.holdThresholdMs)} ms`);
    setVal('at-respawn-ms', lab.respawnDelayMs, `${Math.round(lab.respawnDelayMs)} ms`);
    setVal('at-part-count', lab.particleCountMul, `${lab.particleCountMul.toFixed(1)}×`);
    setVal('at-part-speed', lab.explosionSpeedMul, `${lab.explosionSpeedMul.toFixed(2)}×`);
    setVal('at-trails', lab.trails, `${Math.round(lab.trails * 100)}%`);
    setVal('at-shake', lab.shakeMul, `${Math.round(lab.shakeMul * 100)}%`);
    setVal('at-chain', lab.chainReaction);
    setVal('at-global-double', lab.globalDoubleShell);
    setVal('at-global-ghost', lab.globalGhost);
    setVal('at-global-magnet', lab.globalMagnetic);

    setVal('at-audio-vol', ap.volume, `${Math.round(ap.volume * 100)}%`);
    setVal('at-audio-pitch', ap.pitch, `${ap.pitch.toFixed(2)}×`);
    setVal('at-audio-reverb', ap.reverb, `${Math.round(ap.reverb * 100)}%`);
    setVal('at-audio-delay', ap.delay, `${Math.round(ap.delay * 100)}%`);
    setVal('at-audio-scale', ap.scale);

    this.drawerEl.querySelectorAll('[data-scenario]').forEach((card) => {
      card.classList.toggle('is-active', card.dataset.scenario === this.stage.scenarioId);
    });
  }
}
