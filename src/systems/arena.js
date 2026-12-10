/**
 * ARENAS — the sealed room a boss is fought in.
 *
 * A run alternates between two kinds of space:
 *
 *   AREA    the endless procedural stream. Its background is themed to the
 *           boss whose door is coming, so the arena is foreshadowed before you
 *           ever reach it.
 *   ARENA   exactly one screen, walled left and right, floored and ceilinged.
 *           Camera locked. No ambient minions. The boss and its hazards only.
 *
 * The door does not open into the arena — it WARPS you there. Contact freezes
 * everything, fades to black, builds the room while nothing is visible, then
 * fades back in and resumes. Nothing should ever be seen half-constructed.
 *
 * On the boss's death a WRAP DOOR appears, which warps back out to a fresh area
 * themed to the next boss in the bag.
 *
 * ONE SCREEN WIDE is deliberate: it matches the NES boss rooms this is modelled
 * on, it means the camera never has to make a decision, and it guarantees the
 * whole fight is always visible.
 */

import { VIEW_H } from '../config/display.js';
import { hexNum } from './assets.js';
import { snesLevel } from './snes.js';
import * as Attr from './attributes.js';
import { TSUNAMI } from './tsunami.js';
import { mix } from './sfx.js';
import { clipOf, cellAt } from './frame-data.js';

/**
 * The Water boss's layer-3 wall spike balls, as the heights of their middles.
 * Owner, 20 Nov 2026: "the spike wall should only continue as tall as the waves
 * max height, minus one spike ball, allowing for a small safe spot along the
 * wall". So they run from the water up to one ball below the tallest wave, 12
 * apart. The drawing, the plain shapes and the hurt check all read these.
 */
export const WALL_SPIKE_GAP = 12, WALL_SPIKE_R = 5;
export function wallSpikeRows(a) {
  const top = a.floorY - TSUNAMI.boss.curl[0].h + WALL_SPIKE_GAP, rows = [];
  for (let y = a.floorY - 14; y - WALL_SPIKE_R >= top; y -= WALL_SPIKE_GAP) rows.push(y);
  return rows;
}

/** Frames for each stage of the warp. Fade out, build, fade in. */
export const WARP = { out: 16, hold: 6, in: 18 };

/**
 * THE BOSS DOOR IS A CEREMONY, AND THE TRACKER TIMES IT.
 *
 * "Slow fade to black over 3s, builds the room behind full black, then fades
 * back in 3s. Fade in the boss arena background for 1s then fade in arena
 * furniture for 1s, then have the boss beam down as an elementally appropriate
 * beam of light before unfreezing everything."
 *
 * So the three seconds back in are the three stages, one second each — the room
 * first, then what is in it, then who. Read the sentence that way and the "3s"
 * and the "1s then 1s" agree instead of adding up to five.
 *
 * ONLY THE BOSS DOOR GETS THIS. The wrap door back out to the overworld keeps
 * WARP above: it is the same mechanism but the opposite moment — leaving a room
 * you have finished, with no room to introduce and nobody to arrive.
 */
export const ARENA_WARP = { out: 180, hold: 6, bg: 60, furn: 60, beam: 60 };

/**
 * Build the sealed room for a boss.
 *
 * `floorY` matches the area's ground line so the player's footing does not jump
 * across the transition, and the walls sit exactly on the screen edges.
 */
export function makeArena(bossDef, layer, viewW, floorY) {
  const a = {
    boss: bossDef,
    layer,
    x0: 0,
    x1: viewW,
    floorY,
    ceilY: 0,
    // Per-boss furniture, built by FURNITURE below.
    platforms: [],
    turrets: [],
    // Terrain attributes (Hot ground and the like) live here, not on the boss:
    // they outlive whatever created them.
    patches: [],
    // Rising liquid, as a height above the floor. Blaze Man floods with lava,
    // Tempest Man stands in water — same field, different meaning per boss.
    liquid: null,
    drain: null,
    // A constant push applied to the player each frame (rain, current).
    push: { x: 0, y: 0 },
    // Horizontal component of the rain, -1..1. Set by Tempest Man's hazard
    // loop, and the thing his lightning telegraphs a change to. Null means the
    // room has no weather.
    rainDir: null,
    // The room's own clock, for anything that has to animate without reading
    // the run frame — rain streaks, mainly. Arena-scoped so it restarts with
    // the room rather than carrying a run's worth of offset into it.
    t: 0,
    /**
     * THE ROOM'S BEAT. "All furniture, hazards, and boss layer attacks shall be
     * synched to a common beat" — Volt Man's arena field, and the first room to
     * ask for one. The beat is two seconds (BEAT_LEN).
     *
     * DERIVED FROM `t` RATHER THAN COUNTED SEPARATELY, so a second counter can
     * never drift from the first. `beat` is the frame within the current beat
     * and `beatN` is how many have passed.
     *
     * A BEAT-LOCKED DURATION IS STATED IN BEATS, not in the frames it happens to
     * come to. The tracker states them in beats, so written that way the code
     * and the field agree by construction rather than by arithmetic somebody
     * has to redo — see BEAT in bossFights.js, which is
     * where Volt Man's sweep, wind-up and end-of-sweep sequence are all built
     * from multiples of it. That agreement is the whole point: the platform
     * sets, the panel sweep and the speaker membranes landing together is what
     * makes the room read as one machine rather than as four timers.
     *
     * It exists on every arena and costs nothing in a room that ignores it.
     */
    beat: 0,
    beatN: 0,
    beatLen: BEAT_LEN,
    /**
     * HOW DARK THE ROOM IS, 0 to 1. Volt Man's layer-2 sweep ends by flickering
     * the lights and leaving them out, so the bolts that follow arrive in the
     * dark. Separate from `flash`, which is the opposite gesture and additive —
     * one is the room losing power, the other is something in it going off.
     */
    dim: 0,
    // Hazard state lives here rather than on the boss, because the ambient loop
    // keeps running regardless of what the boss is doing.
    hazards: [],
    // Electrified floor panels and the conductors above them (Volt Man).
    panels: [],
    conductors: [],
    // Visual-only cabinets whose membranes pulse on the beat, so a room built
    // around a rhythm shows you the rhythm. Volt Man only, so far.
    speakers: [],
    // Thorn Man's ground cover: floor tiles that grow back and retreat from
    // damage. Empty everywhere else.
    cover: [],
    // A room that asks summoned allies to stay — Thorn Man's greenhouse. False
    // everywhere else, and the Swarm Caller is the only weapon that reads it.
    bugsPersist: false,
    // Tiles the swarm has put down in THIS room. Thorn Man's fight pays an
    // extra bug per N of them; every other room leaves it at zero. Per-room,
    // so walking into the next arena does not arrive pre-paid.
    bugRecedes: 0,
    // A whole-room light flash, in frames. Tempest Man's lightning telegraphs
    // a rain direction change with one; Volt Man's arcs use it too. Drawn over
    // the room but under the HUD, and it never moves with the shake — a flash
    // that shook would read as a second impact rather than as light.
    flash: 0,
    // How many frames the CURRENT flash was set with, and how hard it burns.
    // Together they let one mechanism cover both a telegraph and a flash bang:
    // see ctx.flash in GameScene and the wash at the end of GameScene.draw.
    flashN: 10,
    flashHard: 0.34,
    // 0-1, how hard the backdrop is glowing right now. Blaze Man's layer-3
    // tell is "the red pixels of the background ebb rapidly" before the flood.
    ebb: 0,
    theme: themeFor(bossDef),
  };
  FURNITURE[bossDef?.id]?.(a, layer, viewW, floorY);
  return a;
}

/**
 * ARENA FURNITURE — the geometry each boss's designed hazards need to exist.
 *
 * Built here rather than in the hazard loop because it is the ROOM, not the
 * event: Proto Mk0's turrets are bolted to the ceiling whether or not they are
 * currently firing, and Tempest Man's drain is in the floor before the water
 * arrives. Only the three bosses whose tracker entries are written have entries;
 * everything else gets a bare room, which is correct rather than missing.
 */
/**
 * ONE BEAT OF THE ROOM, IN FIXED STEPS: TWO SECONDS, by the owner's call of
 * 17 Oct 2026 — one bar of Volt Man's 120-beats-a-minute track, so the room
 * and the music land together. It was one second. Exported because
 * `bossFights.js` states Volt Man's whole sweep in multiples of it, and two
 * declarations of one number is how a hazard quietly stops landing on the beat.
 * The arena owns it because the arena is what has a beat.
 */
export const BEAT_LEN = 120;

/** Frames the plasma lamp holds one lightning shape before jumping to another. */
export const VOLT_LAMP_HOLD = 14;

/**
 * VOLT MAN'S PLATFORM RHYTHM, in BEATS: two sets, each solid for 4 beats and
 * an outline for the next 4 (owner, 23 Nov 2026). `period` is twice `on`, so
 * exactly one set is solid at every moment.
 */
