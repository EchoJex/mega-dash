/**
 * ELEMENTAL ATTRIBUTES — the status layer shared by bosses, arenas and (later)
 * player special weapons.
 *
 * Each attribute has a TERRAIN form and a CHARACTER form, and the pair is the
 * unit of design: Hot / Burn, Soaked / Wet, Corrosive / Poisoned, Electrified /
 * Stunned. Terrain forms live on the arena; character forms live on an actor.
 *
 * FLINCH AND KNOCKBACK ARE NOT ATTRIBUTES. They are basic hitbox interaction,
 * present on every hit regardless of element. Do not model them here — Hot
 * *causes* flinch and knockback because it is a hit, not because flinch is a
 * status.
 *
 * Constrict and freeze are deliberately the SAME behaviour with a different
 * tint: both mean "the target cannot act for N frames" and differ only in the
 * colour that flashes, which is why they share HELD below.
 *
 * STUN IS NO LONGER ONE OF THEM. The tracker now defines it as a stacking
 * SLOW — 15% off the player's movement and attack speed per stack, 30% off an
 * enemy's, multiplied against whatever speed is left — not as a hold. A slow
 * that stacks and a hold that does not are different mechanics, so stun gets
 * its own branch and CLAUDE.md's older "stun, constrict and freeze already do"
 * line no longer covers it.
 *
 * WHO IS IMMUNE TO WHAT is decided by `source`, not by the attribute. The player
 * is immune to Hot it created itself (Blaze Wheel) but not to Hot the arena
 * created. One field, checked at the point of contact.
 */

import { FEEL } from '../config/feel.js';

/** Every attribute the design defines. `form` is the tracker's own wording. */
export const ATTR = {
  hot:       { form: 'terrain',   tint: 0xDE1018, label: 'HOT' },
  burn:      { form: 'character', tint: 0xDE1018, label: 'BURN' },
  wet:       { form: 'both',      tint: 0x105ABD, label: 'WET' },
  poisoned:  { form: 'character', tint: 0xAD29D6, label: 'POISON' },
  /**
   * THE THREE SLOWS ARE ONE MECHANIC IN THREE COLOURS.
   *
   * The tracker now says Constrict and Freeze are "functionally the same as
   * stun", differing only by "elementally correct color hue". They used to be
   * the "cannot act" pair against Stun's slow, and that is a real reversal: a
   * hold takes the player's turn away, a slow taxes it. Three attributes that
   * behave identically and read differently is the design, and it is why the
   * only per-attribute data left here is the tint.
   *
   * `stacks` is what makes them multiplicative and resettable — see
   * applyStatus and speedMult, which now walk every stacking status rather
   * than reading `stun` by name.
   */
  stun:      { form: 'character', tint: 0xF7D629, label: 'STUN', stacks: true },
  // Not 'HELD' any more: it no longer holds anything, and a label that says it
  // does is the kind of thing a future reader trusts over the code.
  constrict: { form: 'character', tint: 0x29AD18, label: 'BOUND', stacks: true },
  freeze:    { form: 'character', tint: 0x9CEFE7, label: 'FROZEN', stacks: true },
  // NOT AN ELEMENTAL ATTRIBUTE, and deliberately not in the tracker's list.
  // The Sinister Stare's aggro pause is "loses track of you for a beat", which is
  // mechanically a hold and nothing else — it reuses the hold machinery so every
  // consumer already honours it.
  //
  // It flashes a FAINT DARK shimmer rather than a colour: an enemy that simply
  // stopped was indistinguishable from an enemy that happened not to be moving,
  // which made the cloak's best effect invisible. `flash` keeps it well under
  // every elemental tint, so a paused enemy reads as shadowed rather than as
  // afflicted with something.
  stareHold: { form: 'character', tint: 0x292942, label: '', held: true, flash: 0.4 },
  // NOT ELEMENTAL EITHER: the Psi Orb's lock, a plain hold in its purple.
  psiLock: { form: 'character', tint: 0x9C4AFF, label: '', held: true, flash: 0.6 },
};

/** How strongly an attribute washes over the actor it is on. 1 is the default. */
const flashOf = (id) => ATTR[id]?.flash ?? 1;

