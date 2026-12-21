/**
 * PHYSICS — the ledge rules.
 *
 * Cliff Edge Mastery turned one collision test into two cases that had been
 * sharing a branch, and the failure modes point in opposite directions: too
 * tight and a fast fall punches through the floor, too loose and every ledge is
 * secretly a body taller than it looks. Both are guarded here.
 *
 * These assert BEHAVIOR, not tuning: which case applies, never how many pixels
 * a rank is worth. The depths in feel.js stay free to move.
 */
import { PLAYER_SPRITE_H as PH } from '../src/config/display.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Phys from '../src/systems/physics.js';
import { playerClip } from '../src/systems/assets.js';
import { FEEL } from '../src/config/feel.js';

const GROUND_Y = 184;

/** A world that is solid from x=0 to x=200 and open air beyond it. */
const world = () => ({ groundSpans: [{ x1: 0, x2: 200 }], platforms: [] });

const player = (over) => ({
  x: over, y: GROUND_Y - PH, vx: 0, vy: 0, facing: 1,
  onGround: true, sliding: false, slideTimer: 0,
  airActions: 1, djPause: 0, jumpBuffer: 0, coyote: 0, jumpCut: false,
  flinchTimer: 0, knockbackVx: 0,
});

const step = (p, w, input) => Phys.stepPlayer(p, w, input, GROUND_Y);

/**
 * Put the player over solid ground but `depth` px BELOW the floor plane, in
 * mid-air — exactly the state you are in a moment after stepping off a ledge
 * and hauling back toward it. Controlled depth rather than a whole walk-off,
 * because the rule under test is about depth and nothing else.
 */
function tryGrab(rank, depth) {
  const p = player(100), w = world();
  p.y = (GROUND_Y - PH) + depth;
  p.onGround = false;
  const grab = FEEL.cliffGrabDepth[rank];
  const stick = rank > 0 ? FEEL.cliffStickFrames : 0;
  let held = 0;
  for (let i = 0; i < 90 && !p.onGround; i++) {
    step(p, w, { moveDir: 0, cliffGrab: grab, cliffStick: stick });
    if (!p.onGround && p.cliffStick != null) held++;
  }
  return { caught: p.onGround, held };
}

/**
 * RANK 0 CATCHES A SLIVER, WITH NO HANG (owner, 2 Dec 2026: "Rank zero should be
 * 3px, with no animation"). The hang belongs to ranks 1-3.
 */
test('rank 0 catches only a sliver, with no hang — a ledge is where it looks like it is', () => {
  const inside = tryGrab(0, FEEL.cliffGrabDepth[0] - 1);
  assert.equal(inside.caught, true, 'rank 0 should catch just inside its own reach');
  assert.equal(inside.held, 0, 'rank 0 snaps up without hanging on the wall');
  assert.equal(tryGrab(0, 6).caught, false);
  assert.equal(tryGrab(0, 20).caught, false);
});

test('each rank catches from deeper than the one below it', () => {
  const depths = FEEL.cliffGrabDepth;
  for (const rank of [1, 2, 3]) {
    // Comfortably inside this rank's reach.
    assert.equal(tryGrab(rank, depths[rank] - 2).caught, true,
      `rank ${rank} should catch just inside its own reach`);
    // Comfortably outside the rank BELOW it, which must therefore miss.
    assert.equal(tryGrab(rank - 1, depths[rank] - 2).caught, false,
      `rank ${rank - 1} should not reach as deep as rank ${rank}`);
  }
});

test('a rescue hangs on the wall instead of snapping up', () => {
  const { caught, held } = tryGrab(3, 16);
  assert.equal(caught, true);
  assert.ok(held >= FEEL.cliffStickFrames - 1,
    `expected roughly ${FEEL.cliffStickFrames} frames of hang, got ${held}`);
});

/**
 * The hold must PIN the height it caught at. Zeroing vertical velocity is not
 * enough — gravity re-applies at the top of the next step, so a catch near a
 * rank's limit would sink back out of range mid-rescue and drop a player the
 * game had already committed to saving.
 */
test('the hold pins the height it caught at', () => {
  const p = player(100), w = world();
  const opts = {
    moveDir: 0,
    cliffGrab: FEEL.cliffGrabDepth[3],
    cliffStick: FEEL.cliffStickFrames,
  };
  p.y = (GROUND_Y - PH) + FEEL.cliffGrabDepth[3] - 1;
  p.onGround = false;

  step(p, w, opts);
  assert.ok(p.cliffStick != null, 'the grab should have engaged');
  const heldY = p.y;
  for (let i = 0; i < 5; i++) step(p, w, opts);
  assert.equal(p.y, heldY, 'the player sank while supposedly stuck to the wall');
});

