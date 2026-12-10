/**
 * ASSETS — placeholder / sprite abstraction.
 *
 * THE POINT OF THIS FILE
 * ----------------------
 * Every drawable actor resolves at draw time to EITHER a procedural placeholder
 * shape OR real pixel art, depending on whether MANIFEST has an entry for it.
 *
 * So "I finally drew Blaze Man" is a two-step change with no code edits:
 *   1. drop  public/sprites/blaze.png  into the project
 *   2. add   blaze: { file: 'blaze.png', frameW: 42, frameH: 42 }  to MANIFEST
 *
 * Everything else — hitboxes, physics, AI, spawning — is unaffected, because
 * none of it ever touches the art. Art can land per actor, in any order, over
 * months, and the game stays playable the whole time.
 *
 * MANIFEST KEYS — the naming convention
 * -------------------------------------
 *   player            the player
 *   <bossId>          a boss, e.g. 'blaze'      (see data/bosses.js)
 *   <minionId>        a minion, e.g. 'spiglet' (see data/minions.js)
 *   shot:<weaponId>   a projectile, e.g. 'shot:sidearm', 'shot:blaze_wheel'
 *   pickup:etank      the E-Tank drop
 *   pickup:exp        the EXP drop
 *   background        the scrolling backdrop
 *
 * ENTRY SHAPES
 * ------------
 *   static image      { file: 'x.png' }
 *   spritesheet       { file: 'x.png', frameW: 24, frameH: 24,
 *                       anims: { idle: [0], run: [1,2,3,4] }, fps: 10 }
 *
 * Optional on any entry:
 *   anchor  'bottom' (default) puts the sprite's feet on the collision box's
 *           bottom edge; 'center' centres it. Projectiles and pickups want
 *           'center', anything that stands on ground wants 'bottom'.
 *   offX/offY   pixel nudge, for art whose visual centre is not its bounding
 *           box centre.
 *   parallax    background only: 0 = fixed, 1 = locked to the world.
 *   tintable    apply the actor's primary colour as a Phaser tint. Only useful
 *           for art authored as a white/greyscale mask — see the palette note
 *           at the bottom of this file.
 *
 * SPRITE BOX vs COLLISION BOX
 * ---------------------------
 * These are deliberately different sizes. MANIFEST only ever describes the
 * SPRITE; collision comes from config/feel.js and from each actor's own w/h.
 * Art is drawn at its native size and aligned to the collision box — it is
 * never stretched to fit one. Keeping them separate is what makes hits feel
 * precise-but-fair; see the hitbox note in feel.js.
 *
 * WHY BOSSES ARE STILL RECTANGLES
 * -------------------------------
 * A boss's silhouette should follow from its attacks and its arena, and those
 * are not designed yet for most of the 17. Drawing shapes now would mean
 * designing blind and redoing the work, so bosses stay honest rectangles at
 * their true collision footprint until their fight exists.
 */

import { PLAYER_SPRITE_W, PLAYER_SPRITE_H } from '../config/display.js';
import SPRITE_ART from '../data/sprite-art.json' with { type: 'json' };
import { frameAt as shapeFrameAt } from './shapes.js';
import { sfxFile } from './sfx.js';
import { drawTempestWater } from './tempest-water.js';
import { TSUNAMI, tsunamiFrame, splashFrame, tidalSet, SPLASH_STEPS } from './tsunami.js';

/**
 * Real art. Anything not listed here falls through to a placeholder, which is
 * exactly how the game is meant to run for every actor whose art has not landed.
 *
 * THE JUMP IS THREE ONE-FRAME CLIPS, NOT ONE THREE-FRAME CLIP. The sheet's
 * frames 8/9/10 are rise, apex and fall — poses, not an animation. Registered
 * as a single `jump: [8, 9, 10]` clip they would cycle rise→apex→fall→rise at
 * 12fps for the whole jump, so the pose would contradict the arc roughly two
 * thirds of the time. Split, GameScene picks the one that matches `vy` and the
 * art actually reads. The frame indices are unchanged from the handoff sheet.
 */
export const MANIFEST = {
  /**
   * ONE FIELD, AND IT IS NOT ART — it is the anchor `DEFAULT_HOLD` is derived
   * from. 60/12 is 5 steps, which is why the default is 5 and not a rounder
   * 10; `tests/sprites.test.js` pins the two together so neither can drift.
   *
   * Everything else the player entry used to carry is gone, because the build
   * derives it and the merge below overwrites it anyway. It had rotted exactly
   * as you would expect of a list nobody reads: `slide: [11]` while the sheet
   * had grown a three-frame slide at 11, 12 and 13. A dead list that disagrees
   * with the truth is worse than no list, because somebody eventually believes
   * it.
   */
  player: { fps: 12 },
};

