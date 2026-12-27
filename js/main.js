/**
 * SOMNIA — Entry Point
 * Hosts:
 * - Scoppio · M1 (V4 playable tactile prototype — default first screen!)
 * - Santuario (14-sphere tactile dock portal)
 * - Arena Onirica (4 dream scenarios)
 * - Atelier Onirico (live lab customization studio, preserved 100%)
 */

import { TactileAudioEngine } from './audio-engine.js';
import { ParticleEngine } from './particle-engine.js';
import { StageEngine, SPHERE_LORE } from './stage-engine.js';
import { AtelierStudio } from './atelier-studio.js';
import { getContentMeta } from './content-renderer.js';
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

  const portalCard = document.getElementById('portal-card');
  const quickSelector = document.getElementById('arena-quick-selector');
  const selectorStrip = document.getElementById('selector-strip');
  const muteBtn = document.getElementById('mute-toggle');
  const muteLabel = document.getElementById('mute-label');
  const atelierToggleBtn = document.getElementById('btn-atelier');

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

  let activeTopMode = 'm1'; // Default first screen: immediately playable Scoppio · M1!
  let stage = null;
  let m1Stage = null;
  let atelier = null;

  function renderM1Ui(state) {
    if (!state) return;

    if (m1Hud) {
      m1Hud.dataset.state = state.state;
      m1Hud.dataset.variant = state.variant;
      m1Hud.dataset.memoryCount = String(state.memoryCount);
      m1Hud.dataset.entityCount = String(state.metrics?.entityCount ?? 18);
      m1Hud.dataset.quietSky = String(state.quietSkyUnlocked);
      m1Hud.dataset.restId = m1Stage?.sim?.restEntityId || '';
    }

    // Update 3 lunar crescents: outline = best attempt, filled = active chain (or all 3 complete)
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
  }

  function applyTopMode(mode) {
    activeTopMode = mode;
    const isM1 = mode === 'm1';
    const isArena = mode === 'arena';
    const isDock = mode === 'dock';

    document.body.classList.toggle('is-m1-mode', isM1);
    modeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.mode === mode));

    if (m1Hud) m1Hud.classList.toggle('is-visible', isM1);
    if (familyTabsWrap) familyTabsWrap.style.display = isDock ? 'flex' : 'none';
    if (dockHint) dockHint.style.display = isDock ? 'flex' : 'none';
    if (arenaHud) arenaHud.classList.toggle('is-visible', isArena);
    if (portalCard) portalCard.style.display = isDock ? 'flex' : 'none';
    if (quickSelector) quickSelector.classList.toggle('is-visible', isArena);

    if (isM1) {
      atelier?.close?.();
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

  // Instantiate existing SOMNIA Lab engine (preserved intact!)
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

  // Instantiate SOMNIA M1 ("Scoppio") controller
  m1Stage = new M1StageController({
    canvas,
    sceneConfig: m1SceneConfig,
    sharedAudio: audio,
    callbacks: {
      onStateChange: (state) => renderM1Ui(state)
    }
  });

  // Respect OS prefers-reduced-motion automatically
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    m1Stage.setPreference('reducedMotion', true);
  }

  // Expose read-only diagnostic handle for verification & debugging
  if (typeof window !== 'undefined') {
    window.__SOMNIA_M1__ = m1Stage;
  }

  // Mode switching (Scoppio M1 / Santuario / Arena Onirica)
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      applyTopMode(btn.dataset.mode);
    });
  });

  // Opening Atelier while in M1 switches cleanly into Santuario so lab sliders never alter M1 rules
  atelierToggleBtn?.addEventListener('click', () => {
    if (activeTopMode === 'm1') {
      applyTopMode('dock');
    }
  }, { capture: true });

  // M1 Controls
  m1VariantBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playUIHover();
      m1Stage.setVariant(btn.dataset.m1Variant);
    });
  });

  m1PauseBtn?.addEventListener('click', () => {
    m1Stage.togglePause();
  });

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

  // Existing Santuario & Arena controls (preserved 100%)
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
    drawerEl: document.getElementById('atelier-drawer'),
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

  // Launch directly into Scoppio · M1 (first screen immediately playable!)
  applyTopMode('m1');
}

bootstrap();
