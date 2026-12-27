/**
 * Cook Nation — 3D Materic Bubble Canvas 2D Renderer (Atelier-Ready)
 * Supports dynamic live parameters: rimThickness, specularGloss, opticalDensity,
 * wobbleBoost, globalMagnetic, globalGhost, globalDoubleShell, and custom bubbles.
 */

import { drawBubbleContent } from './content-renderer.js';

export function hexToRgb(hex) {
  if (!hex || hex === 'rainbow') return { r: 245, g: 215, b: 110 };
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function hslToCss(h, s, l, a = 1) {
  return `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;
}

export function drawBubble(ctx, b, time, pointer, visual = {}) {
  if (!b.visible || b.scale <= 0.01) return;

  const spec = b.spec;
  const scaleMul = visual.bubbleScale ?? 1;
  const baseR = b.r * b.scale * scaleMul;
  if (baseR < 2) return;

  const rimMul = visual.rimThickness ?? 1;
  const glossMul = visual.specularGloss ?? 1;
  const density = visual.opticalDensity ?? 1; // 0.55 glassier .. 1.35 denser pearl
  const wobbleBoost = visual.wobbleBoost ?? 1;
  const isGhost = spec.material === 'chromatic-ghost' || spec.isGhost || visual.globalGhost;
  const isMagnetic = spec.material === 'magnetic-alloy' || spec.isMagnetic || visual.globalMagnetic;
  const isDouble = Boolean(spec.doublePop || visual.globalDoubleShell);

  const dx = pointer.active ? (pointer.x - b.x) : 0;
  const dy = pointer.active ? (pointer.y - b.y) : 0;
  const dist = Math.hypot(dx, dy) || 1;
  const pull = Math.min(1, dist / 260);
  const px = (dx / dist) * pull;
  const py = (dy / dist) * pull;
  const ptrAngle = Math.atan2(dy, dx);

  const holdP = b.holdProgress || 0;
  const jitterAmp = holdP > 0 ? (0.8 + holdP * 4.4) : 0;
  const jx = jitterAmp ? Math.sin(time * 0.095 + b.seed) * jitterAmp : 0;
  const jy = jitterAmp ? Math.cos(time * 0.115 + b.seed * 1.7) * jitterAmp : 0;

  let sx = b.squashX || 1;
  let sy = b.squashY || 1;
  const wobAmp = (spec.material === 'gel-squash' ? 0.048 : 0.014) * wobbleBoost;
  if (wobAmp > 0.002) {
    const wob = Math.sin(time * 0.0042 + b.seed) * wobAmp;
    sx *= (1 + wob);
    sy *= (1 - wob);
  }
  if (holdP > 0) {
    const pulse = Math.sin(time * 0.032) * 0.035 * holdP;
    sx *= (1 + pulse + holdP * 0.07);
    sy *= (1 - pulse + holdP * 0.07);
  }

  ctx.save();
  ctx.translate(b.x + jx, b.y + jy);
  ctx.scale(sx, sy);

  // Fantasma chromatic aberration ghosts
  if (isGhost) {
    const phase = Math.sin(time * 0.006 + b.seed) * 5;
    const gx = 3.5 + phase * 0.4 + px * 4;
    const gy = -2.2 + py * 3;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(-gx, -gy, baseR * 0.99, 0, Math.PI * 2);
    ctx.strokeStyle = '#2ED5FF';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, baseR * 0.99, 0, Math.PI * 2);
    ctx.strokeStyle = '#FF4FD8';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Magnete rotating field arcs
  if (isMagnetic) {
    ctx.save();
    const rot = time * 0.0018 + b.seed;
    const fieldR = baseR * (1.2 + Math.sin(time * 0.005) * 0.05 + holdP * 0.22);
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.28 + holdP * 0.45})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const a0 = rot + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, fieldR, a0, a0 + 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  const isBareCore = isDouble && b.shellIntact === false;
  const r = isBareCore ? baseR * 0.66 : baseR;
  const isPrism = spec.color === 'rainbow' || spec.material === 'iridescent-film';
  const prismHue = ((ptrAngle * 180) / Math.PI + 360 + time * 0.035 + dist * 0.14) % 360;
  const mainColor = isPrism ? hslToCss(prismHue, 92, 62, 1) : spec.color;
  const rimCol = isPrism ? hslToCss((prismHue + 190) % 360, 100, 88, 1) : spec.rimColor;

  // Ambient studio glow
  ctx.save();
  const auraR = r * (1.42 + (b.hovered ? 0.12 : 0) + holdP * 0.24);
  const aura = ctx.createRadialGradient(0, r * 0.12, r * 0.55, 0, r * 0.12, auraR);
  if (isPrism) {
    aura.addColorStop(0, hslToCss(prismHue, 95, 65, 0.3 + holdP * 0.24));
    aura.addColorStop(0.55, hslToCss((prismHue + 90) % 360, 90, 58, 0.11));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    aura.addColorStop(0, rgba(spec.color, (0.28 + (b.hovered ? 0.12 : 0) + holdP * 0.28) * Math.min(1.4, rimMul)));
    aura.addColorStop(0.6, rgba(spec.color, 0.08));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Interior clip
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const lightX = -r * 0.34 + px * r * 0.18;
  const lightY = -r * 0.36 + py * r * 0.18;
  const bodyGrad = ctx.createRadialGradient(lightX, lightY, r * 0.06, 0, 0, r * 1.06);

  if (spec.material === 'glass-bubble' || spec.material === 'liquid-meniscus') {
    bodyGrad.addColorStop(0, rgba(spec.rimColor, 0.42 * density));
    bodyGrad.addColorStop(0.32, rgba(spec.color, 0.24 * density));
    bodyGrad.addColorStop(0.74, rgba(spec.color, 0.58 * density));
    bodyGrad.addColorStop(0.94, rgba(spec.color, 0.88));
    bodyGrad.addColorStop(1, rgba(spec.rimColor, 0.95));
  } else if (spec.material === 'liquid-pearl') {
    bodyGrad.addColorStop(0, '#FFFDF2');
    bodyGrad.addColorStop(0.28, rgba(spec.color, 0.85));
    bodyGrad.addColorStop(0.68, rgba(spec.color, 0.96));
    bodyGrad.addColorStop(0.92, 'rgba(120, 88, 22, 0.92)');
    bodyGrad.addColorStop(1, spec.rimColor || '#FFF9DB');
  } else if (spec.material === 'dark-crema') {
    bodyGrad.addColorStop(0, rgba(spec.rimColor, 0.8));
    bodyGrad.addColorStop(0.32, rgba(spec.color, 0.9));
    bodyGrad.addColorStop(0.75, 'rgba(42, 26, 17, 0.95)');
    bodyGrad.addColorStop(1, spec.rimColor || '#E6CCB2');
  } else if (spec.material === 'micro-foam') {
    bodyGrad.addColorStop(0, '#FFF6E8');
    bodyGrad.addColorStop(0.36, rgba(spec.color, 0.78 * density));
    bodyGrad.addColorStop(0.78, rgba(spec.color, 0.95));
    bodyGrad.addColorStop(1, spec.rimColor || '#FAEDCD');
  } else if (spec.material === 'magnetic-alloy') {
    bodyGrad.addColorStop(0, rgba(spec.rimColor, 0.72));
    bodyGrad.addColorStop(0.28, rgba(spec.color, 0.88));
    bodyGrad.addColorStop(0.68, 'rgba(20, 38, 68, 0.92)');
    bodyGrad.addColorStop(1, '#D4AF37');
  } else if (isPrism) {
    bodyGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
    bodyGrad.addColorStop(0.26, hslToCss(prismHue, 96, 68, 0.34 * density));
    bodyGrad.addColorStop(0.58, hslToCss((prismHue + 75) % 360, 94, 58, 0.48 * density));
    bodyGrad.addColorStop(0.84, hslToCss((prismHue + 165) % 360, 96, 64, 0.72));
    bodyGrad.addColorStop(1, hslToCss((prismHue + 250) % 360, 100, 84, 0.92));
  } else if (spec.material === 'double-shell') {
    if (isBareCore) {
      bodyGrad.addColorStop(0, '#FFF5FA');
      bodyGrad.addColorStop(0.32, rgba(spec.color, 0.86));
      bodyGrad.addColorStop(0.76, rgba(spec.color, 0.98));
      bodyGrad.addColorStop(1, '#FFD4E8');
    } else {
      bodyGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
      bodyGrad.addColorStop(0.45, rgba(spec.color, 0.18 * density));
      bodyGrad.addColorStop(0.82, rgba(spec.color, 0.48 * density));
      bodyGrad.addColorStop(1, 'rgba(255,245,250,0.88)');
    }
  } else if (spec.material === 'chromatic-ghost') {
    bodyGrad.addColorStop(0, 'rgba(235, 224, 255, 0.34)');
    bodyGrad.addColorStop(0.42, rgba(spec.color, 0.28 * density));
    bodyGrad.addColorStop(0.8, rgba(spec.color, 0.58 * density));
    bodyGrad.addColorStop(1, rgba(spec.rimColor, 0.85));
  } else {
    bodyGrad.addColorStop(0, rgba(spec.rimColor, 0.52 * density));
    bodyGrad.addColorStop(0.34, rgba(spec.color, 0.36 * density));
    bodyGrad.addColorStop(0.78, rgba(spec.color, 0.78 * density));
    bodyGrad.addColorStop(1, rgba(spec.rimColor, 0.92));
  }

  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  _drawMaterialDetails(ctx, b, spec, r, time, px, py, prismHue, isBareCore, isDouble);

  // Enclosed 3D Payload Content (behind crescent specular highlight for authentic glass depth!)
  drawBubbleContent(ctx, b, r, time, px, py, visual);

  // Bottom-Right Caustic Bounce Light
  const causticX = r * 0.28 - px * r * 0.1;
  const causticY = r * 0.34 - py * r * 0.1;
  const caustic = ctx.createRadialGradient(causticX, causticY, r * 0.04, causticX, causticY, r * 0.62);
  caustic.addColorStop(0, isPrism ? hslToCss((prismHue + 180) % 360, 100, 82, 0.62 * glossMul) : rgba(spec.rimColor, 0.56 * glossMul));
  caustic.addColorStop(0.48, isPrism ? hslToCss((prismHue + 120) % 360, 95, 65, 0.22) : rgba(spec.color, 0.18));
  caustic.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.arc(causticX, causticY, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Inner Meniscus Rim
  const innerRim = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  innerRim.addColorStop(0, 'rgba(0,0,0,0)');
  innerRim.addColorStop(0.76, 'rgba(0,0,0,0.16)');
  innerRim.addColorStop(0.92, isPrism ? hslToCss(prismHue, 100, 82, 0.52) : rgba(spec.rimColor, 0.44 * rimMul));
  innerRim.addColorStop(1, isPrism ? '#FFFFFF' : rgba(spec.rimColor, 0.9));
  ctx.fillStyle = innerRim;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Top-Left Crescent Specular Highlight (cursor micro-parallax + gloss control)
  if (glossMul > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, glossMul);
    ctx.translate(px * r * 0.12, py * r * 0.12);

    const specBloom = ctx.createRadialGradient(-r * 0.36, -r * 0.38, r * 0.02, -r * 0.34, -r * 0.36, r * 0.48);
    specBloom.addColorStop(0, 'rgba(255,255,255,0.72)');
    specBloom.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    specBloom.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = specBloom;
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.36, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, Math.PI * 1.07, Math.PI * 1.47);
    ctx.quadraticCurveTo(-r * 0.44, -r * 0.46, Math.cos(Math.PI * 1.07) * r * 0.84, Math.sin(Math.PI * 1.07) * r * 0.84);
    ctx.closePath();
    const crescentGrad = ctx.createLinearGradient(-r * 0.72, -r * 0.72, -r * 0.1, -r * 0.25);
    crescentGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
    crescentGrad.addColorStop(0.55, 'rgba(255,255,255,0.78)');
    crescentGrad.addColorStop(1, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = crescentGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-r * 0.56, -r * 0.12, r * 0.055, r * 0.095, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // end interior clip

  // Outer Luminous Meniscus Stroke
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = holdP > 0.05
    ? `rgba(212, 175, 55, ${0.72 + holdP * 0.28})`
    : (isPrism ? rimCol : rgba(spec.rimColor, 0.86));
  ctx.lineWidth = Math.max(1.2, (r * 0.042 * rimMul) + holdP * 1.6);
  ctx.shadowColor = holdP > 0.05 ? '#D4AF37' : mainColor;
  ctx.shadowBlur = (10 + (b.hovered ? 8 : 0) + holdP * 18) * Math.min(1.8, rimMul);
  ctx.stroke();
  ctx.restore();

  if (b.showInsideLabel) {
    const hasContent = Boolean(spec.content && spec.content !== 'none');
    const ly = hasContent ? r * 0.62 : 0;
    const fz = hasContent ? Math.max(8.5, Math.min(10.5, r * 0.21)) : Math.max(10, Math.min(13, r * 0.26));
    ctx.save();
    ctx.font = `600 ${fz}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(12, 14, 17, 0.72)';
    ctx.fillText(spec.label, 0, ly + 1, r * 1.48);
    ctx.fillStyle = '#FFFDF5';
    ctx.fillText(spec.label, 0, ly, r * 1.48);
    ctx.restore();
  }

  ctx.restore();
}