/**
 * EVERY BUILT SHEET IS IN THE MANIFEST, WITHOUT ANYONE TYPING A LINE.
 *
 * `npm run sprites:build` derives the whole entry — file, grid, anchor, anims,
 * holds — from the `.sprite` source and the class it belongs to, because the
 * hand-written line was the last thing standing between a drawn frame and the
 * game. The Volt Spark was published, built to a PNG, and still invisible,
 * waiting on one line nobody had typed.
 *
 * PRECEDENCE, LOWEST TO HIGHEST: the derived look fields, then anything
 * hand-written above (which is how `offX`, `parallax` or a deliberate anchor
 * override survive), then the derived `anims` and `holds`, which always win —
 * they are the frame indices, and the whole point is that nobody maintains
 * those by hand.
 */
for (const [key, gen] of Object.entries(SPRITE_ART)) {
  const { anims, holds, ...look } = gen;
  MANIFEST[key] = { ...look, ...MANIFEST[key], anims, holds };
}

export const hasArt = (id) => Object.prototype.hasOwnProperty.call(MANIFEST, id);

/**
 * A SPRITE WITH ONE ANIMATION NEEDS NOBODY TO NAME IT.
 *
 * `actor.clip` exists because the player has six and only `GameScene` knows
 * which one his velocity means. A projectile has one — `fly` — and nothing was
 * ever going to set it, so a six-frame spark would have loaded, drawn, and held
 * frame 1 forever. Any actor that grows a second animation goes back to naming
 * its own clip, which is the honest point to start deciding.
 */
const onlyClipOf = (id) => {
  const names = Object.keys(MANIFEST[id]?.anims ?? {});
  return names.length === 1 ? names[0] : null;
};

/**
 * Which frame of the player sheet matches what he is actually doing.
 *
 * THE JUMP IS THREE POSES, NOT A LOOP. Frames 8/9/10 are rise, apex and fall;
 * registered as one animation they would cycle through all three at 12fps for
 * the whole jump, so the pose would contradict the arc most of the time. Read
 * from `vy` instead and the art tells you where you are in the jump — which is
 * information the player can use, in a game where jump height is variable and
 * the double jump hangs before it launches.
 *
 * The apex band is deliberately wider than a single frame of hang: at the top
 * of an arc `vy` crawls through zero, and a one-frame window there would flick
 * between rise and fall instead of settling.
 */
const APEX_BAND = 1.2;
export function playerClip(p) {
  if (p.sliding) return 'slide';
  if (!p.onGround) {
    // The double jump's hang freezes vy outright, and that pause IS an apex.
    if (p.djPause > 0 || Math.abs(p.vy) < APEX_BAND) return 'jumpApex';
    return p.vy < 0 ? 'jumpRise' : 'jumpFall';
  }
  return p.vx !== 0 ? 'run' : 'idle';
}


/** '#RRGGBB' -> 0xRRGGBB */
export const hexNum = (s) => parseInt(String(s).replace('#', ''), 16);

// ── Loading ───────────────────────────────────────────────────────────

/**
 * Queue every declared asset. An entry with frameW/frameH loads as a
 * spritesheet, anything else as a single image. No-op while MANIFEST is empty.
 */
export function preloadArt(scene) {
  for (const [id, def] of Object.entries(MANIFEST)) {
    // AN ENTRY WITH NO FILE IS NOT ART. Every sheet's `file` comes from the
    // build now, so an entry left holding only a tuning constant must not send
    // the loader after `sprites/undefined`.
    if (!def.file) continue;
    if (def.frameW && def.frameH) {
      scene.load.spritesheet(id, `sprites/${def.file}`, {
        frameWidth: def.frameW,
        frameHeight: def.frameH,
      });
    } else {
      scene.load.image(id, `sprites/${def.file}`);
    }
  }
}

/**
 * Register every declared animation. Call once after the loader finishes;
 * animations live on the global anim manager, so scene restarts reuse them.
 * Keys are `<manifestId>:<animName>`.
 */
export function createAnims(scene) {
  for (const [id, def] of Object.entries(MANIFEST)) {
    if (!def.anims) continue;
    for (const [name, frames] of Object.entries(def.anims)) {
      const key = `${id}:${name}`;
      if (scene.anims.exists(key)) continue;
      /**
       * PER-FRAME HOLD WHEN THE SPRITE HAS A SOURCE, one rate when it does not.
       *
       * `holds` is in SIM STEPS — 1/60s each — which is the unit the artist
       * sets in the editor and the unit the rest of the game thinks in. Phaser
       * wants milliseconds per frame, so the conversion happens here and
       * nowhere else.
       *
       * A frameRate is still required alongside per-frame durations: Phaser
       * uses it for any frame that does not carry its own.
       */
      const holds = def.holds?.[name];
      scene.anims.create({
        key,
        frames: frames.map((f, i) => ({
          key: id,
          frame: f,
          ...(holds ? { duration: (holds[i] / 60) * 1000 } : {}),
        })),
        // PER-CLIP RATE, falling back to the sheet's. One rate for a whole
        // sheet cannot serve both a six-frame run and a two-frame breath: at
        // the run's 12fps the idle blinks six times a second. Sprites with a
        // `.sprite` source say it per frame instead and never reach this.
        frameRate: def.animFps?.[name] ?? def.fps ?? 8,
        repeat: def.repeat ?? -1,
      });
    }
  }
}