const VOLT_PLATFORM = { on: 4, period: 8 };

/**
 * HOW FAST THORN MAN'S GROUND COVER MOVES — and ONLY that.
 *
 * WHERE THE REST OF ITS NUMBERS LIVE MATTERS. This file owns the room, so it
 * owns how quickly the picture catches up with a decision; `bossFights.js` owns
 * the hazard, so it owns what MAKES the decision — how long a scare holds, what
 * a burn multiplies it by, what standing in it costs. Splitting them that way
 * is what keeps arena.js from having to import the fight table, which is the
 * same boundary Volt Man's panels stamp their own state across.
 *
 * Receding is quick because it is a reaction; growing back is slow because it
 * is the thing the player just bought with a shot, and a window that closes
 * before you can use it was never a window.
 */
const COVER = { recedeRate: 0.14, regrowRate: 0.006 };

const FURNITURE = {
  /**
   * PROTO MK0 — "plain light grey room with a couple of small ceiling turrets".
   * Two turrets, mounted on the ceiling, inset from the walls so their spread
   * covers the room rather than firing into a corner.
   */
  proto(a, layer, viewW) {
    a.turrets = [0.28, 0.72].map((f) => ({
      x: Math.round(viewW * f) - 5, y: a.ceilY, w: 10, h: 7, flash: 0,
    }));
  },

  /**
   * BLAZE MAN — "a few short platforms phase in and out in random places
   * throughout the entire fight as shelter."
   *
   * Phase state is per platform with staggered timers, so shelter appears and
   * disappears independently and you are never left with no option at all. The
   * lava field exists from the start at height 0; only layer 3 raises it.
   */
  blaze(a, layer, viewW, floorY) {
    const n = 3;
    a.platforms = Array.from({ length: n }, (_, i) => ({
      x: Math.round(viewW * (0.18 + 0.3 * i)) - 22,
      y: floorY - 42 - (i % 2) * 26,
      w: 44, h: 5,
      // Solid while `on`; phase timers are staggered so they never all vanish
      // on the same frame.
      on: true, t: 150 + i * 70, hot: 0,
    }));
    a.liquid = { kind: 'lava', h: 0, target: 0, rise: 0.22, hold: 0 };

    // LAYER 3 ONLY — "a small platform that moves up and down just for himself".
    // His own, and marked as such: it never phases out, rocks never fall on it,
    // and the flood's footing guarantee ignores it when it looks for somewhere
    // safe for the PLAYER to stand. A shared platform would have made the
    // flood a fight over one tile.
    if (layer >= 3) {
      a.lift = {
        x: Math.round(viewW * 0.5) - 16, y: floorY - 56,
        w: 32, h: 5, on: true, hot: 0, t: 1e9,
        lift: { base: floorY - 56, amp: 18, phase: 0, rate: 0.018 },
      };
      a.platforms.push(a.lift);
    }
  },

  /**
   * TEMPEST MAN — corner pipes pouring down the walls, knee-deep floor
   * water with an inward current, and a grate-covered central drain with a
   * damaging spike ball sitting on it.
   */
  tempest(a, layer, viewW, floorY) {
    // "Large steel pipes protruding from the walls in the upper corners." They
    // are the spout for the cascade AND the mouth barrels and spike balls
    // arrive from, so the hazard loop reads their positions rather than
    // inventing spawn points that happen to line up.
    a.pipes = [
      { x: a.x0, y: a.ceilY + 16, w: 16, h: 10, dir: 1 },
      { x: a.x1 - 16, y: a.ceilY + 16, w: 16, h: 10, dir: -1 },
    ];
    a.drain = {
      x: Math.round(viewW / 2) - 14, w: 28, y: floorY,
      // The spike ball rides on the grate. Layer 2 also makes the grate itself
      // damaging, per the tracker.
      ball: { x: Math.round(viewW / 2), y: floorY - 7, r: 6, bob: 0 },
      grateHurts: layer >= 2,
    };
    a.liquid = { kind: 'water', h: 9, target: 9, rise: 0.1, hold: 0 };
    // Layer 3: "Both walls are now lined with spike balls." They hurt like a
    // spike bed (his hazard loop), and the tsunami pins the player to them.
    a.wallSpikes = layer >= 3;
  },

  /**
   * VOLT MAN — "a large plasma lamp in the background", a floor of panels that
   * electrify in a sweep, and (layer 2+) overhead conductors.
   *
   * The panels tile the whole floor rather than sitting at chosen spots,
   * because the hazard is a SWEEP: it has to be able to reach anywhere you
   * might stand, and a gap in the tiling would be a permanent safe square that
   * makes the whole mechanic optional.
   */
  volt(a, layer, viewW, floorY) {
    // "SEVERAL PLATFORMS PHASE IN AND OUT IN RANDOM LOCATIONS." Four rather
    // than Blaze Man's three, because here they are not shelter — the hazard is
    // the FLOOR, so a platform is the answer to it, and one too few would turn
    // the sweep from a thing you read into a thing you wait out.
    //
    // Two heights, so a low one and a high one can coexist and a phased-out low
    // platform still leaves a reachable high one. `roam` is what makes them land
    // somewhere new each time they phase back in — see stepArena.
    /**
     * "TWO AT A TIME, THREE SECONDS APART, EACH SET LASTING FIVE SECONDS."
     *
     * Four platforms in two SETS of two, and the sets are what phase — not the
     * individual platforms on their own scattered timers, which is what this
     * was. Set 0 arrives on the beat, set 1 three beats later, each stays five,
     * so the pattern repeats every six seconds with a two-second overlap where
     * all four are up and a moment where only one set is. The player is never
     * left with nothing above the live panel, and the rhythm is one they can
     * count rather than one they have to watch.
     *
     * `beatSet` is what tells stepArena to drive this platform off the room's
     * beat instead of its own countdown; see the phasing block there.
     */
    /**
     * THE OWNER'S PLATFORMS (23 Nov 2026): "A fixed count of 4 platforms, at
     * all times, with 4 others as outlines, spawning anywhere in the middle 50%
     * of the horizontal area with 2 states (dashed outline, on) running every 4
     * beats each". Two sets of four; the set that is an outline is where the
     * next set will be (the owner's answer), so every 4 beats the outlines turn
     * solid and the solid set leaves to become new outlines somewhere else.
     * Three rows, because eight platforms in the middle half of a 320-wide room
     * do not fit on two; each row is a short jump (28px) above the last.
     */
    const ys = [floorY - 38, floorY - 66, floorY - 94];
    a.platforms = Array.from({ length: 8 }, (_, i) => ({
      x: 0, y: ys[0], w: 40, h: 5,
      on: i < 4, t: 0, hot: 0, set: i < 4 ? 0 : 1, low: i % 4 === 0,
      beatSet: { inAt: (i < 4 ? 0 : 1) * VOLT_PLATFORM.on, on: VOLT_PLATFORM.on,
        every: VOLT_PLATFORM.period },
      roam: { x0: Math.round(viewW * 0.25), x1: Math.round(viewW * 0.75) - 40, ys, preview: true },
    }));
    for (const pl of a.platforms) placeAway(a, pl);

    /**
     * THE SPEAKERS ARE THE METRONOME MADE VISIBLE — "two industrial speakers
     * with pulsing membrane pulse every 1s indicating this arena wide beat".
     *
     * A room where everything happens on a beat is only fair if the beat is
     * something you can SEE. Without them the player would have to infer the
     * tempo from the hazard that is already trying to kill them, which is
     * learning the rhythm the expensive way.
     *
     * THEY HANG HIGH, IN THE BACKGROUND, flanking the plasma lamp — not on the
     * floor. The field introduces them in the same breath as the lamp, and it
     * says visual only; a cabinet at floor level is where the player STANDS, so
     * the first thing it did was put him in silhouette against it and the
     * second was look like furniture he ought to be able to land on. Up here
     * they are clear of the highest platform and read as part of the room
     * rather than as something in it.
     */
    a.speakers = [
      { x: a.x0 + 4, y: a.ceilY + 20, w: 22, h: 54 },
      { x: a.x1 - 26, y: a.ceilY + 20, w: 22, h: 54 },
    ];

    const n = 8;
    const pw = Math.floor((a.x1 - a.x0) / n);
    a.panels = Array.from({ length: n }, (_, i) => ({
      x: a.x0 + i * pw, y: floorY - 3, w: pw, h: 3,
      live: 0,      // frames of being energised left
      tell: 0,      // frames of lamp warning left, before it energises
    }));
    /**
     * THE TWO BOLT SPOTS, at 30% and 70% of the room's width. The owner dropped
     * the power cables (17 Oct 2026); the purple bolts still strike at the old
     * cable spots (owner's answer, 23 Nov 2026), down from the ceiling, with
     * nothing drawn there between strikes. `live` stays false: nothing hangs.
     */
    a.conductors = [0.3, 0.7].map((f, i) => ({
      x: Math.round(viewW * f) - 4, y: a.ceilY + 4 + i * 7, w: 8, h: 6,
      cableY: a.ceilY + 3 + i * 7,
      arc: 0, tell: 0, fade: 0,
      live: false,
    }));
  },

  /**
   * STRIKE MAN — "underground fight pit: chain-link cage walls, a stained mat
   * floor, and a background of hanging lamps", with weighted training bags
   * swinging across the room on ceiling rails.
   *
   * The rail is furniture and the bag riding it is a hazard entity, so the
   * rail's height is fixed here and the hazard loop only decides how many bags
   * are on it and how fast they travel.
   */
  strike(a, layer, viewW, floorY) {
    a.rails = [{ y: a.ceilY + 10 }, { y: a.ceilY + 22 }, { y: a.ceilY + 34 }];
  },

  /**
   * THORN MAN — "thorny overgrowth tiles, referred below as ground cover",
   * eight of them covering the full width of the arena.
   *
   * THE FLOOR IS THE FIGHT AND THE FLOOR ANSWERS BACK. Volt Man's panels light
   * up on a schedule you read; these RETREAT from you, so the room is something
   * you clear rather than something you dodge. Every tile is a little state
   * machine — grown, receding, receded, regrowing — and the whole design lives
   * in how long each of those lasts and what pushes a tile between them.
   *
   * `grow` is the single number the renderer and the hazard both read: 1 is
   * fully grown, 0 is bare floor. Everything else is derived from it, so a tile
   * cannot look grown while behaving bare.
   */
  thorn(a, layer, viewW, floorY) {
    const n = 8;
    // Fully grown: chest height at layer 1, slightly taller than the 24px
    // player at layers 2 and 3 (owner, 3 Nov 2026).
    const ch = layer >= 2 ? 26 : 16;
    const tw = Math.floor((a.x1 - a.x0) / n);
    a.cover = Array.from({ length: n }, (_, i) => ({
      x: a.x0 + i * tw,
      // The last tile takes the rounding, so the cover reaches the far wall.
      w: i === n - 1 ? a.x1 - (a.x0 + i * tw) : tw,
      y: floorY - ch, h: ch,
      // "Arena starts with 8 ground cover tiles FULLY GROWN."
      grow: 1,
      // Frames of being held down. Zero means it is growing back.
      down: 0,
      // How much of it is left when it is down — a full recede bares the tile,
      // a partial one leaves stubble you still wade through. Layer 2 is what
      // makes the difference matter.
      floor: 0,
      // Frames since the last scare, for the layer-2 "2nd damage source within
      // 1s" test. Counts up, so a tile nobody has touched is not special-cased.
      since: 999,
      // Burnt by Hot: down three times as long, drawn black with embers.
      burnt: 0,
    }));
    /**
     * BUG-VS-GRASS IS DEFERRED, by the owner's call (Grass is no longer weak to
     * Bug). The room used to ask the Swarm Caller to stay — "for this arena the
     * bug has unlimited duration, but new ones will continue to spawn" — and
     * `thornHazard` read this same flag to send the bugs after the overgrowth.
     *
     * NOTHING WAS DELETED. The Swarm Caller still knows how to persist when a
     * room asks (`weaponry.js`, `bugsPersist`) and `thornHazard` still has the
     * bug errand behind this flag, so bringing the idea back is changing this
     * one line to true. Fire against Grass (Hot) is untouched and unrelated.
     */
    a.bugsPersist = false;
    /**
     * THE PHILLIPS-HEAD TILES — "small square Phillips head shaped tiles are
     * present at various places in the background that will occasionally
     * fade into the foreground for the boss to interact with". Decoration
     * only: nothing to stand on (owner, 3 Nov 2026). `fwd` is how far forward
     * one has come, 0 to 1; his layer-2 attack brings one forward and
     * grapples to it.
     */
    const W = a.x1 - a.x0;
    a.tiles = [[0.18, 64], [0.4, 44], [0.6, 72], [0.82, 50]]
      .map(([fx, y]) => ({ x: Math.round(a.x0 + W * fx), y: a.ceilY + y, fwd: 0 }));

    /**
     * LAYER 3: TWO SEED PODS, one in each floor corner (his hazard L3 field).
     * Each is something the player can shoot — it joins the list of things a
     * weapon can hit, after the boss — and the hazard grows, fires and kills
     * them. `isBoss` keeps a weapon from knocking one about or reeling it in.
     * Its box is the whole egg as drawn, so any shot that touches it hits
     * (owner, 10 Dec 2026).
     */
    if (layer >= 3) {
      const hp = 40;
      a.pods = [a.x0 + 26, a.x1 - 26].map((cx) => ({
        x: cx - POD_W / 2, y: floorY - POD_TALL, w: POD_W, h: POD_TALL, hp, maxHp: hp, lastHp: hp,
        grow: 0, pts: null, state: 'grow', wait: 0,
        isPod: true, isBoss: true, status: {},
      }));
    }
  },
};

