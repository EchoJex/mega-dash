/**
 * BOSS FIGHTS — the two concurrent danger sources, per boss, per layer.
 *
 * Every boss runs TWO loops at once and they are ALWAYS layer-synced: a layer-2
 * boss uses layer-2 hazards *and* layer-2 attacks. See CLAUDE.md; this is not a
 * detail to collapse into one system.
 *
 *   attack[n]  the boss's own state machine — what it personally does to you
 *   hazard[n]  the ambient ARENA loop — runs on its own regardless of the boss
 *
 * Each layer is `{ step(ctx) }`, called EVERY frame rather than on a timer, so a
 * boss can patrol, telegraph, and fire in sequence. Per-boss state lives on
 * `boss.fs` (attack) and `boss.hs` (hazard).
 *
 * ctx = { boss, player, playerBox, layer, shoot, bounds, arena, shake, hurt,
 *         status, patch, floorY }
 *   bounds  the walkable span — the sealed arena's inner walls during a fight,
 *           the camera view otherwise. Never read the camera directly.
 *   arena   the sealed room and its furniture, or null outside one. A hazard
 *           that needs geometry must bail out when this is null.
 *   hurt    (sourceX, damage) -> applies a real hit: flinch, knockback, i-frames
 *   status  (id, frames) -> a character attribute on the player
 *   patch   (id, x, y, w, h, frames, opts) -> a terrain attribute on the arena
 *
 *   hurt    (sourceX, damage) -> applies a real hit: flinch, knockback, i-frames
 *   shove   (dx, dy) -> moves the player with no hit and no i-frames
 *   blockAt (x, y, r) -> destroys player shots in a radius
 *   flash   (frames, at) -> a whole-room light flash, `at` 0-1 across the width
 *
 * SOURCE OF TRUTH: design/TRACKER.md. Build only from fields the owner has
 * marked `[draft]` — never from `[wip]`. A `null` layer here means the tracker
 * has not defined that layer; inventing content would mean designing blind.
 */

import { PLAYER_SPRITE_H as PH } from '../config/display.js';
import { FEEL } from '../config/feel.js';
/**
 * ONE BEAT OF VOLT MAN'S ROOM (two seconds) — and it is the ARENA's number,
 * not this file's. `makeArena` derives `arena.beat` from it, so a second copy
 * here would let his sweep stop landing on the speaker pulses. One-way —
 * arena.js must never import THIS file.
 */
import { BEAT_LEN as BEAT, wallSpikeRows, WALL_SPIKE_R } from './arena.js';
import { clipOf, areaAt, pointAt, hitAt, clipLen } from './frame-data.js';
import { TSUNAMI, tsunamiFrame } from './tsunami.js';
import { zigStart, zigStep } from './zigzag.js';
import { hitRects, KIND } from './shapes.js';
/** One second, for durations that are real seconds rather than beats. */
const SEC = 60;

const rnd = (a, b) => a + Math.random() * (b - a);

/** Unit vector from a source toward the player's center. */
function aimAt(sx, sy, px, py) {
  const dx = px - sx, dy = py - sy;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

// ── PROTO MK0 (id `proto`) — Typeless ────────────────────────────────
// "Moves back and forth on the stage, occasionally stopping to fire..."
// L1  a 3-bullet spread with mild auto-aim
// L2  either that spread, OR a 5-bullet string with aim LOCKED to where the
//     player was when the first bullet left
// L3  either a SET OF TWO spreads, OR a 5-bullet string that tracks
//     continuously instead of locking
//
// The string is five bullets at every layer and the layer-3 set is two, not
// three: an earlier reading had 3 volleys and a random 5-10 string, which was
// harder than the tracker asks for and made layer 3 a different attack rather
// than a sharper one.
const CORE = {
  speed: 0.55,
  windupFrames: 26,      // the stop-and-telegraph before firing
  spreadArc: 0.42,       // radians between the 3 spread bullets
  spreadSpeed: 1.9,
  stringSpeed: 2.6,
  stringGap: 7,          // frames between bullets in a string
  restFrames: [70, 130], // patrol time between attacks
  homing: 0.012,         // "mild" auto-aim
};

/**
 * PROTO MK0'S SHOTS ARE THE BUNKER'S WARNING RED, WITH A DARK RIM — his own and
 * his turrets' alike. They used to be his gray and a lighter gray, and once his
 * room became a gray bunker they vanished into its walls (the owner, playing on
 * the phone, 5 Oct 2026). Red is the color that room keeps for warnings, and
 * the rim is the art direction's outline on anything that can touch you.
 */
const CORE_SHOT = { color: '#FF4A31', rim: '#080810', core: '#FFBDAD' };

function coreShot(ctx, vx, vy, homing) {
  const b = ctx.boss;
  ctx.shoot({
    x: b.x + b.w / 2, y: b.y + b.h * 0.45,
    vx, vy, radius: 2.5, damage: 1,
    ...CORE_SHOT, shape: 'bolt', homing,
  });
  ctx.sfx('laser', { pitch: 0.8 });
}

function coreAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, p = ctx.player;
    const fs = b.fs || (b.fs = { mode: 'patrol', t: rnd(...CORE.restFrames), dir: -1 });
    const pcx = p.x + 12, pcy = p.y + PH / 2;

    switch (fs.mode) {
      case 'patrol': {
        b.x += fs.dir * CORE.speed;
        if (b.x <= ctx.bounds.x0) { b.x = ctx.bounds.x0; fs.dir = 1; }
        if (b.x + b.w >= ctx.bounds.x1) { b.x = ctx.bounds.x1 - b.w; fs.dir = -1; }
        if (--fs.t <= 0) {
          fs.mode = 'windup';
          fs.t = warnFor(ctx, CORE.windupFrames);
          // L1 only ever spreads; L2/L3 choose between the two patterns.
          fs.pattern = layer === 1 || Math.random() < 0.5 ? 'spread' : 'string';
        }
        break;
      }

      case 'windup': {                       // stopped, telegraphing
        if (--fs.t > 0) break;
        if (fs.pattern === 'spread') {
          fs.mode = 'spread';
          fs.volleys = layer >= 3 ? 2 : 1;   // L3 fires "a set of 2"
          fs.t = 0;
        } else {
          fs.mode = 'string';
          fs.shots = 5;                      // "a string of 5 bullets" at every layer
          fs.t = 0;
          // L2 locks aim at the player's position as the first bullet leaves;
          // L3 keeps tracking, so it re-aims every shot.
          fs.lock = layer >= 3 ? null : aimAt(b.x + b.w / 2, b.y + b.h * 0.45, pcx, pcy);
        }
        break;
      }

      case 'spread': {
        if (--fs.t > 0) break;
        const a = aimAt(b.x + b.w / 2, b.y + b.h * 0.45, pcx, pcy);
        const base = Math.atan2(a.y, a.x);
        for (let i = -1; i <= 1; i++) {
          const th = base + i * CORE.spreadArc;
          coreShot(ctx, Math.cos(th) * CORE.spreadSpeed, Math.sin(th) * CORE.spreadSpeed,
            CORE.homing);
        }
        if (--fs.volleys > 0) { fs.t = 22; break; }   // L3 fires two of these
        fs.mode = 'patrol';
        fs.t = rnd(...CORE.restFrames);
        break;
      }

      case 'string': {
        if (--fs.t > 0) break;
        const a = fs.lock || aimAt(b.x + b.w / 2, b.y + b.h * 0.45, pcx, pcy);
        coreShot(ctx, a.x * CORE.stringSpeed, a.y * CORE.stringSpeed, 0); // no auto-aim
        fs.t = CORE.stringGap;
        if (--fs.shots <= 0) { fs.mode = 'patrol'; fs.t = rnd(...CORE.restFrames); }
        break;
      }
    }
  };
}

// ── PROTO MK0 hazard — ceiling turrets ───────────────────────────────
// "Turrets aim at player to nearest 45 deg, all firing simultaneous short
//  3-bullet bursts of slightly slow bullets; 15s cooldown."
// L2 aims to 22.5 deg with a slightly reduced cooldown, L3 to 11.25 deg with a
// further reduced one. Same number of turrets at every layer — the escalation
// is precision and frequency, not volume.
const CORE_HAZ = {
  snap: { 1: Math.PI / 4, 2: Math.PI / 8, 3: Math.PI / 16 },
  cooldown: { 1: 900, 2: 780, 3: 660 },   // 15s / 13s / 11s
  shots: 3,
  gap: 9,                                  // frames between bullets in a burst
  speed: 1.45,                             // "slightly slow"
};

/** Round an angle to the nearest multiple of `step`. This is the whole hazard. */
const snapAngle = (th, step) => Math.round(th / step) * step;

function coreHazard(layer) {
  return (ctx) => {
    const a = ctx.arena;
    if (!a || !a.turrets.length) return;   // no ceiling to mount on outside an arena
    const hs = ctx.boss.hs || (ctx.boss.hs = { t: 150, left: 0, gap: 0, aim: [] });
    const p = ctx.player;
    const aimOf = (t) => {
      const v = aimAt(t.x + t.w / 2, t.y + t.h, p.x + 12, p.y + PH / 2);
      return snapAngle(Math.atan2(v.y, v.x), CORE_HAZ.snap[layer]);
    };
    // He is down: a burst under way finishes, and no new one is started.
    if (ctx.ending && hs.left <= 0) { a.burstIn = Infinity; return true; }

    /**
     * "VISIBLY TRACK AND AIM" — stamped onto the turrets for the room's art,
     * the way Volt Man's panels carry their own state. Between bursts the
     * barrel follows the player at this layer's snap; during a burst it holds
     * the angle the volley locked, so it points where the bullets go. The
     * countdown is what the alarm light on the ceiling beam spins up on.
     * Pictures only: nothing reads these back.
     */
    a.turrets.forEach((t, i) => { t.aim = hs.left > 0 ? hs.aim[i] : aimOf(t); });
    a.burstIn = hs.left > 0 ? Infinity : hs.t;
    // Where the searchlights point in the 3 seconds before a burst.
    a.target = { x: p.x + 12, y: p.y + PH / 2 };

    if (hs.left > 0) {
      if (--hs.gap > 0) return;
      hs.gap = CORE_HAZ.gap;
      hs.left--;
      a.turrets.forEach((t, i) => {
        const th = hs.aim[i];
        t.flash = 4;
        ctx.shoot({
          x: t.x + t.w / 2, y: t.y + t.h + 2,
          vx: Math.cos(th) * CORE_HAZ.speed, vy: Math.sin(th) * CORE_HAZ.speed,
          radius: 2, damage: 1, ...CORE_SHOT, shape: 'bolt',
        });
        ctx.sfx('laser', { pitch: 1.2 });
      });
      if (hs.left <= 0) hs.t = CORE_HAZ.cooldown[layer];
      return;
    }

    if (--hs.t > 0) return;
    // Every turret locks its angle at the same instant, so the burst reads as
    // one coordinated volley rather than a stagger.
    hs.aim = a.turrets.map(aimOf);
    hs.left = CORE_HAZ.shots;
    hs.gap = 1;
  };
}

// ── BLAZE MAN — Fire ────────────────────────────────────────────────
// Attack L1: "Launches a 1 very bouncy fireball toward the player that climb up
// walls and leave hot trails everywhere it contacts."
// Attack L2: "2 fireballs, much higher bounce heights ; boss has multiple stem
// angle to choose from."
// Attack L3 (unchanged): "Same as Layer 2", plus the flood.
//
// THE COUNT WENT DOWN AND THE BOUNCE WENT UP, twice over. An earlier revision
// read "a couple" at L1 and this file inferred 2 and 3; the fields now say one
// and two outright. Fewer, bouncier fireballs is a different attack from more,
// flatter ones — one ball ricocheting around the room for a long time is a
// thing you track and move around, three flat ones are a thing you hide from.
//
// L3 shares L2's numbers because its field says "same as Layer 2". Everything
// layer 3 adds is the flood, below.
const BLAZE = {
  count: { 1: 1, 2: 2, 3: 2 },
  // "Very bouncy" at L1, "much higher bounce heights" at L2. Restitution, so
  // 0.95 keeps almost all of the impact speed — that ball is in the room for a
  // long time, which is the point of it.
  bounce: { 1: 0.80, 2: 0.95, 3: 0.95 },
  /**
   * THE STEM ANGLES — the lift added to the aim-at-the-player vector.
   *
   * L1 has ONE, so the single fireball always arrives on the same arc and can
   * be learned. From L2 "the boss has multiple stem angle to choose from" and
   * picks one per volley at random, which is what stops a bounce pattern from
   * being memorized once and answered forever.
   *
   * This replaced a strict high/low alternation. Alternating is still a pattern
   * — the second volley is knowable from the first — and the field asks for a
   * choice, not a cycle.
   */
  stems: {
    1: [-0.30],
    2: [-1.05, -0.80, -0.55, -0.28],
    3: [-1.05, -0.80, -0.55, -0.28],
  },
  // How far apart two balls in one volley sit around the chosen stem.
  fan: 0.22,
  windup: 34,
  rest: { 1: [90, 150], 2: [80, 130], 3: [80, 130] },
  speed: 2.1,
  gravity: 0.17,
  // 1.5 SECONDS on every attack layer, per the owner after playtesting 3s: the
  // trail should read as a rapidly decaying TAIL behind the fireball, obviously
  // temporary, still long enough to see. The arena hazard's Hot is deliberately
  // much longer (FEEL.hotLingerFrames) — a rock scorches the ground, a fireball
  // only brushes it.
  //
  // The trail cools from the moment each patch is laid down, not from when the
  // fireball finally expires — see MERGE_RATIO in systems/attributes.js.
  hotFrames: 90,
  floodFrames: 1200,       // "the lava recedes after 20 seconds"
  floodDepth: 24,          // "about one default player height"
};

/**
 * THE FLOOD'S SAFETY CONTRACT — there is always somewhere to stand.
 *
 * While the lava is up the floor does not exist, so the platforms are the only
 * footing in the room and the fight stops being a fight the moment they are all
 * unusable. A platform is unusable if it has phased out, if it is Hot, or if the
 * boss is standing on it. So for the whole flood:
 *
 *   - nothing phases out
 *   - at least one platform that is NOT the boss's perch is guaranteed cool,
 *     including clearing any Hot a rock already left on it
 *
 * The boss rides his OWN lift during the flood (arena furniture, layer 3 only),
 * so he no longer takes one of the player's three platforms with him — which is
 * what the tracker means by "a small platform that moves up and down just for
 * himself". `perch` is still excluded here in case the lift is missing.
 *
 * The hazard loop keeps dropping rocks through the flood but never above a
 * platform (see blazeHazard), so shelter cannot be taken away a second after it
 * was given while the sky stays a threat.
 */
function keepFootingDuringFlood(ctx, a, perch) {
  for (const pl of a.platforms) { pl.on = true; pl.t = Math.max(pl.t, 120); }

  const guests = a.platforms.filter((pl) => pl !== perch);
  if (!guests.length || guests.some((pl) => pl.hot === 0)) return;

  // Every guest platform is Hot — cool the first one, and clear the terrain
  // attribute sitting on it too, or it would still burn on contact.
  const safe = guests[0];
  safe.hot = 0;
  for (let i = a.patches.length - 1; i >= 0; i--) {
    const p = a.patches[i];
    const overX = p.x < safe.x + safe.w && p.x + p.w > safe.x;
    const overY = Math.abs(p.y - (safe.y - 3)) < 6;
    if (overX && overY) a.patches.splice(i, 1);
  }
}

function blazeAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, p = ctx.player, a = ctx.arena;
    const fs = b.fs || (b.fs = { mode: 'patrol', t: rnd(...BLAZE.rest[layer]), dir: -1 });

    // LAYER 3 ONLY — the flood. The boss claims a platform for itself a few
    // seconds before the shake, so the tell is "he got out of the way", which is
    // the fairest possible warning for a floor-covering attack.
    const midFlood = fs.mode === 'flood' || fs.mode === 'flooded';
    if (layer >= 3 && a && !midFlood && fs.flood == null) fs.flood = 900;
    if (layer >= 3 && a && !midFlood && --fs.flood <= 0) {
      // His own lift, if the room has one. Falling back to a shared platform
      // keeps the layer playable in a room built before the lift existed.
      const perch = a.lift || a.platforms.find((pl) => pl.on) || a.platforms[0];
      if (perch) {
        perch.on = true; perch.t = 1200;             // his perch does not phase out
        fs.mode = 'flood'; fs.t = 210; fs.perch = perch;
      } else { fs.flood = 300; }
    }
    // The glow decays back to nothing whenever a flood is not building, so the
    // ebb only ever means "this is about to happen".
    if (a && !midFlood) a.ebb *= 0.9;

    switch (fs.mode) {
      case 'flood': {
        // Ride up to the perch, then trigger the room.
        const tx = fs.perch.x + fs.perch.w / 2 - b.w / 2;
        b.x += (tx - b.x) * 0.12;
        b.y += (fs.perch.y - b.h - b.y) * 0.12;
        // THE TELL, IN THREE BEATS. He climbs clear of the floor; "the red
        // pixels of the background ebb rapidly"; then the room shakes for a
        // full 2.5 seconds before any lava appears. This attack deletes the
        // floor for twenty seconds, so the warning is proportional to that
        // rather than to a normal volley.
        a.ebb = Math.min(1, (210 - fs.t) / 160) * (0.55 + 0.45 * Math.sin(fs.t * 0.55));
        if (--fs.t === 150) ctx.shake(3, 170);
        if (fs.t <= 0) {
          a.liquid.target = BLAZE.floodDepth;
          a.liquid.hold = BLAZE.floodFrames;
          keepFootingDuringFlood(ctx, a, fs.perch);
          fs.mode = 'flooded';
        }
        break;
      }
      case 'flooded': {
        b.y += (fs.perch.y - b.h - b.y) * 0.12;
        b.x += (fs.perch.x + fs.perch.w / 2 - b.w / 2 - b.x) * 0.12;  // ride the lift
        a.ebb = 0.4 + 0.12 * Math.sin(b.anim * 0.16);
        // Re-asserted every frame: the floor is gone, so the guarantee that one
        // platform stays solid and cool has to hold for the whole twenty
        // seconds, not just at the moment the lava arrives.
        keepFootingDuringFlood(ctx, a, fs.perch);
        if (a.liquid.hold === 0 && a.liquid.h <= 0.6) {
          // "leaving Hot on the ground" once the lava drops away
          // The flood is an ATTACK, so its residue uses the attack's 3s Hot
          // rather than the arena hazard's longer linger.
          ctx.patch('hot', a.x0, a.floorY - 3, a.x1 - a.x0, 4, BLAZE.hotFrames);
          fs.mode = 'patrol'; fs.t = rnd(...BLAZE.rest[layer]); fs.flood = 1200;
        }
        break;
      }

      case 'patrol': {
        b.x += fs.dir * 0.7;
        b.y += ((ctx.floorY - b.h) - b.y) * 0.15;     // settle back to the floor
        if (b.x <= ctx.bounds.x0) { b.x = ctx.bounds.x0; fs.dir = 1; }
        if (b.x + b.w >= ctx.bounds.x1) { b.x = ctx.bounds.x1 - b.w; fs.dir = -1; }
        if (--fs.t <= 0) { fs.mode = 'windup'; fs.t = warnFor(ctx, BLAZE.windup); }
        break;
      }

      case 'windup': {
        if (--fs.t > 0) break;
        const n = BLAZE.count[layer];
        // ONE STEM PER VOLLEY, chosen at random from the layer's set, and the
        // balls fan around it. Choosing per volley rather than per ball keeps
        // a volley reading as one action off one arm.
        const stems = BLAZE.stems[layer];
        const stem = stems[(Math.random() * stems.length) | 0];
        for (let i = 0; i < n; i++) {
          const toP = aimAt(b.x + b.w / 2, b.y + b.h * 0.5, p.x + 12, p.y + PH / 2);
          const base = Math.atan2(toP.y, toP.x);
          const spread = n > 1 ? (i - (n - 1) / 2) * BLAZE.fan : 0;
          const th = base + stem + spread;
          ctx.shoot({
            x: b.x + b.w / 2, y: b.y + b.h * 0.5,
            vx: Math.cos(th) * BLAZE.speed, vy: Math.sin(th) * BLAZE.speed,
            radius: 3, damage: 1, color: b.primary, rim: '#080810', core: '#FFCE00', shape: 'wheel',
            gravity: BLAZE.gravity, bounce: BLAZE.bounce[layer],
            climbs: true, hot: BLAZE.hotFrames, burn: FEEL.burnFrames,
          });
        }
        ctx.sfx('fireball');
        fs.mode = 'patrol';
        fs.t = rnd(...BLAZE.rest[layer]);
        break;
      }
    }
  };
}

/**
 * Hazard: falling flaming rocks that leave Hot where they land. The screen shake
 * is the telegraph.
 *
 * L2 is "slightly more, slightly bigger, slightly faster" than L1, and L3 IS L2 —
 * the arena hazard stops escalating there. The escalation at layer 3 lives in the
 * boss's own attack (the flood), not in the room. There are no lava pits: that
 * was an earlier reading of the design and the owner has since corrected it.
 */
const BLAZE_HAZ = {
  // THE TELEGRAPH IS THE SHAKE, so it has to last long enough to be read as a
  // warning rather than a glitch. Half a second of rumble before rocks start
  // falling is not a warning, it is a surprise with a sound effect attached.
  // ~2 seconds of building quake, with the first rock arriving at `lead`, gives
  // time to look up, pick a spot and commit to it.
  shake: { 1: [1, 130], 2: [2, 150], 3: [2, 150] },
  lead: 96,                                // frames of shake before the first rock
  cycle: { 1: 1200, 2: 900, 3: 900 },      // "every 20 seconds or so"
  rocks: { 1: 6, 2: 9, 3: 9 },             // per cycle — more overall
  // ...but never more than this many in the air at once — five, by the owner's
  // call of 17 Oct 2026. The cap, not the count, keeps the shower readable: a
  // sixth rock waits for a slot instead of filling the sky.
  airborne: 5,
  // Spacing between rocks, tuned to ROUGHLY a third of a rock's flight time, so
  // the cap above is reached just as the first rock lands and the shower reads as
  // a steady staggered stream. Dropping them faster than that only clumps three
  // together and then stalls for a second and a half waiting for a slot.
  drop: { 1: 64, 2: 50, 3: 50 },
  fall: { 1: 0.9, 2: 1.15, 3: 1.15 },
  size: { 1: 12, 2: 15, 3: 15 },           // slightly bigger
};

/**
 * Where the next rock falls — semi-random, by the owner's call of 17 Oct 2026.
 *
 * Anywhere across the room, EXCEPT that a rock may only fall onto a platform
 * while a platform next to it is safe: not Hot now, and no rock above it that
 * will land inside the next three seconds. So there is always somewhere to
 * hop to, which is the old "never all the platforms Hot at once" kept at every
 * moment rather than only during the flood. The column is re-rolled a few
 * times, and the drop waits a frame if the sky is genuinely full.
 */
const SAFE_AHEAD = 180;                  // "won't be Hot in the next 3 seconds"

function rockDropX(a, size) {
  const lo = a.x0 + 8, hi = a.x1 - 8 - size;
  for (let tries = 0; tries < 12; tries++) {
    const x = rnd(lo, hi);
    const pl = a.platforms.find((p) => x + size > p.x - 4 && x < p.x + p.w + 4);
    if (!pl || hasSafeNeighbor(a, pl)) return x;
  }
  return null;
}

function hasSafeNeighbor(a, pl) {
  const row = [...a.platforms].sort((p, q) => p.x - q.x);
  const i = row.indexOf(pl);
  return [row[i - 1], row[i + 1]].some((q) => q && q.on !== false && !q.hot
    && !a.hazards.some((h) => h.kind === 'rock' && h.x + h.w > q.x && h.x < q.x + q.w
      && (q.y - (h.y + h.h)) / h.vy <= SAFE_AHEAD));
}

function blazeHazard(layer) {
  return (ctx) => {
    const a = ctx.arena;
    if (!a) return;
    const hs = ctx.boss.hs || (ctx.boss.hs = { t: 180, left: 0, gap: 0 });

    // "Rocks shall fall, but not from right above the platforms while the lava
    // is up." During the flood the platforms are the only footing left, so a
    // rock landing on one would make it Hot and take away the last safe place
    // to stand — but stopping the shower outright made the flood a rest.
    //
    // Keyed on `target`, not on the visible height: the lava takes ~2s to rise,
    // and a rock released during that climb would still be in the air when the
    // floor vanished underneath it.
    const flooding = !!(a.liquid && (a.liquid.target > 0.5 || a.liquid.h > 0.5));

    // A flood can begin with rocks already in the air. One of those landing on
    // a platform would take away the only footing in the room a second after
    // the floor vanished, so they are culled at the moment the lava starts
    // rising rather than allowed to finish a fall that was fair when it began.
    if (flooding && !hs.wasFlooding) {
      for (let i = a.hazards.length - 1; i >= 0; i--) {
        const r = a.hazards[i];
        if (a.platforms.some((pl) => r.x + r.w > pl.x - 4 && r.x < pl.x + pl.w + 4)) {
          a.hazards.splice(i, 1);
        }
      }
    }
    hs.wasFlooding = flooding;

    /**
     * ROCKS FALL. This is what `vy` on the spawn below was always for, and
     * nothing had ever applied it.
     *
     * stepArenaHazards owns what happens when the player MEETS a hazard and
     * says so explicitly — "Motion is NOT here... a rock falls, a barrel floats
     * and a training bag swings on a rail, those are the hazards' designs".
     * Tempest's floaters and Strike's bags both got their loop; the rock never
     * did, so it spawned at `ceilY - s` and stayed there.
     *
     * Everything downstream then failed quietly rather than loudly. The rock
     * sat at y = -size, hidden behind the ceiling bar, so it was invisible; its
     * bottom edge was 0, so `h.y + h.h >= floorY` never fired and it never
     * crumbled; it carries no `ttl`, and the crumble branch is the only splice,
     * so it never despawned. Three of them then filled `airborne` and the
     * spawner returned early every frame FOREVER — `hs.left` could not drain,
     * so the shower never ran again. Blaze Man's arena hazard was dead about
     * three seconds into every fight, on all three layers, which left him with
     * one danger source where the design calls for two concurrent ones.
     */
    for (const h of a.hazards) if (h.kind === 'rock') h.y += h.vy;

    // He is down: the shower under way finishes and its rocks land, and the
    // lava drains on its own clock with the footing kept until it has gone.
    if (ctx.ending) {
      if (flooding) keepFootingDuringFlood(ctx, a, ctx.boss.fs?.perch);
      if (hs.left <= 0 && !flooding && !a.hazards.some((h) => h.kind === 'rock')) return true;
    }

    // `cycle` is the WHOLE period, so this runs during the shower too. Ticking
    // it only between showers meant the real interval was cycle + however long
    // the rocks took to clear, which stretched the tracker's "every 20 seconds
    // or so" to nearer 27 once the rock count went up.
    if (hs.t > 0) hs.t--;

    if (hs.left > 0) {
      if (--hs.gap > 0) return;
      // Hold the next rock back until one already falling has landed. Retried
      // every frame rather than skipped, so the cycle still delivers all of its
      // rocks — it just paces them by what is on screen instead of by a timer.
      if (a.hazards.length >= BLAZE_HAZ.airborne) { hs.gap = 1; return; }
      const s = BLAZE_HAZ.size[layer];
      const x = rockDropX(a, s);
      // While flooded, a cycle can run out of clear sky. Waiting a frame and
      // retrying is right — the shower should thin out over the platforms, not
      // lose its rocks.
      if (x === null) { hs.gap = 1; return; }
      hs.gap = BLAZE_HAZ.drop[layer];
      hs.left--;
      a.hazards.push({
        kind: 'rock',
        x, y: a.ceilY - s,
        w: s, h: s, vy: BLAZE_HAZ.fall[layer],
        crumbles: true, leaves: 'hot',
        damage: FEEL.hazardDamage, burn: FEEL.burnFrames, diesOnHit: true,
      });
      // Never let the next telegraph start while the last rocks are still up.
      if (hs.left === 0) hs.t = Math.max(hs.t, 150);
      return;
    }

    if (hs.t > 0 || ctx.ending) return;
    const [mag, dur] = BLAZE_HAZ.shake[layer];
    ctx.shake(mag, dur);
    hs.left = BLAZE_HAZ.rocks[layer];
    hs.gap = BLAZE_HAZ.lead;                  // the shake lands well before the rocks
    hs.t = BLAZE_HAZ.cycle[layer];
  };
}

// ── TEMPEST MAN (id `tempest`) — Water ──────────────────────────────
/**
 * L1 "Boss hovers around the stage periodically dropping spike balls that
 *     splash into the water and drift toward the drain. when hovering the jet
 *     fuel level slowly decreases. Once the tank hits empty, immediately
 *     navigate to the nearest wall and perform a controlled propulsive vertical
 *     landing. Then slowly refill the tank bar. Once full short hop ascend to
 *     cruising heights again. Player takes moderate damage from contact with
 *     boss. Jetpack pushes the player in the direction of the water's travel
 *     and blocks player bullets."
 * L2 "Layer 2 does layer 1 stuff, plus sometimes instead of a hop and takeoff,
 *     the boss slightly squats and does a watery dashing charge across the
 *     level then regular again. Any random combination" (owner, 14 Nov 2026)
 * L3 "Same as l1 only instead of a controlled vertical landing on empty, go to
 *     the nearest corner, wait 1.5s then divebomb toward the players horizontal
 *     location at end of 1.5s ready. Divebomb produces a tsunami 3x the bosses
 *     height in both directions on contact with the ground. As the wave
 *     approaches, Player must jump to the waters surface when it gets above
 *     their head, then basically button mash jump to skip on the waters
 *     surface. Failure to stay close to the surface as the wave crashes into
 *     the far wall causes player to be pinned against wall spike balls until
 *     the wave dissipates"
 *
 * THE TANK IS THE FIGHT'S CLOCK. It drains while he is in the air and he has to
 * come down when it is empty, which is the one time he stands still. `b.tank`
 * (1 full, 0 empty) is published for the picture: the bar on his pack, and the
 * red X whenever it is empty (owner, 14 Nov 2026: "Whenever empty").
 *
 * THE JETPACK IS STILL THE WEAPON. Its water shoves the player along its own
 * direction and eats player fire. It points down whenever it is holding him up
 * or setting him down, and behind him when he is traveling.
 *
 * This replaces the Queen B dive pattern all three layers had until the
 * owner's rewrite of 14 Nov 2026.
 */
const TEMPEST = {
  cruiseY: { 1: 0.30, 2: 0.30, 3: 0.26 },   // fraction of the floor height
  drift: { 1: 0.55, 2: 0.9, 3: 1.3 },
  tank: { 1: 900, 2: 780, 3: 660 },         // steps in the air a full tank lasts
  refill: { 1: 300, 2: 240, 3: 200 },       // steps on the floor to fill it again
  drop: { 1: [150, 230], 2: [110, 180], 3: [80, 140] },   // steps between spike balls
  toWall: 1.6,       // how fast he heads for the wall on an empty tank
  landSpeed: 0.8,    // "controlled": slower than anything else he does
  climbSpeed: 1.1,
  dashChance: 0.5,   // L2: how often the squat-and-dash replaces the hop
  dashSpeed: 3.2,
  diveSpeed: 4.5,
  // The tsunami. Its height was "3x the bosses height" (108, three times his
  // 36-tall box); the owner lowered it to 2.5x on the art canvas (16 Nov 2026:
  // "lower the height of the wave ... to 2.5x boss height, significantly slow
  // down the wave travel speed"), so 90 tall at half the old 2.2 a step.
  // Started from scratch on 19 Nov 2026 (systems/tsunami.js): a splash where he
  // lands, then each wave grows as it travels, curls and crashes at its wall. How
  // tall it is comes from the picture showing, so the water you can touch is the
  // water you can see. `w` is the hit area at its front.
  wave: { w: 26, speed: 1.1, linger: 150, surface: 16 },
  contact: 2,        // "moderate damage from contact with boss"
  jetLen: 30,
  jetPush: 0.9,
  jetR: 8,
};

/**
 * The water out of his pack: a short ray pointing `jx, jy`, or the way he is
 * NOT going when no direction is given. `on` false shuts it off (he is on the
 * floor). Sampled at a few points, because the only questions it answers are
 * "is the player in it" and "is a bullet in it". `b.jet` is left on the boss for
 * the renderer so the picture and the push cannot disagree.
 */
function tempestJet(ctx, b, fs, on = true, jx = null, jy = null) {
  const vx = b.x - (fs.px ?? b.x), vy = b.y - (fs.py ?? b.y);
  fs.px = b.x; fs.py = b.y;
  if (!on) { b.jet = { dx: 0, dy: 1, len: 0 }; return; }
  if (jx === null) {
    const m = Math.hypot(vx, vy);
    jx = m < 0.08 ? 0 : -vx / m;
    jy = m < 0.08 ? 1 : -vy / m;
  }
  b.jet = { dx: jx, dy: jy, len: TEMPEST.jetLen };

  const ox = b.x + b.w / 2, oy = b.y + b.h * 0.75;
  const box = ctx.playerBox;
  for (let d = 4; d <= TEMPEST.jetLen; d += 6) {
    const px = ox + jx * d, py = oy + jy * d;
    ctx.blockAt(px, py, TEMPEST.jetR);
    const near = px > box.x - TEMPEST.jetR && px < box.x + box.w + TEMPEST.jetR
      && py > box.y - TEMPEST.jetR && py < box.y + box.h + TEMPEST.jetR;
    // Weaker further down the water, so being clipped by its tip is a nudge
    // and standing in its mouth is a problem.
    if (near) {
      const falloff = 1 - d / (TEMPEST.jetLen + 8);
      ctx.shove(jx * TEMPEST.jetPush * falloff, jy * TEMPEST.jetPush * falloff * 0.6);
    }
  }
}

