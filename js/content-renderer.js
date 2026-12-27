/**
 * SOMNIA — Procedural Oniric In-Sphere Content Renderer
 * Renders 15 psychological, dream-world, and cosmic symbols inside 3D spheres
 * including a cursor-tracking Lucid Eye, Psyche Butterfly, Purifiable Shadow Thorn,
 * Chrono Hourglass, Ancient Key, Ringed Planet, Living Firefly, and Custom Glyph.
 */

export const BUBBLE_CONTENTS = [
  { id: 'none',             group: 'Base',         label: 'Vuota (Sfera Pura)',               mechanic: 'Pura materia onirica senza contenuto' },
  // Mondo 1: Archetipi della Psiche
  { id: 'dream-eye',        group: 'Psiche',       label: 'Occhio Lucido (Ti osserva!)',      mechanic: 'Segue il cursore! Scoppio: rivela +250 pt Lucidità' },
  { id: 'butterfly',        group: 'Psiche',       label: 'Farfalla di Psiche',               mechanic: 'Libera uno spirito alato che accende altre sfere' },
  { id: 'crescent-moon',    group: 'Psiche',       label: 'Mezzaluna di Morfeo',              mechanic: 'Calma il flusso e dona +2 Combo istantaneo' },
  { id: 'shadow-thorn',     group: 'Psiche',       label: 'Frammento d’Incubo (Purifica!)',   mechanic: 'Tap: scarica d’ombra • Hold (Turbo): purifica in ORO +500 pt!' },
  // Mondo 2: Reliquie della Memoria
  { id: 'golden-coin',      group: 'Memoria',      label: 'Sigillo Aureo (3D Spin)',          mechanic: '+300 pt Memoria & risonanza metallica' },
  { id: 'crystal-gem',      group: 'Memoria',      label: 'Cristallo di Ricordo',             mechanic: 'Schegge prismatiche + 2× punti sul prossimo pop' },
  { id: 'ancient-key',      group: 'Memoria',      label: 'Chiave della Soglia',              mechanic: 'Trasmuta in oro lucido le sfere adiacenti' },
  { id: 'heart-elixir',     group: 'Memoria',      label: 'Battito Vitale',                   mechanic: '+1 Ancora di Lucidità & accordo caldo' },
  // Mondo 3: Paradossi & Tempo
  { id: 'chrono-hourglass', group: 'Paradosso',    label: 'Clessidra Chrono (Bullet-Time)',   mechanic: 'Rallenta il tempo a 0.34× per 3.5 secondi!' },
  { id: 'plasma-bomb',      group: 'Paradosso',    label: 'Nucleo Collasso (Chain Blast)',    mechanic: 'Onda d’urto a catena sulle sfere vicine' },
  { id: 'lightning-bolt',   group: 'Paradosso',    label: 'Sinapsi Volt (Archi ×3)',          mechanic: 'Lancia 3 archi sinaptici sulle sfere adiacenti' },
  { id: 'mystery-dice',     group: 'Paradosso',    label: 'Paradosso (?)',                    mechanic: 'Evento onirico casuale (Bullet-Time / Oro / Volt)' },
  // Mondo 4: Cosmo & Armonia
  { id: 'mini-planet',      group: 'Cosmo',        label: 'Mondo Interiore (Anelli)',         mechanic: 'Genera un’onda gravitazionale orbitale' },
  { id: 'firefly-spirit',   group: 'Cosmo',        label: 'Spirito Lucciola (Liberabile)',    mechanic: 'Libera una lucciola viva che vola e suona altre sfere' },
  { id: 'music-note',       group: 'Cosmo',        label: 'Risonanza Armonica',               mechanic: 'Arpeggio Celesta + vibrazione armonica' },
  // Personalizzato
  { id: 'custom-glyph',     group: 'Custom',       label: 'Simbolo / Emoji Libero...',        mechanic: 'Qualsiasi simbolo, lettera o emoji scelta da te' }
];

export function getContentMeta(id) {
  return BUBBLE_CONTENTS.find(c => c.id === id) || BUBBLE_CONTENTS[0];
}