/**
 * THE GRASS BOSS'S TILES AND VINES, in plain shapes. `sx`/`sy` turn a world
 * position into a screen one, shake included. A tile sits faint in the
 * background and comes forward (`fwd`) when he is about to grapple to it.
 * His vines are brown with a near-black edge, so they read against his green
 * room — a boss's shots must show against his own room.
 */
export function drawGrapple(L, arena, boss, sx, sy) {
  const g = L.boss.g;
  // Tile #3, the mossy stone (owner, 4 Nov 2026), its full 16 px: faint in the
  // background, solid once it has come forward. Behind him, on the world layer.
  for (const t of arena.tiles || []) {
    L.world.drawCell({ id: TILE, cell: 0, x: sx(t.x), y: sy(t.y), alpha: 0.3 + 0.7 * t.fwd }, (gg) => {
      const x = Math.round(sx(t.x) - 4), y = Math.round(sy(t.y) - 4);
      gg.fillStyle(0xA5A594, 0.3 + 0.7 * t.fwd);
      gg.fillRect(x, y, 8, 8);
    });
  }
  for (const pd of arena.pods || []) {
    if (pd.state === 'gone' || pd.state === 'dead') continue;   // burst: nothing until it regrows
    const cx = sx(pd.x + pd.w / 2), base = sy(pd.y + pd.h);
    // Seed pod B, the egg (owner, 11 Nov 2026). It rises out of the soil as it
    // grows, top first, and breathes; wilted by Poison, its greens turn brown.
    const wilted = pd.state === 'wilted';
    const id = wilted ? L.minions.bakeCells(POD_WILTED, POD, 0, wiltPod) ?? POD : POD;
    const drop = wilted ? 0 : Math.round((1 - Math.max(0.25, pd.grow)) * POD_TALL);
    L.minions.drawCell({
      id, x: cx, y: base + drop, crop: drop ? 32 - drop : null,
      cell: wilted ? 0 : cellAt(clipOf(POD, 'breathe'), arena.t || 0, true),
    }, (gg) => {
      const r = Math.max(2, Math.round((pd.w / 2) * (wilted ? 1 : Math.max(0.25, pd.grow))));
      gg.fillStyle(0x080810, 1);
      gg.fillCircle(cx, base - r, r + 1);
      gg.fillStyle(wilted ? 0x8C6B39 : 0x29AD18, 1);
      gg.fillCircle(cx, base - r, r);
    });
    // The vine: one zigzag of segments, a leaf on every fourth joint,
    // alternating sides. Plain shapes until Claude Design draws it.
    const pts = pd.pts || [];
    for (const [w, col] of [[3, 0x080810], [1, 0x7BCE5A]]) {
      g.lineStyle(w, col, 1);
      for (let k = 1; k < pts.length; k++) {
        g.lineBetween(sx(pts[k - 1].x), sy(pts[k - 1].y), sx(pts[k].x), sy(pts[k].y));
      }
    }
    for (let k = 4; k < pts.length; k += 4) {
      const lx = Math.round(sx(pts[k].x)) + (k % 8 ? 1 : -4), ly = Math.round(sy(pts[k].y)) - 2;
      g.fillStyle(0x080810, 1);
      g.fillRect(lx - 1, ly - 1, 5, 4);
      g.fillStyle(0x29AD18, 1);
      g.fillRect(lx, ly, 3, 2);
    }
  }
  for (const v of boss?.vines || []) {
    g.lineStyle(3, 0x080810, 1);
    g.lineBetween(sx(v.x0), sy(v.y0), sx(v.x1), sy(v.y1));
    g.lineStyle(1, 0x7B5A31, 1);
    g.lineBetween(sx(v.x0), sy(v.y0), sx(v.x1), sy(v.y1));
  }
}