/**
 * THE TSUNAMI. Each wave is a tall block of water that crosses the room and
 * breaks on the wall. A player inside it is carried along and can jump as often
 * as he likes (`ctx.swim`), which is how he gets up to the surface and skips
 * along it. When the wave reaches the wall, a player still deeper than
 * `wave.surface` below the top is pinned to the wall's spike balls and hit
 * every time his flicker runs out, until the water is gone.
 */
function tempestWaves(ctx) {
  const a = ctx.arena, W = TEMPEST.wave, p = ctx.player, box = ctx.playerBox;
  if (!a) return;
  for (let i = a.hazards.length - 1; i >= 0; i--) {
    const w = a.hazards[i];
    if (w.kind !== 'wave') continue;
    const inside = box.x + box.w > w.x && box.x < w.x + w.w && box.y + box.h > w.y;
    if (w.crash > 0) {
      // Breaking on the wall: the crash picture sinks away over `linger` steps.
      w.h = TSUNAMI.boss.crash[0].h * (w.crash / W.linger); w.y = a.floorY - w.h;
      if (w.pin) {
        ctx.hold(w.pin.x, w.pin.y);
        if (ctx.playerInvuln === 0) ctx.hurt(w.dir > 0 ? ctx.bounds.x1 : ctx.bounds.x0, ctx.hazardDamage);
      }
      if (--w.crash <= 0) a.hazards.splice(i, 1);
      continue;
    }
    w.age = (w.age || 0) + 1;
    w.x += w.dir * W.speed;
    // How far through the long run it is: both waves are timed on the longer of
    // the two runs, so they mirror each other; the shorter one crashes early.
    w.p = Math.min(1, (w.age * W.speed) / w.full);
    w.h = tsunamiFrame(TSUNAMI.boss, w.p, false).f.h; w.y = a.floorY - w.h;
    if (inside) { ctx.swim(); ctx.shove(w.dir * W.speed, 0); }
    const atWall = w.dir > 0 ? w.x + w.w >= ctx.bounds.x1 : w.x <= ctx.bounds.x0;
    if (!atWall) continue;
    w.crash = W.linger;
    if (inside && box.y + box.h - w.y > W.surface) {
      w.pin = { x: w.dir > 0 ? ctx.bounds.x1 - 8 : ctx.bounds.x0 + 8, y: p.y + PH / 2 };
    }
  }
}

/**
 * HIS DRAWING SETS HIS TIMING, the same contract as Strike Man's and Thorn
 * Man's sheets: how long he winds up before a hop (`hop`), how long he squats
 * before a dash (`squat`) and how long he waits in the corner before the
 * divebomb (`tell`, 1.5 seconds as handed to Design) are the lengths of those
 * clips in `design/sprites/boss-tempest-body.sprite`.
 */
const TEMPEST_SHEET = 'boss:tempest:body';
/** The fight's mode, as the clip that shows it. */
const TEMPEST_CLIP = {
  cruise: 'fly', toWall: 'fly', land: 'land', refill: 'refill', hop: 'hop',
  climb: 'climb', squat: 'squat', dash: 'dash', tell: 'tell', dive: 'dive', slam: 'slam',
};

function tempestAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, p = ctx.player, a = ctx.arena;
    const full = TEMPEST.tank[layer];
    let fs = b.fs;
    if (!fs) {
      fs = b.fs = { mode: 'cruise', dir: -1, tank: full, drop: rnd(...TEMPEST.drop[layer]) };
      // He hurts more to touch than the default body-check, because touching
      // him is most of what the fight can do to you.
      b.contactDamage = TEMPEST.contact;
    }
    const cruiseY = ctx.floorY * TEMPEST.cruiseY[layer];
    const floorTop = ctx.floorY - b.h;
    const to = (mode) => { fs.mode = mode; fs.t = 0; };
    const pcx = p.x + 12, bcx = b.x + b.w / 2;
    // Which wall is nearer: -1 the left, 1 the right.
    const nearWall = bcx < (ctx.bounds.x0 + ctx.bounds.x1) / 2 ? -1 : 1;
    let jet = [true, null, null];          // on, and its direction (null: the way he is not going)
    fs.t = (fs.t || 0) + 1;

    switch (fs.mode) {
      case 'cruise': {
        b.x += fs.dir * TEMPEST.drift[layer];
        b.y += (cruiseY - b.y) * 0.06 + Math.sin(b.anim * 0.05) * 0.35;
        if (b.x <= ctx.bounds.x0) { b.x = ctx.bounds.x0; fs.dir = 1; }
        if (b.x + b.w >= ctx.bounds.x1) { b.x = ctx.bounds.x1 - b.w; fs.dir = -1; }
        // "periodically dropping spike balls that splash into the water and
        // drift toward the drain" — the room's own floaters carry them from here.
        if (a && --fs.drop <= 0) {
          fs.drop = rnd(...TEMPEST.drop[layer]);
          a.hazards.push({
            kind: 'spikeball', x: bcx - 6, y: b.y + b.h, w: 12, h: 12,
            damage: 2, popsOnBall: true, spin: 0,
          });
        }
        if (--fs.tank <= 0) { fs.tank = 0; fs.dir = nearWall; to('toWall'); }
        break;
      }

      // Empty: "immediately navigate to the nearest wall" (L3: the nearest corner).
      case 'toWall': {
        b.x += fs.dir * TEMPEST.toWall;
        b.y += (cruiseY - b.y) * 0.1;
        const at = fs.dir < 0 ? b.x <= ctx.bounds.x0 : b.x + b.w >= ctx.bounds.x1;
        if (at) {
          b.x = fs.dir < 0 ? ctx.bounds.x0 : ctx.bounds.x1 - b.w;
          to(layer >= 3 ? 'tell' : 'land');
        }
        break;
      }

      // "a controlled propulsive vertical landing": straight down, slowly, on his jets.
      case 'land': {
        jet = [true, 0, 1];
        b.y = Math.min(floorTop, b.y + TEMPEST.landSpeed);
        if (b.y >= floorTop) { to('refill'); ctx.sfx('splash', { pitch: 0.8 }); }
        break;
      }

      // "Then slowly refill the tank bar." The one time he stands still.
      case 'refill': {
        jet = [false];
        b.y = floorTop;
        fs.tank = Math.min(full, fs.tank + full / TEMPEST.refill[layer]);
        if (fs.tank >= full) to(layer === 2 && Math.random() < TEMPEST.dashChance ? 'squat' : 'hop');
        break;
      }

      // "Once full short hop ascend to cruising heights again": the wind-up
      // is his drawn `hop`, then he climbs.
      case 'hop': {
        jet = [true, 0, 1];
        if (fs.t >= clipOf(TEMPEST_SHEET, 'hop').total) { to('climb'); ctx.sfx('splash', { pitch: 1.5, dur: 0.6 }); }
        break;
      }
      case 'climb': {
        jet = [true, 0, 1];
        b.y = Math.max(cruiseY, b.y - TEMPEST.climbSpeed);
        if (b.y <= cruiseY) { fs.dir = -nearWall; fs.drop = rnd(...TEMPEST.drop[layer]); to('cruise'); }
        break;
      }

      // L2: "the boss slightly squats and does a watery dashing charge across
      // the level then regular again".
      case 'squat': {
        jet = [false];
        fs.dir = -nearWall;
        if (fs.t >= clipLen(clipOf(TEMPEST_SHEET, 'squat'), b)) { to('dash'); ctx.sfx('splash', { pitch: 1.2 }); }
        break;
      }
      case 'dash': {
        b.x += fs.dir * TEMPEST.dashSpeed;
        const at = fs.dir < 0 ? b.x <= ctx.bounds.x0 : b.x + b.w >= ctx.bounds.x1;
        if (at) { b.x = fs.dir < 0 ? ctx.bounds.x0 : ctx.bounds.x1 - b.w; to('hop'); }
        break;
      }

      // L3: "wait 1.5s then divebomb toward the players horizontal location at
      // end of 1.5s". The wait is his drawn `tell`; he hangs on his jets and
      // watches the player.
      case 'tell': {
        jet = [true, 0, 1];
        b.facing = pcx > bcx ? 1 : -1;
        if (fs.t < clipLen(clipOf(TEMPEST_SHEET, 'tell'), b)) break;
        fs.tx = Math.max(ctx.bounds.x0, Math.min(ctx.bounds.x1 - b.w, pcx - b.w / 2));
        fs.dir = fs.tx + b.w / 2 >= bcx ? 1 : -1;
        to('dive');
        break;
      }
      case 'dive': {
        const dx = fs.tx - b.x, dy = floorTop - b.y, m = Math.hypot(dx, dy);
        if (m > TEMPEST.diveSpeed) { b.x += (dx / m) * TEMPEST.diveSpeed; b.y += (dy / m) * TEMPEST.diveSpeed; break; }
        b.x = fs.tx; b.y = floorTop;
        // "Divebomb produces a tsunami 3x the bosses height in both directions
        // on contact with the ground."
        if (a) {
          const cx = b.x + b.w / 2, full = Math.max(cx - ctx.bounds.x0, ctx.bounds.x1 - cx), h0 = TSUNAMI.boss.rise[0].h;
          for (const dir of [-1, 1]) {
            a.hazards.push({
              kind: 'wave', dir, w: TEMPEST.wave.w, h: h0, age: 0, p: 0, full, x0: cx,
              x: cx - TEMPEST.wave.w / 2, y: ctx.floorY - h0, crash: 0,
            });
          }
        }
        ctx.shake(3, 24);
        to('slam');
        ctx.sfx('splash', { pitch: 0.55, dur: 2.5 });
        break;
      }

      // The landing: his drawn `slam` (divebomb 01, picked 15 Nov 2026), then he refills.
      case 'slam': {
        jet = [false];
        b.y = floorTop;
        if (fs.t >= clipOf(TEMPEST_SHEET, 'slam').total) to('refill');
        break;
      }
    }

    tempestWaves(ctx);
    tempestJet(ctx, b, fs, ...jet);
    if (fs.mode !== 'tell') b.facing = fs.dir;
    // For the picture: how full the tank is, 1 to 0. Empty shows the red X.
    b.tank = fs.tank / full;
    const wind = fs.mode === 'squat' || fs.mode === 'tell';
    playClip(b, TEMPEST_CLIP[fs.mode], false, wind ? slowFor(ctx, clipOf(TEMPEST_SHEET, TEMPEST_CLIP[fs.mode]).total) : null);
    b.clipT++;
  };
}

/**
 * TEMPEST MAN's hazard — the room itself, running all three layers.
 *
 * Constant at every layer: heavy rain pushing you along its own direction,
 * steel pipes in the upper corners pouring a cascade down the walls, knee-deep
 * floor water with a current dragging inward, and a grate-covered central drain
 * with a spike ball sitting on it. The wading penalty on jumps lives in
 * GameScene, because it is a property of the water rather than of this loop.
 *
 * What each layer adds:
 *   L1  rain straight down; occasional barrels float out of the pipes. They are
 *       footing and they are shootable, so they are the one thing in the room
 *       that is on your side — until they reach the ball and break open.
 *   L2  rain cycles between three directions on a fixed beat, each change
 *       telegraphed by a lightning bolt and a screen flash; barrels still come.
 *   L3  the direction changes hold for a random stretch of at least three
 *       seconds with only a brief die-down between them; the pipes send nothing
 *       and "Both walls are now lined with spike balls", which hurt like spikes
 *       (owner, 14 Nov 2026). The spike balls in the water are the boss's own,
 *       dropped by his attack at every layer.
 */
const TEMPEST_HAZ = {
  rainPush: 0.055,
  currentGround: 0.09,
  currentAir: 0.03,
  cycle: 300,                 // L2's fixed beat between direction changes
  l3Hold: [200, 460],         // L3: random, and never under three seconds
  l3Lull: 40,                 // the "limited die down" between L3 changes
  dirs: [[0, 1], [-0.6, 1], [0.6, 1]],
  spawn: { 1: 330, 2: 260, 3: 190 },
  // What floats out of the pipes. Weighted by repetition, which keeps the mix
  // in one readable line: L2 is mostly barrels with the occasional ball.
  drops: {
    1: ['barrel'],
    2: ['barrel'],
    3: [],
  },
  floatSpeed: 1.3,
  driftSpeed: 0.5,
  // L3's flash bang. Long enough to be a real blind — about half a second of
  // recovery — and bright enough that the room is gone while it burns.
  bangFrames: 30,
  bangHard: 0.92,
  wallReach: 6,               // how close to an L3 wall its spike balls reach
};

function tempestHazard(layer) {
  return (ctx) => {
    const a = ctx.arena;
    if (!a || !a.drain) return;
    const hs = ctx.boss.hs || (ctx.boss.hs = {
      t: TEMPEST_HAZ.cycle, dir: 0, lull: 0, spawn: 120, pipe: 0,
    });

    // He is down: nothing new comes out of the pipes, the rain's push eases off,
    // what is floating drifts on to the drain and pops, and a tsunami runs out.
    if (ctx.ending) {
      a.push.x *= 0.95;
      tempestFloaters(ctx, a, hs, layer);
      tempestWaves(ctx);
      return !a.hazards.some((h) => h.kind === 'barrel' || h.kind === 'spikeball' || h.kind === 'wave');
    }

    // L1 rain is straight down and never changes. L2 cycles on a fixed beat;
    // L3 holds each direction for a random stretch with a brief lull between,
    // so the pattern cannot be counted out.
    if (layer >= 2 && --hs.t <= 0) {
      hs.t = layer >= 3 ? rnd(...TEMPEST_HAZ.l3Hold) : TEMPEST_HAZ.cycle;
      hs.dir = (hs.dir + 1 + Math.floor(Math.random() * 2)) % TEMPEST_HAZ.dirs.length;
      hs.lull = layer >= 3 ? TEMPEST_HAZ.l3Lull : 0;
      /**
       * THE FLASH IS THE TELEGRAPH, so it fires on the change rather than as
       * decoration — and at layer 3 it becomes the hazard itself. "Lightning
       * bolts in the background are now bright enough to wash out the screen
       * like a flash bang": the direction change still gets announced, but you
       * cannot see the room while it lands.
       */
      const at = hs.dir === 1 ? 0.25 : hs.dir === 2 ? 0.75 : 0.5;
      if (layer >= 3) ctx.flash(TEMPEST_HAZ.bangFrames, at, TEMPEST_HAZ.bangHard);
      else ctx.flash(10, at);
    }
    if (hs.lull > 0) hs.lull--;

    const [rx] = TEMPEST_HAZ.dirs[layer >= 2 ? hs.dir : 0];
    a.rainDir = rx;

    // The push is rebuilt every frame rather than accumulated, so it is a steady
    // force you lean against, not something that winds up over time. During an
    // L3 lull the rain slackens rather than stopping — "limited die down".
    const p = ctx.player;
    const pcx = p.x + 12;
    const slack = hs.lull > 0 ? 0.25 : 1;
    const toDrain = Math.sign((a.drain.x + a.drain.w / 2) - pcx);
    const cur = p.onGround ? TEMPEST_HAZ.currentGround : TEMPEST_HAZ.currentAir;
    a.push.x = rx * TEMPEST_HAZ.rainPush * slack + toDrain * cur;
    a.push.y = 0;

    tempestFloaters(ctx, a, hs, layer);

    // The spike ball on the grate, and (L2+) the grate itself.
    const ball = a.drain.ball;
    const box = ctx.playerBox;
    const hitBall = box.x < ball.x + ball.r && box.x + box.w > ball.x - ball.r
      && box.y < ball.y + ball.r && box.y + box.h > ball.y - ball.r;
    const onGrate = a.drain.grateHurts
      && box.y + box.h >= a.drain.y - 1
      && box.x + box.w > a.drain.x && box.x < a.drain.x + a.drain.w;
    if (hitBall || onGrate) ctx.hurt(ball.x, 2);

    // L3: the walls' spike balls. Massive damage and a beam back in, like a
    // spike bed. A player the tsunami has pinned there is the wave's to hurt.
    // Above the top ball is the safe spot along the wall (owner, 20 Nov 2026).
    if (a.wallSpikes && !ctx.run?.held
      && (box.x <= ctx.bounds.x0 + TEMPEST_HAZ.wallReach || box.x + box.w >= ctx.bounds.x1 - TEMPEST_HAZ.wallReach)
      && box.y + box.h > Math.min(...wallSpikeRows(a)) - WALL_SPIKE_R
      && ctx.playerInvuln === 0) {
      ctx.hurt(box.x < ball.x ? ctx.bounds.x0 : ctx.bounds.x1, ctx.hazardDamage);
      ctx.beam();
    }
  };
}