export function drawBubbleContent(ctx, b, r, time, px, py, visual = {}) {
  const contentId = b.spec.content || 'none';
  if (!contentId || contentId === 'none') return;

  const anim = b.spec.contentAnim || visual.contentAnim || 'float';
  const scaleFactor = (b.spec.contentScale ?? visual.contentScale ?? 1.0);
  const s = r * 0.56 * scaleFactor;
  if (s < 4) return;

  let ox = px * r * 0.22;
  let oy = py * r * 0.22;
  let rot = 0;
  let pulse = 1;

  if (anim === 'float') {
    oy += Math.sin(time * 0.0032 + b.seed) * r * 0.08;
    rot = contentId === 'dream-eye' ? 0 : Math.sin(time * 0.002 + b.seed) * 0.14;
  } else if (anim === 'spin') {
    rot = contentId === 'dream-eye' ? 0 : (time * 0.0018 + b.seed) % (Math.PI * 2);
  } else if (anim === 'pulse') {
    pulse = 1 + Math.sin(time * 0.0065 + b.seed) * 0.13;
  } else if (anim === 'orbit') {
    const a = time * 0.0026 + b.seed;
    ox += Math.cos(a) * r * 0.16;
    oy += Math.sin(a) * r * 0.16;
    rot = contentId === 'dream-eye' ? 0 : a * 0.5;
  }

  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(rot);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = 'rgba(8, 10, 14, 0.58)';
  ctx.shadowBlur = 8;

  switch (contentId) {
    case 'dream-eye':        _drawDreamEye(ctx, s, px, py, time, b.seed); break;
    case 'butterfly':        _drawButterfly(ctx, s, time, b.seed); break;
    case 'crescent-moon':    _drawCrescentMoon(ctx, s); break;
    case 'shadow-thorn':     _drawShadowThorn(ctx, s, time, b.seed); break;
    case 'golden-coin':      _drawGoldenCoin(ctx, s, time, b.seed); break;
    case 'crystal-gem':      _drawCrystalGem(ctx, s, time, b.seed); break;
    case 'ancient-key':      _drawAncientKey(ctx, s); break;
    case 'heart-elixir':     _drawHeartElixir(ctx, s, time, b.seed); break;
    case 'chrono-hourglass': _drawHourglass(ctx, s, time, b.seed); break;
    case 'plasma-bomb':      _drawPlasmaBomb(ctx, s, time, b.seed); break;
    case 'lightning-bolt':   _drawLightning(ctx, s); break;
    case 'mystery-dice':     _drawMysteryDice(ctx, s); break;
    case 'mini-planet':      _drawMiniPlanet(ctx, s, time, b.seed); break;
    case 'firefly-spirit':   _drawFireflySpirit(ctx, s, time, b.seed); break;
    case 'music-note':       _drawMusicNote(ctx, s); break;
    case 'custom-glyph':     _drawCustomGlyph(ctx, s, b.spec.customGlyph || '✦'); break;
    default: break;
  }

  ctx.restore();
}

