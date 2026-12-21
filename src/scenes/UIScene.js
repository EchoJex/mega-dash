/**
 * UIScene — HUD and the four-zone touch layout, drawn above GameScene.
 *
 * LAYOUT
 *   1 top-left      energy pips, score, level + EXP bar
 *   2 top-right     pause
 *   3 bottom-left   movement: a half-circle stick  ◀ ◸ ▲ ◹ ▶  and a center dot (hold + jump = drop)
 *   4 bottom-right  [] jump   () shoot, hold to charge
 *   between them    RE-QUIP — the radial weapon wheel
 *
 * Every control is a REAL BUTTON you can see, not an invisible band split by
 * arithmetic. What is pressable is exactly what is drawn, which is the only way
 * a touch layout is honest on a phone.
 *
 * The stick's two diagonals walk like their outer neighbor and set `diagInput`
 * on the player ('ul', 'ur'); straight up stands still and sets 'u'. The
 * Simon's Whip and Torrent Cannon read the diagonals; 'u' is reserved, as the
 * diagonals once were, for weapons that will fire straight up.
 *
 * THE RE-QUIP WHEEL — TWO WHEELS, NOT ONE CONTROL WITH TWO MOODS
 * -------------------------------------------------------------
 * They do unrelated jobs and are reached in unrelated ways:
 *
 *   ACTIVE     the RE-QUIP button, mid-fight. Touching it slows time and
 *              ghosts the wheel in. From there a diagonal swipe or a tap on a
 *              module picks which of the weapons you are ALREADY CARRYING is
 *              awake and which one the fire button is pointed at. A second
 *              touch on the button puts it away. It can never change what you
 *              carry, and it can never stop the game.
 *   POST-BOSS  opens by itself when a boss falls, and closes when you warp into
 *              the next arena. Hard pause, everything you own at full strength,
 *              and this is the only place the loadout can be rearranged. THE
 *              RE-QUIP BUTTON DOES NOT REACH IT — a control resting under a
 *              thumb during a fight must not be able to stop the game.
 *
 * LAYOUT — the loadout is the wheel, and the wheel is the loadout:
 *
 *                       ( ) SIDE ARM
 *                 ___________________
 *              /       OFFENSIVE       \        <- upper arc of the ring
 *            |    ┌──────┐ ┌──────┐     |
 *            |    │ sword│ │ sword│     |       <- the 2x2 module grid
 *            |    └──────┘ └──────┘     |
 *            |    ┌──────┐ ┌──────┐     |
 *            |    │shield│ │shield│     |
 *            |    └──────┘ └──────┘     |
 *              \       DEFENSIVE       /        <- lower arc of the ring
 *                       ‾‾‾‾‾‾‾‾‾
 *
 * The ring is the frame and its two halves are LABELED, so which row is which
 * needs no explaining. The four modules are square, black, and carry a sword or
 * shield watermark — the watermark says what the slot IS even when it is empty,
 * which a colored disc never did.
 *
 * THE SIDEARM OCCUPIES A MODULE like everything else. Its dot above the ring is
 * its BENCH, not a free extra weapon: below offensive mastery rank 3 the sidearm
 * is welded into a module and the dot never appears, and at rank 3 you may trade
 * it out for a second special — at which point the dot shows up, holding it, one
 * tap from going back in. It keeps its own fixed spot rather than joining the
 * arc so it never moves.
 *
 * Benched and locked specials sit ON the ring, in the half belonging to their
 * class. Everything you are carrying is large and central; everything you own
 * but are not carrying is small and out at the rim.
 *
 * EVERY GESTURE IS A TAP. There is no press-and-hold anywhere on the wheel: a
 * hold that meant one thing and a tap that meant another, on the same disc, was
 * two gestures the player had to tell apart by feel with no feedback until
 * after they had committed.
 *
 *   POST-BOSS, TWO TAPS IN EITHER ORDER
 *     TAP a weapon then a module    equips it there
 *     TAP a module then a weapon    the same swap, said backwards
 *     TAP the same thing twice      puts it back down
 *   The first tap only ever SELECTS — white ring on a weapon, white corners on
 *   a module, and the modules that will accept what you are holding outlined in
 *   gold. Nothing moves until both halves of the sentence are on screen.
 *
 *   ACTIVE, ONE TAP
 *     TAP or SWIPE to a module      offensive: put the fire button on it, or
 *                                   switch it off if it is already there
 *                                   defensive: switch it on or off
 *
 * THE HALO MEANS NEW. It rings the weapon the boss just dropped and nothing
 * else. Everything you own is drawn at full strength in the Post Boss wheel,
 * which is what says "owned"; a halo on all of them said it twice and left the
 * one weapon you had never seen looking like the rest.
 *
 * LOADOUT MASTERY IS DRAWN, NOT EXPLAINED. A module past your rank keeps its
 * shape and its watermark under a padlock, so the row's full size is always
 * visible as something to work toward. Where the rank caps how many may run at
 * once, the mid-fight tap becomes a radio switch between them — the gesture does
 * not change and the cyan border always says which one won.
 *
 * SLOTS ONLY CHANGE BETWEEN FIGHTS. Equipping is live from a boss going down
 * until you warp into the next arena; outside that the wheel still opens, still
 * reads, and still toggles what is running. See GameScene.canRequip.
 *
 * ONE GESTURE, BOTH ROWS. Select then fill works the same for offensive and
 * defensive, which the earlier version did not: a tap on an offensive module
 * meant "make this live", a tap on a defensive one meant nothing at all, and a
 * weapon tapped on the ring landed in whichever slot the game chose for you.
 *
 * BORDERS ARE STATE. A cyan border means the module is carrying something and
 * running it, and no border means it is not. A solid cyan bar across the top of
 * an OFFENSIVE module means that is the one the fire button is pointed at —
 * from mastery rank 2 two offensive weapons run at once but only one is on the
 * trigger, and "running" and "firing" needed to stop sharing one border. A red
 * cross used to mark the switched-off case and read as an error rather than as
 * a choice the player had made. White corners are separate from all of that —
 * they mark the SELECTED module, which is about what happens next rather than
 * about what is running.
 *
 * ARC POSITIONS ARE FIXED (ARC_ORDER in data/weapons.js) whether or not a
 * weapon is unlocked, and locked ones sit under a padlock rather than being
 * skipped. The arc therefore never reshuffles under your thumb as bosses fall,
 * which is the only way any of this becomes muscle memory. A position vacates
 * while its weapon is in a module, so nothing is ever shown twice.
 */

import Phaser from 'phaser';
import { VIEW_H, viewWidthOf, DISPLAY_DIAG, BUILD } from '../config/display.js';
import { fitCamera, label, plate, inkFor } from '../systems/text.js';
import { CELL_W } from '../systems/font.js';
import { stickPart, STICK_DIRS, padsAt } from '../systems/stick.js';
import { FEEL, setFeelTest } from '../config/feel.js';
import { parkMusic, unparkMusic, dropParkedMusic, TRACK } from '../systems/music.js';
import {
  weaponOf, WHEEL_ORDER, SIDEARM_ID, OFFENSIVE, DEFENSIVE, specialsOfClass, classOf,
} from '../data/weapons.js';
import * as Loadout from '../systems/loadout.js';
import { dev, DEV } from '../config/dev.js';
import { save, persist } from '../systems/save.js';
import { hexNum, MANIFEST } from '../systems/assets.js';
import { clipOf, cellAt } from '../systems/frame-data.js';
import { sfx, unlockAudio } from '../systems/sfx.js';
import { installDevTools } from './devTools.js';
import { menuBackdrop } from '../systems/menu-backdrop.js';

const SWIPE_DEADZONE = 10; // virtual px of travel before a re-quip tap becomes a swipe
/**
 * How long the Active wheel holds slow motion with nothing decided.
 *
 * A dead man's handle. Opening it stops time from moving at a useful rate, so
 * an accidental touch with no way out would be a soft lock — and the player's
 * hands are already occupied. Long enough to read four modules and choose.
 */
const ACTIVE_TIMEOUT_MS = 7000;

/** The beat between the boss finishing coming apart and the wheel arriving. */
const POST_BOSS_DELAY_MS = 550;

/**
 * TOUCH COORDINATES — always convert, never use pointer.x directly.
 *
 * `pointer.x/y` are CANVAS pixels. Every control here is laid out in VIRTUAL
 * pixels, and the camera zooms by RENDER_SCALE (2-5x), so the two spaces differ
 * by that factor. Reading pointer.x raw made every touch land 2-5x too far
 * right: the movement strip always resolved to its rightmost column and the
 * jump/fire split always resolved to fire, which presented as "I can only walk
 * right and shoot". Route every pointer through here.
 */
const vpt = (scene, p) => scene.cameras.main.getWorldPoint(p.x, p.y);

/**
 * How far a finger may slide off a button before the hold drops.
 *
 * ASYMMETRIC on purpose, and that asymmetry is the fix for holds dropping as if
 * the finger had lifted. Sideways drift means you are reaching for a neighbor,
 * so it stays tight. UPWARD drift is just thumb roll — the pads are only 25px
 * tall and sit on the bottom edge, so a pressing thumb wanders above the pad
 * constantly. A symmetric margin small enough to be "mild" sideways is far too
 * small vertically, which is what kept canceling holds mid-jump.
 *
 * Downward is unbounded: there is nothing below the pads but the screen edge.
 */
const GRACE_X = 10;
const GRACE_UP = 34;

/**
 * THE MOVEMENT STICK'S SIZE (owner, 9 Dec 2026): a true half circle about 100 px across, picked
 * over a 25 px half-oval knowing it covers the ground line in the bottom-left corner. Its center
 * sits a dot's height above the screen edge, so the whole center dot shows, with short straight
 * sides below the arch. The dot is what a thumb holds to stand still and arm the drop.
 */
const STICK_R = 50, STICK_DOT = 10;

/**
 * THE PADS ARE SEE-THROUGH, with a thin yellow border — the owner's call of
 * 17 Oct 2026. No fill at rest or pressed, so the ground behind them (and the
 * pits in it) always shows; pressing brightens the border instead.
 */
const PAD_EDGE = 0xf7d629;
const PAD_EDGE_ALPHA = 0.7;

/**
 * Wheel geometry, in virtual pixels. Every number is fenced by the HUD above
 * (three lines in dev mode, so up to y=33) and the thumb pads below (from
 * y=199), and checked at the narrowest supported virtual width (320).
 *
 * A true CIRCLE, not the ellipse an earlier version used: the ring is now the
 * frame the whole control hangs off, and a squashed one reads as a mistake
 * rather than as a design. It fits because the modules moved inside it.
 */
const SIDEARM_Y = 40, SIDEARM_R = 6;
/**
 * THE RING IS AN OVAL, not a circle.
 *
 * The playfield is 224 tall and 320-480 wide, so a circle big enough to hold
 * seventeen discs at a comfortable spacing does not fit vertically while
 * leaving most of the horizontal room unused. An ellipse spends the axis the
 * screen actually has. Discs and the ring frame are placed from the SAME two
 * radii, so they cannot disagree about where the ring is.
 */
const RING_CY = 112, RING_RX = 96, RING_RY = 52;
// How far outside the ring a tap must land to close the Post Boss wheel.
const EXIT_MARGIN = 24;
const MOD = 26, MOD_GAP = 6;       // module size and the gap between columns
// Pulled IN toward the grid rather than out toward the rim: the ring is
// widest at its middle, so a label nearer the center line has more clear
// space either side of it, not less.
const LABEL_OFF_Y = 76, LABEL_DEF_Y = 148;
const ARC_SLOT_R = 6;
/**
 * THE TOUCH TARGET IS BIGGER THAN THE DISC, and 9 is measured rather than
 * chosen.
 *
 * A 6px disc is a 12px target on a 224px-tall playfield — small enough that
 * picking the weapon you meant was a coin flip on a phone. At full spread the
 * tightest adjacent pair on the arc sits 19.78px apart, so 9.89 is the radius
 * at which neighbors would just touch; 9 takes almost all of it and keeps
 * ~1.8px of clearance, so a fat press can never be ambiguous between two discs.
 *
 * The DRAWN disc stays at ARC_SLOT_R. Growing the art instead would crowd the
 * ring and change what the wheel looks like to solve a problem about fingers.
 */
const ARC_TOUCH_R = 9;
/**
 * How far the arcs stop short of horizontal, in radians.
 *
 * "MAINTAIN A DISTINCT GAP between the top half and the bottom half separating
 * offensive slots and offensive weapons vs defensive slots and defensive
 * weapons." At 0.12 the two halves nearly met at the sides and the ring read as
 * one continuous circle of weapons — which is exactly the thing the class split
 * is not. The frame's own break uses the same number, so the gap in the outline
 * and the gap in the discs cannot disagree about where the halves divide.
 */
const ARC_END = 0.34;
/**
 * The readout, fenced between the bottom of the ring and the RE-QUIP button.
 *
 * The ring's lowest disc sits at RING_CY + RING_RY with ARC_SLOT_R below that
 * (170), and the button's top edge is VIEW_H - padH - 4 (195). Two 7px lines
 * with the font's 2px leading is 16px, so this is the only place they fit —
 * at 180 the second line was drawing across the top of the button, which is
 * exactly where a thumb rests through the whole mid-fight gesture.
 */
const READ_Y = 172;
const SWIPE_CY = 74;               // between the sidearm and the offensive row

/**
 * A weapon's idle picture, worked out once from its texture: which sheet and
 * cell, the box round its opaque pixels, every opaque pixel (for the black
 * silhouette) and the ones on its edge (for the dotted trace), all measured
 * from the box's corner. Null for a weapon with no `rest` picture drawn.
 */