/**
 * Barrels and spike balls: out of a pipe, down the cascade, then along the
 * waterline to the drain, where the central spike ball pops them.
 *
 * The two alternate between the pipes rather than picking randomly, so both
 * corners stay live and the room never spends twenty seconds threatening one
 * side. Popping on the ball is what caps the population — there is no despawn
 * timer, and there should not be one: an object that vanished on its own would
 * make the drain decorative.
 */
function tempestFloaters(ctx, a, hs, layer) {
  const drainCx = a.drain.x + a.drain.w / 2;
  const waterTop = a.floorY - (a.liquid?.h || 0);

  for (const h of a.hazards) {
    if (h.kind !== 'barrel' && h.kind !== 'spikeball') continue;
    if (h.y + h.h < waterTop - 1) {
      h.y += TEMPEST_HAZ.floatSpeed;          // still falling down the cascade
    } else {
      h.y = waterTop - h.h + 2;               // riding the surface
      h.x += Math.sign(drainCx - (h.x + h.w / 2)) * TEMPEST_HAZ.driftSpeed;
    }
    if (h.kind === 'spikeball') h.spin = (h.spin || 0) + 0.09;
  }

  if (ctx.ending || --hs.spawn > 0) return;
  hs.spawn = TEMPEST_HAZ.spawn[layer];
  const pipes = a.pipes || [];
  if (!pipes.length) return;
  const pipe = pipes[hs.pipe % pipes.length];
  hs.pipe++;

  const table = TEMPEST_HAZ.drops[layer];
  if (!table.length) return;
  const kind = table[Math.floor(Math.random() * table.length)];
  const x = pipe.dir > 0 ? pipe.x + pipe.w - 6 : pipe.x - 6;
  if (kind === 'barrel') {
    a.hazards.push({
      kind: 'barrel', x, y: pipe.y + pipe.h, w: 14, h: 12,
      // Standable AND shootable: the one friendly object in the room, and the
      // only reason to want the pipes doing anything.
      solid: true, hp: 6, popsOnBall: true,
    });
  } else {
    a.hazards.push({
      kind: 'spikeball', x, y: pipe.y + pipe.h, w: 12, h: 12,
      damage: 2, popsOnBall: true, spin: 0,
    });
  }
}

// ── VOLT MAN — Electric ─────────────────────────────────────────────
/**
 * THE OWNER'S BEAT RULES (23 Nov 2026), the same at every layer. A beat is two
 * seconds (`BEAT`), 30 beats a minute, and the room's music is a plain
 * metronome on it for now, so every rule below lands on a click:
 *
 *  - "Boss should never walk, but rather "speed of light move" from one random
 *    spot in the arena to another every 4 beats, never affected by gravity."
 *    He streaks there in a tenth of a second (owner's pick: a blur streak, and
 *    touching him on the way still hurts), never onto the player.
 *  - He fires his zigzag bolts on the beat after each move (owner's pick).
 *    Layer 2 still adds the second, shallower bolt; layer 3's bolts still keep
 *    their size. The layer-3 jump-slam is gone: he ignores gravity.
 */
const VOLT = {
  speed: 2.3,
  bounces: { 1: 3, 2: 6, 3: 6 },
  // The second, shallower bolt from layer 2, fired before the first is done
  // so the two paths cross rather than arrive one after the other.
  secondVolley: 34,
  fadeDist: 220,
  fadeK: 0.55,
  fadeSize: { 1: true, 2: true, 3: false },
  zig: 9,
  every: 4,          // beats between moves
  dash: 6,           // steps the light-speed move takes: a tenth of a second
  streak: 14,        // steps the streak stays on screen
  clear: 64,         // never lands with his middle this close to the player's
};

function voltBolt(ctx, layer, th, shallow) {
  const b = ctx.boss;
  ctx.sfx('zap');
  ctx.shoot({
    x: b.x + b.w / 2, y: b.y + b.h * 0.45,
    vx: Math.cos(th) * VOLT.speed, vy: Math.sin(th) * VOLT.speed,
    radius: 3, damage: 2, color: b.primary, rim: '#080810', shape: 'spark',
    // `zigT` must be seeded: GameScene counts it down with `--b.zigT`, and an
    // unseeded bolt flies dead straight forever.
    zigzag: VOLT.zig, zigT: VOLT.zig, zigAngle: shallow ? 0.5 : 0.75,
    ricochet: VOLT.bounces[layer],
    cornerSafe: true,
    // Falloff is by distance (fadeDist), never per bounce.
    bounceDmg: 1,
    bounceShrink: 1,
    bouncesOffPlayer: true,
    stun: 45,
    dmg0: 2, rad0: 3, stun0: 45,
    fadeDist: VOLT.fadeDist, fadeK: VOLT.fadeK, fadeSize: VOLT.fadeSize[layer],
    life: 900,
  });
}

/** Somewhere in the room for him to arrive: anywhere, floor to near the ceiling, not on the player. */
function voltSpot(ctx) {
  const b = ctx.boss, a = ctx.arena, p = ctx.player;
  const pcx = p.x + 12, pcy = p.y + PH / 2;
  let spot = null;
  for (let k = 0; k < 30; k++) {
    const x = ctx.bounds.x0 + Math.random() * Math.max(1, ctx.bounds.x1 - b.w - ctx.bounds.x0);
    const y = a.ceilY + 16 + Math.random() * Math.max(1, a.floorY - b.h - a.ceilY - 16);
    spot = { x: Math.round(x), y: Math.round(y) };
    if (Math.hypot(x + b.w / 2 - pcx, y + b.h / 2 - pcy) >= VOLT.clear) break;
  }
  return spot;
}

function voltAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, a = ctx.arena;
    if (!a) return;
    const fs = b.fs || (b.fs = { moved: -1, fired: -1, second: -1, dash: 0 });
    const onBeat = a.beat === 0;

    // THE MOVE, on the first step of every 4th beat.
    if (onBeat && a.beatN > 0 && a.beatN % VOLT.every === 0 && fs.moved !== a.beatN) {
      fs.moved = a.beatN;
      fs.from = { x: b.x, y: b.y };
      fs.to = voltSpot(ctx);
      fs.dash = VOLT.dash;
      b.streak = { x: b.x, y: b.y, t: VOLT.streak, n: VOLT.streak };
      ctx.sfx('warp', { pitch: 2.2 });
    }
    if (fs.dash > 0) {
      fs.dash--;
      const k = 1 - fs.dash / VOLT.dash;
      b.x = Math.round(fs.from.x + (fs.to.x - fs.from.x) * k);
      b.y = Math.round(fs.from.y + (fs.to.y - fs.from.y) * k);
    }
    // Published for the stuck-fight check: he is either holding still or streaking.
    fs.mode = fs.dash > 0 ? 'dash' : 'hold';
    if (b.streak && --b.streak.t <= 0) b.streak = null;

    // THE BOLTS, on the beat after each move (the arrival beat counts too).
    const aim = () => {
      const v = aimAt(b.x + b.w / 2, b.y + b.h * 0.45, ctx.player.x + 12, ctx.player.y + PH / 2);
      return Math.atan2(v.y, v.x) + (Math.random() - 0.5) * 0.5;
    };
    if (onBeat && a.beatN % VOLT.every === 1 && fs.fired !== a.beatN) {
      fs.fired = a.beatN;
      voltBolt(ctx, layer, aim(), false);
      if (layer >= 2) fs.second = VOLT.secondVolley;
    }
    if (fs.second > 0 && --fs.second === 0) voltBolt(ctx, layer, aim(), true);
  };
}

/**
 * THE ROOM, ON THE SAME BEAT, the same at every layer (owner, 23 Nov 2026).
 *
 *  - "ground floor tiles warn for one beat, then discharge for one beat, then
 *    the next tiles warns for one beat (these tiles will only have 3 states
 *    [off, warn, discharge])". One tile at a time, left to right (owner's
 *    pick), after one empty beat at the start. The discharge hurts (moderate
 *    damage and the usual flinch); nothing lingers.
 *  - "Purple stage bolts will strike on every 15th beat, with the 11th beat
 *    lights off 12th lights on and 13th-14th beat lights off". At the old cable
 *    spots, 30% and 70% of the room (owner's pick), standing for the whole of
 *    beat 15. The light comes back on beat 1 as the bolts fade.
 *
 * Everything is worked out from the room's own beat count every step, never
 * counted separately, so nothing here can drift off the speakers or the music.
 */
const VOLT_HAZ = {
  damage: 3,
  stun: 90,                        // the bolt column's stun
  cycle: 15,                       // beats in the lights-and-bolts cycle
  fade: 20,                        // steps the bolt takes to fade on beat 1
  // Up to one airborne and one ground minion every 30 seconds, for the room
  // to have something in it; the cap counts what is already alive.
  summonEvery: 1800,
  summonCap: 1,
};

function voltHazard() {
  return (ctx) => {
    const a = ctx.arena;
    if (!a || !a.panels.length) return true;
    if (ctx.ending) return true;   // the lights and bolts are handed back in killBoss
    const hs = ctx.boss.hs || (ctx.boss.hs = { summon: 120 });

    if (--hs.summon <= 0) {
      hs.summon = VOLT_HAZ.summonEvery;
      const mid = (a.x0 + a.x1) / 2;
      ctx.summon('air', mid + 40, a.ceilY + 40, VOLT_HAZ.summonCap);
      ctx.summon('ground', mid + 60, a.floorY - 16, VOLT_HAZ.summonCap);
    }

    const left = BEAT - a.beat, onBeat = a.beat === 0;
    const box = ctx.playerBox;

    // THE FLOOR: warn, discharge, next tile. Every tile is restated each step.
    const n = a.panels.length, i = a.beatN - 1;
    for (const pn of a.panels) { pn.tell = 0; pn.live = 0; }
    if (i >= 0) {
      const pn = a.panels[Math.floor(i / 2) % n];
      if (i % 2 === 0) pn.tell = left;
      else {
        pn.live = left; pn.liveMax = BEAT; pn.discharge = BEAT;
        if (box.x + box.w > pn.x && box.x < pn.x + pn.w && box.y + box.h >= pn.y - 1) {
          ctx.hurt(pn.x + pn.w / 2, VOLT_HAZ.damage);
        }
      }
    }

    // THE LIGHTS AND THE BOLTS. `c` is the beat's place in the cycle, 0 = beat 1.
    const c = a.beatN % VOLT_HAZ.cycle;
    a.dim = c === 10 || c >= 12 ? 1 : 0;
    for (const cd of a.conductors) {
      cd.tell = c === 13 ? left : 0;
      cd.arc = c === 14 ? left : 0;
      cd.fadeN = VOLT_HAZ.fade;
      cd.fade = c === 0 && a.beatN > 0 && a.beat < VOLT_HAZ.fade ? VOLT_HAZ.fade - a.beat : 0;
      if (cd.arc <= 0) continue;
      const cxp = cd.x + cd.w / 2;
      if (box.x + box.w > cxp - 3 && box.x < cxp + 3) {
        ctx.hurt(cxp, VOLT_HAZ.damage);
        // Per bolt, so two bolts are two stacks and one bolt is never more than one.
        ctx.status('stun', VOLT_HAZ.stun, { step: FEEL.stunPlayerStep, src: `conductor:${cd.x}` });
      }
    }
    if (onBeat && c === 13) ctx.sfx('charge', { pitch: 0.7 });
    if (onBeat && c === 14) { ctx.sfx('zap', { pitch: 0.5, dur: 2 }); ctx.flash(6); }
  };
}

// ── STRIKE MAN — Fighting ───────────────────────────────────────────
/**
 * "Weighted training bags swing across the room on ceiling rails at a steady
 *  pace, dealing knockback and light damage. Their path is fixed and
 *  learnable."
 *
 * FIXED IS THE DESIGN. The bag starts at a known place, travels at a constant
 * speed and turns at the walls — no randomness anywhere, so the room is a
 * rhythm to step into rather than a thing to react to. Resist the urge to
 * "improve" it with a varied speed; the tracker calls the predictability out
 * by name.
 *
 * ALL THREE HAZARD LAYERS ARE BUILT. Layer 1 is one bag. Layers 2 and 3 add a
 * second bag and turn the furniture into something the BOSS uses — see
 * strikeHazard below.
 */
/**
 * THE BAG HAS TO HANG INTO THE PLAYER'S LANE OR IT IS SCENERY.
 *
 * The room is 224px tall with the floor at 184, so a bag hanging a few pixels
 * below a ceiling rail is nowhere near anything and the hazard does nothing.
 * These numbers put its bottom edge at 168: a standing player (box 162-184) is
 * clipped, and a sliding one (173-184) passes underneath.
 *
 * That is the whole hazard, and it is why the slide matters here — walk into
 * the bag and you are knocked back, time a slide and you are through.
 */
const STRIKE_HAZ = {
  speed: 1.1,
  w: 14,
  h: 40,
  drop: 106,        // how far the bag's TOP hangs below its rail
  /**
   * TWO BAGS AT EVERY LAYER — "two training bags swing along from above", from
   * the furniture field, which now states the count and states it flat.
   *
   * It used to be one at layer 1 and two above, and the layers were doing the
   * counting. They are not any more: layer 2 is "two bags on CROSSING PATHS"
   * and layer 3 is the throw, so what the layers add is behavior rather than
   * quantity. That is the better split anyway — a room whose furniture appears
   * a piece at a time is a room you have to relearn every layer.
   */
  bags: { 1: 2, 2: 2, 3: 2 },
  /**
   * "BAGS CAN BE PUNCHED BY BOSS TO KNOCK YOU OFF THEM IF PLAYER STANDS ON THEM
   * TOO LONG."
   *
   * The tops are footing, which makes a bag the one place in the room the
   * electrified-floor logic of a fighter's pit does not reach — so without a
   * limit it is a perch you win from. `standLimit` is how long that is allowed
   * to last and `warn` is the part of it you can see coming.
   *
   * HE HAS TO BE ABLE TO REACH IT. The timer marks the bag; the punch waits
   * until he is beside it. That is deliberately not the same thing as a timeout:
   * a refuge that expires on a clock teaches you to count, and one that expires
   * when the boss arrives teaches you to watch him, which is the fight.
   */
  standLimit: 150,
  standWarn: 60,
  punchReach: 26,
  punchKnock: 5.2,
  punchPop: -3.4,
  /**
   * THE PSYCHIC LIFT — "if damaged by psychic type gain a purple outline, slowly
   * rise in the air, then slam the boss for 1/4 boss hp total damage".
   *
   * A quarter of his bar off one hit is enormous, and it is meant to be: it
   * costs a weapon slot, the Psi Orb has to be the thing you are carrying, and
   * you have to land it on a swinging bag rather than on him. This is the
   * "fastest way, never the only way" rule doing its job — the fight is
   * winnable with anything, and this is what knowing the room is worth.
   */
  psiRise: 0.55,
  psiThrowSpeed: 5,
  psiBossDamage: 0.25,
  /**
   * The stagger, in two stages (owner, 2 Nov 2026): stars for 5 seconds, then
   * birdies for 7. A bag that lands while he is staggered, or less than
   * `calmFrames` (30 s) after a stagger ended, gives stage 2; otherwise stage 1.
   * His `down` clip is the jolt; the stars and birdies are drawn in his sheet.
   */
  dazeFrames: { 1: 300, 2: 420 },
  calmFrames: 1800,
  /**
   * The chance he yanks a bag down to block, rolled on each RANGED hit.
   *
   * "Moderate" — a third. High enough that chipping him from across the room
   * stops being free, low enough that it never feels like the answer to ranged
   * damage is "there is no ranged damage". His layer-2 guard stance already
   * punishes chip; this punishes the shots that get through it.
   */
  grabChance: { 1: 0, 2: 0.34, 3: 0.34 },
  holdFrames: 84,     // how long the bag stays up
  grabCooldown: 200,  // before he can reach for one again
  // L3 ONLY: the bag comes back at you afterwards.
  throwSpeed: 3.1,
  throwGravity: 0.16,
  throwDamage: 3,     // heavy, against the swinging bag's 1
  returnFrames: 150,  // before a thrown bag is winched back onto its rail
};