/**
 * How many 1/60s sim steps each frame of an animation is held for.
 *
 * Exported for anything that needs to
 * reason about timing without a Phaser scene. Falls back to the sheet rate for
 * a sprite with no `.sprite` source.
 */
export function holdsOf(id, name) {
  const def = MANIFEST[id];
  if (def?.holds?.[name]) return def.holds[name];
  const fps = def?.animFps?.[name] ?? def?.fps ?? 8;
  const n = def?.anims?.[name]?.length ?? 1;
  return Array.from({ length: n }, () => Math.round(60 / fps));
}

// ── The draw layer ────────────────────────────────────────────────────

/**
 * A depth band that can draw BOTH placeholder shapes and real sprites.
 *
 * Phaser Graphics cannot draw textures, so art needs real Sprite objects. Mixing
 * the two naively breaks draw order: sprites are added to the scene display list
 * and would sit on top of every placeholder regardless of what they are. So each
 * layer owns a Container holding its own Graphics plus its own sprite pool, and
 * layers are constructed in back-to-front order. Depth then falls out of
 * construction order and stays correct however much art exists.
 *
 * Sprites are pooled per manifest id and reused across frames — a bullet-heavy
 * frame must not allocate. Usage per frame is begin() -> draw()... -> end().
 */
export class ActorLayer {
  constructor(scene, depth = 0) {
    this.scene = scene;
    this.root = scene.add.container(0, 0);
    this.root.setDepth?.(depth);
    this.depth = depth;
    this.g = scene.add.graphics();
    this.root.add(this.g);
    /**
     * RIMS: an outline round a drawn picture, in one colour — an elite minion's
     * gold. Four copies of the actor's own picture, filled with the colour and
     * each one pixel off to a side, behind every sprite of this layer, so the
     * rim follows the drawing frame by frame and the drawing itself is never
     * touched: one piece of art still covers both forms.
     */
    this.rims = scene.add.container(0, 0);
    this.root.add(this.rims);
    this.rimPool = [];
    this.rimUsed = 0;
    /**
     * A SECOND GRAPHICS THAT STAYS ABOVE THIS LAYER'S SPRITES.
     *
     * Sprites are added to the container after `g`, so within one layer every
     * sprite draws on top of every shape. That was invisible while nothing had
     * art and became a real problem the moment the player did: the status
     * flash, the Sinister Stare's shroud and every piece of worn hardware are
     * shapes drawn on the player's own layer, and all of them silently went
     * behind him.
     *
     * Anything that must sit ON an actor rather than behind it goes here.
     */
    this.gAboveSprites = scene.add.graphics();
    this.root.add(this.gAboveSprites);
    this.pools = new Map();   // manifest id -> Sprite[]
    this.cursor = new Map();  // manifest id -> how many used this frame
  }

  begin() {
    this.g.clear();
    this.gAboveSprites.clear();
    this.cursor.clear();
    this.rimUsed = 0;
  }

  /**
   * Draw one actor. `fallback(g, actor)` renders the placeholder when the actor
   * has no art; it defaults to the standard rectangle.
   *
   * The actor's x/y/w/h are its COLLISION box in screen space. Art is placed
   * relative to that box at its own native size, never scaled to match it.
   */
  draw(actor, fallback = drawPlaceholder) {
    const def = MANIFEST[actor.id];
    if (!def) { fallback(this.g, actor); return null; }

    const s = this.acquire(actor.id, def);
    const cx = actor.x + actor.w / 2 + (def.offX || 0);
    const bottom = actor.y + actor.h + (def.offY || 0);
    const cy = actor.y + actor.h / 2 + (def.offY || 0);
    s.setPosition(Math.round(cx), Math.round(def.anchor === 'center' ? cy : bottom));

    if (actor.facing) s.setFlipX(actor.facing < 0);
    if (def.tintable && actor.palette?.primary) s.setTint(hexNum(actor.palette.primary));

    const clip = actor.clip ?? onlyClipOf(actor.id);
    // Handed a clock (`t`, in game steps), the picture is picked from it, so the frame on
    // screen is the frame the art-collision trial tests (systems/shapes.js).
    const fixed = actor.t !== undefined && clip ? shapeFrameAt(actor.id, clip, actor.t) : -1;
    if (fixed >= 0) {
      s.anims?.stop();
      s.setFrame(fixed);
    } else if (def.anims && clip) {
      const key = `${actor.id}:${clip}`;
      if (this.scene.anims.exists(key) && s.anims?.getName() !== key) s.play(key, true);
    }
    // The placeholder draws `palette.outline` itself; a drawing gets it as a rim.
    if (actor.rim) this.rim(s, actor.id, hexNum(actor.rim));
    return s;
  }

