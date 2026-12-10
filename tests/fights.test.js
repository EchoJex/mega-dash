/**
 * Boss fights, arenas and elemental attributes — PLUMBING ONLY.
 *
 * These check that every behaviour runs, that state machines advance instead of
 * throwing, that layer fallback picks the right entry, and that attributes obey
 * their structural rules (no stacking, source immunity). They deliberately do
 * NOT assert damage numbers, cooldowns or spawn counts: those are placeholders
 * straight off the tracker's adjectives and pinning them would only break the
 * build every time one is nudged. See the testing note in CLAUDE.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTS, fightFor, hasFight, BOSS_BURN_SCALE, faceAfterRear, warnSteps } from '../src/systems/bossFights.js';
import { BOSSES, BOSS_BY_ID, PLAYABLE_BOSSES, makeBossBag } from '../src/data/bosses.js';
import { hasLadder } from '../src/data/weapons.js';
import * as Attr from '../src/systems/attributes.js';
import * as Arena from '../src/systems/arena.js';
import { FEEL } from '../src/config/feel.js';

const VIEW_W = 400, FLOOR = 184;

/** A boss mid-fight in its own arena, with everything a behaviour may read. */
function harness(bossId, layer) {
  const def = BOSS_BY_ID[bossId];
  const arena = Arena.makeArena(def, layer, VIEW_W, FLOOR);
  const shots = [], shakes = [], hurts = [], shoves = [], blocks = [], bossHits = [], held = [];
  const bullets = [];
  const status = Attr.makeStatus();
  // Must match what GameScene.spawnBoss actually builds. `anim` in particular
  // is not optional: behaviours bob and pulse off it, and a harness without it
  // silently produced NaN positions — which then froze the state machine
  // before it reached the code the test was there to exercise. A harness that
  // is missing a field does not fail, it just stops testing.
  const boss = {
    ...def, layer, x: 200, y: FLOOR - 42, w: 32, h: 42,
    hp: 100, maxHp: 100, anim: 0, state: 'idle',
    isBoss: true, status: {}, fs: null, hs: null,
  };
  const player = { x: 80, y: FLOOR - 24, vx: 0, vy: 0, onGround: true };
  // A boss may summon, and a hazard may reach through what it summoned. The
  // harness has to own a real list for both — the same lesson as `anim`: a
  // missing field does not fail loudly, it just stops testing the code.
  const minions = [];
  return {
    arena, shots, shakes, hurts, shoves, blocks, status, boss, player, minions,
    ctx: {
      boss, player, layer, arena, floorY: FLOOR,
      minions,
      vaporise: (e) => { e.hp = 0; },
      // The room hitting its own boss — Strike Man's lifted training bag.
      hitBoss: (dmg) => { bossHits.push(dmg); },
      summon: (kind, x, y, cap = 99) => {
        if (minions.filter((m) => m.hp > 0 && m.kind === kind).length >= cap) return null;
        const m = { kind, x, y, w: 12, h: 12, hp: 10, vx: -0.5, vy: 0, status: {} };
        minions.push(m);
        return m;
      },
      playerBox: { x: 86, y: FLOOR - 22, w: 12, h: 22 },
      bounds: { x0: 16, x1: VIEW_W - 16 },
      // Arrived with Thorn Man's ground cover, which reacts to the player's own
      // shots and reads the Swarm Caller's allies off the run.
      bullets,
      run: { allies: [], coverSlow: 1 },
      elementOf: (id) => (id === 'poison_test' ? 'Poison' : 'Typeless'),
      shoot: (s) => shots.push(s),
      // EVERY KEY THE REAL CONTEXT HAS. A fake that is missing one does not
      // fail loudly, it fails as a TypeError deep inside a state machine that
      // then wedges before reaching the line under test — which is exactly how
      // a whole boss harness once ran green against a fight that died on a
      // real device. `sfx` arrived with Strike Man's thrown bag.
      sfx: () => {},
      shake: (mag, dur) => shakes.push({ mag, dur }),
      hurt: (x, d) => hurts.push({ x, d }),
      playerInvuln: 0,
      // The Grass boss's vine grab: where the player is pinned this step.
      hold: (x, y) => { held.push({ x, y }); },
      // The Water boss's layer 3: what a spike costs, the beam after it, and
      // swimming in his tsunami.
      hazardDamage: 4, beam: () => {}, swim: () => {},
      status: (id, f, o) => Attr.applyStatus(status, id, f, o),
      patch: (id, x, y, w, h, f, o = {}) =>
        Attr.addPatch(arena.patches, Object.assign(Attr.makePatch(id, x, y, w, h, f), o)),
      shove: (dx, dy) => { shoves.push({ dx, dy }); player.x += dx; player.y += dy; },
      blockAt: (x, y, r) => blocks.push({ x, y, r }),
      flash: (frames, at) => {
        arena.flash = Math.max(arena.flash, frames);
        if (at !== undefined) arena.boltX = at;
      },
    },
    bossHits,
    bullets,
    held,
  };
}

/**
 * Every written layer runs a long stretch without throwing AND does something.
 *
 * These were two tests running two near-identical simulations. A layer that
 * throws and a layer that silently does nothing are both "this fight is broken",
 * and one pass over each layer answers both — a boss that never acts is not
 * meaningfully different from one that crashes, from the player's side.
 */
test('every defined fight layer runs a long stretch, without throwing and without idling', () => {
  for (const [id, f] of Object.entries(FIGHTS)) {
    for (const kind of ['attack', 'hazard']) {
      for (const layer of [1, 2, 3]) {
        const beh = f[kind][layer];
        if (!beh) continue;
        const h = harness(id, layer);
        let pushed = false;
        assert.doesNotThrow(() => {
          // Long enough for every state machine to cycle several times,
          // including Blaze Man's layer-3 flood at ~900 frames.
          for (let i = 0; i < 3000; i++) {
            h.boss.anim++;                 // GameScene does this before stepping
            beh.step(h.ctx);
            Arena.stepArena(h.arena);
            // Sampled per frame, not read at the end: a force is rebuilt every
            // frame rather than accumulated, so by the last frame it may be
            // back at zero. Tempest Man's whole layer-1 hazard is push — rain
            // and the current toward the drain — and it spawns nothing at all,
            // so counting only spawned things scored a working hazard as idle.
            if (h.arena.push.x || h.arena.push.y) pushed = true;
          }
        }, `${id} ${kind} L${layer}`);
        // Shoves and bullet-blocking count as acting: Tempest Man's attack
        // layers fire nothing at all — the jetpack plume IS the attack — and
        // scoring that as idle would be measuring the wrong thing.
        //
        // So does DRAGGING THE PLAYER'S FEET. Thorn Man's layer-1 ground cover
        // spawns nothing, pushes nothing and hurts nobody — standing in it is
        // "a slightly noticeable movement speed drop" and that is the entire
        // layer. A hazard whose only effect is on the player's own movement is
        // still a hazard, and the list has to be able to see it or the next one
        // like it gets written off as idle.
        const slowed = (h.ctx.run.coverSlow ?? 1) < 1 ? 1 : 0;
        const acted = h.shots.length + h.shakes.length + h.hurts.length
          + h.arena.hazards.length + h.arena.patches.length + (pushed ? 1 : 0)
          + h.shoves.length + h.blocks.length + slowed;
        assert.ok(acted > 0, `${id} ${kind} L${layer} did nothing across 3000 frames`);

        // A NaN position is worse than a crash: the boss keeps "running", every
        // comparison against it is false, and the state machine wedges in
        // whatever mode it was in — so the fight looks alive and does nothing.
        // That is exactly how a real crash in Tempest Man's climb state stayed
        // hidden behind a green test.
        assert.ok(Number.isFinite(h.boss.x) && Number.isFinite(h.boss.y),
          `${id} ${kind} L${layer} left the boss at a non-finite position`);
      }
    }
  }
});

/**
 * A STATE MACHINE THAT WEDGES IS THE QUIET FAILURE MODE.
 *
 * It throws nothing, it keeps being called, and it keeps doing whatever its
 * current mode does forever — so "runs without throwing" and "does something"
 * are both satisfied while the fight is broken. Requiring the cycle to CLOSE
 * twice is what catches it: every attack loop is a loop, and one that never
 * comes back round to where it started is stuck.
 */
test('every attack loop cycles back to its opening state, more than once', () => {
  for (const [id, f] of Object.entries(FIGHTS)) {
    for (const layer of [1, 2, 3]) {
      const beh = f.attack[layer];
      if (!beh) continue;
      const h = harness(id, layer);
      let opening = null, left = false, closes = 0;
      const seen = new Set();
      for (let i = 0; i < 6000; i++) {
        h.boss.anim++;
        beh.step(h.ctx);
        Arena.stepArena(h.arena);
        const mode = h.boss.fs?.mode;
        if (mode === undefined) continue;
        seen.add(mode);
        if (opening === null) { opening = mode; continue; }
        if (mode !== opening) { left = true; continue; }
        if (left) { closes++; left = false; }
      }
      assert.ok(seen.size > 1, `${id} attack L${layer} never left '${opening}'`);
      assert.ok(closes >= 2,
        `${id} attack L${layer} wedged in '${[...seen].pop()}' — `
        + `reached ${[...seen].join('/')} but closed the cycle ${closes} time(s)`);
    }
  }
});

/**
 * Stated as a PROPERTY rather than as an example.
 *
 * It used to name Strike Man, whose hazard was written to layer 1 only — and
 * then his layers 2 and 3 were built and the test failed for the best possible
 * reason. Every boss with a fight now has all three of both, so there is no
 * live example of a fallback left to point at, and picking a new one would
 * only book the same appointment again. The rule holds whatever the table
 * contains: a layer resolves to the hardest one WRITTEN at or below it.
 */
test('layer falls BACK to the hardest layer written, never forward', () => {
  for (const [id, entry] of Object.entries(FIGHTS)) {
    for (const kind of ['attack', 'hazard']) {
      for (const layer of [1, 2, 3]) {
        const got = fightFor(id, layer)[kind];
        let want = null;
        for (let l = layer; l >= 1 && !want; l--) want = entry[kind][l] || null;
        assert.equal(got, want, `${id} ${kind} L${layer}`);
      }
    }
  }
  // A boss with no entry at all degrades instead of throwing.
  assert.deepEqual(fightFor('nope', 2), { attack: null, hazard: null });
});

/**
 * A fight may only be as complete as its tracker fields. This is the guard
 * against filling a `null` in because it looked like a gap — the layers a boss
 * has must match the layers the owner has actually written.
 */
test('no boss has more built layers than the tracker defines', () => {
  const written = {
    proto: { attack: 3, hazard: 3 },
    blaze: { attack: 3, hazard: 3 },
    tempest: { attack: 3, hazard: 3 },
    volt: { attack: 3, hazard: 3 },
    strike: { attack: 3, hazard: 3 },
    thorn: { attack: 3, hazard: 3 },
  };
  assert.deepEqual(Object.keys(FIGHTS).sort(), Object.keys(written).sort(),
    'a boss gained or lost a fight entry — update the expected map with it');
  for (const [id, want] of Object.entries(written)) {
    for (const kind of ['attack', 'hazard']) {
      const built = [1, 2, 3].filter((l) => FIGHTS[id][kind][l]).length;
      assert.equal(built, want[kind], `${id} ${kind}`);
    }
  }
});