/**
 * THE STACK CEILING, and why an unbounded stack is a softlock.
 *
 * Stun is multiplicative per stack, so N stacks is 0.85^N of your speed — and
 * it is re-applied by things that fire on a timer, like Volt Man's floor panels
 * and his conductors. Stand in the wrong place for a few seconds and the
 * exponent reaches the twenties, where the multiplier is effectively zero and
 * the weapon cooldown it divides becomes minutes long. That is the reported
 * "stun prevents the player from shooting ever again".
 *
 * Eight stacks is 0.27 of normal speed — punishing, survivable, and the point
 * past which more stacks were only ever adding an outage.
 */
const STUN_MAX_STACKS = 8;

/** Statuses that stop an actor acting. */
export const isHeld = (bag) => Object.keys(bag || {})
  .some((k) => ATTR[k]?.held && bag[k].t > 0);

// ── Character statuses ────────────────────────────────────────────────

export const makeStatus = () => ({});

/**
 * Apply (or refresh) a character status.
 *
 * Statuses do NOT stack with themselves — a second application resets the
 * duration instead of adding a second instance. That is the tracker's rule for
 * Hot and Burn and it generalises: stacking would make a rapid-fire weapon
 * silently many times stronger than its damage numbers say.
 *
 * STUN IS THE ONE EXCEPTION, because the tracker asks for it explicitly:
 * re-applying adds a stack and resets the clock, and each stack multiplies what
 * is LEFT of the target's speed rather than subtracting from the original.
 * That shape approaches zero without reaching it, which sounds self-limiting and
 * is not: a source that re-applies on a timer drives the exponent up until the
 * multiplier is indistinguishable from zero. See STUN_MAX_STACKS.
 *
 * `opts.step` is the per-stack multiplier, and it is passed in rather than read
 * from FEEL here because the same attribute hits the player at 15% and an enemy
 * at 30%. The applier knows who it is hitting; this function does not.
 */
/**
 * Refresh the container fields that everything OUTSIDE this file reads —
 * `t`, `tMax` and `stacks` — from the live stack list.
 *
 * `t`/`tMax` come from the stack with the most time left, so `hasStatus`,
 * `statusFrac` and the HUD tint keep working unchanged: "how afflicted am I"
 * is answered by the affliction that will outlast the others.
 */
/** Ticket dispenser for callers that do not name a source — see applyStatus. */
let nextAnonSrc = 0;

function resync(s) {
  s.list = s.list.filter((k) => k.t > 0);
  let best = null;
  for (const k of s.list) if (!best || k.t > best.t) best = k;
  s.t = best ? best.t : 0;
  s.tMax = best ? best.tMax : 0;
  s.stacks = s.list.length;
  return s;
}

/**
 * A bag that holds a burn longer than the burn it was given. Thorn Man's: "If
 * boss gets burned from player weapon or contact with Hot surfaces, it ...
 * stays with burn status for 2x normal burn duration" (his arena furniture
 * field). A Symbol, so the loops over a bag's statuses never see it.
 */
export const BURN_SCALE = Symbol('burnScale');

export function applyStatus(bag, id, frames, opts = {}) {
  const def = ATTR[id];
  if (!def) return bag;
  if (id === 'burn' && bag[BURN_SCALE]) frames = Math.round(frames * bag[BURN_SCALE]);
  const cur = bag[id];

  if (def.stacks) {
    /**
     * EVERY STACK HAS ITS OWN CLOCK, AND A SOURCE MAY ONLY HOLD ONE.
     *
     * This used to be a single shared timer plus a count, and both halves
     * failed under a source that re-applies every frame — Volt Man's linger
     * panel and Thorn Man's ground cover both do. The count climbed to four
     * digits (its EFFECT was clamped, so it never showed), and far worse, `t`
     * was reset to full on every one of those frames, so the status could not
     * begin expiring until contact ended. Standing on a live panel meant a stun
     * that started counting down only once you stepped off it.
     *
     * `src` is what makes the second half work: while a source's own stack is
     * still alive it applies nothing at all — no new stack, and NO refresh of
     * the one it already owns. Contact duration therefore cannot extend or
     * deepen anything, however many frames two objects overlap. A different
     * source stacks normally, which is what stacking is for.
     *
     * NAMING A SOURCE IS OPT-IN, AND THAT IS DELIBERATE. A discrete hit — a
     * shot landing, a melee connecting — SHOULD stack every time, because two
     * shots are two separate applications and the whole point of stacking is
     * that they add up. Only a CONTINUOUS emitter needs deduping, and only it
     * knows a stable name for itself.
     *
     * So an unnamed caller gets a fresh anonymous source each call and stacks
     * exactly as before; passing `src` is what opts into "one stack at a time
     * from me". That keeps every un-migrated call site behaving identically and
     * confines the change to the appliers that actually run every frame.
     */
    const src = opts.src ?? (nextAnonSrc += 1);
    const s = cur?.list ? cur : { list: [], accum: cur?.accum || 0 };
    s.list = s.list.filter((k) => k.t > 0);
    if (!s.list.some((k) => k.src === src)) {
      s.list.push({ t: frames, tMax: frames, step: opts.step ?? 1, src });
    }
    bag[id] = resync(s);
    return bag;
  }

  if (cur && cur.t > frames) { cur.tMax = Math.max(cur.tMax, frames); return bag; }
  bag[id] = { t: frames, tMax: frames, accum: cur?.accum || 0 };
  return bag;
}

