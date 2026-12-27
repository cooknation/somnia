# SOMNIA — Scoppio · M1 & Lucid Sphere Lab

Prototipo giocabile **M1 (`somnia.scoppio.m1`)** basato sul blueprint V4, costruito sopra il motore fisico, ottico e procedurale Web Audio di **SOMNIA** (conservando integralmente *Santuario*, *Arena Onirica* e *Atelier Onirico*).

## Cosa contiene M1 (`Scoppio · M1`)

- **Prima schermata giocabile subito**: 18 bolle su fondo blu notturno (3 anelli da 4 bolle + 6 bolle singole), tre lune crescenti in alto e controlli essenziali (*Prima / Incrocio*, *Pausa*, *Ricomincia*, *Audio*, *Preferenze*).
- **Tre materie e timbri procedurali**:
  - **Marea** (anello A, azzurro liquido — timbro d'acqua tondo)
  - **Luce** (anello B, perla dorata — timbro di vetro secco)
  - **Ricordo** (anello C, ambra elastica — con la micro-virgola luminosa su `C2` che resta leggibile anche nella miniatura interna)
- **Meccanica della bolla che resta (*il Resto*)**:
  - Toccando un nodo di un anello, scoppiano 3 bolle in senso orario (`0 / 160 / 320 ms`) e la quarta (`480 ms`) si gonfia trattenendo le 3 miniature interne con inerzia.
  - Trascinando il Resto si tende la membrana elastica con traiettoria punteggiata esatta (incluso 1 rimbalzo sulle pareti) e si trasferisce la catena al gruppo successivo (`3 → 6 → 9` miniature).
  - Raggiunti tutti e 3 i gruppi, lo scoppio finale apre una pioggia in 3 onde e il cielo limpido.
- **Due varianti di geometria**:
  - **Prima** (default): corridoi aperti per scoprire subito catena e passaggio.
  - **Incrocio**: `S1` e `S5` intercettano due linee naturali (`A1 → B3` e `B2 → C2`), invitando a liberare il passaggio o usare una sponda.
- **Accessibilità & controlli completi**:
  - Tap, Hold (`≥ 400 ms` con onda locale su singole entro raggio `100`), Slingshot con annullamento sicuro sotto `12 u`.
  - **Mira a 2 tocchi**, **Timer disteso** (disattiva la scadenza 4.5s del Resto), **Moto ridotto** (anche automatico via `prefers-reduced-motion`), **Tastiera** (`Frecce`, `Invio`/`Spazio`, `Esc`, `P`, `R`), toggle separati per **Audio** e **Vibrazione**.

## Struttura dei file

- `config/somnia-scoppio-m1.json` — geometria deterministica, parametri e varianti `prima`/`incrocio` di M1 (separata da `config/somnia-spheres.json`).
- `js/m1-simulation.js` — simulazione pura e deterministica a passo fisso (`1/240 s`), priva di dipendenze Canvas/DOM.
- `js/m1-audio.js` — sintesi procedurale Web Audio a 3 timbri, frase a 4 tempi con respiro del Resto e limitatore di voci.
- `js/m1-stage.js` — renderer Canvas 2D tattile (indentazione alla pressione, retrazione a 3 archi, wobble dei vicini, filamenti orari, miniature con inerzia, pioggia a 3 onde).
- `tests/m1-simulation.test.mjs` — suite automatica di verifica deterministica (16 test).
- `js/stage-engine.js`, `js/atelier-studio.js`, `js/bubble-renderer.js`, `js/content-renderer.js`, `js/particle-engine.js`, `js/audio-engine.js` — motore *Santuario*, *Arena Onirica* e *Atelier Onirico* preservato senza regressioni.

## Avvio locale e test

```bash
# 1. Esegui la suite automatica M1 (richiede Node.js 18+)
node tests/m1-simulation.test.mjs

# 2. Avvia un server statico locale
python3 -m http.server 8080
```