/** The Grass room's picked pieces (design/sprites/boss-thorn-{tile,pod}.sprite). */
const TILE = 'boss:thorn:tile', POD = 'boss:thorn:pod', POD_WILTED = 'boss:thorn:pod:wilted';
// The egg as drawn, leaves to tip and side to side, every breath included: its box, and
// how far down it starts when it rises out of the soil.
export const POD_W = 20, POD_TALL = 25;
/** Poison's wilt, "to browns and tans" (his hazard L3 field): each of the egg's greens, swapped. */
export const WILT = { 0xB5EF7B: 0xDEC694, 0x5ACE4A: 0xC6A57B, 0x29AD18: 0x8C6B39, 0x187B18: 0x6B4A29, 0x104A10: 0x422918 };
export function wiltPod(px) {
  const out = new Uint8ClampedArray(px);
  for (let i = 0; i < out.length; i += 4) {
    const to = WILT[(out[i] << 16) | (out[i + 1] << 8) | out[i + 2]];
    if (to != null) { out[i] = to >> 16; out[i + 1] = (to >> 8) & 255; out[i + 2] = to & 255; }
  }
  return [out];
}

/** Which bosses have their arena furniture built. Read by `npm run status`. */
export const FURNISHED = () => Object.keys(FURNITURE);

/**
 * Placeholder backdrop for a boss, derived from its palette.
 *
 * Real arena art arrives as MANIFEST key `background:<bossId>`. Until then a
 * darkened wash of the boss's own primary is enough to make each room feel
 * distinct and to make the foreshadowing legible — you can tell Blaze Man is
 * next because the area ahead of you is going red.
 */
export function themeFor(bossDef) {   // the ROOM's backdrop; terrain.js has its own
  if (!bossDef) return { fill: 0x080810, id: null };
  const n = hexNum(bossDef.primary);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const k = 0.16; // heavily darkened — a backdrop must never fight the actors
  const mix = (c) => snesLevel(6 + c * k);
  return {
    id: bossDef.id,
    fill: (mix(r) << 16) | (mix(g) << 8) | mix(b),
  };
}

/** Keep the player inside the sealed room. */
export function clampToArena(arena, p, w = 24) {
  if (p.x < arena.x0) { p.x = arena.x0; p.vx = 0; }
  if (p.x + w > arena.x1) { p.x = arena.x1 - w; p.vx = 0; }
  if (p.y < arena.ceilY) { p.y = arena.ceilY; p.vy = 0; }
}

/**
 * Screen shake, in whole virtual pixels.
 *
 * Whole pixels only: the game renders at a fixed 224px and integer-scales up, so
 * a fractional offset would break pixel alignment and shimmer. Blaze Man's
 * hazards use the intensity as their tell, so this needs to read clearly at
 * three distinct strengths.
 */
export function shakeOffset(shake) {
  if (!shake || shake.t <= 0 || !mix.flashShake) return { x: 0, y: 0 };
  const mag = shake.mag * (shake.t / shake.dur);
  return {
    x: Math.round((Math.random() * 2 - 1) * mag),
    y: Math.round((Math.random() * 2 - 1) * mag),
  };
}

/**
 * A room's full-screen flash. Squared, so a flash bang blinds hard and then clears quickly rather
 * than fading out through a long grey haze. With FLASH AND SHAKE off it is only a faint tint, so a
 * flash that warns of danger still warns.
 */
export const FAINT_FLASH = 0.15;
export function flashAlpha(a) {
  const t = a.flash / (a.flashN || 10);
  return Math.min(mix.flashShake ? 0.95 : FAINT_FLASH, a.flashHard * t * t);
}

export function stepShake(shake) {
  if (shake && shake.t > 0) shake.t--;
  return shake;
}

/**
 * Advance the room itself: phasing platforms, rising liquid, patch lifetimes.
 *
 * Separate from the hazard loop on purpose. The room keeps breathing whether or
 * not a hazard is mid-cycle, and the boss's own attacks read the same state —
 * Blaze Man's layer-3 flood is triggered by his attack but owned by the arena.
 */
/**
 * "PLATFORMS PHASE IN AND OUT IN RANDOM LOCATIONS" — Volt Man's arena field. A
 * platform that returns exactly where it left is a platform you can stand under
 * and wait for; one that comes back somewhere else makes the room a thing you
 * keep re-reading, which is the point when the FLOOR is the hazard.
 *
 * Only on the way IN, and only for a platform that opted in. Moving one out
 * from under a standing player would be a trapdoor with no tell.
 */
function roamPlatform(pl) {
  if (!pl.roam || pl.roam.preview) return;
  pl.x = Math.round(pl.roam.x0 + Math.random() * (pl.roam.x1 - pl.roam.x0));
  pl.y = pl.roam.ys[(Math.random() * pl.roam.ys.length) | 0];
}

/**
 * A PREVIEW PLATFORM'S NEW SPOT: random in its band, on a random row (the
 * first of each set always on the low row, so every set can be reached from
 * the floor), and not on top of any other platform in the room, solid or
 * outline, so an outline never hides under the platform you are standing on.
 * ponytail: random tries; if the band is too crowded it keeps the least-bad try.
 */
function placeAway(arena, pl) {
  const { x0, x1, ys } = pl.roam;
  let best = null, bestHit = Infinity;
  for (let k = 0; k < 200 && bestHit > 0; k++) {
    const x = Math.round(x0 + Math.random() * (x1 - x0));
    const y = pl.low ? ys[0] : ys[(Math.random() * ys.length) | 0];
    let hit = 0;
    for (const o of arena.platforms) {
      if (o === pl || o.y !== y) continue;
      hit += Math.max(0, Math.min(x + pl.w, o.x + o.w) - Math.max(x, o.x) + 6);
    }
    if (hit < bestHit) { best = { x, y }; bestHit = hit; }
  }
  pl.x = best.x; pl.y = best.y;
}

export function stepArena(arena) {
  if (!arena) return;
  arena.t++;
  // The beat, off the room's own clock. See `beat` in makeArena.
  arena.beat = arena.t % arena.beatLen;
  arena.beatN = Math.floor(arena.t / arena.beatLen);
  Attr.stepPatches(arena.patches);
  if (arena.flash > 0) arena.flash--;

  for (const pl of arena.platforms) {
    if (pl.hot > 0) pl.hot--;
    // A lift rides its own sine and never phases — see the `lift` note in
    // FURNITURE.blaze. Checked before the phase timer so it can skip it.
    if (pl.lift) {
      pl.lift.phase += pl.lift.rate;
      pl.y = Math.round(pl.lift.base + Math.sin(pl.lift.phase) * pl.lift.amp);
      continue;
    }
    /**
     * A SET THAT PHASES ON THE ROOM'S BEAT rather than on its own countdown.
     * Volt Man's four platforms are two sets of two, and a set is either up or
     * down together — see VOLT_PLATFORM. Computed from `beatN` rather than
     * counted down, so it cannot drift from the sweep or the speakers however
     * long the fight runs.
     */
    if (pl.beatSet) {
      const b = pl.beatSet;
      const phase = ((arena.beatN - b.inAt) % b.every + b.every) % b.every;
      const on = phase < b.on;
      if (on !== pl.on) {
        pl.on = on;
        if (on) { roamPlatform(pl); pl.born = arena.t; }
        // A preview platform moves as it LEAVES: its outline is the next set.
        else if (pl.roam?.preview) placeAway(arena, pl);
      }
      /**
       * KEEP `t` MEANING "FRAMES LEFT IN THIS STATE" on a beat platform too.
       *
       * This branch `continue`s before the `--pl.t` below, so `t` sat at its
       * initial 0 for the whole fight — and the draw code reads `pl.t < 45` to
       * decide whether to render a platform hollow as an "about to leave" tell.
       * Every beat platform therefore drew as permanently departing, which
       * turns the one warning the player gets into a constant, and left the
       * real beat-driven departure with no tell at all.
       *
       * Derived from the room's own clock rather than counted separately, for
       * the same reason `beat`/`beatN` are: a second counter can drift.
       */
      pl.t = ((on ? b.on : b.every) - phase) * arena.beatLen - arena.beat;
      continue;
    }
    if (--pl.t > 0) continue;
    pl.on = !pl.on;
    pl.t = pl.on ? 220 + Math.random() * 160 : 90 + Math.random() * 70;
    // `born` is when it last arrived, for the art's phase-in flicker. Picture only.
    if (pl.on) { roamPlatform(pl); pl.born = arena.t; }
  }

  for (const p of arena.panels) {
    if (p.tell > 0) p.tell--;
    if (p.live > 0) p.live--;
  }

  /**
   * THORN MAN'S GROUND COVER, growing back.
   *
   * A tile held down counts its hold out and then GROWS, rather than snapping
   * back — the regrowth is the window the player is fighting for, so it has to
   * be something they can see closing. Held here rather than in the hazard loop
   * because it is the room's own behaviour: the cover creeps back whatever the
   * boss is doing, and it should keep creeping if his loop ever stops.
   */
  for (const c of arena.cover) {
    if (c.burnt > 0) c.burnt--;
    if (c.since < 999) c.since++;
    if (c.down > 0) {
      c.down--;
      // Down means down TO ITS FLOOR, not to nothing: a partial recede leaves
      // stubble, which is what layer 2 spends its second damage source on.
      if (c.grow > c.floor) c.grow = Math.max(c.floor, c.grow - COVER.recedeRate);
      continue;
    }
    // `regrowMult` is the hazard's, not the room's: cover a BUG put down comes
    // back at half rate, cover the player shot comes back at full, and both
    // happen in the same frame on neighbouring tiles.
    if (c.grow < 1) {
      c.grow = Math.min(1, c.grow + COVER.regrowRate * (c.regrowMult || 1));
      // A slow regrowth (bugs, Poison) lasts until the tile is fully back.
      if (c.grow >= 1) c.regrowMult = 1;
    }
  }
  for (const c of arena.conductors) {
    if (c.tell > 0) c.tell--;
    if (c.arc > 0) c.arc--;
    if (c.fade > 0) c.fade--;
  }
  // NEVER let every platform be gone at once — the tracker calls them shelter,
  // and shelter you cannot reach is just a death sentence with extra steps.
  //
  // The boss's own lift does not count toward that guarantee. It is always on,
  // so counting it would silently satisfy the check while the player had
  // nowhere at all to stand.
  //
  // A BEAT-DRIVEN SET CANNOT TRIP IT, and that is worth stating rather than
  // relying on: Volt Man's two sets take turns, one solid while the other is an
  // outline, so there is always one up by construction. The guard stays because it
  // is a backstop against a future set of numbers that do NOT overlap, and
  // because forcing one on is cheaper than the failure it prevents. It writes
  // `on` directly rather than shifting the phase, so the set snaps back onto
  // the beat by itself on the next transition.
  const shelter = arena.platforms.filter((p) => !p.lift);
  if (shelter.length && !shelter.some((p) => p.on)) {
    shelter[0].on = true; shelter[0].t = 200; shelter[0].born = arena.t;
  }

  const q = arena.liquid;
  if (q) {
    if (q.h < q.target) q.h = Math.min(q.target, q.h + q.rise);
    else if (q.h > q.target) q.h = Math.max(q.target, q.h - q.rise * 0.7);
    // Only Blaze Man's lava ever sets `hold` (bossFights.js:338) — it is the
    // 20-second dwell before the flood recedes. Tempest Man's water is static
    // and never holds. This used to read `q.target = q.kind === 'lava' ? 0 :
    // q.target`, whose else-branch assigned the field to itself: dead, and it
    // read as though a water hold were a thing that did something.
    if (q.kind === 'lava' && q.hold > 0 && --q.hold === 0) q.target = 0;
  }

  for (const t of arena.turrets) if (t.flash > 0) t.flash--;
  if (arena.drain) arena.drain.ball.bob += 0.06;
}