/** Down on the mat or seeing stars: he does nothing else until it passes. */
export const strikeDazed = (b) => b.fs?.mode === 'down' || b.fs?.mode === 'dizzy';

/**
 * A psychic bag landing on him. Stage 2 if he is staggered now or the last
 * stagger ended under 30 s ago (`b.anim` is the fight's step clock), else
 * stage 1. He turns to face the side the bag came from (`side`, -1 or 1), so
 * his leaned-back art falls away from it, and keeps that facing until he recovers.
 */
function knockDown(b, side) {
  const staggered = b.fs?.mode === 'down' || b.fs?.mode === 'dizzy';
  const recent = b.staggerEnd !== undefined && b.anim - b.staggerEnd < STRIKE_HAZ.calmFrames;
  b.fs = { ...(b.fs || {}), mode: 'down', guard: 0, stage: staggered || recent ? 2 : 1, dir: side };
  b.facing = side;
  b.guard = 0;
  playClip(b, 'down', true);
}

/**
 * STRIKE MAN'S ARENA HAZARD — the bags, and from layer 2 what he does with them.
 *
 * L1 "A heavy training bag swings across the room on a ceiling rail." One bag,
 *    one speed, forever. Walk into it and you are knocked back; time a slide
 *    and you pass underneath. That predictability is the design.
 * L2 "Two bags on crossing paths, boss has a moderate chance of pulling one
 *    down as a shield whenever taking ranged damage."
 * L3 "Same as hazard l2 only now the boss will throw the bag at player for
 *    heavy damage after using as a shield."
 *
 * THIS IS THE LAYER WHERE THE FURNITURE STOPS BEING FURNITURE. Layers 2 and 3
 * do not make the bags hit harder or swing faster — they hand them to the boss.
 * The room is the same room; what changed is that he is now allowed to use it,
 * which is the same shape every other boss's layers take.
 *
 * THE SHIELD REUSES `boss.guard`, the stance mechanic the bullet loop already
 * understands (see stepBullets). It is re-asserted every frame it is held,
 * because the bullet loop zeroes it on each shot it eats — so the stance blocks
 * ONE shot and the bag blocks everything for as long as he holds it up. The
 * hazard loop runs after the attack loop, so this wins the frame it is set.
 */
/**
 * ONE FACTORY FOR EVERY TRAINING BAG. Bags differ only in which rail they hang
 * from and which way they swing — everything else about them is identical.
 *
 * They used to be built in two places: the opening spawn, which is what the
 * fields below describe, and the winch-back after a bag is thrown or
 * psi-slammed, which rebuilt a bare object with no `solid`, no `stood` and no
 * `psiTarget`. So a returned bag could not be stood on and could not be lifted
 * by the Psi Orb — two of the three things a bag is FOR — and nothing on screen
 * said which of the bags in the room was the diminished one.
 */
function makeBag(a, i) {
  const rail = a.rails[i + 1] || a.rails[0];
  return {
    kind: 'bag',
    // Opposite ends, so the two paths cross rather than trail.
    x: i === 0 ? a.x0 + 24 : a.x1 - 24 - STRIKE_HAZ.w,
    y: rail.y + STRIKE_HAZ.drop,
    w: STRIKE_HAZ.w, h: STRIKE_HAZ.h,
    railY: rail.y,
    // A shade apart so the crossing point moves down the room.
    vx: i === 0 ? STRIKE_HAZ.speed : -STRIKE_HAZ.speed * 1.18,
    damage: 1,          // "light damage"; hurt() supplies the knockback
    mode: 'swing',
    // "Tops of bags can be stood on." `solid` is the same one-way
    // platform path Tempest Man's barrels use, so the footing behaves
    // exactly like every other surface in the game rather than like a
    // second kind of standing. Walking INTO one still hurts: the damage
    // check needs a real overlap, and a player resting on top has none.
    solid: true,
    stood: 0,
    // Only the Psi Orb registers on one — see the bullet branch in
    // GameScene. Ordinary shots pass through, because two bags swinging
    // across the room eating your damage would quietly make this fight
    // about waiting for a gap.
    psiTarget: true,
    // Which bag this is, so a winched-back one returns to its own rail.
    bagIndex: i,
  };
}

function strikeHazard(layer) {
  return (ctx) => {
    const a = ctx.arena;
    if (!a || !a.rails?.length || ctx.ending) return true;   // the bags go inert in killBoss
    const b = ctx.boss;
    // `respawn` is a QUEUE, not a slot. It used to be one scalar, so throwing
    // or slamming both bags overwrote the first pending return with the second
    // and only one ever came back.
    const hs = b.hs || (b.hs = { spawned: false, held: null, hold: 0, cool: 0, respawn: [] });
    if (!hs.respawn) hs.respawn = [];

    if (!hs.spawned) {
      hs.spawned = true;
      const n = STRIKE_HAZ.bags[layer] || 1;
      for (let i = 0; i < n; i++) a.hazards.push(makeBag(a, i));
    }

    if (hs.cool > 0) hs.cool--;

    /**
     * RANGED DAMAGE IS THE TRIGGER, and `rangedHits` is the only way to know.
     * A hit from the Strike Gauntlet or the Volt Spark calls hitEnemy directly
     * and never becomes a projectile, so counting damage alone would have him
     * grabbing a shield against a weapon that is already inside his guard.
     */
    const took = b.rangedHits || 0;
    b.rangedHits = 0;
    if (took && !hs.held && hs.cool === 0 && !strikeDazed(b) && Math.random() < (STRIKE_HAZ.grabChance[layer] || 0)) {
      // The nearest swinging bag — he reaches for the one he can actually
      // reach, not for whichever happens to be first in the list.
      const bags = a.hazards.filter((h) => h.kind === 'bag' && h.mode === 'swing');
      let best = null, bestD = Infinity;
      for (const h of bags) {
        const d = Math.abs((h.x + h.w / 2) - (b.x + b.w / 2));
        if (d < bestD) { bestD = d; best = h; }
      }
      if (best) {
        best.mode = 'shield';
        hs.held = best;
        hs.hold = STRIKE_HAZ.holdFrames;
      }
    }

    for (let i = a.hazards.length - 1; i >= 0; i--) {
      const h = a.hazards[i];
      if (h.kind !== 'bag') continue;

      if (h.mode === 'shield') {
        // Pinned to the front of him, at the height it hung at. The player can
        // still walk into it, so a shield is also a wall.
        const face = ctx.player.x < b.x ? -1 : 1;
        h.x = face < 0 ? b.x - h.w - 2 : b.x + b.w + 2;
        h.y = b.y + b.h - h.h;
        if (!strikeDazed(b)) b.guard = Math.max(b.guard || 0, hs.hold);
        if (--hs.hold <= 0) {
          hs.held = null;
          hs.cool = STRIKE_HAZ.grabCooldown;
          b.guard = 0;
          if (layer >= 3) {
            // THROWN, not dropped. Aimed at where the player is standing, with
            // real gravity on it, so it is a projectile you read off its arc.
            const px = ctx.player.x + 12, py = ctx.player.y + PH / 2;
            const dx = px - (h.x + h.w / 2);
            const dy = py - (h.y + h.h / 2);
            const d = Math.max(1, Math.hypot(dx, dy));
            h.mode = 'thrown';
            h.vx = (dx / d) * STRIKE_HAZ.throwSpeed;
            h.vy = (dy / d) * STRIKE_HAZ.throwSpeed - 1.2;   // a lob, not a dart
            h.damage = STRIKE_HAZ.throwDamage;
            h.diesOnHit = true;
            ctx.sfx('punch', { pitch: 0.6 });
          } else {
            h.mode = 'swing';
          }
        }
        continue;
      }

      if (h.mode === 'thrown') {
        h.vy += STRIKE_HAZ.throwGravity;
        h.x += h.vx;
        h.y += h.vy;
        // It is spent on the first thing it meets: the floor, a wall, or the
        // player (diesOnHit, resolved by stepArenaHazards).
        if (h.y + h.h >= a.floorY || h.x <= a.x0 || h.x + h.w >= a.x1) {
          a.hazards.splice(i, 1);
          hs.respawn.push({ i: h.bagIndex ?? 0, t: STRIKE_HAZ.returnFrames });
          ctx.shake(1, 6);
        }
        continue;
      }

      /**
       * LIFTED — the psychic branch. "Raising slowly, then throwing at the
       * boss" (owner, 31 Oct 2026). It rises in place, then is hurled in a
       * straight line at where he stood when it reached the top.
       *
       * It is aimed at the top and then steered onto him (see psiSlam): the
       * owner's field says it slams the boss, and a bag he could walk out from
       * under read as a bag that did nothing (bug of build 1240).
       */
      if (h.mode === 'psi') {
        h.y -= STRIKE_HAZ.psiRise;
        if (h.y <= h.railY + 6) {
          const dx = (b.x + b.w / 2) - (h.x + h.w / 2), dy = (b.y + b.h / 2) - (h.y + h.h / 2);
          const d = Math.max(1, Math.hypot(dx, dy));
          h.mode = 'psiSlam';
          h.vx = (dx / d) * STRIKE_HAZ.psiThrowSpeed;
          h.vy = (dy / d) * STRIKE_HAZ.psiThrowSpeed;
          ctx.sfx('charge', { pitch: 1.4 });
        }
        continue;
      }
      if (h.mode === 'psiSlam') {
        // STEERED ONTO HIM EVERY STEP. It used to keep the aim it took at the
        // top, and he walked or dashed out from under it — the owner's bug of
        // build 1240, "the first of each set of sand bags ... didn't do
        // anything". The field says the bag slams the boss, so it does.
        const sx = (b.x + b.w / 2) - (h.x + h.w / 2), sy = (b.y + b.h / 2) - (h.y + h.h / 2);
        const sd = Math.max(1, Math.hypot(sx, sy));
        h.vx = (sx / sd) * STRIKE_HAZ.psiThrowSpeed;
        h.vy = (sy / sd) * STRIKE_HAZ.psiThrowSpeed;
        h.x += h.vx;
        h.y += h.vy;
        const onHim = h.x + h.w > b.x && h.x < b.x + b.w
          && h.y + h.h >= b.y && h.y <= b.y + b.h;
        if (onHim || h.y + h.h >= a.floorY || h.x <= a.x0 || h.x + h.w >= a.x1) {
          if (onHim) {
            // "1/4 boss hp TOTAL damage" — of the bar he started with, so the
            // move is worth the same whenever it lands rather than tapering
            // into nothing as he gets low.
            ctx.hitBoss(Math.max(1, Math.round((b.maxHp || b.hp) * STRIKE_HAZ.psiBossDamage)),
              h.x + h.w / 2);
            ctx.flash(8);
            const hx = h.x + h.w / 2, px = ctx.playerBox.x + ctx.playerBox.w / 2, bcx = b.x + b.w / 2;
            knockDown(b, Math.sign(hx - bcx) || (px > bcx ? 1 : -1));
          }
          ctx.shake(2, 12);
          ctx.sfx('punch', { pitch: 0.4, dur: 2 });
          a.hazards.splice(i, 1);
          hs.respawn.push({ i: h.bagIndex ?? 0, t: STRIKE_HAZ.returnFrames });
        }
        continue;
      }

      h.x += h.vx;
      if (h.x <= a.x0 + 4) { h.x = a.x0 + 4; h.vx = Math.abs(h.vx); }
      if (h.x + h.w >= a.x1 - 4) { h.x = a.x1 - 4 - h.w; h.vx = -Math.abs(h.vx); }

      /**
       * STANDING ON IT, AND HIM NOTICING. The player is on this bag when his
       * feet are level with its top and he is over it horizontally — the same
       * test the one-way platform solver has already resolved, read back rather
       * than re-derived, so the two can never disagree about what he is on.
       */
      const p = ctx.player;
      const onTop = p.onGround && Math.abs((p.y + PH) - h.y) <= 2
        && p.x + 18 > h.x && p.x + 6 < h.x + h.w;
      if (!onTop) { h.stood = 0; h.warn = 0; continue; }
      h.stood++;
      h.warn = h.stood >= STRIKE_HAZ.standLimit - STRIKE_HAZ.standWarn ? 1 : 0;
      if (h.stood < STRIKE_HAZ.standLimit || strikeDazed(b)) continue;
      // Marked, and now it needs him. See standLimit for why the wait is the
      // point rather than a compromise.
      if (Math.abs((b.x + b.w / 2) - (h.x + h.w / 2)) > b.w / 2 + STRIKE_HAZ.punchReach) continue;
      h.stood = 0;
      h.warn = 0;
      const away = Math.sign((p.x + 12) - (b.x + b.w / 2)) || 1;
      p.kbVx = away * STRIKE_HAZ.punchKnock;
      p.vy = STRIKE_HAZ.punchPop;
      p.onGround = false;
      h.vx = away * Math.abs(h.vx) * 1.6;
      ctx.shake(2, 8);
      ctx.sfx('hitEnemy', { pitch: 0.55 });
    }

    // A thrown bag is winched back up. Without this, layer 3 spends its own
    // hazard: throw both and the room is empty for the rest of the fight.
    // Each pending bag counts down on its own, and comes back as a FULL bag on
    // its own rail — same factory as the opening spawn, so a returned bag is
    // stood on and psi-lifted exactly like the one it replaces.
    for (let k = hs.respawn.length - 1; k >= 0; k--) {
      if (--hs.respawn[k].t <= 0) {
        a.hazards.push(makeBag(a, hs.respawn[k].i));
        hs.respawn.splice(k, 1);
      }
    }
  };
}

/**
 * STRIKE MAN'S ATTACK — a heavyweight boxer.
 *
 * L1 "Attacks are inspired by street fighter 2 balrog, typical American
 *     heavyweight boxer type. Short straight jabs, a quick back dash for dodge,
 *     and a lunging strike where the boss leans back, readies their punch, then
 *     thrusts forward with the gloved fist, traveling a great distance in the
 *     process." (owner, 31 Oct 2026)
 * L2 Adds the guard stance that reflects the first shot it takes, and the
 *    Rising Break uppercut as an anti-air the moment the player is above him.
 * L3 Adds the Force Blast at range, the spinning kick, and a jab string that
 *    can cancel into a dash so he finishes from the other side.
 *
 * Layers 2 and 3 are the old kit sitting on top of the boxer, by the owner's
 * pick: the layers close off escapes, they do not add damage.
 *
 * THE LEAN IS THE FAIRNESS. The lunge crosses most of the room, so it is only
 * fair because he plainly rocks back first, glove cocked behind him. That half
 * second is the window to jump it or slide out of its line.
 */
const STRIKE_ATK = {
  walk: { 1: 0.5, 2: 0.6, 3: 0.7 },
  dash: { 1: 1.6, 2: 1.9, 3: 2.2 },
  rest: { 1: [105, 180], 2: [60, 100], 3: [50, 90] },   // L1 1.5x longer (owner, bug of build 1217)
  reach: 34,               // close enough to jab rather than lunge
  jabs: { 1: 3, 2: 3, 3: 4 },
  jabDamage: 1,
  // BACK DASH — the dodge. Fired at a player shot closing on him, and after
  // every jab string, Balrog-style: hit, then get out. It lasts as long as
  // its drawing.
  backSpeed: 3.2,
  backSense: 56,           // how close a shot gets before he reacts
  backChance: { 1: 0.5, 2: 0.6, 3: 0.7 },
  backCool: 90,
  lungeSpeed: 4.4,
  lungeDist: 150,
  lungeDamage: 3,
  riseVy: -4.6,
  riseGrav: 0.3,
  riseDamage: 2,
  riseChase: 1,            // extra upward beats before he falls
  guardFrames: { 1: 0, 2: 70, 3: 55 },
  blastSpeed: 2.5,
  blastFar: 70,
  spinSpeed: 2.4,
  spinFrames: 80,
  spinDamage: 2,
};

/**
 * HIS DRAWING SETS HIS TIMING (owner, 31 Oct 2026). How long each wind-up,
 * jab, back-dash and recovery lasts, the step each punch lands on, and what
 * it hits are read from `design/sprites/boss-strike-body.sprite` — the same
 * contract as weapon art (src/data/weapon-art.js). What stays above is what
 * is not animation: speeds, distances, damage, and how often he chooses what.
 */
const STRIKE_SHEET = 'boss:strike:body';

/**
 * HIS WIND-UPS, played slower early in a run (owner's fairness picks, 2 Dec 2026): each
 * names how much of its clip comes before the blow. The blast's is up to its release.
 */
const STRIKE_WINDUPS = {
  jabReady: (c) => c.total, lean: (c) => c.total, riseReady: (c) => c.total,
  spinReady: (c) => c.total, blast: (c) => c.spawns[0].step,
};
const strikeClip = (name) => clipOf(STRIKE_SHEET, name);

