/**
 * Data integrity for minions, pickups and the meta upgrades.
 *
 * These guard the rules that are easy to break by hand-editing a color or a
 * ladder and hard to notice while playing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINIONS, ELITE_OUTLINE, minionFor } from '../src/data/minions.js';
import {
  BOSSES, bossLayer, allBossesMastered, MASTERY_CLEARS,
} from '../src/data/bosses.js';
import { UPGRADES, ZONES, upgradesIn } from '../src/data/upgrades.js';
import { cutDamage, dotDamage } from '../src/systems/attributes.js';
import {
  WEAPONS, NULL_WEAPON, weaponOf, WHEEL_ORDER,
  WEAPON_LADDERS, hasLadder, damageAtLevel, SIDEARM_ID,
} from '../src/data/weapons.js';
import { SPRITE_CLASS, PLAYER_SPRITE_W, PLAYER_SPRITE_H } from '../src/config/display.js';
import { projectileHalfHeight, SHAPE_HALF_H } from '../src/systems/assets.js';
import { readFileSync } from 'node:fs';

const TRACKER = JSON.parse(
  readFileSync(new URL('../design/boss-data.json', import.meta.url), 'utf8'),
);

/**
 * design/TRACKER.md is the source of truth, so `bosses.js` is downstream of it.
 * There is no codegen for the game data — this test is what makes "downstream"
 * real. It reads boss-data.json, which tools/sync-tracker.js extracts from the
 * tracker's meta lines, and checks only the MECHANICAL values (palette hexes,
 * scale, names). Prose stays prose and is never asserted.
 *
 * A failure means somebody changed one side without the other. Fix TRACKER.md
 * first, run `npm run sync`, then bring the code to match — not the reverse.
 */
test('bosses.js matches design/TRACKER.md', () => {
  const t = TRACKER.bosses;
  assert.equal(BOSSES.length, Object.keys(t).length);
  for (const b of BOSSES) {
    const d = t[b.id];
    assert.ok(d, `${b.id} is missing from the tracker — check its \`id\` stamp`);
    assert.equal(b.primary.toUpperCase(), d.primary.toUpperCase(), `${b.id} primary`);
    assert.equal(b.secondary.toUpperCase(), d.secondary.toUpperCase(), `${b.id} secondary`);
    assert.equal(b.outline.toUpperCase(), d.outline.toUpperCase(), `${b.id} outline`);
    assert.equal(b.scale, d.scale, `${b.id} scale`);
    // Display names are UPPERCASE in code, title case in the tracker.
    assert.equal(b.name, d.name.toUpperCase(), `${b.id} name`);
    assert.equal(b.attackName, d.attackName, `${b.id} attack name`);
  }
});

// NOTE: minion colors are deliberately UNCONSTRAINED against the boss
// palette. The 17 boss primaries are perceptually spaced against each other;
// minions are not part of that set, so there is no separation test here.

test('minions carry the three identity colors: primary, secondary, shared outline', () => {
  for (const m of MINIONS) {
    assert.equal(m.outline, '#080810', `${m.id} must use the shared outline`);
    assert.equal(new Set([m.primary, m.secondary, m.outline]).size, 3,
      `${m.id} must have three distinct colors`);
  }
});

test('every slice but Typeless has its own copy of each minion, in its boss\'s color', () => {
  for (const b of BOSSES) for (const m of MINIONS) {
    const v = minionFor(m, b);
    if (b.element === 'Typeless') { assert.equal(v, m); continue; }
    assert.equal(v.id, `${m.id}_${b.id}`);
    assert.equal(v[m.swap], b.primary, `${v.id} must wear ${b.id}'s primary`);
    assert.equal(v.kind, m.kind);
  }
});

test('every minion walks or flies, and there is at least one of each', () => {
  for (const m of MINIONS) assert.ok(['air', 'ground'].includes(m.kind), `${m.id} must walk or fly`);
  assert.ok(MINIONS.some((m) => m.kind === 'ground') && MINIONS.some((m) => m.kind === 'air'));
});

test('the elite rim is not one of the minion palette colors', () => {
  // otherwise an elite would be indistinguishable from its base form
  for (const m of MINIONS) {
    assert.ok(![m.primary, m.secondary, m.outline].includes(ELITE_OUTLINE));
  }
});