/**
 * THE POWER-LINE BOLTS, DRAWN AFTER THE DARKNESS.
 *
 * "Luminous, neon purple lightning bolts that stay still for 1s before fading
 * over a second period." They arrive in a room that has just turned its own
 * lights off, and the dim wash is a flat rectangle over the whole world layer —
 * so drawn inside `drawArena` with everything else, the one thing in the scene
 * that is supposed to be a LIGHT SOURCE was the thing being dimmed hardest.
 * GameScene calls this immediately after that wash, which is the only ordering
 * under which "luminous" means anything.
 *
 * STAY STILL is what shapes the geometry. The kinks are a function of the
 * conductor's own position and nothing else, so the same bolt is drawn every
 * frame it exists — fine to re-randomise a flicker lasting a quarter second,
 * wrong for a column that stands for a full one asking to be read as a solid
 * object you must not be under.
 *
 * Neon purple rather than the yellow-white the rest of the room uses, because
 * this is the only hazard that arrives in the dark and a colour nothing else in
 * the arena owns is what stops it reading as one more panel discharge.
 */
export function drawArenaBolts(g, arena, shake) {
  if (!arena?.conductors?.length) return;
  const sx = shake?.x || 0, sy = shake?.y || 0;
  for (const c of arena.conductors) {
    if (!(c.arc > 0 || c.fade > 0)) continue;
    const a1 = c.arc > 0 ? 1 : c.fade / Math.max(1, c.fadeN);
    const cx0 = c.x + c.w / 2;
    let k = 0;
    for (let y = c.y + c.h; y < arena.floorY; y += 4) {
      const bx = cx0 + (k % 2 ? 3 : -3);
      // A wide soft body under a hard bright core: the two together are what
      // read as glow at a resolution with no blur to spend.
      g.fillStyle(0x7B29D6, 0.55 * a1);
      g.fillRect(Math.round(bx) + sx - 3, y + sy, 8, 4);
      g.fillStyle(0xB56BFF, 0.95 * a1);
      g.fillRect(Math.round(bx) + sx - 1, y + sy, 4, 4);
      g.fillStyle(0xF7E7FF, a1);
      g.fillRect(Math.round(bx) + sx, y + sy, 2, 4);
      k++;
    }
  }
}

/**
 * Draw the sealed room: walls, ceiling, floor, furniture, attributes.
 *
 * A ROOM WITH 16-BIT ART DRAWS ITSELF (systems/arena-art), so `art` turns all
 * of this off except what the art leaves to the shared code — terrain patches,
 * which any weapon can lay in any room.
 */
