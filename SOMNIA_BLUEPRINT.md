# SOMNIA — Blueprint Tecnico & Game Design

> **Stato attuale:** Motore prototipale indipendente (zero asset esterni, Canvas 2D + Web Audio API procedurali), pronto per essere evoluto in un videogioco onirico-psicologico d'autore.

---

## 1. Identità & Visione Creativa

- **Titolo provvisorio:** **SOMNIA** (*Lucid Sphere Lab*)
- **Tono & Estetica:** Onirico, notturno, tattile, psicologico, sinestetico (ispirazioni: *Monument Valley*, *GRIS*, *Osmos*, *Journey*).
- **Palette cromatica base:**
  - Sfondo obsidiana profonda: `#0F1218` con profondità radiale notturna (`#1E2638` → `#090B10`)
  - Accenti oro lunare: `#D4AF37` / `#F5E199` / `#C5A059`
  - Bioluminescenza archetipica per sfere, menischi e particelle
- **Principio produttivo:** **Zero asset binari obbligatori** — grafica 3D materica procedurale su **Canvas 2D** ad alti FPS (`devicePixelRatio` scalato) + **Web Audio API** interamente procedurale + **SVG** vettoriali.

---

## 2. Cosa Abbiamo Già in Mano (Architettura Esistente)

```mermaid
flowchart LR
    JSON["config/somnia-spheres.json"] --> MAIN["js/main.js (Bootstrap & HUD)"]
    MAIN --> STAGE["js/stage-engine.js (Fisica, Scenari, Buff, Lucciole)"]
    MAIN --> ATELIER["js/atelier-studio.js (Editor Live & Export JSON)"]
    STAGE --> RENDER["js/bubble-renderer.js (Sfere 3D & Menischi)"]
    RENDER --> CONTENT["js/content-renderer.js (15 Oggetti 3D + Emoji)"]
    STAGE --> PART["js/particle-engine.js (31 Effetti, Archi, Slow-Mo)"]
    STAGE --> AUDIO["js/audio-engine.js (16 Synth, Reverb, Delay, Scale)"]
```

| Modulo | Percorso | Responsabilità |
| :--- | :--- | :--- |
| Configurazione | [`config/somnia-spheres.json`](./config/somnia-spheres.json) | Registro delle 14 sfere archetipiche e parametri tema |
| Rendering 3D | [`js/bubble-renderer.js`](./js/bubble-renderer.js) | Sfere 3D materiche (menisco luminoso, riflesso mezzaluna, caustiche, parallasse cursore, 14 materiali) |
| Contenuti Interni | [`js/content-renderer.js`](./js/content-renderer.js) | 15 oggetti vettoriali animati dentro la sfera + `custom-glyph` + `none` (vuota) |
| Fisica & Scenari | [`js/stage-engine.js`](./js/stage-engine.js) | Santuario (Dock), Arena Onirica, 5 moti, 4 campi cursore, Bullet-Time, Catene, Lucciole autonome, 4 scenari |
| Particelle & FX | [`js/particle-engine.js`](./js/particle-engine.js) | 31 coreografie Tap/Hold, archi sinaptici, scie (Afterglow), screen shake, slow-motion |
| Synth & Armonia | [`js/audio-engine.js`](./js/audio-engine.js) | 16 profili sonori procedurali, Convolver Reverb, Delay ritmico, 5 scale musicali, aptica `navigator.vibrate` |
| Editor Live | [`js/atelier-studio.js`](./js/atelier-studio.js) | 5 preset atmosfera, 5 tab di modifica live, Forgia Sfere Custom, Alchimia Casuale, Export JSON |

### Inventario Completo delle Funzionalità Pronte

1. **14 Sfere Archetipiche (3 Famiglie):**
   - **Sogno Lucido (5):** `Alba` (vetro), `Ricordo` (ambra elastica), `Marea` (menisco liquido), `Eco` (opalescente), `Luce` (perla lunare).
   - **Subconscio (5):** `Brivido` (gel termico), `Quiete` (brina), `Nebbia` (micro-schiuma), `Scintilla` (scorza luminosa), `Abisso` (crema scura REM).
   - **Paradosso (4 — Meccaniche Speciali):**
     - `Prisma`: iridescenza dinamica controllata da angolo e distanza del cursore.
     - `Attrattore`: campo magnetico che attira/respinge sfere e particelle vicine.
     - `Crisalide`: doppio guscio (Tap 1 apre il guscio, Tap 2 libera il nucleo; Hold fa doppio pop sequenziale).
     - `Miraggio`: spettro cromatico che in Hold esplode in una catena di 3 echi consecutivi.