test('slide mastery gates the slide at rank 0 and describes every rank', () => {
  const slide = UPGRADES.find((u) => u.id === 'slide_mastery');
  const r = {};
  slide.apply(r, 0);
  assert.equal(r.slideRank, 0, 'rank 0 must leave the slide locked');
  for (let l = 0; l <= slide.maxLv; l++) {
    assert.equal(typeof slide.desc(l), 'string', `rank ${l} has no description`);
  }
});

test('every upgrade describes itself at every rank it can reach', () => {
  for (const u of UPGRADES) {
    for (let l = 0; l <= u.maxLv; l++) {
      assert.equal(typeof u.desc(l), 'string', `${u.id} rank ${l}`);
    }
  }
});

test('every upgrade names a body zone, or none', () => {
  for (const u of UPGRADES) {
    assert.ok([null, 'head', 'core', 'arms', 'legs'].includes(u.zone), `${u.id} zone ${u.zone}`);
  }
});

test('HARDEN shrinks 1-energy hits too, by banking what it saves', () => {
  const run = {};
  UPGRADES.find((u) => u.id === 'harden').apply(run, 4);   // 32%
  let lost = 0;
  for (let i = 0; i < 100; i++) lost += cutDamage(run, 'hardenBank', 1, run.damageReduce);
  assert.ok(lost >= 67 && lost <= 69, `100 one-energy hits cost ${lost}`);
});

test('ENV. SHIELD: from rank 1 damage over time never takes the last point', () => {
  const env = UPGRADES.find((u) => u.id === 'env_shield');
  const bare = { hp: 2 };
  env.apply(bare, 0);
  assert.equal(dotDamage(bare, 3), 3, 'with no rank it can kill');
  const run = { hp: 2 };
  env.apply(run, 1);
  run.hp -= dotDamage(run, 3);
  assert.equal(run.hp, 1);
  run.hp -= dotDamage(run, 1);
  assert.equal(run.hp, 1, 'still 1');
});

test('every upgrade description uses only glyphs the game font can draw', () => {
  // The font shows '?' for anything it lacks (an em dash, for one).
  for (const u of UPGRADES) {
    for (let l = 0; l <= u.maxLv; l++) {
      assert.match(u.desc(l), /^[A-Za-z0-9 .,:;'\-+/()%]+$/, `${u.id} rank ${l}: ${u.desc(l)}`);
    }
  }
});

test('every actor fits inside its class sprite grid', () => {
  // The grid is the authoring contract for art — anything that outgrows it
  // would have to be drawn outside its own frame.
  for (const m of MINIONS) {
    assert.ok(m.w <= SPRITE_CLASS.minion.w && m.h <= SPRITE_CLASS.minion.h,
      `${m.id} is ${m.w}x${m.h}, over the ${SPRITE_CLASS.minion.w}x${SPRITE_CLASS.minion.h} minion grid`);
  }
  for (const b of BOSSES) {
    const h = Math.round(24 * b.scale), w = Math.round(h * 0.75);
    assert.ok(w <= SPRITE_CLASS.boss.w && h <= SPRITE_CLASS.boss.h,
      `${b.id} is ${w}x${h}, over the ${SPRITE_CLASS.boss.w}x${SPRITE_CLASS.boss.h} boss grid`);
  }
  assert.equal(SPRITE_CLASS.player.w, PLAYER_SPRITE_W);
  assert.equal(SPRITE_CLASS.player.h, PLAYER_SPRITE_H);
});

test('sprite grids escalate minion < player < miniboss < boss', () => {
  const order = ['minion', 'player', 'miniboss', 'boss'];
  for (let i = 1; i < order.length; i++) {
    assert.ok(SPRITE_CLASS[order[i]].h > SPRITE_CLASS[order[i - 1]].h,
      `${order[i]} must be taller than ${order[i - 1]}`);
  }
});

test('the null weapon is an outline-only silhouette that fires nothing', () => {
  assert.equal(NULL_WEAPON.palette.primary, null);
  assert.equal(NULL_WEAPON.palette.secondary, null);
  assert.ok(NULL_WEAPON.palette.outline, 'the silhouette itself must still be drawn');
  assert.equal(NULL_WEAPON.projectiles, 0);
  // an unknown id must degrade to it rather than throw
  assert.equal(weaponOf('does_not_exist'), NULL_WEAPON);
  assert.equal(weaponOf(undefined), NULL_WEAPON);
  assert.equal(weaponOf(SIDEARM_ID).id, SIDEARM_ID, 'a known id must still resolve');
});

test('the sidearm occupies a wheel slot like any other weapon', () => {
  // Structural only. The sidearm's COLORS are a placeholder and are
  // deliberately not asserted — see the testing note in CLAUDE.md.
  //
  // THROUGH THE CONSTANT, NOT THE LITERAL. These asserted `'buster'` by hand,
  // which is what made renaming the id look like it would break things: the
  // coupling was in the test, not in the game.
  assert.ok(WHEEL_ORDER.includes(SIDEARM_ID));
  assert.equal(weaponOf(SIDEARM_ID).id, SIDEARM_ID);
});

test('every weapon shape has an explicit drawn half-height', () => {
  // Duplicator echo spacing is derived from this. A shape missing from the
  // table silently falls back to the 'bolt' value, which would overlap the
  // echoes on anything taller than a thin bar.
  for (const w of WEAPONS) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(SHAPE_HALF_H, w.shape),
      `${w.shape} (${w.name}) is missing from SHAPE_HALF_H`,
    );
    assert.ok(projectileHalfHeight(w.shape, 10) > 0);
  }
});