test('every furnished boss gets the geometry its hazards need', () => {
  const core = Arena.makeArena(BOSS_BY_ID.proto, 1, VIEW_W, FLOOR);
  assert.ok(core.turrets.length > 0, 'Proto Mk0 needs ceiling turrets');

  const blaze = Arena.makeArena(BOSS_BY_ID.blaze, 1, VIEW_W, FLOOR);
  assert.ok(blaze.platforms.length > 0, 'Blaze Man needs phasing platforms');
  assert.equal(blaze.liquid.kind, 'lava');

  const torrent = Arena.makeArena(BOSS_BY_ID.tempest, 2, VIEW_W, FLOOR);
  assert.ok(torrent.drain, 'Tempest Man needs a drain');
  assert.equal(torrent.liquid.kind, 'water');
  assert.equal(torrent.drain.grateHurts, true, 'the grate hurts from layer 2');
  assert.equal(torrent.pipes.length, 2, 'barrels and spike balls come out of the pipes');

  const volt = Arena.makeArena(BOSS_BY_ID.volt, 2, VIEW_W, FLOOR);
  assert.ok(volt.panels.length > 1, 'Volt Man needs floor panels to sweep');
  assert.ok(volt.conductors.length > 0, 'and conductors overhead');
  // The sweep has to be able to reach anywhere the player can stand: a gap in
  // the tiling would be a permanent safe square that makes it optional.
  const span = volt.panels.reduce((s, p) => s + p.w, 0);
  assert.ok(span >= volt.x1 - volt.x0 - volt.panels.length,
    'the panels must tile the whole floor, leaving no free square');

  const strike = Arena.makeArena(BOSS_BY_ID.strike, 1, VIEW_W, FLOOR);
  assert.ok(strike.rails.length > 0, 'Strike Man needs ceiling rails');

  // A boss with no furniture entry still gets a valid, empty room.
  const other = Arena.makeArena(BOSS_BY_ID.thorn, 1, VIEW_W, FLOOR);
  assert.deepEqual(other.turrets, []);
  assert.equal(other.liquid, null);
});

/**
 * THE LAMP IS THE HAZARD. A floor panel that energised without warning would be
 * a tax rather than something to read, and every layer escalates the speed and
 * the coverage — never the warning. This is the one Volt Man invariant worth
 * pinning, because losing it would not fail any other test.
 */
test('a Volt Man floor panel is never live without having been telegraphed', () => {
  for (const layer of [1, 2, 3]) {
    const h = harness('volt', layer);
    const hz = FIGHTS.volt.hazard[layer];
    const warned = new Set();
    for (let i = 0; i < 3000; i++) {
      hz.step(h.ctx);
      Arena.stepArena(h.arena);
      h.arena.panels.forEach((p, k) => {
        if (p.tell > 0 || p.pending > 0) warned.add(k);
        if (p.live > 0) {
          assert.ok(warned.has(k),
            `panel ${k} energised with no lamp warning at L${layer} frame ${i}`);
        }
      });
    }
    assert.ok(warned.size > 0, `the L${layer} sweep never ran`);
  }
});

/**
 * Tempest Man's pipes deliver different things per layer, and the difference is
 * the whole shape of the room: at layer 1 they hand you footing, at layer 3
 * they hand you spikes. Asserted as WHICH KINDS appear, not how many — the
 * cadence is a placeholder.
 */
test('the Water boss\'s pipes send barrels at layers 1 and 2 and nothing at layer 3', () => {
  const kindsAt = (layer) => {
    const h = harness('tempest', layer);
    const hz = FIGHTS.tempest.hazard[layer];
    const kinds = new Set();
    for (let i = 0; i < 6000; i++) {
      hz.step(h.ctx);
      Arena.stepArena(h.arena);
      for (const o of h.arena.hazards) kinds.add(o.kind);
      h.arena.hazards.length = 0;      // collect and clear; drift is not the point
    }
    return kinds;
  };
  assert.deepEqual([...kindsAt(1)], ['barrel'], 'layer 1 is barrels only');
  assert.deepEqual([...kindsAt(2)], ['barrel'], 'layer 2 is barrels only');
  assert.deepEqual([...kindsAt(3)], [], 'layer 3: the pipes send nothing');
});

test('a Water boss barrel is standable and shootable; a spike ball he drops is neither', () => {
  const h = harness('tempest', 2);
  const seen = {};
  for (let i = 0; i < 6000 && Object.keys(seen).length < 2; i++) {
    h.boss.anim++;
    FIGHTS.tempest.attack[2].step(h.ctx);
    FIGHTS.tempest.hazard[2].step(h.ctx);
    Arena.stepArena(h.arena);
    for (const o of h.arena.hazards) seen[o.kind] ??= o;
  }
  assert.equal(seen.barrel.solid, true, 'a barrel is footing');
  assert.ok(seen.barrel.hp > 0, 'and can be shot away');
  assert.equal(seen.barrel.damage, undefined, 'standing on one must not hurt');
  assert.ok(seen.spikeball.damage > 0);
  assert.notEqual(seen.spikeball.solid, true, 'you cannot stand on a spike ball');
  // Both are popped by the central ball; nothing despawns on a timer, or the
  // drain would be decorative.
  assert.equal(seen.barrel.popsOnBall, true);
  assert.equal(seen.spikeball.popsOnBall, true);
  assert.equal(seen.barrel.ttl, undefined);
});

/**
 * Tempest Man's attack is a body and an exhaust plume — he fires nothing. This
 * guards that reading of the field, because the previous one gave him a water
 * cannon and the two are not compatible.
 */
test('Tempest Man attacks with his jetpack, never with a projectile', () => {
  for (const layer of [1, 2, 3]) {
    const h = harness('tempest', layer);
    const atk = FIGHTS.tempest.attack[layer];
    for (let i = 0; i < 2000; i++) atk.step(h.ctx);
    assert.equal(h.shots.length, 0, `L${layer} should fire nothing`);
    assert.ok(h.blocks.length > 0, `L${layer} plume should eat player fire`);
    assert.ok(h.boss.jet, 'the plume must be published for the renderer');
    assert.equal(h.boss.contactDamage > 1, true, 'touching him is the damage');
  }
});

/**
 * THE WATER BOSS'S DRAWING SETS HIS TIMING (tools/art/tempest.mjs says the
 * rules in words for the brief). Read from frame data, so a redraw passes.
 */
/**
 * BOSS WARNINGS (owner's fairness picks, 2 Dec 2026): a wind-up lasts at least the run's
 * warning, which starts at bossWarnStart and falls evenly to bossWarnFloor by minute
 * bossWarnMinutes. A longer wind-up keeps its length, and a slowed drawing still shows
 * every picture in order, the move landing on the step that follows the wind-up.
 */
test('boss warnings start long, fall to the floor, and never cut a longer wind-up', async () => {
  const { bossStep, clipLen } = await import('../src/systems/frame-data.js');
  const end = FEEL.bossWarnMinutes * 3600;
  assert.equal(warnSteps(0), FEEL.bossWarnStart);
  assert.equal(warnSteps(end), FEEL.bossWarnFloor);
  assert.equal(warnSteps(end * 2), FEEL.bossWarnFloor, 'it never falls below the floor');
  assert.ok(warnSteps(end / 2) < warnSteps(0) && warnSteps(end / 2) > warnSteps(end), 'it falls on the way');
  assert.equal(warnSteps(0, FEEL.bossWarnStart + 30), FEEL.bossWarnStart + 30, 'a longer wind-up keeps its length');
  // A 12-step drawn wind-up spread over 60, in a 20-step clip.
  const b = { clipT: 0, slow: { lead: 12, len: 60 } }, c = { total: 20 };
  assert.equal(clipLen(c, b), 68);
  let last = -1;
  for (let t = 1; t <= 68; t++) {
    b.clipT = t;
    assert.ok(bossStep(b) >= last, 'the pictures play in order');
    last = bossStep(b);
  }
  b.clipT = 61;
  assert.equal(bossStep(b), 12, 'the first picture after the wind-up shows the step it lands');
});

test("Water boss: his waits last as long as his drawn clips, and every move names a drawn clip", async () => {
  const { clipOf } = await import('../src/systems/frame-data.js');
  const K = 'boss:tempest:body';
  assert.ok(clipOf(K, 'tell').total >= 60, 'the wait before the divebomb is too short to read');
  // Nothing on his sheet hits; every frame's one spawn point is his tank bar's
  // corner, which the game draws the bar's level and his water from.
  for (const name of ['idle', 'fly', 'tell', 'dive', 'climb', 'land', 'refill', 'hop', 'squat', 'dash', 'slam']) {
    const c = clipOf(K, name);
    assert.equal(c.hits.length, 0, `${name}: nothing on his sheet hits`);
    assert.equal(c.spawns.length, c.holds.length, `${name}: every frame marks the tank bar's corner`);
  }
  // Every layer: each mode lasts what its clip says, and names a clip he has. A wind-up
  // (the tell, the squat) lasts at least the run's warning (owner's fairness picks).
  const timed = { tell: 'tell', hop: 'hop', squat: 'squat' };
  const windup = new Set(['tell', 'squat']);
  for (const layer of [1, 2, 3]) {
    const h = harness('tempest', layer), seen = new Set(), spans = {};
    let was = null, since = 0;
    for (let i = 0; i < 12000; i++) {
      h.boss.anim++;
      FIGHTS.tempest.attack[layer].step(h.ctx);
      const m = h.boss.fs.mode;
      seen.add(m);
      assert.ok(clipOf(K, h.boss.clip), 'he named a clip his sheet lacks');
      assert.ok(h.boss.facing === 1 || h.boss.facing === -1, 'he must face one way or the other');
      assert.ok(h.boss.tank >= 0 && h.boss.tank <= 1, 'the tank is published from empty to full');
      if (m !== was) { if (timed[was]) spans[was] = i - since; since = i; was = m; }
    }
    for (const [mode, clip] of Object.entries(timed)) {
      const drawn = clipOf(K, clip).total, want = windup.has(mode) ? warnSteps(0, drawn) : drawn;
      if (spans[mode] !== undefined) assert.equal(spans[mode], want, `L${layer} ${mode} lasts its drawn clip, or the warning`);
    }
    assert.ok(seen.has('refill') && seen.has('hop') && seen.has('climb'), `L${layer} lands, refills and hops`);
    assert.equal(seen.has('land'), layer < 3, 'layers 1 and 2 set down gently; layer 3 never does');
    assert.equal(seen.has('dive'), layer === 3, 'only layer 3 divebombs');
    assert.equal(seen.has('dash'), layer === 2, 'only layer 2 dashes');
  }
});

/**
 * THE TSUNAMI (layer 3). The divebomb sends one wave each way; a player deep
 * in one when it reaches the wall is pinned there and hit; one riding near its
 * top is let go.
 */
