/**
 * WEAPON RUNTIMES AND THE LOADOUT — PLUMBING ONLY.
 *
 * Same standard as tests/fights.test.js: these check that every weapon runs,
 * does something, and obeys its structural rules. They deliberately do NOT
 * assert damage, cooldowns, clip sizes or knockback strengths — those are
 * placeholders straight off the tracker's adjectives, and pinning one would
 * only break the build the next time it is nudged.
 *
 * The exception is the Nullfire Drone's 40% duty cycle, which is asserted
 * because it is DERIVED rather than chosen: the tracker states the formula, and
 * a rung that breaks it is a mistake rather than a tuning decision.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAPONS, WEAPON_BY_ID, WEAPON_LADDERS, ladderAt, hasLadder,
  SIDEARM_ID, OFFENSIVE, DEFENSIVE, SLOTS_PER_CLASS, specialsOfClass, classOf,
} from '../src/data/weapons.js';
import * as Loadout from '../src/systems/loadout.js';
import { FEEL } from '../src/config/feel.js';
import * as Wpn from '../src/systems/weaponry.js';
import * as Attr from '../src/systems/attributes.js';

const FLOOR = 184;

/** A player, a couple of enemies, and every hook a weapon can reach for. */
function harness(id, level) {
  const run = {
    frame: 0, dmgMult: 1, projSpeedMult: 1, hp: 20, hpBonus: 0, runHpBonus: 0,
    wstate: {}, allies: [], lastDamaged: null,
    // Every per-frame grant a weapon may assert. GameScene clears these before
    // the weapons run; the harness just has to have them.
    meleeArmor: 0, rootFrames: 0, moveScale: 1, glideFall: null, airControl: 1,
    aggroFire: 1, aggroPause: null,
    wpLevels: { [id]: level },
  };
  const player = {
    x: 100, y: FLOOR - 24, vx: 0, vy: 0, facing: 1, onGround: true,
  };
  const mkEnemy = (x, y) => ({
    x, y, w: 12, h: 12, hp: 999, vy: 0, kbVx: 0, status: {},
  });
  const enemies = [mkEnemy(120, FLOOR - 12), mkEnemy(160, FLOOR - 12), mkEnemy(70, FLOOR - 40)];
  const bullets = [];
  const hits = [];
  const shakes = [];
  const patches = [];
  const effects = [];
  const fx = Wpn.makeFx();
  const arena = {
    x0: 0, x1: 400, floorY: FLOOR, ceilY: 0, patches: [], platforms: [],
  };
  const statusBag = {};
  const ctx = {
    run, player, bullets, allies: run.allies, enemies, arena,
    platforms: arena.platforms, statusBag,
    floorY: FLOOR, landVy: 4, equipped: [id], fx,
    levelOf: () => level,
    heal: (n) => { run.hp += n; },
    spawn: (spec) => bullets.push({ life: 180, enemy: false, ...spec }),
    hitEnemy: (e, dmg, opts) => { hits.push({ e, dmg, opts }); e.hp -= dmg; },
    overGround: () => true,
    safeGround: () => true,
    shake: (mag, dur) => shakes.push({ mag, dur }),
    // COUNTED, NOT SAMPLED. A puff lives a few frames and stepFx clears it, so
    // reading fx.puffs at the end of a 2000-frame run scores a weapon whose
    // whole output is puffs as idle. Every transient effect has to be tallied
    // as it happens.
    puff: (spec) => { effects.push(spec); return Wpn.puff(fx, spec); },
    patch: (pid, x, w, y, frames) => patches.push({ pid, x, w, y, frames }),
    sfx: () => {},
  };
  return { ctx, run, player, enemies, bullets, hits, shakes, patches, fx, statusBag, effects };
}

/**
 * Put the player through a jump-and-fall cycle as the frames tick by.
 *
 * A PERMANENTLY GROUNDED HARNESS CANNOT SEE A FALL-TRIGGERED WEAPON. The Gale
 * Vortex only acts while descending, so with `onGround` pinned true it scored as
 * doing nothing across two thousand frames — the same shape of gap as the boss
 * harness that was missing `anim` and hid a real crash behind a green suite.
 * Anything that reads the player's vertical state gets exercised here.
 */
function airCycle(player, i) {
  const phase = i % 120;
  if (phase < 40) {
    player.onGround = false; player.vy = -2 + phase * 0.1;   // rising
  } else if (phase < 80) {
    player.onGround = false; player.vy = 2 + (phase - 40) * 0.05; // falling
  } else {
    player.onGround = true; player.vy = 0;
  }
}

const LADDER_IDS = Object.keys(WEAPON_LADDERS);
const LEVELS = [1, 2, 3, 5, 6, 8, 10];

test('every weapon with a ladder has a runtime, and vice versa', () => {
  assert.deepEqual(
    LADDER_IDS.slice().sort(),
    Object.keys(Wpn.RUNTIME).slice().sort(),
    'a ladder with no runtime is a weapon that levels up and changes nothing',
  );
});