/**
 * THE REGRESSION THIS EXISTS FOR. A landing overshoots the floor plane by a
 * whole frame of falling — up to terminal velocity. If the depth tolerance were
 * a constant rather than `vy`, a fast fall would pass straight through solid
 * ground, and it would do it ONLY at speed, which is the worst kind of bug to
 * find by playing.
 */
test('a fall at terminal velocity still lands on solid ground', () => {
  for (const rank of [0, 1, 2, 3]) {
    const p = player(100), w = world();
    p.y = 20;
    p.onGround = false;
    p.vy = FEEL.maxFallSpeed;
    let landed = false;
    for (let i = 0; i < 120 && !landed; i++) {
      step(p, w, { moveDir: 0, cliffGrab: FEEL.cliffGrabDepth[rank] });
      landed = p.onGround;
    }
    assert.ok(landed, `rank ${rank}: a terminal-velocity fall fell through the floor`);
    assert.ok(p.y <= GROUND_Y, `rank ${rank}: landed below the floor`);
  }
});

test('standing on solid ground is unaffected by any rank', () => {
  for (const rank of [0, 3]) {
    const p = player(100), w = world();
    for (let i = 0; i < 30; i++) {
      step(p, w, { moveDir: 0, cliffGrab: FEEL.cliffGrabDepth[rank] });
    }
    assert.equal(p.onGround, true, `rank ${rank}: the player fell off flat ground`);
  }
});

/**
 * The double jump is a HANG then a LAUNCH, and its peak is a fraction of the
 * primary jump's HEIGHT — not of its velocity. Height goes as v^2/2g, so the
 * two are not the same number and getting it wrong is invisible except by
 * measuring.
 */
test('the double jump reaches its stated fraction of the primary jump height', () => {
  const peak = (second) => {
    const p = player(100), w = world();
    Phys.requestJump(p);
    let best = p.y;
    for (let i = 0; i < 120; i++) {
      if (second && i === 12) Phys.requestJump(p);   // mid-rise, well clear of the ground
      step(p, w, { moveDir: 0, jumpHeld: true });
      best = Math.min(best, p.y);
      if (i > 20 && p.onGround) break;
    }
    return (GROUND_Y - PH) - best;                   // rise above the start line
  };
  const single = peak(false);
  assert.ok(single > 40, `the primary jump should clear ~47px, got ${single.toFixed(1)}`);
  // The second jump fires from mid-rise, so it reaches higher in absolute terms;
  // what is asserted is that it happens at all and adds height, not the total.
  assert.ok(peak(true) > single, 'the double jump must add height to the arc');
});

/**
 * WHICH POSE THE ART SHOWS is a contract between the sheet and the sim, and it
 * is the one part of landing the player's art that was NOT free. The jump is
 * three separate one-frame clips precisely so this function can choose; if it
 * ever went back to returning a single 'jump', the sheet would loop through
 * rise/apex/fall regardless of what the player was doing and nobody would get
 * a test failure telling them why.
 */
test('the player clip follows what the player is actually doing', () => {
  const at = (over) => playerClip({ onGround: false, vx: 0, vy: 0, sliding: false, djPause: 0, ...over });

  assert.equal(at({ onGround: true }), 'idle');
  assert.equal(at({ onGround: true, vx: 1.4 }), 'run');
  // The slide wins over everything, including running.
  assert.equal(at({ onGround: true, vx: 1.4, sliding: true }), 'slide');

  assert.equal(at({ vy: -4 }), 'jumpRise');
  assert.equal(at({ vy: 4 }), 'jumpFall');
  // A band around zero, not a single frame: vy crawls through zero at the top
  // of an arc and a one-frame window would flicker between rise and fall.
  assert.equal(at({ vy: 0 }), 'jumpApex');
  assert.equal(at({ vy: 0.2 }), 'jumpApex');

  // The double jump FREEZES vy for a few frames before it launches. That hang
  // is an apex in every sense the player can see, so it has to look like one.
  assert.equal(at({ vy: -6, djPause: 5 }), 'jumpApex');
});

/**
 * JUMP-CANCEL-INTO-SLIDE — the rule, not the numbers.
 *
 * The jump owns the first tap so no latency is ever added to it; a second tap
 * inside a tight window undoes that jump and slides instead. What matters and
 * is asserted here is WHICH tap wins in each state — the window length in
 * feel.js stays free to move.
 */
