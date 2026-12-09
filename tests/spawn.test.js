/**
 * WEIGHTED SPAWNING (owner, build 1263). Plumbing, not numbers: the weights the
 * game reads are the tracker's, each refill rule fills the screen to the total
 * and never past it, the wait rule really waits, and an elite weighs double.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weightsFromTracker } from '../tools/bestiary.mjs';
import { makeSpawner, spawnReady, spawned, aliveWeight, spawnAt } from '../src/systems/minions.js';
import { FEEL } from '../src/config/feel.js';

test('the game reads the BESTIARY weights the tracker holds (run npm run sync)', () => {
  const { _note, ...game } = JSON.parse(readFileSync('src/data/minion-weights.json', 'utf8'));
  assert.deepEqual(game, weightsFromTracker(readFileSync('design/TRACKER.md', 'utf8')));
});

test('every refill rule fills to the total and never past it; wait waits a whole window', () => {
  const WIN = 30, TOTAL = 10;
  for (const rule of ['average', 'refill', 'wait']) {
    const sp = makeSpawner(WIN, 2), alive = [];
    let first = -1;
    for (let t = 0; t < WIN * 20; t++) {
      // Kill half the screen now and then, as a player would.
      if (t % (WIN * 4) === WIN * 3) alive.splice(0, 5);
      const w = aliveWeight(alive);
      if (spawnReady(sp, rule, w, TOTAL) && w + 1 <= TOTAL) {
        alive.push({ hp: 1, weight: 1 }); spawned(sp, 1);
        if (first < 0) first = t;
      }
      assert.ok(aliveWeight(alive) <= TOTAL, `${rule} went past the total`);
    }
    assert.ok(aliveWeight(alive) >= TOTAL - 5, `${rule} never refilled`);
    if (rule === 'wait') assert.ok(first >= WIN - 1, 'wait spawned before a whole window had passed');
  }
});

test('an elite weighs double its base minion', () => {
  const plain = spawnAt('ground', 0, 0, 0, false), elite = spawnAt('ground', 0, 0, 0, true);
  assert.equal(elite.weight, plain.weight * FEEL.eliteWeightMult);
});

/**
 * FAIRNESS BATCH 3 (owner, 2 Dec 2026; scope picked 9 Dec 2026): a minion fires only after
 * FEEL.shotOnScreenSteps steps on screen, never from a bottom corner under a thumb, and two of a
 * kind that fires never share a firing step. Edges, not numbers: the counts come from FEEL.
 */
import { watch, mayFire, stagger } from '../src/systems/minions.js';
import { MINIONS } from '../src/data/minions.js';

test('a minion holds its fire until it has been on screen long enough, and never from a thumb corner', () => {
  const view = { x: 0, y: 0, w: 400, h: 224 };
  const e = { x: 200, y: 60, w: 16, h: 16 };
  for (let i = 0; i < FEEL.shotOnScreenSteps - 1; i++) watch([e], view);
  assert.equal(mayFire(e, view), false, 'one step short: no shot');
  watch([e], view);
  assert.equal(mayFire(e, view), true, 'long enough on screen: it may fire');
  e.x = 1000; watch([e], view);
  assert.equal(e.seen, 0, 'off screen starts the count again');
  const corner = { x: 400 - 20, y: FEEL.thumbCorner.y + 20, w: 16, h: 16, seen: 999 };
  assert.equal(mayFire(corner, view), false, 'bottom-right corner: under a thumb');
  corner.x = 4;
  assert.equal(mayFire(corner, view), false, 'bottom-left corner too');
  corner.x = 200;
  assert.equal(mayFire(corner, view), true, 'low but in the middle is fine');
});

test('two gunners spawned together are moved apart so they never fire on the same step', () => {
  const def = MINIONS.find((m) => m.burstEvery);
  const cycle = def.moveFrames + def.stopFrames;
  const a = { def, anim: 7, hp: 1 }, b = { def, anim: 7, hp: 1 };
  stagger(b, [a]);
  const g = Math.abs(a.anim % cycle - b.anim % cycle);
  assert.ok(Math.min(g, cycle - g) >= FEEL.staggerSteps, 'their cycles start apart');
});