test('every ladder weapon runs a long stretch at every level without throwing', () => {
  for (const id of LADDER_IDS) {
    for (const level of LEVELS) {
      const h = harness(id, level);
      const beh = Wpn.RUNTIME[id];
      assert.doesNotThrow(() => {
        for (let i = 0; i < 2000; i++) {
          h.run.frame++;
          airCycle(h.player, i);
          Wpn.coolWeapons(h.run.wstate);
          Wpn.stepWeapons(h.ctx, [id]);
          Wpn.stepAllies(h.ctx);
          // Long enough to trip every long press. (The Quake Hammer charges
          // through `holdActive` instead, which its own test file drives.)
          // A charge weapon is held, then let go, as GameScene feeds it.
          if (beh.chargeRelease && i % 120 < 100) Wpn.holdActive(h.ctx, id, (i % 120) + 1);
          else if (beh.chargeRelease && i % 120 === 100) Wpn.fireActive(h.ctx, id, 100);
          else if (beh.fire && !beh.chargeRelease) Wpn.fireActive(h.ctx, id, i % 120);
          if (i % 90 === 0) Wpn.notify(h.ctx, [id], 'land');
          if (i % 70 === 0) Wpn.notify(h.ctx, [id], 'jump');
          Wpn.stepFx(h.fx);
          // Keep the field populated — a weapon that only acts when an enemy
          // is present must not be scored as idle for lack of one.
          for (const e of h.enemies) if (e.hp <= 0) e.hp = 999;
        }
      }, `${id} Lv${level}`);

      // Applying an attribute counts as acting. Frost Guard's whole Lv1 effect
      // is a freeze and a blocked shot — neither spawns anything, and scoring
      // it as idle would be measuring the wrong thing.
      const statused = h.enemies.filter((e) => Object.keys(e.status).length > 0).length;
      // So does asserting a per-frame grant. The Sinister Stare at Lv1 spawns
      // nothing at all: its whole effect is the aggro tax it publishes onto the
      // run for GameScene to apply, which is exactly what "reduces aggro" means.
      const granted = (h.run.aggroFire < 1 ? 1 : 0) + (h.run.aggroPause ? 1 : 0)
        + (h.run.rootFrames > 0 ? 1 : 0) + (h.run.glideFall != null ? 1 : 0);
      const acted = h.bullets.length + h.hits.length + h.shakes.length
        + h.run.allies.length + h.effects.length + h.patches.length
        + statused + granted;
      assert.ok(acted > 0, `${id} Lv${level} did nothing across 2000 frames`);
    }
  }
});

test('a weapon with no enemies on screen still runs without throwing', () => {
  for (const id of LADDER_IDS) {
    const h = harness(id, 10);
    h.enemies.length = 0;
    assert.doesNotThrow(() => {
      for (let i = 0; i < 600; i++) {
        h.run.frame++;
        Wpn.coolWeapons(h.run.wstate);
        Wpn.stepWeapons(h.ctx, [id]);
        if (Wpn.RUNTIME[id].fire) Wpn.fireActive(h.ctx, id, 30);
        Wpn.notify(h.ctx, [id], 'land');
      }
    }, `${id} with an empty field`);
  }
});

/**
 * THE DRONE'S EMERGENCY RELOAD IS A POWER CORE — clip size alone.
 *
 * This used to assert a 40% duty cycle, because the reload was
 * `1.5 x (clip / fire_rate)`. That is formulaic but keys off TIME-TO-EMPTY,
 * which fire rate dominates, and this ladder moves fire rate 15x — so Lv1 sat
 * on a 45-second blackout while Lv10 had 9. The slowest rung was punished
 * hardest, which is backwards.
 *
 * The property that replaced it: a rung cannot buy a shorter reload, because
 * the only lever is clip size and a bigger clip costs proportionally more to
 * refill. That is what is pinned here — the RATIO, never the constant, so
 * EMERGENCY_PER_ROUND stays free to tune.
 */
test('the Nullfire Drone reload is proportional to clip size, not fire rate', () => {
  const rungs = [1, 3, 6, 10].map((level) => ladderAt('nullfire_drone', level));
  const perRound = rungs.map((L) => L.reloadFrames / L.clip);

  for (const [i, r] of perRound.entries()) {
    assert.ok(Math.abs(r - perRound[0]) < 1e-6,
      `rung ${i} refills at ${r} frames/round, the first at ${perRound[0]}`);
  }

  // And the direction that makes it a trade: the biggest clip pays the longest
  // blackout. Lv10 holds 30 rounds against Lv1's 10.
  const lv1 = rungs[0], lv10 = rungs[3];
  assert.ok(lv10.clip > lv1.clip, 'Lv10 should carry the larger clip');
  assert.ok(lv10.reloadFrames > lv1.reloadFrames,
    'the larger clip must cost more to refill from empty');

  // No rung may sit on a blackout long enough to read as a broken weapon. The
  // old formula put Lv1 at 2715 frames — three quarters of a minute.
  for (const [i, L] of rungs.entries()) {
    assert.ok(L.reloadFrames <= 600,
      `rung ${i} blacks the drone out for ${(L.reloadFrames / 60).toFixed(1)}s`);
  }
});

test('the drone reloads when the clip runs dry and refills to full', () => {
  const h = harness('nullfire_drone', 1);
  const L = ladderAt('nullfire_drone', 1);
  let sawEmpty = false;
  /**
   * The budget is DERIVED, not guessed at. It used to assume roughly a shot a
   * second and read `60 * clip`; Lv1 now fires one round every three seconds,
   * so emptying the clip alone takes half a minute and the loop expired long
   * before the drone had anything to reload.
   */
  const setFrames = L.pullFrames + L.burst * L.burstGap;
  const emptyFrames = (L.clip / L.burst) * setFrames;
  for (let i = 0; i < emptyFrames + L.reloadFrames + 200; i++) {
    // A REAL FRAME IS coolWeapons THEN stepWeapons — see GameScene.stepEquipped.
    // Leaving the first one out means `st.cool` never falls and the drone never
    // fires a shot, which is a fake context quietly testing nothing.
    Wpn.coolWeapons(h.run.wstate);
    Wpn.stepWeapons(h.ctx, ['nullfire_drone']);
    const st = h.run.wstate.nullfire_drone;
    if (st.reloading) sawEmpty = true;
    if (sawEmpty && !st.reloading) { assert.equal(st.clip, L.clip); return; }
  }
  assert.fail('the drone never reloaded');
});