/**
 * Show `name` from its first frame — or carry on, if it is already showing. Any boss with
 * a body sheet. `slow` (from `slowFor`) plays a drawn wind-up slower; see `bossStep`.
 */
function playClip(b, name, restart = false, slow = null) {
  if (!restart && b.clip === name) return;
  b.clip = name;
  b.clipT = 0;
  b.slow = slow;
}

/**
 * THE LEAST WIND-UP A BOSS MOVE MAY HAVE AT THIS POINT OF THE RUN (owner's fairness
 * picks, 2 Dec 2026): FEEL.bossWarnStart steps at the start, falling evenly to
 * FEEL.bossWarnFloor by minute FEEL.bossWarnMinutes. A move whose own wind-up (`base`)
 * is longer keeps it. `frames` is the run's age in steps.
 */
export function warnSteps(frames, base = 0) {
  const k = Math.min(1, frames / (FEEL.bossWarnMinutes * 3600));
  return Math.max(base, Math.round(FEEL.bossWarnStart + (FEEL.bossWarnFloor - FEEL.bossWarnStart) * k));
}
const warnFor = (ctx, base) => warnSteps(ctx.run?.frame ?? 0, base);

/**
 * A DRAWN WIND-UP PLAYED SLOWER, by the owner's pick: when the clip's first `lead`
 * steps (all of a wind-up clip, or up to a move's release) are shorter than the run's
 * warning, they are spread over it. Null when the drawing is already long enough.
 */
function slowFor(ctx, lead) {
  const len = warnFor(ctx, lead);
  return len > lead ? { lead, len } : null;
}


/** The world box the hit area showing at step `t` covers, from where he stands and faces. */
function strikeArea(b, name, t) {
  return areaAt(hitAt(strikeClip(name), t), b.x + b.w / 2, b.y + b.h, b.facing || 1);
}

/**
 * WHICH WAY AN ENEMY FACES (owner, bug of build 1210): it keeps facing the way
 * it faces until the player's whole box is past its BACK edge, and only then
 * turns. Turning the moment the two centers crossed made Strike Man flip every
 * step with the player standing inside him, and he stayed stuck there.
 * Any enemy that turns toward the player should ask this.
 */
export function faceAfterRear(b, pb) {
  const f = b.facing || 1;
  if (f > 0 && pb.x + pb.w < b.x) return -1;
  if (f < 0 && pb.x > b.x + b.w) return 1;
  return f;
}

/** Does a box overlap the player's? Local, because a fight sees only its ctx. */
const boxHitsPlayer = (ctx, area) => {
  const rects = Array.isArray(area) ? area : [area];
  for (const r of rects) ctx.run?.bossBoxes?.push(r);   // seen by the dev overlay
  // The art-collision trial: against his drawing (`playerShape`) where the game hands it over.
  return (ctx.playerShape || [ctx.playerBox]).some((p) => rects.some(
    (r) => p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y));
};

/** A strike's hit area: in the game (the trial) fitted to his fist's picture, 5% small; otherwise the drawn box. */
const strikeShape = (ctx, b, name, t) => (ctx.playerShape
  ? hitRects(STRIKE_SHEET, strikeClip(name), hitAt(strikeClip(name), t), b.x + b.w / 2, b.y + b.h, b.facing || 1, KIND)
  : strikeArea(b, name, t));

/** A player shot closing on him at body height — the thing he back-dashes from. */
function shotIncoming(ctx, b) {
  const cx = b.x + b.w / 2;
  for (const s of ctx.bullets || []) {
    if (s.enemy || s.life <= 0) continue;
    const dx = cx - s.x;
    if (Math.abs(dx) > STRIKE_ATK.backSense || Math.sign(s.vx) !== Math.sign(dx)) continue;
    if (s.y >= b.y && s.y <= b.y + b.h) return Math.sign(dx);
  }
  return 0;
}

function strikeAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, p = ctx.player, a = ctx.arena;
    const groundY = (a ? a.floorY : ctx.floorY) - b.h;
    const fs = b.fs || (b.fs = {
      mode: 'stalk', t: rnd(...STRIKE_ATK.rest[layer]), hits: 0, vy: 0, chase: 0, cool: 0,
    });
    const pcx = p.x + 12, bcx = b.x + b.w / 2, pb = ctx.playerBox;
    const toward = Math.sign(pcx - bcx) || 1;
    const gap = Math.abs(pcx - bcx);
    // Above him and close in x — the state that layer 2's anti-air punishes.
    const overhead = (p.y + PH) < b.y + b.h * 0.4 && gap < STRIKE_ATK.reach * 1.4;
    const atWall = () => b.x <= ctx.bounds.x0 || b.x + b.w >= ctx.bounds.x1;
    const clamp = () => { b.x = Math.max(ctx.bounds.x0, Math.min(ctx.bounds.x1 - b.w, b.x)); };
    const go = (mode, clip, dir = fs.dir) => {
      fs.mode = mode; fs.dir = dir;
      const lead = STRIKE_WINDUPS[clip]?.(strikeClip(clip));
      playClip(b, clip, true, lead ? slowFor(ctx, lead) : null);
    };
    const toStalk = () => {
      fs.mode = 'stalk';
      fs.t = rnd(...STRIKE_ATK.rest[layer]);
      fs.guard = STRIKE_ATK.guardFrames[layer];
      playClip(b, 'walk');
    };
    if (!b.clip) playClip(b, 'idle');
    const t = b.clipT;                 // this step's place in the clip showing
    const c = strikeClip(b.clip);
    const ended = t + 1 >= clipLen(c, b);   // this is the clip's last step
    if (fs.cool > 0) fs.cool--;
    let face = b.facing || toward;

    switch (fs.mode) {
      // KNOCKED DOWN by a psychic bag (see knockDown), then up and dizzy.
      case 'down': {
        b.y = groundY;
        face = fs.dir;
        if (!ended) break;
        fs.mode = 'dizzy';
        fs.t = STRIKE_HAZ.dazeFrames[fs.stage];
        playClip(b, fs.stage === 2 ? 'dizzyHard' : 'dizzy', true);
        break;
      }

      case 'dizzy': {
        b.y = groundY;
        face = fs.dir;
        if (--fs.t > 0) break;
        b.staggerEnd = b.anim;
        toStalk();
        break;
      }

      case 'stalk': {
        face = faceAfterRear(b, pb);
        b.y = groundY;
        // The player standing INSIDE him: he hops back out, still facing the
        // same way — unless his back is to a wall, when he walks on through.
        // Otherwise he walks in and stops at punching distance.
        const inside = pb.x < b.x + b.w && pb.x + pb.w > b.x && pb.y + pb.h > b.y;
        const wallBehind = face > 0 ? b.x <= ctx.bounds.x0 + 1 : b.x + b.w >= ctx.bounds.x1 - 1;
        if (inside && !wallBehind && !fs.cool) {
          fs.cool = STRIKE_ATK.backCool;
          go('back', 'back', -face);
          break;
        }
        if (inside || gap > STRIKE_ATK.reach) b.x += face * STRIKE_ATK.walk[layer];
        clamp();
        // L2+: he covers himself while walking, so chipping him down from
        // across the room stops being free.
        if (STRIKE_ATK.guardFrames[layer] && fs.guard > 0) fs.guard--;
        playClip(b, b.guard > 0 ? 'guard' : 'walk');
        // THE DODGE. A shot closing in, and he skips back out of its way.
        const from = fs.cool ? 0 : shotIncoming(ctx, b);
        if (from) {
          fs.cool = STRIKE_ATK.backCool;
          if (Math.random() < STRIKE_ATK.backChance[layer]) { go('back', 'back', from); break; }
        }
        if (--fs.t > 0) break;

        if (layer >= 2 && overhead) { go('riseReady', 'riseReady', face); break; }
        if (layer >= 3 && gap > STRIKE_ATK.blastFar && Math.random() < 0.5) {
          if (Math.random() < 0.5) go('blast', 'blast', face);
          else go('spinReady', 'spinReady', face);
          break;
        }
        if (gap <= STRIKE_ATK.reach) go('jabReady', 'jabReady', face);
        else go('lean', 'lean', face);
        break;
      }

      // He faces the player while he skips back away from them.
      case 'back': {
        face = -fs.dir;
        b.x += fs.dir * STRIKE_ATK.backSpeed;
        b.y = groundY;
        clamp();
        if (ended || atWall()) toStalk();
        break;
      }

      // L3's mid-string dash to the other side; it ends in a fresh jab string.
      case 'dash': {
        face = fs.dir;
        b.x += fs.dir * STRIKE_ATK.dash[layer];
        b.y = groundY;
        if (gap <= STRIKE_ATK.reach || atWall()) {
          clamp();
          go('jabReady', 'jabReady', toward);
        }
        break;
      }

      case 'jabReady': {
        face = fs.dir;
        b.y = groundY;
        if (!ended) break;
        fs.hits = STRIKE_ATK.jabs[layer];
        go('jab', 'jab');
        break;
      }

      // One straight jab is one play of the clip: it lands on its hit step,
      // and the next starts when it ends.
      case 'jab': {
        face = fs.dir;
        b.y = groundY;
        if (t === c.hits[0].step && boxHitsPlayer(ctx, strikeShape(ctx, b, 'jab', t))) {
          ctx.hurt(bcx, STRIKE_ATK.jabDamage);
        }
        if (!ended) break;
        if (--fs.hits > 0) { playClip(b, 'jab', true); break; }
        // L3 can cancel the string into a dash and finish from the other side.
        if (layer >= 3 && Math.random() < 0.4) { go('dash', 'walk', -fs.dir); break; }
        go('back', 'back', -fs.dir);
        break;
      }

      // Rocks back, glove cocked behind him — the lunge's warning.
      case 'lean': {
        face = fs.dir;
        b.y = groundY;
        if (!ended) break;
        fs.left = STRIKE_ATK.lungeDist;
        fs.hit = false;
        go('lunge', 'lunge');
        ctx.sfx('punch', { pitch: 0.8 });
        break;
      }

      case 'lunge': {
        face = fs.dir;
        b.x += fs.dir * STRIKE_ATK.lungeSpeed;
        b.y = groundY;
        clamp();
        fs.left -= STRIKE_ATK.lungeSpeed;
        if (!fs.hit && t >= c.hits[0].step && boxHitsPlayer(ctx, strikeShape(ctx, b, 'lunge', t))) {
          fs.hit = true;
          ctx.hurt(bcx, STRIKE_ATK.lungeDamage);
        }
        if (fs.left <= 0 || atWall()) go('recover', 'recover');
        break;
      }

      case 'recover': {
        b.y = groundY;
        if (ended) toStalk();
        break;
      }

      case 'riseReady': {
        face = fs.dir;
        b.y = groundY;
        if (!ended) break;
        fs.vy = STRIKE_ATK.riseVy;
        fs.chase = STRIKE_ATK.riseChase;
        go('rise', 'rise');
        break;
      }

      case 'rise': {
        b.y += fs.vy;
        fs.vy += STRIKE_ATK.riseGrav;
        // "Chases upward once before he lands" — a second beat of lift if the
        // player is still above him when the first one runs out of steam.
        if (fs.vy > 0 && fs.chase > 0 && overhead) {
          fs.chase--;
          fs.vy = STRIKE_ATK.riseVy * 0.8;
        }
        if (t >= c.hits[0].step && boxHitsPlayer(ctx, strikeShape(ctx, b, 'rise', t))) {
          ctx.hurt(bcx, STRIKE_ATK.riseDamage);
        }
        if (b.y >= groundY) {
          b.y = groundY;
          toStalk();
        }
        break;
      }

      // The shot leaves from the drawn spawn point, on that frame's step.
      case 'blast': {
        face = fs.dir;
        b.y = groundY;
        const sp = c.spawns[0];
        if (sp && t === (b.slow ? b.slow.len : sp.step)) {
          const o = pointAt(sp, bcx, b.y + b.h, face);
          const v = aimAt(o.x, o.y, p.x + 12, p.y + PH / 2);
          ctx.shoot({
            x: o.x, y: o.y,
            vx: v.x * STRIKE_ATK.blastSpeed, vy: v.y * STRIKE_ATK.blastSpeed,
            radius: 4, damage: 2, color: b.primary, rim: '#080810', core: '#FFCEAD', shape: 'spark', life: 240,
          });
        }
        if (ended) toStalk();
        break;
      }

      case 'spinReady': {
        face = fs.dir;
        b.y = groundY;
        if (!ended) break;
        fs.t = STRIKE_ATK.spinFrames;
        go('spin', 'spin');
        break;
      }

      case 'spin': {
        b.x += fs.dir * STRIKE_ATK.spinSpeed;
        // Head height, so it cannot simply be jumped — it has to be slid under
        // or stepped around at a wall.
        b.y = groundY - 12;
        if (b.x <= ctx.bounds.x0) { b.x = ctx.bounds.x0; fs.dir = 1; }
        if (b.x + b.w >= ctx.bounds.x1) { b.x = ctx.bounds.x1 - b.w; fs.dir = -1; }
        face = fs.dir;
        if (t >= c.hits[0].step && boxHitsPlayer(ctx, strikeShape(ctx, b, 'spin', t))) {
          ctx.hurt(bcx, STRIKE_ATK.spinDamage);
        }
        if (--fs.t > 0) break;
        b.y = groundY;
        toStalk();
        break;
      }
    }

    b.facing = face;
    b.clipT++;

    // THE GUARD IS READ BY THE BULLET LOOP, not applied here. `b.guard` above
    // zero is what makes the next player shot reflect instead of land — see
    // stepBullets, which zeroes it on the reflect.
    //
    // That zero is how the spend travels BACK: the bullet loop cannot see `fs`,
    // so the stance notices its published copy went missing and drops itself.
    // Without this the next frame would republish the stance and the guard
    // would reflect forever.
    if (fs.guard > 0 && b.guard === 0) fs.guard = 0;
    b.guard = fs.guard > 0 ? fs.guard : 0;
  };
}

export const FIGHTS = {
  proto: {
    attack: { 1: { step: coreAttack(1) }, 2: { step: coreAttack(2) }, 3: { step: coreAttack(3) } },
    hazard: { 1: { step: coreHazard(1) }, 2: { step: coreHazard(2) }, 3: { step: coreHazard(3) } },
  },

  blaze: {
    attack: { 1: { step: blazeAttack(1) }, 2: { step: blazeAttack(2) }, 3: { step: blazeAttack(3) } },
    hazard: { 1: { step: blazeHazard(1) }, 2: { step: blazeHazard(2) }, 3: { step: blazeHazard(3) } },
  },

  tempest: {
    attack: {
      1: { step: tempestAttack(1) }, 2: { step: tempestAttack(2) }, 3: { step: tempestAttack(3) },
    },
    hazard: {
      1: { step: tempestHazard(1) }, 2: { step: tempestHazard(2) }, 3: { step: tempestHazard(3) },
    },
  },

  volt: {
    attack: { 1: { step: voltAttack(1) }, 2: { step: voltAttack(2) }, 3: { step: voltAttack(3) } },
    hazard: { 1: { step: voltHazard() }, 2: { step: voltHazard() }, 3: { step: voltHazard() } },
  },

  // STRIKE MAN — all three attack layers and all three hazard layers built.
  strike: {
    attack: {
      1: { step: strikeAttack(1) }, 2: { step: strikeAttack(2) }, 3: { step: strikeAttack(3) },
    },
    hazard: {
      1: { step: strikeHazard(1) }, 2: { step: strikeHazard(2) }, 3: { step: strikeHazard(3) },
    },
  },

  /** THORN MAN — the vine grab (attacks) and the ground cover (hazards). */
  thorn: {
    attack: { 1: { step: thornAttack(1) }, 2: { step: thornAttack(2) }, 3: { step: thornAttack(3) } },
    hazard: { 1: { step: thornHazard(1) }, 2: { step: thornHazard(2) }, 3: { step: thornHazard(3) } },
  },
};

/**
 * THORN MAN — the ground cover, which RETREATS from you rather than firing at
 * you. It is the first hazard in the game that the player clears instead of
 * dodges, and every part of it is a reaction to something they did.
 *
 * L1 "Arena starts with 8 Ground cover tiles fully grown on the floor, covering
 *    the full width of the arena. Player damage sources that travel within 1
 *    standing player height of a ground cover tile 'scare' the growth to
 *    recede for 5 seconds. At level 1 ground cover will only cause a slightly
 *    noticeable movement speed drop."
 * L2 "First instance of player damage source nearby causes the ground cover
 *    to mostly recede instead of fully recede. 2nd damage source within 1s
 *    caused it to fully recede for the normal duration."
 *
 * THE SCARE IS PROXIMITY, NOT A HIT. "Travel within one standing player height"
 * — so a shot that sails over the floor clears it, and the player is spending
 * ammunition on the ROOM rather than on the boss. That is the whole trade the
 * fight is built on, and it is why the test is against every live player bullet
 * each frame rather than against a collision.
 *
 * LAYER 2 INVERTS THE COST. At L1 one shot buys a bare tile; at L2 one shot
 * buys stubble and it takes two inside a second to bare it. The same input now
 * costs twice as much — so the layer does not make the floor faster or wider,
 * it makes clearing it a decision about whether you can afford to.
 */