/**
 * The element-slice plan depends on WEAPON_LADDERS being the honest record of
 * which weapons have graduated from the flat placeholder. A typo'd key would
 * make `npm run status` claim a slice is finished when it is not.
 */
test('every weapon ladder entry names a real weapon', () => {
  const ids = new Set(WEAPONS.map((w) => w.id));
  for (const id of Object.keys(WEAPON_LADDERS)) {
    assert.ok(ids.has(id), `WEAPON_LADDERS has "${id}", which is not a weapon`);
  }
});

test('a weapon without a ladder still levels, it just does not change behavior', () => {
  // Guards the placeholder path staying intact while ladders are filled one at
  // a time — a half-migrated weapon must never become unplayable.
  for (const w of WEAPONS) {
    if (hasLadder(w.id)) continue;
    assert.ok(damageAtLevel(w, 10) > damageAtLevel(w, 1), `${w.id} does not scale at all`);
  }
});

/**
 * DEV LAYER CYCLING — the boss selector's whole point.
 *
 * Shipped behavior clamps at layer 3 forever: a boss you have beaten five
 * times must not become easy again, or the meta progression means nothing.
 * But that makes layers 1 and 2 unreachable for testing once you have won
 * three times, so dev mode wraps instead: encounter 4 is encounter 1 again.
 */
test('shipped layers rise then stay at 3, and never fall', () => {
  const save = { bossKills: {} };
  let prev = 0;
  for (let clears = 0; clears <= 8; clears++) {
    save.bossKills.blaze = clears;
    const l = bossLayer(save, 'blaze');
    assert.ok(l >= 1 && l <= 3, `layer ${l} out of range`);
    assert.ok(l >= prev, 'a shipped layer must never go down');
    prev = l;
  }
  save.bossKills.blaze = 99;
  assert.equal(bossLayer(save, 'blaze'), 3, 'clamps at 3 however many clears');
});

test('dev cycling wraps 4=1, 5=2, 6=3', () => {
  const save = { bossKills: {} };
  const expected = [1, 2, 3, 1, 2, 3, 1, 2, 3];
  expected.forEach((want, clears) => {
    save.bossKills.blaze = clears;
    assert.equal(bossLayer(save, 'blaze', true), want,
      `${clears} clears (encounter ${clears + 1}) should be layer ${want}`);
  });
});

test('an unfought boss is layer 1 either way, and unknown ids do not throw', () => {
  assert.equal(bossLayer({ bossKills: {} }, 'blaze'), 1);
  assert.equal(bossLayer({ bossKills: {} }, 'blaze', true), 1);
  assert.equal(bossLayer({}, 'nope'), 1);
  assert.equal(bossLayer({}, 'nope', true), 1);
});

test('every boss drops a weapon that exists', () => {
  // Moved here from dps.test.js, which is about the DPS invariant and had
  // collected two unrelated boss-data checks.
  const ids = new Set(WEAPONS.map((w) => w.id));
  for (const b of BOSSES) assert.ok(ids.has(b.dropWeapon), `${b.id} -> ${b.dropWeapon} missing`);
});

/**
 * THE ONE FIELD THE CODE READS AS A KEY.
 *
 * `weapon class` decides which pair of loadout slots a weapon competes for, so
 * a mismatch between the tracker and weapons.js is not a documentation slip —
 * it puts the weapon in the wrong half of the re-quip wheel. The dropdown in
 * the web app exists so this can never be a typo; this is what makes it stick.
 *
 * Fix TRACKER.md first, run `npm run sync`, then bring the code to match.
 */