test('ladderAt merges rungs upward and leaves unmentioned fields alone', () => {
  const l1 = ladderAt('blaze_wheel', 1);
  const l4 = ladderAt('blaze_wheel', 4);
  assert.equal(l4.maxLive, l1.maxLive, 'level 4 has not reached the Lv6 rung');
  assert.notEqual(ladderAt('blaze_wheel', 3).hotFrames, l1.hotFrames);
  assert.equal(ladderAt('blaze_wheel', 6).hotFrames, ladderAt('blaze_wheel', 3).hotFrames,
    'a rung inherits what it does not restate');
  assert.equal(ladderAt('nope', 1), null);
});

/**
 * PARTIAL LADDERS ARE LEGAL. Frost Guard and Swarm Caller stop short because
 * the tracker leaves their top rungs blank. This asserts the
 * degradation is graceful rather than asserting which rungs exist — the answer
 * changes the moment the owner writes one.
 */
test('a partial ladder degrades to its last written rung', () => {
  for (const id of LADDER_IDS) {
    const top = Math.max(...Object.keys(WEAPON_LADDERS[id]).map(Number));
    assert.deepEqual(ladderAt(id, 10), ladderAt(id, top),
      `${id} above its last rung must reuse that rung, not fall through`);
  }
});

/**
 * The DIRECTION each new ladder moves in, which is the design — not the
 * numbers, which are placeholders. A rung that moved the wrong way would be a
 * mistake rather than a tuning choice, and that is the only thing worth pinning
 * this early.
 */
test('every ladder moves in the direction its tracker field describes', () => {
  const grows = (id, key, rungs) => {
    for (let i = 1; i < rungs.length; i++) {
      const lo = ladderAt(id, rungs[i - 1])[key];
      const hi = ladderAt(id, rungs[i])[key];
      assert.ok(hi > lo, `${id}.${key} must grow from Lv${rungs[i - 1]} to Lv${rungs[i]}`);
    }
  };
  // "Increased reach" at Lv3, "significantly increased reach" at Lv6 — read
  // off the whip's drawing, where its tip is.
  const whipReach = (lv) => Wpn.RUNTIME.simons_whip.reach(lv);
  assert.ok(whipReach(3) > whipReach(1) && whipReach(6) > whipReach(3), "Simon's Whip must reach further at Lv3 and Lv6");
  // "More ricochets + higher damage."
  grows('alloy_blade', 'bounces', [1, 3]);
  grows('alloy_blade', 'pierce', [1, 3]);
  // "L3 charge is faster ... L6 ... significantly increased charge speed", and
  // the jab goes from rooted, to walking speed, to full speed.
  grows('quake_hammer', 'jabMove', [1, 3, 6]);
  for (const [lo, hi] of [[1, 3], [3, 6]]) {
    assert.ok(ladderAt('quake_hammer', hi).holdFrames < ladderAt('quake_hammer', lo).holdFrames,
      `the Quake Hammer must charge faster at Lv${hi} than at Lv${lo}`);
  }
  // "2 allies", then 3, then 5 — and a longer duration with them.
  grows('swarm_caller', 'count', [1, 3, 6, 10]);
  grows('swarm_caller', 'lifeFrames', [1, 3, 10]);
  // "Slight increase in pause duration and frequency."
  grows('sinister_stare', 'pauseFrames', [1, 3]);
  grows('sinister_stare', 'pauseChance', [1, 3]);
  // Hot lingers longer as the Blaze Wheel levels: 3s then 5s.
  grows('blaze_wheel', 'hotFrames', [1, 3]);
});

test("Simon's Whip only tosses and constricts at its top rung", () => {
  // "Lv1: can only reel in and damage minions; does not toss or constrict them."
  assert.equal(ladderAt('simons_whip', 1).toss, false);
  assert.equal(ladderAt('simons_whip', 1).constrictFrames, 0);
  assert.equal(ladderAt('simons_whip', 1).grapple, false, 'the grapple arrives at Lv3');
  assert.equal(ladderAt('simons_whip', 3).grapple, true);
  assert.equal(ladderAt('simons_whip', 10).toss, true);
  assert.ok(ladderAt('simons_whip', 10).constrictFrames > 0);
});

test('the Swarm Caller inverts from a timed group to a standing swarm at Lv10', () => {
  // Below Lv10 the group expires together and is re-summoned; at Lv10 the bugs
  // are permanent and individually replaced. That inversion IS the rung.
  assert.ok(!ladderAt('swarm_caller', 6).shield);
  assert.equal(ladderAt('swarm_caller', 10).shield, true);
  assert.ok(ladderAt('swarm_caller', 10).kamikaze > 0);
});

test("the Quake Hammer's charge is its own, and the runtime reads it from the ladder", () => {
  // A charge is a commitment on this weapon, so it must never quietly fall back
  // to the shared 0.4s long press every other weapon uses.
  for (const lv of [1, 3, 6, 10]) {
    const hold = ladderAt('quake_hammer', lv).holdFrames;
    assert.ok(hold > Wpn.LONG_PRESS_FRAMES, `Lv${lv}`);
    assert.equal(Wpn.RUNTIME.quake_hammer.holdFrames(lv), hold);
  }
});

test('a status-immune weapon clears whatever has been applied', () => {
  const h = harness('sinister_stare', 1);
  Attr.applyStatus(h.statusBag, 'burn', 120);
  assert.ok(Attr.hasStatus(h.statusBag, 'burn'));
  Wpn.stepWeapons(h.ctx, ['sinister_stare']);
  assert.ok(!Attr.hasStatus(h.statusBag, 'burn'), 'the cloak must clear it the same frame');
  assert.ok(h.run.aggroFire < 1, 'and publish the aggro tax');
});

// ── Loadout ──────────────────────────────────────────────────────────