function _drawDreamEye(ctx, s, px, py, time, seed) {
  // Subtle natural blink cycle every ~5.5 seconds
  const blinkCycle = (time * 0.001 + seed) % 5.6;
  const openAmt = blinkCycle > 5.35 ? Math.max(0.12, Math.abs(Math.cos((blinkCycle - 5.35) * Math.PI * 4))) : 1;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-s * 0.92, 0);
  ctx.quadraticCurveTo(0, -s * 0.78 * openAmt, s * 0.92, 0);
  ctx.quadraticCurveTo(0, s * 0.78 * openAmt, -s * 0.92, 0);
  ctx.closePath();

  const sclera = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 0.95);
  sclera.addColorStop(0, '#FFFDF7');
  sclera.addColorStop(0.72, '#DCE4F2');
  sclera.addColorStop(1, '#9BA8C7');
  ctx.fillStyle = sclera;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Cursor-tracking golden-cyan iris!
  const lookX = px * s * 0.32;
  const lookY = py * s * 0.22;
  const irisR = s * 0.4;
  const irisGrad = ctx.createRadialGradient(lookX, lookY, irisR * 0.2, lookX, lookY, irisR);
  irisGrad.addColorStop(0, '#121520');
  irisGrad.addColorStop(0.42, '#D4AF37');
  irisGrad.addColorStop(0.82, '#2ED5FF');
  irisGrad.addColorStop(1, '#1A2440');
  ctx.beginPath();
  ctx.arc(lookX, lookY, irisR, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Pupil + pinpoint catchlight
  ctx.beginPath();
  ctx.arc(lookX, lookY, irisR * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#0A0D14';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lookX - irisR * 0.22, lookY - irisR * 0.22, irisR * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Golden eyelid rim
  ctx.strokeStyle = '#F5E199';
  ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.stroke();
  ctx.restore();
}

function _drawButterfly(ctx, s, time, seed) {
  const flap = 0.42 + Math.abs(Math.sin(time * 0.0065 + seed)) * 0.58;
  ctx.save();
  const drawSide = (dir) => {
    ctx.save();
    ctx.scale(dir * flap, 1);
    const wg = ctx.createLinearGradient(0, -s * 0.7, s * 0.85, s * 0.5);
    wg.addColorStop(0, '#E3FAFF');
    wg.addColorStop(0.45, '#A55EEA');
    wg.addColorStop(1, '#F5D76E');
    ctx.fillStyle = wg;
    // Upper wing
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.1);
    ctx.bezierCurveTo(s * 0.45, -s * 0.95, s * 1.05, -s * 0.45, s * 0.68, s * 0.1);
    ctx.quadraticCurveTo(s * 0.32, s * 0.16, 0, s * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Lower wing
    ctx.beginPath();
    ctx.moveTo(0, s * 0.06);
    ctx.bezierCurveTo(s * 0.65, s * 0.18, s * 0.62, s * 0.82, s * 0.18, s * 0.62);
    ctx.quadraticCurveTo(s * 0.05, s * 0.42, 0, s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawSide(1);
  drawSide(-1);
  // Luminous body
  ctx.beginPath();
  ctx.ellipse(0, s * 0.06, s * 0.08, s * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF9DB';
  ctx.fill();
  ctx.restore();
}

function _drawCrescentMoon(ctx, s) {
  ctx.save();
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.78, 0.45, Math.PI * 2 - 0.45);
  ctx.arc(s * 0.34, 0, s * 0.62, Math.PI * 2 - 0.65, 0.65, true);
  ctx.closePath();
  const g = ctx.createLinearGradient(-s * 0.7, -s * 0.7, s * 0.4, s * 0.7);
  g.addColorStop(0, '#FFFDF2');
  g.addColorStop(0.55, '#F5D76E');
  g.addColorStop(1, '#B88920');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tiny 4-point companion star
  ctx.fillStyle = '#FFFDF0';
  const sx = s * 0.44, sy = -s * 0.16, sr = s * 0.2;
  ctx.beginPath();
  ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr * 0.28, sy - sr * 0.28); ctx.lineTo(sx + sr, sy);
  ctx.lineTo(sx + sr * 0.28, sy + sr * 0.28); ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr * 0.28, sy + sr * 0.28);
  ctx.lineTo(sx - sr, sy); ctx.lineTo(sx - sr * 0.28, sy - sr * 0.28); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function _drawShadowThorn(ctx, s, time, seed) {
  // Jagged obsidian nightmare crystal pulsing with crimson-violet core
  const pulse = 0.72 + Math.sin(time * 0.011 + seed) * 0.28;
  ctx.save();
  ctx.rotate(time * 0.0008 + seed);
  ctx.beginPath();
  const pts = 7;
  for (let i = 0; i < pts * 2; i++) {
    const a = (i / (pts * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? s * 0.9 : s * 0.34;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, s * 0.05, 0, 0, s * 0.9);
  g.addColorStop(0, `rgba(255, 70, 95, ${pulse})`);
  g.addColorStop(0.5, '#2A1429');
  g.addColorStop(1, '#090A0F');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 94, 120, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function _drawGoldenCoin(ctx, s, time, seed) {
  const spinX = Math.max(0.22, Math.abs(Math.cos(time * 0.0032 + seed)));
  ctx.save();
  ctx.scale(spinX, 1);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, '#FFF8D6'); g.addColorStop(0.45, '#D4AF37'); g.addColorStop(1, '#8C6715');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#FFF9DB'; ctx.lineWidth = Math.max(1.6, s * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(92, 62, 10, 0.65)'; ctx.lineWidth = Math.max(1, s * 0.06); ctx.stroke();
  ctx.fillStyle = '#FFFDF2';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.34); ctx.lineTo(s * 0.14, 0); ctx.lineTo(0, s * 0.34); ctx.lineTo(-s * 0.14, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function _drawCrystalGem(ctx, s, time, seed) {
  const hue = ((time * 0.06 + seed * 40) % 360);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.68, -s * 0.18); ctx.lineTo(0, s * 0.9); ctx.lineTo(-s * 0.68, -s * 0.18); ctx.closePath();
  const g = ctx.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.6, s * 0.8);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.4, `hsl(${hue}, 95%, 72%)`); g.addColorStop(1, `hsl(${(hue + 75) % 360}, 88%, 48%)`);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1.2, s * 0.08); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.68, -s * 0.18); ctx.lineTo(s * 0.68, -s * 0.18);
  ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.22, -s * 0.18); ctx.lineTo(0, s * 0.9);
  ctx.moveTo(0, -s * 0.9); ctx.lineTo(-s * 0.22, -s * 0.18); ctx.lineTo(0, s * 0.9);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1; ctx.stroke();
}