  /** A one-pixel rim of colour `col` round sprite `s` (see the note on `rims`). */
  rim(s, id, col) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let c = this.rimPool[this.rimUsed];
      if (!c) { c = this.scene.add.sprite(0, 0, id); this.rims.add(c); this.rimPool.push(c); }
      this.rimUsed++;
      if (c.texture.key !== s.texture.key) c.setTexture(s.texture.key);
      c.setFrame(s.frame.name);
      c.setOrigin(s.originX, s.originY).setFlipX(s.flipX).setPosition(s.x + dx, s.y + dy);
      c.setTintFill(col).setVisible(true);
    }
  }

  /**
   * Draw ONE CELL of a sheet, held by its PIVOT — weapon art, whose frame the
   * game picks itself from frame data (`systems/frame-data.js`) rather than
   * leaving it to a Phaser animation clock. A move's hit lands on a step, and
   * the picture has to change on that same step, slow motion included.
   *
   * `actor` is `{ id, x, y, cell, facing, alpha }`: x/y is where the sheet's
   * pivot goes (a grip, a spike's foot), already on screen. Facing left
   * mirrors the drawing around the pivot, so a hand stays a hand.
   *
   * THE SAME ONE RULE AS `draw`: with no sheet, or no drawn frame to stand in
   * (`cell` -1), `fallback(g, actor)` paints the plain shapes instead.
   */
  drawCell(actor, fallback) {
    const def = MANIFEST[actor.id];
    if (!def || !(actor.cell >= 0)) { fallback?.(this.g, actor); return null; }
    const s = this.acquire(actor.id, def);
    if (s.cellShown !== actor.cell) {
      s.anims?.stop();
      s.setFrame(actor.cell);
      s.cellShown = actor.cell;
    }
    const flip = (actor.facing ?? 1) < 0;
    const [px, py] = def.pivot ?? [def.frameW / 2, def.frameH / 2];
    // Phaser mirrors a sprite about its own middle, so the origin moves to
    // where the pivot lands in the mirrored picture.
    s.setFlipX(flip);
    s.setOrigin((flip ? def.frameW - px : px) / def.frameW, py / def.frameH);
    s.setPosition(Math.round(actor.x), Math.round(actor.y));
    s.setAlpha(actor.alpha ?? 1);
    // `crop` shows only the picture's top rows — a seed pod rising out of the soil.
    if (actor.crop != null) s.setCrop(0, 0, def.frameW, actor.crop);
    else if (s.isCropped) s.setCrop();
    // `fill` paints the whole picture one colour — a boss's death flash.
    if (actor.fill != null) s.setTintFill(actor.fill);
    else s.setTint(actor.tint ?? 0xFFFFFF);
    return s;
  }

  /**
   * A sheet made while the game runs from one cell of another (a boss's weakness death,
   * bossDeath.js): `fn(px, w, h)` turns the cell's pixels into a list of pictures its size,
   * which become sheet `key`, held by the same pivot. Made once; after that it is only shown.
   */
  bakeCells(key, fromId, cell, fn) {
    const { textures } = this.scene;
    if (textures.exists(key)) return key;
    const def = MANIFEST[fromId];
    if (!def) return null;                  // no drawing: the caller's plain shapes stand in
    const w = def.frameW, h = def.frameH;
    const probe = textures.createCanvas(`${key}:probe`, w, h);
    probe.drawFrame(fromId, cell, 0, 0);
    const pics = fn(probe.getData(0, 0, w, h).data, w, h);
    textures.remove(probe);
    const ct = textures.createCanvas(key, w * pics.length, h);
    pics.forEach((px, i) => { ct.putData(new ImageData(px, w, h), i * w, 0); ct.add(i, 0, i * w, 0, w, h); });
    ct.refresh();
    MANIFEST[key] = { ...def, file: null, anims: {}, holds: {}, sfx: null };
    return key;
  }

  /** Background helper: a TileSprite that scrolls at the entry's parallax rate. */
  drawBackground(viewW, viewH, camX, fallbackColor) {
    const def = MANIFEST.background;
    if (!def) {
      this.g.fillStyle(fallbackColor, 1);
      this.g.fillRect(0, 0, viewW, viewH);
      return;
    }
    if (!this.bg) {
      this.bg = this.scene.add.tileSprite(0, 0, viewW, viewH, 'background').setOrigin(0);
      this.root.add(this.bg);
    }
    this.bg.tilePositionX = camX * (def.parallax ?? 0.5);
  }

  acquire(id, def) {
    let arr = this.pools.get(id);
    if (!arr) { arr = []; this.pools.set(id, arr); }
    const i = this.cursor.get(id) || 0;
    this.cursor.set(id, i + 1);

    if (i < arr.length) {
      arr[i].setVisible(true);
      return arr[i];
    }
    const s = def.frameW && def.frameH
      ? this.scene.add.sprite(0, 0, id)
      : this.scene.add.image(0, 0, id);
    s.setOrigin(0.5, def.anchor === 'center' ? 0.5 : 1);
    /**
     * PER-FRAME SOUND, FIRED WHERE THE FRAME ACTUALLY CHANGES.
     *
     * A footstep lands on the frame the foot lands on, so the cue has to come
     * from the thing that knows a frame just turned over — which is Phaser's
     * own animation, not the fixed-step loop. `draw()` runs every step and
     * would re-fire the same cue for all five steps of a hold.
     *
     * Bound ONCE per pooled sprite rather than per draw: the pool only grows,
     * so this is a handful of listeners per layer per run, and re-binding every
     * frame would stack them until one footstep played sixty times.
     *
     * Silent unless the sheet names a sound, which is almost every sheet.
     */
    if (s.on) {
      s.on('animationupdate', (anim, frame) => {
        const cues = MANIFEST[id]?.sfx?.[anim.key.split(':')[1]];
        const cue = cues?.[frame.index - 1];
        if (cue) sfxFile(cue);
      });
    }
    this.root.add(s);
    // The pool only grows, so this runs a handful of times per layer per run —
    // and it is the one place a new sprite could get above the overlay.
    this.root.bringToTop?.(this.gAboveSprites);
    arr.push(s);
    return s;
  }

  /** Hide pooled sprites that were not claimed this frame. */
  end() {
    for (const [id, arr] of this.pools) {
      for (let i = this.cursor.get(id) || 0; i < arr.length; i++) arr[i].setVisible(false);
    }
    for (let i = this.rimUsed; i < this.rimPool.length; i++) if (this.rimPool[i].visible) this.rimPool[i].setVisible(false);
  }
}