test('every weapon has a class and a distinct three-letter abbreviation', () => {
  const abbrs = new Set();
  for (const w of WEAPONS) {
    assert.ok([SIDEARM_ID].includes(w.id) || [OFFENSIVE, DEFENSIVE].includes(w.cls),
      `${w.id} needs a class so the wheel knows where to put it`);
    assert.equal(w.abbr.length, 3, `${w.id} abbreviation must be three glyphs`);
    abbrs.add(w.abbr);
  }
  assert.equal(abbrs.size, WEAPONS.length, 'two weapons share an abbreviation');
});

/** A fully-mastered loadout — the shape most slot mechanics are about. */
const maxed = () => Loadout.makeLoadout({ [OFFENSIVE]: 3, [DEFENSIVE]: 3 });

test('the sidearm is an offensive weapon that stays off the arc', () => {
  // It competes for an offensive slot, so it must carry that class...
  assert.equal(WEAPON_BY_ID[SIDEARM_ID].cls, OFFENSIVE);
  // ...but it keeps its own fixed bench position rather than joining the arc,
  // where it would shift eleven learned positions along by one.
  for (const cls of [OFFENSIVE, DEFENSIVE]) {
    assert.ok(!specialsOfClass(cls).includes(SIDEARM_ID));
  }
});

// ── Loadout Mastery ──────────────────────────────────────────────────
//
// These assert the LADDER'S SHAPE, which is the design, not a placeholder
// number: what each rank grants is the whole content of the upgrade.

test('a new save carries the sidearm, one welded slot, and no defensive row', () => {
  const lo = Loadout.makeLoadout();
  assert.deepEqual(Loadout.firables(lo), [SIDEARM_ID], 'rank 0 fires the sidearm only');
  assert.equal(Loadout.slotCount(lo, DEFENSIVE), 0, 'no defensive row at rank 0');
  assert.equal(Loadout.freeSlot(lo, OFFENSIVE), -1, 'the one position is the sidearm/s');
  assert.equal(Loadout.tradeableSlots(lo, OFFENSIVE), 0);

  // A special cannot be forced into the welded position.
  const a = specialsOfClass(OFFENSIVE)[0];
  assert.equal(Loadout.autoEquip(lo, a), -1);
  Loadout.equip(lo, a, 0);
  assert.equal(Loadout.slotsOf(lo, OFFENSIVE)[0], SIDEARM_ID);
});

test('each offensive rank lifts exactly one restriction (the owner\'s ladder, 9 Dec 2026)', () => {
  const a = specialsOfClass(OFFENSIVE)[0];

  // Rank 1: still slot 1 only, but it holds the sidearm OR a special.
  const r1 = Loadout.makeLoadout({ [OFFENSIVE]: 1 });
  assert.equal(Loadout.slotCount(r1, OFFENSIVE), 1, 'still no slot 2');
  assert.deepEqual(Loadout.firables(r1), [SIDEARM_ID], 'a run starts with the sidearm in slot 1');
  assert.equal(Loadout.autoEquip(r1, a), -1, 'a drop becomes a decision, not an automatic swap');
  assert.equal(Loadout.tradeableSlots(r1, OFFENSIVE), 1);
  Loadout.equip(r1, a, 0);
  assert.deepEqual(Loadout.firables(r1), [a], 'the special takes slot 1 in place of the sidearm');
  Loadout.unequip(r1, a);
  assert.deepEqual(Loadout.firables(r1), [SIDEARM_ID], 'an empty row gets the sidearm back');

  // Rank 2: slot 2 opens, one running at a time.
  const r2 = Loadout.makeLoadout({ [OFFENSIVE]: 2 });
  assert.equal(Loadout.autoEquip(r2, a), 1, 'slot 2 is free');
  assert.equal(Loadout.firables(r2).length, 1, 'only one runs');
  Loadout.toggleEnabled(r2, a);
  assert.deepEqual(Loadout.firables(r2), [a], 'switching one on switches the other off');
  Loadout.toggleEnabled(r2, a);
  assert.equal(Loadout.firables(r2).length, 1, 'the offensive row is never left with nothing live');

  // Rank 3: both run at once, and the sidearm can be traded away entirely.
  const r3 = maxed();
  Loadout.autoEquip(r3, a);
  assert.deepEqual(Loadout.firables(r3), [SIDEARM_ID, a], 'rank 3 runs both');
  const [x, y] = specialsOfClass(OFFENSIVE);
  Loadout.equip(r3, x, 0);
  Loadout.equip(r3, y, 1);
  assert.deepEqual(Loadout.firables(r3), [x, y], 'rank 3 may drop the sidearm entirely');
  assert.equal(Loadout.tradeableSlots(r3, OFFENSIVE), 2);
});

test('each defensive rank lifts exactly one restriction', () => {
  const [a, b] = specialsOfClass(DEFENSIVE);

  const r1 = Loadout.makeLoadout({ [DEFENSIVE]: 1 });
  assert.equal(Loadout.autoEquip(r1, a), 0);
  assert.equal(Loadout.autoEquip(r1, b), -1, 'rank 1 is one slot');

  const r2 = Loadout.makeLoadout({ [DEFENSIVE]: 2 });
  Loadout.autoEquip(r2, a);
  Loadout.autoEquip(r2, b);
  assert.deepEqual(Loadout.slotsOf(r2, DEFENSIVE), [a, b], 'rank 2 is two slots');
  assert.equal(Loadout.running(r2).length, 1, 'but only one of them runs');
  Loadout.toggleEnabled(r2, b);
  assert.deepEqual(Loadout.running(r2), [b], 'the hold moves which one');
  // Unlike offensive, zero defensive running is a legal state.
  Loadout.toggleEnabled(r2, b);
  assert.deepEqual(Loadout.running(r2), []);

  const r3 = maxed();
  Loadout.autoEquip(r3, a);
  Loadout.autoEquip(r3, b);
  assert.deepEqual(Loadout.running(r3), [a, b], 'rank 3 runs both');
});