/**
 * THORN MAN'S ATTACKS — the owner's fields of 3 Nov 2026.
 *
 * L1 "Shoots a pair of large straight vines directly at the player's current
 *    location. On hit: constrict for several seconds, reel the player in, then
 *    toss diagonally to the far wall — heavy damage on wall contact. On miss:
 *    pulls the boss to that point and fires again, up to 3 times before a
 *    cooldown."
 * L2 "...increase the consecutive grab attempts from 3 to 4 and add an attack
 *    cycle where the boss uses a random foreground Phillips head tile to
 *    grapple onto, rapidly pulling himself to it, and throwing a spread of 3
 *    leaf-like kunai toward the player."
 * L3 "...now 5-way kunai and the 4 consecutive grab attempts steadily increase
 *    speed until next cooldown."
 * Poison (his boss notes): "while poisoned kunai fall with a much steeper angle".
 *
 * THE GRAB HOLDS YOU (owner's answer): about two seconds held and unable to
 * act, then reeled in and thrown. It is a grab, not an attribute — the
 * constrict tint shows while it lasts — and it only takes a player who is
 * not flickering from a hit. `ctx.hold(x, y)` pins the player's middle there
 * for one step; the fight asserts it every step it wants him held, so
 * nothing can leave him stuck.
 *
 * A MISS ALWAYS REACHES A SURFACE (owner's answer): the vine flies on until it
 * meets the floor, a wall or the ceiling, and he zips there, clinging briefly
 * to a wall or the ceiling before he fires again.
 */
const THORN_ATK = {
  tries: { 1: 3, 2: 4, 3: 4 },
  vineSpeed: 5,            // px a step: the slowest a vine flies, and a tile vine's speed
  // HOW LONG A VINE FLIES (bug, build 1217): "the player with base speed
  // stats and no weapon enhancements should just barely be able to out run
  // the first grapple but not subsequent grapple in the set". Every vine is
  // aimed at the player's feet and lands there, so it never flies on past
  // him. Its flight takes exactly as long as a player already walking at
  // base speed needs to clear that spot, times this: just over 1 is "just
  // barely". The first try aims where he stands; later tries aim where he
  // will be by then, so running straight on no longer saves him.
  escapeSlack: 1.25,
  speedUp: 0.25,           // L3: each try this much faster than the last
  pair: 5,                 // px between the two vines
  // The grab is a little STINGY, like every enemy shot (bug, build 1217: it
  // reached too far): the player's hitbox, this many pixels smaller each side.
  grabInset: 1,
  hold: 120,               // "constrict for several seconds", held
  reel: 4,                 // px a step toward his arm
  tossVx: 5,               // the throw: this fast sideways...
  tossRise: 0.45,          // ...and this much of it upward — a diagonal
  wallDamage: 4,           // "heavy damage on wall contact"
  zip: 6,
  cool: { 1: 120, 2: 100, 3: 90 },
  tileChance: 0.5,         // L2+: a tile cycle instead of the vine cycle
  tileFade: 30,
  kunai: { 2: 3, 3: 5 },
  kunaiSpeed: 2.8,
  kunaiSpread: 0.28,       // radians between neighbors
  kunaiSteep: 0.6,         // Poisoned: this much of the way to straight down
  kunaiDamage: 1,
  gravity: 0.3,
};

/**
 * HIS DRAWING SETS HIS TIMING, as the Fighting boss's does: how long the tell
 * lasts (`aim`), where the vines leave from (its spawn point), how long he
 * clings, and where and when the kunai leave (`throw`) are read from
 * `design/sprites/boss-thorn-body.sprite`. What stays above is not animation.
 */
const THORN_SHEET = 'boss:thorn:body';
const thornClip = (name) => clipOf(THORN_SHEET, name);
/** The fight's mode, as the clip that shows it. */
const THORN_CLIP = {
  idle: 'idle', aim: 'aim', shoot: 'shoot', zip: 'zip', cling: 'cling',
  held: 'hold', toss: 'toss', tileIn: 'idle', throw: 'throw', fall: 'fall',
};

/** Does the straight line from (x0, y0) to (x1, y1) cross the box at all? Exact, so a fast vine cannot skip over him. */
function segmentHitsBox(x0, y0, x1, y1, r) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - r.x], [dx, r.x + r.w - x0], [-dy, y0 - r.y], [dy, r.y + r.h - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

function thornAttack(layer) {
  return (ctx) => {
    const b = ctx.boss, p = ctx.player, a = ctx.arena, pb = ctx.playerBox;
    const floorY = a ? a.floorY : ctx.floorY, ceilY = (a ? a.ceilY : 0) + 4;
    const groundY = floorY - b.h;
    const fs = b.fs || (b.fs = { mode: 'idle', t: 60, tries: 0, n: 0, vy: 0 });
    const bcx = b.x + b.w / 2;
    // The shuriken the vines leave from: the `aim` clip's spawn point.
    const arm = () => pointAt(thornClip('aim').spawns[0], bcx, b.y + b.h, b.facing || 1);
    const speedK = layer >= 3 ? 1 + THORN_ATK.speedUp * fs.n : 1;
    const pcx = pb.x + pb.w / 2, pcy = pb.y + pb.h / 2;
    const wallL = ctx.bounds.x0, wallR = ctx.bounds.x1;
    const pairOf = (ox, oy, x, y) => {
      // The two vines, side by side across their line of flight.
      const d = aimAt(ox, oy, x, y), nx = -d.y * THORN_ATK.pair / 2, ny = d.x * THORN_ATK.pair / 2;
      return [{ x0: ox + nx, y0: oy + ny, x1: x + nx, y1: y + ny }, { x0: ox - nx, y0: oy - ny, x1: x - nx, y1: y - ny }];
    };
    const startAim = () => {
      fs.mode = 'aim';
      fs.t = fs.aimLen = warnFor(ctx, Math.max(8, Math.round(thornClip('aim').total / speedK)));
    };
    const toFall = () => { fs.mode = 'fall'; fs.vy = 0; b.vines = null; };
    b.vines = null;

    switch (fs.mode) {
      case 'idle': {
        b.facing = faceAfterRear(b, pb);
        b.y = groundY;
        if (--fs.t > 0) break;
        fs.n = 0;
        const tiles = a?.tiles || [];
        if (layer >= 2 && tiles.length && Math.random() < THORN_ATK.tileChance) {
          fs.tile = tiles[Math.floor(Math.random() * tiles.length)];
          fs.mode = 'tileIn'; fs.t = THORN_ATK.tileFade;
        } else {
          fs.tries = THORN_ATK.tries[layer];
          startAim();
        }
        break;
      }

      // Pointing at you — the tell. The target is taken when the vines fly.
      case 'aim': {
        if (b.y >= groundY) b.facing = faceAfterRear(b, pb);
        else b.facing = pcx < bcx ? -1 : 1;     // clinging: he can twist round
        if (--fs.t > 0) break;
        const o = arm();
        // The flight: as long as a walking player needs to clear the spot.
        const steps = Math.max(1, Math.round(
          (pb.w / 2 - THORN_ATK.grabInset) / FEEL.moveSpeed * THORN_ATK.escapeSlack / speedK));
        // The first try aims at his feet; later ones where his feet will be.
        const tx = pcx + (fs.n > 0 ? (p.vx || 0) * steps : 0), ty = pb.y + pb.h;
        const d = aimAt(o.x, o.y, tx, ty);
        const sp = Math.max(THORN_ATK.vineSpeed, Math.hypot(tx - o.x, ty - o.y) / steps);
        fs.vine = { ox: o.x, oy: o.y, x: o.x, y: o.y, dx: d.x, dy: d.y, sp, toTile: null };
        fs.mode = 'shoot';
        ctx.sfx('whip', { pitch: 0.7 });
        break;
      }

      case 'shoot': {
        const v = fs.vine, sp = v.sp || THORN_ATK.vineSpeed * speedK;
        const x0 = v.x, y0 = v.y;
        v.x += v.dx * sp; v.y += v.dy * sp;
        // Everything the tip passed this step, against the player's hitbox
        // made a pixel smaller — a fast vine must not skip over him, and a
        // near miss must look like one.
        const g = THORN_ATK.grabInset;
        const caught = segmentHitsBox(x0, y0, v.x, v.y,
          { x: pb.x + g, y: pb.y + g, w: pb.w - 2 * g, h: pb.h - g });
        if (!v.toTile && ctx.playerInvuln === 0 && caught) {
          fs.mode = 'held'; fs.t = THORN_ATK.hold;
          fs.grip = { x: pcx, y: pcy };
          ctx.status('constrict', THORN_ATK.hold, { step: FEEL.stunPlayerStep, src: 'vine' });
          ctx.sfx('slide', { pitch: 0.7 });
          b.vines = pairOf(v.ox, v.oy, v.x, v.y);
          ctx.hold(fs.grip.x, fs.grip.y);
          break;
        }
        // A surface: the floor, a wall or the ceiling — or the tile it was sent at.
        let at = null;
        if (v.toTile && Math.hypot(v.x - v.toTile.x, v.y - v.toTile.y) <= sp) at = { x: v.toTile.x, y: v.toTile.y, on: 'tile' };
        // Where the tip CROSSED the floor this step, not where a fast step overshot to.
        else if (v.y >= floorY) at = { x: x0 + (v.x - x0) * ((floorY - y0) / ((v.y - y0) || 1)), y: floorY, on: 'floor' };
        else if (v.x <= wallL) at = { x: wallL, y: v.y, on: 'wallL' };
        else if (v.x >= wallR) at = { x: wallR, y: v.y, on: 'wallR' };
        else if (v.y <= ceilY) at = { x: v.x, y: ceilY, on: 'ceil' };
        b.vines = pairOf(v.ox, v.oy, at ? at.x : v.x, at ? at.y : v.y);
        if (!at) break;
        fs.anchor = at;
        fs.mode = 'zip';
        break;
      }

      // Pulled along his own vine to where it struck.
      case 'zip': {
        const at = fs.anchor;
        // Where his body ends up: feet on the floor, back to a wall, head to
        // the ceiling, or hanging centered on a tile.
        const tx = at.on === 'wallL' ? wallL : at.on === 'wallR' ? wallR - b.w : Math.max(wallL, Math.min(wallR - b.w, at.x - b.w / 2));
        const ty = at.on === 'floor' ? groundY : at.on === 'ceil' ? ceilY
          : Math.max(ceilY, Math.min(groundY, at.y - b.h / 2));
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), sp = THORN_ATK.zip * speedK;
        if (d > sp) { b.x += dx / d * sp; b.y += dy / d * sp; }
        else { b.x = tx; b.y = ty; }
        const o = arm();
        b.vines = pairOf(o.x, o.y, at.x, at.y);
        if (d > sp) break;
        fs.n++;
        if (at.on === 'tile') { fs.mode = 'throw'; playClip(b, 'throw', true, slowFor(ctx, thornClip('throw').spawns[0].step)); break; }
        fs.tries--;
        fs.mode = 'cling'; fs.t = at.on === 'floor' ? 10 : thornClip('cling').total;
        playClip(b, 'cling', true);
        break;
      }

      case 'cling': {
        if (--fs.t > 0) break;
        if (fs.tries > 0) startAim();
        else toFall();
        break;
      }

      // HELD, then REELED IN, then THROWN at the far wall.
      case 'held': {
        const o = arm();
        if (--fs.t > THORN_ATK.hold / 2) {
          ctx.hold(fs.grip.x, fs.grip.y);
        } else {
          const d = Math.hypot(o.x - fs.grip.x, o.y - fs.grip.y);
          if (d > 14) {
            fs.grip.x += (o.x - fs.grip.x) / d * THORN_ATK.reel;
            fs.grip.y += (o.y - fs.grip.y) / d * THORN_ATK.reel;
          } else if (fs.t <= 0) {
            // The far wall is the one he is not standing nearer.
            fs.toss = bcx < (wallL + wallR) / 2 ? 1 : -1;
            fs.mode = 'toss';
          }
          ctx.hold(fs.grip.x, fs.grip.y);
        }
        b.vines = pairOf(o.x, o.y, fs.grip.x, fs.grip.y);
        break;
      }

      case 'toss': {
        const lo = (a ? a.x0 : wallL) + 12, hi = (a ? a.x1 : wallR) - 12;
        fs.grip.x += fs.toss * THORN_ATK.tossVx;
        fs.grip.y = Math.max(ceilY + 12, fs.grip.y - THORN_ATK.tossVx * THORN_ATK.tossRise);
        if (fs.grip.x <= lo || fs.grip.x >= hi) {
          fs.grip.x = Math.max(lo, Math.min(hi, fs.grip.x));
          ctx.hold(fs.grip.x, fs.grip.y);
          ctx.hurt(fs.grip.x - fs.toss * 20, THORN_ATK.wallDamage);
          ctx.shake(2, 12);
          toFall();
          break;
        }
        ctx.hold(fs.grip.x, fs.grip.y);
        break;
      }

      // L2+: a tile in the background comes forward, he grapples to it...
      case 'tileIn': {
        fs.tile.fwd = Math.min(1, (fs.tile.fwd || 0) + 1 / THORN_ATK.tileFade);
        b.facing = faceAfterRear(b, pb);
        if (--fs.t > 0) break;
        const o = arm(), d = aimAt(o.x, o.y, fs.tile.x, fs.tile.y);
        fs.vine = { ox: o.x, oy: o.y, x: o.x, y: o.y, dx: d.x, dy: d.y, toTile: fs.tile };
        fs.mode = 'shoot';
        ctx.sfx('whip', { pitch: 0.7 });
        break;
      }

      // ...and throws a spread of leaf kunai at you from it.
      case 'throw': {
        b.facing = pcx < bcx ? -1 : 1;
        b.vines = pairOf(arm().x, arm().y, fs.tile.x, fs.tile.y);
        const c = thornClip('throw'), sp = c.spawns[0];
        if (b.clipT + 1 >= clipLen(c, b)) { fs.tile.fwd = 0; toFall(); break; }
        if (b.clipT !== (b.slow ? b.slow.len : sp.step)) break;
        const o = pointAt(sp, bcx, b.y + b.h, b.facing);
        const n = THORN_ATK.kunai[layer] || 3;
        let base = Math.atan2(pcy - o.y, pcx - o.x);
        // Poisoned: the whole spread swings most of the way to straight down.
        if (b.status?.poisoned) base += (Math.PI / 2 - base) * THORN_ATK.kunaiSteep;
        for (let i = 0; i < n; i++) {
          const ang = base + (i - (n - 1) / 2) * THORN_ATK.kunaiSpread;
          ctx.shoot({
            x: o.x, y: o.y, vx: Math.cos(ang) * THORN_ATK.kunaiSpeed, vy: Math.sin(ang) * THORN_ATK.kunaiSpeed,
            radius: 3, damage: THORN_ATK.kunaiDamage, color: '#B5DE5A', rim: '#080810', shape: 'bolt', life: 240, art: 'boss:thorn:kunai',
          });
        }
        ctx.sfx('throw');
        break;
      }

      case 'fall': {
        fs.vy += THORN_ATK.gravity;
        b.y += fs.vy;
        if (b.y >= groundY) {
          b.y = groundY;
          fs.mode = 'idle';
          fs.t = THORN_ATK.cool[layer];
        }
        break;
      }
    }
    b.x = Math.max(wallL, Math.min(wallR - b.w, b.x));
    // Publish the clip for GameScene to draw. The aim lasts what the run's warning and
    // layer 3's speed-up make it, so its picture is fitted to the steps it really takes.
    playClip(b, THORN_CLIP[fs.mode] || 'idle', false,
      fs.mode === 'aim' ? { lead: thornClip('aim').total, len: fs.aimLen } : null);
    b.clipT++;
  };
}

/** Bosses that stay burned longer than anyone else: Thorn Man, twice as long (his arena furniture field). */
/**
 * A boss that FLINCHES when hit by one element: his attacks stop for `FEEL.bossFlinchSteps` while
 * his room's hazards carry on. The Fire boss's `arena` field: "Dealing damage to the boss with the
 * granite form or the granite form stones applies flinch" (the Granite Form is the Rock weapon).
 */
export const BOSS_FLINCH = { blaze: 'Rock' };

export const BOSS_BURN_SCALE = { thorn: 2 };