// ── Placeholders ──────────────────────────────────────────────────────

/**
 * Placeholder: a filled rect in the actor's primary colour, a secondary band
 * to hint at an accent, and the shared near-black outline.
 *
 * The outline is not decoration — it is the third of the placeholder's three
 * colours, it stays the outer edge of real 16-bit art too, and it is what stops a
 * dark actor dissolving into the dark background.
 */
export function drawPlaceholder(g, actor) {
  const { x, y, w, h, palette } = actor;

  // A null colour means "transparent cell", not black — a NULL_WEAPON actor
  // renders as a bare silhouette: no body fill, no accent, just the outline.
  // Art will express the same thing with alpha.
  if (palette.primary) {
    g.fillStyle(hexNum(palette.primary), 1);
    g.fillRect(x, y, w, h);
  }
  if (palette.secondary) {
    // accent band across the upper third — reads as a "head" and shows which
    // colour is the secondary without needing real art
    g.fillStyle(hexNum(palette.secondary), 1);
    g.fillRect(x, y, w, Math.max(2, Math.round(h * 0.28)));
  }

  g.lineStyle(1, hexNum(palette.outline || '#080810'), 1);
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/**
 * BOSS RIGS — hardware bolted onto a boss's placeholder rectangle.
 *
 * This is NOT a silhouette and it is not a step toward one. Bosses stay honest
 * rectangles at their true collision footprint until the owner draws them; a rig
 * is a piece of hardware whose ORIENTATION is game state the player has to read.
 * Tempest Man's jetpack is the only one so far, and it exists because his
 * exhaust plume pushes you and eats your shots — a force with no visible source
 * would just be the room shoving you at random.
 *
 * The nozzles point exactly where the plume points (`boss.jet`, set by his
 * attack loop), so the picture and the physics cannot disagree. When real art
 * lands via MANIFEST this goes away with it.
 */
export function drawBossRig(g, boss, screenX, screenY = boss.y, waterOnly = false, floorY = Infinity) {
  /**
   * THE LIGHT-SPEED STREAK (the Electric boss, owner 23 Nov 2026: a blur
   * streak). A glow in his colour and a white core, from where he set off to
   * where he is now, fading out over `streak.n` steps.
   */
  if (boss.streak) {
    const s = boss.streak, k = s.t / s.n;
    const ox = screenX - boss.x, oy = screenY - boss.y;
    const x0 = s.x + ox + boss.w / 2, y0 = s.y + oy + boss.h / 2;
    const x1 = screenX + boss.w / 2, y1 = screenY + boss.h / 2;
    g.lineStyle(Math.max(3, Math.round(boss.w * 0.6)), hexNum(boss.primary || '#FFFFFF'), 0.35 * k);
    g.lineBetween(x0, y0, x1, y1);
    g.lineStyle(2, 0xFFFFFF, 0.85 * k);
    g.lineBetween(x0, y0, x1, y1);
  }
  if (boss.rig !== 'jetpack') return;
  /**
   * OVER A DRAWN BODY, ONLY THE WATER (owner, 11 Nov 2026: the pack is "part
   * of his body", so it is in his pictures). The water is drawn along the very
   * line the fight tests (`tempestJet`): from the middle of him, three quarters
   * of the way down, the way he is not going.
   */
  if (waterOnly) {
    // His picked art (15-16 Nov 2026): the bar's level, jet G, the charge's water and the gas.
    const done = drawTempestWater(g, boss, Math.round(screenX + boss.w / 2), Math.round(screenY + boss.h), floorY);
    if (done === true) return;
    /**
     * THE TANK BAR, in plain shapes until the tank's own art arrives: a small
     * bar over his head, blue for what is left (`boss.tank`, 1 to 0), and black
     * with a red X while it is empty (owner, 14 Nov 2026: "Whenever empty").
     */
    if (boss.tank !== undefined && !done) {
      const bx = Math.round(screenX + boss.w / 2 - 6), by = Math.round(screenY - 9);
      g.fillStyle(0x080810, 1); g.fillRect(bx, by, 13, 7);
      if (boss.tank > 0) { g.fillStyle(0x4294EF, 1); g.fillRect(bx + 1, by + 1, Math.max(1, Math.round(11 * boss.tank)), 5); }
      else if (Math.floor(boss.anim / 8) % 2 === 0) {
        g.fillStyle(0xCE6339, 1);
        for (let k = 0; k < 5; k++) { g.fillRect(bx + 4 + k, by + 1 + k, 1, 1); g.fillRect(bx + 8 - k, by + 1 + k, 1, 1); }
      }
    }
    const j = boss.jet;
    if (!j || j.len <= 0) return;
    const ox = screenX + boss.w / 2, oy = screenY + boss.h * 0.75;
    g.fillStyle(0x5AADD6, 0.6);
    for (const side of [-3, 3]) {
      for (let d = 5; d < j.len; d += 4) {
        const w = d < j.len / 2 ? 3 : 2;
        g.fillRect(Math.round(ox - j.dy * side + j.dx * d - w / 2), Math.round(oy + j.dx * side + j.dy * d - w / 2), w, w);
      }
    }
    return;
  }
  /**
   * THE PACK IS ALWAYS ON; THE PLUME IS NOT.
   *
   * It used to draw nothing at all without `boss.jet`, which his attack loop
   * sets — so the pack blinked into existence when he started thrusting and
   * vanished during his walk-on. A jetpack you only see mid-dive is not a
   * jetpack, it is an effect. Hardware is hardware: it hangs on his back
   * whatever he is doing, and only the exhaust is state.
   *
   * Hanging straight down is the resting orientation, which is also the one
   * that holds him up when he hovers.
   */
  const jet = boss.jet || { dx: 0, dy: 1, len: 0 };
  const cx = screenX + boss.w / 2;
  const cy = screenY + boss.h * 0.5;

  // The pack sits on his back — the side away from the plume.
  const px = cx - jet.dx * (boss.w * 0.35);
  const py = cy - jet.dy * (boss.h * 0.3);

  /**
   * "A LARGE grey hydro jet pack." Sized against his body rather than fixed, so
   * it stays large if his `scale` moves again — it just went 1.75x to 1.5x, and
   * a pack in absolute pixels would have quietly become a bigger share of a
   * smaller boss.
   */
  const pw = Math.max(8, Math.round(boss.w * 0.52));
  const ph = Math.max(10, Math.round(boss.h * 0.46));
  g.fillStyle(0x6B7384, 1);
  g.fillRect(Math.round(px - pw / 2), Math.round(py - ph / 2), pw, ph);
  // A darker band and a lighter tank highlight, so it reads as a machine
  // rather than as a grey rectangle stuck to him.
  g.fillStyle(0x39424A, 1);
  g.fillRect(Math.round(px - pw / 2) + 1, Math.round(py - ph / 2) + 2, pw - 2, 2);
  g.fillStyle(0x8C94A5, 1);
  g.fillRect(Math.round(px - pw / 2) + 1, Math.round(py - ph / 2) + 5, 2, ph - 7);

  // Two nozzles, offset perpendicular to the thrust so they read as a pair
  // whichever way the pack has swung.
  const nx = -jet.dy, ny = jet.dx;
  const spread = Math.max(3, Math.round(pw * 0.3));
  for (const side of [-spread, spread]) {
    const bx = px + nx * side, by = py + ny * side;
    g.fillStyle(0x293139, 1);
    g.fillRect(Math.round(bx + jet.dx * (ph / 2)) - 2, Math.round(by + jet.dy * (ph / 2)) - 2, 4, 4);
    if (jet.len <= 0) continue;              // parked: hardware only, no exhaust
    g.fillStyle(0x5AADD6, 0.5);
    for (let d = 7; d < jet.len; d += 5) {
      const w = 3 - Math.floor(d / (jet.len / 2));
      g.fillRect(Math.round(bx + jet.dx * d), Math.round(by + jet.dy * d),
        Math.max(1, w), Math.max(1, w));
    }
  }
}

/**
 * Vertical half-extent of each projectile shape, as a multiple of its radius.
 *
 * WHY THIS EXISTS
 * ---------------
 * The Duplicator upgrade stacks echo volleys above and below the real shot, and
 * they have to sit CLOSE without overlapping. That is only possible if the
 * spacing is derived from how tall each shape actually draws — and the shapes
 * vary wildly. A 'lash' is a thin bar at 0.35r; a 'spray' is a ring of orbiting
 * blobs reaching 1.6r. Spacing them all by `radius` would leave the lash with a
 * visible gap and still overlap the spray.
 *
 * These numbers are read straight off drawProjectile() below. If you change a
 * shape's drawing, change its entry here in the same edit.
 */
export const SHAPE_HALF_H = {
  wheel: 1, stream: 0.5, spark: 1.1, lash: 0.35, shard: 1,
  punch: 1.2, spray: 1.6, wave: 1, tornado: 1.2, orb: 1,
  swarm: 1.2, rock: 0.8, wisp: 1, breath: 0.7, boomerang: 1,
  blade: 1.2, bolt: 0.5,
};

/** Drawn half-height of a projectile in px, for spacing duplicate volleys. */
export const projectileHalfHeight = (shape, radius) =>
  radius * (SHAPE_HALF_H[shape] ?? SHAPE_HALF_H.bolt);

/**
 * Placeholder projectile shapes. 17 distinguishable forms so weapons read
 * differently on screen before any art exists. b.x/b.y are the CENTRE.
 */
/**
 * The Torrent Cannon's Lv10 nosedive wave: the Water boss's tsunami in miniature
 * (owner, 19 Nov 2026), a splash, then rising, curling and crashing through its
 * life. Its height follows the shot's radius, which is the water the tank paid.
 * Small enough to draw as runs of pixels each step, like his jets.
 */
function drawTidal(g, b) {
  const t = (b.life0 || 1) - b.life, p = Math.min(1, t / (b.life0 || 1)), dir = b.vx < 0 ? -1 : 1;
  const set = tidalSet(b.radius + 4), floor = Math.round(b.y + 5);
  const pl = t < SPLASH_STEPS ? splashFrame(set, t) : tsunamiFrame(set, p);
  const f = pl.f, edge = b.x + dir * b.radius;
  const left = Math.round(t < SPLASH_STEPS ? b.x - dir * b.radius - f.w / 2 : dir > 0 ? edge - f.fx : edge - (f.w - 1 - f.fx));
  for (let y = 0; y < f.h; y++) {
    const r = f.rows[y];
    for (let x = 0; x < f.w;) {
      const k = r[x]; if (k === '.') { x++; continue; }
      let n = 1; while (x + n < f.w && r[x + n] === k) n++;
      g.fillStyle(hexNum(TSUNAMI.pal[k]), 1);
      g.fillRect(dir > 0 ? left + x : left + f.w - x - n, floor - f.h + y, n, 1);
      x += n;
    }
  }
}

/**
 * READABLE SHOTS (owner's fairness picks, 2 Dec 2026, built 9 Dec 2026): an enemy shot carries a
 * near-black `rim`, drawn as four copies of its shape a pixel out each way behind it (the same rim
 * an elite minion wears), and a light `core` in its centre. With both, either the rim or the core
 * clears 3:1 against any backdrop at all; tests/contrast.test.js holds every enemy shot to it.
 */
export function drawProjectile(g, b, frame) {
  if (b.rim && b.shape && b.shape !== 'bolt') {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      shapeOf(g, { ...b, x: b.x + dx, y: b.y + dy }, frame, hexNum(b.rim));
    }
  }
  shapeOf(g, b, frame, null);
}