test("Water boss: the divebomb's waves pin a player caught deep, and spare one riding the top", () => {
  for (const riding of [false, true]) {
    const h = harness('tempest', 3);
    let waves = [], pinnedHits = 0, heldSteps = 0;
    for (let i = 0; i < 4000; i++) {
      h.boss.anim++;
      FIGHTS.tempest.attack[3].step(h.ctx);
      waves = h.arena.hazards.filter((o) => o.kind === 'wave');
      if (waves.length) {
        // Keep the player in the way of a wave: on the floor, or near its top.
        const w = waves[0];
        if (!w.crash) {
          h.ctx.playerBox.x = w.x + 4;
          h.ctx.playerBox.y = riding ? w.y - 10 : FLOOR - 22;
        }
      }
      heldSteps = h.held.length; pinnedHits = h.hurts.length;
      if (!waves.length && heldSteps + pinnedHits > 0) break;
    }
    if (riding) assert.equal(h.held.length, 0, 'riding the top, he is not pinned');
    else {
      assert.ok(h.held.length > 0, 'caught deep, he is pinned to the wall');
      assert.ok(h.hurts.some((x) => x.d === 4), 'and takes the spike damage');
    }
  }
});

test('phasing platforms never all vanish at once', () => {
  const a = Arena.makeArena(BOSS_BY_ID.blaze, 1, VIEW_W, FLOOR);
  for (let i = 0; i < 5000; i++) {
    Arena.stepArena(a);
    assert.ok(a.platforms.some((p) => p.on), `no shelter left at frame ${i}`);
  }
});

/**
 * Blaze Man's layer-3 flood removes the floor for 30 seconds, so the platforms
 * become the only footing in the room. If they are all phased out, all Hot, or
 * all occupied by the boss, the fight is unsurvivable through no fault of the
 * player. This walks the whole flood and checks the guarantee every frame.
 */
test('the layer-3 flood always leaves somewhere safe to stand', () => {
  const h = harness('blaze', 3);
  const { attack, hazard } = fightFor('blaze', 3);
  let floodFrames = 0, worst = null;

  for (let i = 0; i < 8000; i++) {
    attack.step(h.ctx);
    hazard.step(h.ctx);
    Arena.stepArena(h.arena);

    const q = h.arena.liquid;
    if (!q || q.h <= 0.5) continue;
    floodFrames++;

    const perch = h.boss.fs?.perch;
    const safe = h.arena.platforms.filter((pl) => {
      if (!pl.on || pl === perch) return false;
      if (pl.hot > 0) return false;
      // A platform with Hot terrain on it is not a refuge either.
      return !h.arena.patches.some((p) =>
        p.x < pl.x + pl.w && p.x + p.w > pl.x && Math.abs(p.y - (pl.y - 3)) < 6);
    });
    if (safe.length === 0) { worst = i; break; }
  }

  assert.ok(floodFrames > 600, `the flood barely happened (${floodFrames} frames)`);
  assert.equal(worst, null, `no safe platform at frame ${worst} of the flood`);
});

/**
 * ROCKS KEEP FALLING, AND NEVER LEAVE EVERY PLATFORM HOT.
 *
 * The owner's rule of 17 Oct 2026: rocks fall semi-randomly, up to five at
 * once, and may land on a platform only while a platform next to it is safe.
 * The property that protects the player is that some platform (not the boss's
 * lift) is always cool — checked every frame, flood or not — and that the
 * shower does not simply stop during the flood.
 */
test('rocks keep falling and never leave every platform Hot', () => {
  for (const layer of [1, 3]) {
    const h = harness('blaze', layer);
    const { attack, hazard } = fightFor('blaze', layer);
    let rocksDuringFlood = 0, most = 0;
    const seen = new Set();
    for (let i = 0; i < 8000; i++) {
      attack.step(h.ctx);
      hazard.step(h.ctx);
      Arena.stepArena(h.arena);
      const rocks = h.arena.hazards.filter((r) => r.kind === 'rock');
      most = Math.max(most, rocks.length);
      const guests = h.arena.platforms.filter((pl) => pl !== h.arena.lift);
      assert.ok(guests.some((pl) => !pl.hot), `layer ${layer}: every platform Hot at frame ${i}`);
      if (h.arena.liquid?.h > 0.5) for (const r of rocks) if (!seen.has(r)) { seen.add(r); rocksDuringFlood++; }
    }
    assert.ok(most <= 5, `layer ${layer}: ${most} rocks in the air at once`);
    if (layer === 3) assert.ok(rocksDuringFlood > 0, 'the shower stopped entirely during the flood');
  }
});

/**
 * THE BOSS'S LIFT IS HIS ALONE, and it must not be counted as shelter. It is
 * always solid, so if the "never leave the player with nowhere to stand" rule
 * saw it, that rule would be satisfied at every moment by a platform the player
 * cannot use while he is standing on it.
 */
test('Blaze Man layer 3 gives the boss his own lift and still leaves shelter', () => {
  const h = harness('blaze', 3);
  const { attack, hazard } = fightFor('blaze', 3);
  assert.ok(h.arena.lift, 'layer 3 must build the lift');
  assert.ok(h.arena.platforms.includes(h.arena.lift));

  for (let i = 0; i < 6000; i++) {
    attack.step(h.ctx);
    hazard.step(h.ctx);
    Arena.stepArena(h.arena);
    const shelter = h.arena.platforms.filter((p) => !p.lift);
    assert.ok(shelter.some((p) => p.on),
      `every player platform was gone at frame ${i}`);
  }
});

test('Blaze Man layers 1 and 2 have no lift — it is a layer-3 tell', () => {
  for (const layer of [1, 2]) {
    assert.equal(harness('blaze', layer).arena.lift, undefined);
  }
});

test('Blaze Man layers 2 and 3 use the SAME arena hazard', () => {
  // The owner's correction: the room stops escalating at layer 2. Layer 3's
  // escalation is the boss's flood, not a bigger rockfall.
  const rocksIn = (layer) => {
    const h = harness('blaze', layer);
    const hz = FIGHTS.blaze.hazard[layer];
    let count = 0, seen = new Set();
    for (let i = 0; i < 4000; i++) {
      hz.step(h.ctx);
      Arena.stepArena(h.arena);
      for (const r of h.arena.hazards) {
        if (!seen.has(r)) { seen.add(r); count++; }
      }
      h.arena.hazards.length = 0;          // collect and clear, ignore landing
    }
    return { count, size: [...seen][0]?.w, fall: [...seen][0]?.vy };
  };
  const l1 = rocksIn(1), l2 = rocksIn(2), l3 = rocksIn(3);
  assert.equal(l2.size, l3.size, 'L2 and L3 rocks must be the same size');
  assert.equal(l2.fall, l3.fall, 'L2 and L3 rocks must fall at the same speed');
  assert.ok(l2.size > l1.size, 'L2 rocks should be slightly bigger than L1');
  assert.ok(l2.fall > l1.fall, 'L2 rocks should fall slightly faster than L1');
});

test('Blaze Man has no permanent lava pools', () => {
  // Removed with the owner's correction — the arena hazard is rocks only.
  const h = harness('blaze', 3);
  const { hazard } = fightFor('blaze', 3);
  for (let i = 0; i < 2000; i++) { hazard.step(h.ctx); Arena.stepArena(h.arena); }
  assert.equal(h.arena.patches.filter((p) => p.permanent).length, 0);
});

test('a status refreshes its duration instead of stacking', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'burn', 100);
  for (let i = 0; i < 50; i++) Attr.stepStatus(bag);
  assert.equal(bag.burn.t, 50);
  Attr.applyStatus(bag, 'burn', 100);
  assert.equal(bag.burn.t, 100, 'reapplying should reset, not add');
});

test('burn deals whole points of damage and then expires', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'burn', FEEL.burnFrames);
  let total = 0;
  for (let i = 0; i < FEEL.burnFrames + 10; i++) total += Attr.stepStatus(bag);
  assert.ok(Number.isInteger(total), 'damage must arrive in whole points');
  assert.ok(total > 0, 'burn should do something');
  assert.equal(Attr.hasStatus(bag, 'burn'), false, 'burn must expire');
});

test('an actor is immune to terrain attributes it created itself', () => {
  const list = [];
  const box = { x: 10, y: 10, w: 10, h: 10 };
  Attr.addPatch(list, Attr.makePatch('hot', 0, 0, 40, 40, 60, 'player'));
  assert.equal(Attr.patchAt(list, box, 'player'), null, 'own Hot must not burn you');
  assert.ok(Attr.patchAt(list, box, 'boss'), 'but it still burns the enemy');
});

test('substantial overlap refreshes in place; partial overlap is new ground', () => {
  // Merging on ANY overlap is what let a bouncing trail weld into one strip
  // whose clock never started. Only genuinely the same ground refreshes, and
  // the span never grows.
  const same = [];
  Attr.addPatch(same, Attr.makePatch('hot', 0, 0, 20, 4, 60));
  Attr.addPatch(same, Attr.makePatch('hot', 2, 0, 20, 4, 90));
  assert.equal(same.length, 1, '90% overlap is the same ground');
  assert.equal(same[0].t, 90, 'and takes the longer duration, not the sum');
  assert.equal(same[0].w, 20, 'the span must NOT grow');

  const apart = [];
  Attr.addPatch(apart, Attr.makePatch('hot', 0, 0, 20, 4, 60));
  Attr.addPatch(apart, Attr.makePatch('hot', 10, 0, 20, 4, 90));
  assert.equal(apart.length, 2, 'half-overlapping ground ages on its own clock');
});

test('a permanent pool never weakens or expires', () => {
  const list = [];
  const pool = Attr.addPatch(list, Object.assign(
    Attr.makePatch('hot', 0, 0, 20, 4, 1), { permanent: true }));
  for (let i = 0; i < 1000; i++) Attr.stepPatches(list);
  assert.equal(list.length, 1, 'a lava pool lasts the whole fight');
  assert.equal(Attr.patchFrac(pool), 1, 'and stays at full strength');
});

/**
 * THE THREE SLOWS ARE ONE MECHANIC IN THREE COLOURS.
 *
 * This test used to assert the opposite — that constrict and freeze HOLD the
 * target — because that is what they did. The tracker now says both are
 * "functionally the same as stun", differing only by "elementally correct color
 * hue", so the contract inverted. What is guarded is the SHAPE: all three
 * stack, none of them hold, and each reads as a different element.
 */
test('stun, constrict and freeze are one behaviour with three tints', () => {
  const tints = new Set();
  for (const id of ['stun', 'constrict', 'freeze']) {
    assert.notEqual(Attr.ATTR[id].held, true, `${id} must not hold the target`);
    assert.equal(Attr.ATTR[id].stacks, true, `${id} must stack like stun`);
    tints.add(Attr.ATTR[id].tint);

    const bag = Attr.applyStatus(Attr.makeStatus(), id, 30, { step: 0.7 });
    assert.equal(Attr.isHeld(bag), false, `${id} must not read as held`);
    assert.ok(Attr.speedMult(bag) < 1, `${id} must slow the target`);
  }
  assert.equal(tints.size, 3, 'but each must read as a different element');

  // The Sinister Stare's aggro pause is NOT elemental and is still a real hold —
  // it is the only thing left that stops an actor outright.
  assert.equal(Attr.ATTR.stareHold.held, true);
});

/**
 * STUN IS A SLOW, NOT A HOLD, and it is the only attribute that stacks.
 *
 * Constrict and freeze have since joined it rather than opposing it — see the
 * test above. What this guards is the arithmetic: a multiplicative cut that
 * resets its own duration on every re-application, and a ceiling so a stack
 * cannot reach the softlock it once did.
 */