const IDLE_ART = new Map();
function idleArt(scene, id) {
  if (IDLE_ART.has(id)) return IDLE_ART.get(id);
  let art = null;
  const key = `weapon:${id}:held`, def = MANIFEST[key];
  try {
    const cell = def && cellAt(clipOf(key, 'rest'), 0);
    if (cell >= 0 && scene.textures.exists(key)) {
      const on = (x, y) => x >= 0 && y >= 0 && x < def.frameW && y < def.frameH
        && scene.textures.getPixelAlpha(x, y, key, cell) > 0;
      const solid = [];
      for (let y = 0; y < def.frameH; y++) for (let x = 0; x < def.frameW; x++) if (on(x, y)) solid.push([x, y]);
      if (solid.length) {
        const xs = solid.map((p) => p[0]), ys = solid.map((p) => p[1]);
        const box = { x: Math.min(...xs), y: Math.min(...ys) };
        box.w = Math.max(...xs) - box.x + 1; box.h = Math.max(...ys) - box.y + 1;
        const edge = solid.filter(([x, y]) => !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1));
        const rel = (list) => list.map(([x, y]) => [x - box.x, y - box.y]);
        art = { key, cell, def, box, solid: rel(solid), edge: rel(edge) };
      }
    }
  } catch { art = null; }
  IDLE_ART.set(id, art);
  return art;
}

/** Is a virtual point inside one of the control zones? */
const inZone = (v, z) => !!z && v.x >= z.x && v.x < z.x + z.w && v.y >= z.y && v.y < z.y + z.h;
const CYAN = 0x5aadd6;
const GOLD = 0xf7d629;
const FRAME_DARK = 0x293139;       // the grid frame when a module is not running
const LOCKED_FILL = 0x39424a;
const LOCKED_ALPHA = 0.45;
/**
 * A weapon you own but are not carrying, in the Post Boss wheel.
 *
 * Nearly full strength, because that wheel exists to offer exactly these and
 * anything it half-hides it is half-offering. It was 0.55 back when the halo
 * carried the "you could take this" signal for it; the halo now means NEW and
 * only NEW, so the disc has to say owned by itself.
 */
const BENCH_ALPHA = 0.95;
// In the Active wheel the ring is context, not a menu. Low enough that the
// eye goes to the four modules and stays there.
const ACTIVE_BENCH_ALPHA = 0.16;
const IDLE_ALPHA = 0.62; // the RE-QUIP button and the resting wheel

/**
 * MODULE WATERMARKS — a sword for the offensive row, a shield for the
 * defensive one.
 *
 * They are drawn on the module itself rather than beside it, so an EMPTY slot
 * still says what belongs in it. That is the job a colored disc could not do:
 * an empty disc is just a hole, an empty square with a shield in it is an
 * obvious invitation.
 *
 * Deliberately blocky. These sit at 16px inside a 26px square and get
 * integer-scaled up with everything else, so anything finer would alias.
 */
function drawSword(g, cx, cy, s, color, alpha) {
  g.fillStyle(color, alpha);
  const b = Math.round(s * 0.5);
  g.fillRect(cx - 1, cy - b, 3, Math.round(s * 0.62));        // blade
  g.fillRect(cx - Math.round(s * 0.34), cy + 1, Math.round(s * 0.68) + 1, 2); // guard
  g.fillRect(cx - 1, cy + 3, 3, Math.round(s * 0.24));        // grip
  g.fillRect(cx - 3, cy + Math.round(s * 0.42), 7, 2);        // pommel
}

function drawShield(g, cx, cy, s, color, alpha) {
  g.fillStyle(color, alpha);
  const w = Math.round(s * 0.66), h = Math.round(s * 0.8);
  const x = cx - Math.round(w / 2), y = cy - Math.round(h / 2);
  const flat = Math.round(h * 0.52);
  g.fillRect(x, y, w, flat);
  // Taper to a point in whole-pixel steps, so the bevel stays crisp.
  const steps = 4, band = Math.max(1, Math.round((h - flat) / steps));
  for (let i = 0; i < steps; i++) {
    const iw = Math.max(2, w - Math.round(((i + 1) / steps) * (w - 2)));
    g.fillRect(cx - Math.round(iw / 2), y + flat + i * band, iw, band);
  }
}

