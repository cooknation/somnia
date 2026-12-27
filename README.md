# SOMNIA — Lucid Sphere Lab

An independent, zero-dependency **Canvas 2D + Web Audio API** interactive dream-sphere engine and game prototype lab.

## Highlights

- **14 Oniric Archetype Spheres** across 3 families (*Sogno Lucido*, *Subconscio*, *Paradosso*) with 14 procedural 3D materials, luminous meniscus rims, top-left crescent specular highlights, cursor micro-parallax, and elastic spring respawn.
- **Dual-Gesture Tactile Physics**: rapid **Tap** for dedicated particle bursts, **Hold (`>= 400ms`)** for a synced golden SVG loading ring, rising tension vibration, and amplified **Turbo Pop**.
- **Special Sphere Mechanics**: *Prisma* (pointer-reactive iridescence), *Attrattore* (live magnetic pull/repel), *Crisalide* (2-stage outer-shell + inner-core pop), and *Miraggio* (3-echo spectral chain).
- **15 Procedural 3D In-Sphere Contents** (+ Empty + Custom Emoji/Glyph) including a cursor-tracking **Occhio Lucido**, **Farfalla di Psiche**, **Mezzaluna di Morfeo**, **Frammento d'Incubo** (purifiable into gold on Hold), **Clessidra Chrono** (Bullet-Time slow-motion), and autonomous freed **Firefly Spirits**.
- **Procedural Web Audio API Synthesizer**: 16 synthesized sound profiles, in-memory **Convolver Reverb**, rhythmic **Feedback Delay**, and **5 Harmonic Musical Scales** (*Pentatonica Maggiore/Minore, Lidia Dorata, Hirajoshi, Cromatica*) — zero external audio files.
- **Atelier Onirico (Live Studio & Level Editor)**: real-time customization of color, material, enclosed content, motion choreography, cursor force fields, explosion FX, audio synth, custom sphere forging, and game-ready JSON export.
- **4 Playable Scenarios**: *Sandbox Onirico*, *Tessitore di Ricordi*, *Soglia del Paradosso*, and *Santuario delle Lucciole*.

## Quick Start

Serve the directory with any static HTTP server (required for ES modules and `fetch` of `config/somnia-spheres.json`):

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a standard browser tab (Chrome, Safari, Edge, or Firefox) to enjoy full Web Audio API synthesis at 60+ FPS.

## Architecture

| File | Role |
| :--- | :--- |
| `index.html` | Semantic shell, SOMNIA celestial SVG emblem, golden SVG hold ring overlay & Atelier drawer |
| `styles/main.css` | Deep obsidian (`#0F1218`) & lunar gold (`#D4AF37`) responsive design system |
| `config/somnia-spheres.json` | Registry of the 14 archetype spheres & theme defaults |
| `js/bubble-renderer.js` | High-DPI Canvas 2D 3D materic sphere renderer |
| `js/content-renderer.js` | 15 procedural 3D enclosed objects + custom glyph renderer |
| `js/particle-engine.js` | 31 tap/hold particle choreographies, slow-mo `timeScale` & chain arcs |
| `js/stage-engine.js` | Santuario (Dock), Arena Onirica, 5 motion modes, 4 cursor fields, buffs, freed spirits & 4 scenarios |
| `js/audio-engine.js` | Procedural Web Audio API synthesizer, Convolver Reverb, Delay & musical scale quantizer |
| `js/atelier-studio.js` | Live customization studio, 5 presets, custom sphere forge & JSON export |
| `js/main.js` | Application bootstrap & HUD synchronization |

## Game Design Blueprint

See [`SOMNIA_BLUEPRINT.md`](./SOMNIA_BLUEPRINT.md) for the complete technical & game design blueprint, including 5 oniric-psychological videogame proposals, comparative matrix, and development roadmap.