test('a rank the loadout outgrows is reconciled, not left illegal', () => {
  const [a, b] = specialsOfClass(DEFENSIVE);
  const lo = maxed();
  Loadout.autoEquip(lo, a);
  Loadout.autoEquip(lo, b);
  assert.equal(Loadout.running(lo).length, 2);
  Loadout.setRanks(lo, { [DEFENSIVE]: 2 });
  assert.equal(Loadout.running(lo).length, 1, 'the cap is enforced retroactively');
  Loadout.setRanks(lo, { [DEFENSIVE]: 0 });
  assert.deepEqual(Loadout.equippedIds(lo).filter((id) => id === a || id === b), [],
    'positions past the rank hold nothing');
});

test('a class fills its free positions and refuses the next without being asked', () => {
  const lo = maxed();
  const [a, b] = specialsOfClass(OFFENSIVE);
  // Slot 0 starts as the sidearm, so a fully-mastered offensive row has exactly
  // one position going spare until the player deliberately trades it away.
  assert.equal(Loadout.autoEquip(lo, a), 1);
  assert.equal(Loadout.autoEquip(lo, b), -1, 'the next must become a decision');
  assert.deepEqual(Loadout.slotsOf(lo, OFFENSIVE), [SIDEARM_ID, a]);

  const [d, e] = specialsOfClass(DEFENSIVE);
  assert.equal(Loadout.autoEquip(lo, d), 0);
  assert.equal(Loadout.autoEquip(lo, e), 1, 'the defensive row has no sidearm in it');
});

test('equipping into an occupied slot displaces, and never duplicates', () => {
  const lo = maxed();
  const [a, b, c] = specialsOfClass(OFFENSIVE);
  Loadout.equip(lo, a, 0);
  Loadout.equip(lo, b, 1);
  assert.equal(Loadout.equip(lo, c, 0), a, 'the displaced weapon is reported');
  assert.deepEqual(Loadout.slotsOf(lo, OFFENSIVE), [c, b]);

  // Moving a weapon to the other slot of its own class is a swap, not a copy.
  Loadout.equip(lo, c, 1);
  assert.deepEqual(Loadout.slotsOf(lo, OFFENSIVE), [b, c]);
  assert.equal(new Set(Loadout.equippedIds(lo)).size, Loadout.equippedIds(lo).length);
});

test('a weapon only ever lands in a slot of its own class', () => {
  const lo = maxed();
  const def = specialsOfClass(DEFENSIVE)[0];
  Loadout.equip(lo, def, 0);
  assert.equal(Loadout.slotsOf(lo, OFFENSIVE)[0], SIDEARM_ID, 'the offensive row is untouched');
  assert.equal(Loadout.slotsOf(lo, DEFENSIVE)[0], def);
  assert.equal(Loadout.slotsOf(lo, OFFENSIVE).length, SLOTS_PER_CLASS);
});

test('only enabled offensive slots can be fired, and defensive slots never are', () => {
  const lo = maxed();
  const off = specialsOfClass(OFFENSIVE)[0];
  const def = specialsOfClass(DEFENSIVE)[0];
  Loadout.autoEquip(lo, off);     // the free offensive position
  Loadout.autoEquip(lo, def);
  assert.deepEqual(Loadout.firables(lo), [SIDEARM_ID, off]);
  assert.deepEqual(Loadout.running(lo), [def]);

  Loadout.toggleEnabled(lo, off);
  assert.deepEqual(Loadout.firables(lo), [SIDEARM_ID]);
  assert.deepEqual(Loadout.running(lo), [def], 'switching one off leaves the other alone');

  Loadout.toggleEnabled(lo, def);
  assert.deepEqual(Loadout.running(lo), []);
});

test('benching or disabling the live weapon falls back to something firable', () => {
  const lo = maxed();
  const [a, b] = specialsOfClass(OFFENSIVE);
  Loadout.equip(lo, a, 1);
  assert.equal(Loadout.normaliseActive(lo, a), a);
  Loadout.toggleEnabled(lo, a);
  assert.equal(Loadout.normaliseActive(lo, a), SIDEARM_ID);
  Loadout.toggleEnabled(lo, a);
  Loadout.equip(lo, b, 1);
  assert.equal(Loadout.normaliseActive(lo, a), SIDEARM_ID, 'a benched weapon cannot stay live');

  // An offensive row emptied gets the sidearm back ("sidearm shall always be equippable"),
  // so the fire button is never pointed at nothing.
  const bare = Loadout.makeLoadout({ [OFFENSIVE]: 3 });
  Loadout.unequip(bare, SIDEARM_ID);
  assert.equal(Loadout.normaliseActive(bare, SIDEARM_ID), SIDEARM_ID);
});

/**
 * Being switched off belongs to the SLOT, not to the weapon. A weapon that
 * comes back from the bench hours later must not still be off from a decision
 * the player has long forgotten making.
 */
test('leaving a slot clears the switched-off flag', () => {
  const lo = maxed();
  const [a, b] = specialsOfClass(OFFENSIVE);
  Loadout.equip(lo, a, 1);
  Loadout.toggleEnabled(lo, a);
  assert.equal(Loadout.isEnabled(lo, a), false);

  Loadout.equip(lo, b, 1);                     // b displaces a
  assert.equal(Loadout.isEnabled(lo, a), true, 'displaced weapons come back on');

  Loadout.toggleEnabled(lo, b);
  Loadout.unequip(lo, b);
  assert.equal(Loadout.isEnabled(lo, b), true, 'unequipping clears it too');
});

