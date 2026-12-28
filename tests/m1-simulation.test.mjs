/**
 * SOMNIA — M1 Automated Simulation & Contract Verification Suite (Node.js)
 * Verifies every requirement in SOMNIA_Antigravity_V4.md Sections 12–16:
 * 1. Chain & Resto invariants for all 12 ring nodes (3 pops + 1 Resto, 3/6/9 miniatures)
 * 2. Sample 3-group solution (A3 -> A2 -> B2 -> B1 -> C1 -> C0) in BOTH Prima and Incrocio
 * 3. Frame-rate invariance across 30 FPS, 60 FPS, and 120 FPS + exact preview-vs-flight match
 * 4. Incrocio blocked corridors (A1->B3 hits S1; B2->C2 hits S5) & re-opening after clearing
 * 5. Wall bounce (1 elastic bounce), 2nd wall stop, and 1500ms flight timeout
 * 6. Input boundary tests: 399ms vs 400ms, 7u vs 9u slop, aim cancel, still-hold preserve,
 *    pointer interrupt/blur, press during chain, two-tap mode, keyboard navigation
 * 7. 100 consecutive restores stress test (strictly 18 entities, zero leaks/duplicates)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { M1Simulation } from '../js/m1-simulation.js';

const sceneConfig = JSON.parse(
  fs.readFileSync(new URL('../config/somnia-scoppio-m1.json', import.meta.url), 'utf8')
);

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function advanceAtFps(sim, totalMs, fps) {
  const frameMs = 1000 / fps;
  let elapsed = 0;
  while (elapsed < totalMs - 1e-6) {
    const step = Math.min(frameMs, totalMs - elapsed);
    sim.step(step);
    elapsed += step;
  }
}

console.log('\nSOMNIA M1 — Automated Verification Suite\n');

// ---------------------------------------------------------------------------
// 1. CHAIN & RESTO INVARIANTS (ALL 12 RING NODES)
// ---------------------------------------------------------------------------
test('Every ring node (A0..C3) pops 3 clockwise nodes and turns (i+3)%4 into Resto at 480ms', () => {
  for (const g of ['A', 'B', 'C']) {
    for (let i = 0; i < 4; i++) {
      const events = [];
      const sim = new M1Simulation(sceneConfig, { variant: 'prima', onEvent: e => events.push(e) });
      const node = sim.getEntity(`${g}${i}`);
      sim.pointerDown(node.x, node.y, 1);
      sim.pointerUp(node.x, node.y, 1);

      const popsAt0 = events.filter(e => e.type === 'chain_pop');
      assert.equal(popsAt0.length, 1, 'Step 0 must pop at 0ms');

      advanceAtFps(sim, 500, 60);

      const allPops = events.filter(e => e.type === 'chain_pop');
      const restBorn = events.filter(e => e.type === 'rest_born');
      assert.equal(allPops.length, 3, `${g}${i} must produce exactly 3 pops`);
      assert.equal(restBorn.length, 1, `${g}${i} must produce exactly 1 Resto`);

      const expectedRest = `${g}${(i + 3) % 4}`;
      assert.equal(restBorn[0].entityId, expectedRest);
      assert.equal(sim.memory.length, 3);
      assert.equal(sim.entities.filter(e => e.isRest).length, 1, 'Never more than 1 active Resto');
    }
  }
});

// ---------------------------------------------------------------------------
// 2. SAMPLE SOLUTION IN BOTH PRIMA & INCROCIO AT 30, 60, AND 120 FPS
// ---------------------------------------------------------------------------
for (const variant of ['prima', 'incrocio']) {
  for (const fps of [30, 60, 120]) {
    test(`Sample solution A3->A2->B2->B1->C1->C0 succeeds in "${variant}" at ${fps} FPS`, () => {
      const events = [];
      const sim = new M1Simulation(sceneConfig, { variant, onEvent: e => events.push(e) });

      // Step 1: Tap A3
      const a3 = sim.getEntity('A3');
      sim.pointerDown(a3.x, a3.y, 1);
      sim.pointerUp(a3.x, a3.y, 1);
      advanceAtFps(sim, 500, fps);
      assert.equal(sim.state, 'rest');
      assert.equal(sim.restEntityId, 'A2');
      assert.equal(sim.memory.length, 3);
      assert.deepEqual(sim.goalsCompleted, [true, false, false]);

      // Step 2: Aim from A2 by pulling (-49.62, +46.50) -> must predict AND hit B2!
      const pred1 = sim.predictTrajectory(-49.62, 46.50);
      assert.equal(pred1.hitEntity?.id, 'B2', `Preview 1 must hit B2 (${variant}, ${fps}fps)`);
      assert.equal(pred1.futureRestId, 'B1');

      const a2 = sim.getEntity('A2');
      sim.pointerDown(a2.x, a2.y, 1);
      sim.pointerMove(a2.x - 49.62, a2.y + 46.50, 1);
      assert.equal(sim.state, 'aiming');
      sim.pointerUp(a2.x - 49.62, a2.y + 46.50, 1);
      assert.equal(sim.state, 'flight');

      advanceAtFps(sim, 900, fps);
      assert.equal(sim.state, 'rest');
      assert.equal(sim.restEntityId, 'B1');
      assert.equal(sim.memory.length, 6);
      assert.deepEqual(sim.goalsCompleted, [true, true, false]);

      // Step 3: Aim from B1 by pulling (+50.90, +45.09) -> must predict AND hit C1!
      const pred2 = sim.predictTrajectory(50.90, 45.09);
      assert.equal(pred2.hitEntity?.id, 'C1', `Preview 2 must hit C1 (${variant}, ${fps}fps)`);
      assert.equal(pred2.futureRestId, 'C0');

      const b1 = sim.getEntity('B1');
      sim.pointerDown(b1.x, b1.y, 1);
      sim.pointerMove(b1.x + 50.90, b1.y + 45.09, 1);
      sim.pointerUp(b1.x + 50.90, b1.y + 45.09, 1);

      advanceAtFps(sim, 900, fps);
      assert.equal(sim.state, 'rest');
      assert.equal(sim.restEntityId, 'C0');
      assert.equal(sim.memory.length, 9);
      assert.deepEqual(sim.goalsCompleted, [true, true, true]);

      // Verify C2 comma-crack memory was preserved in the 9 miniatures!
      assert.equal(sim.memory.filter(m => m.hasComma).length, 1, 'C2 comma-crack must be preserved in Resto memory');

      // Tap final Resto C0 -> celebratory bloom + quiet sky
      const c0 = sim.getEntity('C0');
      sim.pointerDown(c0.x, c0.y, 1);
      sim.pointerUp(c0.x, c0.y, 1);
      assert.equal(sim.quietSkyUnlocked, true);
      assert.equal(events.filter(e => e.type === 'goal_reached' && e.goalIndex === 2).length, 1);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. INCROCIO BLOCKED LINES & PRIMA OPEN CORRIDORS (INCLUDING AFTER PAUSE/RESTART)
// ---------------------------------------------------------------------------
test('Incrocio: A1->B3 hits S1 and B2->C2 hits S5; eliminating S1 & S5 opens both lines', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'incrocio' });

  // Trigger A2 so A1 becomes Resto (index 1 = (2+3)%4)
  const a2 = sim.getEntity('A2');
  sim.pointerDown(a2.x, a2.y, 1);
  sim.pointerUp(a2.x, a2.y, 1);
  advanceAtFps(sim, 500, 60);
  assert.equal(sim.restEntityId, 'A1');

  const a1 = sim.getEntity('A1');
  const b3 = sim.getEntity('B3');
  const pullAB = sim.computeFullPullToward(a1.x, a1.y, b3.x, b3.y);
  assert.equal(sim.predictTrajectory(pullAB.dx, pullAB.dy).hitEntity?.id, 'S1', 'S1 must block A1->B3');

  // Pop S1 while Resto is active (allowed!)
  const s1 = sim.getEntity('S1');
  sim.pointerDown(s1.x, s1.y, 2);
  sim.pointerUp(s1.x, s1.y, 2);
  assert.equal(s1.alive, false);
  assert.equal(sim.predictTrajectory(pullAB.dx, pullAB.dy).hitEntity?.id, 'B3', 'A1->B3 must open after S1 popped');

  // Now check B2 -> C2 blocked by S5 on a fresh Incrocio board (tap B3 -> B2 becomes Resto)
  const sim2 = new M1Simulation(sceneConfig, { variant: 'incrocio' });
  const b3n = sim2.getEntity('B3');
  sim2.pointerDown(b3n.x, b3n.y, 1);
  sim2.pointerUp(b3n.x, b3n.y, 1);
  advanceAtFps(sim2, 500, 60);
  assert.equal(sim2.restEntityId, 'B2');

  const b2 = sim2.getEntity('B2');
  const c2 = sim2.getEntity('C2');
  const pullBC = sim2.computeFullPullToward(b2.x, b2.y, c2.x, c2.y);
  assert.equal(sim2.predictTrajectory(pullBC.dx, pullBC.dy).hitEntity?.id, 'S5', 'S5 must block B2->C2');

  const s5 = sim2.getEntity('S5');
  sim2.pointerDown(s5.x, s5.y, 2);
  sim2.pointerUp(s5.x, s5.y, 2);
  assert.equal(sim2.predictTrajectory(pullBC.dx, pullBC.dy).hitEntity?.id, 'C2', 'B2->C2 must open after S5 popped');
});

test('Prima keeps both A1->B3 and B2->C2 corridors open even after pause & restart', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'prima' });
  sim.setPaused(true);
  sim.setPaused(false);
  sim.restartTrial(true);

  const a2 = sim.getEntity('A2');
  sim.pointerDown(a2.x, a2.y, 1);
  sim.pointerUp(a2.x, a2.y, 1);
  advanceAtFps(sim, 500, 60);
  const a1 = sim.getEntity('A1');
  const b3 = sim.getEntity('B3');
  const pullAB = sim.computeFullPullToward(a1.x, a1.y, b3.x, b3.y);
  assert.equal(sim.predictTrajectory(pullAB.dx, pullAB.dy).hitEntity?.id, 'B3');
});

// ---------------------------------------------------------------------------
// 4. WALL BOUNCE, 2ND WALL STOP & 1500MS TIMEOUT
// ---------------------------------------------------------------------------
test('Wall bounce reflects once elastically, stops on 2nd wall, and obeys 1500ms flight cap', () => {
  const events = [];
  const sim = new M1Simulation(sceneConfig, { variant: 'prima', onEvent: e => events.push(e) });

  // Tap A1 -> A0 (55, 435) becomes Resto
  const a1 = sim.getEntity('A1');
  sim.pointerDown(a1.x, a1.y, 1);
  sim.pointerUp(a1.x, a1.y, 1);
  advanceAtFps(sim, 500, 60);
  assert.equal(sim.restEntityId, 'A0');

  // Clear S0 and shoot strongly left-down to hit left wall then bottom wall (2nd wall stops flight)
  const a0 = sim.getEntity('A0');
  const pull = { dx: 45, dy: -45 }; // launch left (-45) and down (+45)
  const pred = sim.predictTrajectory(pull.dx, pull.dy);
  assert.ok(pred.bouncePoint, 'Trajectory must bounce off left wall');
  assert.equal(pred.outcome, 'wall_stop', '2nd wall must end flight');

  sim.pointerDown(a0.x, a0.y, 1);
  sim.pointerMove(a0.x + pull.dx, a0.y + pull.dy, 1);
  sim.pointerUp(a0.x + pull.dx, a0.y + pull.dy, 1);
  advanceAtFps(sim, 1600, 60);

  assert.equal(events.filter(e => e.type === 'wall_bounce').length, 1);
  assert.equal(events.filter(e => e.type === 'launch_miss' && e.reason === 'wall_stop').length, 1);
});

// ---------------------------------------------------------------------------
// 5. INPUT BOUNDARIES (399ms vs 400ms, 7u vs 9u, AIM CANCEL, BLUR, TWO-TAP, KEYBOARD)
// ---------------------------------------------------------------------------
test('Input boundaries: 399ms tap vs 400ms hold, 7u tap vs 9u drag-cancel, aim-cancel & blur freeze', () => {
  // 399ms on S0 (does NOT trigger hold wave — exact boundary under 400ms)
  const sim1 = new M1Simulation(sceneConfig, { variant: 'prima' });
  const s0 = sim1.getEntity('S0');
  sim1.pointerDown(s0.x, s0.y, 1);
  advanceAtFps(sim1, 399, 1000);
  sim1.pointerUp(s0.x, s0.y, 1);
  assert.equal(s0.alive, false);
  assert.equal(sim1.getEventLog().filter(e => e.type === 'hold_armed').length, 0);

  // 400ms on S4(193,551) triggers hold_armed, clears nearby S1(255,557) (62u), and NEVER cascades into A2(130,510) (75u)
  const sim2 = new M1Simulation(sceneConfig, { variant: 'prima' });
  const s4b = sim2.getEntity('S4');
  sim2.pointerDown(s4b.x, s4b.y, 1);
  advanceAtFps(sim2, 400, 1000);
  sim2.pointerUp(s4b.x, s4b.y, 1);
  assert.equal(s4b.alive, false);
  assert.equal(sim2.getEventLog().filter(e => e.type === 'hold_armed').length, 1);
  assert.equal(sim2.getEntity('S1').alive, false, 'Hold wave on S4 must clear free single S1 within 100u');
  assert.equal(sim2.state, 'ready', 'Hold wave from a single must NEVER cascade into ring A');
  assert.equal(sim2.getEntity('A2').alive, true);

  // 400ms hold on ring A2(130,510) pops nearby free single S4(193,551) (75u <= popRadius=100) AND runs ring A chain
  const simHoldRing = new M1Simulation(sceneConfig, { variant: 'prima' });
  const a2h = simHoldRing.getEntity('A2');
  simHoldRing.pointerDown(a2h.x, a2h.y, 1);
  advanceAtFps(simHoldRing, 405, 240);
  simHoldRing.pointerUp(a2h.x, a2h.y, 1);
  assert.equal(simHoldRing.getEntity('S4').alive, false, 'Hold wave on A2 must clear S4 within 100u');
  assert.equal(simHoldRing.state, 'chain');

  // 7u movement on normal bubble -> still pops; 9u movement -> cancels without popping!
  const sim3 = new M1Simulation(sceneConfig, { variant: 'prima' });
  const s2 = sim3.getEntity('S2');
  sim3.pointerDown(s2.x, s2.y, 1);
  sim3.pointerMove(s2.x + 9, s2.y, 1);
  sim3.pointerUp(s2.x + 9, s2.y, 1);
  assert.equal(s2.alive, true, '9u drag on normal bubble must cancel without popping');

  sim3.pointerDown(s2.x, s2.y, 1);
  sim3.pointerMove(s2.x + 7, s2.y, 1);
  sim3.pointerUp(s2.x + 7, s2.y, 1);
  assert.equal(s2.alive, false, '7u slight drift must remain a tap');

  // Aim cancel & still-hold >= 400ms preserve Resto; blur freezes without popping
  const sim4 = new M1Simulation(sceneConfig, { variant: 'prima' });
  const a3 = sim4.getEntity('A3');
  sim4.pointerDown(a3.x, a3.y, 1);
  sim4.pointerUp(a3.x, a3.y, 1);
  // Press another group during chain -> must NOT start a second group!
  const b0 = sim4.getEntity('B0');
  sim4.pointerDown(b0.x, b0.y, 2);
  sim4.pointerUp(b0.x, b0.y, 2);
  advanceAtFps(sim4, 500, 60);
  assert.equal(sim4.visitedGroups.size, 1);

  const a2 = sim4.getEntity('A2');
  // Pull > 12u then return < 12u -> cancel without popping
  sim4.pointerDown(a2.x, a2.y, 1);
  sim4.pointerMove(a2.x - 30, a2.y + 30, 1);
  assert.equal(sim4.state, 'aiming');
  sim4.pointerMove(a2.x - 4, a2.y + 4, 1);
  sim4.pointerUp(a2.x - 4, a2.y + 4, 1);
  assert.equal(sim4.state, 'rest', 'Returning under minPull must cancel aim without popping');
  assert.equal(a2.alive, true);

  // Hold still >= 400ms on Resto -> preserves Resto
  sim4.pointerDown(a2.x, a2.y, 1);
  advanceAtFps(sim4, 450, 60);
  sim4.pointerUp(a2.x, a2.y, 1);
  assert.equal(sim4.state, 'rest', 'Still hold >= 400ms must preserve Resto');
  assert.equal(a2.alive, true);

  // Focus loss freezes match & releases grip without popping
  sim4.pointerDown(a2.x, a2.y, 1);
  sim4.pointerMove(a2.x - 35, a2.y + 35, 1);
  sim4.handleInterrupt('blur');
  assert.equal(sim4.paused, true);
  assert.equal(sim4.state, 'rest');
  assert.equal(a2.alive, true);
});

test('Keyboard navigation (Arrows, Enter, Escape) can focus, start chain, select & cancel Resto', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'prima' });
  assert.equal(sim.handleKey('ArrowRight'), true);
  assert.ok(sim.keyboardFocusId, 'Arrow key must establish keyboard focus');
  // Force focus to A3 and activate with Enter
  sim.keyboardFocusId = 'A3';
  assert.equal(sim.handleKey('Enter'), true);
  assert.equal(sim.state, 'chain');
  advanceAtFps(sim, 500, 60);
  assert.equal(sim.restEntityId, 'A2');

  // Focus Resto A2 and press Enter -> enters two-tap aim selection, then Escape cancels cleanly
  sim.keyboardFocusId = 'A2';
  assert.equal(sim.handleKey('Enter'), true);
  assert.equal(sim.twoTapSelectedRest, true);
  assert.equal(sim.handleKey('Escape'), true);
  assert.equal(sim.twoTapSelectedRest, false);
  assert.equal(sim.state, 'rest');
});

test('Flight strictly terminates on flightMs (1500ms) timeout when flying slowly in open vertical lane', () => {
  const events = [];
  const sim = new M1Simulation(sceneConfig, { variant: 'prima', onEvent: e => events.push(e) });
  // Clear S2(294,483) and S1(255,557), then tap B2 -> B1(305,271) becomes Resto.
  // Launching straight down at minPull (speed=410) travels 342u to bottom wall y=613, then 273u back up
  // before hitting flightMs=1500ms (total 615u < 739u to S5(306,167)), triggering a pure timeout!
  for (const id of ['S2', 'S1']) {
    const ent = sim.getEntity(id);
    sim.pointerDown(ent.x, ent.y, 1);
    sim.pointerUp(ent.x, ent.y, 1);
  }

  const b2 = sim.getEntity('B2');
  sim.pointerDown(b2.x, b2.y, 1);
  sim.pointerUp(b2.x, b2.y, 1);
  advanceAtFps(sim, 500, 60);
  assert.equal(sim.restEntityId, 'B1');

  const b1 = sim.getEntity('B1');
  const pull = { dx: 0, dy: -12 }; // minPull=12 -> launch straight DOWN (+y) at speedMin=410 u/s
  const pred = sim.predictTrajectory(pull.dx, pull.dy);
  assert.equal(pred.outcome, 'timeout', 'Slow vertical bounce corridor must predict timeout at 1500ms');

  sim.pointerDown(b1.x, b1.y, 1);
  sim.pointerMove(b1.x + pull.dx, b1.y + pull.dy, 1);
  sim.pointerUp(b1.x + pull.dx, b1.y + pull.dy, 1);
  advanceAtFps(sim, 1600, 60);

  assert.equal(events.filter(e => e.type === 'wall_bounce').length, 1);
  assert.equal(events.filter(e => e.type === 'launch_miss' && e.reason === 'timeout').length, 1);
});

test('Two-Tap accessibility mode launches cleanly toward tapped target', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'prima', twoTapMode: true });
  const a3 = sim.getEntity('A3');
  sim.pointerDown(a3.x, a3.y, 1);
  sim.pointerUp(a3.x, a3.y, 1);
  advanceAtFps(sim, 500, 60);

  // Tap 1 on Resto A2 selects it; Tap 2 on B2 launches at full speed toward B2!
  const a2 = sim.getEntity('A2');
  const b2 = sim.getEntity('B2');
  sim.pointerDown(a2.x, a2.y, 1);
  sim.pointerUp(a2.x, a2.y, 1);
  assert.equal(sim.twoTapSelectedRest, true);

  sim.pointerDown(b2.x, b2.y, 1);
  sim.pointerUp(b2.x, b2.y, 1);
  assert.equal(sim.state, 'flight');
  advanceAtFps(sim, 900, 60);
  assert.equal(sim.restEntityId, 'B1');
  assert.equal(sim.memory.length, 6);
});

test('3rd Resto triggers subtle nudge hint if first 2 Restos were popped in place', () => {
  const events = [];
  const sim = new M1Simulation(sceneConfig, { variant: 'prima', onEvent: e => events.push(e) });
  for (let round = 0; round < 3; round++) {
    const a3 = sim.getEntity('A3');
    sim.pointerDown(a3.x, a3.y, 1);
    sim.pointerUp(a3.x, a3.y, 1);
    advanceAtFps(sim, 500, 60);
    if (round < 2) {
      const a2 = sim.getEntity('A2');
      sim.pointerDown(a2.x, a2.y, 1);
      sim.pointerUp(a2.x, a2.y, 1);
      advanceAtFps(sim, 900, 60);
    } else {
      advanceAtFps(sim, 750, 60);
    }
  }
  assert.equal(events.filter(e => e.type === 'rest_nudge_hint').length, 1);
});

// ---------------------------------------------------------------------------
// 6. 100 CONSECUTIVE RESTORES STRESS TEST
// ---------------------------------------------------------------------------
test('100 consecutive chain->bloom->restore cycles keep strictly 18 entities and zero leaks', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'prima' });
  for (let i = 0; i < 100; i++) {
    const start = sim.getEntity(`A${i % 4}`);
    sim.pointerDown(start.x, start.y, 1);
    sim.pointerUp(start.x, start.y, 1);
    advanceAtFps(sim, 500, 60);
    const rest = sim.getRestEntity();
    assert.ok(rest, `Cycle ${i}: Resto must exist`);
    sim.pointerDown(rest.x, rest.y, 1);
    sim.pointerUp(rest.x, rest.y, 1);
    advanceAtFps(sim, 900, 60);

    assert.equal(sim.state, 'ready');
    assert.equal(sim.entities.length, 18, `Cycle ${i}: entity count must remain strictly 18`);
    assert.equal(sim.entities.filter(e => e.isRest).length, 0);
    assert.equal(sim.memory.length, 0);
  }
  assert.ok(sim.getEventLog().length <= 300, 'Event log must remain bounded');
});

// ---------------------------------------------------------------------------
// 7. DETERMINISTIC FLOATING MOTION (RESPIRO / CORRENTE) & MOVING-TARGET AIM PARITY
// ---------------------------------------------------------------------------
test('Floating modes (respiro & corrente) are identical at 30/60/120 FPS and stay strictly inside walls', () => {
  for (const mode of ['respiro', 'corrente']) {
    const sim30 = new M1Simulation(sceneConfig, { variant: 'prima', motionMode: mode });
    const sim60 = new M1Simulation(sceneConfig, { variant: 'prima', motionMode: mode });
    const sim120 = new M1Simulation(sceneConfig, { variant: 'prima', motionMode: mode });

    advanceAtFps(sim30, 2400, 30);
    advanceAtFps(sim60, 2400, 60);
    advanceAtFps(sim120, 2400, 120);

    let movedCount = 0;
    for (let i = 0; i < sim60.entities.length; i++) {
      const e30 = sim30.entities[i];
      const e60 = sim60.entities[i];
      const e120 = sim120.entities[i];
      assert.ok(Math.abs(e30.x - e60.x) < 1e-6 && Math.abs(e30.y - e60.y) < 1e-6, `${mode}: 30 vs 60 FPS drift must match`);
      assert.ok(Math.abs(e120.x - e60.x) < 1e-6 && Math.abs(e120.y - e60.y) < 1e-6, `${mode}: 120 vs 60 FPS drift must match`);
      assert.ok(e60.x >= e60.radius + 5.9 && e60.x <= 360 - e60.radius - 5.9, `${mode}: ${e60.id} X must stay inside field`);
      assert.ok(e60.y >= e60.radius + 5.9 && e60.y <= 640 - e60.radius - 5.9, `${mode}: ${e60.id} Y must stay inside field`);
      if (Math.hypot(e60.x - e60.homeX, e60.y - e60.homeY) > 1.5) movedCount += 1;
    }
    assert.equal(movedCount, 18, `${mode}: all 18 bubbles must visibly float away from static home`);
  }
});

test('Moving-target predictTrajectory() matches real flight impact in floating mode', () => {
  const sim = new M1Simulation(sceneConfig, { variant: 'prima', motionMode: 'corrente' });
  advanceAtFps(sim, 1500, 60);

  // Start chain on moving A3 -> moving Resto A2
  const a3 = sim.getEntity('A3');
  sim.pointerDown(a3.x, a3.y, 1);
  sim.pointerUp(a3.x, a3.y, 1);
  advanceAtFps(sim, 500, 60);
  assert.equal(sim.restEntityId, 'A2');

  // Aim from moving A2 directly toward moving B2
  const a2 = sim.getEntity('A2');
  const b2 = sim.getEntity('B2');
  const pull = sim.computeFullPullToward(a2.x, a2.y, b2.x, b2.y);

  sim.pointerDown(a2.x, a2.y, 1);
  sim.pointerMove(a2.x + pull.dx, a2.y + pull.dy, 1);
  assert.equal(sim.state, 'aiming');
  const pred = sim.predictTrajectory(pull.dx, pull.dy);
  assert.ok(pred && pred.hitEntity, 'Moving-target prediction must find a hit entity');
  const predictedTargetId = pred.hitEntity.id;

  // Release immediately and verify real flight hits the EXACT same predicted entity!
  sim.pointerUp(a2.x + pull.dx, a2.y + pull.dy, 1);
  const eventsBefore = sim.getEventLog().length;
  advanceAtFps(sim, 900, 60);
  const impactEvt = sim.getEventLog().slice(eventsBefore).find(e => e.type === 'impact_group' || e.type === 'impact_single');
  assert.ok(impactEvt, 'Live flight must record an impact');
  assert.equal(impactEvt.entityId, predictedTargetId, 'Live flight impact must match moving-target predictTrajectory() exactly');

  // Switching back to calma returns all alive entities strictly to home coordinates
  sim.setMotionConfig({ motionMode: 'calma' });
  for (const e of sim.entities) {
    if (e.alive) {
      assert.equal(e.x, e.homeX);
      assert.equal(e.y, e.homeY);
    }
  }
});

console.log(`\nALL ${passed} M1 VERIFICATION TESTS PASSED!\n`);