export function drawArena(g, arena, viewW, shake, reveal = 1, art = null) {
  const sx = shake?.x || 0, sy = shake?.y || 0;
  if (art) {
    if (reveal > 0) drawPatches(g, arena, sx, sy, reveal, art.patches);
    return;
  }

  g.fillStyle(arena.theme.fill, 1);
  g.fillRect(0, 0, viewW, VIEW_H);
  drawBackdrop(g, arena, viewW, sx, sy);

  // Floor
  g.fillStyle(0x081829, 1);
  g.fillRect(sx, arena.floorY + sy, viewW, VIEW_H - arena.floorY);
  g.fillStyle(0x183152, 1);
  g.fillRect(sx, arena.floorY + sy, viewW, 2);

  // Sealed walls and ceiling — thin, so the play space stays a full screen
  g.fillStyle(0x101829, 1);
  g.fillRect(sx - 4, sy, 4, VIEW_H);
  g.fillRect(arena.x1 + sx, sy, 4, VIEW_H);
  g.fillRect(sx, sy - 4, viewW, 4);
  g.fillStyle(0x183152, 1);
  g.fillRect(sx, sy, viewW, 1);

  /**
   * EVERYTHING ABOVE IS THE ROOM; EVERYTHING BELOW IS ITS FURNITURE, and the
   * warp reveals them a beat apart — "fade in the boss arena background for 1s
   * then fade in arena furniture for 1s".
   *
   * `rv` multiplies every furniture alpha rather than the whole Graphics,
   * because `g` is the shared world layer: fading the object would take the
   * terrain and the smoke with it.
   */
  const rv = reveal;
  if (rv <= 0) return;

  // Drain and its spike ball sit IN the floor, so they draw before the liquid.
  if (arena.drain) {
    const d = arena.drain;
    g.fillStyle(0x081021, (1) * rv);
    g.fillRect(d.x + sx, d.y + sy, d.w, VIEW_H - d.y);
    g.fillStyle(d.grateHurts ? 0x8c3142 : 0x294a73, (1) * rv);
    for (let i = 2; i < d.w; i += 5) g.fillRect(d.x + i + sx, d.y + sy, 2, 3);
    const by = d.ball.y + Math.sin(d.ball.bob) * 1.5;
    g.fillStyle(0x9ca5b5, (1) * rv);
    g.fillCircle(d.ball.x + sx, by + sy, d.ball.r);
    g.fillStyle(0xd6dee7, (1) * rv);
    for (let i = 0; i < 8; i++) {
      const th = (i / 8) * Math.PI * 2;
      g.fillRect(d.ball.x + Math.cos(th) * d.ball.r - 1 + sx, by + Math.sin(th) * d.ball.r - 1 + sy, 2, 2);
    }
  }

  // Phasing platforms. A platform mid-phase is drawn hollow so you can read that
  // it is about to leave rather than discovering it underfoot.
  for (const pl of arena.platforms) {
    const going = pl.on && pl.t < 45;
    if (!pl.on) {
      g.lineStyle(1, 0x183963, (0.35) * rv);
      g.strokeRect(pl.x + sx + 0.5, pl.y + sy + 0.5, pl.w - 1, pl.h - 1);
      continue;
    }
    g.fillStyle(pl.hot > 0 ? 0xAD3118 : 0x183963, (going ? 0.55 : 1) * rv);
    g.fillRect(pl.x + sx, pl.y + sy, pl.w, pl.h);
  }

  // Ceiling turrets, with a muzzle flash while firing.
  for (const t of arena.turrets) {
    g.fillStyle(0x39424a, (1) * rv);
    g.fillRect(t.x + sx, t.y + sy, t.w, t.h);
    g.fillStyle(t.flash > 0 ? 0xffce73 : 0x6b7384, (1) * rv);
    g.fillRect(t.x + t.w / 2 - 1 + sx, t.y + t.h + sy, 2, 3);
  }

  // Tempest Man's corner pipes, and the cascade pouring out of them.
  // The Water boss's layer-3 walls, lined with spike balls from the water up to one ball below the tallest wave.
  if (arena.wallSpikes) {
    for (const wx of [arena.x0 + 4, arena.x1 - 4]) {
      for (const y of wallSpikeRows(arena)) {
        g.fillStyle(0x9CA5B5, rv); g.fillCircle(wx + sx, y + sy, 5);
        g.fillStyle(0xD6DEE7, rv); g.fillRect(wx - 1 + sx, y - 6 + sy, 2, 2); g.fillRect(wx - 1 + sx, y + 4 + sy, 2, 2);
      }
    }
  }

  for (const pipe of arena.pipes || []) {
    g.fillStyle(0x4A5263, (1) * rv);
    g.fillRect(pipe.x + sx, pipe.y + sy, pipe.w, pipe.h);
    g.fillStyle(0x293139, (1) * rv);
    g.fillRect(pipe.x + sx, pipe.y + 2 + sy, pipe.w, 2);
    g.fillStyle(0x5AADD6, (0.45) * rv);
    const mx = pipe.dir > 0 ? pipe.x + pipe.w - 5 : pipe.x + 1;
    g.fillRect(mx + sx, pipe.y + pipe.h + sy, 4, arena.floorY - pipe.y - pipe.h);
  }

  /**
   * THORN MAN'S GROUND COVER. Four readable states, and the player has to be
   * able to tell them apart at a glance while something else is shooting at
   * them: fully grown, cut back to stubble, bare, and BURNT.
   *
   * Height carries the state, because height is what a plant does. A tile at
   * `grow` 1 stands nearly a player's knee high and the blades wave; cut to
   * 0.45 it is a fringe you can still see over; at 0 there is nothing there.
   * That means the same silhouette answers both "is this slowing me" and "how
   * long until it is back", with no bar and no number.
   *
   * THE BURN IS BLACK WITH EMBERS, per the field, and it is the only state
   * drawn in a colour that is not green — because it is the only one that says
   * something about how long it will LAST rather than about how tall it is.
   */
  for (const c of arena.cover) {
    const x = c.x + sx, base = c.y + c.h + sy;
    if (c.burnt > 0) {
      // "Burnt black with small red flowing embers." The embers drift upward
      // and are seeded off the tile's own x, so each patch smoulders
      // differently and none of them flickers.
      g.fillStyle(0x101008, (1) * rv);
      g.fillRect(x, base - 3, c.w, 3);
      for (let i = 0; i < 3; i++) {
        const ph = (arena.t * 0.7 + i * 37 + c.x) % 46;
        const ex = x + ((c.x * 7 + i * 29) % Math.max(1, c.w - 2));
        g.fillStyle(i % 2 ? 0xE75218 : 0xF7A521, (Math.max(0, 0.85 - ph / 46)) * rv);
        g.fillRect(Math.round(ex), Math.round(base - 3 - ph * 0.4), 1, 1);
      }
    }
    if (c.grow <= 0.02) continue;
    const h = Math.max(1, Math.round(c.grow * c.h));
    // The mat, then blades standing out of it. Two greens so the cover has a
    // top edge — a flat block of one colour reads as a wall, not as growth.
    g.fillStyle(0x104218, (1) * rv);
    g.fillRect(x, base - Math.max(2, h * 0.4), c.w, Math.max(2, h * 0.4));
    g.fillStyle(0x29AD18, (1) * rv);
    for (let bx = 0; bx < c.w - 1; bx += 3) {
      // A slow sway, and a per-blade phase so they do not move as one sheet.
      const sway = Math.sin((arena.t * 0.03) + (c.x + bx) * 0.4) * (h * 0.12);
      const bh = h - ((bx * 5) % 3);
      g.fillRect(Math.round(x + bx + sway), base - bh, 1, bh);
    }
    // The thorns: the reason standing in it costs something. Only on cover that
    // is still tall enough to be worth the warning.
    if (c.grow > 0.6) {
      g.fillStyle(0x5A4231, (1) * rv);
      for (let bx = 1; bx < c.w - 2; bx += 7) {
        g.fillRect(Math.round(x + bx), base - h + 1, 2, 2);
      }
    }
  }

  /**
   * VOLT MAN'S SPEAKERS — the beat, drawn. Visual only, so they are painted
   * before everything that matters and never tested against anything.
   *
   * The membrane is the whole point: a cone that jumps on the beat and settles
   * over about a quarter of a second reads as a speaker hitting a bass note,
   * where a light that simply blinks would read as another warning lamp in a
   * room that already has eight of them. It is drawn as concentric rings
   * because a filled circle changing size by two pixels is not visible at this
   * resolution and a ring moving outward is.
   */
  for (const sp of arena.speakers) {
    const x = sp.x + sx, y = sp.y + sy;
    g.fillStyle(0x182129, (1) * rv);
    g.fillRect(x, y, sp.w, sp.h);
    g.lineStyle(1, 0x39424A, (1) * rv);
    g.strokeRect(x + 0.5, y + 0.5, sp.w - 1, sp.h - 1);
    // The pulse decays from the beat rather than blinking on it.
    const p = Math.max(0, 1 - arena.beat / 16);
    const cx = x + sp.w / 2, cy = y + sp.h * 0.62, r = sp.w * 0.34;
    g.fillStyle(0x293139, (1) * rv);
    g.fillCircle(cx, cy, r + 2);
    g.lineStyle(1, 0x4A5263, (1) * rv);
    g.strokeCircle(cx, cy, r + 2);
    g.fillStyle(0x39424A, (1) * rv);
    g.fillCircle(cx, cy, r * (0.62 + 0.38 * p));
    g.fillStyle(0xF7D629, (0.15 + 0.5 * p) * rv);
    g.fillCircle(cx, cy, r * 0.3 * (0.5 + p));
    // The port above the cone, so the cabinet does not read as one flat panel.
    g.fillStyle(0x101821, (1) * rv);
    g.fillRect(x + 3, y + 4, sp.w - 6, Math.max(3, sp.h * 0.22));
  }

  // Volt Man's floor panels. THREE states and all three have to read at a
  // glance: inert, lamp-warned, and live. The warning is the whole fairness of
  // the hazard, so it is the brightest thing on an unlit panel.
  for (const p of arena.panels) {
    const discharging = p.live > 0 && p.live > p.liveMax - (p.discharge || 0);
    g.fillStyle(p.live > 0 ? 0xF7D629 : 0x212939, (1) * rv);
    g.fillRect(p.x + sx, p.y + sy, p.w - 1, p.h);
    if (discharging) {
      /**
       * THE DISCHARGE IS A MOMENT, not the whole live window — "visually
       * discharging before immediately going inert". It is the part that
       * flinches you, so it has to look different from the current that
       * lingers afterwards: a full-height crackle rather than a lit strip.
       */
      g.fillStyle(0xFFFFFF, (0.95) * rv);
      for (let k = 0; k < 5; k++) {
        const bx = p.x + 2 + Math.random() * (p.w - 5);
        g.fillRect(Math.round(bx) + sx, p.y - 8 + sy, 2, 9);
      }
    } else if (p.live > 0) {
      g.fillStyle(0xFFF7BD, (0.8) * rv);
      g.fillRect(p.x + sx, p.y - 2 + sy, p.w - 1, 2);
    } else if (p.tell > 0) {
      // "A BLINKING RED AND YELLOW LIGHT." Two colours alternating is a
      // hazard lamp; one steady colour is decoration. The blink is what makes
      // it read as a warning from across the room.
      g.fillStyle(Math.floor(p.tell / 5) % 2 ? 0xDE1018 : 0xF7D629, (0.95) * rv);
      g.fillRect(p.x + p.w / 2 - 2 + sx, p.y - 3 + sy, 4, 3);
    }
  }

  // ...and the bolt spots above them: only their sparkle, before a strike.
  for (const c of arena.conductors) {
    if (!c.live) continue;
    // The exposed conductor and everything it does, from layer 2.
    g.fillStyle(0x4A5263, (1) * rv);
    g.fillRect(c.x + sx, c.y + sy, c.w, c.h);
    /**
     * THE ELECTRIFIED TIP. Idle it sparks now and then, which is what says a
     * live wire is hanging there at all; during the wind-up it sparks hard and
     * in the bolt's own purple, which is "the two power lines sparkle for 1s
     * then discharge". The colour change is the tell — the rate alone would be
     * a difference you only notice in hindsight.
     */
    const winding = c.tell > 0;
    if (Math.random() < (winding ? 0.9 : 0.25)) {
      g.fillStyle(winding ? 0xC6A5FF : 0xFFF7BD, (winding ? 0.95 : 0.7) * rv);
      const sw = winding ? 2 : 1;
      g.fillRect(c.x + 1 + Math.floor(Math.random() * (c.w - 2)) + sx,
        c.y + c.h - 1 + sy, sw, sw);
    }
    if (winding) {
      g.fillStyle(0x9C4AFF, (0.5 + 0.4 * Math.random()) * rv);
      g.fillRect(c.x + c.w / 2 - 1 + sx, c.y + c.h + sy, 2, 3 + (Math.random() * 3 | 0));
    }
    // The bolt itself is NOT drawn here — see drawArenaBolts.
  }

  // Strike Man's ceiling rails. The bags riding them are hazard entities and
  // are drawn with the rest of those below.
  for (const rail of arena.rails || []) {
    g.fillStyle(0x293139, (1) * rv);
    g.fillRect(sx, rail.y + sy, viewW, 1);
  }

  drawPatches(g, arena, sx, sy, rv);

  // RAIN. Drawn from `rainDir`, which is the same number that drives the push
  // on the player — so what you see leaning on you is what is leaning on you.
  // Without this the lightning telegraphs a change to something invisible,
  // which is the same as no telegraph at all.
  if (arena.rainDir !== null) {
    const rx = arena.rainDir;
    const len = 7;
    g.lineStyle(1, 0x9CD6EF, (0.35) * rv);
    // A fixed lattice scrolled by the clock rather than particles: the streaks
    // have to be dense enough to read as heavy rain, and 60 tracked objects
    // per frame for something purely decorative is not a trade worth making.
    for (let i = 0; i < 34; i++) {
      const seed = i * 61.7;
      const span = viewW + 60;
      const fall = (arena.t * 3.4 + seed * 7) % (arena.floorY + 20);
      const x = ((seed * 13) % span) - 30 + rx * fall * 0.8;
      g.lineBetween(x + sx, fall - 20 + sy, x + rx * len + sx, fall - 20 + len + sy);
    }
  }

  // Liquid last, so it covers the floor furniture it is supposed to submerge.
  const q = arena.liquid;
  if (q && q.h > 0.5) {
    const top = arena.floorY - q.h;
    const body = q.kind === 'lava' ? 0xBD3108 : 0x10528C;
    const skin = q.kind === 'lava' ? 0xFF9C31 : 0x5AADD6;
    g.fillStyle(body, (q.kind === 'lava' ? 1 : 0.55) * rv);
    g.fillRect(sx, top + sy, viewW, arena.floorY - top + 2);
    g.fillStyle(skin, (0.9) * rv);
    g.fillRect(sx, top + sy, viewW, 1);
  }
}