test('stun slows multiplicatively and stacks instead of holding', () => {
  assert.notEqual(Attr.ATTR.stun.held, true, 'stun must not hold the target');

  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  assert.equal(Attr.isHeld(bag), false, 'a stunned actor can still act');
  assert.ok(Math.abs(Attr.speedMult(bag) - 0.7) < 1e-9);

  // Each stack takes its cut of what is LEFT, so two stacks is 0.49, not 0.4.
  Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  assert.ok(Math.abs(Attr.speedMult(bag) - 0.49) < 1e-9);
  assert.equal(bag.stun.stacks, 2);
  assert.equal(bag.stun.t, 300, 're-application resets the full duration');

  // ...and it never reaches zero, which is why no cap is needed.
  for (let i = 0; i < 40; i++) Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  assert.ok(Attr.speedMult(bag) > 0);
});

test('an expired stun drops its stacks rather than resuming from them', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'stun', 2, { step: 0.7 });
  Attr.applyStatus(bag, 'stun', 2, { step: 0.7 });
  assert.equal(bag.stun.stacks, 2);
  for (let i = 0; i < 4; i++) Attr.stepStatus(bag);
  Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  assert.equal(bag.stun.stacks, 1, 'a fresh stun starts over at one stack');
});

/**
 * THE TWO RULES A CONTINUOUS HAZARD DEPENDS ON.
 *
 * Volt Man's linger panels and Thorn Man's ground cover both apply their status
 * EVERY FRAME the player is touching them. Under the old single-timer model
 * that meant the stack count climbed without bound and, far worse, the shared
 * clock was reset to full sixty times a second — so the status could not begin
 * expiring until contact ended. Standing on a live panel bought a stun that
 * only started counting down once you stepped off it.
 */
test('a named source holds ONE stack however long the contact lasts', () => {
  const bag = Attr.makeStatus();
  for (let i = 0; i < 120; i++) {
    Attr.applyStatus(bag, 'stun', 60, { step: 0.7, src: 'panel:40' });
  }
  assert.equal(bag.stun.stacks, 1, 'contact duration must not deepen a status');
  assert.ok(Math.abs(Attr.speedMult(bag) - 0.7) < 1e-9);
});

/**
 * A source keeps its ONE stack alive while you are touching it — a hazard you
 * can stand in unpunished is scenery — but it must not bank duration. The old
 * model reset the shared clock every frame, so a long stand meant the status
 * ran its FULL duration again from the moment you left. The stack now ages
 * continuously, so stepping off is the end of it.
 */
test('a long contact does not extend the status past the moment you leave', () => {
  const bag = Attr.makeStatus();
  let deepest = 0;
  for (let i = 0; i < 600; i++) {          // ten seconds of standing in it
    Attr.applyStatus(bag, 'stun', 30, { step: 0.7, src: 'cover:8' });
    Attr.stepStatus(bag);
    deepest = Math.max(deepest, bag.stun?.stacks ?? 0);
  }
  assert.equal(deepest, 1,
    `one source reached ${deepest} stacks over ten seconds of contact`);

  // Step off. It must be gone inside its own stated duration, never restart one.
  let frames = 0;
  while (Attr.hasStatus(bag, 'stun') && frames < 300) { Attr.stepStatus(bag); frames++; }
  assert.ok(frames <= 30,
    `took ${frames} frames to clear after contact ended; the duration is 30`);
});

test('different sources stack independently, each on its own clock', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'stun', 4, { step: 0.7, src: 'panel:a' });   // short
  Attr.applyStatus(bag, 'stun', 90, { step: 0.7, src: 'panel:b' });  // long
  assert.equal(bag.stun.stacks, 2, 'two panels are two stacks');
  assert.ok(Math.abs(Attr.speedMult(bag) - 0.49) < 1e-9);

  // The short one expires on its own without taking the long one with it.
  for (let i = 0; i < 5; i++) Attr.stepStatus(bag);
  assert.equal(bag.stun.stacks, 1, 'the short stack should have aged out alone');
  assert.ok(Math.abs(Attr.speedMult(bag) - 0.7) < 1e-9);
  assert.equal(Attr.hasStatus(bag, 'stun'), true, 'the long stack must survive');
});

test('an unnamed source still stacks — a discrete hit is a new application', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  Attr.applyStatus(bag, 'stun', 300, { step: 0.7 });
  assert.equal(bag.stun.stacks, 2,
    'two shots landing are two stacks; only continuous emitters dedupe');
});

test('other statuses still refuse to stack with themselves', () => {
  const bag = Attr.makeStatus();
  Attr.applyStatus(bag, 'burn', 120);
  Attr.applyStatus(bag, 'burn', 120);
  assert.equal(bag.burn.t, 120, 'a second burn refreshes, never adds');
  assert.equal(bag.burn.stacks, undefined);
});

test('flinch and knockback are NOT modelled as attributes', () => {
  for (const bad of ['flinch', 'knockback']) {
    assert.equal(Attr.ATTR[bad], undefined,
      `${bad} is basic hitbox interaction, not a status — see CLAUDE.md`);
  }
});

/**
 * HOT MUST START COOLING WHEN IT IS APPLIED.
 *
 * The bug this guards: addPatch merged on ANY overlap, so a bouncing fireball
 * welded its whole trail into one patch and reset that strip's clock on every
 * bounce. Ground touched first stayed at full heat until the fireball expired,
 * and only then began to cool — Hot appeared to last far longer than its
 * duration, and the duration itself looked broken.
 */
test('a bouncing trail cools from the back forward, not all at once', () => {
  const list = [];
  const HOT = 180;
  const step = (n) => { for (let i = 0; i < n; i++) Attr.stepPatches(list); };

  const first = Attr.addPatch(list, Attr.makePatch('hot', 40, 180, 16, 4, HOT, 'boss'));
  step(45);
  assert.equal(first.t, 135, 'the first patch must be ageing immediately');

  // Subsequent bounces land on ADJACENT ground and must not refresh the first.
  for (let b = 1; b < 5; b++) {
    Attr.addPatch(list, Attr.makePatch('hot', 40 + b * 14, 180, 16, 4, HOT, 'boss'));
    assert.ok(first.t < HOT, `bounce ${b + 1} refreshed ground it did not touch`);
    step(45);
  }
  assert.ok(list.length > 1, 'a trail must be several patches, not one welded strip');
});

test('re-heating the same ground refreshes and never stacks', () => {
  // The tracker is explicit: Hot does not stack with itself but resets duration.
  const list = [];
  Attr.addPatch(list, Attr.makePatch('hot', 100, 180, 16, 4, 180, 'boss'));
  for (let i = 0; i < 150; i++) Attr.stepPatches(list);
  assert.equal(list[0].t, 30);
  Attr.addPatch(list, Attr.makePatch('hot', 102, 180, 16, 4, 180, 'boss'));
  assert.equal(list.length, 1, 'the same ground must not become two patches');
  assert.equal(list[0].t, 180, 're-application must reset the duration');
});

test('one patch of Hot lasts exactly its stated duration', () => {
  const list = [];
  Attr.addPatch(list, Attr.makePatch('hot', 0, 180, 16, 4, 180, 'boss'));
  let n = 0;
  while (list.length) { Attr.stepPatches(list); n++; }
  assert.equal(n, 180, '3 seconds at 60fps');
});

test('Blaze Man attack Hot is 1.5 seconds on every layer, and shorter than the hazard', () => {
  // The owner set this explicitly after playtesting 3s. A fireball trail and the
  // layer-3 flood residue are both ATTACK-sourced and must agree. The ARENA
  // hazard's Hot is deliberately longer — a rock scorches, a fireball brushes.
  for (const layer of [1, 2, 3]) {
    const h = harness('blaze', layer);
    const { attack } = fightFor('blaze', layer);
    let seen = 0;
    for (let i = 0; i < 4000 && seen === 0; i++) {
      attack.step(h.ctx);
      Arena.stepArena(h.arena);
      for (const s of h.shots) if (s.hot) { assert.equal(s.hot, 90, `L${layer} fireball Hot`); seen++; }
    }
    assert.ok(seen > 0, `L${layer} never fired a Hot-bearing shot`);
  }
  assert.ok(FEEL.hotLingerFrames > 90, 'a rock must scorch for longer than a fireball brushes');
});

/**
 * THE MARK IS AS LONG AS THE OUTLINE OF THE THING THAT MADE IT (the `terrain width` field and the
 * owner's answers of 8 Dec 2026). Every hot-laying place goes through surfacePatch so they cannot
 * drift apart.
 */
test('a surface patch is as long as its source\'s outline, centred under it', () => {
  const rock = Attr.surfacePatch('hot', 107, Attr.boxOutline(12, 12), 184, 300);   // a 12 x 12 rock
  assert.equal(rock.w, 48);
  assert.equal(rock.x + rock.w / 2, 107, 'centred on the rock');

  const ball = Attr.surfacePatch('hot', 50, Attr.ballOutline(3), 184, 90);          // a 6px fireball
  assert.equal(ball.w, 19, 'a 6px fireball leaves a 19px mark: its circumference');
  assert.ok(Math.abs(ball.x + ball.w / 2 - 50) <= 0.5, 'centred on the fireball');

  // A drawn picture counts the edge pixels of its largest piece only.
  const art = ['####....', '####..#.', '####....', '####....'];
  assert.equal(Attr.artOutline(art), 12, 'a 4 x 4 block has 12 edge pixels; the lone speck is ignored');

  for (const p of [rock, ball]) {
    assert.ok(p.y < 184 && p.y + p.h > 184 - 4, 'the patch must sit in the surface');
  }
  // Degenerate sources still produce something you can see and collide with.
  assert.ok(Attr.surfacePatch('hot', 0, 0, 100, 60).w >= 2);
});

/**
 * The rockfall's readability contract, both halves of it.
 *
 * The shake IS the telegraph, so it has to be long enough to read as a warning
 * and it has to arrive well before the first rock. And however many rocks a
 * cycle throws, only three may be in the air at once — the cap is what keeps a
 * gap to stand in, and it is why the count could be raised at all.
 */
test('the rockfall telegraphs long before it lands, and never exceeds three in the air', () => {
  for (const layer of [1, 2, 3]) {
    const h = harness('blaze', layer);
    const hz = FIGHTS.blaze.hazard[layer];
    let shakeAt = null, firstRockAt = null, peak = 0, total = 0;
    const seen = new Set();

    for (let i = 0; i < 4000; i++) {
      hz.step(h.ctx);
      Arena.stepArena(h.arena);
      // Rocks are not stepped here (that lives in GameScene), so retire them on
      // a fixed flight time — otherwise the cap could never be exercised.
      for (const r of h.arena.hazards) {
        if (seen.has(r)) continue;
        seen.add(r); total++;
        if (firstRockAt === null) firstRockAt = i;
      }
      if (h.shakes.length && shakeAt === null) shakeAt = i;
      peak = Math.max(peak, h.arena.hazards.length);
      if (h.arena.hazards.length && i % 40 === 39) h.arena.hazards.shift();
    }

    // The CONTRACT, not the tuning. "Three in the air" is a number the owner
    // stated, so it is asserted exactly. The shake's length and lead are feel
    // values that will be tuned again, so this only asserts the ORDER that has
    // to hold — the room shakes first, and the shake is still running when the
    // first rock arrives. Pinning the frame counts here would fail the build the
    // next time the telegraph is deliberately retimed.
    assert.ok(peak <= 3, `L${layer} had ${peak} rocks airborne at once`);
    assert.ok(total > 3, `L${layer} only ever produced ${total} rocks`);
    assert.ok(shakeAt !== null && firstRockAt !== null, `L${layer} never ran a cycle`);
    assert.ok(firstRockAt > shakeAt,
      `L${layer} dropped a rock before the shake that is supposed to announce it`);
    assert.ok(h.shakes[0].dur > firstRockAt - shakeAt,
      `L${layer} finished shaking before the first rock landed — the tell and the `
      + `threat never overlap`);
  }
});