test('every weapon class matches the tracker dropdown', () => {
  const byBoss = Object.fromEntries(WEAPONS.filter((w) => w.boss).map((w) => [w.boss, w]));
  for (const [id, d] of Object.entries(TRACKER.bosses)) {
    const w = byBoss[id];
    assert.ok(w, `${id} has no weapon in weapons.js`);
    assert.ok(d.weaponClass, `${id} has no \`weapon class\` field in the tracker`);
    assert.equal(w.cls, d.weaponClass, `${w.id} is ${w.cls} in code, ${d.weaponClass} in the tracker`);
  }
});

test('boss primary colors are all distinct', () => {
  // The 17 primaries are perceptually spaced; two identical ones would make a
  // boss unidentifiable at a glance. Distinctness is structural, so it is
  // asserted — the SPACING is a tuned property and deliberately is not.
  assert.equal(new Set(BOSSES.map((b) => b.primary)).size, BOSSES.length);
});

test('every boss is reachable from the dev selector', () => {
  // The picker lists BOSSES directly, so this guards the case where a boss
  // exists in data but can never be selected to test.
  assert.equal(BOSSES.length, 17);
  assert.equal(new Set(BOSSES.map((b) => b.id)).size, 17, 'duplicate boss id');
  for (const b of BOSSES) {
    assert.ok(b.name && b.primary && b.outline, `${b.id} cannot render a tile`);
  }
});

/**
 * THE RUN-ENDING CONDITION, which nobody can reach by playing yet.
 *
 * Twelve of the seventeen bosses have no fight, so `allBossesMastered` cannot
 * become true in a real run today — which makes it exactly the kind of code
 * that rots unnoticed until the day it matters. These assert the shape it has
 * to keep: all seventeen, and the third clear is the one that counts.
 */
const killsFor = (n) => ({ bossKills: Object.fromEntries(BOSSES.map((b) => [b.id, n])) });

test('the game is not over on a fresh save', () => {
  assert.equal(allBossesMastered({ bossKills: {} }), false);
  assert.equal(allBossesMastered({}), false);
  assert.equal(allBossesMastered(undefined), false);
});

test('mastery needs every boss beaten at all three layers', () => {
  assert.equal(allBossesMastered(killsFor(MASTERY_CLEARS - 1)), false);
  assert.equal(allBossesMastered(killsFor(MASTERY_CLEARS)), true);
  // Rematches past layer 3 must not un-finish the game.
  assert.equal(allBossesMastered(killsFor(MASTERY_CLEARS + 4)), true);
});

test('one boss short is not finished, whichever boss it is', () => {
  for (const b of BOSSES) {
    const s = killsFor(MASTERY_CLEARS);
    s.bossKills[b.id] = MASTERY_CLEARS - 1;
    assert.equal(allBossesMastered(s), false, `${b.id} left one clear short`);
  }
});

test('MASTERY_CLEARS is the clear count that reaches layer 3', () => {
  // Derived, not chosen: the Nth kill happens at the layer bossLayer reports
  // after N-1 clears, so three clears means layers 1, 2 and 3 were each fought.
  const seen = [];
  for (let clears = 0; clears < MASTERY_CLEARS; clears++) {
    seen.push(bossLayer({ bossKills: { blaze: clears } }, 'blaze'));
  }
  assert.deepEqual(seen, [1, 2, 3]);
});

// 2 to 29 Dec 2026: minions shared the player's steady knockback, so a shoved one slid forever.
test('a shoved minion stops sliding', async () => {
  const { stepMinions } = await import('../src/systems/minions.js');
  for (const def of MINIONS) {
    const e = { def, id: def.id, x: 300, y: 40, w: def.w, h: def.h, vx: 0, vy: 0, hp: 3, anim: 0, status: {}, kbVx: 4 };
    for (let i = 0; i < 60; i++) stepMinions([e], { groundSpans: [{ x1: 0, x2: 900 }], platforms: [], hazards: [] }, { x: 100, y: 150 }, 200);
    assert.equal(e.kbVx, 0, `${def.id} is still sliding a second after the blow`);
  }
});