export const hasStatus = (bag, id) => !!(bag && bag[id] && bag[id].t > 0);

/**
 * Wipe every status. Immunity is expressed as a CONTINUOUS CLEAR rather than as
 * a flag consulted at application time, because statuses arrive from a dozen
 * places — patches, contact, projectiles, hazards — and a flag would have to be
 * checked correctly at every one of them. Clearing once a frame cannot be
 * forgotten by a future caller, and it degrades to a single wasted object walk
 * when nothing is applied.
 */
export function clearStatus(bag) {
  if (!bag) return;
  for (const id of Object.keys(bag)) delete bag[id];
}

/**
 * Advance every status one frame and return whole points of damage accrued.
 *
 * Burn is "very mild damage very rapidly, rapidly diminishing" — so it is a
 * fractional per-frame rate scaled by how much of the status is left, banked
 * until it crosses a whole point. Doing it as a periodic 1-damage tick instead
 * would make it lumpy and would not diminish smoothly.
 */
export function stepStatus(bag, out) {
  let damage = 0;
  for (const id of Object.keys(bag)) {
    const s = bag[id];
    // A stacking status ages each stack on its own clock and drops them
    // individually, so a long stack outlives a short one instead of the whole
    // affliction sharing one timer.
    if (s.list) {
      for (const k of s.list) k.t--;
      resync(s);
      if (s.list.length === 0) { delete bag[id]; continue; }
      continue;
    }
    if (s.t <= 0) { delete bag[id]; continue; }
    s.t--;
    const frac = s.t / s.tMax;
    if (id === 'burn') {
      s.accum += (FEEL.burnDps / 60) * frac;
      if (s.accum >= 1 && out) out.element = 'Fire';
    } else if (id === 'poisoned') {
      /**
       * DISCRETE TICKS, not a rate. "Small damage in discrete 3 second
       * intervals for 9 seconds" is three hits you can count, and it does NOT
       * diminish with remaining duration the way Burn does — the third tick
       * hurts exactly as much as the first. Counted UP from application so the
       * first tick lands three seconds in rather than instantly.
       */
      s.tick = (s.tick || 0) + 1;
      if (s.tick >= FEEL.poisonTickFrames) {
        s.tick = 0;
        damage += FEEL.poisonTickDamage;
        // `out.element` says which status dealt this step's damage, for a
        // weakness death. Burn is Fire, Poisoned is Poison.
        if (out) out.element = 'Poison';
      }
    }
    if (s.accum >= 1) { const n = Math.floor(s.accum); s.accum -= n; damage += n; }
  }
  return damage;
}

/**
 * Take `cut` (0-1) off a whole-number amount of damage, banking the fraction
 * on the run under `key`. Energy is whole pips and most hits are 1, so rounding
 * each hit on its own would make a cut do nothing; banking it means that a 25%
 * cut on 1-energy hits makes every fourth one cost nothing.
 */
export function cutDamage(run, key, amount, cut) {
  if (!(cut > 0)) return amount;
  run[key] = (run[key] || 0) + amount * cut;
  const saved = Math.min(amount, Math.floor(run[key]));
  run[key] -= saved;
  return amount - saved;
}

/**
 * What one step's damage over time costs the player, after ENV. SHIELD: cut by
 * `dotReduce`, and from rank 1 (`dotSafe`) it never takes the last point.
 */