test('more rocks per cycle at layer 2 than layer 1, and layer 3 matches layer 2', () => {
  // The owner's correction stands: the ROOM stops escalating at layer 2.
  const per = (layer) => {
    const h = harness('blaze', layer);
    const hz = FIGHTS.blaze.hazard[layer];
    let n = 0;
    const seen = new Set();
    for (let i = 0; i < 1400; i++) {
      hz.step(h.ctx);
      Arena.stepArena(h.arena);
      for (const r of h.arena.hazards) if (!seen.has(r)) { seen.add(r); n++; }
      h.arena.hazards.length = 0;
    }
    return n;
  };
  const l1 = per(1), l2 = per(2), l3 = per(3);
  assert.ok(l2 > l1, `L2 (${l2}) should throw more rocks than L1 (${l1})`);
  assert.equal(l2, l3, 'L3 uses the same rockfall as L2');
});

test('a patch can never outlive its own duration however often the trail passes', () => {
  // The property that actually matters: no patch is ever older than its tMax,
  // and none survives longer than its duration after its LAST application.
  const list = [];
  for (let b = 0; b < 40; b++) {
    Attr.addPatch(list, Attr.makePatch('hot', b * 11, 180, 16, 4, 180, 'boss'));
    for (const p of list) assert.ok(p.t <= p.tMax, 'a patch exceeded its own lifetime');
    for (let i = 0; i < 20; i++) Attr.stepPatches(list);
  }
  let n = 0;
  while (list.length) { Attr.stepPatches(list); n++; }
  assert.ok(n <= 180, `Hot outlived its duration by ${n - 180} frames after the last application`);
});

/**
 * A PLAYTESTER MEETS ONLY DEVELOPED CONTENT.
 *
 * Both halves of that rule are DERIVED — the boss roster from the fight table,
 * the grantable weapons from the ladder table — so neither can go stale. What
 * these guard is that the derivation is still wired to the thing it claims to
 * read, which a refactor can quietly break with every list still looking right.
 */
test('the shipped boss roster is exactly the bosses that fight', () => {
  const roster = PLAYABLE_BOSSES().map((b) => b.id);
  assert.ok(roster.length > 0, 'a playtester would have no bosses at all');
  for (const b of BOSSES) {
    assert.equal(
      roster.includes(b.id), hasFight(b.id),
      `${b.id}: in the shipped roster? ${roster.includes(b.id)}, but has a fight? ${hasFight(b.id)}`,
    );
  }
  // ...and every one of them fights at every layer, since fightFor falls back.
  for (const id of roster) {
    for (const layer of [1, 2, 3]) {
      assert.ok(fightFor(id, layer).attack, `${id} L${layer} has no attack loop`);
    }
  }
});

test('the shuffle bag never leaves its pool, and an empty pool falls back', () => {
  const pool = PLAYABLE_BOSSES();
  const next = makeBossBag(pool);
  const ids = new Set(pool.map((b) => b.id));
  for (let i = 0; i < 200; i++) {
    assert.ok(ids.has(next().id), 'the bag handed out a boss from outside its pool');
  }
  // A run with no doors is a worse failure than a run with an unfinished boss.
  const fallback = makeBossBag([]);
  assert.ok(fallback(), 'an empty pool produced no boss at all');
});

test('every boss a shipped run can reach drops a weapon with a real ladder', () => {
  // This is why the weapon DROP needs no filter of its own: the boss gate
  // already implies it. If a future boss breaks the implication, say so here
  // rather than shipping a placeholder weapon as a reward.
  for (const b of PLAYABLE_BOSSES()) {
    assert.ok(hasLadder(b.dropWeapon), `${b.id} drops ${b.dropWeapon}, which has no ladder`);
  }
});

test('Thorn Man holds a burn twice as long, and only he does', () => {
  const plain = Attr.applyStatus({}, 'burn', 60);
  const thorn = Attr.applyStatus({ [Attr.BURN_SCALE]: BOSS_BURN_SCALE.thorn }, 'burn', 60);
  assert.equal(thorn.burn.t, plain.burn.t * 2);
  assert.deepEqual(Object.keys(thorn), ['burn'], 'the scale is not a status');
  assert.equal(Object.keys(BOSS_BURN_SCALE).join(), 'thorn');
});

/**
 * STRIKE MAN, THE BOXER (owner, 31 Oct 2026): the lean-back lunge travels a
 * long way and lands; a shot closing in makes him back-dash; and a psychic bag
 * knocks him down into stars, then any later bag into birdies.
 */
test('Strike Man lunges across the room, back-dashes from shots, and is dazed by bags', () => {
  const FIGHT = FIGHTS.strike;
  // The lunge: the player well out of jab range.
  let h = harness('strike', 1);
  h.boss.x = 220; h.boss.w = 38; h.boss.h = 44; h.boss.y = FLOOR - 44;
  h.player.x = 90; h.ctx.playerBox = { x: 96, y: FLOOR - 22, w: 12, h: 22 };
  const x0 = h.boss.x;
  let lunged = false;
  for (let i = 0; i < 400 && !h.hurts.length; i++) {
    h.boss.anim++;
    FIGHT.attack[1].step(h.ctx);
    if (h.boss.fs.mode === 'lunge') lunged = true;
  }
  assert.ok(lunged, 'he never lunged at a player out of jab range');
  assert.ok(x0 - h.boss.x > 60, 'the lunge must cover a great distance');
  assert.ok(h.hurts.length > 0, 'the lunge never landed');

  // The dodge: a player shot heading at him while he walks.
  let dodged = false;
  for (let k = 0; k < 40 && !dodged; k++) {
    h = harness('strike', 1);
    h.boss.x = 220; h.boss.y = FLOOR - 42;
    FIGHT.attack[1].step(h.ctx);
    h.bullets.push({ x: 200, y: FLOOR - 20, vx: 3, vy: 0, life: 60 });
    FIGHT.attack[1].step(h.ctx);
    dodged = h.boss.fs.mode === 'back';
  }
  assert.ok(dodged, 'he never back-dashed from an incoming shot');

  // The stagger: drop a lifted bag straight onto him. Stage 1 unless he is
  // staggered or the last stagger ended under 30 s (1800 steps) ago.
  h = harness('strike', 1);
  const step = () => { h.boss.anim++; FIGHT.attack[1].step(h.ctx); FIGHT.hazard[1].step(h.ctx); };
  const bagHits = (side) => {
    step();
    // The bag is thrown once at where he stood, so keep him standing: the
    // player within punching range, and his walk long enough to outlast it.
    h.ctx.playerBox = { x: h.boss.x + h.boss.w + 2, y: FLOOR - 22, w: 12, h: 22 };
    if (h.boss.fs.mode === 'stalk') h.boss.fs.t = 9999;
    const bag = h.arena.hazards.find((z) => z.kind === 'bag' && z.mode === 'swing');
    bag.x = h.boss.x + (side < 0 ? -10 : 10); bag.mode = 'psi';
    const hits = h.bossHits.length;
    for (let i = 0; i < 400 && h.bossHits.length === hits; i++) step();
    assert.equal(h.bossHits.length, hits + 1, 'the lifted bag never hit him');
    assert.equal(h.boss.fs.mode, 'down');
    const stage = h.boss.fs.stage;
    while (h.boss.fs.mode === 'down') step();
    assert.equal(h.boss.clip, stage === 2 ? 'dizzyHard' : 'dizzy');
    assert.equal(h.boss.facing, h.boss.fs.dir, 'he must hold facing the bag through the daze');
    let t = 0;
    while (h.boss.fs.mode === 'dizzy') { step(); t++; }
    assert.ok(t >= 290, `dizzy for ${t} steps`);
    return stage;
  };
  const quiet = (n) => { for (let i = 0; i < n; i++) h.boss.anim++; };
  const stages = [bagHits(1)];
  quiet(1900);                       // more than 30 s: calm again
  stages.push(bagHits(-1));
  assert.equal(h.boss.fs.dir, -1, 'he faces the side the bag came from');
  stages.push(bagHits(1));           // straight after: stage 2
  quiet(1900);
  stages.push(bagHits(1));
  assert.deepEqual(stages, [1, 1, 2, 1]);
});

/**
 * A LIFTED BAG LANDS ON HIM WHEREVER HE GOES — the owner's bug of build 1240:
 * "the first of each set of sand bags getting tossed at strike man didn't do
 * anything". The bag used to be aimed once, at the top of its rise, and he
 * walked or dashed out from under it. The field says it "slam[s] the boss".
 */
test('a lifted bag lands on Strike Man even while he moves', () => {
  const FIGHT = FIGHTS.strike;
  for (const layer of [1, 2, 3]) {
    for (let trial = 0; trial < 12; trial++) {
      const h = harness('strike', layer);
      const step = () => { h.boss.anim++; FIGHT.attack[layer].step(h.ctx); FIGHT.hazard[layer].step(h.ctx); };
      step();
      // The player somewhere across the room, so he walks, lunges and dashes.
      const px = 40 + trial * 25;
      h.ctx.playerBox = { x: px, y: FLOOR - 22, w: 12, h: 22 };
      h.player.x = px - 6;
      const bag = h.arena.hazards.find((z) => z.kind === 'bag' && z.mode === 'swing');
      bag.mode = 'psi';
      const hits = h.bossHits.length;
      for (let i = 0; i < 600 && h.arena.hazards.includes(bag); i++) step();
      assert.equal(h.bossHits.length, hits + 1, `layer ${layer}, player at ${px}: the bag missed him`);
    }
  }
});

/**
 * STRIKE MAN'S DRAWING SETS HIS TIMING — these are the rules a redrawn sheet
 * must still keep (tools/art/strike.mjs says them in words for the brief).
 * Every number is read from frame data, so a redraw that moves a hit passes.
 */