test('the bench is everything unlocked in a class that is not slotted', () => {
  const lo = maxed();
  const [a, b, c] = specialsOfClass(OFFENSIVE);
  const unlocked = new Set([SIDEARM_ID, a, b, c]);
  Loadout.autoEquip(lo, a);
  assert.deepEqual(Loadout.benched(lo, OFFENSIVE, unlocked), [b, c]);
  assert.deepEqual(Loadout.benched(lo, DEFENSIVE, unlocked), []);
});

test('weapon state is dropped when a weapon leaves the loadout', () => {
  const store = {};
  const h = harness('nullfire_drone', 1);
  Wpn.stateFor(store, 'nullfire_drone', 1, h.ctx);
  assert.ok(store.nullfire_drone);
  Wpn.pruneStates(store, ['blaze_wheel']);
  assert.equal(store.nullfire_drone, undefined,
    're-slotting a weapon should start it fresh, not resume a stale clip');
});

test('classOf falls back to the sidearm rather than throwing on a bad id', () => {
  assert.equal(classOf('does_not_exist'), 'sidearm');
  assert.equal(classOf(undefined), 'sidearm');
});

test('only weapons with a runtime report a ladder', () => {
  for (const w of WEAPONS) {
    assert.equal(hasLadder(w.id), Wpn.hasRuntime(w.id), w.id);
  }
});

test('re-beating a boss pushes his weapon to the tier for that layer, or one tier on', async () => {
  const { tierAfterRebeat } = await import('../src/data/weapons.js');
  assert.equal(tierAfterRebeat(1, 1), 3);
  assert.equal(tierAfterRebeat(1, 2), 6);
  assert.equal(tierAfterRebeat(2, 3), 10);
  assert.equal(tierAfterRebeat(3, 1), 6, 'already at the layer-1 tier: one tier on');
  assert.equal(tierAfterRebeat(9, 1), 10);
});

test('the Volt Spark bolt grows to its target, hurts on arrival, stuns all it touches, never twice', () => {
  const h = harness('volt_spark', 10);
  const mk = (x) => ({ x, y: h.player.y + 8, w: 10, h: 10, hp: 99, status: {} });
  h.enemies.length = 0;
  h.enemies.push(mk(h.player.x + 30), mk(h.player.x + 60), mk(h.player.x + 90), mk(h.player.x + 120));
  const st = { cool: 0 };
  Wpn.RUNTIME.volt_spark.fire(st, 10, h.ctx);
  assert.equal(h.hits.length, 0, 'nothing is hurt the moment it fires: the bolt has to get there');
  for (let i = 0; i < 60; i++) Wpn.RUNTIME.volt_spark.step(st, 10, h.ctx);
  const hit = h.hits.map((r) => r.e);
  assert.ok(hit.length >= 2, `the chain should have jumped (${hit.length} hit)`);
  assert.equal(new Set(hit).size, hit.length, 'one zap never hits an enemy twice');
  for (const e of hit) assert.ok(e.status.stun, 'every enemy the chain touched is stunned');
  assert.equal(st.bolts.length, 0, 'every bolt finished');
  assert.ok(h.fx.bolts.length === hit.length, 'one bolt for each enemy reached');
  assert.ok(h.fx.bolts.every((b) => b.pts.length > 3 && b.pts.some((q) => q.y !== q.sy)), 'every bolt is a zigzag of segments');
});