export function dotDamage(run, dot) {
  const n = cutDamage(run, 'dotBank', dot, run.dotReduce);
  return run.dotSafe ? Math.min(n, Math.max(0, run.hp - 1)) : n;
}

/**
 * The tint to flash on an afflicted actor and how hard to flash it.
 *
 * ONE FUNCTION RETURNING BOTH, because the two answers have to come from the
 * same winner. Returning the colour from one call and the strength from another
 * lets them disagree the moment two statuses are live at once, and the bug that
 * produces — a faint attribute washed at a fierce attribute's strength — is
 * almost impossible to spot by looking.
 *
 * Strongest remaining fraction wins. A status with no tint has nothing to say
 * visually and cannot take the slot from one that does.
 */
export function statusFlash(bag) {
  let best = null, bestFrac = 0, alpha = 1;
  for (const id of Object.keys(bag || {})) {
    const tint = ATTR[id]?.tint;
    if (tint == null) continue;
    const f = bag[id].t / bag[id].tMax;
    if (f > bestFrac) { bestFrac = f; best = tint; alpha = flashOf(id); }
  }
  return { tint: best, alpha };
}

/**
 * How strongly to flash the tint, 0-1. Stun deepens with every stack, per the
 * tracker's "faint yellow hue that becomes more intense with each additional
 * stack" — so the number of stacks is readable without a HUD counter.
 */
export function statusIntensity(bag) {
  let most = 0;
  for (const id of Object.keys(bag || {})) {
    if (!ATTR[id]?.stacks) continue;
    const s = bag[id];
    if (s && s.t > 0) most = Math.max(most, s.stacks);
  }
  return most ? Math.min(1, 0.45 + 0.18 * most) : 1;
}

/**
 * Movement and attack speed multiplier from Stun. 1 when unstunned.
 *
 * Multiplicative in the number of stacks, which is the tracker's wording:
 * each stack takes its cut of the speed that is LEFT, not of the original.
 */
export function speedMult(bag) {
  let mult = 1;
  for (const id of Object.keys(bag || {})) {
    if (!ATTR[id]?.stacks) continue;
    const s = bag[id];
    if (!s || s.t <= 0) continue;
    // Each live stack takes its own cut, capped at STUN_MAX_STACKS. Applied per
    // stack rather than as one exponent because stacks now carry their own
    // `step` — the same attribute hits the player at 15% and an enemy at 30%,
    // and a bag could in principle hold both.
    let n = 0;
    for (const k of (s.list || [])) {
      if (k.t <= 0) continue;
      if (++n > STUN_MAX_STACKS) break;
      // A caller that did not name a step gets the player's 15%, which is the
      // gentler of the two and therefore the safe default to guess wrong with.
      mult *= k.step ?? FEEL.stunPlayerStep;
    }
  }
  return mult;
}

/** Wet reduces contact friction; nothing else changes how the player moves. */
export const frictionMult = (bag) =>
  hasStatus(bag, 'wet') ? FEEL.wetFrictionMult : 1;

// ── Terrain attributes ────────────────────────────────────────────────

/**
 * A patch of attributed ground. `source` decides who it can hurt: the player is
 * immune to its own Hot, so Blaze Wheel can leave a trail you can stand in.
 */
/** Terrain attributes last five seconds unless reapplied or the design says otherwise. */
export const TERRAIN_FRAMES = 300;

export function makePatch(id, x, y, w, h, frames = TERRAIN_FRAMES, source = 'boss') {
  return { id, x, y, w, h, t: frames, tMax: frames, source, tick: 0 };
}

/**
 * A patch laid down BY something, ON the surface it landed on.
 *
 * THE MARK IS AS LONG AS THE OUTLINE OF THE THING THAT MADE IT, by the owner's `terrain width`
 * field (1 Dec 2026, "circumference, not diameter") and their answers of 8 Dec 2026: "i meant total
 * perimeter length, which for a fireball would be circumfrence, but for say a hypothetical sloshy
 * water balloon would be total perimeter", and "for more complex polygons, count the number of
 * contiguous visible pixels on the perimeter of the largest singular piece of the art". It replaced
 * "as wide as the source", the fix for marks that once felt too big; the field now says otherwise,
 * and the field wins.
 *
 * One place, so every mark-maker measures the same way: `cx` is the source's centre and `outline`
 * its outline length, from ballOutline (a round shot), boxOutline (a block) or artOutline (a drawn
 * picture). The mark is centred under the source and sits 3px into the surface, so it reads as
 * scorched ground rather than a floating bar.
 */