test("Strike Man's drawn hit areas still reach the player", async () => {
  const { clipOf, areaAt } = await import('../src/systems/frame-data.js');
  const K = 'boss:strike:body';
  const W = 38, H = 44;                         // his collision box, centred on the pivot
  const px = 200, py = FLOOR;
  const body = { x: px - W / 2, y: py - H, w: W, h: H };
  const against = { x: body.x + W, y: FLOOR - 22, w: 12, h: 22 };   // a player touching his front
  const hits = (r, o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
  for (const name of ['jab', 'lunge']) {
    const r = areaAt(clipOf(K, name).hits[0], px, py, 1);
    assert.ok(hits(r, against), `${name} must reach a player standing against him`);
    assert.ok(hits(areaAt(clipOf(K, name).hits[0], px, py, -1),
      { ...against, x: body.x - 12 }), `${name} must reach him facing left too`);
  }
  const rise = areaAt(clipOf(K, 'rise').hits[0], px, py, 1);
  assert.ok(rise.y < body.y && hits(rise, { x: px - 6, y: body.y - 10, w: 12, h: 8 }),
    'the uppercut must cover the space above his head');
  const spin = areaAt(clipOf(K, 'spin').hits[0], px, py, 1);
  assert.ok(spin.x <= body.x && spin.x + spin.w >= body.x + W, 'the spinning kick must cover his body');
  assert.equal(clipOf(K, 'blast').spawns.length, 1, 'the blast needs exactly one spawn point');
  for (const name of ['jabReady', 'jab', 'back', 'lean', 'recover', 'down', 'riseReady', 'spinReady', 'blast']) {
    assert.ok(clipOf(K, name).total > 0, `${name} must last at least one step`);
  }
});

/**
 * THE BACK-EDGE RULE (owner, bug of build 1210): with the player standing
 * still inside him, Strike Man used to flip every step and stay stuck there.
 * He now keeps his facing until the player is past his back edge, gets out of
 * them, and never turns while they are still under him.
 */
test('Strike Man does not get stuck inside a player who stands still', () => {
  assert.equal(faceAfterRear({ x: 100, w: 38, facing: 1 }, { x: 110, w: 12 }), 1, 'inside him: no turn');
  assert.equal(faceAfterRear({ x: 100, w: 38, facing: 1 }, { x: 87, w: 12 }), -1, 'past his back: turn');
  assert.equal(faceAfterRear({ x: 100, w: 38, facing: -1 }, { x: 140, w: 12 }), 1, 'past his back: turn');

  const FIGHT = FIGHTS.strike;
  const h = harness('strike', 1);
  h.boss.x = 100; h.boss.w = 38; h.boss.h = 44; h.boss.y = FLOOR - 44; h.boss.facing = 1;
  h.ctx.playerBox = { x: 113, y: FLOOR - 22, w: 12, h: 22 };   // dead centre of him
  const overlap = () => h.ctx.playerBox.x < h.boss.x + h.boss.w && h.ctx.playerBox.x + 12 > h.boss.x;
  let flips = 0, last = 1, stuck = 0;
  for (let i = 0; i < 600; i++) {
    h.boss.anim++;
    FIGHT.attack[1].step(h.ctx);
    if (h.boss.facing !== last) { flips++; last = h.boss.facing; }
    stuck = overlap() && h.boss.fs.mode === 'stalk' ? stuck + 1 : 0;
    assert.ok(stuck < 60, `stood inside the player for ${stuck} steps`);
  }
  assert.ok(flips < 20, `turned ${flips} times in 600 steps`);
});

/**
 * THE GENERIC DEATH (owner, bug of build 1210): white and his primary colour,
 * then a fade — and every boss gets it, whatever his element, until his notes
 * give him a weakness death.
 */
test('every boss dies the generic death: a white and primary flash, then a fade', async () => {
  const Death = await import('../src/systems/bossDeath.js');
  for (const def of BOSSES) {
    const d = Death.makeDeath({ ...def, x: 0, y: 0, w: 30, h: 40 });
    const fills = new Set();
    let last = 1;
    while (Death.stepDeath(d)) {
      const { fill, alpha } = Death.look(d);
      fills.add(fill);
      assert.ok(alpha <= last, `${def.id} grew more solid as he faded`);
      last = alpha;
    }
    assert.deepEqual([...fills].sort(), [0xFFFFFF, parseInt(def.primary.slice(1), 16)].sort(), def.id);
    assert.ok(Death.look(d).alpha < 0.05, `${def.id} never faded out`);
  }
});

/**
 * THE GRASS BOSS'S GROUND COVER (owner, 3 Nov 2026): chest high at L1 and
 * taller than the player from L2; the drag scales with how tall the tile is;
 * a melee swing scares it like a shot does; Poison makes it grow back slower.
 */
test('Grass cover: height by layer, a drag that follows its height, melee and Poison', () => {
  const hz = (layer) => FIGHTS.thorn.hazard[layer];
  const l1 = harness('thorn', 1), l2 = harness('thorn', 2);
  assert.ok(l1.arena.cover[0].h < 22, 'L1 cover should stop below his head');
  assert.ok(l2.arena.cover[0].h > 24, 'L2 cover should stand taller than the player');

  // The drag: standing in a full tile, then a half-grown one.
  const h = harness('thorn', 1), c = h.arena.cover[2];
  h.ctx.playerBox = { x: c.x + 2, y: FLOOR - 22, w: 12, h: 22 };
  const dragAt = (grow) => {
    for (const t of h.arena.cover) t.grow = grow;
    h.ctx.run.coverSlow = 1;
    hz(1).step(h.ctx);
    return h.ctx.run.coverSlow;
  };
  const full = dragAt(1), half = dragAt(0.5), bare = dragAt(0);
  assert.ok(full < half && half < bare, `drag should follow height: ${full}, ${half}, ${bare}`);
  assert.equal(bare, 1, 'bare floor drags nothing');

  // A melee swing near a tile scares it, once per swing.
  const m = harness('thorn', 1), mc = m.arena.cover[4];
  m.ctx.run.meleeBoxes = [{ x: mc.x + 4, y: FLOOR - 20, w: 16, h: 18, element: 'Fighting' }];
  hz(1).step(m.ctx);
  assert.ok(mc.down > 0, 'a melee swing beside the cover never scared it');

  // Poison: the tile it scared grows back slower than one a plain shot scared.
  const p = harness('thorn', 1), [a, b] = [p.arena.cover[1], p.arena.cover[5]];
  p.bullets.push({ x: a.x + 4, y: a.y - 4, vx: 0, vy: 0, life: 99, weapon: 'poison_test' });
  p.bullets.push({ x: b.x + 4, y: b.y - 4, vx: 0, vy: 0, life: 99, weapon: 'sidearm' });
  hz(1).step(p.ctx);
  p.bullets.length = 0;
  let ta = null, tb = null;
  for (let i = 1; i < 4000 && (ta === null || tb === null); i++) {
    hz(1).step(p.ctx);
    Arena.stepArena(p.arena);
    if (ta === null && a.grow >= 1) ta = i;
    if (tb === null && b.grow >= 1) tb = i;
  }
  assert.ok(tb !== null && (ta === null || ta > tb * 1.5), `Poisoned cover regrew in ${ta}, plain in ${tb}`);
});

/**
 * THE GRASS BOSS'S VINES (owner, 3 Nov 2026). A hit holds the player, reels
 * him in and throws him into the far wall for heavy damage, once. A miss
 * always reaches a surface and he zips there: 3 tries at L1, 4 from L2, and
 * at L3 each try comes faster. L2 adds the tile and its kunai spread — 3, then
 * 5 at L3 — which fall steeper while he is Poisoned.
 */
function thornAt(layer) {
  const h = harness('thorn', layer);
  h.boss.w = 32; h.boss.h = 43; h.boss.x = 260; h.boss.y = FLOOR - 43; h.boss.facing = -1;
  h.ctx.bounds = { x0: 16, x1: VIEW_W - 16 };
  return h;
}
const runThorn = (h, layer, steps, each) => {
  for (let i = 0; i < steps; i++) {
    h.boss.anim++;
    FIGHTS.thorn.attack[layer].step(h.ctx);
    if (each && each(i) === false) break;
  }
};

test('Grass boss: a vine hit holds, reels in and throws into the far wall once', () => {
  const h = thornAt(1);
  let firstHeld = null, lastHeld = null;
  runThorn(h, 1, 900, (i) => {
    if (h.held.length && firstHeld === null) firstHeld = i;
    if (h.held.length) lastHeld = i;
    if (h.hurts.length) return false;
  });
  assert.ok(firstHeld !== null, 'the vines never caught a player standing in front of him');
  assert.ok(lastHeld - firstHeld > 90, `held for only ${lastHeld - firstHeld} steps`);
  assert.equal(h.hurts.length, 1, 'the wall should hurt exactly once');
  const end = h.held[h.held.length - 1];
  assert.ok(end.x < 40 || end.x > VIEW_W - 40, `thrown to x ${end.x}, not into a wall`);
  assert.ok(end.y < h.held[0].y, 'the throw should go up and across, a diagonal');
});

test('Grass boss: a miss zips him to a surface — 3 tries at L1, 4 at L2, faster each time at L3', () => {
  for (const [layer, want] of [[1, 3], [2, 4], [3, 4]]) {
    const h = thornAt(layer);
    h.ctx.playerInvuln = 99;              // flickering: the vines cannot take him
    const orig = Math.random;
    Math.random = () => 0.99;              // never the tile cycle
    const zips = [];
    let last = null, moved = false;
    try {
      runThorn(h, layer, 2000, (i) => {
        const m = h.boss.fs.mode;
        if (m === 'cling' && last !== 'cling') zips.push(i);
        if (Math.abs(h.boss.x - 260) > 20) moved = true;
        last = m;
        if (m === 'fall' && zips.length) return false;
      });
    } finally { Math.random = orig; }
    assert.ok(moved, `L${layer}: he never zipped anywhere`);
    assert.equal(zips.length, want, `L${layer}: ${zips.length} tries before the cooldown`);
    assert.equal(h.held.length, 0, 'a flickering player must not be grabbed');
    if (layer === 3) {
      const gaps = zips.slice(1).map((z, i) => z - zips[i]);
      assert.ok(gaps[gaps.length - 1] < gaps[0], `L3 tries should speed up: gaps ${gaps}`);
    }
  }
});

test('Grass boss: L2 grapples a tile and throws 3 kunai, L3 throws 5, steeper when Poisoned', () => {
  const kunaiAt = (layer, poisoned) => {
    const h = thornAt(layer);
    // Far across the room from the first tile, so the throw starts shallow.
    h.player.x = 330; h.ctx.playerBox = { x: 336, y: FLOOR - 22, w: 12, h: 22 };
    if (poisoned) h.boss.status.poisoned = { t: 999, tMax: 999 };
    const orig = Math.random;
    Math.random = () => 0;                 // always the tile cycle, first tile
    try { runThorn(h, layer, 1200, () => (h.shots.length ? false : undefined)); } finally { Math.random = orig; }
    assert.ok(h.arena.tiles.some((t) => t.fwd >= 0) , 'no tiles in his room');
    return h.shots;
  };
  assert.equal(kunaiAt(2).length, 3, 'L2 spread');
  assert.equal(kunaiAt(3).length, 5, 'L3 spread');
  const mean = (list) => list.reduce((n, k) => n + Math.atan2(k.vy, Math.abs(k.vx)), 0) / list.length;
  assert.ok(mean(kunaiAt(2, true)) > mean(kunaiAt(2)) + 0.3, 'Poisoned kunai should fall much steeper');
});

/**
 * THE SEED PODS (his hazard L3). They grow, then reach a vine at you that
 * constricts on contact. Killed: a 5-way spore burst, then regrowth. Killed by
 * Poison: wilted for good, no burst. A Fire hit pulls the vine back; killed by
 * Fire: gone for good, fresh Hot left where it stood.
 */
test('Grass boss L3: seed pods grow, reach, burst, wilt or burn', () => {
  const ripe = () => {
    const h = harness('thorn', 3);
    for (const pd of h.arena.pods) pd.grow = 1;
    return h;
  };
  const step = (h, n = 1) => { for (let i = 0; i < n; i++) FIGHTS.thorn.hazard[3].step(h.ctx); };
  assert.equal(harness('thorn', 2).arena.pods, undefined, 'pods are layer 3 only');

  // Growth from nothing, then the vine reaches the player and constricts.
  const g = harness('thorn', 3);
  assert.equal(g.arena.pods.length, 2);
  step(g, 60 * 8 + 5);
  assert.ok(g.arena.pods.every((pd) => pd.grow >= 1), 'the pods never finished growing');
  const pd0 = g.arena.pods[0];
  g.ctx.playerBox = { x: pd0.x + 40, y: FLOOR - 22, w: 12, h: 22 };
  step(g, 200);
  assert.ok(g.status.constrict, 'the pod vine reached the player and never constricted him');

  // Killed plainly: five spores, then it regrows.
  let h = ripe();
  h.arena.pods[0].hp = 0;
  step(h);
  assert.equal(h.shots.length, 5, 'a plain kill should burst into 5 spores');
  step(h, 60 * 10 + 2);
  assert.equal(h.arena.pods[0].state, 'grow', 'a plain-killed pod should regrow');

  // Killed by Poison: wilted, no burst, never back.
  h = ripe();
  Object.assign(h.arena.pods[0], { hp: 0, lastHitElement: 'Poison' });
  step(h, 60 * 12);
  assert.equal(h.shots.length, 0, 'a Poisoned pod must not burst');
  assert.equal(h.arena.pods[0].state, 'wilted');

  // A Fire hit pulls its vine back; killed by Fire it is gone and leaves Hot.
  h = ripe();
  const p = h.arena.pods[1];
  h.ctx.playerBox = { x: 40, y: FLOOR - 22, w: 12, h: 22 };
  step(h, 240);
  const segs = () => p.pts.length;
  // The vine grows in segments, each one closer to the player than the last.
  const far = (q) => Math.hypot(q.sx - 46, q.sy - (FLOOR - 11));
  assert.ok(segs() > 10, `the vine should have grown segment by segment (${segs()})`);
  for (let k = 1; k < segs(); k++) assert.ok(far(p.pts[k]) < far(p.pts[k - 1]), 'every segment advances on the player');
  assert.ok(p.pts.some((q) => q.x !== q.sx || q.y !== q.sy), 'and the vine zigzags');
  let before = segs();
  p.pts[segs() - 1].foe.vineOf.vineHit = 'hit';   // shot on the vine, as GameScene.hitEnemy marks it
  step(h);
  assert.ok(segs() <= before - 2, `any hit on the vine pulls it back a little (${before} -> ${segs()})`);
  before = segs();
  Object.assign(p, { hp: p.hp - 1, lastHitElement: 'Fire' });
  step(h);
  assert.ok(segs() <= before - 6, `a Fire hit should pull the vine back hard (${before} -> ${segs()})`);
  Object.assign(p, { hp: 0, lastHitElement: 'Fire' });
  step(h, 60 * 12);
  assert.equal(p.state, 'gone', 'a pod burnt to death must not regrow');
  assert.equal(h.shots.length, 0, 'a burnt pod must not burst');
  assert.ok(h.arena.patches.some((pt) => pt.id === 'hot' && pt.source === 'player'), 'no Hot left behind');
});

/**
 * THE GRASS BOSS'S WEAKNESS DEATHS (his boss notes). Killed by Fire — a Burn
 * tick included — he dies to ash and petals; by Poison, to dry leaves and a
 * thin trunk; by anything else, the generic death. In the air, he comes back
 * down to the floor first. No other boss has a weakness death yet.
 */
test('Grass boss: Fire and Poison kills play his weakness deaths, from the floor', async () => {
  const Death = await import('../src/systems/bossDeath.js');
  const thorn = { ...BOSS_BY_ID.thorn, x: 100, y: 40, w: 32, h: 43 };
  assert.equal(Death.makeDeath(thorn, 'Fire', FLOOR).kind, 'ash');
  assert.equal(Death.makeDeath(thorn, 'Poison', FLOOR).kind, 'leaves');
  assert.equal(Death.makeDeath(thorn, 'Electric', FLOOR).kind, 'generic');
  assert.equal(Death.makeDeath(thorn, undefined, FLOOR).kind, 'generic');
  assert.equal(Death.makeDeath({ ...BOSS_BY_ID.strike, x: 0, y: 0, w: 38, h: 44 }, 'Fire', FLOOR).kind, 'generic');

  for (const el of ['Fire', 'Poison']) {
    const d = Death.makeDeath(thorn, el, FLOOR);
    const g = { fillStyle() {}, fillRect() {} };
    while (Death.stepDeath(d)) Death.drawDeath(g, (v) => v, d, (v) => v);
    assert.equal(d.y + d.h, FLOOR, `${el}: he never came back down to the floor`);
    assert.equal(d.kneel, 1, `${el}: he never fell to his knees`);
    assert.ok(d.bits.length > 0 && d.bits.every((b) => b.x > 0), `${el}: nothing blew away`);
  }
});

/**
 * HIS WEAKNESS DEATHS ON HIS DRAWING: one picture of him is turned once into a
 * colour fade (to ash grey, or the greens to dry brown) and a blow-away. Held
 * here on a small made-up picture: an outline ring, green inside, one brown pixel.
 */
test('Grass boss: his weakness death pictures fade to ash or dry brown, then blow away', async () => {
  const Death = await import('../src/systems/bossDeath.js');
  const { onGrid } = await import('../src/systems/snes.js');
  const w = 6, h = 6, px = new Uint8ClampedArray(w * h * 4);
  const put = (x, y, hex) => { const o = (y * w + x) * 4, n = parseInt(hex.slice(1), 16); px.set([n >> 16, (n >> 8) & 255, n & 255, 255], o); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, x % 5 && y % 5 ? '#29AD18' : '#080810');
  put(2, 4, '#5A4231');                                   // a brown pixel against the bottom edge
  const hex = (f, i) => '#' + [0, 1, 2].map((c) => f[i * 4 + c].toString(16).padStart(2, '0')).join('').toUpperCase();
  const shows = (f) => { let n = 0; for (let i = 3; i < f.length; i += 4) n += f[i] ? 1 : 0; return n; };

  for (const kind of ['ash', 'leaves']) {
    const pics = Death.bakeDeath(px, w, h, kind);
    assert.equal(pics.length, Death.DEATH_CELLS, `${kind}: one picture per cell`);
    assert.deepEqual([...pics[0]], [...px], `${kind}: the first picture is him as drawn`);
    const faded = pics[Death.FADE_STEPS];
    for (let i = 0; i < w * h; i++) {
      const c = hex(faded, i), was = hex(px, i);
      assert.ok(onGrid(c), `${kind}: ${c} is not a SNES colour`);
      if (was === '#080810') assert.equal(c, '#080810', `${kind}: the outline keeps its colour`);
      else if (kind === 'ash') assert.ok(c.slice(1, 3) === c.slice(3, 5) && c.slice(3, 5) === c.slice(5), `${kind}: ${was} became ${c}, not grey`);
      else if (was === '#5A4231') assert.equal(c, was, 'leaves: only the greens change');
      else { const [r, g, b] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)); assert.ok(r > g && g > b, `leaves: ${was} became ${c}, not brown`); }
    }
    for (let s = Death.FADE_STEPS + 1; s < pics.length; s++) assert.ok(shows(pics[s]) <= shows(pics[s - 1]), `${kind}: a blow step put pixels back`);
    const end = pics[pics.length - 1];
    if (kind === 'ash') assert.equal(shows(end), 0, 'ash: all of him blows away');
    else {
      assert.ok(end[(4 * w + 2) * 4 + 3], 'leaves: the brown stays, a thin trunk');
      assert.ok(end[(5 * w + 2) * 4 + 3], 'leaves: the outline beside the brown stays');
      assert.equal(end[(0 * w + 0) * 4 + 3], 0, 'leaves: an outline with nothing left to outline goes');
      for (let i = 0; i < w * h; i++) if (hex(px, i) === '#29AD18') assert.equal(end[i * 4 + 3], 0, 'leaves: every green blows away');
    }
  }

  // Over a whole death the picture only moves forward, from him as drawn to the last one.
  const d = Death.makeDeath({ ...BOSS_BY_ID.thorn, x: 100, y: 40, w: 32, h: 43 }, 'Fire', FLOOR);
  const seen = [];
  while (Death.stepDeath(d)) if (d.down != null) seen.push(Death.deathCell(d));
  assert.equal(seen[0], 0);
  assert.equal(seen[seen.length - 1], Death.DEATH_CELLS - 1);
  assert.ok(seen.every((c, i) => !i || c >= seen[i - 1]), 'the pictures never step back');
});