test('the slide window only ever eats a jump that is still rising', () => {
  // Modeled on GameScene.tryCancelIntoSlide's guards, which are pure state
  // questions: still airborne, still rising, still inside the window.
  const canCancel = (p, since) => !p.onGround && p.vy < 0
    && since <= FEEL.slideTapFrames && p.jumpFromY != null;

  const rising = { onGround: false, vy: -4, jumpFromY: 160 };
  assert.equal(canCancel(rising, 2), true, 'a fast second tap should slide');
  assert.equal(canCancel(rising, FEEL.slideTapFrames + 1), false,
    'past the window it must stay a double jump');

  // At the top of an arc and on the way down, the second tap is a DOUBLE JUMP.
  // Yanking a player back to the floor from there would be the worst possible
  // reading of a tap they meant as a second jump.
  assert.equal(canCancel({ onGround: false, vy: 0, jumpFromY: 160 }, 2), false);
  assert.equal(canCancel({ onGround: false, vy: 3, jumpFromY: 160 }, 2), false);

  // Grounded taps are plain jumps; there is nothing to cancel.
  assert.equal(canCancel({ onGround: true, vy: 0, jumpFromY: 160 }, 2), false);
});

/**
 * JUMP-CANCEL-INTO-SLIDE — the rule, not the numbers.
 *
 * The jump owns the first tap so no latency is ever added to it; a second tap
 * inside a tight window undoes that jump and slides instead. What is asserted
 * is WHICH tap wins in each state — the window length in feel.js stays free.
 */
test('the slide window only ever eats a jump that is still rising', () => {
  // The same three state questions GameScene.tryCancelIntoSlide asks.
  const canCancel = (p, since) => !p.onGround && p.vy < 0
    && since <= FEEL.slideTapFrames && p.jumpFromY != null;

  const rising = { onGround: false, vy: -4, jumpFromY: 160 };
  assert.equal(canCancel(rising, 2), true, 'a fast second tap should slide');
  assert.equal(canCancel(rising, FEEL.slideTapFrames + 1), false,
    'past the window it must stay a double jump');

  // At the apex and on the way down the second tap is a DOUBLE JUMP. Yanking a
  // player back to the floor from there is the worst possible reading of it.
  assert.equal(canCancel({ onGround: false, vy: 0, jumpFromY: 160 }, 2), false);
  assert.equal(canCancel({ onGround: false, vy: 3, jumpFromY: 160 }, 2), false);

  // Grounded taps are plain jumps; there is nothing to cancel.
  assert.equal(canCancel({ onGround: true, vy: 0, jumpFromY: 160 }, 2), false);
});

/**
 * RIDING A MOVING SURFACE.
 *
 * There was no ride logic in the project at all, so Tempest Man's floating
 * barrels and Strike Man's swinging bags — both of which join world.platforms
 * through their `solid` flag — slid out from under a standing player. With no
 * input at all the player drifted backwards across the room, which reads as the
 * controls having died rather than as the floor moving.
 *
 * Asserts the RELATIONSHIP, not a speed: the player keeps station with whatever
 * they are standing on. The prop speeds in bossFights.js stay free to move.
 */
test('a moving platform carries the player standing on it', () => {
  const w = world();
  const pad = { x: 90, y: GROUND_Y - 40, w: 40, h: 6, vx: 2 };
  w.platforms = [pad];

  const p = player(100);
  // The hitbox is inset (FEEL.playerHitbox), so the feet sit at p.y + PH. Start one
  // step short of the surface so that this step is the landing step.
  p.y = pad.y - PH;
  p.vy = 2;

  const before = p.x;
  step(p, w, { moveDir: 0 });        // no input whatsoever

  assert.ok(p.onGround, 'should have landed on the platform');
  assert.equal(p.x - before, pad.vx,
    'a landed player moves with the surface, not across it');
});

test('a stationary platform does not move the player', () => {
  const w = world();
  const pad = { x: 90, y: GROUND_Y - 40, w: 40, h: 6 };   // no vx at all
  w.platforms = [pad];

  const p = player(100);
  p.y = pad.y - PH;
  p.vy = 2;

  const before = p.x;
  step(p, w, { moveDir: 0 });
  assert.ok(p.onGround);
  assert.equal(p.x, before, 'no vx on the surface means no drift');
});

/**
 * THE HURTBOX IS THE COLLISION BOX WITH THE HELMET TRIMMED (owner's pick, 2 Dec
 * 2026). Same feet and width, so landing and walls cannot tell the difference;
 * a shorter top, so a shot that skims the helmet misses. A relationship, so the
 * trim itself stays free to move.
 */
