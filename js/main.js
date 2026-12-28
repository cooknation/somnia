/**
 * SOMNIA — Entry Point
 * Hosts:
 * - Scoppio · M1 (V4 playable tactile prototype with living floating motion & live Atelier bridge)
 * - Santuario (14-sphere tactile dock portal)
 * - Arena Onirica (4 dream scenarios)
 * - Atelier Onirico (adapts seamlessly live to Scoppio · M1 OR Santuario/Arena!)
 */

import { TactileAudioEngine } from './audio-engine.js';
import { ParticleEngine } from './particle-engine.js';
import { StageEngine, SPHERE_LORE } from './stage-engine.js';
import { AtelierStudio } from './atelier-studio.js';
import { BUBBLE_CONTENTS, getContentMeta } from './content-renderer.js';
import { M1StageController } from './m1-stage.js';

async function loadJsonWithFallback(url, globalKey) {
  if (typeof window !== 'undefined' && window[globalKey]) {
    return structuredClone(window[globalKey]);
  }
  const res = await fetch(url);
  return res.json();
}

async function bootstrap() {
  const [config, m1SceneConfig] = await Promise.all([
    loadJsonWithFallback('./config/somnia-spheres.json', '__SOMNIA_SPHERES_CONFIG__'),
    loadJsonWithFallback('./config/somnia-scoppio-m1.json', '__SOMNIA_M1_CONFIG__')
  ]);

  const audio = new TactileAudioEngine();
  const particles = new ParticleEngine();

  const canvas = document.getElementById('bubble-stage');
  const holdRingEl = document.getElementById('hold-ring-overlay');
  const modeBtns = document.querySelectorAll('[data-mode]');
  const familyTabsWrap = document.getElementById('dock-family-wrap');
  const dockHint = document.getElementById('dock-hint');
  const familyTabs = document.querySelectorAll('[data-family]');
  const arenaHud = document.getElementById('arena-hud');
  const m1Hud = document.getElementById('m1-hud');
  const m1QuietBar = document.getElementById('m1-quiet-bar');
  const m1QuietReplay = document.getElementById('m1-quiet-replay');
  const m1QuietSwitch = document.getElementById('m1-quiet-switch');
  const m1VariantBtns = document.querySelectorAll('[data-m1-variant]');
  const m1MotionBtns = document.querySelectorAll('[data-m1-motion]');
  const m1PauseBtn = document.getElementById('m1-pause');
  const m1RestartBtn = document.getElementById('m1-restart');
  const m1PrefsBtn = document.getElementById('m1-prefs-btn');
  const m1PrefsPopover = document.getElementById('m1-prefs-popover');
  const m1PrefTwoTap = document.getElementById('m1-pref-twotap');
  const m1PrefRelaxed = document.getElementById('m1-pref-relaxed');
  const m1PrefReduced = document.getElementById('m1-pref-reduced');
  const m1PrefHaptics = document.getElementById('m1-pref-haptics');
  const m1Crescents = [
    document.getElementById('m1-crescent-0'),
    document.getElementById('m1-crescent-1'),
    document.getElementById('m1-crescent-2')
  ];

  // Atelier drawer & live M1 Atelier elements
  const atelierDrawer = document.getElementById('atelier-drawer');
  const atelierToggleBtn = document.getElementById('btn-atelier');
  const atelierSub = document.getElementById('at-drawer-sub');
  const m1AtAtmosBtns = document.querySelectorAll('[data-m1-atmos]');
  const m1AtMotion = document.getElementById('m1-at-motion');
  const m1AtDrift = document.getElementById('m1-at-drift');
  const m1AtDriftVal = document.getElementById('m1-at-drift-val');
  const m1AtSlowmo = document.getElementById('m1-at-slowmo');
  const m1AtSlowmoVal = document.getElementById('m1-at-slowmo-val');
  const m1AtTarget = document.getElementById('m1-at-target');
  const m1AtColor = document.getElementById('m1-at-color');
  const m1AtRimColor = document.getElementById('m1-at-rim-color');
  const m1AtRainbow = document.getElementById('m1-at-rainbow');
  const m1AtSwatches = document.querySelectorAll('[data-m1-swatch]');
  const m1AtContent = document.getElementById('m1-at-content');
  const m1AtGlyphWrap = document.getElementById('m1-at-glyph-wrap');
  const m1AtGlyph = document.getElementById('m1-at-glyph');
  const m1AtContentAnim = document.getElementById('m1-at-content-anim');
  const m1AtTimbre = document.getElementById('m1-at-timbre');
  const m1AtFillSymbols = document.getElementById('m1-at-fill-symbols');
  const m1AtClearSymbols = document.getElementById('m1-at-clear-symbols');
  const m1AtExplosion = document.getElementById('m1-at-explosion');
  const m1AtRim = document.getElementById('m1-at-rim');
  const m1AtRimVal = document.getElementById('m1-at-rim-val');
  const m1AtGloss = document.getElementById('m1-at-gloss');
  const m1AtGlossVal = document.getElementById('m1-at-gloss-val');
  const m1AtScale = document.getElementById('m1-at-scale');
  const m1AtPitch = document.getElementById('m1-at-pitch');
  const m1AtPitchVal = document.getElementById('m1-at-pitch-val');
  const m1AtReverb = document.getElementById('m1-at-reverb');
  const m1AtReverbVal = document.getElementById('m1-at-reverb-val');
  const m1AtRandomize = document.getElementById('m1-at-randomize');
  const m1AtReset = document.getElementById('m1-at-reset');

  const portalCard = document.getElementById('portal-card');
  const quickSelector = document.getElementById('arena-quick-selector');
  const selectorStrip = document.getElementById('selector-strip');
  const muteBtn = document.getElementById('mute-toggle');
  const muteLabel = document.getElementById('mute-label');

  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const hudPopped = document.getElementById('hud-popped');
  const hudTurbo = document.getElementById('hud-turbo');
  const pauseBtn = document.getElementById('arena-pause');
  const frenzyBtn = document.getElementById('arena-frenzy');
  const resetBtn = document.getElementById('arena-reset');
  const scenarioSelect = document.getElementById('arena-scenario-select');
  const questBanner = document.getElementById('arena-quest-banner');

  const portalSwatch = document.getElementById('portal-swatch');
  const portalEyebrow = document.getElementById('portal-eyebrow');
  const portalTitle = document.getElementById('portal-title');
  const portalDesc = document.getElementById('portal-desc');
  const portalSpecs = document.getElementById('portal-specs');

  let activeTopMode = 'm1';
  let stage = null;
  let m1Stage = null;
  let atelier = null;

  // Populate M1 Atelier symbol selector from BUBBLE_CONTENTS
  if (m1AtContent) {
    m1AtContent.innerHTML = BUBBLE_CONTENTS.map(
      c => `<option value="${c.id}">${c.label}</option>`
    ).join('');
  }

  function syncM1AtelierControls(state) {
    if (!state || !m1Stage) return;
    m1AtAtmosBtns.forEach(b => b.classList.toggle('is-active', b.dataset.m1Atmos === state.atmosphereId));
    if (m1AtMotion) m1AtMotion.value = state.motionMode;
    if (m1AtDrift) m1AtDrift.value = String(state.driftScale);
    if (m1AtDriftVal) m1AtDriftVal.textContent = `${Math.round(state.driftScale * 100)}%`;
    if (m1AtSlowmo) m1AtSlowmo.value = String(state.aimSlowMo);
    if (m1AtSlowmoVal) m1AtSlowmoVal.textContent = `${Math.round(state.aimSlowMo * 100)}%`;

    const targetKey = m1AtTarget?.value || 'A';
    const st = state.styles?.[targetKey];
    if (st) {
      const isRainbow = st.color === 'rainbow';
      if (m1AtRainbow) m1AtRainbow.checked = isRainbow;
      if (m1AtColor && !isRainbow && /^#[0-9a-fA-F]{6}$/.test(st.color)) m1AtColor.value = st.color;
      if (m1AtRimColor && /^#[0-9a-fA-F]{6}$/.test(st.rimColor)) m1AtRimColor.value = st.rimColor;
      if (m1AtContent) m1AtContent.value = st.content || 'none';
      if (m1AtGlyphWrap) m1AtGlyphWrap.style.display = st.content === 'custom-glyph' ? 'flex' : 'none';
      if (m1AtGlyph) m1AtGlyph.value = st.customGlyph || '';
      if (m1AtContentAnim) m1AtContentAnim.value = st.contentAnim || 'float';
      if (m1AtTimbre) {
        m1AtTimbre.disabled = targetKey === 'singles';
        if (targetKey !== 'singles') m1AtTimbre.value = st.timbre || 'marea';
      }
    }

    if (m1AtExplosion) m1AtExplosion.value = state.optics.explosionStyle || 'v4-retraction';
    if (m1AtRim) m1AtRim.value = String(state.optics.rimThickness ?? 1.0);
    if (m1AtRimVal) m1AtRimVal.textContent = `${(state.optics.rimThickness ?? 1.0).toFixed(2)}×`;
    if (m1AtGloss) m1AtGloss.value = String(state.optics.gloss ?? 1.0);
    if (m1AtGlossVal) m1AtGlossVal.textContent = `${Math.round((state.optics.gloss ?? 1.0) * 100)}%`;

    if (m1AtScale) m1AtScale.value = audio.params.scale || 'free';
    if (m1AtPitch) m1AtPitch.value = String(audio.params.pitch ?? 1.0);
    if (m1AtPitchVal) m1AtPitchVal.textContent = `${(audio.params.pitch ?? 1.0).toFixed(2)}×`;
    if (m1AtReverb) m1AtReverb.value = String(audio.params.reverb ?? 0.22);
    if (m1AtReverbVal) m1AtReverbVal.textContent = `${Math.round((audio.params.reverb ?? 0.22) * 100)}%`;
  }

  function renderM1Ui(state) {
    if (!state) return;

    if (m1Hud) {
      m1Hud.dataset.state = state.state;
      m1Hud.dataset.variant = state.variant;
      m1Hud.dataset.motion = state.motionMode;
      m1Hud.dataset.atmosphere = state.atmosphereId;
      m1Hud.dataset.memoryCount = String(state.memoryCount);
      m1Hud.dataset.entityCount = String(state.metrics?.entityCount ?? 18);
      m1Hud.dataset.quietSky = String(state.quietSkyUnlocked);
      m1Hud.dataset.restId = m1Stage?.sim?.restEntityId || '';
    }

    const allComplete = state.goalsCompleted.every(Boolean);
    m1Crescents.forEach((el, idx) => {
      if (!el) return;
      const isFilled = allComplete || state.activeChainCount > idx;
      const isBest = !isFilled && Boolean(state.goalsCompleted[idx]);
      el.classList.toggle('is-filled', isFilled);
      el.classList.toggle('is-best', isBest);
    });

    m1VariantBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.m1Variant === state.variant);
    });

    m1MotionBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.m1Motion === state.motionMode);
    });

    if (m1PauseBtn) {
      m1PauseBtn.classList.toggle('is-active', state.paused);
      m1PauseBtn.textContent = state.paused ? 'Riprendi' : 'Pausa';
    }

    if (m1QuietBar) {
      const showQuiet = activeTopMode === 'm1' && state.quietSkyUnlocked;
      m1QuietBar.classList.toggle('is-visible', showQuiet);
      if (m1QuietReplay) {
        m1QuietReplay.textContent = state.variant === 'prima' ? 'Rigioca Prima' : 'Torna a Prima';
      }
      if (m1QuietSwitch) {
        m1QuietSwitch.textContent = state.variant === 'prima' ? 'Passa a Incrocio' : 'Rigioca Incrocio';
      }
    }

    if (m1PrefTwoTap) m1PrefTwoTap.checked = Boolean(state.prefs.twoTapMode);
    if (m1PrefRelaxed) m1PrefRelaxed.checked = Boolean(state.prefs.relaxedTimer);
    if (m1PrefReduced) m1PrefReduced.checked = Boolean(state.prefs.reducedMotion);
    if (m1PrefHaptics) m1PrefHaptics.checked = Boolean(state.prefs.hapticsEnabled);

    syncM1AtelierControls(state);
  }

  function applyTopMode(mode) {
    activeTopMode = mode;
    const isM1 = mode === 'm1';
    const isArena = mode === 'arena';
    const isDock = mode === 'dock';

    document.body.classList.toggle('is-m1-mode', isM1);
    atelierDrawer?.classList.toggle('is-m1-atelier', isM1);
    if (atelierSub) {
      atelierSub.textContent = isM1
        ? 'Personalizza fluttuazione, anelli, simboli e armonia in Scoppio · M1'
        : 'Plasma sfere, simboli interni, fisica e synth in tempo reale';
    }
    modeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.mode === mode));

    if (m1Hud) m1Hud.classList.toggle('is-visible', isM1);
    if (familyTabsWrap) familyTabsWrap.style.display = isDock ? 'flex' : 'none';
    if (dockHint) dockHint.style.display = isDock ? 'flex' : 'none';
    if (arenaHud) arenaHud.classList.toggle('is-visible', isArena);
    if (portalCard) portalCard.style.display = isDock ? 'flex' : 'none';
    if (quickSelector) quickSelector.classList.toggle('is-visible', isArena);

    if (isM1) {
      m1PrefsPopover?.classList.remove('is-open');
      stage?.setSuspended(true);
      if (holdRingEl) holdRingEl.classList.remove('is-visible');
      m1Stage?.activate();
      renderM1Ui(m1Stage?.getPublicState());
    } else {
      m1PrefsPopover?.classList.remove('is-open');
      if (m1QuietBar) m1QuietBar.classList.remove('is-visible');
      m1Stage?.deactivate();
      stage?.setSuspended(false);
      stage?.setMode(mode);
      syncSelectorLocks();
    }
  }

  function renderQuestBanner({ scenarioId, arena, chronoActive }) {
    if (!questBanner) return;
    if (scenarioId === 'sandbox' || !scenarioId) {
      if (chronoActive) {
        questBanner.style.display = 'flex';
        questBanner.innerHTML = '<span>⏳ <strong>BULLET-TIME ATTIVO</strong> (Slow-Mo Onirico)</span>';
      } else {
        questBanner.style.display = 'none';
      }
      return;
    }

    questBanner.style.display = 'flex';
    if (scenarioId === 'memory-weaver' && arena.vision) {
      const pills = arena.vision.needs.map(needId => {
        const done = arena.visionCollected.includes(needId);
        const name = getContentMeta(needId).label.split(' ')[0];
        return `<span class="cn-quest-pill ${done ? 'is-done' : ''}">${done ? '✓' : '○'} ${name}</span>`;
      }).join('');
      questBanner.innerHTML = `
        <span><strong>Visione:</strong> ${arena.vision.name}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${pills}</div>
        <span style="color:#F5E199;font-weight:700">Visioni: ${arena.visionsCompleted}</span>
      `;
    } else if (scenarioId === 'paradox-threshold') {
      questBanner.innerHTML = `
        <span><strong>Soglia del Paradosso</strong> — Purifica gli Incubi con Hold dorato</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="cn-quest-pill is-done">✦ Purificati: ${arena.purified}</span>
          <span class="cn-quest-pill">Sigilli: ${arena.loot}</span>
          ${chronoActive ? '<span class="cn-quest-pill" style="border-color:#2ED5FF;color:#2ED5FF">⏳ BULLET-TIME!</span>' : ''}
        </div>
      `;
    } else if (scenarioId === 'firefly-sanctuary') {
      questBanner.innerHTML = `
        <span><strong>Santuario delle Lucciole</strong> — Zen Cosmico &amp; Arpa Lidia</span>
        <span class="cn-quest-pill is-done">✨ Spiriti Liberati: ${arena.firefliesFreed}</span>
      `;
    }
  }

  function updatePortalCard(spec, eventInfo = {}) {
    const info = SPHERE_LORE[spec.id] || {
      title: spec.label,
      subtitle: `Materiale ${spec.material}`,
      badge: spec.family.toUpperCase()
    };

    portalSwatch.style.background = spec.color === 'rainbow'
      ? 'conic-gradient(#FF5E62, #FF9F43, #FFE66D, #2EC4B6, #2ED5FF, #A55EEA, #FF5E62)'
      : `radial-gradient(circle at 30% 30%, ${spec.rimColor}, ${spec.color} 68%)`;

    const triggerTag = eventInfo.turbo
      ? ' • TURBO POP'
      : (eventInfo.stage === 1 && spec.doublePop ? ' • FASE 1/2: CRISALIDE APERTA' : (eventInfo.stage === 2 ? ' • FASE 2/2: NUCLEO LIBERO' : ''));
    portalEyebrow.textContent = `${info.badge}${triggerTag}`;
    portalTitle.textContent = info.title;
    portalDesc.textContent = eventInfo.label || info.subtitle;

    const contentMeta = getContentMeta(spec.content || 'none');
    const contentPill = spec.content && spec.content !== 'none'
      ? `<span class="cn-spec-pill">Contenuto: <span>${contentMeta.label.split(' (')[0]}</span></span>`
      : '';

    portalSpecs.innerHTML = `
      <span class="cn-spec-pill">Materia: <span>${spec.material}</span></span>
      ${contentPill}
      <span class="cn-spec-pill">Tap: <span>${spec.tapEffect}</span></span>
      <span class="cn-spec-pill">Hold: <span>${spec.holdEffect}</span></span>
      <span class="cn-spec-pill">Suono: <span>${spec.soundProfile}</span></span>
    `;
  }

  function buildQuickSelector() {
    selectorStrip.innerHTML = '';
    config.bubbles.forEach((spec) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cn-bubble-chip';
      btn.dataset.bubbleId = spec.id;
      btn.title = `Click: lancia "${spec.label}" • Doppio click: blocca solo quella sfera`;

      const orb = document.createElement('span');
      orb.className = 'cn-chip-orb';
      orb.style.background = spec.color === 'rainbow'
        ? 'conic-gradient(#FF5E62, #FF9F43, #FFE66D, #2EC4B6, #2ED5FF, #A55EEA, #FF5E62)'
        : spec.color;

      const lbl = document.createElement('span');
      lbl.textContent = spec.label;

      btn.append(orb, lbl);
      btn.addEventListener('click', (e) => {
        stage.spawnTestBubble(spec.id, e.shiftKey);
        syncSelectorLocks();
      });
      btn.addEventListener('dblclick', () => {
        stage.spawnTestBubble(spec.id, true);
        syncSelectorLocks();
      });
      selectorStrip.appendChild(btn);
    });
  }

  function syncSelectorLocks() {
    const locked = stage?.arena.lockedSpecId;
    selectorStrip.querySelectorAll('.cn-bubble-chip').forEach((el) => {
      el.classList.toggle('is-locked', el.dataset.bubbleId === locked);
    });
  }

  stage = new StageEngine({
    canvas,
    holdRingEl,
    config,
    audio,
    particles,
    callbacks: {
      onModeChange(mode) {
        if (activeTopMode === 'm1') return;
        modeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.mode === mode));
        const isArena = mode === 'arena';
        familyTabsWrap.style.display = isArena ? 'none' : 'flex';
        if (dockHint) dockHint.style.display = isArena ? 'none' : 'flex';
        arenaHud.classList.toggle('is-visible', isArena);
        portalCard.style.display = isArena ? 'none' : 'flex';
        quickSelector.classList.toggle('is-visible', isArena);
        syncSelectorLocks();
      },
      onScenarioChange(sc) {
        if (scenarioSelect) scenarioSelect.value = sc.id;
        atelier?.syncControlsFromState();
      },
      onBubbleSelect(spec) {
        updatePortalCard(spec);
        atelier?.selectBubble(spec.id);
      },
      onBubblePop(spec, info) {
        updatePortalCard(spec, info);
        atelier?.selectBubble(spec.id);
      },
      onHudUpdate(payload) {
        const { arena } = payload;
        hudScore.textContent = arena.score.toLocaleString('it-IT');
        hudPopped.textContent = String(arena.popped);
        hudTurbo.textContent = String(arena.turboPops);
        hudCombo.textContent = `×${Math.max(1, arena.combo)}`;
        hudCombo.classList.toggle('is-hot', arena.combo >= 3);
        renderQuestBanner(payload);
      }
    }
  });

  m1Stage = new M1StageController({
    canvas,
    sceneConfig: m1SceneConfig,
    sharedAudio: audio,
    callbacks: {
      onStateChange: (state) => renderM1Ui(state)
    }
  });

  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    m1Stage.setPreference('reducedMotion', true);
  }

  if (typeof window !== 'undefined') {
    window.__SOMNIA_M1__ = m1Stage;
  }

  // Top mode switching
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      applyTopMode(btn.dataset.mode);
    });
  });

  // M1 HUD Controls
  m1VariantBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      m1Stage.setVariant(btn.dataset.m1Variant);
    });
  });

  m1MotionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      m1Stage.setMotionConfig({ motionMode: btn.dataset.m1Motion });
    });
  });

  m1PauseBtn?.addEventListener('click', () => m1Stage.togglePause());
  m1RestartBtn?.addEventListener('click', () => {
    audio.playUIHover();
    m1Stage.restart();
  });
  m1QuietReplay?.addEventListener('click', () => {
    audio.playUIHover();
    m1Stage.setVariant('prima');
  });
  m1QuietSwitch?.addEventListener('click', () => {
    audio.playUIHover();
    m1Stage.setVariant('incrocio');
  });

  // M1 Accessibility Preferences Popover
  m1PrefsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = m1PrefsPopover.classList.toggle('is-open');
    m1PrefsBtn.setAttribute('aria-expanded', String(isOpen));
  });

  document.addEventListener('click', (e) => {
    if (!m1PrefsPopover?.classList.contains('is-open')) return;
    if (!m1PrefsPopover.contains(e.target) && e.target !== m1PrefsBtn) {
      m1PrefsPopover.classList.remove('is-open');
      m1PrefsBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  m1PrefTwoTap?.addEventListener('change', () => m1Stage.setPreference('twoTapMode', m1PrefTwoTap.checked));
  m1PrefRelaxed?.addEventListener('change', () => m1Stage.setPreference('relaxedTimer', m1PrefRelaxed.checked));
  m1PrefReduced?.addEventListener('change', () => m1Stage.setPreference('reducedMotion', m1PrefReduced.checked));
  m1PrefHaptics?.addEventListener('change', () => m1Stage.setPreference('hapticsEnabled', m1PrefHaptics.checked));

  // Live Scoppio · M1 Atelier bindings
  m1AtAtmosBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      m1Stage.applyAtmosphere(btn.dataset.m1Atmos);
    });
  });

  m1AtMotion?.addEventListener('change', () => {
    m1Stage.setMotionConfig({ motionMode: m1AtMotion.value });
  });

  m1AtDrift?.addEventListener('input', () => {
    m1Stage.setMotionConfig({ driftScale: parseFloat(m1AtDrift.value) });
  });

  m1AtSlowmo?.addEventListener('input', () => {
    m1Stage.setMotionConfig({ aimSlowMo: parseFloat(m1AtSlowmo.value) });
  });

  m1AtTarget?.addEventListener('change', () => {
    syncM1AtelierControls(m1Stage.getPublicState());
  });

  m1AtColor?.addEventListener('input', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { color: m1AtColor.value });
  });

  m1AtRimColor?.addEventListener('input', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { rimColor: m1AtRimColor.value });
  });

  m1AtRainbow?.addEventListener('change', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { color: m1AtRainbow.checked ? 'rainbow' : m1AtColor.value });
  });

  m1AtSwatches.forEach((sw) => {
    sw.addEventListener('click', () => {
      const key = m1AtTarget.value;
      const val = sw.dataset.m1Swatch;
      m1Stage.setGroupStyle(key, { color: val });
    });
  });

  m1AtContent?.addEventListener('change', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { content: m1AtContent.value });
  });

  m1AtGlyph?.addEventListener('input', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { customGlyph: m1AtGlyph.value || '✦' });
  });

  m1AtContentAnim?.addEventListener('change', () => {
    const key = m1AtTarget.value;
    m1Stage.setGroupStyle(key, { contentAnim: m1AtContentAnim.value });
  });

  m1AtTimbre?.addEventListener('change', () => {
    const key = m1AtTarget.value;
    if (key !== 'singles') m1Stage.setGroupStyle(key, { timbre: m1AtTimbre.value });
  });

  m1AtFillSymbols?.addEventListener('click', () => {
    audio.playUIHover();
    m1Stage.setGroupStyle('A', { content: 'firefly-spirit', contentAnim: 'float' });
    m1Stage.setGroupStyle('B', { content: 'crescent-moon', contentAnim: 'pulse' });
    m1Stage.setGroupStyle('C', { content: 'dream-eye', contentAnim: 'float' });
    m1Stage.setGroupStyle('singles', { content: 'music-note', contentAnim: 'pulse' });
  });

  m1AtClearSymbols?.addEventListener('click', () => {
    audio.playUIHover();
    for (const k of ['A', 'B', 'C', 'singles']) {
      m1Stage.setGroupStyle(k, { content: 'none' });
    }
  });

  m1AtExplosion?.addEventListener('change', () => {
    m1Stage.setOptics({ explosionStyle: m1AtExplosion.value });
  });

  m1AtRim?.addEventListener('input', () => {
    m1Stage.setOptics({ rimThickness: parseFloat(m1AtRim.value) });
  });

  m1AtGloss?.addEventListener('input', () => {
    m1Stage.setOptics({ gloss: parseFloat(m1AtGloss.value) });
  });

  m1AtScale?.addEventListener('change', () => {
    audio.setParams({ scale: m1AtScale.value });
    syncM1AtelierControls(m1Stage.getPublicState());
  });

  m1AtPitch?.addEventListener('input', () => {
    audio.setParams({ pitch: parseFloat(m1AtPitch.value) });
    syncM1AtelierControls(m1Stage.getPublicState());
  });

  m1AtReverb?.addEventListener('input', () => {
    audio.setParams({ reverb: parseFloat(m1AtReverb.value) });
    syncM1AtelierControls(m1Stage.getPublicState());
  });

  m1AtRandomize?.addEventListener('click', () => {
    audio.playUIHover();
    const palettes = [
      ['#2ED5FF', '#F5D76E', '#FF9F43', '#9BB8DA'],
      ['#00F5D4', '#B56BFF', '#FF5E8E', '#64B6FF'],
      ['#FF6B6B', '#FFD166', '#4ECDC4', '#F7FFF7'],
      ['#A8EDEA', '#FED6E3', 'rainbow', '#C9D6FF']
    ];
    const symbols = ['none', 'dream-eye', 'crescent-moon', 'butterfly', 'firefly-spirit', 'music-note', 'crystal-gem', 'mini-planet'];
    const scales = ['free', 'pentatonic-major', 'lydian-gold', 'hirajoshi'];
    const explosions = ['v4-retraction', 'starburst', 'petals', 'ripple-waves'];
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const pal = pick(palettes);
    m1Stage.setGroupStyle('A', { color: pal[0], content: pick(symbols) });
    m1Stage.setGroupStyle('B', { color: pal[1], content: pick(symbols) });
    m1Stage.setGroupStyle('C', { color: pal[2], content: pick(symbols) });
    m1Stage.setGroupStyle('singles', { color: pal[3], content: Math.random() > 0.55 ? pick(symbols) : 'none' });
    m1Stage.setOptics({ explosionStyle: pick(explosions) });
    m1Stage.setMotionConfig({ motionMode: Math.random() > 0.4 ? 'respiro' : 'corrente' });
    audio.setParams({ scale: pick(scales), reverb: 0.25 + Math.random() * 0.45 });
    syncM1AtelierControls(m1Stage.getPublicState());
  });

  m1AtReset?.addEventListener('click', () => {
    audio.playUIHover();
    m1Stage.setOptics({ rimThickness: 1.0, gloss: 1.0, density: 1.0, contentScale: 1.0, explosionStyle: 'v4-retraction' });
    m1Stage.setMotionConfig({ motionMode: 'respiro', driftScale: 1.0, aimSlowMo: 0.15 });
    m1Stage.applyAtmosphere('notte-lucida');
  });

  // Existing Santuario & Arena controls
  familyTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      audio.playUIHover();
      familyTabs.forEach(t => t.classList.toggle('is-active', t === tab));
      stage.setDockFamily(tab.dataset.family);
      const firstMatch = tab.dataset.family === 'all'
        ? config.bubbles[0]
        : config.bubbles.find(b => b.family === tab.dataset.family);
      if (firstMatch) updatePortalCard(firstMatch);
    });
  });

  function syncAudioButton({ muted, state }) {
    const isSuspended = !muted && state !== 'running' && state !== 'uninitialized';
    muteBtn.classList.toggle('is-muted', muted || isSuspended);
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteLabel.textContent = muted ? 'Audio Off' : (isSuspended ? 'Riprendi Audio' : 'Audio On');
  }
  audio.onStateChange = syncAudioButton;
  muteBtn.addEventListener('click', () => {
    const isMuted = audio.toggleMute();
    syncAudioButton({ muted: isMuted, state: audio.ctx ? audio.ctx.state : 'uninitialized' });
  });

  scenarioSelect?.addEventListener('change', () => {
    audio.playUIHover();
    stage.setScenario(scenarioSelect.value);
  });

  pauseBtn.addEventListener('click', () => {
    const paused = stage.toggleArenaPause();
    pauseBtn.classList.toggle('is-active', paused);
    pauseBtn.textContent = paused ? 'Riprendi' : 'Pausa';
  });

  frenzyBtn.addEventListener('click', () => {
    const frenzy = stage.toggleArenaFrenzy();
    frenzyBtn.classList.toggle('is-active', frenzy);
    frenzyBtn.textContent = frenzy ? 'Frenesia ON' : 'Frenesia';
  });

  resetBtn.addEventListener('click', () => {
    stage.resetArena();
    pauseBtn.classList.remove('is-active');
    pauseBtn.textContent = 'Pausa';
    syncSelectorLocks();
  });

  atelier = new AtelierStudio({
    drawerEl: atelierDrawer,
    toggleBtn: atelierToggleBtn,
    closeBtn: document.getElementById('atelier-close'),
    stage,
    audio,
    config,
    onBubblesChanged: () => {
      buildQuickSelector();
      syncSelectorLocks();
      const allTab = document.querySelector('[data-family="all"]');
      if (allTab) allTab.textContent = `Tutte le ${config.bubbles.length}`;
      familyTabs.forEach(t => t.classList.toggle('is-active', t.dataset.family === stage.dockFamily));
      const selTitle = document.querySelector('#arena-quick-selector .cn-selector-head strong');
      if (selTitle) selTitle.textContent = `Selettore Rapido ${config.bubbles.length} Sfere`;
      const sel = config.bubbles.find(b => b.id === atelier.selectedBubbleId);
      if (sel) updatePortalCard(sel);
    }
  });

  buildQuickSelector();
  updatePortalCard(config.bubbles[0]);

  // Launch directly into Scoppio · M1 (floating & alive immediately!)
  applyTopMode('m1');
}

bootstrap();