/**
 * Terrain attributes: a translucent wash that fades as the attribute subsides,
 * plus a brighter 1px cap on the surface itself.
 *
 * The cap is what makes a SMALL patch fair. Patches are now sized to whatever
 * made them — a 6px fireball leaves a 6px mark — and a 6px wash at fading alpha
 * is easy to miss while platforming. The cap keeps the EDGES of the hot ground
 * legible right up to the moment it expires, so you can always see exactly
 * where it stops.
 */
function drawPatches(g, arena, sx, sy, rv, skip = null) {
  for (const p of arena.patches) {
    if (skip?.has(p.id)) continue;
    const tint = Attr.ATTR[p.id]?.tint ?? 0xffffff;
    const a = Attr.patchAlpha(p);
    g.fillStyle(tint, (a) * rv);
    g.fillRect(p.x + sx, p.y + sy, p.w, p.h);
    g.fillStyle(tint, (Math.min(1, a * 2.2)) * rv);
    g.fillRect(p.x + sx, p.y + sy, p.w, 1);
  }
}

/**
 * Loose objects a hazard loop has put in the room.
 *
 * Drawn AFTER the liquid, not inside drawArena, because a barrel floats on the
 * water rather than under it — and a spike ball you cannot see through the
 * surface is a spike ball you walk into.
 *
 * `skip` is the kinds a room's 16-bit art draws itself. Anything else still
 * draws here, so a hazard kind added later is never invisible.
 */
export function drawHazards(g, arena, shake, skip = null) {
  const sx = shake?.x || 0, sy = shake?.y || 0;
  for (const h of arena.hazards) {
    if (skip?.has(h.kind)) continue;
    const x = h.x + sx, y = h.y + sy;
    if (h.kind === 'rock') {
      // A hot core with a darker crust, so it reads as burning debris rather
      // than as another grey projectile.
      g.fillStyle(0x391810, 1); g.fillRect(x, y, h.w, h.h);
      g.fillStyle(0xE75218, 1); g.fillRect(x + 2, y + 2, h.w - 4, h.h - 4);
      g.fillStyle(0xFFC64A, 1); g.fillRect(x + 4, y + 4, h.w - 8, h.h - 8);
    } else if (h.kind === 'barrel') {
      g.fillStyle(0x5A4231, 1); g.fillRect(x, y, h.w, h.h);
      g.fillStyle(0x8C6342, 1); g.fillRect(x + 1, y + 2, h.w - 2, 2);
      g.fillRect(x + 1, y + h.h - 4, h.w - 2, 2);
      g.fillStyle(0x312118, 1); g.fillRect(x, y, h.w, 1);
    } else if (h.kind === 'wave') {
      // The Water boss's tsunami, in plain shapes: see-through water with a white crest.
      g.fillStyle(0x428CBD, 0.55); g.fillRect(x, y, h.w, h.h);
      g.fillStyle(0x9CD6EF, 0.7); g.fillRect(h.dir > 0 ? x + h.w - 4 : x, y, 4, h.h);
      g.fillStyle(0xFFFFFF, 0.9); g.fillRect(x - 2, y - 2, h.w + 4, 3);
    } else if (h.kind === 'spikeball') {
      const r = h.w / 2, cxx = x + r, cyy = y + r;
      g.fillStyle(0x9CA5B5, 1); g.fillCircle(cxx, cyy, r);
      g.fillStyle(0xD6DEE7, 1);
      for (let i = 0; i < 8; i++) {
        const th = (i / 8) * Math.PI * 2 + (h.spin || 0);
        g.fillRect(cxx + Math.cos(th) * r - 1, cyy + Math.sin(th) * r - 1, 2, 2);
      }
    } else if (h.kind === 'bag') {
      // A weighted bag on a rail: the strap up to the rail is what makes the
      // path readable before the bag arrives. A lifted bag has left its rail,
      // so it has no strap to draw.
      if (h.mode !== 'psi' && h.mode !== 'psiSlam') {
        g.fillStyle(0x293139, 1);
        g.fillRect(x + h.w / 2 - 1, (h.railY || 0) + sy, 2, y - (h.railY || 0));
      }
      g.fillStyle(0x7B2910, 1); g.fillRect(x, y, h.w, h.h);
      g.fillStyle(0xE76B31, 1); g.fillRect(x + 1, y + 3, h.w - 2, 2);
      g.fillStyle(0x391810, 1); g.fillRect(x, y + h.h - 2, h.w, 2);
      /**
       * THE PURPLE OUTLINE — "gain a purple outline". It is the only thing
       * saying this bag is now yours rather than his, and it has to survive the
       * bag being the same brown it always was, so it is a ring rather than a
       * tint. A second, dimmer ring outside it reads as the lift's own glow at
       * a resolution with no blur.
       */
      if (h.outline) {
        g.lineStyle(1, h.outline, 0.45);
        g.strokeRect(x - 1.5, y - 1.5, h.w + 3, h.h + 3);
        g.lineStyle(1, h.outline, 1);
        g.strokeRect(x - 0.5, y - 0.5, h.w + 1, h.h + 1);
      }
      /**
       * ABOUT TO BE PUNCHED. The player has been standing here long enough that
       * the boss will hit it the moment he is beside it, and the top edge
       * flashing is the whole warning — a hazard that punishes you with no tell
       * is a hazard you learn by dying to, and this one is punishing you for
       * doing something clever.
       */
      if (h.warn && Math.floor((h.stood || 0) / 5) % 2 === 0) {
        g.fillStyle(0xF7D629, 0.9);
        g.fillRect(x, y - 2, h.w, 2);
      }
    }
  }
}

/**
 * Placeholder backdrops, one per themed boss. These are shapes, not art — the
 * point is that each room is recognisable at a glance before any PNG exists.
 * Real art replaces them via MANIFEST key `background:<bossId>`.
 */