/**
 * HIS DRAWING SETS HIS TIMING (boss-thorn-body.sprite). Whatever Claude Design
 * redraws, the vines must still leave from one point in front of him and the
 * kunai from one point, and his tell must still be a tell.
 */
test('Grass boss sheet: the vines and the kunai each leave from one point in front of him', async () => {
  const { clipOf } = await import('../src/systems/frame-data.js');
  const aim = clipOf('boss:thorn:body', 'aim'), thr = clipOf('boss:thorn:body', 'throw');
  assert.equal(aim.spawns.length, 1, 'aim needs exactly one spawn point, the shuriken');
  assert.equal(thr.spawns.length, 1, 'throw needs exactly one spawn point');
  assert.ok(aim.spawns[0].x > 0 && thr.spawns[0].x > 0, 'the vines and kunai should leave from in front of him');
  assert.ok(aim.total >= 12, `a ${aim.total}-step tell is too short to read`);
  assert.ok(thr.spawns[0].step < thr.total, 'the kunai must leave before the throw ends');
});

/**
 * BUGS OF BUILD 1217. A player walking away at base speed just escapes the
 * first vine of a set, but not the next; a player standing still is caught at
 * once; and a vine that passes close by without crossing his hitbox does not
 * grab him.
 */
test('Grass boss L1: walking at base speed just outruns the first vine, not the second', () => {
  const caughtOnTry = (vx) => {
    const h = thornAt(1);
    h.boss.x = 40; h.boss.facing = 1;
    h.player.x = 150;
    let tryAt = null, walk = false;
    runThorn(h, 1, 1500, () => {
      // He walks away from the moment the boss starts aiming, so how long the
      // aim lasts (the run's warning) cannot run him into the room's far wall.
      walk = walk || h.boss.fs.mode === 'aim';
      h.player.vx = walk ? vx : 0;
      h.player.x = Math.min(VIEW_W - 60, h.player.x + h.player.vx);
      h.ctx.playerBox = { x: h.player.x + 6, y: FLOOR - 22, w: 12, h: 22 };
      if (h.held.length) { tryAt = h.boss.fs.n + 1; return false; }
    });
    return tryAt;
  };
  assert.equal(caughtOnTry(0), 1, 'standing still should be caught by the first vine');
  assert.equal(caughtOnTry(FEEL.moveSpeed), 2, 'walking away should escape try 1 and be caught on try 2');
});