const PATCH_H = 4;
export const ballOutline = (r) => Math.round(2 * Math.PI * r);
export const boxOutline = (w, h) => 2 * (w + h);

/**
 * The outline of a drawn picture: the visible pixels round the edge of its largest single piece.
 * `rows` is the picture as strings, any character but '.' or ' ' visible. A piece is pixels that
 * touch, corners included; an edge pixel has a see-through (or off-picture) side neighbour.
 */
export function artOutline(rows) {
  const on = (x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && !'. '.includes(rows[y][x]);
  const seen = new Set();
  let best = 0, bestEdge = 0;
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    if (!on(x, y) || seen.has(`${x},${y}`)) continue;
    let size = 0, edge = 0;
    const todo = [[x, y]];
    seen.add(`${x},${y}`);
    while (todo.length) {
      const [px, py] = todo.pop();
      size++;
      if (!on(px - 1, py) || !on(px + 1, py) || !on(px, py - 1) || !on(px, py + 1)) edge++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const k = `${px + dx},${py + dy}`;
        if (on(px + dx, py + dy) && !seen.has(k)) { seen.add(k); todo.push([px + dx, py + dy]); }
      }
    }
    if (size > best) { best = size; bestEdge = edge; }
  }
  return bestEdge;
}

export function surfacePatch(id, cx, outline, surfaceY, frames = TERRAIN_FRAMES, source = 'boss') {
  const w = Math.max(2, Math.round(outline));
  return makePatch(id, Math.round(cx - w / 2), surfaceY - 3, w, PATCH_H, frames, source);
}

/**
 * PUTTING OUT HOT (the Fire boss's `arena` field: "Wet cancels out Hot, sand from the quake hammer
 * cancels out Hot"). A Hot patch that a Wet patch overlaps, or that a resting grain of the Quake
 * Hammer's sand lies on, is gone. Nothing lays Wet yet, so that half is tested with a stand-in.
 */
export function douseHot(patches, sand = []) {
  for (let i = patches.length - 1; i >= 0; i--) {
    const p = patches[i];
    if (p.id !== 'hot') continue;
    const wet = patches.some((q) => q.id === 'wet' && q.x < p.x + p.w && q.x + q.w > p.x && q.y < p.y + p.h && q.y + q.h > p.y);
    const sanded = sand.some((g) => g.y >= g.gy && g.x >= p.x && g.x <= p.x + p.w && Math.abs(g.gy - p.y) <= 6);
    if (wet || sanded) patches.splice(i, 1);
  }
}

export function stepPatches(list) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if (p.tick > 0) p.tick--;
    if (p.permanent) continue;          // lava pools last the whole fight
    if (--p.t <= 0) list.splice(i, 1);
  }
}

/**
 * How much of a new patch must sit on an existing one to count as the SAME
 * ground being re-heated rather than new ground catching fire.
 *
 * This ratio is the whole fix for a real bug. Merging on ANY overlap meant a
 * bouncing fireball welded its entire trail into one patch and reset that whole
 * strip's clock on every bounce — so the ground it touched first stayed at full
 * heat until the fireball was gone, and only then began to cool. Hot appeared to
 * last far longer than its duration, and the duration itself looked broken.
 *
 * Requiring substantial overlap means each bounce point ages on its own clock
 * and the trail cools from the back forward, which is what "applies Hot for a
 * scalable time" actually means.
 */
const MERGE_RATIO = 0.6;

/**
 * Add a terrain patch, refreshing an existing one only when it is genuinely the
 * same ground. Re-application resets the duration and never stacks, per the
 * tracker's rule for Hot and Burn.
 */
export function addPatch(list, patch) {
  for (const p of list) {
    if (p.id !== patch.id || p.source !== patch.source) continue;
    if (Math.abs(p.y - patch.y) >= 4) continue;
    const overlap = Math.min(p.x + p.w, patch.x + patch.w) - Math.max(p.x, patch.x);
    if (overlap < patch.w * MERGE_RATIO) continue;   // adjacent ground, not the same
    // Refresh in place. The span deliberately does NOT grow: growing is what let
    // one patch swallow a whole trail and made its lifetime unbounded.
    p.t = Math.max(p.t, patch.t);
    p.tMax = Math.max(p.tMax, patch.tMax);
    return p;
  }
  list.push(patch);
  return patch;
}