test('Granite Form: slow on the ground, instant in the air, boulder by direction from Lv3, billiard stones', () => {
  const run = (lv) => {
    const h = harness('granite_form', lv);
    const step = () => { h.run.stoneArmor = 0; h.run.moveScale = 1; h.run.planted = false; Wpn.coolWeapons(h.run.wstate); Wpn.stepWeapons(h.ctx, ['granite_form']); };
    return { h, step, st: () => h.run.wstate.granite_form };
  };
  const { h, step, st } = run(3);
  // Input keeps it soft; on the ground a short pause is not enough.
  h.run.inputActive = true;
  for (let i = 0; i < 120; i++) step();
  assert.equal(st().mode, null);
  h.run.inputActive = false;
  for (let i = 0; i < 60; i++) step();
  assert.equal(st().mode, null, 'a second of standing still is not yet a statue');
  for (let i = 0; i < 40; i++) step();
  assert.equal(st().mode, 'stone');
  assert.ok(h.run.stoneArmor > 0 && h.run.planted, 'the armour is on at once');
  assert.equal(st().pic, 'statue', 'and the picture has caught up');

  // In the air: the first step with nothing pressed slams.
  const air = run(3);
  air.h.player.onGround = false;
  air.h.run.inputActive = true; air.step();
  air.h.run.inputActive = false; air.step();
  assert.equal(air.st().mode, 'slam');
  assert.equal(air.st().pic, null, 'the picture waits under the puff');
  assert.equal(air.h.player.vy, FEEL.maxFallSpeed, 'the statue slams at full speed');
  // A direction during the slam makes the boulder; it rolls that way on landing.
  air.h.run.moveInput = -1; air.step();
  assert.ok(air.st().boulder);
  // ...and the winding-up boulder falls slower than the statue's slam.
  assert.ok(air.h.run.glideFall < FEEL.maxFallSpeed && air.h.player.vy <= air.h.run.glideFall);
  // Its wind-up counts TIME falling, not height (owner, 24 Oct 2026).
  air.step(); air.step();
  assert.equal(air.st().spin, 2, 'two steps falling, two steps of wind-up');
  air.h.run.moveInput = 0; air.h.player.onGround = true;
  air.step();
  assert.equal(air.st().mode, 'roll');
  const x0 = air.h.player.x;
  for (let i = 0; i < 70; i++) air.step();
  assert.ok(air.h.player.x < x0, 'the boulder rolled left');

  // The spin-up: a longer fall after the press rolls further, with less
  // extra for each step past a full jump + midair jump.
  const L3 = ladderAt('granite_form', 3);
  const d = (n) => Wpn.spinUp(n, 1, L3).d;
  assert.ok(d(0) < d(6) && d(6) < d(13) && d(13) < d(26), 'more steps falling, more roll');
  assert.ok(d(26) - d(13) < d(13) - d(0), 'diminishing past the statue\'s fall from a full jump + midair jump');
  assert.equal(Math.sign(Wpn.spinUp(10, -1, L3).v), -1);

  // Lv6: a jump breaks the form (the scene lets the jump through); Lv3 does not offer it.
  assert.ok(!h.run.jumpBreaks, 'no jump cancel at Lv3');
  const six = run(6);
  six.h.player.onGround = false; six.step();
  assert.equal(six.st().mode, 'slam');
  assert.ok(six.h.run.jumpBreaks);
  six.h.run.jumpBreak = true; six.step();
  assert.equal(six.st().mode, null, 'the jump broke the form');
  assert.equal(six.h.bullets.length, 0, 'no shards before Lv10');
  // After a jump out of it he must land, then wait out the cooldown.
  const cd = ladderAt('granite_form', 6).cooldown;
  assert.ok(cd > ladderAt('granite_form', 6).groundIdle, 'a cooldown longer than the wait to harden');
  const sixAgain = run(6);
  sixAgain.h.player.onGround = false; sixAgain.step();
  sixAgain.h.run.jumpBreak = true; sixAgain.step();
  for (let i = 0; i < cd + 5; i++) sixAgain.step();
  assert.equal(sixAgain.st().mode, null, 'no statue again in the air before landing, even after the cooldown');
  sixAgain.h.player.onGround = true;
  for (let i = 0; i < ladderAt('granite_form', 6).groundIdle + 5; i++) sixAgain.step();
  assert.equal(sixAgain.st().mode, 'stone', 'once landed it hardens again');
  // The cooldown: any form's end holds off the next one for `cooldown` steps.
  six.h.player.onGround = true;
  for (let i = 0; i < cd - 5; i++) six.step();
  assert.equal(six.st().mode, null, 'no statue during the cooldown');
  for (let i = 0; i < 10 + ladderAt('granite_form', 6).groundIdle; i++) six.step();
  assert.equal(six.st().mode, 'stone', 'after the cooldown it hardens again');

  // Lv10: a direction wakes the statue as Rocker, who walks at half speed and
  // stays Rocker; the jump that breaks the form throws shards all round.
  const ten = run(10);
  ten.h.run.inputActive = false;
  for (let i = 0; i < 100; i++) ten.step();
  assert.equal(ten.st().mode, 'stone');
  ten.h.run.moveInput = 1; ten.step();
  assert.equal(ten.st().mode, 'walk');
  assert.equal(ten.h.run.moveScale, 0.5);
  ten.h.run.moveInput = 0;
  for (let i = 0; i < 20; i++) ten.step();
  assert.equal(ten.st().mode, 'walk', 'still Rocker after letting go');
  assert.equal(ten.st().pic, 'rocker');
  ten.h.run.jumpBreak = true; ten.step();
  assert.equal(ten.st().mode, null);
  const shards = ten.h.bullets.filter((b) => b.stone);
  assert.ok(shards.length >= 5, 'shards all round');
  assert.ok(shards.some((b) => b.vx > 0) && shards.some((b) => b.vx < 0) && shards.some((b) => b.vy < 0) && shards.some((b) => b.vy > 0));

  // Lv1: a direction during the slam does nothing.
  const one = run(1);
  one.h.player.onGround = false; one.step();
  one.h.run.moveInput = 1; one.step();
  assert.equal(one.st().boulder, false);

  // A hit knocks a stone loose; it falls to the floor and settles.
  h.run.stoneHit = true; step();
  assert.equal(st().stones.length, 1);
  for (let i = 0; i < 120; i++) step();
  const s = st().stones[0];
  assert.equal(s.y + 8, FLOOR, 'it came to rest on the floor');
  // Struck from its left, it goes right and is used up on the enemy it meets:
  // along the ground before Lv6, flying from Lv6.
  const strike = (r, s) => {
    r.h.bullets.push({ x: s.x - 1, y: s.y + 4, vx: 3, vy: 0, radius: 2, life: 60, enemy: false });
    r.h.enemies.length = 0;
    const target = { x: s.x + 40, y: s.y - 2, w: 12, h: 12, hp: 999, vy: 0, kbVx: 0, status: {} };
    r.h.enemies.push(target);
    r.step();
    return target;
  };
  const target = strike({ h, step }, s);
  assert.ok(!st().stones[0].flying && st().stones[0].vx > 0, 'below Lv6 it is knocked along the ground');
  for (let i = 0; i < 30; i++) step();
  assert.ok(h.hits.some((x) => x.e === target), 'the stone hit the enemy');
  assert.equal(st().stones.length, 0, 'and crumbled');

  const lv6 = run(6);
  lv6.h.run.stoneHit = true; lv6.step();
  for (let i = 0; i < 120; i++) lv6.step();
  const t6 = strike(lv6, lv6.st().stones[0]);
  assert.ok(lv6.st().stones[0].flying && lv6.st().stones[0].vx > 0, 'from Lv6 it flies away from the side it was struck');
  for (let i = 0; i < 30; i++) lv6.step();
  assert.ok(lv6.h.hits.some((x) => x.e === t6), 'the flying stone hit the enemy');
});

/**
 * THE PSI ORB (owner, 31 Oct 2026): it locks an incoming shot or a minion, and
 * at ANY level it lifts the nearest training bag in Strike Man's room.
 */