2. **Interazione Tattile Dual-Gesture:**
   - **Tap rapido (`< holdThresholdMs`):** compressione immediata + fisica particellare dedicata.
   - **Hold prolungato (`>= 400ms`, personalizzabile `200–900ms`):** anello SVG dorato di caricamento sincronizzato alla sfera, vibrazione crescente, rampa sonora di tensione e rilascio **Turbo Pop**.

3. **15 Contenuti 3D Interni (+ Vuota + Emoji/Sigillo Libero):**
   - **Psiche:** *Occhio Lucido* (iride che segue il cursore + battito di ciglia), *Farfalla di Psiche* (libera creatura alata), *Mezzaluna di Morfeo* (`+2 Combo`), *Frammento d'Incubo* (su Tap scarica d'ombra; su **Hold Turbo** si purifica in oro `+500 pt`).
   - **Memoria:** *Sigillo Aureo 3D*, *Cristallo di Ricordo* (`2×` prossimo pop), *Chiave della Soglia* (trasmuta in oro le sfere adiacenti), *Battito Vitale* (`+1 Ancora`).
   - **Paradosso:** *Clessidra Chrono* (**3.5s di Bullet-Time `0.34×`**), *Nucleo Collasso* (Chain Blast radiale), *Sinapsi Volt* (3 archi elettrici), *Paradosso `?`* (effetto casuale).
   - **Cosmo:** *Mondo Interiore con Anelli* (onda orbitale), *Spirito Lucciola* (creatura autonoma liberata che vola e scoppia altre sfere), *Risonanza Armonica* (arpeggio Celesta).

4. **Fisica, Movimento & Synth Personalizzabili (Atelier Onirico):**
   - **5 Stili di Movimento:** Organico, Gravità Zero (rimbalzo 4 bordi), Vortice Orbitale, Ascesa Termica, Sciame verso lo sguardo.
   - **4 Campi Cursore:** Micro-Parallasse, Attrattore, Onda Repulsiva, Vortice Turbinante.
   - **Controlli Ottici & Temporali:** Scala sfere, spessore menisco, gloss mezzaluna, densità ottica, wobble elastico, Slow-Mo (`0.2×–2.0×`), scie Afterglow (`0–85%`), screen shake, Reazione a Catena Domino.
   - **Audio Procedurale:** 16 profili sonori + 5 Scale Musicali (*Pentatonica Maggiore/Minore, Lidia Dorata, Hirajoshi, Cromatica*) mappate sulla posizione X della sfera + Riverbero Convolver + Delay ritmico + Pitch + Volume.

5. **4 Scenari Giocabili Già Presenti:**
   - `Sandbox Onirico` • `Tessitore di Ricordi` (quest visioni a 3 simboli) • `Soglia del Paradosso` (Zero-G + purificazione incubi) • `Santuario delle Lucciole` (zen cosmico musicale).

### Schema JSON *Game-Ready* (Esportabile dall'Atelier)

```json
{
  "universe": { "name": "SOMNIA", "subtitle": "Lucid Sphere Lab" },
  "scenario": "paradox-threshold",
  "atelier": {
    "motionMode": "zero-g",
    "gravity": 0,
    "cursorField": "parallax",
    "timeScale": 1,
    "trails": 0.36,
    "chainReaction": true,
    "payloadMechanics": true,
    "holdThresholdMs": 400
  },
  "audio": {
    "volume": 0.85,
    "pitch": 1.0,
    "reverb": 0.52,
    "delay": 0.3,
    "scale": "pentatonic-minor"
  },
  "spheres": [
    {
      "id": "alba-glass",
      "family": "lucid",
      "label": "Alba",
      "color": "#FF5E62",
      "rimColor": "#FFD8D8",
      "material": "glass-bubble",
      "content": "dream-eye",
      "tapEffect": "glass-shards",
      "holdEffect": "gold-crack-shockwave",
      "soundProfile": "pop-crisp",
      "doublePop": false
    }
  ]
}
```

---

## 3. Nota Tecnica Audio (Web Audio API su Browser & iOS)