test('the Gunner moves for 3 seconds toward the player, then stops briefly', async () => {
  const { stepMinions } = await import('../src/systems/minions.js');
  const def = MINIONS.find((m) => m.id === 'gunner');
  const e = { def, id: def.id, x: 300, y: 40, w: def.w, h: def.h, vx: 0, vy: 0, hp: 3, anim: -1, status: {}, kbVx: 0 };
  const player = { x: 100, y: 150 };
  const world = { spans: [] };
  const at = () => ({ x: e.x, y: e.y });
  const steps = (n) => { for (let i = 0; i < n; i++) stepMinions([e], world, player, 200); };
  steps(def.moveFrames);
  assert.ok(e.x < 300 && e.y > 40, 'it must close on the player along and up or down while moving');
  assert.ok(300 - e.x > e.y - 40, 'it must move along faster than up or down');
  const stop = at();
  steps(def.stopFrames);
  assert.deepEqual(at(), stop, 'it must hang still while it stops');
  steps(5);
  assert.ok(e.x < stop.x, 'and then move again');
});

// The owner's bug of build 1242: no stopping inside the player, and a wide U-turn after passing through.
test('the Gunner passes through the player, never stops inside him, and turns wide', async () => {
  const { stepMinions } = await import('../src/systems/minions.js');
  const def = MINIONS.find((m) => m.id === 'gunner');
  const player = { x: 100, y: 100 };
  const inside = (e) => e.x < player.x + 24 && e.x + e.w > player.x && e.y < player.y + 24 && e.y + e.h > player.y;
  // Try every moment of its move-and-stop cycle, so a stop is due at every point of the pass.
  for (let phase = 0; phase < def.moveFrames + def.stopFrames; phase += 7) {
    const e = { def, id: def.id, x: 160, y: 106, w: def.w, h: def.h, vx: 0, vy: 0, hp: 3, anim: phase, status: {}, kbVx: 0 };
    let farthest = 0, turned = false, minY = e.y, maxY = e.y;
    for (let i = 0; i < 900 && !turned; i++) {
      const was = e.x;
      stepMinions([e], { spans: [] }, player, 200);
      if (inside(e)) assert.notEqual(e.x, was, `phase ${phase}: it stopped inside the player`);
      const past = (player.x + 12) - (e.x + e.w / 2);
      if (past > 0) { farthest = Math.max(farthest, past); minY = Math.min(minY, e.y); maxY = Math.max(maxY, e.y); }
      if (past > 0 && e.vx > 0) turned = true;
    }
    assert.ok(turned, `phase ${phase}: it never came back`);
    assert.ok(farthest >= def.turnWide, `phase ${phase}: it turned ${farthest} past him, not a wide turn`);
    assert.ok(maxY - minY > 0, `phase ${phase}: it turned on the spot instead of peeling away`);
  }
});

// The owner's pick (10 Nov 2026): "gunner should fire a small 3 round burst every 3 pause cycles".
test('the Gunner asks to fire once on every third stop, and on no other', async () => {
  const { stepMinions } = await import('../src/systems/minions.js');
  const def = MINIONS.find((m) => m.id === 'gunner');
  const e = { def, id: def.id, x: 900, y: 40, w: def.w, h: def.h, vx: 0, vy: 0, hp: 3, anim: -1, status: {}, kbVx: 0 };
  const fired = [];
  for (let i = 0; i < (def.moveFrames + def.stopFrames) * def.burstEvery * 2; i++) {
    stepMinions([e], { spans: [] }, { x: -9000, y: 150 }, 200);   // far off, so it never reaches him
    if (e.burst) { fired.push(e.stops); e.burst = false; }
  }
  assert.deepEqual(fired, [def.burstEvery, def.burstEvery * 2]);
});

test('the first weapon won of a class opens its first slot for free, once', async () => {
  const Loadout = await import('../src/systems/loadout.js');
  const lo = Loadout.makeLoadout({ offensive: 0, defensive: 0 }), bought = {};
  assert.equal(Loadout.giftFirstSlot(lo, bought, 'defensive'), true);
  assert.equal(bought.defensive_mastery, 1);
  assert.ok(lo.rank.defensive >= 1 && lo.rank.offensive === 0);
  assert.equal(Loadout.giftFirstSlot(lo, bought, 'defensive'), false);   // already has it
  assert.equal(Loadout.giftFirstSlot(lo, { offensive_mastery: 2 }, 'offensive'), false);   // bought ranks are left alone
});

test('every upgrade can be bought from exactly one Lab zone label', () => {
  const listed = ZONES.flatMap((z) => upgradesIn(z).map((u) => u.id));
  assert.equal(new Set(listed).size, listed.length, 'an upgrade is listed under two zones');
  assert.deepEqual([...listed].sort(), UPGRADES.map((u) => u.id).sort());
});