test('the Psi Orb catches shots, locks minions, and lifts a training bag at Lv1', () => {
  let h = harness('psi_orb', 1);
  h.enemies.length = 0;
  const shot = { x: 140, y: FLOOR - 14, vx: -1, vy: 0, life: 200, enemy: true, radius: 3 };
  h.bullets.push(shot);
  for (let i = 0; i < 60; i++) { h.run.frame++; Wpn.stepWeapons(h.ctx, ['psi_orb']); shot.x += shot.vx; }
  assert.ok(shot.life <= 0, 'the orb never caught the shot');

  h = harness('psi_orb', 1);
  const minion = h.enemies[0];
  for (let i = 0; i < 60; i++) { h.run.frame++; Wpn.stepWeapons(h.ctx, ['psi_orb']); }
  assert.ok(h.enemies.some((e) => Attr.isHeld(e.status)), 'no minion was locked');
  void minion;

  h = harness('psi_orb', 1);
  h.enemies.length = 0;
  h.enemies.push({ x: 300, y: FLOOR - 44, w: 38, h: 44, hp: 50, isBoss: true, status: {}, fs: null });
  const bag = { kind: 'bag', mode: 'swing', psiTarget: true, x: 250, y: 60, w: 14, h: 40 };
  h.ctx.arena.hazards = [bag];
  for (let i = 0; i < 200 && bag.mode === 'swing'; i++) { h.run.frame++; Wpn.stepWeapons(h.ctx, ['psi_orb']); }
  assert.equal(bag.mode, 'psi', 'the orb never lifted the bag');
});

test('the Psi Orb throws what it holds back only from Lv6 and Lv10', () => {
  assert.ok(!ladderAt('psi_orb', 3).throwShots && !ladderAt('psi_orb', 6).throwEnemies);
  assert.ok(ladderAt('psi_orb', 6).throwShots && ladderAt('psi_orb', 10).throwEnemies);
  assert.ok(ladderAt('psi_orb', 6).orbs > ladderAt('psi_orb', 1).orbs);
});

test('the Lv10 gauntlet lunge stops short of a spike bed or a pit (bug, build 1210)', () => {
  // The real check in GameScene: floor under x, and no spike within 2px.
  const spike = { x: 150, w: 16 };
  for (const hazard of ['spike', 'pit']) {
    const h = harness('strike_gauntlet', 10);
    h.enemies.length = 0;
    h.ctx.safeGround = (x) => (hazard === 'pit' ? x < 150 : !(x >= spike.x - 2 && x <= spike.x + spike.w + 2));
    Wpn.fireActive(h.ctx, 'strike_gauntlet', 999);   // a long press: the finisher
    for (let i = 0; i < 120; i++) Wpn.stepWeapons(h.ctx, ['strike_gauntlet']);
    const front = h.player.x + 18;                   // his hitbox's leading edge
    assert.ok(front > 120, `${hazard}: the lunge never moved (front ${front})`);
    assert.ok(front < 150, `${hazard}: the lunge reached it (front ${front})`);
  }
});

test('the Gale Vortex gives one puff a fall at Lv1 and three from Lv3', () => {
  assert.equal(ladderAt('gale_vortex', 1).puffs, 1);
  assert.equal(ladderAt('gale_vortex', 2).puffs, 1);
  assert.equal(ladderAt('gale_vortex', 3).puffs, 3);
  assert.equal(ladderAt('gale_vortex', 10).puffs, 3);
});

test('the run upgrades reach a special weapon: cooldown, speed, size and echoes', () => {
  const plain = harness('blaze_wheel', 1);
  Wpn.fireActive(plain.ctx, 'blaze_wheel', 1);
  const h = harness('blaze_wheel', 1);
  Object.assign(h.run, { cdMult: 0.5, projSpeedMult: 1.2, bulletSizeMult: 1.5, extraShots: 2 });
  Wpn.fireActive(h.ctx, 'blaze_wheel', 1);
  const [a, b] = [plain.bullets[0], h.bullets[0]];
  assert.equal(h.bullets.length, 3 * plain.bullets.length, 'two echoes');
  assert.ok(Math.abs(b.vx - a.vx * 1.2) < 1e-9 && b.vy === a.vy, 'a lob only goes faster across');
  assert.equal(b.radius, a.radius * 1.5);
  assert.notEqual(h.bullets[1].roll, b.roll, 'each echo rolls on its own');
  assert.equal(h.run.wstate.blaze_wheel.cool,
    Math.round(plain.run.wstate.blaze_wheel.cool * 0.5));
});

test('a melee blow echoes on the same enemy with Duplicator, and Quick Charge shortens the jab chain', () => {
  const h = harness('strike_gauntlet', 3);
  Object.assign(h.run, { extraShots: 1, cdMult: 0.6 });
  h.enemies[0].x = h.player.x + 16;   // in reach of a jab
  Wpn.fireActive(h.ctx, 'strike_gauntlet', 1);
  const first = h.hits.length;
  assert.ok(first > 0, 'the jab lands');
  for (let i = 0; i < 8; i++) { Wpn.coolWeapons(h.run.wstate); Wpn.stepWeapons(h.ctx, ['strike_gauntlet']); }
  assert.equal(h.hits.length, first * 2, 'each struck enemy is hit once more');
  assert.equal(h.hits[first].e, h.hits[0].e);
  // Lv3's chain of 3 becomes 2 at 0.6: the second jab is the one that knocks back.
  for (let i = 0; i < 20; i++) Wpn.stepWeapons(h.ctx, ['strike_gauntlet']);
  Wpn.fireActive(h.ctx, 'strike_gauntlet', 1);
  assert.ok(h.hits.at(-1).opts.knockback > 0);
});