/** One shot's shape. `ink`, when given, paints the whole shape in that one colour (its rim). */
function shapeOf(g, b, frame, ink) {
  const fill = (c, a = 1) => g.fillStyle(ink ?? c, ink == null ? a : 1);
  const c = hexNum(b.color);
  const r = b.radius;
  fill(c);
  switch (b.shape) {
    case 'wheel':
      g.fillCircle(b.x, b.y, r);
      fill(b.core ? hexNum(b.core) : 0xffce00);
      g.fillRect(b.x - r * 0.3, b.y - r * 0.3, r * 0.6, r * 0.6);
      break;
    case 'stream':
      if (b.weapon === 'torrent_cannon' && b.hugsFloor) { drawTidal(g, b); break; }
      g.fillRect(b.x - r * 2, b.y - r * 0.5, r * 4, r);
      break;
    case 'spark':
      for (let i = 0; i < 3; i++) {
        g.fillRect(b.x - r + i * r, b.y + (i % 2 ? -r : r) * 0.6, r, r * 0.5);
      }
      if (b.core && !ink) { fill(hexNum(b.core)); g.fillRect(b.x, b.y - r * 0.6, r, r * 0.5); }
      break;
    case 'lash':
      g.fillRect(b.x - r * 2, b.y - r * 0.35, r * 4, r * 0.7);
      break;
    case 'shard':
      g.fillTriangle(b.x + r, b.y, b.x - r, b.y - r, b.x - r, b.y + r);
      break;
    case 'punch':
      g.fillCircle(b.x, b.y, r * 1.2);
      break;
    case 'spray':
      for (let i = 0; i < 3; i++) {
        const a = frame * 0.1 + i * 2.1;
        g.fillCircle(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, r * 0.6);
      }
      break;
    case 'wave':
      g.fillRect(b.x - r * 1.5, b.y - r * 0.4, r * 3, r * 0.8);
      g.fillRect(b.x - r * 0.8, b.y - r, r * 1.6, r * 2);
      break;
    case 'tornado':
      g.fillEllipse(b.x, b.y, r * 1.2, r * 2.4);
      break;
    case 'orb':
      g.fillCircle(b.x, b.y, r);
      fill(0xffffff, 0.5);
      g.fillCircle(b.x - r * 0.3, b.y - r * 0.3, r * 0.35);
      break;
    case 'swarm':
      for (let i = 0; i < 4; i++) {
        const a = frame * 0.4 + i * 1.6;
        g.fillRect(b.x + Math.cos(a) * r - 1, b.y + Math.sin(a) * r - 1, 2, 2);
      }
      break;
    case 'rock':
      g.fillRect(b.x - r, b.y - r * 0.8, r * 2, r * 1.6);
      break;
    case 'wisp':
      for (let i = 0; i < 3; i++) {
        fill(c, 1 - i * 0.3);
        g.fillCircle(b.x - i * r * 0.7, b.y, r * (1 - i * 0.22));
      }
      break;
    case 'breath':
      g.fillTriangle(b.x - r * 1.4, b.y - r * 0.7, b.x + r * 1.2, b.y, b.x - r * 1.4, b.y + r * 0.7);
      break;
    case 'boomerang':
      g.fillRect(b.x - r, b.y - r * 0.3, r * 2, r * 0.6);
      g.fillRect(b.x - r * 0.3, b.y - r, r * 0.6, r * 2);
      break;
    case 'blade':
      g.fillRect(b.x - r * 1.2, b.y - r * 0.25, r * 2.4, r * 0.5);
      g.fillRect(b.x - r * 0.25, b.y - r * 1.2, r * 0.5, r * 2.4);
      break;
    default: // 'bolt'
      // A near-black rim, for a shot that must read against a busy or
      // same-coloured room — the art direction's outline on anything that can
      // touch you. Only shots that ask for one get it.
      if (b.rim && !ink) {
        g.fillStyle(hexNum(b.rim), 1);
        g.fillRect(b.x - r - 1, b.y - r * 0.5 - 1, r * 2 + 2, r + 2);
        g.fillStyle(c, 1);
      }
      g.fillRect(b.x - r, b.y - r * 0.5, r * 2, r);
      if (b.core && !ink) {
        g.fillStyle(hexNum(b.core), 1);
        g.fillRect(b.x - r * 0.5, b.y - r * 0.25, r, r * 0.5);
      }
  }
}