test('Grass boss: a vine passing just beside the player does not grab him', () => {
  const h = thornAt(1);
  h.boss.x = 40; h.boss.facing = 1;
  h.boss.fs = { mode: 'shoot', t: 0, tries: 1, n: 0, vy: 0 };
  // Fired along the floor-level line two pixels above his head.
  const box = { x: 200, y: FLOOR - 22, w: 12, h: 22 };
  h.ctx.playerBox = box;
  h.boss.fs.vine = { ox: 60, oy: box.y - 2, x: 60, y: box.y - 2, dx: 1, dy: 0, sp: 9, toTile: null };
  runThorn(h, 1, 60, () => (h.boss.fs.mode !== 'shoot' ? false : undefined));
  assert.equal(h.held.length, 0, 'a near miss grabbed him');
  // The same vine through his chest does, even moving 9 pixels a step.
  const k = thornAt(1);
  k.boss.x = 40; k.boss.facing = 1;
  k.boss.fs = { mode: 'shoot', t: 0, tries: 1, n: 0, vy: 0 };
  k.ctx.playerBox = box;
  k.boss.fs.vine = { ox: 60, oy: box.y + 10, x: 60, y: box.y + 10, dx: 1, dy: 0, sp: 9, toTile: null };
  runThorn(k, 1, 60, () => (k.held.length ? false : undefined));
  assert.ok(k.held.length > 0, 'a vine through his chest never grabbed him');
});

/**
 * AFTER HE FALLS, HIS ROOM GOES QUIET BY ITSELF (owner, bug of build 1262):
 * "hazards complete their final cycle". Killed at several moments in every
 * built fight, his hazard loop runs on with `ending` set and must report the
 * room quiet well inside GameScene's 20-second cap.
 *
 * `settle` stands in for the two removals GameScene.stepArenaHazards does
 * that this harness does not: a rock crumbling on the floor, and a floater
 * popping on the drain's spike ball.
 */
test('every built room winds down after its boss dies, whenever he dies', () => {
  const settle = (a) => {
    const ball = a.drain?.ball;
    a.hazards = a.hazards.filter((h) => !(h.crumbles && h.y + h.h >= a.floorY)
      && !(h.popsOnBall && ball && h.x < ball.x + ball.r && h.x + h.w > ball.x - ball.r));
  };
  for (const [id, f] of Object.entries(FIGHTS)) {
    for (const layer of [1, 2, 3]) {
      for (const killAt of [400, 1100, 2300]) {
        const h = harness(id, layer);
        for (let i = 0; i < killAt; i++) {
          h.boss.anim++;
          f.attack[layer]?.step(h.ctx);
          f.hazard[layer]?.step(h.ctx);
          Arena.stepArena(h.arena);
          settle(h.arena);
        }
        h.ctx.ending = true;
        let quiet = false, t = 0;
        for (; t < 1100 && !quiet; t++) {
          quiet = f.hazard[layer] ? f.hazard[layer].step(h.ctx) === true : true;
          Arena.stepArena(h.arena);
          settle(h.arena);
        }
        assert.ok(quiet, `${id} L${layer}, killed at step ${killAt}: still busy after ${t} steps`);
      }
    }
  }
});

/**
 * FLASH+SHAKE (owner's fairness picks, 2 Dec 2026): OFF gives no shake at all and only a faint
 * flash, and ON leaves today's behaviour untouched.
 */
test('the FLASH+SHAKE switch: off means no shake and a faint flash, on changes nothing', async () => {
  const { mix } = await import('../src/systems/sfx.js');
  const Arena = await import('../src/systems/arena.js');
  const shake = { mag: 3, dur: 24, t: 24 };
  const flash = { flash: 10, flashN: 10, flashHard: 0.92 };
  const was = mix.flashShake;
  try {
    mix.flashShake = true;
    assert.equal(Arena.flashAlpha(flash), 0.92, 'ON: the flash as designed');
    let moved = false;
    for (let i = 0; i < 50; i++) { const o = Arena.shakeOffset(shake); if (o.x || o.y) moved = true; }
    assert.ok(moved, 'ON: the room shakes');
    mix.flashShake = false;
    for (let i = 0; i < 50; i++) assert.deepEqual(Arena.shakeOffset(shake), { x: 0, y: 0 });
    assert.ok(Arena.flashAlpha(flash) > 0 && Arena.flashAlpha(flash) <= Arena.FAINT_FLASH, 'OFF: a faint tint that still warns');
  } finally { mix.flashShake = was; }
});

/**
 * THE FIRE BOSS'S ROOM, the rest of his `arena` field (owner, 21 Oct 2026; finished 9 Dec 2026):
 * Wet and the Quake Hammer's sand put out Hot, and the Granite Form makes him flinch.
 */
test('Wet and resting sand put out Hot; only the Rock weapon makes the Fire boss flinch', async () => {
  const { BOSS_FLINCH } = await import('../src/systems/bossFights.js');
  const hot = () => Attr.makePatch('hot', 100, 181, 30, 4);
  const withWet = [hot(), Attr.makePatch('wet', 120, 181, 20, 4)];
  Attr.douseHot(withWet);
  assert.ok(!withWet.some((p) => p.id === 'hot'), 'Wet over Hot puts it out');
  const sanded = [hot()];
  Attr.douseHot(sanded, [{ x: 110, y: 183, gy: 183 }]);
  assert.equal(sanded.length, 0, 'a grain of sand lying on it puts it out');
  const falling = [hot()];
  Attr.douseHot(falling, [{ x: 110, y: 120, gy: 183 }]);
  assert.equal(falling.length, 1, 'a grain still falling does not');
  const apart = [hot()];
  Attr.douseHot(apart, [{ x: 300, y: 183, gy: 183 }]);
  assert.equal(apart.length, 1, 'nor does one lying elsewhere');
  const { elementOf } = await import('../src/data/weapons.js');
  assert.equal(BOSS_FLINCH.blaze, elementOf('granite_form'), 'the Granite Form (and its stones) flinch him');
});

/**
 * READABLE SHOTS (owner's fairness picks, 2 Dec 2026, built 9 Dec 2026): every enemy shot has a
 * near-black rim and a light centre, so either clears 3:1 against ANY backdrop (a background
 * darker than luminance 0.11 loses to the centre, a lighter one to the rim). Shots are collected
 * by playing every built fight, plus the minions' shots in GameScene.
 */
test('every enemy shot has a near-black rim and a light centre', async () => {
  const { readFileSync } = await import('node:fs');
  const chan = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * chan(n >> 16) + 0.7152 * chan((n >> 8) & 255) + 0.0722 * chan(n & 255); };
  const specs = new Map();
  const { makeRng } = await import('../src/systems/rng.js');
  const orig = Math.random;
  // Seeded, so a shot a fight fires only now and then (the Fighting boss's blast) is seen
  // every run, not one run in ten.
  try {
    for (const [id, f] of Object.entries(FIGHTS)) {
      for (const kind of ['attack', 'hazard']) {
        for (const layer of [1, 2, 3]) {
          if (!f[kind][layer]) continue;
          for (const seed of [1, 2, 3, 4]) {
            Math.random = makeRng(seed);
            const h = harness(id, layer);
            for (let i = 0; i < 3000; i++) {
              // He crosses the room now and then, so a move kept for a far player gets its turn.
              h.player.x = Math.floor(i / 300) % 2 ? VIEW_W - 40 : 16;
              h.boss.anim++; f[kind][layer].step(h.ctx); Arena.stepArena(h.arena);
            }
            for (const s of h.shots) specs.set(`${id} ${s.shape || 'bolt'} ${s.color}`, s);
          }
        }
      }
    }
  } finally { Math.random = orig; }
  const scene = readFileSync(new URL('../src/scenes/GameScene.js', import.meta.url), 'utf8');
  for (const m of scene.matchAll(/spawnEnemyShot\(\{[^}]*?color: '(#[0-9A-Fa-f]{6})'(?:, rim: '(#[0-9A-Fa-f]{6})')?/g)) {
    specs.set(`minion ${m[1]}`, { color: m[1], rim: m[2] });
  }
  assert.ok(specs.size >= 4, 'the fights still fire shots this check can see');
  for (const [name, s] of specs) {
    assert.ok(s.rim && lum(s.rim) <= 0.01, `${name}: needs a near-black rim`);
    assert.ok(lum(s.core || s.color) >= 0.43, `${name}: its centre is too dark to read on a dark room`);
  }
});

// Two places spell each sound's name: the table in sfx.js and every place that plays it. A name
// left behind plays nothing and says nothing, so this holds every name the code asks for to the table.
test('every sound the game asks for by name exists', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { SFX_NAMES } = await import('../src/systems/sfx.js');
  const asked = new Set();
  for (const dir of ['../src/systems/', '../src/scenes/']) {
    const url = new URL(dir, import.meta.url);
    for (const f of readdirSync(url).filter((n) => n.endsWith('.js'))) {
      for (const m of readFileSync(new URL(f, url), 'utf8').matchAll(/\bsfx\('([a-zA-Z]+)'/g)) asked.add(m[1]);
    }
  }
  assert.ok(asked.size >= 10, 'the check still finds the places that play sounds');
  for (const name of asked) assert.ok(SFX_NAMES.includes(name), `sfx('${name}') has no sound in sfx.js`);
});

test('Grass boss: a kunai shows the picture for the way it flies, and a wilted pod has no green left', async () => {
  const { dirOf } = await import('../src/systems/frame-data.js');
  const { DIRS } = await import('../src/data/weapon-art.js');
  const FRAME_DATA = (await import('../src/data/frame-data.json', { with: { type: 'json' } })).default;
  const way = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  way.forEach(([x, y], i) => assert.equal(dirOf(x, y), DIRS[i], `(${x}, ${y})`));
  assert.equal(dirOf(2.8, 0.5), 'right', 'a kunai a little below level still points right');
  // Every way has its own frame, in that order, so a drawn frame lands on its own direction.
  DIRS.forEach((d, i) => assert.deepEqual(FRAME_DATA['boss:thorn:kunai'].clips[d].cells, [i], d));

  // Poison's wilt swaps every colour of the egg but its outline, and leaves the outline alone.
  const { readFileSync } = await import('node:fs');
  const { parse } = await import('../docs/sprite-fmt.js');
  const pod = parse(readFileSync(new URL('../design/sprites/boss-thorn-pod.sprite', import.meta.url), 'utf8'));
  for (const c of pod.palette) {
    const n = parseInt(c.hex.slice(1), 16);
    const [out] = Arena.wiltPod(new Uint8ClampedArray([n >> 16, (n >> 8) & 255, n & 255, 255]));
    const after = (out[0] << 16) | (out[1] << 8) | out[2];
    if (c.hex === '#080810') assert.equal(after, n, 'the outline stays');
    else assert.ok(Arena.WILT[n] === after && after !== n, `${c.hex} must wilt to a brown`);
  }

  // A shot that touches the egg hits it: its box is the drawing's, every breath included,
  // standing on the floor and centred under it (owner, 10 Dec 2026).
  let x0 = 99, x1 = -1, y0 = 99;
  for (const f of pod.frames) f.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  }));
  const room = Arena.makeArena(BOSS_BY_ID.thorn, 3, VIEW_W, FLOOR);
  for (const pd of room.pods) {
    assert.deepEqual([pd.w, pd.h], [x1 + 1 - x0, pod.pivot.y - y0], 'the box is the egg as drawn');
    assert.equal(pd.y + pd.h, room.floorY, 'it stands on the floor');
    assert.equal(pd.x + pd.w / 2 - pod.pivot.x + x0, pd.x, 'centred under its drawing');
  }
});