function _drawMaterialDetails(ctx, b, spec, r, time, px, py, prismHue, isBareCore, isDouble) {
  // If globalDoubleShell is turned on for any bubble, show nested pearl core too!
  if (isDouble && spec.material !== 'double-shell' && !isBareCore) {
    const cx = px * r * 0.22;
    const cy = py * r * 0.22;
    const coreR = r * 0.44;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fillStyle = rgba(spec.rimColor || '#FFF9DB', 0.42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  switch (spec.material) {
    case 'simmering-gel':
      for (let i = 0; i < 6; i++) {
        const phase = ((time * 0.00055 + i * 0.19 + b.seed) % 1);
        const bx = Math.sin(i * 2.4 + b.seed) * r * 0.48;
        const by = r * 0.62 - phase * r * 1.2;
        const br = (2.2 + (i % 3) * 1.6) * (1 - phase * 0.4);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 224, 178, ${0.42 * Math.sin(phase * Math.PI)})`;
        ctx.fill();
      }
      break;
    case 'frost-membrane':
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 255, 249, 0.36)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
        ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
        ctx.stroke();
      }
      ctx.restore();
      break;
    case 'micro-foam':
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.85 + i * 0.31;
        const d = r * (0.52 + (i % 3) * 0.12);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.06 + (i % 2) * 0.035), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 237, 205, 0.26)';
        ctx.fill();
      }
      break;
    case 'zest-shell':
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + b.seed;
        const d = r * (0.64 + (i % 2) * 0.14);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(1.3, r * 0.036), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 253, 240, 0.42)';
        ctx.fill();
      }
      break;
    case 'dark-crema':
      ctx.save();
      ctx.rotate(time * 0.00035 + b.seed);
      ctx.strokeStyle = 'rgba(230, 204, 178, 0.34)';
      ctx.lineWidth = r * 0.09;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0.3, Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
      break;
    case 'liquid-pearl':
      ctx.save();
      ctx.rotate(time * 0.0006 + px * 0.4);
      const band = ctx.createLinearGradient(-r, -r * 0.3, r, r * 0.3);
      band.addColorStop(0, 'rgba(255, 249, 219, 0)');
      band.addColorStop(0.5, 'rgba(255, 249, 219, 0.38)');
      band.addColorStop(1, 'rgba(255, 249, 219, 0)');
      ctx.fillStyle = band;
      ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
      ctx.restore();
      break;
    case 'neon-opalescent':
      ctx.beginPath();
      ctx.arc(px * r * 0.08, py * r * 0.08, r * (0.55 + Math.sin(time * 0.004 + b.seed) * 0.06), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242, 229, 255, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    case 'iridescent-film': {
      const sw = ctx.createLinearGradient(-r, -r, r, r);
      sw.addColorStop(0, hslToCss(prismHue, 100, 74, 0.35));
      sw.addColorStop(0.35, hslToCss((prismHue + 95) % 360, 100, 68, 0.24));
      sw.addColorStop(0.7, hslToCss((prismHue + 205) % 360, 100, 70, 0.32));
      sw.addColorStop(1, hslToCss((prismHue + 310) % 360, 100, 76, 0.38));
      ctx.fillStyle = sw;
      ctx.beginPath();
      ctx.arc(px * r * 0.14, py * r * 0.14, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'magnetic-alloy':
      ctx.save();
      ctx.translate(px * r * 0.15, py * r * 0.15);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#F5E199';
      ctx.fill();
      ctx.restore();
      break;
    case 'double-shell':
      if (!isBareCore) {
        const cx = px * r * 0.24;
        const cy = py * r * 0.24;
        const coreR = r * 0.52;
        const coreGrad = ctx.createRadialGradient(cx - coreR * 0.32, cy - coreR * 0.32, coreR * 0.08, cx, cy, coreR);
        coreGrad.addColorStop(0, '#FFF5FA');
        coreGrad.addColorStop(0.35, rgba(spec.color, 0.85));
        coreGrad.addColorStop(0.78, rgba(spec.color, 0.98));
        coreGrad.addColorStop(1, '#FFD4E8');
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fillStyle = coreGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * 0.76, Math.PI * 1.1, Math.PI * 1.46);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = Math.max(1.5, coreR * 0.14);
        ctx.lineCap = 'round';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.55 + Math.sin(time * 0.015) * 0.12), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      break;
    case 'chromatic-ghost':
      ctx.save();
      ctx.globalAlpha = 0.2;
      const offset = Math.floor(time * 0.05) % 8;
      ctx.fillStyle = '#2ED5FF';
      for (let y = -r + offset; y < r; y += 8) ctx.fillRect(-r, y, r * 2, 1.5);
      ctx.restore();
      break;
    default:
      break;
  }
}