/** Pickups: a bright core in a dark shell so they read against any terrain. */
export function drawPickup(g, p, style, frame) {
  const bob = Math.sin(frame * 0.12 + p.anim * 0.05) * 0.8;
  const y = p.y + bob;
  g.fillStyle(hexNum('#080810'), 1);
  g.fillRect(p.x - 1, y - 1, p.w + 2, p.h + 2);
  g.fillStyle(hexNum(style.primary), 1);
  g.fillRect(p.x, y, p.w, p.h);
  g.fillStyle(hexNum(style.secondary), 1);
  // E-Tanks get a cross, EXP gets a bar — distinguishable without colour alone
  if (p.type === 'etank') {
    g.fillRect(p.x + 3, y + 1, 1, 5);
    g.fillRect(p.x + 1, y + 3, 5, 1);
  } else {
    g.fillRect(p.x + 1, y + 3, 5, 1);
  }
}

/**
 * PALETTE SWAPPING — the one gap this abstraction does not yet close.
 *
 * Equipping a weapon recolours the player live, which the placeholder does for
 * free by drawing with a different palette. Real art cannot: a Phaser tint
 * multiplies the whole texture, which would wreck a sprite that already has its
 * own colours baked in — three roles or a 16-bit palette alike.
 *
 * The two honest options are per-weapon frames, or a palette-swap shader keyed
 * on index colours. Both need the art to exist before they can be designed
 * against it, so neither is built. `tintable` is provided for art authored as a
 * greyscale mask, which is the cheap third option if it suits the final style.
 */