function _drawAncientKey(ctx, s) {
  ctx.save(); ctx.rotate(-0.45);
  ctx.strokeStyle = '#F5E199'; ctx.lineWidth = Math.max(2, s * 0.15); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.36, 0, s * 0.32, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.04, 0); ctx.lineTo(s * 0.78, 0);
  ctx.moveTo(s * 0.44, 0); ctx.lineTo(s * 0.44, s * 0.28);
  ctx.moveTo(s * 0.68, 0); ctx.lineTo(s * 0.68, s * 0.34); ctx.stroke();
  ctx.restore();
}

function _drawHeartElixir(ctx, s, time, seed) {
  const beat = 1 + Math.pow(Math.max(0, Math.sin(time * 0.005 + seed)), 4) * 0.14;
  ctx.save(); ctx.scale(beat, beat);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.72);
  ctx.bezierCurveTo(-s * 0.95, s * 0.1, -s * 0.85, -s * 0.75, 0, -s * 0.26);
  ctx.bezierCurveTo(s * 0.85, -s * 0.75, s * 0.95, s * 0.1, 0, s * 0.72); ctx.closePath();
  const g = ctx.createRadialGradient(-s * 0.24, -s * 0.25, s * 0.08, 0, 0, s);
  g.addColorStop(0, '#FFB3C6'); g.addColorStop(0.45, '#FF4D6D'); g.addColorStop(1, '#A4133C');
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#FFF0F3'; ctx.lineWidth = Math.max(1.2, s * 0.08); ctx.stroke();
  ctx.restore();
}

function _drawHourglass(ctx, s, time, seed) {
  const sand = (Math.sin(time * 0.002 + seed) + 1) * 0.5;
  ctx.strokeStyle = '#F5E199'; ctx.lineWidth = Math.max(1.6, s * 0.1); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.56, -s * 0.78); ctx.lineTo(s * 0.56, -s * 0.78); ctx.moveTo(-s * 0.56, s * 0.78); ctx.lineTo(s * 0.56, s * 0.78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.48, -s * 0.74); ctx.lineTo(s * 0.48, -s * 0.74); ctx.lineTo(0, 0); ctx.lineTo(s * 0.48, s * 0.74); ctx.lineTo(-s * 0.48, s * 0.74); ctx.lineTo(0, 0); ctx.closePath();
  ctx.fillStyle = 'rgba(46, 213, 255, 0.22)'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#F5D76E';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.34 * (1 - sand * 0.5), -s * 0.52 * (1 - sand * 0.4)); ctx.lineTo(s * 0.34 * (1 - sand * 0.5), -s * 0.52 * (1 - sand * 0.4)); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.7); ctx.lineTo(s * 0.4, s * 0.7); ctx.lineTo(0, s * (0.7 - 0.46 * (0.35 + sand * 0.65))); ctx.closePath(); ctx.fill();
}

function _drawPlasmaBomb(ctx, s, time, seed) {
  const glow = 0.65 + Math.sin(time * 0.014 + seed) * 0.35;
  ctx.strokeStyle = '#D4AF37'; ctx.lineWidth = Math.max(1.8, s * 0.13); ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5); ctx.lineTo(Math.cos(a) * s * 0.88, Math.sin(a) * s * 0.88); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, s * 0.58, 0, Math.PI * 2); ctx.fillStyle = '#1B1F27'; ctx.fill(); ctx.strokeStyle = '#FF5252'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fillStyle = `rgba(255, 110, 64, ${glow})`; ctx.fill();
}