/**
 * The strongest patch touching `box` that can actually affect `victim`, or null.
 * Returns the patch so the caller can read its remaining fraction — Hot scales
 * its damage, flinch and knockback down as it cools.
 */
export function patchAt(list, box, victim = 'player') {
  let best = null;
  for (const p of list) {
    if (p.source === victim) continue;                    // immune to your own
    if (box.x + box.w <= p.x || box.x >= p.x + p.w) continue;
    if (box.y + box.h <= p.y || box.y >= p.y + p.h) continue;
    if (!best || patchFrac(p) > patchFrac(best)) best = p;
  }
  return best;
}

/** How much of a patch is left, 1 -> 0. A permanent pool never weakens. */
export const patchFrac = (p) => (p.permanent ? 1 : p.t / p.tMax);

/** Blend a patch's tint toward transparent as it subsides, for drawing. */
export const patchAlpha = (p, peak = 0.55) => peak * patchFrac(p);

/**
 * ── Burn's smoke trail ──────────────────────────────────────────────────
 *
 * "Smoke trails behind the character" is the one part of the Burn field that is
 * neither damage nor tint, and a tint alone could not carry it: the hue says
 * how much burn is LEFT, and the trail says the character is moving while on
 * fire. The two answer different questions, which is why both exist.
 *
 * A TRAIL NEEDS HISTORY, so unlike Thorn Man's embers this cannot be derived
 * from the actor's current position — a puff computed from where the actor IS
 * would travel with them and read as an attached cloud rather than as something
 * left behind. So there is a ring buffer, and it is the only state here.
 *
 * ONE FIXED-SIZE POOL, ALLOCATED ONCE, SHARED BY EVERY BURNING ACTOR. Puffs are
 * pure decoration with no owner and no collision, so nothing needs to know
 * whose they were; the oldest is overwritten when the ring wraps. That keeps a
 * room full of burning minions costing exactly what one burning player costs,
 * and it never allocates during a fight.
 */
const SMOKE_MAX = 64;
const SMOKE_LIFE = 42;
const SMOKE_EVERY = 6;
const smoke = Array.from({ length: SMOKE_MAX }, () => ({ t: 0, x: 0, y: 0, seed: 0 }));
let smokeHead = 0;
let smokeClock = 0;

/** Age every live puff. Once per sim step, before the emitters run. */
export function stepSmoke() {
  smokeClock++;
  for (const p of smoke) if (p.t > 0) p.t--;
}

/**
 * Emit for one burning actor, on a cadence.
 *
 * THE PHASE COMES FROM THE ACTOR'S OWN X so two burning actors do not puff on
 * the same frame — in lockstep they read as one effect stuttering rather than
 * as two things on fire.
 */
export function trailSmoke(bag, x, y) {
  if (!hasStatus(bag, 'burn')) return;
  if ((smokeClock + (Math.round(x) & 7)) % SMOKE_EVERY) return;
  const p = smoke[smokeHead];
  smokeHead = (smokeHead + 1) % SMOKE_MAX;
  p.t = SMOKE_LIFE;
  p.x = x;
  p.y = y;
  // Seeded once, at birth, so a puff drifts one consistent way for its whole
  // life instead of jittering every frame.
  p.seed = smokeHead * 13 + (Math.round(x) & 15);
}

/** Every live puff, rising and thinning. Drawn behind the actors. */
export function drawSmoke(g, sx = 0, sy = 0) {
  for (const p of smoke) {
    if (p.t <= 0) continue;
    const age = 1 - p.t / SMOKE_LIFE;
    // Rises and spreads as it ages, and drifts to one side by its own seed.
    const drift = ((p.seed % 5) - 2) * 0.6;
    const px = Math.round(p.x + sx + drift * age * 6);
    const py = Math.round(p.y + sy - age * 14);
    const size = age < 0.5 ? 1 : 2;
    // Pale at birth, darker and fainter as it thins out into the room.
    g.fillStyle(age < 0.35 ? 0x9C9CA5 : 0x5A636B, 0.5 * (1 - age));
    g.fillRect(px, py, size, size);
  }
}

/** Drop every puff. A warp or a new run must not trail smoke from the last one. */
export function clearSmoke() {
  for (const p of smoke) p.t = 0;
}