function drawBackdrop(g, arena, viewW, sx, sy) {
  const id = arena.theme.id;
  if (id === 'proto') {
    // "Background shall be of various size metal gears"
    g.fillStyle(0x293139, 1);
    const gears = [[60, 60, 22], [150, 38, 14], [250, 66, 28], [340, 44, 18], [430, 72, 12]];
    for (const [gx, gy, r] of gears) {
      if (gx > viewW + r) continue;
      g.fillCircle(gx + sx * 0.4, gy + sy * 0.4, r);
      g.fillStyle(0x212129, 1);
      g.fillCircle(gx + sx * 0.4, gy + sy * 0.4, r * 0.45);
      g.fillStyle(0x293139, 1);
    }
  } else if (id === 'blaze') {
    // "Silhouette of a faintly glowing active volcano", whose glow EBBS
    // rapidly as the layer-3 flood builds — the tracker's own tell, and the
    // only warning that arrives before the shake.
    const bx = viewW * 0.5, base = arena.floorY;
    g.fillStyle(0x291010, 1);
    g.fillTriangle(bx - 96 + sx * 0.3, base + sy * 0.3, bx + 96 + sx * 0.3, base + sy * 0.3, bx + sx * 0.3, 52 + sy * 0.3);
    g.fillStyle(0x8C2910, 0.4 + 0.6 * arena.ebb);
    g.fillTriangle(bx - 16 + sx * 0.3, 66 + sy * 0.3, bx + 16 + sx * 0.3, 66 + sy * 0.3, bx + sx * 0.3, 50 + sy * 0.3);
    if (arena.ebb > 0.02) {
      g.fillStyle(0xE75218, 0.28 * arena.ebb);
      g.fillRect(0, 0, viewW, arena.floorY);
    }
  } else if (id === 'tempest') {
    // "Dark cloudy skies. Bolts of lightning and screen flashes telegraph the
    // heavy rain direction changes." The clouds are static banks; the bolt is
    // drawn only while a flash is running, so the two always agree.
    g.fillStyle(0x101829, 1);
    g.fillRect(0, 0, viewW, arena.floorY);
    g.fillStyle(0x182942, 1);
    for (const [cxf, cy, w, h] of [[0.18, 30, 96, 16], [0.55, 46, 130, 20], [0.86, 26, 80, 14]]) {
      const cxp = viewW * cxf + sx * 0.25;
      g.fillRect(cxp - w / 2, cy + sy * 0.25, w, h);
      g.fillRect(cxp - w / 3, cy - 6 + sy * 0.25, (w * 2) / 3, 8);
    }
    if (arena.flash > 0) {
      let bx = viewW * (arena.boltX ?? 0.5);
      g.fillStyle(0xBDD6FF, 0.9);
      for (let y = 20; y < 90; y += 5) {
        bx += (Math.random() - 0.5) * 7;
        g.fillRect(Math.round(bx), y, 2, 5);
      }
    }
  } else if (id === 'volt') {
    /**
     * "A very large plasma lamp in the background with OCCASIONALLY CHANGING
     * lightning lines."
     *
     * The tendrils used to be re-randomised every frame, which reads as static
     * rather than as lightning. They now hold a shape for a beat and then jump
     * to a new one — `arena.t` quantised is the seed, so the pattern is stable
     * between changes and the change itself is the event you notice.
     */
    const gx = viewW * 0.5, gy = 78, r = 34;
    const bolt = Math.floor(arena.t / VOLT_LAMP_HOLD);
    g.fillStyle(0x181031, 1);
    g.fillCircle(gx + sx * 0.25, gy + sy * 0.25, r);
    g.fillStyle(0x5A21B5, 0.55);
    g.fillCircle(gx + sx * 0.25, gy + sy * 0.25, r * 0.35);
    g.fillStyle(0xF7D629, 0.5);
    for (let i = 0; i < 6; i++) {
      // Deterministic per (tendril, hold) so the line is steady until the hold
      // expires. Sine of a large multiple is a cheap stable hash.
      const wob = (n) => Math.sin((bolt * 7.3 + i * 11.7 + n * 3.1) * 12.9898) * 3;
      const th = (i / 6) * Math.PI * 2 + Math.sin(bolt + i * 2.3) * 0.5;
      let px = gx + sx * 0.25, py = gy + sy * 0.25;
      for (let k = 0; k < 6; k++) {
        px += Math.cos(th) * (r / 6) + wob(k);
        py += Math.sin(th) * (r / 6) + wob(k + 20);
        g.fillRect(Math.round(px), Math.round(py), 2, 2);
      }
    }
    g.fillStyle(0xFFF7BD, 0.9);
    g.fillCircle(gx + sx * 0.25, gy + sy * 0.25, 4);
  } else if (id === 'strike') {
    // "Chain-link cage walls, a stained mat floor, and a background of hanging
    // lamps." The chain link is a coarse diagonal lattice — enough to read as
    // mesh at 224px without turning into moire.
    g.fillStyle(0x101018, 1);
    g.fillRect(0, 0, viewW, arena.floorY);
    /**
     * DIAGONALS, NOT 3,400 LITTLE SQUARES.
     *
     * This was a nested loop stamping a 2x2 fillRect per lattice point: at
     * viewW 480 and floorY 184 that is 55 x 31 x 2 = ~3,410 draw calls EVERY
     * FRAME, for a pattern that never changes shape — by a wide margin the most
     * expensive draw path in the game, on a phone that is already
     * integer-scaling a 224px buffer up to a full screen.
     *
     * The same lattice is 110 line segments. Each diagonal was already a
     * straight run of dots 6px apart, so drawing it as a line is the same mesh
     * with the gaps closed — which at this scale reads as chain-link at least as
     * well, and cannot moire.
     */
    g.lineStyle(2, 0x292131, 1);
    const ox = sx * 0.2, oy = sy * 0.2, fy = arena.floorY;
    for (let x = -fy; x < viewW; x += 12) {
      g.lineBetween(x + ox, oy, x + fy + ox, fy + oy);        // "/" run
      g.lineBetween(x + fy + ox, oy, x + ox, fy + oy);        // "\" run
    }
    for (const f of [0.22, 0.5, 0.78]) {
      const lx = Math.round(viewW * f) + sx * 0.25;
      g.fillStyle(0x293139, 1);
      g.fillRect(lx - 1, 0, 2, 22);
      g.fillStyle(0xE76B31, 0.75);
      g.fillCircle(lx, 26, 6);
      g.fillStyle(0xFFCE8C, 0.5);
      g.fillCircle(lx, 26, 3);
    }
  } else if (id === 'thorn') {
    /**
     * "OVERGROWN GREENHOUSE WITH A SHATTERED GLASS ROOF."
     *
     * The roof is the whole picture, so it gets the detail: a lattice of glazing
     * bars with panes missing from it. The gaps are what say SHATTERED — an
     * unbroken grid would just be a window — and they are deterministic per
     * pane rather than re-rolled each frame, because glass that keeps breaking
     * differently is glass that is still breaking.
     *
     * Sunlight falls through the holes. That is the one thing tying the roof to
     * the floor below it, and it is why the room reads as a greenhouse rather
     * than as a warehouse with a pattern on the ceiling.
     */
    g.fillStyle(0x101810, 1);
    g.fillRect(0, 0, viewW, arena.floorY);
    const paneW = 22, paneH = 14, roofH = 56;
    for (let px = 0; px < viewW; px += paneW) {
      for (let py = 0; py < roofH; py += paneH) {
        // A stable hash per pane: same holes every frame, different per room.
        const broken = Math.abs(Math.sin((px * 12.9898 + py * 78.233) * 43758.5453)) % 1 > 0.68;
        const x = px + sx * 0.2, y = py + sy * 0.2;
        if (!broken) {
          g.fillStyle(0x183929, 0.55);
          g.fillRect(x + 1, y + 1, paneW - 2, paneH - 2);
          g.fillStyle(0x315A42, 0.4);
          g.fillRect(x + 1, y + 1, paneW - 2, 1);
        } else {
          // A hole, and the light coming through it.
          g.fillStyle(0xBDE79C, 0.07);
          g.fillRect(x + 1, y + 1, paneW - 2, arena.floorY - y - 2);
          // Jagged glass still in the frame.
          g.fillStyle(0x6B9C84, 0.5);
          g.fillTriangle(x + 1, y + 1, x + 7, y + 1, x + 1, y + 6);
          g.fillTriangle(x + paneW - 1, y + paneH - 1, x + paneW - 6, y + paneH - 1,
            x + paneW - 1, y + paneH - 6);
        }
      }
    }
    // The glazing bars, over the panes so a broken one still reads as framed.
    g.fillStyle(0x392918, 1);
    for (let px = 0; px <= viewW; px += paneW) g.fillRect(px + sx * 0.2, 0, 1, roofH);
    for (let py = 0; py <= roofH; py += paneH) g.fillRect(0, py + sy * 0.2, viewW, 1);
    // Overgrowth climbing the back wall, so the room is losing to the garden.
    g.fillStyle(0x183121, 1);
    for (let x = 0; x < viewW; x += 9) {
      const h = 14 + ((x * 37) % 23);
      g.fillRect(x + sx * 0.15, arena.floorY - h + sy * 0.15, 7, h);
    }
  }
}