function _drawLightning(ctx, s) {
  ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.88); ctx.lineTo(-s * 0.44, s * 0.06); ctx.lineTo(s * 0.02, s * 0.06); ctx.lineTo(-s * 0.2, s * 0.88); ctx.lineTo(s * 0.46, -s * 0.12); ctx.lineTo(0, -s * 0.12); ctx.closePath();
  const g = ctx.createLinearGradient(0, -s, 0, s); g.addColorStop(0, '#FFFDF0'); g.addColorStop(0.5, '#FFE66D'); g.addColorStop(1, '#2ED5FF');
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.1; ctx.stroke();
}

function _drawMysteryDice(ctx, s) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 - Math.PI / 6; const x = Math.cos(a) * s * 0.78, y = Math.sin(a) * s * 0.78; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.closePath(); ctx.fillStyle = 'rgba(20, 23, 29, 0.82)'; ctx.fill(); ctx.strokeStyle = '#F5E199'; ctx.lineWidth = Math.max(1.8, s * 0.11); ctx.stroke();
  ctx.font = `800 ${Math.round(s * 1.05)}px "Cormorant Garamond", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#F5E199'; ctx.fillText('?', 0, s * 0.05);
}

function _drawMiniPlanet(ctx, s, time, seed) {
  ctx.save(); ctx.rotate(-0.35);
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.96, s * 0.3, 0, Math.PI, Math.PI * 2); ctx.strokeStyle = 'rgba(245, 225, 153, 0.65)'; ctx.lineWidth = Math.max(1.8, s * 0.12); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(-s * 0.18, -s * 0.18, s * 0.05, 0, 0, s * 0.55); g.addColorStop(0, '#E3FAFF'); g.addColorStop(0.5, '#4A90E2'); g.addColorStop(1, '#1E1A4A');
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.96, s * 0.3, 0, 0, Math.PI); ctx.strokeStyle = '#F5E199'; ctx.lineWidth = Math.max(2, s * 0.13); ctx.stroke();
  const ma = time * 0.004 + seed;
  ctx.beginPath(); ctx.arc(Math.cos(ma) * s * 0.96, Math.sin(ma) * s * 0.3, Math.max(1.8, s * 0.12), 0, Math.PI * 2); ctx.fillStyle = '#FFFDF0'; ctx.fill();
  ctx.restore();
}

function _drawFireflySpirit(ctx, s, time, seed) {
  const flap = Math.sin(time * 0.026 + seed) * 0.45;
  const hoverY = Math.sin(time * 0.008 + seed) * s * 0.12;
  ctx.save(); ctx.translate(0, hoverY);
  ctx.fillStyle = 'rgba(227, 250, 255, 0.62)';
  ctx.save(); ctx.rotate(-0.55 + flap); ctx.beginPath(); ctx.ellipse(-s * 0.34, -s * 0.12, s * 0.42, s * 0.18, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.rotate(0.55 - flap); ctx.beginPath(); ctx.ellipse(s * 0.34, -s * 0.12, s * 0.42, s * 0.18, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.56); glow.addColorStop(0, '#FFFFFF'); glow.addColorStop(0.45, '#F5D76E'); glow.addColorStop(1, 'rgba(245, 215, 110, 0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function _drawMusicNote(ctx, s) {
  ctx.fillStyle = '#F5E199'; ctx.strokeStyle = '#FFF9DB'; ctx.lineWidth = Math.max(1.8, s * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-s * 0.34, s * 0.42, s * 0.24, s * 0.18, -0.3, 0, Math.PI * 2); ctx.ellipse(s * 0.34, s * 0.24, s * 0.24, s * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * 0.14, s * 0.36); ctx.lineTo(-s * 0.14, -s * 0.56); ctx.lineTo(s * 0.54, -s * 0.72); ctx.lineTo(s * 0.54, s * 0.18); ctx.stroke();
}

function _drawCustomGlyph(ctx, s, glyph) {
  const txt = String(glyph || '✦').slice(0, 3);
  ctx.font = `700 ${Math.round(s * (txt.length > 1 ? 0.92 : 1.22))}px "Plus Jakarta Sans", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#FFFDF5';
  ctx.fillText(txt, 0, s * 0.04);
}