/** Padlock glyph for a locked slot: shackle arch over a body with a keyhole. */
function drawPadlock(g, x, y, s) {
  g.lineStyle(Math.max(1, s * 0.15), 0xc6cede, 1);
  g.beginPath();
  g.arc(x, y - s * 0.2, s * 0.3, Math.PI, Math.PI * 2, false);
  g.strokePath();
  g.fillStyle(0xc6cede, 1);
  g.fillRect(x - s * 0.42, y - s * 0.04, s * 0.84, s * 0.6);
  g.fillStyle(0x293139, 1);
  g.fillRect(x - s * 0.08, y + s * 0.14, s * 0.16, s * 0.24);
}

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }
  init(data) { this.game_ = data.game; }

  create() {
    const w = viewWidthOf(this.scale);
    fitCamera(this, w);
    this.w = w;
    this.g = this.add.graphics();

    /**
     * PER-VISIT STATE, RESET BECAUSE PHASER REUSES THE SCENE INSTANCE.
     *
     * The pause panel is torn down by `closePause` and by `abortRun`, but a run
     * aborted FROM the pause menu goes straight to the title and the next run
     * re-enters `create()` on this same object. `togglePause` opens on a falsy
     * panel and CLOSES on a truthy one, so a stale reference meant the first
     * pause press of the next run closed a destroyed container instead of
     * opening a live one — the menu simply did not appear.
     *
     * Found by the same test that caught the dev menu's boss picker, which is
     * the point of that test: this is a class of bug, not an incident.
     */
    this.pausePanel = null;
    this.pauseRows = null;
    this.pauseCaret = null;
    // The wheel's per-session state, for the same reason. A stale `cursorAt`
    // or `pick` points at a slot object from a run that has already ended.
    this.mode = null;
    this.cursorAt = null;
    this.target = null;
    this.pick = null;
    this.aimSlot = null;
    this.press = null;
    this.slotPress = null;
    this.activeTimer = null;
    this.requipWait = null;
    this.unlockMsg = null;
    // The two other overlays that own their own teardown: the ABORT RUN
    // confirmation and the level-up card screen.
    this.exitPanel = null;
    this.cards = null;

    /**
     * CONTROL LAYOUT — every control is a real button you can see.
     *
     * The action pads are 25px, and deliberately short. GROUND_Y sits at VIEW_H-40, so anything
     * taller starts covering the ground itself. The movement stick is the one exception, by the
     * owner's pick (9 Dec 2026): a half circle about 100 px across (STICK_R).
     * Losing a hold is handled by GRACE_UP, not by a taller button.
     */
    this.padH = 25;
    const padY = VIEW_H - this.padH;
    // Sized proportionally then clamped, so every cluster plus the gap between them still fits
    // at the narrowest supported virtual width (320) and does not sprawl at the widest (480).
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(v)));
    this.stick = { cx: STICK_R, cy: VIEW_H - STICK_DOT - 2, r: STICK_R };
    this.z3 = { x: 0, y: this.stick.cy - STICK_R, w: STICK_R * 2, h: VIEW_H - (this.stick.cy - STICK_R) };

    const actW = clamp(w * 0.17, 52, 78);
    this.z4 = { x: w - actW * 2, y: padY, w: actW * 2, h: this.padH };
    this.actBtns = [
      { id: 'jump', x: w - actW * 2, y: padY, w: actW, h: this.padH, glyph: '[ ]' },
      { id: 'fire', x: w - actW,     y: padY, w: actW, h: this.padH, glyph: '( )' },
    ];

    // HP is drawn as pips in this.g; the text picks up below it
    this.hud = label(this, 4, 15, '', { color: '#DEEFFF' });
    // Dev HUD only: the most enemy shots ever on screen this run, in gold once past FEEL.shotAlert.
    this.shotAlert = label(this, 4, 42, '', { color: '#F7D629' });

    // zone 2 — pause
    this.mkTap(w - 20, 2, 18, 12, '||', () => this.togglePause());
    installDevTools(this, w);   // speed, freeze, step and the loupe: dev launches only

    // Mobile browsers refuse to start audio until a real input happens.
    this.input.on('pointerdown', unlockAudio);

    this.bindZone3();
    this.bindZone4();

    // Creation order IS draw order: the scrim goes in after the HUD and the
    // control glyphs so it dims them too, and before the wheel and the button
    // so both stay at full strength on top of it.
    this.scrim = this.add.rectangle(0, 0, w, VIEW_H, 0x293139, 0.55)
      .setOrigin(0).setVisible(false).setInteractive();

    // Which wheel is up, or null for neither. The two are different controls:
    //   'postBoss'  hard pause, HUD hidden, weapons can actually be swapped
    //   'active'       slow motion, HUD stays, you may only aim or switch off
    this.mode = null;
    this.aimSlot = null;
    this.press = null;
    this.buildWheel();
    this.buildRequip();

    // Warp fade — above every other overlay, including the HUD, so a transition
    // is a clean cut to black rather than a dimmed-but-still-readable screen.
    //
    // THE FILL MUST BE OPAQUE. `update()` drives the fade with setAlpha, and a
    // shape's object alpha MULTIPLIES its fill alpha — so a fill of 0 made every
    // warp alpha from 0 to 1 draw as nothing. The door froze the game for three
    // seconds with the screen fully visible and then the room popped in.
    this.fade = this.add.rectangle(0, 0, w, VIEW_H, 0x000000, 1)
      .setOrigin(0).setDepth(100).setVisible(false);
  }

  mkTap(x, y, w, h, text, fn) {
    const r = this.add.rectangle(x, y, w, h, 0x101021, 0.7).setOrigin(0)
      .setInteractive({ useHandCursor: true });
    const t = label(this, x + w / 2, y + h / 2, text, { color: '#5AADD6', origin: 0.5 });
    r.on('pointerdown', fn);
    return { r, t };
  }

  /** A visible pad: translucent body, glyph, and a brighter state while held. */
  mkPad(b, glyph) {
    const r = this.add.rectangle(b.x, b.y, b.w, b.h, 0x101021, 0).setOrigin(0)
      .setStrokeStyle(1, PAD_EDGE, PAD_EDGE_ALPHA)
      .setInteractive({ useHandCursor: true });
    const t = label(this, b.x + b.w / 2, b.y + b.h / 2, glyph,
      { scale: 2, color: '#5AADD6', origin: 0.5 }).setAlpha(0.95);
    b.rect = r; b.txt = t;
    return b;
  }

  /**
   * Held state: the border brightens and the glyph fades to a ghost, so a
   * pressed pad hides as little of the playfield as possible while still
   * showing you which control your thumb is on.
   */
  litPad(b, on) {
    b.lit = on;
    b.rect.setStrokeStyle(1, PAD_EDGE, on ? 1 : PAD_EDGE_ALPHA);
    b.txt.setAlpha(on ? 0.3 : 0.95);
  }

  /** Is this point still on b, allowing for thumb roll? See GRACE_UP. */
  static within(b, v) {
    return v.x >= b.x - GRACE_X && v.x <= b.x + b.w + GRACE_X
        && v.y >= b.y - GRACE_UP;         // downward is unbounded
  }

  /**
   * A RELEASE IS A RELEASE, WHEREVER THE FINGER IS — bind both events, always.
   *
   * Phaser only emits POINTER_UP when `pointer.upElement === game.canvas`. Let
   * go anywhere else — outside the letterboxed canvas, over browser chrome —
   * and you get POINTER_UP_OUTSIDE instead, which nothing here listened for.
   *
   * Every held control in this scene is unlatched by a pointerup, and the
   * movement strip deliberately allows unbounded DOWNWARD drift because that is
   * the drag-to-slide gesture. So the ordinary way to trigger it was to hold a
   * direction, drag toward the bottom edge, and lift: `owner` stayed set,
   * `setMove(dir)` stayed latched, the player walked forever, and no movement
   * button responded again for the rest of the run. The fire pad latched into
   * endless auto-fire the same way, and the RE-QUIP button's stale `press`
   * made the Active wheel permanently unreachable.
   *
   * One helper rather than three paired `.on` calls, so a handler added later
   * cannot reintroduce this by forgetting the second line.
   */
  onRelease(fn) {
    this.input.on('pointerup', fn);
    this.input.on('pointerupoutside', fn);
  }

  /**
   * Zone 3 — the movement stick (owner, 9 Dec 2026): ◀ ◸ ▲ ◹ ▶ round a half circle, and a dot.
   *
   * The finger may slide anywhere on it without lifting: re-aiming without lifting is how you turn
   * around mid-fight. It lets go only when the finger lifts, or wanders well off the half circle
   * (GRACE_UP past its rim), never by a per-sector `pointerout`, which dropped movement whenever a
   * thumb drifted. Holding the center dot stands still and arms the drop: a jump then steps off the
   * platform underfoot instead (GameScene.doJump). The newest finger owns the stick, so planting a
   * second thumb and lifting the first keeps walking.
   *
   * Drawn pixel by pixel in the pad yellow, see-through like every pad; the slice under the thumb
   * brightens and its glyph fades so it hides as little of the playfield as possible.
   */
  bindZone3() {
    const S = this.stick;
    const g = this.add.graphics();
    const glyphs = STICK_DIRS.map((d, i) => {
      const a = Math.PI - (i + 0.5) * Math.PI / 5, r = S.r * 0.64;
      return label(this, Math.round(S.cx + Math.cos(a) * r), Math.round(S.cy - Math.sin(a) * r), d.glyph,
        { scale: 2, color: '#5AADD6', origin: 0.5 }).setAlpha(0.95);
    });
    const up = (v) => Math.max(0, S.cy - v.y);
    const dist = (v) => Math.hypot(v.x - S.cx, up(v));
    let owner = null, part = null, tapT = 0;

    // Every pixel of the outline, tagged with the slices it borders, so a lit slice is drawn bright.
    const pts = new Map();
    const put = (x, y, tags) => {
      const k = `${x},${y}`;
      pts.set(k, [...(pts.get(k) || []), ...tags]);
    };
    for (let x = -S.r; x <= S.r; x++) {
      const y = Math.round(Math.sqrt(S.r * S.r - x * x));
      put(S.cx + x, S.cy - y, [stickPart(x, y, -1)]);
    }
    for (let y = 0; y <= S.r; y++) {
      const x = Math.round(Math.sqrt(S.r * S.r - y * y));
      put(S.cx + x, S.cy - y, [stickPart(x, y, -1)]);
      put(S.cx - x, S.cy - y, [stickPart(-x, y, -1)]);
    }
    for (let y = S.cy + 1; y < VIEW_H; y++) { put(S.cx - S.r, y, [0]); put(S.cx + S.r, y, [4]); }
    for (let k = 1; k <= 4; k++) {
      const a = Math.PI - k * Math.PI / 5;
      for (let t = STICK_DOT + 1; t < S.r; t++) {
        put(Math.round(S.cx + Math.cos(a) * t), Math.round(S.cy - Math.sin(a) * t), [k - 1, k]);
      }
    }
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 32;
      put(Math.round(S.cx + Math.cos(a) * STICK_DOT), Math.round(S.cy - Math.sin(a) * STICK_DOT), ['dot']);
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(S.cx + dx, S.cy + dy, ['dot']);

    const paint = () => {
      g.clear();
      for (const lit of [false, true]) {
        g.fillStyle(PAD_EDGE, lit ? 1 : PAD_EDGE_ALPHA);
        for (const [k, tags] of pts) {
          if (tags.includes(part) !== lit) continue;
          const [x, y] = k.split(',').map(Number);
          g.fillRect(x, y, 1, 1);
        }
      }
      glyphs.forEach((t, i) => t.setAlpha(i === part ? 0.3 : 0.95));
    };

    const aim = (pt) => {
      if (pt === part) return;
      part = pt;
      paint();
      const d = STICK_DIRS[pt];
      this.game_.setMove(d ? d.dir : 0);
      this.game_.player.diagInput = d ? d.diag : null;
      this.game_.setDrop(pt === 'dot');
    };

    const release = () => {
      owner = null;
      aim(null);
    };

    const hit = this.add.rectangle(this.z3.x, this.z3.y, this.z3.w, this.z3.h, 0x101021, 0)
      .setOrigin(0).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', (p) => {
      const v = vpt(this, p);
      if (dist(v) > S.r + 1) return;       // what is pressable is exactly what is drawn
      owner = p.id; tapT = performance.now();
      aim(stickPart(v.x - S.cx, S.cy - v.y, STICK_DOT));
    });

    this.input.on('pointermove', (p) => {
      if (p.id !== owner || !p.isDown) return;
      const v = vpt(this, p);
      if (dist(v) > S.r + GRACE_UP) { release(); return; }
      aim(stickPart(v.x - S.cx, S.cy - v.y, STICK_DOT));
    });

    this.onRelease((p) => {
      if (owner === null || p.id !== owner) return;
      const quick = performance.now() - tapT < 150;
      release();
      // a quick tap while sliding cancels the slide
      if (quick && this.game_.player.sliding) this.game_.toggleSlide();
    });
    paint();
  }

  /**
   * Zone 4 — [] jump and () shoot/charge, as two separate buttons.
   *
   * Each is claimed by its own pointer so both can be held at once — the whole
   * point of the split pad. Unlike the movement strip these do NOT re-target: a
   * finger sliding off jump releases jump rather than becoming a shot, because
   * turning a held jump into a held shot mid-air is never what you meant.
   */
  bindZone4() {
    const held = new Map(); // pointer id -> the pads it holds
    this.actBtns.forEach((b) => this.mkPad(b, b.glyph));
    // THE FIRE PAD SHOWS THE AIMED WEAPON'S COOLDOWN (owner, 22 Oct 2026): a
    // dark fill over the pad that drains away as the weapon comes ready, with
    // the glyph dimmed until it has. Defensive weapons show nothing here.
    const fb = this.actBtns.find((b) => b.id === 'fire');
    this.fireCd = this.add.rectangle(fb.x + 1, fb.y + 1, fb.w - 2, 0, 0x080810, 0.6).setOrigin(0);

    /**
     * A THUMB'S PADS FOLLOW IT (owner, bug of build 1292): sliding onto a pad presses it,
     * sliding off lets it go (letting go of Jump early cuts the rise, as lifting does), and on
     * the seam between them it holds both (`padsAt`). A pad another thumb holds is left alone.
     */
    const byId = Object.fromEntries(this.actBtns.map((b) => [b.id, b]));
    const press = (b, on) => {
      this.litPad(b, on);
      if (b.id === 'jump') { if (on) this.game_.doJump(); else this.game_.endJump(); }
      else if (on) this.game_.beginFire(); else this.game_.endFire();
    };
    const hold = (p, ids) => {
      const had = held.get(p.id) || new Set(), now = new Set();
      for (const id of ids) {
        const b = byId[id];
        if (had.has(id)) now.add(id);
        else if (b.owner == null) { b.owner = p.id; now.add(id); press(b, true); }
      }
      for (const id of had) if (!now.has(id)) { byId[id].owner = null; press(byId[id], false); }
      if (now.size) held.set(p.id, now); else held.delete(p.id);
    };
    const at = (p) => padsAt(byId.jump, byId.fire, vpt(this, p), UIScene.within);
    this.actBtns.forEach((b) => b.rect.on('pointerdown', (p) => hold(p, at(p))));
    this.input.on('pointermove', (p) => { if (held.has(p.id) && p.isDown) hold(p, at(p)); });
    this.onRelease((p) => hold(p, []));
  }

  // ── Pause ───────────────────────────────────────────────────────────

  /**
   * The pause button owns a real panel rather than silently freezing the sim.
   * It refuses to open on top of the card screen or the re-quip wheel — those
   * already own `paused`, and toggling it underneath them would resume the game
   * while their overlay stayed up.
   */
  togglePause() {
    if (this.audioOpen()) return;
    if (this.pausePanel) return this.closePause();
    // The exit confirmation joins the list for the same reason the others are
    // on it: it already owns `paused`, and this panel would open beneath it.
    if (this.cards || this.mode === 'postBoss' || this.exitPanel) return;
    this.openPause();
  }

  /**
   * THE PAUSE MENU IS THE SHIPPED PAUSE MENU, in every launch.
   *
   * It used to grow a BOSS SELECT and a DEV PANEL button in dev mode. Both are
   * gone — every dev control now lives in the DEV MENU on the title screen, so
   * a dev tool can no longer be reached by a thumb during a fight and what a
   * playtester sees here is what everyone sees here.
   *
   * The cost is real and was the owner's call: adjusting anything mid-run means
   * ABORT RUN and a trip through the title. The boss picker starts a run at a
   * door, and `DEV.requipAtStart` opens the loadout wheel on the first frame,
   * so getting back to where you were is two taps rather than a replay.
   *
   * It still STACKS from measured plate heights rather than hand-picked y
   * values. That is not dead flexibility — it is what makes adding a row here
   * safe, and fixed positions had already put two of them on top of each other.
   */
  openPause() {
    this.game_.paused = true;
    parkMusic(TRACK.menu);   // the menu's track; the fight's waits where it stopped
    const cx = this.w / 2;
    this.pausePanel = this.add.container(0, 0).setDepth(60);
    this.pausePanel.add(menuBackdrop(this, this.w, 0.9)
      .setOrigin(0).setInteractive());
    this.pausePanel.add(label(this, cx, 34, 'PAUSED', { scale: 2, color: '#5AADD6', origin: 0.5 }));

    let y = 62;
    // The rows in order, so a key can walk them. Tapping one still works and is
    // still the primary route — the cursor is the keyboard's way of reaching
    // the same buttons, not a second set of them.
    this.pauseRows = [];
    const btn = (text, color, fn) => {
      const { rect, txt } = plate(this, cx, y + 8, text, { color: color, padX: 10, padY: 4 });
      rect.on('pointerdown', fn);
      this.pausePanel.add([rect, txt]);
      this.pauseRows.push({ rect, fn });
      y += rect.height + 4;
    };
    const note = (text, color) => {
      const t = label(this, cx, y, text, { color: color, origin: 0.5 });
      this.pausePanel.add(t);
      y += t.height + 3;
    };
    btn('RESUME', '#5AADD6', () => this.closePause());
    btn('OPTIONS', '#5AADD6', () => this.scene.launch('Audio'));
    // 24x32 TEST ONLY (owner's pick, 21 Dec 2026): the feel switch lives here so it can be
    // flipped mid-run. The plate is sized for the longer word, so it never needs resizing.
    const feelWord = () => (FEEL.test ? 'FEEL: TEST' : 'FEEL: DEFAULT');
    btn('FEEL: DEFAULT', '#F7D629', () => {
      setFeelTest(!FEEL.test);
      this.feelTxt.setText(feelWord());
      this.feelNote.setText(FEEL.test ? 'movement x 4/3' : 'Mega Man X3 movement');
      sfx('select', { pitch: 1.1 });
    });
    this.feelTxt = this.pausePanel.list[this.pausePanel.list.length - 1].setText(feelWord());
    note(FEEL.test ? 'movement x 4/3' : 'Mega Man X3 movement', '#6B6B5A');
    this.feelNote = this.pausePanel.list[this.pausePanel.list.length - 1];
    btn('ABORT RUN', '#BD4242', () => this.abortRun());
    note('ends the run and banks your Chips', '#6B5A5A');
    // The route back to every dial there used to be a button for. Said out
    // loud, because "abort the run" is a strange instruction to arrive at on
    // your own when the thing you want is a different weapon.
    if (DEV.enabled) note('dev dials are on the title screen', '#6B6B5A');

    /**
     * RESUME IS CURSORED ON ARRIVAL, and that is what makes the field's
     * sentence work: "Esc or enter key while Resume is cursored closes and
     * unpauses" only reads as one gesture if opening the menu already put the
     * cursor there. Pause and unpause are then the same key pressed twice.
     */
    this.pauseAt = 0;
    this.pauseCaret = label(this, 0, 0, '>', { color: '#F7D629', origin: 0.5 });
    this.pausePanel.add(this.pauseCaret);
    this.drawPauseCursor();
  }

  /** The AUDIO screen, opened from this menu, sits on top and takes the keys. */
  audioOpen() { return this.scene.isActive('Audio'); }

  /** Park the caret beside the cursored row. */
  drawPauseCursor() {
    const row = this.pauseRows?.[this.pauseAt];
    if (!row || !this.pauseCaret) return;
    this.pauseCaret.setPosition(row.rect.x - row.rect.width / 2 - 8, row.rect.y);
  }

  /** Walk the cursor, wrapping — the same one-tap-advances rule the dev menu has. */
  pauseStep(d) {
    if (!this.pauseRows?.length || this.audioOpen()) return;
    const n = this.pauseRows.length;
    this.pauseAt = ((this.pauseAt + d) % n + n) % n;
    sfx('select', { pitch: 1.1 });
    this.drawPauseCursor();
  }

  /** Enter: do whatever the cursored row does when tapped. */
  pauseConfirm() {
    if (this.audioOpen()) return;   // the AUDIO screen owns the keys while it is up
    this.pauseRows?.[this.pauseAt]?.fn();
  }

  /**
   * Esc: BACK before EXIT. Off any other row it returns to RESUME; from RESUME
   * it closes. So the key you hammer to get out of a menu can never be the key
   * that ends your run, which is the whole reason ABORT RUN is not simply
   * fired by whatever the cursor is on.
   */
  pauseBack() {
    if (this.audioOpen()) return;   // the AUDIO screen owns the keys while it is up
    if (this.pauseAt !== 0) { this.pauseAt = 0; sfx('select'); this.drawPauseCursor(); return; }
    this.closePause();
  }

  closePause() {
    this.pausePanel?.destroy(true);
    this.pausePanel = null;
    this.pauseRows = null;
    this.pauseCaret = null;
    this.game_.paused = false;
    this.resumeFromSlow();
  }

  /**
   * LEAVING PAUSE OR THE CARDS IS LEAVING THE ACTIVE WHEEL: the game comes
   * back from slow motion over the same ramp, and the fight's music — which
   * waited, stopped, while the screen was up — rides that ramp with it
   * (GameScene hands the speed to the music every frame). One gesture, one
   * feel, on all three screens.
   */
  resumeFromSlow() {
    const gm = this.game_;
    gm.timeScale = FEEL.requipSlowScale;
    gm.setTimeScale(1, FEEL.requipSlowOutFrames);
    unparkMusic(FEEL.requipSlowOutFrames * 1000 / 60);
  }

  /** End the run deliberately — straight to the normal results screen. */
  abortRun() {
    dropParkedMusic();
    this.pausePanel?.destroy(true);
    this.pausePanel = null;
    this.pauseRows = null;
    this.pauseCaret = null;
    this.game_.paused = false;
    this.game_.die();
  }

  // ── Re-quip wheel ───────────────────────────────────────────────────

  /**
   * Built once and then only shown/hidden. The swipe route pops this up mid
   * combat, so tearing down and rebuilding ~40 game objects every time it
   * appeared would be wasteful for no gain.
   */
  /**
   * Built once and then only restyled. `refreshWheel` changes what each disc
   * SHOWS; nothing is ever created or destroyed while the game is running,
   * because the swipe route pops this up mid-combat and rebuilding two dozen
   * game objects every time would be waste for no gain.
   */
  buildWheel() {
    const cx = this.w / 2;
    // Clamped so the oval still fits the narrowest supported virtual width.
    // Only the horizontal radius can ever be the binding one — the vertical is
    // fenced by the labels above and below, not by the screen.
    this.rx = Math.min(cx - 22, RING_RX);
    this.ry = RING_RY;
    this.wheel = this.add.container(0, 0).setVisible(false);

    // The ring and its two labels never change, so they are painted once.
    this.frameG = this.add.graphics();
    this.wheel.add(this.frameG);
    this.drawRing(cx);
    // Kept as refs so the Active wheel can push the whole frame back — see
    // the scenery note in refreshWheel.
    this.clsLabels = [
      label(this, cx, LABEL_OFF_Y, 'OFFENSIVE', { color: '#5AADD6', origin: 0.5 }),
      label(this, cx, LABEL_DEF_Y, 'DEFENSIVE', { color: '#5AADD6', origin: 0.5 }),
    ];
    this.wheel.add(this.clsLabels);

    // Benched and locked specials live on the ring, in their class's half.
    this.arcOff = this.mkArc(OFFENSIVE, cx, RING_CY, -1);
    this.arcDef = this.mkArc(DEFENSIVE, cx, RING_CY, 1);
    this.arc = [...this.arcOff, ...this.arcDef];

    // THE FIVE THINGS YOU ARE CARRYING. `id` is filled in by refreshWheel: a
    // module shows whatever is in it, so unlike an arc position it does not
    // belong to one weapon.
    const colL = cx - MOD - MOD_GAP / 2, colR = cx + MOD_GAP / 2;
    const rowT = RING_CY - MOD - MOD_GAP / 2, rowB = RING_CY + MOD_GAP / 2;
    this.active = [
      { kind: 'sidearm', cls: null, index: -1, x: cx - 35, y: SIDEARM_Y, r: SIDEARM_R },
      { kind: 'slot', cls: OFFENSIVE, index: 0, x: colL, y: rowT, mark: 'sword' },
      { kind: 'slot', cls: OFFENSIVE, index: 1, x: colR, y: rowT, mark: 'sword' },
      { kind: 'slot', cls: DEFENSIVE, index: 0, x: colL, y: rowB, mark: 'shield' },
      { kind: 'slot', cls: DEFENSIVE, index: 1, x: colR, y: rowB, mark: 'shield' },
    ].map((s) => (s.kind === 'slot' ? this.mkModule(s) : this.mkSlot(s, 3)));

    // The sidearm's label sits to the RIGHT of its dot, so the pair reads as a
    // caption rather than as a sixth slot competing with the grid.
    this.sidearmTxt = label(this, cx - 25, SIDEARM_Y - 3, '', { color: '#5AADD6' });
    this.wheel.add(this.sidearmTxt);

    // Watermarks and state borders, repainted on every refresh. After the
    // module rectangles so it draws on top of them, before the labels.
    this.moduleG = this.add.graphics();
    this.wheel.add(this.moduleG);
    // The swipe highlight goes ABOVE the modules — an aim marker drawn behind
    // the thing it is marking is not an aim marker.
    this.aimG = this.add.graphics();
    this.wheel.add(this.aimG);
    for (const s of this.active) if (s.abbr) this.wheel.bringToTop(s.abbr);
    for (const s of this.active) if (s.lvl) this.wheel.bringToTop(s.lvl);

    // Under the discs, so a halo reads as light behind a weapon rather than a
    // ring drawn over it.
    this.haloG = this.add.graphics();
    this.wheel.add(this.haloG);
    this.wheel.sendToBack?.(this.haloG);

    // Padlocks and the off-switch cross sit ON TOP of everything else.
    this.lockG = this.add.graphics();
    this.wheel.add(this.lockG);
    // The dotted white trace round a weapon's silhouette — see paintGhost.
    this.ghostG = this.add.graphics();
    this.wheel.add(this.ghostG);

    this.readName = label(this, cx, READ_Y, '', { color: '#DEEFFF', origin: 0.5 });
    this.readLv = label(this, cx, READ_Y + 9, '', { color: '#5AADD6', origin: 0.5 });
    this.wheel.add([this.readName, this.readLv]);

    /**
     * EVERY TOUCH ON THE WHEEL IS A TAP. There is no press-and-hold any more.
     *
     * A hold that meant one thing and a tap that meant another, on the same
     * disc, in a control that also had a swipe route into it, was three
     * gestures the player had to tell apart by feel with no feedback until
     * after they had committed. Toggling what is RUNNING is the mid-fight
     * wheel's whole job and it is one tap there; rearranging what you CARRY is
     * the Post Boss wheel's whole job and it is two taps there, in either
     * order. Nothing is timed.
     *
     * Still resolved at SCENE level rather than on the disc: a thumb drifts a
     * few pixels between down and up, and a disc stops seeing its own pointer
     * the moment it does — the same reason the movement pads track holds here.
     */
    this.onRelease(() => {
      const sp = this.slotPress;
      this.slotPress = null;
      if (!sp || !this.mode) return;
      this.tapSlot(sp.slot);
    });
  }

  /**
   * The outer frame: one circle, drawn as two arcs with a break at each side.
   *
   * The break is what makes it read as SPLIT rather than as a plain circle with
   * two words inside it — the labels alone would not carry that. The lower arc
   * is dimmer because the defensive row is the passive half of the loadout.
   */
  drawRing(cx) {
    const g = this.frameG;
    const gap = ARC_END;
    // Phaser Graphics has no elliptical-arc primitive, so each half is stroked
    // as a sampled polyline. 40 steps is smooth at this size and the whole
    // thing is drawn once, not per frame.
    const half = (a, b, alpha) => {
      g.lineStyle(1, CYAN, alpha);
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const th = a + (i / 40) * (b - a);
        const x = cx - Math.cos(th) * this.rx;
        const y = RING_CY - Math.sin(th) * this.ry;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokePath();
    };
    half(gap, Math.PI - gap, 0.55);        // upper — the offensive half
    // The lower arc is dimmer because the defensive row is the passive half.
    half(-gap, -(Math.PI - gap), 0.32);
  }

  /**
   * A square loadout module. Black, per the spec — the watermark and the
   * border carry the meaning, and the weapon's own color arrives in its
   * abbreviation rather than as a fill.
   */
  mkModule(s) {
    const rect = this.add.rectangle(s.x, s.y, MOD, MOD, 0x080808)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    const cx = s.x + MOD / 2;
    const abbr = label(this, cx, s.y + 5, '', { color: '#DEEFFF', origin: 0.5 });
    const lvl = label(this, cx, s.y + 15, '', { color: '#8CADBD', origin: 0.5 });
    const slot = { ...s, chars: 3, disc: rect, abbr, lvl, id: null, cxm: cx };
    rect.on('pointerdown', () => { this.slotPress = { slot }; });
    rect.on('pointerover', () => { if (this.mode === 'postBoss') this.setReadout(slot.id); });
    this.wheel.add([rect, abbr, lvl]);
    return slot;
  }

  /** One tappable disc: body, abbreviation, level. Contents are set on refresh. */
  mkSlot(s, chars) {
    const disc = this.add.circle(s.x, s.y, s.r, LOCKED_FILL)
      .setStrokeStyle(1, 0x080810);
    // An explicit hit area, larger than the drawing. An Arc's default hit circle
    // is centered at (r, r) in local space, so only the radius grows.
    const touch = Math.max(s.r, ARC_TOUCH_R);
    disc.setInteractive(new Phaser.Geom.Circle(s.r, s.r, touch),
      Phaser.Geom.Circle.Contains, { useHandCursor: true });
    const abbr = label(this, s.x, s.y - 5, '', { color: '#DEEFFF', origin: 0.5 });
    const lvl = label(this, s.x, s.y + 3, '', { color: '#DEEFFF', origin: 0.5 });
    const slot = { ...s, chars, disc, abbr, lvl, id: null };
    disc.on('pointerdown', () => { this.slotPress = { slot }; });
    disc.on('pointerover', () => { if (this.mode === 'postBoss') this.setReadout(slot.id); });
    this.wheel.add([disc, abbr, lvl]);
    return slot;
  }

  /**
   * A class's benched specials, spread along a half-ellipse.
   *
   * `dir` is -1 for the arc above the offensive row and +1 for the one below
   * the defensive row. Both arcs run unbroken — nothing has to be dodged,
   * because the sidearm sits above the ring rather than on it and the readout
   * sits below.
   *
   * POSITIONS ARE CREATED FOR EVERY SPECIAL, INCLUDING LOCKED ONES, but where
   * each one SITS is decided per frame by layoutArc() from how many you have
   * actually unlocked. The order along the arc never changes; only the spacing
   * does.
   */
  mkArc(cls, cx, cy, dir) {
    return specialsOfClass(cls).map((id) => {
      const slot = this.mkSlot(
        { kind: 'arc', cls, index: -1, x: cx, y: cy, r: ARC_SLOT_R, dir }, 3,
      );
      slot.id = id;
      return slot;
    });
  }

  /**
   * Place a class's UNLOCKED specials, centered on the arc and growing outward.
   *
   * They used to sit at absolute positions covering the full half-circle from
   * the first run, so a new player saw two weapons marooned at opposite ends of
   * a ring of padlocks. Now the arc holds only what you have, centered, and it
   * spreads as you earn more — arriving at the full spread exactly when the
   * class is complete.
   *
   * WHAT THIS TRADES, DELIBERATELY. Absolute position is no longer stable: a
   * weapon shifts along the arc as its neighbors unlock. What IS stable is
   * ORDER and therefore RELATIVE position — the Blaze Wheel is always left of
   * the Volt Spark — which is what the owner asked for and what actually gets
   * remembered. It only works because re-quipping is no longer a rushed thing
   * done under fire; it happens after a boss falls, with time to look.
   */
  layoutArc(slots, unlocked) {
    const cx = this.w / 2;
    const live = slots.filter((s) => unlocked.has(s.id) || dev('unlockAnyWeapon'));
    const n = live.length;
    // The full arc, reached only when every special of the class is unlocked.
    const lo = ARC_END, hi = Math.PI - ARC_END;
    const full = specialsOfClass(live[0]?.cls || OFFENSIVE).length || 1;
    // Spacing is the FULL arc's step, so positions land where they eventually
    // will rather than sliding inward as the set grows.
    const step = (hi - lo) / Math.max(1, full - 1);
    const span = step * (n - 1);
    const mid = (lo + hi) / 2;
    const start = mid - span / 2;

    live.forEach((s, i) => {
      const th = n <= 1 ? mid : start + i * step;
      s.x = cx - Math.cos(th) * this.rx;
      s.y = RING_CY + s.dir * Math.sin(th) * this.ry;
      s.disc.setPosition(s.x, s.y);
      s.abbr.setPosition(s.x, s.y - 5);
      s.lvl.setPosition(s.x, s.y + 3);
    });
  }

  buildRequip() {
    // Sits in the gap between the movement strip and the action pads, so no
    // control overlaps another and the middle of the screen stays clear.
    const gapL = this.z3.x + this.z3.w, gapR = this.z4.x;
    const bw = Math.max(44, Math.min(64, gapR - gapL - 6)), bh = this.padH - 6;
    // Nudged up off the very bottom edge — a thumb reaching the lowest few
    // pixels of a phone screen is fighting the system gesture bar.
    const x = Math.round((gapL + gapR) / 2 - bw / 2), y = VIEW_H - this.padH - 4;
    this.reqBox = this.add.rectangle(x, y, bw, bh, 0x101021, 0).setOrigin(0)
      .setStrokeStyle(1, PAD_EDGE)
      .setAlpha(IDLE_ALPHA)
      .setInteractive({ useHandCursor: true });
    this.reqTxt = label(this, x + bw / 2, y + bh / 2, 'RE-QUIP',
      { color: '#5AADD6', origin: 0.5 }).setAlpha(IDLE_ALPHA);

    /**
     * THE SLOWDOWN STARTS ON CONTACT, not on the swipe.
     *
     * Waiting for a finger to travel past a deadzone before slowing time meant
     * the most dangerous part of a re-quip — deciding — happened at full speed,
     * and the slow-mo only arrived once you had already committed to a
     * direction. Touching the button IS the decision to look, so that is where
     * the world slows.
     *
     * From there the same touch can resolve two ways, and the player picks
     * without being told which they are doing:
     *   keep moving into a diagonal   the slot that direction owns toggles
     *   lift the finger               the wheel stays up; tap a slot instead
     */
    this.reqBox.on('pointerdown', (p) => {
      if (this.press) return;
      /**
       * DURING THE RE-QUIP WINDOW THIS BUTTON OPENS THE POST BOSS WHEEL —
       * "while in the boss room the player should be able to bring up the post
       * boss wheel and requip as desired".
       *
       * The standing rule is that this button can never reach the hard-paused
       * wheel, and the rule still holds where it was written: a control resting
       * under the player's thumb must not be able to stop a LIVE FIGHT. From
       * the boss going down to the next arena warp there is no live fight —
       * that is exactly the window `canRequip` describes, the game opens this
       * same wheel by itself at the start of it, and the only way back into it
       * used to be to walk into the exit door and press BACK. So inside the
       * window the button opens it, and a second press puts it away.
       *
       * No `press` is recorded on that branch: this is a tap, not the opening
       * of a swipe gesture, and leaving a stale press behind is precisely how
       * the wheel used to close itself (see the pointerup handler below).
       */
      if (this.mode === 'postBoss') { this.closeWheel(); return; }
      /**
       * DEV — `WHEEL: POST BOSS` makes the button always open the between-fights
       * wheel, which is the one you want while building it. It is the only
       * branch that reaches past `inRequipRoom`, and it changes nothing else:
       * `canRequip` still gates equipping, so outside the real window the wheel
       * opens, reads and toggles exactly as it always did.
       */
      if (DEV.enabled && DEV.wheelMode === 'postboss') { this.openWheel(); return; }
      if (this.mode !== 'active' && this.inRequipRoom()) { this.openWheel(); return; }
      const v = vpt(this, p);
      this.press = { id: p.id, x: v.x, y: v.y, swiping: false };
      if (this.mode === 'active') { this.closeWheel(); return; }
      this.beginActive();
    });

    // Move and release are tracked at SCENE level, not on the button: a swipe
    // leaves a 60x20 button within a few pixels, and the button stops seeing
    // its own pointer the moment it does.
    this.input.on('pointermove', (p) => {
      const pr = this.press;
      if (!pr || p.id !== pr.id || !p.isDown || this.mode !== 'active') return;
      const v = vpt(this, p);
      const dx = v.x - pr.x, dy = v.y - pr.y;
      if (Math.hypot(dx, dy) < SWIPE_DEADZONE) return;
      pr.swiping = true;
      this.aimSwipe(dx, dy);
    });
    this.onRelease((p) => {
      const pr = this.press;
      if (!pr || p.id !== pr.id) return;
      this.press = null;
      // A resolved diagonal acts and closes. Anything else LEAVES THE WHEEL UP:
      // the finger lifting is not a cancel, it is the player switching from the
      // swipe route to the tap route mid-gesture.
      //
      /**
       * THIS HANDLER CLOSED THE POST BOSS WHEEL BY ITSELF, and that was the
       * "the wheel is closing when I did not close out off it" bug.
       *
       * It is a SCENE-LEVEL pointerup, needed because a swipe leaves the 60x20
       * RE-QUIP button within a few pixels. It used to end with
       * `else if (this.mode === 'postBoss') this.closeWheel()`. `this.press` is set
       * on the button's pointerdown and cleared only by a pointerup whose id
       * matches — so any press whose release went missing (a finger leaving the
       * canvas, a touch id reused, the boss dying between down and up) left a
       * stale press that the NEXT release anywhere on screen matched. If the
       * Post Boss wheel was up by then, that release shut it: the player let go
       * of a movement pad and the menu vanished.
       *
       * The Post Boss wheel already has honest ways out — a tap in the
       * controls or well clear of the wheel, Esc, the jump key, and RE-QUIP.
       * It does not need a fifth that fires on a release nobody aimed.
       */
      if (pr.swiping && this.aimSlot) this.commitActive();
    });

    /**
     * A TAP ANYWHERE ELSE CANCELS. Registered on the scrim rather than as a
     * global handler so it can never swallow a press meant for a pad — the
     * scrim only exists while a wheel is up.
     */
    this.scrim.on('pointerdown', (p) => {
      if (this.mode === 'active') { this.closeWheel(); return; }
      if (this.mode !== 'postBoss') return;
      // POST-BOSS, A TAP ON NOTHING IS A BACK BUTTON BEFORE IT IS AN EXIT.
      // With half a swap on screen it puts that half down; only a tap with
      // nothing in hand can close the wheel. Otherwise one fat-fingered miss
      // between the two taps would shut the wheel and bench the weapon the
      // player was in the middle of equipping.
      if (this.pick || this.target) {
        this.pick = null;
        this.target = null;
        this.refreshWheel();
        this.setReadout(this.game_.run.activeWeapon);
        return;
      }
      /**
       * LEAVING TAKES A DELIBERATE TAP: in the controls, OR well clear of the
       * wheel — both, by the owner's call of 17 Oct 2026.
       *
       * A tap just past a disc is a missed grab, not a goodbye, so the ring
       * keeps a margin of EXIT_MARGIN pixels around it where a tap does
       * nothing. Esc, the jump key and the RE-QUIP button still work.
       */
      const v = vpt(this, p);
      const ox = (v.x - this.w / 2) / (this.rx + EXIT_MARGIN);
      const oy = (v.y - RING_CY) / (this.ry + EXIT_MARGIN);
      if (inZone(v, this.z3) || inZone(v, this.z4) || ox * ox + oy * oy > 1) this.closeWheel();
    });
  }

  /**
   * THE POST BOSS WHEEL ON A KEYBOARD — a cursor, per the field.
   *
   * "The Post Boss wheel shall have a simple cursor to cycle through the weapon
   * you want attached and the slot you want it attached to. Repeat until escape
   * key or jump key."
   *
   * It drives the SAME two-tap state the touch route uses — `pick` then
   * `target` — rather than being a second way to equip. Left and right cycle
   * whatever list is currently in question, and the list is decided by how far
   * through the sentence you are: nothing held means you are choosing a weapon,
   * something held means you are choosing where it goes. That is the whole
   * cursor, and it needs no mode indicator because the wheel already draws
   * which half is selected.
   */
  cursorList() {
    const r = this.game_.run;
    // With a weapon in hand the question is WHICH SLOT — and only the ones that
    // would actually take it, so the cursor cannot stop on a refusal.
    if (this.pick) {
      const cls = classOf(this.pick.id);
      return this.active.filter((sl) => sl.kind === 'slot' && !sl.vacant
        && sl.cls === cls && !sl.rankLocked
        && Loadout.canEquip(r.loadout, this.pick.id, sl.index));
    }
    // Otherwise it is WHICH WEAPON: everything on the ring you own, plus the
    // sidearm's bench and the modules, so a slot-first sentence still works.
    return [...this.arc, ...this.active].filter(
      (sl) => !sl.vacant && sl.id && (r.unlocked.has(sl.id) || dev('unlockAnyWeapon')),
    );
  }

  /** Move the cursor `d` places through whatever list is in question. */
  cursorStep(d) {
    const list = this.cursorList();
    if (!list.length) return;
    const at = list.indexOf(this.cursorAt);
    this.cursorAt = list[((at < 0 ? 0 : at + d) % list.length + list.length) % list.length];
    this.refreshWheel();
    this.setReadout(this.cursorAt.id, this.cursorAt);
  }

  /** Confirm: the same tap the touch route would have made. */
  cursorPick() {
    if (!this.cursorAt) { this.cursorStep(0); return; }
    this.tapSlot(this.cursorAt);
    // After a placement the sentence is over, so the cursor starts again rather
    // than sitting on a module the player has finished with.
    if (!this.pick) this.cursorAt = null;
  }

  /**
   * A slot chosen by key while the Active wheel is up: toggle it, then close.
   * Same contract as tapping a module or swiping its diagonal.
   */
  /**
   * Q or E: the Post Boss wheel inside the re-quip window, the mid-fight one
   * outside it. The same decision the RE-QUIP button makes, so the keyboard and
   * the thumb reach the same control at the same moments.
   */
  beginRequipKey() {
    if (this.cards || this.pausePanel || this.exitPanel || this.game_.warp) return;
    if (this.inRequipRoom()) this.openWheel();
    else this.beginActive();
  }

  /**
   * "WHILE IN THE BOSS ROOM" — both halves of that, and the room is the half
   * that was missing.
   *
   * The re-quip WINDOW (`canRequip`) runs from the boss going down until the
   * next arena warp, which includes the whole walk through the overworld to the
   * next door — and `DEV.requipAtStart` opens it on the first frame of a dev
   * run, before any arena has ever existed. Gating on the window alone
   * therefore handed the RE-QUIP button the hard-paused wheel for most of a
   * run, which is not what the field asks for and is not what the button is
   * for: outside a sealed room the fight is live and this control must not be
   * able to stop it.
   *
   * `arena` is the room. Inside it, with the boss dead, there is nothing to
   * stop; outside it, the button is the Active wheel exactly as before.
   */
  inRequipRoom() {
    const gm = this.game_;
    return !!gm.arena && gm.canRequip()
      && !this.cards && !this.pausePanel && !this.exitPanel && !gm.warp;
  }

  activeKey(cls, index) {
    const s = this.active.find(
      (a) => a.kind === 'slot' && a.cls === cls && a.index === index,
    );
    if (!s || s.vacant || s.rankLocked || !s.id) return;
    this.toggleSlot(s);
    this.closeWheel();
  }

  /**
   * The Post Boss wheel, opened for you once the death animation has resolved.
   *
   * ALWAYS opens, even when nothing can change — at mastery 0 with no benched
   * weapon there is still a free weapon level to show, and a reward the player
   * never saw is a reward that did not happen. Dismissable immediately.
   */
  promptRequip() {
    if (this.mode) return;
    /**
     * IT WAITS FOR THE ROOM TO GO QUIET, not for a stopwatch.
     *
     * GameScene calls this once the boss's body has finished coming apart, and
     * that used to be the whole gate plus a fixed half-second. It still opened
     * over the tail of the kill: the screen was shaking, the ACQUIRED banner
     * was up, and the EXP the boss had just scattered was mid-air — which the
     * hard pause then froze in place. "Popping up too early" is what all three
     * look like from the outside, and none of them is the death animation.
     *
     * So the delay is a SETTLING TIME rather than a countdown. `update` pushes
     * the deadline forward for as long as anything is still resolving, and the
     * wheel opens after a clear beat with nothing left moving. Whatever runs
     * longest decides, and a new thing that needs waiting for is one line in
     * `requipBlocked` rather than a bigger number here.
     */
    if (this.requipWait !== null && this.requipWait !== undefined) return;
    this.requipWait = performance.now() + POST_BOSS_DELAY_MS;
  }

  /** Anything still resolving from the kill that the wheel must not land on. */
  requipBlocked() {
    const gm = this.game_;
    if (!gm?.run) return true;
    if (this.mode || this.cards || this.pausePanel || this.exitPanel || gm.warp) return true;
    // The acquire banner names what the boss dropped. Asking where to put it
    // before the player has read what it is puts the question first.
    if (this.unlockMsg || gm.run.justUnlocked) return true;
    // The kill's own shake, and the body if a second one is still coming
    // apart. Deliberately NOT the scattered EXP: an orb that lands over a pit
    // never stops falling, so waiting on "every pickup at rest" would be a gate
    // that a bad drop could hold shut forever. The shake and the banner already
    // cover the seconds the orbs are visibly in flight.
    if (gm.shake && gm.shake.t > 0) return true;
    if (gm.deaths?.length) return true;
    return false;
  }

  /** Called every frame while a Post Boss wheel is owed. */
  stepRequipWait() {
    if (this.requipWait === null || this.requipWait === undefined) return;
    // THE WINDOW CLOSING CANCELS THE REQUEST. Warping into the next arena, or
    // a run ending under it, both drop `requipOpen` — and a wheel that arrived
    // after that would be a between-fights menu opening inside a fight.
    if (!this.game_?.run?.requipOpen) { this.requipWait = null; return; }
    if (this.requipBlocked()) {
      this.requipWait = performance.now() + POST_BOSS_DELAY_MS;
      return;
    }
    if (performance.now() < this.requipWait) return;
    this.requipWait = null;
    this.openWheel();
  }

  /**
   * The Active wheel: time crawls, the ring ghosts in, nothing is committed.
   *
   * It is NOT the same control as the Post Boss wheel and must not feel like
   * it. Here the only thing you can touch is the four modules you are already
   * carrying — the sidelined weapons are drawn right down, because changing
   * what you CARRY is a between-fights decision and offering it here would be
   * offering something the game is about to refuse.
   */
  beginActive() {
    this.mode = 'active';
    this.aimSlot = null;
    this.refreshWheel();
    this.wheel.setVisible(true).setAlpha(IDLE_ALPHA);
    this.scrim.setVisible(true).setAlpha(0.25);
    this.game_.setTimeScale(FEEL.requipSlowScale, FEEL.requipSlowInFrames);
    this.setReadout(this.game_.run.activeWeapon);
    // A DEAD MAN'S HANDLE. Slow motion with no way out would be a soft lock for
    // anyone who opened this by accident, and the player's hands are already
    // full. Seven seconds is long enough to read four modules and decide.
    this.activeTimer?.remove();
    this.activeTimer = this.time.delayedCall(ACTIVE_TIMEOUT_MS, () => {
      if (this.mode === 'active') this.closeWheel();
    });
  }

  /**
   * Which slot a swipe direction owns. The four diagonals map onto the 2x2 grid
   * exactly as it is drawn — up-left is the top-left module — so the gesture is
   * readable off the screen rather than memorized.
   */
  aimSwipe(dx, dy) {
    // BOTH axes have to be real. A flat horizontal or vertical flick is not one
    // of the four, and guessing at the nearest diagonal would fire a slot the
    // player never aimed at.
    const min = SWIPE_DEADZONE * 0.6;
    if (Math.abs(dx) < min || Math.abs(dy) < min) { this.aimSlot = null; this.drawAim(); return; }
    const cls = dy < 0 ? OFFENSIVE : DEFENSIVE;
    const index = dx < 0 ? 0 : 1;
    const hit = this.active.find(
      (s) => s.kind === 'slot' && s.cls === cls && s.index === index && !s.vacant,
    );
    this.aimSlot = hit || null;
    if (hit) this.setReadout(hit.id, hit);
    this.drawAim();
  }

  /** Resolve the aimed diagonal: toggle that slot, then get out of the way. */
  commitActive() {
    const s = this.aimSlot;
    this.aimSlot = null;
    if (s) this.toggleSlot(s);
    this.closeWheel();
  }

  /**
   * Sync every disc to the current loadout, unlock state and levels.
   *
   * Four visual states, and they have to be distinguishable at a glance under
   * fire: CARRIED (full color), SWITCHED OFF (dim with a cross), BENCHED (half
   * strength), LOCKED (gray under a padlock). A benched weapon and a locked one
   * looking alike was the specific failure of the old wheel.
   */
  refreshWheel() {
    const r = this.game_.run, lo = r.loadout;
    this.lockG.clear();
    this.ghostG.clear();
    for (const s of [...this.active, ...this.arc]) s.pic?.setVisible(false);
    this.moduleG.clear();
    this.haloG.clear();
    /**
     * IN THE ACTIVE WHEEL, EVERYTHING EXCEPT THE FOUR MODULES IS SCENERY.
     *
     * The padlocks already rode the ring's emphasis, and the ring frame and its
     * two class captions did not — so a control whose whole claim is "only the
     * 2x2 grid answers a touch" was drawing a bright oval and two headings
     * across a fight in slow motion, and there was no way to tell whether the
     * gesture felt good underneath all of it. They go to the same band as the
     * benched discs: present enough to place the grid, quiet enough to ignore.
     */
    const scenery = this.mode === 'active';
    this.lockG.setAlpha(scenery ? 0.2 : 1);
    this.ghostG.setAlpha(scenery ? 0.2 : 1);
    this.frameG.setAlpha(scenery ? 0.25 : 1);
    for (const t of this.clsLabels) t.setAlpha(scenery ? 0.3 : 1);

    // Where the arc discs SIT is recomputed every refresh from what is
    // unlocked — see layoutArc. Done first, because the swipe aim and the
    // readout both read positions back off these objects.
    this.layoutArc(this.arcOff, r.unlocked);
    this.layoutArc(this.arcDef, r.unlocked);

    // Modules take whatever is in them; an empty one keeps its frame and its
    // watermark rather than vanishing, so the two-per-class cap is always
    // visible and an empty slot reads as an invitation.
    for (const s of this.active) {
      s.id = s.kind === 'sidearm' ? SIDEARM_ID : Loadout.slotsOf(lo, s.cls)[s.index];
      // LOADOUT MASTERY, straight onto the module. A position past your rank is
      // padlocked exactly like a weapon you have not unlocked, because it is
      // the same kind of "not yet" and should not need a second visual language.
      s.rankLocked = s.kind === 'slot' && Loadout.slotLocked(lo, s.cls, s.index);
      s.pinned = s.kind === 'slot' && Loadout.pinnedAt(lo, s.cls) === s.index;
      if (s.rankLocked) s.id = null;
    }

    /**
     * WHICH MODULES ARE WAITING FOR A TAP.
     *
     * The class of whatever is currently selected on the ring, if anything —
     * so picking a weapon lights up every module that could take it. A drop
     * still looking for a home selects itself when the wheel opens (see
     * openWheel), so the acquire case needs no separate highlight of its own.
     */
    const held = this.mode === 'postBoss' ? this.pick?.id || r.pendingLoadout : null;
    const wanted = held ? classOf(held) : null;

    for (const s of [...this.active, ...this.arc]) {
      const wd = weaponOf(s.id);
      const unlocked = !!s.id && r.unlocked.has(s.id);
      const carried = !!s.id && s.kind !== 'arc';
      // Only a weapon in a MODULE can be switched off. A benched one is not
      // 'off', it is simply not carried, and marking it so would say the
      // wrong thing about a weapon that is one tap from working fine.
      const off = carried && !Loadout.isEnabled(lo, s.id);
      s.locked = s.rankLocked || (!!s.id && !unlocked);

      // A weapon that is currently SLOTTED vacates its arc position. Showing it
      // in both places at once made the wheel read as two copies of the same
      // weapon, and left the player wondering which one they were about to
      // touch. The position is reserved, not reused — nothing else slides into
      // the hole, so the arc stays learnable.
      // The SIDEARM'S DOT is its bench, and follows the same rule: it only
      // appears when the sidearm is not in a module. Below offensive rank 3 it
      // is welded into one, so the dot simply never shows — which is correct,
      // because there is nothing you could do with it there.
      s.vacant = (s.kind === 'arc' || s.kind === 'sidearm')
        && Loadout.isEquipped(lo, s.id);
      // AN EQUIPPED WEAPON LEAVES ITS SILHOUETTE BEHIND on the ring (owner,
      // bug of build 1195): its place is still there, and still its shape.
      if (s.kind === 'arc' && s.vacant && unlocked) this.paintGhost(s);

      /**
       * WHAT YOU HAVE NOT EARNED IS NOT DRAWN.
       *
       * A padlocked disc for every weapon you have not unlocked told a new
       * player the size of the arsenal and nothing else — seventeen padlocks on
       * a first run is a wall of things you cannot do. Same for a slot past
       * your Loadout Mastery rank: at 0/0 the wheel should be ONE module
       * holding the sidearm, not one module and three padlocks.
       *
       * Dev mode keeps them visible, because there the padlock is the point —
       * `unlockAnyWeapon` equips straight through it.
       */
      if (!dev('unlockAnyWeapon')) {
        if (s.kind === 'arc' && !unlocked) s.vacant = true;
        if (s.rankLocked) s.vacant = true;
      }
      s.disc.setVisible(!s.vacant);
      if (s.vacant) {
        s.abbr.setVisible(false);
        s.lvl.setVisible(false);
        continue;
      }

      if (s.kind === 'slot') {
        this.paintModule(s, {
          unlocked, off, wanted,
          selected: this.target === s || this.cursorAt === s,
          rankLocked: s.rankLocked,
          // Which offensive module the fire button is actually pointed at.
          // Meaningless for the defensive row, where every live slot acts at
          // once and none is ever held.
          aimed: s.cls === OFFENSIVE && !!s.id && s.id === r.activeWeapon,
          // A module that could take the weapon currently selected on the ring.
          open: !!wanted && s.cls === wanted && !s.rankLocked
            && Loadout.canEquip(lo, held, s.index),
          // Only in the Post Boss wheel: mid-fight the drop has not happened.
          fresh: this.mode === 'postBoss' && !!s.id && s.id === r.freshWeapon,
        });
      } else {
        this.paintDisc(s, {
          wd, unlocked, picked: this.pick === s || this.cursorAt === s,
          fresh: s.id === r.freshWeapon,
        });
      }
      // A WEAPON WITH AN IDLE PICTURE SHOWS IT instead of its color, on the
      // ring and in its module (owner, bug of build 1195). The rest keep
      // their colored disc until their art arrives.
      const pic = unlocked && this.idlePic(s);
      if (pic) {
        const inModule = s.kind === 'slot';
        pic.setPosition(inModule ? s.cxm : s.x, inModule ? s.y + 10 : s.y)
          .setAlpha(inModule ? (off ? 0.4 : 1) : s.disc.alpha)
          .setVisible(true);
        if (!inModule) s.disc.setFillStyle(0, 0.001).setStrokeStyle();
      }

      // ONLY MODULES CARRY TEXT. Eleven benched offensive weapons on a
      // half-circle land about 15px apart, and a three-glyph label is 17px
      // wide — they collided with each other and with the arc labels no matter
      // how the ring was sized. Out here a weapon is identified by its COLOR,
      // which is what the perceptually-spaced 17 primaries are for, and the
      // readout names whatever you touch. Locked ones show a padlock only.
      const show = s.kind === 'slot' && !!s.id && unlocked;
      const pictured = s.kind === 'slot' && !!s.pic?.visible;
      const ink = s.kind === 'slot'
        ? (wd.palette.primary || '#DEEFFF')
        : inkFor(wd.palette.primary);
      s.abbr.setVisible(show && !pictured)
        .setText(show ? wd.short.slice(0, s.chars) : '')
        .setTint(hexNum(ink))
        .setAlpha(off ? 0.4 : 1);
      s.lvl.setVisible(show)
        .setText(show ? `L${r.wpLevels[s.id] || 1}` : '')
        .setAlpha(off ? 0.4 : 1);
      if (s.kind === 'slot') s.lvl.setY(pictured ? s.y + MOD - 6 : s.y + 15);
      if (s.kind !== 'slot') s.lvl.setTint(hexNum(ink));

      const mx = s.kind === 'slot' ? s.cxm : s.x;
      s.abbr.setX(mx); s.lvl.setX(mx);

      const glyphR = s.kind === 'slot' ? MOD * 0.4 : s.r * 1.5;
      const gx = s.kind === 'slot' ? s.cxm : s.x;
      const gy = s.kind === 'slot' ? s.y + MOD / 2 : s.y;
      if (s.locked) drawPadlock(this.lockG, gx, gy, glyphR);
    }

    // The sidearm's caption, which lives and dies with its dot. When the sidearm
    // is in a module the module's own label says so, and a second copy up here
    // would read as a sixth weapon.
    const bench = this.active.find((s) => s.kind === 'sidearm');
    this.sidearmTxt
      .setVisible(!bench.vacant)
      .setText(`SIDE ARM  L${r.wpLevels[SIDEARM_ID] || 1}`);
  }

  /**
   * Paint one loadout module: black body, watermark, and a border that IS the
   * state. Cyan means equipped and running; a switched-off module drops to the
   * dark grid frame, which holds the 2x2 shape together without claiming the
   * weapon is doing anything.
   */
  paintModule(s, { unlocked, off, selected, wanted, rankLocked, aimed, open, fresh }) {
    const g = this.moduleG;
    const cx = s.cxm, cy = s.y + MOD / 2;
    const filled = !!s.id && unlocked;

    // The watermark says what BELONGS here, so it is brightest on an empty
    // module and recedes behind a weapon that has moved in. A position you have
    // not bought yet gets the faintest of all: the shape is still there, so the
    // row's full size is visible as something to work toward, but it does not
    // invite a tap that would do nothing.
    // 0.45 was far too loud once something moved in: the crossguard sits at the
    // module's center, which is exactly where the level line goes, and the two
    // read as one smudge. A filled module has already answered the question the
    // watermark asks, so it drops to a texture.
    const markA = rankLocked ? 0.16 : !filled ? 0.75 : 0.16;
    if (s.mark === 'sword') drawSword(g, cx, cy, 16, CYAN, markA);
    else drawShield(g, cx, cy, 16, CYAN, markA);

    // ACTIVE IS THE BORDER, and that is the whole vocabulary: cyan means this
    // module is carrying something and running it, no border means it is not.
    // A red cross used to mark the switched-off case and it read as an error
    // rather than as a choice the player had made.
    const running = filled && !off && !rankLocked;
    g.lineStyle(running ? 2 : 1, running ? CYAN : FRAME_DARK,
      rankLocked ? 0.4 : running ? 0.95 : 0.8);
    g.strokeRect(s.x + 0.5, s.y + 0.5, MOD - 1, MOD - 1);

    /**
     * THE TRIGGER BAR — a solid cyan cap on the offensive module the fire
     * button is pointed at.
     *
     * Two offensive weapons can be live at once from mastery rank 2, and only
     * one of them is on the trigger, so "running" and "the one that fires" had
     * become two different facts sharing one cyan border. The bar is the
     * second one. The defensive row never draws it: every live defensive slot
     * acts at once, so there is nothing there to point at.
     */
    // Along the BOTTOM edge, not the top: the abbreviation's line box starts
    // about 4px down from the module's top and a bar up there draws straight
    // through it. The level line ends by y+19 and the module is 26 tall, so the
    // bottom strip is the only clear band on a filled module.
    if (aimed && running) {
      g.fillStyle(CYAN, 0.95);
      g.fillRect(s.x + 2, s.y + MOD - 4, MOD - 4, 2);
    }

    // White corners mark the SELECTED module — the one a weapon tapped on the
    // ring will drop into. A second border color would compete with the cyan;
    // corner ticks read as an annotation on top of it.
    if (selected) {
      g.fillStyle(0xFFFFFF, 0.95);
      for (const [dx, dy] of [[0, 0], [MOD - 4, 0], [0, MOD - 2], [MOD - 4, MOD - 2]]) {
        g.fillRect(s.x + dx, s.y + dy, 4, 2);
      }
    }
    // WITH A WEAPON IN HAND, the modules that will take it say so. The whole
    // class is outlined so the row reads as the answer to "where does this
    // go", and the ones that can actually be tapped are outlined brighter —
    // the sidearm's welded position is in the class but not available.
    if (wanted && s.cls === wanted) {
      g.lineStyle(1, GOLD, open ? 0.9 : 0.3);
      g.strokeRect(s.x - 2.5, s.y - 2.5, MOD + 4, MOD + 4);
    }
    // THE HALO FOLLOWS THE NEW WEAPON WHEREVER IT IS. A drop that found a free
    // slot on its own never appears on the ring at all, so haloing only ring
    // discs would hide the new weapon in exactly the case where the player was
    // never asked about it. Same gold, one ring out — the two never collide,
    // because a weapon in a module is not on the ring to be picked.
    if (fresh) {
      g.lineStyle(1, GOLD, 0.85);
      g.strokeRect(s.x - 2.5, s.y - 2.5, MOD + 4, MOD + 4);
    }
  }

  /**
   * A weapon's IDLE PICTURE — the `rest` frame of its held sheet — for slot
   * `s`, made once per weapon per slot and reused. Null when the weapon has no
   * such picture yet. It is shown at its true size, centered on the opaque part
   * of the drawing rather than on the sheet's pivot, so a picture drawn off to
   * one side of its paper still sits on its disc.
   */
  idlePic(s) {
    const art = s.id && idleArt(this, s.id);
    if (!art) return null;
    if (s.pic?.weapon !== s.id) {
      s.pic?.destroy();
      const { box, def } = art;
      s.pic = this.add.image(0, 0, art.key, art.cell)
        .setOrigin((box.x + box.w / 2) / def.frameW, (box.y + box.h / 2) / def.frameH);
      s.pic.weapon = s.id;
      this.wheel.add(s.pic);
      // Under the module text and the padlocks, over the discs.
      this.wheel.moveBelow?.(s.pic, this.moduleG);
    }
    return s.pic;
  }

  /**
   * THE SILHOUETTE an equipped weapon leaves on the ring: black, traced with a
   * dotted white line. Its idle picture's own shape where it has one, else
   * its disc.
   */
  paintGhost(s) {
    const g = this.ghostG, art = idleArt(this, s.id);
    if (!art) {
      g.fillStyle(0x000000, 1).fillCircle(s.x, s.y, s.r);
      g.fillStyle(0xFFFFFF, 0.9);
      const n = Math.round(Math.PI * s.r);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.fillRect(Math.round(s.x + Math.cos(a) * s.r) - 0.5, Math.round(s.y + Math.sin(a) * s.r) - 0.5, 1, 1);
      }
      return;
    }
    const ox = Math.round(s.x - art.box.w / 2), oy = Math.round(s.y - art.box.h / 2);
    g.fillStyle(0x000000, 1);
    for (const [x, y] of art.solid) g.fillRect(ox + x, oy + y, 1, 1);
    g.fillStyle(0xFFFFFF, 0.9);
    for (const [x, y] of art.edge) if ((x + y) % 2 === 0) g.fillRect(ox + x, oy + y, 1, 1);
  }

  /**
   * Paint a benched or locked special out on the ring.
   *
   * TWO WHEELS, INVERSE EMPHASIS. After a boss falls the sidelined weapons are
   * the point, so every one you own burns at FULL strength — they are what the
   * wheel opened to offer. In the Active wheel they are not available at all —
   * you cannot change what you CARRY mid-fight — so they drop right back and
   * stop reading as things to touch. The player never has to be told which
   * wheel they are in; the brightness says it.
   */
  paintDisc(s, { wd, unlocked, picked, fresh }) {
    const fill = unlocked ? hexNum(wd.palette.primary || '#5AADD6') : LOCKED_FILL;
    const active = this.mode === 'active';
    s.disc.setFillStyle(fill)
      .setAlpha(active ? ACTIVE_BENCH_ALPHA : unlocked ? BENCH_ALPHA : LOCKED_ALPHA)
      // A picked weapon is held slightly off the ring — a size change survives
      // being small, dark and next to seventeen other colored dots in a way a
      // color change does not.
      .setScale(picked ? 1.5 : 1)
      .setStrokeStyle(picked ? 2 : 1,
        picked ? 0xFFFFFF : hexNum(wd.palette.outline || '#080810'));

    if (active) return;

    /**
     * THE HALO — reserved for the weapon this boss just dropped.
     *
     * It used to ring every unlocked weapon on the wheel, which made it a
     * second word for "you own this" that the disc's own brightness was
     * already saying. Now brightness says owned and the halo says NEW, so the
     * thing the player has never seen before is the one thing on the ring
     * wearing a light — which is the whole reason a halo is worth having.
     */
    if (fresh && unlocked) {
      this.haloG.lineStyle(1, GOLD, 0.85);
      this.haloG.strokeCircle(s.x, s.y, s.r + 3);
      this.haloG.lineStyle(1, GOLD, 0.35);
      this.haloG.strokeCircle(s.x, s.y, s.r + 6);
    }
    // A picked weapon gets a white ring to match the module corners, so the
    // two halves of the sentence are drawn in the same ink.
    if (picked) {
      this.haloG.lineStyle(1, 0xFFFFFF, 0.9);
      this.haloG.strokeCircle(s.x, s.y, s.r + 4);
    }
  }

  /**
   * THE POST BOSS WHEEL — hard pause, everything you own at full strength.
   *
   * Opened when a boss falls (`promptRequip`) and by an unresolved drop, and by
   * nothing else. The RE-QUIP button does not reach it: this wheel stops the
   * game, and a control sitting under the player's thumb during a fight must
   * never be able to do that.
   */
  openWheel() {
    this.mode = 'postBoss';
    this.target = null;
    // Opened by hand, so there is nothing left owed.
    this.requipWait = null;
    // A DROP LOOKING FOR A HOME ARRIVES ALREADY IN HAND. The wheel opened to
    // ask exactly one question, so it starts with the new weapon selected and
    // its class outlined — the player finishes the sentence with one tap on a
    // module instead of being asked to start it by finding the weapon.
    const pending = this.game_.run.pendingLoadout;
    this.pick = pending
      ? this.arc.find((a) => a.id === pending) || null
      : null;
    this.game_.paused = true;
    // The HUD goes away for the POST-BOSS route only. The game is stopped, so
    // score and energy are not telling you anything you need right now, and the
    // dev diagnostic line runs straight through where the sidearm sits. The
    // mid-fight route keeps it, because there the fight is still happening.
    this.hud.setVisible(false);
    this.refreshWheel();
    this.aimSlot = null;
    this.scrim.setVisible(true).setAlpha(0.55);
    this.wheel.setVisible(true).setAlpha(1);
    this.reqBox.setAlpha(1);
    this.reqTxt.setAlpha(1);
    this.setReadout(this.game_.run.activeWeapon);
    this.drawAim();
  }

  /**
   * "A pop-up confirming the current loadout."
   *
   * It LISTS what is equipped rather than showing the wheel again, because the
   * question is not "would you like to change something" — the player has had
   * the whole room to do that — it is "is this the build you meant". A list is
   * read in a glance; a ring has to be interpreted.
   */
  openExitConfirm() {
    const r = this.game_.run, cx = this.w / 2;
    this.exitPanel = this.add.container(0, 0).setDepth(80);
    this.exitPanel.add(menuBackdrop(this, this.w, 0.92)
      .setOrigin(0).setInteractive());
    this.exitPanel.add(label(this, cx, 26, 'LEAVE WITH THIS LOADOUT', {
      color: '#F7D629', origin: 0.5,
    }));

    let y = 48;
    for (const cls of [OFFENSIVE, DEFENSIVE]) {
      const ids = Loadout.slotsOf(r.loadout, cls).filter(Boolean);
      this.exitPanel.add(label(this, 24, y, cls.toUpperCase(), { color: '#6B6B5A' }));
      y += 11;
      if (!ids.length) {
        this.exitPanel.add(label(this, 34, y, 'EMPTY', { color: '#4A5A6B' }));
        y += 11;
      }
      for (const id of ids) {
        const on = Loadout.isEnabled(r.loadout, id);
        this.exitPanel.add(label(this, 34, y,
          `${weaponOf(id).name}  LV ${r.wpLevels[id] || 1}${on ? '' : '  (OFF)'}`,
          { color: on ? '#DEEFFF' : '#5A6B7B' }));
        y += 11;
      }
      y += 4;
    }

    const yes = plate(this, cx - 52, VIEW_H - 22, 'GO', { color: '#29AD18', padX: 12, padY: 4 });
    yes.rect.on('pointerdown', () => this.game_.confirmExit());
    const no = plate(this, cx + 42, VIEW_H - 22, 'BACK', { color: '#5AADD6', padX: 10, padY: 4 });
    no.rect.on('pointerdown', () => this.game_.cancelExit());
    this.exitPanel.add([yes.rect, yes.txt, no.rect, no.txt]);
    this.exitPanel.add(label(this, cx, VIEW_H - 8, 'BACK RETURNS TO THE ROOM, STILL FREE TO RE QUIP',
      { color: '#6B6B5A', origin: 0.5 }));
  }

  closeExitConfirm() {
    this.exitPanel?.destroy(true);
    this.exitPanel = null;
  }

  closeWheel() {
    const wasActive = this.mode === 'active';
    this.mode = null;
    this.cursorAt = null;
    this.target = null;
    this.pick = null;
    this.aimSlot = null;
    // In-flight gestures die with the wheel. `press` gates the RE-QUIP button
    // and was cleared ONLY by an id-matching release, so one release the scene
    // never saw left the button permanently dead; `slotPress` would otherwise
    // fire a slot tap into the next wheel that opens.
    this.press = null;
    this.slotPress = null;
    this.activeTimer?.remove();
    this.activeTimer = null;
    this.aimG.clear();
    // Time comes back whichever way the Active wheel was left — swiped,
    // tapped, timed out or canceled. Leaving slow motion running because a
    // gesture ended down an unexpected branch would be unrecoverable.
    if (wasActive) this.game_.setTimeScale(1, FEEL.requipSlowOutFrames);
    this.hud.setVisible(true);
    // Closing on an unresolved acquire IS the answer: the new weapon goes to
    // the bench. It keeps its level and stays one tap away in the arc, so this
    // is a real third option rather than a way to get stuck.
    this.game_.run.pendingLoadout = null;
    this.game_.run.bonusLevel = null;
    this.game_.paused = false;
    this.scrim.setVisible(false);
    this.wheel.setVisible(false);
    this.reqBox.setAlpha(IDLE_ALPHA);
    this.reqTxt.setAlpha(IDLE_ALPHA);
  }






  /**
   * The marker around the module a swipe has landed on.
   *
   * Drawn rather than scaled: a module is a rectangle with a top-left origin,
   * so growing it to show selection would slide it out of the grid instead of
   * swelling in place. No aim LINE any more — the four diagonals are read off
   * the grid itself, and a line drawn from a thumb at the bottom of the screen
   * only crossed the thing it was pointing at.
   */
  drawAim() {
    const g = this.aimG;
    g.clear();
    const s = this.aimSlot;
    if (!s) return;
    g.lineStyle(2, 0xf7d629, 0.95);
    g.strokeRect(s.x - 2, s.y - 2, MOD + 4, MOD + 4);
  }

  /**
   * The one line of text on the wheel, and therefore the only place a "no" can
   * be explained. `slot` is the module that was touched, when one was — a
   * padlocked position has no weapon to name, so it has to speak for itself.
   *
   * The font drops any glyph it lacks silently (see FONT_CHARS), so every
   * string here stays inside plain uppercase, digits and spaces.
   */
  setReadout(id, slot = null) {
    const r = this.game_.run, lo = r.loadout;

    // A position you have not bought. Say which upgrade opens it.
    if (slot && slot.rankLocked) {
      this.readName.setText(slot.cls === OFFENSIVE ? 'OFFENSIVE SLOT 2' : 'DEFENSIVE SLOT');
      this.readLv.setText(`${slot.cls.toUpperCase()} MASTERY OPENS THIS`);
      return;
    }
    /**
     * MID-SENTENCE. Half of a two-tap swap is on screen and the line says what
     * the other half is — which is the whole reason the second tap is
     * discoverable without a tutorial. The picked weapon wins over the selected
     * module because it is the half that moves.
     */
    if (this.mode === 'postBoss' && (this.pick || this.target)) {
      const held = this.pick?.id;
      if (held) {
        this.readName.setText(weaponOf(held).name);
        this.readLv.setText(this.game_.canRequip()
          ? 'TAP A SLOT TO EQUIP' : 'BEAT A BOSS TO RE QUIP');
        return;
      }
      this.readName.setText(this.target.id ? weaponOf(this.target.id).name : 'EMPTY SLOT');
      this.readLv.setText(this.game_.canRequip()
        ? 'TAP A WEAPON TO EQUIP' : 'BEAT A BOSS TO RE QUIP');
      return;
    }
    if (r.pendingLoadout) {
      this.readName.setText(weaponOf(r.pendingLoadout).name);
      this.readLv.setText('CHOOSE A SLOT OR BENCH');
      return;
    }
    // The consolation level from a boss you had already beaten. Announced here
    // because this wheel opens for it — without a line saying so, a silent +1
    // buried in a weapon's level is a reward nobody notices.
    if (r.bonusLevel && this.mode === 'postBoss') {
      this.readName.setText(weaponOf(r.bonusLevel).name);
      this.readLv.setText(`TIER UP  NOW LV ${r.wpLevels[r.bonusLevel] || 1}`);
      return;
    }
    if (!id) {
      this.readName.setText('EMPTY SLOT');
      this.readLv.setText(this.game_.canRequip()
        ? 'TAP A WEAPON FROM THE ARC'
        : 'BEAT A BOSS TO RE QUIP');
      return;
    }
    const wd = weaponOf(id);
    this.readName.setText(wd.name);
    this.readLv.setText(
      !r.unlocked.has(id) ? 'LOCKED'
        // The sidearm's welded position is not a restriction the player did
        // anything wrong to hit, so it reads as a fact about the slot.
        : slot && slot.pinned ? `Lv ${r.wpLevels[id] || 1}  FIXED SLOT`
          : !Loadout.isEnabled(lo, id) ? `Lv ${r.wpLevels[id] || 1}  OFF`
            : `Lv ${r.wpLevels[id] || 1}  ${wd.cls.toUpperCase()}`,
    );
  }

  /**
   * A tap, resolved by what was tapped. THE ONLY GESTURE EITHER WHEEL HAS.
   *
   * POST-BOSS — TWO TAPS, IN EITHER ORDER. Tap a weapon then a module, or a
   * module then a weapon; the second tap of a matching pair does the swap. The
   * first tap of the pair only ever SELECTS, and selecting is free — nothing
   * moves until both halves of the sentence are on screen, and tapping the same
   * thing twice takes it back.
   *
   * That symmetry is the whole fix. The old flow auto-equipped the moment a
   * weapon was tapped, into whichever slot `landingSlot` chose, so "tap a
   * weapon then tap a slot" was never a sentence you could finish — the weapon
   * had already gone somewhere by the time you reached for the slot, and which
   * somewhere depended on state the wheel never showed.
   *
   * ACTIVE — ONE TAP. Only the four modules answer, and a touch on one takes
   * the trigger or switches the slot, then gets out of the way. Same thing the
   * four diagonals do, because they route through here.
   */
  tapSlot(s) {
    if (s.vacant) return;
    const r = this.game_.run;

    // IN THE ACTIVE WHEEL THE RING IS SCENERY. Nothing on it can be taken mid-fight, so
    // nothing on it answers a touch.
    if (this.mode === 'active') {
      // A tap on the dimmed ring is a tap well outside the 2x2 grid: it closes the wheel, as the
      // owner's `Active wheel` field says.
      if (s.kind !== 'slot') { this.closeWheel(); return; }
      if (s.rankLocked || !s.id) return;
      this.toggleSlot(s);
      this.closeWheel();
      return;
    }

    if (s.kind === 'slot') {
      // A position past your Loadout Mastery rank holds nothing and takes
      // nothing. The readout says WHICH upgrade opens it rather than the tap
      // doing nothing at all, which is how a padlock turns into a goal.
      if (s.rankLocked) { this.setReadout(null, s); return; }
      // The second half of a sentence that started on the ring.
      if (this.pick && this.placePick(s)) return;
      this.pick = null;
      this.target = this.target === s ? null : s;
      this.refreshWheel();
      this.setReadout(s.id, s);
      return;
    }

    // A benched weapon — on the ring, or the sidearm on its own dot, which
    // behaves identically now that the sidearm competes for a slot.
    if (!r.unlocked.has(s.id) && !dev('unlockAnyWeapon')) return;
    // The second half of a sentence that started on a module.
    if (this.target && this.equipInto(s.id, this.target)) return;
    this.target = null;
    this.pick = this.pick === s ? null : s;
    this.refreshWheel();
    this.setReadout(s.id);
  }

  /** Put the selected ring weapon into a module, if that module will take it. */
  placePick(mod) {
    const id = this.pick?.id;
    if (!id || classOf(id) !== mod.cls) return false;
    return this.equipInto(id, mod);
  }

  /**
   * The one place a weapon actually moves. Returns false when the module
   * refuses it — a mismatched class, the sidearm's welded position, or the
   * re-quip window being shut — so the caller can fall back to selecting.
   */
  equipInto(id, mod) {
    const r = this.game_.run;
    if (classOf(id) !== mod.cls || mod.rankLocked) return false;
    if (!Loadout.canEquip(r.loadout, id, mod.index)) return false;
    if (!this.game_.equipSlot(id, mod.index)) return false;
    sfx('requip');
    // A drop that was waiting for a home has one now.
    if (r.pendingLoadout === id) r.pendingLoadout = null;
    this.pick = null;
    this.target = null;
    this.refreshWheel();
    this.setReadout(id);
    return true;
  }

  /**
   * The mid-fight tap: what a module does when you touch it mid-fight.
   *
   * OFFENSIVE modules AIM — see GameScene.aimWeapon. Offensive weapons share
   * one fire button, so with two of them live the useful question is which one
   * the button is pointed at, and touching a module is how you answer it.
   * Touching the one already on the trigger switches it off instead, which is
   * the on/off the owner asked for at ranks that allow two live weapons.
   *
   * DEFENSIVE modules are a plain on/off. A defensive weapon runs by itself
   * and is never aimed, so there is nothing else the gesture could mean.
   *
   * WHERE MASTERY CAPS HOW MANY MAY RUN, both collapse into a radio switch:
   * switching one on switches the longest-untouched one off, and the last one
   * standing refuses so the fire button is never dead. The gesture does not
   * change and the cyan border always says which one won.
   *
   * Unlike equipping, none of this is gated to the between-fights window. It cannot
   * change what you are carrying, only which of it is awake and which of it you
   * are holding, and that is a moment-to-moment call.
   */
  toggleSlot(s) {
    const r = this.game_.run;
    if (!s.id || s.kind !== 'slot' || s.rankLocked) return;
    if (!r.unlocked.has(s.id) && !dev('unlockAnyWeapon')) return;
    sfx('select');
    if (s.cls === OFFENSIVE) this.game_.aimWeapon(s.id);
    else this.game_.toggleWeapon(s.id);
    this.refreshWheel();
    this.setReadout(s.id, s);
  }

  /**
   * Trace `t` of a rectangle's perimeter clockwise from the top-left, over a
   * dim full-perimeter track. Used for the EXP ring around the energy bar.
   */
  strokeProgress(g, x, y, w, h, t) {
    g.fillStyle(0x313118, 1);
    g.fillRect(x, y, w, 1); g.fillRect(x + w - 1, y, 1, h);
    g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h);

    let left = Math.max(0, Math.min(1, t)) * ((w + h) * 2);
    g.fillStyle(0xf7d629, 1);
    const seg = (len, draw) => {
      const d = Math.min(left, len);
      if (d > 0) draw(d);
      left -= d;
    };
    seg(w, (d) => g.fillRect(x, y, d, 1));                     // top, L->R
    seg(h, (d) => g.fillRect(x + w - 1, y, 1, d));             // right, T->B
    seg(w, (d) => g.fillRect(x + w - d, y + h - 1, d, 1));     // bottom, R->L
    seg(h, (d) => g.fillRect(x, y + h - d, 1, d));             // left, B->T
  }

  // ── Level-up cards ──────────────────────────────────────────────────

  /**
   * Offer the level-up choice. Always an E-Tank and a Chips card, plus up to
   * FEEL.cardWeaponChoices weapon level-ups drawn from unlocked, non-maxed
   * weapons — or from every weapon when dev mode says so.
   *
   * The screen is rebuilt per level because a single large EXP orb can grant
   * several levels at once, and each one is its own decision.
   */
  openCards() {
    const r = this.game_.run;
    this.game_.paused = true;
    // The fight's music stops and waits, like the pause menu's — but the
    // cards get silence rather than the menu track. A second card screen
    // in a row finds it already waiting and leaves it be.
    parkMusic();

    const pool = WHEEL_ORDER.filter((id) => {
      const unlocked = r.unlocked.has(id) || dev('cardsFromAllWeapons');
      return unlocked && (r.wpLevels[id] || 1) < FEEL.weaponMaxLevel;
    });
    const picks = [...pool].sort(() => Math.random() - 0.5)
      .slice(0, FEEL.cardWeaponChoices);

    const cards = picks.map((id) => {
      const wd = weaponOf(id);
      const lv = r.wpLevels[id] || 1;
      return {
        // The short name, not the first word: NULLFIRE DRONE reads as N-DRONE
        // on a card, and "NULLFIRE" would not match what the wheel shows.
        title: wd.short,
        sub: r.unlocked.has(id) ? `Lv ${lv} -> ${lv + 1}` : `LOCKED  Lv ${lv}->${lv + 1}`,
        tint: wd.palette.primary || '#5AADD6',
        take: () => {
          r.wpLevels[id] = (r.wpLevels[id] || 1) + 1;
          if (!r.unlocked.has(id)) r.unlocked.add(id); // dev-mode pick
        },
      };
    });

    cards.push({
      title: 'E-TANK', sub: 'Refill energy', tint: '#DE1018',
      take: () => { r.hp = FEEL.hpMax + r.hpBonus + r.runHpBonus; },
    });
    cards.push({
      title: 'CHIPS', sub: `+${FEEL.cardChips}`, tint: '#F7D629',
      take: () => { save.chips += FEEL.cardChips; persist(); },
    });

    this.buildCardPanel(cards, r.level);
  }

  /**
   * SALVAGE — throw this hand away and deal another.
   *
   * It re-enters `openCards`, which re-rolls the weapon picks from the same
   * pool, so a reroll is a genuinely new hand rather than a reshuffle of the
   * three cards already on screen.
   *
   * IT MUST NOT TOUCH `pendingLevelUps`. That counter is what `closeCards`
   * decrements, and spending a reroll is not taking a level — going through
   * closeCards here would silently consume the level-up the player has not
   * chosen yet, and a big EXP orb would hand back fewer choices than it granted.
   */
  rerollCards() {
    const r = this.game_.run;
    if (r.rerollsLeft <= 0) return;
    r.rerollsLeft--;
    sfx('select');
    this.cards?.destroy(true);
    this.cards = null;
    this.openCards();
  }

  buildCardPanel(cards, level) {
    this.cards = this.add.container(0, 0).setDepth(50);
    this.cards.add(menuBackdrop(this, this.w, 0.93)
      .setInteractive());
    this.cards.add(label(this, this.w / 2, 12, `LEVEL ${level}`,
      { scale: 2, color: '#F7D629', origin: 0.5 }));
    this.cards.add(label(this, this.w / 2, 30, 'CHOOSE ONE', { color: '#5AADD6', origin: 0.5 }));

    const n = cards.length;
    const cw = Math.min(64, (this.w - 16) / n - 4);
    const total = n * cw + (n - 1) * 4;
    const x0 = (this.w - total) / 2;

    cards.forEach((c, i) => {
      const x = x0 + i * (cw + 4), y = 44, h = 74;
      const col = hexNum(c.tint);
      const box = this.add.rectangle(x, y, cw, h, col, 0.22).setOrigin(0)
        .setStrokeStyle(1, col, 1).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => { sfx('select'); c.take(); this.closeCards(); });
      this.cards.add(box);
      // Words wrap to the card's width, so no line runs into the next card
      // (REFILL ENERGY was wider than a card at every screen width).
      const fit = Math.max(4, Math.floor((cw - 4) / CELL_W));
      const wrap = (t) => String(t).split(' ').reduce((ls, wd) => {
        const last = ls[ls.length - 1];
        if (last && (last + ' ' + wd).length <= fit) ls[ls.length - 1] = last + ' ' + wd; else ls.push(wd);
        return ls;
      }, []).join('\n');
      this.cards.add(label(this, x + cw / 2, y + 26, wrap(c.title), { color: '#DEEFFF', origin: 0.5 }).setCenterAlign());
      this.cards.add(label(this, x + cw / 2, y + 52, wrap(c.sub), { color: '#8CADBD', origin: 0.5 }).setCenterAlign());
    });

    /**
     * The reroll sits BELOW the hand and only when one is left, so a player
     * who never bought SALVAGE sees exactly the screen they saw before — an
     * always-present control reading `0 LEFT` would be a permanent advert for
     * something they have not got.
     *
     * y = 44 + 74 + 8: the cards' own top, their height, then a gap, rather
     * than a number picked to look right. It moves if the cards do.
     */
    const r = this.game_.run;
    if (r.rerollsLeft > 0) {
      const y = 44 + 74 + 8;
      const t = label(this, this.w / 2, y,
        `REROLL  (${r.rerollsLeft})`, { color: '#B5DE29', origin: 0.5 });
      t.setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => this.rerollCards());
      this.cards.add(t);
    }
  }

  closeCards() {
    this.cards?.destroy(true);
    this.cards = null;
    const r = this.game_.run;
    r.pendingLevelUps = Math.max(0, r.pendingLevelUps - 1);
    // More levels banked (one big orb can grant several) — straight into the next.
    if (r.pendingLevelUps > 0) this.openCards();
    // Only the overlay that paused the game may unpause it. The Post Boss wheel
    // is also a hard pause, so resuming here while one is open would run the
    // game under a scrim that eats every input.
    else if (!this.mode) { this.game_.paused = false; this.resumeFromSlow(); }
    else unparkMusic();
  }

  update() {
    const gm = this.game_;
    if (!gm?.run) return;
    this.devToolsTick?.();

    const cd = gm.fireCooldown(), fb = this.actBtns.find((b) => b.id === 'fire');
    const ch = Math.round((fb.h - 2) * cd);
    this.fireCd.setSize(fb.w - 2, ch).setY(fb.y + fb.h - 1 - ch).setVisible(ch > 0);
    if (!fb.lit) fb.txt.setAlpha(cd > 0 ? 0.4 : 0.95);

    const wa = gm.warp?.alpha ?? 0;
    this.fade.setVisible(wa > 0).setAlpha(wa);
    // A Post Boss wheel that has been asked for but is waiting on the room to
    // settle. Checked every frame rather than fired off a timer — see
    // promptRequip.
    this.stepRequipWait();
    // Card screen takes priority over every other overlay.
    /**
     * `!this.mode` IS PART OF THE GATE. `stepRequipWait` runs a few lines above
     * this in the same update(), so without it a level-up card screen could be
     * raised on top of an already-open Post Boss wheel — and that wheel is a
     * HARD pause. Taking the card then ran closeCards, which unconditionally
     * sets `paused = false`, so the run resumed underneath a wheel whose scrim
     * swallows every touch control: damage, hazards and death carried on and
     * the player could only watch.
     */
    if (gm.run.pendingLevelUps > 0 && !this.cards && !this.pausePanel && !this.mode) {
      this.openCards();
    }
    const r = gm.run, w = weaponOf(r.activeWeapon);
    const maxHp = FEEL.hpMax + r.hpBonus + r.runHpBonus;
    // A DEV marker whenever perks are active — a playtest you misread as
    // "balanced" while invincible is worse than no playtest at all.
    // THE DIAGNOSTIC LINE — the three things that make a playtest note
    // actionable instead of anecdotal.
    //
    //   b1034     which build. "It felt better before" needs a before.
    //   s4821     the run's world seed. Names an exact world I can rebuild and
    //             keep as a regression test — see systems/rng.js.
    //   5x ...    render density and the viewport it was picked from. Density
    //             is chosen once at startup and a platform change can move it
    //             with no code change; 4x to 5x is 56% more pixels per frame,
    //             which reads as "sluggish" with nothing visibly different.
    //
    // Only glyphs the bitmap font actually has — see FONT_CHARS in
    // systems/font.js. `fold()` silently DROPS anything missing, so an "@"
    // here renders as nothing and the line quietly lies about the DPR.
    //
    // IT IS DROPPED WHILE A WHEEL IS UP. Three stacked lines reach y=40, which
    // is exactly where the wheel's sidearm dot and its caption sit, and the
    // Active wheel deliberately keeps the HUD — so the one overlay in the game
    // that is pure diagnostics was drawing straight through the control the
    // owner was trying to judge. Energy and the live weapon stay; the build,
    // seed and density are not things you read mid-gesture.
    //
    // AND IT IS NOW A SWITCH — DEBUG HUD, in the dev menu. It is the one dev
    // thing that has to be drawn over a live run to be any use, so it is the
    // one dev thing that stayed in the run; a switch is what stops it being
    // permanent. The [DEV] marker beside the score is NOT switchable: a
    // playtest note that does not say it came from a dev build is a playtest
    // note that gets misread as balance data.
    const diag = DEV.enabled && DEV.debugHud && !this.mode
      ? `\nb${BUILD} s${gm.seed} ${DISPLAY_DIAG.scale}x `
        + `${DISPLAY_DIAG.cssW}x${DISPLAY_DIAG.cssH} dpr${DISPLAY_DIAG.dpr.toFixed(2)} sh${r.maxShots || 0}`
      : '';
    this.shotAlert.setText(diag && (r.maxShots || 0) > FEEL.shotAlert ? `TOO MANY SHOTS: ${r.maxShots}` : '');
    this.hud.setText(
      `SC ${String(Math.floor(r.score)).padStart(6, '0')}  Lv${r.level}` +
        (DEV.enabled ? '  [DEV]' : '') + '\n' +
      `${w.name} L${r.wpLevels[r.activeWeapon] || 1}` + diag,
    );

    /**
     * DEV — THE LOADOUT WHEEL, HANDED OVER ON THE FIRST FRAME OF THE RUN.
     *
     * The real Post Boss wheel, opened by the same call a boss death makes.
     * Dev mode does not bypass `canRequip`, so without this the arsenal is
     * unreachable until the first boss falls — which is the wrong order for a
     * session that wants to test a weapon AGAINST a fight. Granted, not
     * skipped: the window is genuinely open (GameScene sets `requipOpen`) and
     * it shuts on the first arena warp like any other.
     *
     * Waits for the warp and the overlays for the same reason the acquire
     * wheel does — a menu that opens over a transition reads as a bug.
     */
    /**
     * THE EXIT CONFIRMATION. GameScene sets `confirmExit` when the player walks
     * into the wrap door with the re-quip window still open; this turns it into
     * a panel that says what they are about to leave with. The wheel is shut
     * first — the question is "is this your build", and the answer is easier to
     * give when the build is written out than when it is a ring of discs.
     */
    if (r.confirmExit && !this.exitPanel) {
      if (this.mode) this.closeWheel();
      this.openExitConfirm();
    }
    if (!r.confirmExit && this.exitPanel) this.closeExitConfirm();

    if (r.devRequipPending && !this.mode && !this.cards && !this.pausePanel && !gm.warp) {
      r.devRequipPending = false;
      this.openWheel();
    }

    // THE WEAPON-ACQUIRE SEQUENCE. The banner names what the boss dropped;
    // then, only if both slots of that class are already full, the wheel opens
    // on the choice. A weapon that fitted straight into a free slot needs no
    // decision and does not get a menu.
    if (r.justUnlocked) {
      if (!this.unlockMsg) {
        this.unlockMsg = label(this, this.w / 2, 44, '', { color: '#F7D629', origin: 0.5 });
        this.unlockAt = performance.now();
      }
      const wd = weaponOf(r.justUnlocked);
      this.unlockMsg.setText(`${wd.name} ACQUIRED` + (r.slotGift ? '\nNEW SLOT OPEN' : ''));
      if (performance.now() - this.unlockAt > 2500) {
        this.unlockMsg.destroy();
        this.unlockMsg = null;
        r.justUnlocked = null;
        r.slotGift = false;
      }
    } else if (r.pendingLoadout && this.mode !== 'postBoss'
      && !this.cards && !this.pausePanel && !gm.warp) {
      // Deliberately after the banner has run its course, so the player has
      // read WHAT they got before being asked where to put it.
      this.openWheel();
    }

    // The pads draw themselves now (real rectangles with glyphs, lit while held),
    // so there are no control glyphs to paint here.
    const g = this.g;
    g.clear();
    // Energy pips, one per point of max HP, with EXP as a yellow outline around
    // the whole bar. Tying EXP to the bar's perimeter means it rescales for free
    // when an E-Bank rank widens the bar.
    const pipW = 4, pipH = 6, gap = 1, bx = 5, by = 5;
    for (let i = 0; i < maxHp; i++) {
      g.fillStyle(i < r.hp ? 0x5aadd6 : 0x102139, 1);
      g.fillRect(bx + i * (pipW + gap), by, pipW, pipH);
    }
    const barW = maxHp * (pipW + gap) - gap;
    this.strokeProgress(g, bx - 2, by - 2, barW + 4, pipH + 4, r.exp / r.expToNext);
  }
}