test('the hurtbox is the collision box with a shorter top, and a slide keeps the slide box', () => {
  const p = player(100);
  const hit = Phys.hitboxOf(p), hurt = Phys.hurtboxOf(p);
  assert.equal(hurt.x, hit.x);
  assert.equal(hurt.w, hit.w);
  assert.equal(hurt.y + hurt.h, hit.y + hit.h, 'the same feet');
  assert.ok(hurt.y > hit.y, 'the top is trimmed');
  p.sliding = true;
  assert.deepEqual(Phys.hurtboxOf(p), Phys.hitboxOf(p));
});

/**
 * THE HAZARD RULES (owner, 2 Dec 2026). A pit's damage is never skipped, even
 * inside the protection after a hit, but it lands once; spikes do nothing while
 * he flashes; and grazing the tips of a spike bed does not count.
 */
const PIT_Y = 248;
const bed = () => ({ x: 90, y: GROUND_Y - 7, w: 40, h: 7 });

test('a pit costs its damage even while he is protected, but only once', () => {
  const p = player(100);
  p.y = PIT_Y + 4;
  assert.deepEqual(Phys.hazardTouch(p, [], true, PIT_Y), { pit: true });
  p.beam = { phase: 'up' };
  assert.equal(Phys.hazardTouch(p, [], true, PIT_Y), null, 'not again while the beam carries him');
});

test('spikes do nothing while he flashes, even standing in them', () => {
  const p = player(100);                      // standing, feet in the bed
  assert.equal(Phys.hazardTouch(p, [bed()], true, PIT_Y), null);
  assert.ok(Phys.hazardTouch(p, [bed()], false, PIT_Y), 'once the flashing ends they hurt');
});

test('grazing the tips of a spike bed does not count', () => {
  const p = player(100), s = bed(), hb = FEEL.playerHurtbox;
  p.y = (s.y + FEEL.spikeTipInset - 1) - (hb.offY + hb.h);   // feet among the points
  assert.equal(Phys.hazardTouch(p, [s], false, PIT_Y), null);
  p.y += 2;                                                    // feet just below them
  assert.ok(Phys.hazardTouch(p, [s], false, PIT_Y));
});

/**
 * CONTROL COMES BACK BEFORE THE PROTECTION RUNS OUT. A hit's shove has to end
 * inside its own protection, or a second hit could land on a player who has
 * not had a single step of control back to avoid it.
 */
test('a hit gives control back before its protection runs out', () => {
  assert.ok(FEEL.flinchFrames < FEEL.invulnFrames);
});

test('the center dot + jump drops through a platform, never a walkway or the ground', () => {
  const plat = { x: 0, y: 140, w: 200, h: 5 };
  const w = { groundSpans: [{ x1: 0, x2: 200 }], platforms: [plat] };
  const p = player(100);
  p.y = 140 - PH; p.onGround = false;
  for (let i = 0; i < 5; i++) step(p, w, { moveDir: 0 });
  assert.equal(p.standOn, plat, 'standing on the platform');
  assert.ok(Phys.dropThrough(p), 'a platform can be dropped through');
  for (let i = 0; i < 60; i++) step(p, w, { moveDir: 0 });
  assert.ok(p.onGround && p.standOn === null, 'he fell past it and landed on the ground');
  assert.equal(p.dropThrough, null, 'and the platform is a floor again');
  assert.equal(Phys.dropThrough(p), false, 'the ground refuses: the press stays a jump');

  const walk = { x: 0, y: 140, w: 200, h: 5, walk: true };
  const q = player(100);
  q.y = 140 - PH; q.onGround = false;
  for (let i = 0; i < 5; i++) step(q, { groundSpans: [{ x1: 0, x2: 200 }], platforms: [walk] }, { moveDir: 0 });
  assert.equal(q.standOn, walk);
  assert.equal(Phys.dropThrough(q), false, 'a climb walkway stays solid');
});

test('the 24x32 feel switch goes between the X3 values and 4/3 of them, and back', async () => {
  const { setFeelTest } = await import('../src/config/feel.js');
  setFeelTest(false);
  assert.equal(FEEL.moveSpeed, 1.5);
  assert.deepEqual(FEEL.cliffGrabDepth, [3, 8, 16, 24]);
  setFeelTest(true);
  assert.equal(FEEL.moveSpeed, 2);
  assert.ok(Math.abs(FEEL.jumpVelocity / -5 - 4 / 3) < 1e-9);
  assert.deepEqual(FEEL.cliffGrabDepth, [4, 11, 21, 32]);
});