1. **Iframe Sandbox / Preview integrati:** gli iframe senza `allow="autoplay"` o i preview webview con audio sink silenziato possono bloccare la Web Audio API. In una normale scheda browser (Chrome, Safari, Edge, Firefox) l'audio parte al primo tap.
2. **iOS / iPadOS Silent Switch:** il tasto fisico del silenzioso su iPhone/iPad zittisce la Web Audio API. In produzione mobile aggiungere un bridge `<audio>` silenzioso al primo tap oppure configurare `AVAudioSessionCategoryPlayback` su Capacitor/WebView nativo.
3. **Sblocco sicuro:** `js/audio-engine.js` crea/riprende `AudioContext` solo dentro `pointerdown`/`touchstart`/`keydown` e lo ricrea automaticamente se finisce in stato `closed`.

---

## 4. Le 5 Proposte di Videogioco Onirico & Psicologico

### Proposta 1 — **SOMNIA: L'Architetto del Risveglio** *(Puzzle Psicologico Narrativo)*
- **High Concept:** Sei dentro la mente addormentata di un Sognatore che non riesce a svegliarsi: i suoi ricordi sono sigillati in sfere sospese e soffocati da *Sfere d'Ombra*.
- **Core Loop (3 Gesti Tattili):**
  - **Tap:** *Lascia andare* (dissolvi pensieri superflui o apri il primo strato di una *Crisalide*).
  - **Hold dorato:** *Ascolta / Purifica* (trasmuti un *Frammento d'Incubo* in luce d'oro).
  - **Drag & Fuse:** trascini due sfere compatibili l'una nell'altra (`Ricordo` + `Luce`, `Chiave` + `Crisalide`) per **fonderle** in una sfera-memoria di ordine superiore che rivela un frammento di storia.
- **Struttura:** **7 Notti** (*Nostalgia, Ansia, Vertigine, Silenzio, Desiderio, Perdono, Alba*) — ciascuna con gravità, scala musicale e regole psicologiche dedicate.

### Proposta 2 — **ECHI DI REM** *(Rhythm-Sandbox Sinestetico)*
- **High Concept:** La mente del Sognatore è un'orchestra notturna fuori fase. Le sfere respirano a un BPM ipnotico.
- **Core Loop:** Toccare o rilasciare l'Hold sul picco luminoso del respiro genera un'**Onda di Risonanza Perfetta** che rimbalza sulle sfere vicine componendo melodie procedurali.

### Proposta 3 — **L'ORBITA DEL SOGNATORE** *(Strategia Gravitazionale & Equilibrio Mentale)*
- **High Concept:** Al centro fluttua il **Nucleo di Coscienza**. Devi mantenerlo in equilibrio tra **Oblio** (troppo *Abisso/Nebbia*) e **Risveglio Brusco** (troppi *Incubi* vicini al centro), usando il cursore come campo gravitazionale.

### Proposta 4 — **BOTANICA DELL'INCONSCIO** *(Ecosistema Vivo & Bestiario dei Sogni)*
- **High Concept:** Un giardino onirico vivo dove ogni sfera ha comportamenti psicologici autonomi (*Occhi Lucidi* timidi allo sguardo, *Quiete* che si avvicinano solo quando il cursore è fermo, *Lucciole* impollinatrici) per completare il **Bestiario dei Sogni**.

### Proposta 5 — **DERIVA: STANZE SFERICHE** *(Avventura Esplorativa Frattale)*
- **High Concept:** Navighi in un cielo di sfere-mondo e puoi **entrare dentro** le sfere più grandi (zoom fluido sfera-dentro-sfera) risolvendo micro-enigmi tattili che trasformano il cielo esterno.

### Sintesi Consigliata ("Ibrido Maestro" = #1 + #4 + #2)
Struttura narrativa a **7 Notti** (*Architetto del Risveglio*), innestando i **comportamenti psicologici autonomi** (*Botanica*) e la **scala musicale adattiva** (*Echi di REM*).

---

## 5. Roadmap di Sviluppo

1. **Fase 1 — Vertical Slice (1 Notte Giocabile Completa):** Drag & Fuse elastico, comportamenti psicologici autonomi e Clima Mentale dinamico.
2. **Fase 2 — Engine di Gioco:** State Machine livelli guidata dal JSON dell'Atelier, Bestiario dei Sogni con persistenza locale, micro-narrazione tra le Notti.
3. **Fase 3 — Polish & Distribuzione:** 60/120fps touch + desktop, audio bridge iOS-safe, packaging PWA / Capacitor / Desktop.