const THORN_HAZ = {
  // "Player damage sources that travel within 1 standing player height" — the
  // player is 24px tall, so that is the number, measured from the top of the
  // grown cover rather than from the floor.
  scareDist: 24,
  hold: SEC * 5,           // "recede for 5 seconds"
  burn: 3,                 // Hot: "stay receded for 3 times the normal duration"
  // Layer 2's two-stage recede: the first scare leaves this much stubble, a
  // second inside `combo` bares it. 45% is "mostly recede" — visibly cut down
  // and still visibly there.
  partial: 0.45,
  combo: SEC,              // "2nd damage source within 1s"
  // "A moderate movement speed drop at full height ... with the slowdown
  // scaled to the height of that tile's ground cover": the speed left at full
  // height, rising to normal on bare floor.
  slowFull: 0.6,
  // Poison: "start growing back like normal but grow significantly slower".
  poisonRegrow: 0.35,
  // A melee swing is tested every step it is out, so one swing would scare a
  // tile on several steps in a row and finish layer 2's two-hit combo alone.
  // A tile takes one melee scare per this many steps.
  meleeGap: 12,
  // "Ground cover receded by bugs has a regrowth rate of 0.5x normal." Applied
  // per tile rather than to COVER.regrowRate, because the same room regrows
  // player-receded cover at the normal rate in the same frame.
  bugRegrow: 0.5,
};


function thornHazard(layer) {
  return (ctx) => {
    const a = ctx.arena;
    if (!a?.cover?.length) return true;
    // He is down: each pod pulls its vine back a segment at a time, then
    // shrinks away. The cover is the room's own and keeps growing back.
    if (ctx.ending) {
      let left = 0;
      for (const pd of a.pods || []) {
        if (pd.state === 'gone' || pd.state === 'wilted') continue;
        left++;
        if (pd.pts?.length > 1) { if (a.t % 3 === 0) pd.pts.length--; continue; }
        pd.pts = null;
        pd.grow -= 1 / SEC;
        if (pd.grow <= 0 || pd.state === 'dead') pd.state = 'gone';
      }
      return left === 0;
    }
    // Layer 3 is layer 2's cover plus the seed pods.
    if (a.pods) stepPods(a, ctx);

    /**
     * THE BUGS KEEP THE FLOOR DOWN, AND THE FLOOR PAYS THEM FOR IT.
     *
     * "The Initial Bug from bug swarm prioritizes keeping all overgrowth
     * receded, has unlimited duration, and every 10-2(bug swarm weapon level)th
     * ground cover fully receded by this bug causes an additional unlimited
     * duration bug to spawn (up to a max of 1 bug per 3 receded ground covers)."
     *
     * THIS REPLACED A TIMER, and the difference is the whole design. The
     * previous wording was "new ones will continue to spawn at their normal
     * rate", so the room spawned a group every `recallFrames` up to a flat cap
     * and the swarm grew while the player did nothing — which is what a
     * playtest reported as bugs appearing endlessly. Population is now DERIVED
     * from tiles actually put down, so a swarm that is working grows and one
     * that is idle does not. `a.bugRecedes` is the counter; `weaponry.js` reads
     * it and decides how many bugs that buys.
     *
     * A GRASS ROOM ANSWERING TO A BUG WEAPON is the type chart showing up as a
     * mechanic rather than as a damage multiplier, and it is the reason this
     * arena is worth carrying a defensive slot into. The allies are the Swarm
     * Caller's; the arena only tells them not to expire and gives them a second
     * job, so a run without that weapon simply never sees this paragraph.
     */
    // DEFERRED: the room has not asked the swarm to stay (`arena.bugsPersist`,
    // set in arena.js), so no bug is sent after the overgrowth.
    for (const ally of a.bugsPersist ? (ctx.run.allies || []) : []) {
      if (ally.owner !== 'swarm_caller') continue;
      // Standing over a tile is what puts it down; the bug does not have to
      // shoot it, because a bug does not shoot.
      const under = coverUnder(a, ally.x);
      if (under && under.grow > 0.05 && ally.y > under.y - 14) {
        scare(under, layer, ctx, true);
        /**
         * WHOSE RECEDE IT WAS. Both the count and the 0.5x regrowth below are
         * about cover "receded by bugs", so the tile has to remember what put
         * it down. Set on the scare and cleared once it has grown back far
         * enough to be worth taking down again.
         */
        under.byBug = true;
        under.regrowMult = THORN_HAZ.bugRegrow;
      }
      /**
       * Steered at the tallest tile still standing, not the nearest. Nearest
       * makes the swarm dither between two neighbors it has already flattened;
       * tallest makes it work the room, which is what "keeping ALL overgrowth
       * recessed" asks for. Ties break toward the closer one so it does not
       * cross the arena past something it could have finished.
       */
      let best = null, bestScore = -1;
      for (const c of a.cover) {
        if (c.grow <= 0.15) continue;
        const score = c.grow * 100 - Math.abs((c.x + c.w / 2) - ally.x) * 0.05;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (best) ally.job = { x: best.x + best.w / 2, y: best.y - 4 };
    }

    for (const c of a.cover) {
      /**
       * "FULLY RECEDED" IS AN EVENT, AND IT IS COUNTED WHERE IT HAPPENS.
       *
       * A bug parked over a tile calls `scare` on every one of the ~7 frames
       * the recede takes, so counting the scare would pay it seven times for
       * one tile. The tile is counted when `grow` actually reaches the floor,
       * once, and re-arms only after it has grown back past halfway — which is
       * also the point the recede stops being the same one.
       */
      if (c.byBug && c.grow <= 0.01 && !c.counted) {
        c.counted = true;
        a.bugRecedes = (a.bugRecedes || 0) + 1;
      }
      if (c.grow > 0.5) { c.byBug = false; c.counted = false; }
      if (c.meleeCool > 0) c.meleeCool--;

      /**
       * HOT BURNS IT BACK. "Applying Hot attribute to an overgrown tile causes
       * the tile to stay receded for 3 times the normal duration."
       *
       * Read off the arena's own patch list rather than from whatever applied
       * it, so ANY source of Hot works — the Blaze Wheel, a fireball the boss
       * left behind, a future weapon nobody has written. Fire beating Grass is
       * a rule about the elements, not about one weapon.
       */
      const hot = (a.patches || []).some((pt) => pt.id === 'hot' && pt.t > 0
        && pt.x < c.x + c.w && pt.x + pt.w > c.x);
      if (hot && c.grow > 0) {
        c.down = Math.max(c.down, THORN_HAZ.hold * THORN_HAZ.burn);
        c.floor = 0;
        c.burned = Math.max(c.burned, THORN_HAZ.hold * THORN_HAZ.burn);
      }

      // THE SCARE. Every live player bullet, against every tile — eight tiles
      // and a handful of bullets, so the pair loop is cheaper than any
      // bookkeeping that would avoid it.
      for (const b of ctx.bullets) {
        if (b.enemy || b.life <= 0) continue;
        if (b.x < c.x - 6 || b.x > c.x + c.w + 6) continue;
        if (b.y < c.y - THORN_HAZ.scareDist || b.y > c.y + c.h + 4) continue;
        /**
         * ONE BULLET IS ONE DAMAGE SOURCE, and remembering that is what makes
         * layer 2 work at all.
         *
         * "2nd damage source within 1s" — but a bullet is not an event, it is
         * an object that exists for a stretch of frames, and a slow one passes
         * a 50px tile for several of them. Without this set, the very next
         * frame of the SAME shot arrived with `since` at 1, satisfied the
         * inside-a-second test, and finished the combo by itself: layer 2 bared
         * a tile in one shot exactly like layer 1, and the whole rung did
         * nothing. Same shape as Simon's Whip's per-crack hit set, and the
         * same reason.
         */
        (b.scaredCover || (b.scaredCover = new Set()));
        if (b.scaredCover.has(c)) break;
        b.scaredCover.add(c);
        scare(c, layer, ctx, false, ctx.elementOf(b.weapon));
        break;
      }

      // MELEE COUNTS TOO — a swing is a player damage source whether or not it
      // hits anything. Every melee weapon's hit test records its box
      // (weaponry.js `enemiesIn`); one scare per tile per `meleeGap` steps.
      if (!c.meleeCool) {
        for (const m of ctx.run.meleeBoxes || []) {
          if (m.x > c.x + c.w + 6 || m.x + m.w < c.x - 6) continue;
          if (m.y + m.h < c.y - THORN_HAZ.scareDist || m.y > c.y + c.h + 4) continue;
          c.meleeCool = THORN_HAZ.meleeGap;
          scare(c, layer, ctx, false, m.element);
          break;
        }
      }

      // STANDING IN IT: a drag on your feet, scaled to how tall the tile is
      // right now. The tallest tile under you wins. (Layer 2's constrict for
      // standing in it went with the owner's rewrite of that field.)
      if (c.grow <= 0.02) continue;
      const box = ctx.playerBox, top = c.y + c.h * (1 - c.grow);
      if (!(box.x + box.w > c.x && box.x < c.x + c.w && box.y + box.h >= top - 1)) continue;
      const slow = 1 - (1 - THORN_HAZ.slowFull) * c.grow;
      ctx.run.coverSlow = Math.min(ctx.run.coverSlow ?? 1, slow);
    }
  };
}

/**
 * THE SEED PODS — his hazard L3 field: "2 large, high hp Seed pods slowly grow
 * on either corner of the arena, at full size a thin vine from each starts
 * incrementing toward the player, constricting them on contact. If pod is
 * defeated then it burst into a 5 way burst of spores, then slowly regrows. If
 * defeated by poison then the pod wilt to browns and tans and doesn't regrow
 * or burst. If damaged by fire damage then vines rapidly recede and if
 * defeated by fire damage engulf in a brief large inferno, de-spawning the pod
 * and leaving behind fresh Hot attribute."
 *
 * A pod is hit like any enemy (GameScene lists the live ones after the boss),
 * and `lastHitElement` is what killed it — the same stamp a boss's weakness
 * death reads. Spores do light damage (owner, 3 Nov 2026).
 */
const THORN_POD = {
  grow: SEC * 8,           // "slowly grow"
  creep: 0.5,              // px a step the vine reaches toward the player, on average
  seg: 6, zig: 3,          // each segment's length, and how far it swings to the side
  reach: 320,
  nick: 3,                 // segments ANY hit on the vine or the pod takes off (owner, 23 Nov 2026)
  recede: 7,               // segments a Fire hit takes off at once: "vines rapidly recede"
  constrict: 90,
  spores: 5, sporeSpeed: 1.6, sporeDamage: 1,
  regrow: SEC * 10,        // "then slowly regrows"
  hot: SEC * 5,
};

function stepPods(a, ctx) {
  const pb = ctx.playerBox;
  a.pods.forEach((pd, i) => {
    const cx = pd.x + pd.w / 2, cy = pd.y + pd.h / 2;
    // Hit this step, on the pod or on its vine (GameScene.hitEnemy marks `vineHit`).
    const hit = pd.hp < pd.lastHp ? (pd.lastHitElement || 'hit') : pd.vineHit;
    pd.lastHp = pd.hp; pd.vineHit = null;
    if (pd.state === 'gone' || pd.state === 'wilted') return;

    if (pd.state === 'dead') {               // waiting to regrow
      if (--pd.wait > 0) return;
      Object.assign(pd, { state: 'grow', grow: 0, hp: pd.maxHp, lastHp: pd.maxHp, pts: null, lastHitElement: null });
      return;
    }

    if (pd.hp <= 0) {
      pd.pts = null;
      const el = pd.lastHitElement;
      if (el === 'Poison') { pd.state = 'wilted'; return; }
      if (el === 'Fire') {
        // The inferno: a burst of flame and fresh Hot under it, and the pod is gone.
        pd.state = 'gone';
        ctx.patch('hot', pd.x - 12, a.floorY - 4, pd.w + 24, 4, THORN_POD.hot, { source: 'player' });
        ctx.flash(12, cx / (a.x1 - a.x0), 0.5);
        ctx.sfx('fireball', { pitch: 0.6, dur: 1.5 });
        return;
      }
      // The spores: five, fanned upward and out.
      for (let k = 0; k < THORN_POD.spores; k++) {
        const ang = -Math.PI * (0.1 + 0.8 * (k / (THORN_POD.spores - 1)));
        ctx.shoot({
          x: cx, y: cy, vx: Math.cos(ang) * THORN_POD.sporeSpeed, vy: Math.sin(ang) * THORN_POD.sporeSpeed,
          radius: 3, damage: THORN_POD.sporeDamage, color: '#E7F79C', rim: '#080810', shape: 'bolt', life: 200,
        });
      }
      ctx.sfx('enemyDie', { pitch: 0.8 });
      pd.state = 'dead'; pd.wait = THORN_POD.regrow;
      return;
    }

    if (pd.grow < 1) { pd.grow = Math.min(1, pd.grow + 1 / THORN_POD.grow); return; }

    // Full size: the vine grows a segment at a time, each one aimed at where
    // the player is now, so the vine left behind keeps the path it took. Shot,
    // it loses its newest segments; Fire takes far more.
    const pts = pd.pts || (pd.pts = zigStart(cx, cy));
    if (hit) pts.length = Math.max(1, pts.length - (hit === 'Fire' ? THORN_POD.recede : THORN_POD.nick));
    const inBox = (q) => q.x > pb.x - 2 && q.x < pb.x + pb.w + 2 && q.y > pb.y - 2 && q.y < pb.y + pb.h + 2;
    let tip = pts[pts.length - 1];
    pd.creep = (pd.creep || 0) + THORN_POD.creep;
    if (pd.creep >= THORN_POD.seg && !inBox(tip) && (pts.length - 1) * THORN_POD.seg < THORN_POD.reach) {
      pd.creep = 0;
      zigStep(pts, pb.x + pb.w / 2, pb.y + pb.h / 2, THORN_POD.seg, THORN_POD.zig);
      tip = pts[pts.length - 1];
      // Every segment can be shot: a small box GameScene lists with the pods.
      tip.foe = { x: tip.x - 3, y: tip.y - 3, w: 6, h: 6, hp: 1, vineOf: pd, isPod: true, isBoss: true, status: {} };
    }
    if (pts.length > 1 && inBox(tip)) {
      ctx.status('constrict', THORN_POD.constrict, { step: FEEL.stunPlayerStep, src: `pod:${i}` });
    }
  });
}

/** The tile under a world x, or null. */
function coverUnder(a, x) {
  return a.cover.find((c) => x >= c.x && x < c.x + c.w) || null;
}

/**
 * Push one tile down. Layer 1 bares it outright; layer 2 takes two scares
 * inside a second, and `since` is what remembers the first one.
 *
 * A BUG ALWAYS BARES IT. The swarm's whole job here is "keeping all overgrowth
 * recessed", and making it fight the same two-stage rule the player's own shots
 * do would mean the answer to layer 2 was to bring more bugs rather than to
 * bring bugs — which is a difference the player cannot see and would not enjoy.
 */
function scare(c, layer, ctx, byBug, element) {
  const full = byBug || layer < 2 || c.since <= THORN_HAZ.combo;
  if (element === 'Poison') c.regrowMult = THORN_HAZ.poisonRegrow;
  c.floor = full ? 0 : THORN_HAZ.partial;
  c.down = Math.max(c.down, THORN_HAZ.hold);
  if (c.since > 6) ctx.sfx('slide', { pitch: 1.5 });
  c.since = 0;
}

/** The behavior for a boss at a layer, or null if that layer is undesigned. */
export const fightFor = (bossId, layer) => {
  const f = FIGHTS[bossId];
  if (!f) return { attack: null, hazard: null };
  // Layers fall BACK, never forward: a layer-3 boss with no layer-3 content
  // fights at the hardest layer actually written rather than standing idle.
  const pick = (table) => {
    for (let l = layer; l >= 1; l--) if (table[l]) return table[l];
    return null;
  };
  return { attack: pick(f.attack), hazard: pick(f.hazard) };
};

/**
 * Does this boss actually FIGHT, or is he a rectangle you shoot at?
 *
 * Twelve of the seventeen have no attack loop written. Standing still while
 * the player empties a clip into you is not an easy fight, it is NO fight, and
 * a playtester who walks through that door has spent a minute of their session
 * on content that cannot tell them anything. `PLAYABLE_BOSSES` in bosses.js is
 * what keeps them out of a shipped run.
 *
 * LAYER 1 IS THE RIGHT QUESTION, not "any layer". `fightFor` falls back
 * downward, so a boss with a layer-1 attack has one at every layer — checking
 * the floor is therefore checking all three, and it is also the layer of a
 * first encounter, which is the one a new save will actually meet.
 *
 * Derived, never listed. The day a boss gains an attack loop he appears in a
 * playtester's bag with no edit here or anywhere else.
 */
export const hasFight = (bossId) => !!fightFor(bossId, 1).attack;
