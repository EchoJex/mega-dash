/**
 * GameScene — the run itself.
 *
 * Structure note: this scene owns the SIMULATION. All rendering of world actors
 * happens through a single Graphics object driven by systems/assets.js, so
 * swapping placeholders for real sprites never touches this file.
 *
 * The update loop is a FIXED TIMESTEP accumulator. Phaser hands us a variable
 * delta; we bank it and run whole 1/60s steps. That is what keeps the game
 * identical on 60Hz and 120Hz screens.
 */

import { PLAYER_SPRITE_H as PH } from '../config/display.js';
import Phaser from 'phaser';
import {
  FIXED_DT, MAX_STEPS_PER_FRAME, VIEW_H, DEPTH, viewWidthOf, PLAYER_PALETTE, RENDER_SCALE,
} from '../config/display.js';
import { fitCamera } from '../systems/text.js';
import { FEEL } from '../config/feel.js';
import { dev, DEV, layerFor } from '../config/dev.js';
import {
  BOSSES, BOSS_BY_ID, PLAYABLE_BOSSES, makeBossBag, bossLayer, allBossesMastered,
} from '../data/bosses.js';
import {
  WEAPONS, NULL_WEAPON, weaponOf, SIDEARM_ID, damageAtLevel, classOf, hasLadder,
  elementOf, tierAfterRebeat,
} from '../data/weapons.js';
import { UPGRADES, applyUpgrades, chipsBreakdown } from '../data/upgrades.js';
import { save, persist, recordBossKill } from '../systems/save.js';
import { ELITE_OUTLINE } from '../data/minions.js';
import { fightFor, BOSS_BURN_SCALE, BOSS_FLINCH } from '../systems/bossFights.js';
import * as Terrain from '../systems/terrain.js';
import * as Phys from '../systems/physics.js';
import * as Minions from '../systems/minions.js';
import * as Pickups from '../systems/pickups.js';
import * as Arena from '../systems/arena.js';
import * as Death from '../systems/bossDeath.js';
import * as Attr from '../systems/attributes.js';
import * as Loadout from '../systems/loadout.js';
import * as Wpn from '../systems/weaponry.js';
import { sfx } from '../systems/sfx.js';
import { playMusic, fadeOutMusic, setMusicRate, syncMusicTo, TRACK } from '../systems/music.js';
import { areaRng, seedFromLocation } from '../systems/rng.js';
import { setCrashContext } from '../systems/crash.js';
import {
  ActorLayer, drawProjectile, drawPickup, projectileHalfHeight, drawBossRig,
  playerClip, hexNum, MANIFEST,
} from '../systems/assets.js';
import { makeArenaArt } from '../systems/arena-art/index.js';
import { makeAreaArt, hasAreaArt, doorShape } from '../systems/area-art/index.js';
import { bossSheet } from '../data/weapon-art.js';
import { clipOf, cellAt, bossStep, dirCell } from '../systems/frame-data.js';
import * as Shapes from '../systems/shapes.js';

/**
 * How far into the arena track the room's clock starts: the boss door's whole
 * arrival (room, furniture, boss), which the track fades in across. The owner
 * lines up beat-locked tracks by hand against this — see CLAUDE.md.
 */
const ARRIVAL_S = (Arena.ARENA_WARP.bg + Arena.ARENA_WARP.furn + Arena.ARENA_WARP.beam) / 60;

const GROUND_Y = VIEW_H - 40; // leaves room for the on-screen controls

/**
 * THE AREA TERRAIN PALETTE. A PIT IS THE ABSENCE OF GROUND, so the only thing
 * that makes one visible is GROUND-AGAINST-BACKGROUND — and that read was being
 * carried entirely by HUE, which is the channel that dies first on a phone in
 * daylight.
 *
 * The area backdrop is the coming boss's primary at 16% (`Arena.themeFor`), so
 * it moves with the bag while the ground did not. Measured across all 17
 * themes, the old ground (#081829) sat at a luminance contrast ratio of
 * 1.01-1.26 against every one of them — 1.0 being *identical brightness*. Five
 * collapsed in hue as well, and Tempest Man was the degenerate case: his
 * backdrop resolves to #081821 against a #081829 ground, a dE of 2.4. That is
 * not a low-contrast pit, it is an invisible one, which is what the playtest
 * was reporting.
 *
 * So the ground is lifted until LUMINANCE alone carries the edge. These values
 * clear every theme at CR 2.20 (frost, the brightest backdrop) to 2.97
 * (eclipse, the darkest), and `tests/contrast.test.js` asserts that floor
 * against the live palette rather than against these hexes — nudging a boss
 * primary into the ground is the regression worth catching, not editing these.
 *
 * CAP IS THE HERO AND ITS ROW IS WHY. The controls cover VIEW_H-30 down, so of
 * the 40px ground band only the top 10 rows are ever unobstructed — and the cap
 * is drawn in the first two of them. It reads at CR 6.85-9.26 against every
 * backdrop, in the one strip a thumb can never sit on, which is what makes the
 * pit edge legible even where the pad band crushes the body contrast back to
 * 1.39. Do not move the cap below row GROUND_Y+10.
 *
 * The arena floor in `systems/arena.js` still carries the old literals. It has
 * the same measured problem and none of the consequence — a sealed room has no
 * pits — so it is deliberately left for the owner's call rather than changed
 * under a brief that said non-arena.
 */
const AREA_GROUND = 0x396384;   // body: the solid you stand on
const AREA_CAP    = 0x8cb5d6;   // 2px lit top surface — this is the pit edge
const AREA_PLAT   = 0x4a7b9c;   // floating platforms, read against the backdrop


/** Copy of an array in random order. Used for the arsenal head start. */
const shuffled = (arr) => [...arr].sort(() => Math.random() - 0.5);

/**
 * DARKEN ONE BODY in a room that has put its own lights out — see `shadeA` in
 * draw. A sprite is tinted, and untinted again when the lights come back,
 * because sprites are pooled and would otherwise keep the tint. A placeholder
 * gets the dark laid over its own rectangle, which is its whole body.
 */
function shadeBody(layer, sprite, x, y, w, h, a) {
  if (sprite) {
    if (a > 0) {
      const v = Math.round(255 * (1 - a));
      sprite.setTint((v << 16) | (v << 8) | v);
      sprite.shaded = true;
    } else if (sprite.shaded) {
      sprite.clearTint();
      sprite.shaded = false;
    }
    return;
  }
  if (a > 0) {
    layer.g.fillStyle(0x000008, a);
    layer.g.fillRect(x, y, w, h);
  }
}

export default class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.viewW = viewWidthOf(this.scale);
    fitCamera(this, this.viewW);
    this.acc = 0;
    // Phaser reuses the scene instance across scene.start, so a run that ended
    // while paused would leave the NEXT run frozen on its first frame.
    this.paused = false;
    this.timeScale = 1;
    // The dev overlay's clock (scenes/devTools.js): a speed, a freeze, and steps owed while frozen.
    this.devTime = { scale: 1, frozen: false, steps: 0 };
    this.loupe = null; this.loupeCam = null;
    this.tsTarget = 1;
    this.tsStep = 0;

    // Depth bands. Each owns a Graphics for placeholders AND a sprite pool for
    // real art, so ordering stays correct no matter which actors have art yet —
    // see the ActorLayer note in systems/assets.js. Depths are explicit (see
    // DEPTH in config/display.js) so the player stays above every world actor
    // even if this literal is reordered.
    this.layers = {
      bg: new ActorLayer(this, DEPTH.background),
      world: new ActorLayer(this, DEPTH.world),
      pickups: new ActorLayer(this, DEPTH.pickups),
      minions: new ActorLayer(this, DEPTH.minions),
      bullets: new ActorLayer(this, DEPTH.bullets),
      boss: new ActorLayer(this, DEPTH.boss),
      // Weapon art (src/data/weapon-art.js): the dust, spikes and sand a
      // weapon leaves behind, and the weapon in his hand in front of him.
      effects: new ActorLayer(this, DEPTH.effects),
      heldBack: new ActorLayer(this, DEPTH.heldBack),
      player: new ActorLayer(this, DEPTH.player),
      held: new ActorLayer(this, DEPTH.held),
    };
    /**
     * A boss room's 16-bit art (systems/arena-art), built on the first frame
     * drawn in that room. It owns textures, which outlive the scene's own
     * objects, so it is released whenever this scene stops — not only when the
     * room changes.
     */
    this.arenaArt = null;
    this.areaArt = null;
    this.events.once('shutdown', () => {
      this.arenaArt?.destroy(); this.arenaArt = null;
      this.areaArt?.destroy(); this.areaArt = null;
    });
    /**
     * A PLAYTESTER ONLY MEETS CONTENT THAT HAS BEEN DEVELOPED. Dev mode draws
     * from all seventeen because testing the unbuilt is what it is for; the
     * shipped branch draws only from the bosses that actually fight. See
     * PLAYABLE_BOSSES — it is derived from the fight table, so this needs no
     * edit when a boss gains his attack loop.
     */
    this.nextBoss = makeBossBag(DEV.enabled ? BOSSES : PLAYABLE_BOSSES());
    this.startRun();

    /**
     * KEYBOARD — the owner's layout, from the tracker's `keyboard` field.
     *
     *   A / D          walk            SPACE    jump (double-tap to slide)
     *   W              aim up          RSHIFT   fire
     *   arrows         walk (kept)     Q / E    open the Active wheel
     *   ESC / ENTER    pause           ESC      close a wheel
     *
     * JUMP AND FIRE SWAPPED SIDES, and the swap is the point. Space is the
     * biggest key on the board and jumping is the input this genre asks for
     * most often, so the two belong together; fire moves under the same little
     * finger that used to jump. Everything the old layout is remembered by —
     * "shift jumps" — is now wrong, which is why nothing accepts both.
     *
     * S NO LONGER SLIDES. The field lists no slide key, because the slide is
     * "double tap jump to cancel into a slide" on a keyboard exactly as it is
     * under a thumb: `doJump` owns that window and always has, so the keyboard
     * gets the gesture for free the moment jump moves onto a key a person will
     * actually double-tap. One rule on both surfaces, one place to tune it.
     *
     * EITHER SHIFT FIRES. The field names RSHIFT and that is the one the
     * tracker documents; left shift is accepted too because nothing else in
     * the game claims it, and a modifier that silently does nothing is a worse
     * outcome than one that does the obvious thing. Phaser has no LSHIFT/RSHIFT
     * event either — both arrive as `keydown-SHIFT` — so refusing the left one
     * would mean reading `location` off the native event to turn a working key
     * into a dead one.
     *
     * ARROWS STILL WALK. They are the only binding a person can find without
     * being told, and the boss-defeat picker uses left/right for its cursor —
     * so removing them would make the one screen that needs discovering the
     * one screen with no obvious controls.
     *
     * The `if (!held)` guards matter: browsers repeat keydown while a key is
     * held, and without them a held jump would burn the double jump instantly
     * and a held fire would re-stamp `fireStart` so no charge could ever build.
     */
    this.input.keyboard.on('keydown-SPACE', () => {
      // The jump key is the Post Boss wheel's other exit while it is up —
      // checked before the jump so leaving the menu never also launches the
      // player.
      const ui = this.scene.get('UI');
      if (ui?.mode === 'postBoss') { ui.closeWheel(); return; }
      if (ui?.pausePanel || ui?.cards) return;
      if (!this.intent.jumpHeld) this.doJump();
    });
    this.input.keyboard.on('keyup-SPACE', () => this.endJump());
    this.input.keyboard.on('keydown-SHIFT', () => {
      // The Post Boss wheel borrows the fire key as its confirm, so firing
      // stands down while it is up. Both handlers are bound to the same key and
      // both run; without this, confirming a swap also queued a shot for the
      // frame the game resumed on.
      const ui = this.scene.get('UI');
      if (ui?.mode === 'postBoss' || ui?.pausePanel || ui?.cards) return;
      if (!this.intent.fireHeld) this.beginFire();
    });
    /**
     * THE RELEASE HAS TO STAND DOWN WHEREVER THE PRESS DID.
     *
     * The keydown above declines to `beginFire()` while a wheel, the pause menu
     * or a card screen is up. The keyup did not decline to `endFire()`, so a
     * release with no matching press still set `fireReleased` — and only step()
     * clears that, which a paused game does not run.
     *
     * SHIFT is the Post Boss wheel's confirm and sits next to the pause key, so
     * this fired constantly: `releaseFire()` measured `now - fireStart` against
     * a `fireStart` from seconds earlier (or 0), decided the shot was fully
     * charged, and spat one out on the frame the game resumed. Exactly the bug
     * the keydown comment above says it fixed — it only fixed half of it.
     */
    this.input.keyboard.on('keyup-SHIFT', () => {
      if (!this.intent.fireHeld) return;
      this.endFire();
    });
    this.keys = this.input.keyboard.addKeys('A,D,W,S,LEFT,RIGHT,DOWN');

    /**
     * THE ACTIVE WHEEL ON A KEYBOARD. Q or E opens it; then Q/E/Z/C pick a
     * slot, toggle it and close. The four keys sit in the same 2x2 shape on the
     * board that the modules do on screen — Q above Z on the left, E above C on
     * the right — so the mapping is spatial rather than memorized, exactly like
     * the four diagonals on a touchscreen.
     */
    const ACTIVE_KEYS = { Q: ['offensive', 0], E: ['offensive', 1],
      Z: ['defensive', 0], C: ['defensive', 1] };
    for (const [key, [cls, index]] of Object.entries(ACTIVE_KEYS)) {
      this.input.keyboard.on(`keydown-${key}`, () => {
        const ui = this.scene.get('UI');
        if (!ui) return;
        if (ui.mode === 'active') ui.activeKey(cls, index);
        // Only Q and E open it. Z and C would be a surprise to anyone who
        // pressed them with the wheel down and no way to know what they meant.
        else if (!ui.mode && (key === 'Q' || key === 'E')) ui.beginRequipKey();
      });
    }
    /**
     * THE POST BOSS WHEEL'S CURSOR. Left/right cycle, fire confirms, and either
     * Esc or the jump key leaves — "repeat until escape key or jump key".
     *
     * Bound here with the other keys rather than inside UIScene because this is
     * where every keyboard binding in the game lives, and a second keyboard
     * owner is how two handlers end up fighting over one key.
     */
    for (const [key, d] of [['LEFT', -1], ['RIGHT', 1], ['A', -1], ['D', 1]]) {
      this.input.keyboard.on(`keydown-${key}`, () => {
        const ui = this.scene.get('UI');
        if (ui?.mode === 'postBoss') ui.cursorStep(d);
        else if (ui?.pausePanel) ui.pauseStep(d);
      });
    }
    for (const [key, d] of [['W', -1], ['UP', -1], ['S', 1], ['DOWN', 1]]) {
      this.input.keyboard.on(`keydown-${key}`, () => {
        // The pause menu is a column, so it takes the vertical pair as well as
        // the horizontal one. Nothing else reads these while it is up.
        const ui = this.scene.get('UI');
        if (ui?.pausePanel) ui.pauseStep(d);
      });
    }
    this.input.keyboard.on('keydown-SHIFT', () => {
      const ui = this.scene.get('UI');
      if (ui?.mode === 'postBoss') ui.cursorPick();
    });

    /**
     * ESC AND ENTER — "Esc or Enter pauses and brings up pause menu. Esc or
     * enter key while Resume is cursored closes and unpauses. Esc closes post
     * boss requip wheel."
     *
     * One key, three jobs, resolved by what is on screen rather than by a mode
     * the player has to track. Esc reads as BACK the whole way down: it leaves
     * a wheel, it steps a pause cursor off ABORT RUN and back onto RESUME
     * before it will close anything, and only then does it unpause. That last
     * step is deliberate — an Esc that closed the menu from wherever the cursor
     * happened to be would make the key next to ABORT RUN the one you press
     * when you want out.
     */
    this.input.keyboard.on('keydown-ESC', () => {
      const ui = this.scene.get('UI');
      if (!ui) return;
      if (ui.mode) { ui.closeWheel(); return; }
      // The exit door's confirmation is a two-button question and Esc is its
      // BACK. Without this it fell through to the pause menu, which would have
      // opened UNDER the confirm panel — both hard-pause, and the pause panel
      // sits at a lower depth, so it would have been invisible and live at once.
      if (this.run.confirmExit) { this.cancelExit(); return; }
      if (ui.pausePanel) { ui.pauseBack(); return; }
      ui.togglePause();
    });
    this.input.keyboard.on('keydown-ENTER', () => {
      const ui = this.scene.get('UI');
      if (!ui || ui.mode) return;
      if (this.run.confirmExit) { this.confirmExit(); return; }
      if (ui.pausePanel) { ui.pauseConfirm(); return; }
      ui.togglePause();
    });

    this.scene.launch('UI', { game: this });
  }

  /** Build a fresh run. Everything here is run-scoped and resets on death. */
  startRun() {
    // Cleared here rather than in create(), because a run can start again
    // without the scene being rebuilt. See the guard in die().
    this.dead = false;
    const run = {
      frame: 0, score: 0, dist: 0, combo: 1, comboTimer: 0,
      exp: 0, level: 1, expToNext: FEEL.expPerLevel, pendingLevelUps: 0,
      hp: FEEL.hpMax, hpBonus: 0, runHpBonus: 0,
      invuln: 0, kills: 0, maxCombo: 1,
      // Set by a hazard beam touchdown: the i-frame countdown is parked until
      // the player acts. See the grace note in step().
      graceHeld: false,
      bossesDefeated: [],
      // meta-upgrade derived fields (applyUpgrades fills these)
      cdMult: 1, comboDecayMult: 1, magnetMult: 1, dmgMult: 1, projSpeedMult: 1,
      bulletSizeMult: 1, extraShots: 0, armorBonus: 0,
      chipGainMult: 1, luckMult: 1, revives: 0, revivesLeft: 0,
      expMult: 1, damageReduce: 0, hazardMult: 1, eliteExpMult: 1, doorMult: 1,
      dotSafe: false, dotReduce: 0,
      rerolls: 0, rerollsLeft: 0,
      headStart: 0,
      // slide is meta-gated: rank 0 means the player cannot slide at all
      slideRank: 0, slideDurMult: 1, slideSpeedBonus: 1, slideIframes: 0,
      // Cliff Edge Mastery is meta-gated the same way the slide is: rank 0
      // means a ledge is a ledge and walking off it is walking off it.
      cliffRank: 0, cliffGrab: FEEL.cliffGrabDepth[0],
      // Loadout Mastery, meta-gated the same way. Rank 0 is the sidearm in a
      // welded offensive position and no defensive row at all.
      offRank: 0, defRank: 0,
      // weapons
      unlocked: new Set([SIDEARM_ID]),
      wpLevels: { [SIDEARM_ID]: 1 },
      // THE LOADOUT: up to two offensive positions and two defensive ones, how
      // many of them you may use set by Loadout Mastery, and the SIDEARM
      // occupying one of the offensive ones rather than riding above them.
      // Everything else unlocked sits on the bench, still leveling and still
      // offered by cards. See systems/loadout.js.
      loadout: Loadout.makeLoadout(),
      activeWeapon: SIDEARM_ID,
      // Slots may only be rearranged between beating a boss and reaching the
      // next arena — see equipSlot.
      requipOpen: false,
      cooldown: 0,
      // Per-weapon runtime state (drone clip, shield hits, jab chain), keyed by
      // weapon id and owned by systems/weaponry.js.
      wstate: {},
      allies: [],
      fireHeldFrames: 0,
      // Per-frame grants from equipped weapons. All of these are cleared and
      // re-asserted every step by stepEquipped — see the note there.
      meleeArmor: 0,
      stoneArmor: 0,
      rootFrames: 0,
      // How fast the player may move while a weapon is busy: 0 is rooted, 1 is
      // untouched. The Quake Hammer's rungs set it (see its ladder).
      moveScale: 1,
      // Rooted AND unable to jump: the Quake Hammer's released swing.
      planted: false,
      glideFall: null,
      airControl: 1,
      aggroFire: 1,
      aggroPause: null,
      lastDamaged: null,
      pendingLoadout: null,
      // The weapon THIS re-quip window is about, whether or not it needed a
      // decision. `justUnlocked` cannot do this job — the acquire banner clears
      // it after 2.5s, and the halo has to survive as long as the window does.
      freshWeapon: null,
      // A free level from re-beating a boss whose weapon you already own; the
      // Post Boss wheel announces it and then clears it.
      bonusLevel: null,
      // Set when the player touches the exit door with the re-quip window still
      // open; UIScene turns it into the confirmation pop-up.
      confirmExit: null,
      // DEV — ask UIScene to open the Post Boss wheel once the first frame has
      // drawn. See DEV.requipAtStart; it is cleared the moment it is honored.
      devRequipPending: false,
    };
    applyUpgrades(save, run);
    // A PLAYTESTER STARTS AT RANK 1 in both classes (owner's bug, 9 Nov 2026), so the
    // first weapon a boss drops has a slot to go into. Dev mode keeps the true 0.
    if (!DEV.enabled) {
      run.offRank = Math.max(1, run.offRank ?? 0);
      run.defRank = Math.max(1, run.defRank ?? 0);
    }
    if (dev('maxMastery')) run.offRank = run.defRank = Loadout.MAX_RANK;
    // The dev panel's ranks are LAST, so setting one there overrides both the
    // purchased rank and maxMastery's blanket 3. That is the whole point of the
    // dial: maxMastery cannot show you how ranks 0-2 feel.
    if (DEV.enabled && DEV.offRank != null) run.offRank = DEV.offRank;
    if (DEV.enabled && DEV.defRank != null) run.defRank = DEV.defRank;
    // The ranks are copied onto the loadout ONCE, here. Nothing downstream
    // reads `save` again, so a purchase made in the Hub can never reshape a
    // run that is already in progress.
    Loadout.setRanks(run.loadout, {
      offensive: run.offRank, defensive: run.defRank,
    });
    run.hp = FEEL.hpMax + run.hpBonus;
    run.revivesLeft = run.revives;
    // Same shape as revives: `rerolls` is what was bought, `rerollsLeft` is
    // what this run still has. Reset here so a Hub purchase mid-session
    // cannot be spent twice.
    run.rerollsLeft = run.rerolls;

    // Weapons are EARNED: you start with the sidearm and unlock a special by
    // beating the boss that carries it (killBoss below). The two arsenal
    // upgrades are the only head start, and they cost Chips.
    const specials = WEAPONS.filter((w) => w.id !== SIDEARM_ID);
    // ...except in dev mode, where the whole arsenal is on the table from the
    // first frame — at LEVEL 1, so the ladders still have to be climbed.
    if (dev('startUnlocked')) {
      for (const w of specials) {
        run.unlocked.add(w.id);
        run.wpLevels[w.id] = 1;
      }
    }
    /**
     * THE HEAD START IS SUBJECT TO THE SAME RULE AS THE BOSS BAG. Six weapons
     * have no ladder and play as a flat damage step whatever their level, so
     * handing a playtester one — bought with Chips, at the start of a run they
     * are trying to read — spends a real purchase on a weapon that cannot
     * answer the question. Dev mode keeps the whole arsenal available.
     *
     * The drops need no such filter: a special is unlocked by beating the boss
     * that carries it, and a boss who can be reached is a boss who fights.
     */
    const grantable = DEV.enabled ? specials : specials.filter((w) => hasLadder(w.id));
    const headStart = run.headStart;
    for (const w of shuffled(grantable).slice(0, headStart)) {
      run.unlocked.add(w.id);
      run.wpLevels[w.id] = 1;
      // A head start you have to go and equip is not a head start. It is still
      // bounded by Loadout Mastery, so at low rank the arsenal upgrades hand
      // you an unlocked weapon on the bench rather than a slot you do not own.
      Loadout.autoEquip(run.loadout, w.id);
    }

    // The dev menu's START LV rung, applied to everything the run has — the
    // sidearm included, since it is a weapon with a ladder like any other.
    // Levels only, never unlocks: which weapons you HAVE is what `startUnlocked`
    // decides, and conflating the two would make it impossible to test a ladder
    // on a run where something was deliberately left locked.
    if (DEV.enabled && DEV.startLevel > 1) {
      for (const id of run.unlocked) {
        run.wpLevels[id] = Math.min(FEEL.weaponMaxLevel, DEV.startLevel);
      }
    }

    this.run = run;
    // THE RUN'S WORLD SEED. Printed in the dev HUD and in the crash overlay so
    // any world you can see is a world I can rebuild — see systems/rng.js.
    // `?seed=1234` pins it for reproducing a reported world in a browser.
    this.seed = seedFromLocation();
    this.areaIndex = 0;
    setCrashContext({ seed: this.seed });
    this.world = Terrain.makeWorld(80, GROUND_Y, null, areaRng(this.seed, 0));
    this.cam = { x: 0, y: 0 };
    this.player = {
      x: 80, y: GROUND_Y - PH, vx: 0, vy: 0, facing: 1,
      onGround: true, sliding: false, slideTimer: 0,
      airActions: FEEL.maxAirActions, djPause: 0,
      jumpBuffer: 0, coyote: 0, jumpCut: false,
      flinchTimer: 0, knockbackVx: 0, hitAnim: 0,
    };
    this.bullets = [];
    this.minions = [];
    this.pickups = [];
    this.spawner = Minions.makeSpawner();
    this.boss = null;
    this.ending = null;     // his room winding down after he falls (stepEnding)
    this.arena = null;
    this.warp = null;
    this.beatTrack = null;   // the arena track the room resyncs, while its boss is up
    this.shake = null;
    // Character attributes on the player (Burn, Wet, ...). Run-scoped: nothing
    // about a status survives death, so it lives here and not in save.
    this.status = Attr.makeStatus();
    this.fx = Wpn.makeFx();
    this.deaths = [];
    this.intent = { moveDir: 0, jumpHeld: false, fireHeld: false, fireStart: 0, dropHeld: false };

    /**
     * DEV — THE GRANTED RE-QUIP WINDOW.
     *
     * The real thing, not a bypass: `requipOpen` is the same flag a boss death
     * sets, `canRequip` is untouched, and it shuts on the first arena warp like
     * any other window. Without it the arsenal is unreachable until a boss
     * falls, which is the wrong order for a session testing a weapon against a
     * fight — and it is the answer to re-quipping mid-run, since aborting drops
     * you back here.
     */
    if (dev('requipAtStart')) {
      this.run.requipOpen = true;
      this.run.devRequipPending = true;
    }

    /**
     * DEV — the boss picker's answer, CONSUMED so it cannot linger. A plain
     * START from the title must never be quietly redirected to a boss chosen
     * twenty minutes ago.
     */
    const want = DEV.enabled && DEV.startBoss ? BOSS_BY_ID[DEV.startBoss] : null;
    DEV.startBoss = null;
    this.startArea(want || null);
  }

  /**
   * Begin a fresh scrolling area. Draws the NEXT boss from the bag immediately
   * so the backdrop can foreshadow which arena the door leads to — you should
   * be able to tell Blaze Man is coming because the world ahead is going red.
   */
  startArea(forceBoss = null) {
    this.upcoming = forceBoss || this.nextBoss();
    this.areaTheme = Arena.themeFor(this.upcoming);
    // The ground leans toward the coming boss too, not just the backdrop — an
    // approach to Gale Man should FEEL airy, not merely look it.
    // Keyed on the area's INDEX, not on a generator carried through the run, so
    // area 3 is the same world whether you walked there or jumped straight to it
    // with the dev boss picker.
    this.areaIndex++;
    setCrashContext({ where: `area ${this.areaIndex} -> ${this.upcoming?.id || '?'}` });
    this.world = Terrain.makeWorld(
      80, GROUND_Y, this.upcoming?.id, areaRng(this.seed, this.areaIndex),
    );
    this.cam = { x: 0, y: 0 };
    this.player.x = 80;
    this.player.y = GROUND_Y - PH;
    this.player.vx = 0; this.player.vy = 0;
    this.bullets = [];
    this.minions = [];
    this.pickups = [];
    // Summoned allies and hit sparks belong to the space they were made in.
    // Weapon STATE survives (a drone keeps its clip across a door) — the two
    // are deliberately different: state is the weapon, allies are the room.
    this.run.allies.length = 0;
    this.fx = Wpn.makeFx();
    this.deaths = [];
    this.arena = null;
    this.areaFrame = 0;
    this.music(TRACK.stage(this.upcoming.id));
    Terrain.generate(this.world, 0, this.viewW);
    if (forceBoss && !this.world.climb) this.placeDoorAhead();   // a tower's door is already at its top
  }

  /**
   * DEV — drop the boss door a short walk to the right of the spawn.
   *
   * Deliberately OUTSIDE the door rather than inside the arena: the warp, the
   * fade, and the room building on the far side are all part of what needs
   * testing, and skipping straight to the fight would skip the transition bugs.
   * A few steps is enough to reach it without waiting out a 60-second timer.
   */
  placeDoorAhead() {
    const x = this.player.x + 72;
    // Guarantee solid ground under and around it — the procedural stream may
    // well have put a pit exactly there.
    this.world.groundSpans.push({ x1: x - 48, x2: x + 64 });
    this.world.spikes = this.world.spikes.filter((sp) => sp.x + sp.w < x - 48 || sp.x > x + 64);
    this.world.doors = [{ x, y: GROUND_Y, w: 16, h: 28, alive: true }];
  }

  /**
   * DEV — restart the area at a chosen boss, keeping the run's progress.
   *
   * Weapon levels, EXP and Chips all survive, because the point is to test a
   * fight repeatedly with whatever loadout you are carrying, not to reset.
   */
  devJumpToBoss(def) {
    if (!dev('bossSelect')) return;
    this.startArea(def);
    this.paused = false;
  }

  // ── Warp ────────────────────────────────────────────────────────────
  /**
   * Freeze everything and fade to black; build on the far side of the fade;
   * fade back in and resume. Nothing is ever seen half-constructed.
   *
   * The warp advances on REAL time, not sim time, because the sim is stopped
   * for its duration.
   */
  beginWarp(build, staged = false) {
    if (this.warp) return;
    sfx('warp');
    // The pool is shared and position-based, so puffs left in the old room
    // would reappear at those coordinates in the new one.
    Attr.clearSmoke();
    const W = staged ? Arena.ARENA_WARP : Arena.WARP;
    /**
     * `reveal` is the furniture's alpha and `beam` the boss's arrival, both 0
     * until their stage. A plain warp sets them to 1 and never touches them
     * again, so `draw` reads the same two fields either way and needs no branch
     * on which kind of warp is running.
     */
    // The music leaves at the same rate the picture does.
    fadeOutMusic(W.out * FIXED_DT);
    this.warp = {
      phase: 'out', t: W.out, alpha: 0, build, staged,
      reveal: staged ? 0 : 1, beam: staged ? 0 : 1,
    };
    this.intent.moveDir = 0;
    this.intent.fireHeld = false;
    this.intent.jumpHeld = false;
    this.intent.dropHeld = false;
  }

  stepWarp(delta) {
    const w = this.warp;
    const W = w.staged ? Arena.ARENA_WARP : Arena.WARP;
    const step = delta / FIXED_DT;
    w.t -= step;
    if (w.phase === 'out') {
      w.alpha = Math.min(1, 1 - w.t / W.out);
      if (w.t <= 0) { w.phase = 'hold'; w.t = W.hold; w.alpha = 1; }
    } else if (w.phase === 'hold') {
      w.alpha = 1;
      if (w.t <= 0) {
        w.build();                       // everything loads behind full black
        w.phase = w.staged ? 'bg' : 'in';
        w.t = w.staged ? W.bg : W.in;
      }
    } else if (w.phase === 'bg') {
      // The room itself, and nothing in it yet.
      w.alpha = Math.max(0, w.t / W.bg);
      if (w.t <= 0) { w.phase = 'furn'; w.t = W.furn; w.alpha = 0; }
    } else if (w.phase === 'furn') {
      // What the fight needs, arriving into a room that is already there.
      w.alpha = 0;
      w.reveal = Math.min(1, 1 - w.t / W.furn);
      if (w.t <= 0) { w.phase = 'beam'; w.t = W.beam; w.reveal = 1; }
    } else if (w.phase === 'beam') {
      // And last, who you came for.
      w.beam = Math.min(1, 1 - w.t / W.beam);
      if (w.t <= 0) this.warp = null;    // time resumes
    } else {
      w.alpha = Math.max(0, w.t / W.in);
      if (w.t <= 0) this.warp = null;    // time resumes
    }
  }

  /** Door contact -> the boss's sealed arena. */
  warpToArena(def) {
    this.beginWarp(() => {
      const layer = layerFor(bossLayer(save, def.id, dev('cycleLayers')));
      // A crash inside a fight should say WHICH fight. Boss and layer are the
      // two things that pick which code was running.
      setCrashContext({ where: `arena ${def.id} L${layer}` });
      // The build you walk in with is the build you fight with. Closed here as
      // a backstop only: the window is normally shut at the EXIT DOOR of the
      // previous fight, by the confirmation pop-up. This catches the paths that
      // never touch a door — the dev boss picker, a granted start-of-run window.
      this.run.requipOpen = false;
      this.run.confirmExit = null;
      this.run.pendingLoadout = null;
      this.run.freshWeapon = null;
      this.arena = Arena.makeArena(def, layer, this.viewW, GROUND_Y);
      this.cam = { x: 0, y: 0 };
      this.minions = [];   // nothing follows you in
      this.bullets = [];
      this.pickups = [];
      this.run.allies.length = 0;
      this.fx = Wpn.makeFx();
      this.deaths = [];
      this.world.doors = [];
      this.player.x = 24;
      this.player.y = GROUND_Y - PH;
      this.player.vx = 0; this.player.vy = 0;
      this.spawnBoss(def, layer);
      this.music(TRACK.arena(def.id));
      // Only Volt Man's room is held to its beat, by the owner's call of
      // 17 Oct 2026; every other track just slows and recovers with the game.
      this.beatTrack = def.id === 'volt' ? TRACK.arena(def.id) : null;
    }, true);   // staged: room, then furniture, then the boss beams down
  }

  /**
   * Ask for a track, faded in at the rate the SCREEN is fading in.
   *
   * Called from inside a warp's build step, `this.warp` is still set, so the
   * new track rises exactly as the black lifts: across the boss door's whole
   * three-second arrival (room, furniture, boss beaming down — the owner's
   * call), or the wrap door's short fade.
   *
   * THE ARENA TRACK IS 3.0 SECONDS IN AT THE ROOM'S FIRST BEAT, every visit.
   * It starts on the build step, the arrival runs 180 steps of real time, and
   * the room clock (`arena.t`, which every beat is counted from) starts at 0
   * when the warp releases. `sync` makes the start exact on a slow phone too.
   * So a beat-locked track (Volt Man's) is lined up by placing its first
   * downbeat 3.0s into the file. Anywhere else — a run starting
   * from the title — it takes a second. Read from the warp's own timings so
   * the sound and the picture cannot drift apart.
   */
  music(name) {
    const w = this.warp;
    const W = Arena.ARENA_WARP;
    const steps = !w ? 60 : w.staged ? W.bg + W.furn + W.beam : Arena.WARP.in;
    playMusic(name, { fadeIn: steps * FIXED_DT, fadeOut: 300, sync: true });
  }

  /** Wrap door contact -> out of the arena into a fresh area. */
  warpToNextArea() {
    this.beginWarp(() => this.startArea());
  }

  /**
   * Slow motion, used by the re-quip swipe.
   *
   * The fixed timestep is untouched — we simply bank real milliseconds more
   * slowly, so the sim still advances in whole 1/60s steps and not one line of
   * movement code changes. That is the only way to add slow-mo here without
   * breaking the determinism the whole engine is built around.
   */
  setTimeScale(target, frames) {
    this.tsTarget = target;
    this.tsStep = Math.abs(target - this.timeScale) / Math.max(1, frames);
  }

  // ── Fixed-timestep driver ───────────────────────────────────────────
  update(_time, delta) {
    // The ramp runs on RAW delta, not scaled: the whoosh in and out should take
    // the same wall-clock time however slowly the game itself is running.
    if (this.timeScale !== this.tsTarget) {
      const d = this.tsStep * (delta / FIXED_DT);
      this.timeScale = this.timeScale < this.tsTarget
        ? Math.min(this.tsTarget, this.timeScale + d)
        : Math.max(this.tsTarget, this.timeScale - d);
    }
    // The music runs at the game's speed, ramps included — see setMusicRate.
    setMusicRate(this.timeScale);
    if (this.paused) return;
    // A warp freezes the simulation entirely and advances on real time.
    if (this.warp) { this.stepWarp(delta); this.draw(); return; }
    // THE DEV OVERLAY'S CLOCK. Frozen, the game moves only when STEP asks, one whole step at a
    // time; the picture is still drawn so the loupe and the outlines stay live.
    const dt = DEV.enabled && DEV.debugHud ? this.devTime : null;
    if (dt?.frozen) {
      if (dt.steps > 0) { dt.steps--; this.step(); }
      this.draw();
      return;
    }
    this.acc += delta * this.timeScale * (dt?.scale ?? 1);
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.step();
      this.acc -= FIXED_DT;
      steps++;
      /**
       * A STEP THAT PAUSES THE GAME ENDS THE FRAME. `this.paused` is checked on
       * the way IN to update(), but a step can raise it — the boss-room exit
       * door arms `confirmExit`, sets paused and returns, waiting for an answer.
       *
       * Without this the loop ran step() again immediately, `confirmExit` was
       * now truthy so its own guard fell through, and the warp fired: the door
       * asked "leave the room?" and left at the same time. Answering BACK only
       * cleared `paused`, so the already-started warp then ran and threw the
       * player out of the room they had just chosen to stay in.
       *
       * It needed two steps in one frame, so it never happened at a locked
       * 60fps and always happened at 30 — which is the worst possible shape for
       * a bug to have, because it is invisible on the machine it is written on.
       */
      if (this.paused || this.warp) break;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.acc = 0; // spiral guard
    this.draw();
  }

  step() {
    const r = this.run, p = this.player;
    r.frame++;
    // Which of his pictures is showing, and for how many steps: the art-collision trial tests
    // hits against the picture on screen, so the picture runs on the game's clock.
    const nowClip = playerClip(p);
    if (nowClip !== p.clipName) { p.clipName = nowClip; p.clipT = 0; } else p.clipT++;
    this.shapeCache = new Map();
    /**
     * REBUILT EVERY FRAME, exactly like `arena.push`. Thorn Man's ground cover
     * writes it while the player is standing in overgrowth and never clears it,
     * because a hazard that has to remember to switch itself off is a hazard
     * that will one day forget — and a permanent 28% speed loss carried out of
     * a boss room and into the rest of the run is the kind of bug that reads as
     * "the game feels sluggish now" rather than as anything to do with a floor.
     *
     * LATCHED, THEN CLEARED — and that is the whole fix. `thornHazard` is the
     * only writer and it runs from stepBoss(), ~150 lines BELOW the only
     * reader; this clear then ran at the top of the next frame, before the read
     * again. So the value was destroyed every single frame before anything
     * could use it and THORN_HAZ.slow had never once applied — his layer-1
     * hazard, whose entire designed content is a movement speed drop, did
     * nothing at all.
     *
     * Reading one frame late is imperceptible at 60Hz and keeps the property
     * the comment above is protecting: the hazard still just writes while you
     * stand in it and never has to remember to switch itself off.
     */
    r.coverSlowActive = r.coverSlow ?? 1;
    r.coverSlow = 1;

    // keyboard movement folded into the same intent object touch uses
    const k = this.keys;
    let kb = 0;
    if (k.A.isDown || k.LEFT.isDown) kb = -1;
    if (k.D.isDown || k.RIGHT.isDown) kb = 1;
    const moveDir = kb !== 0 ? kb : this.intent.moveDir;
    // ANY INPUT AT ALL this step. The Granite Form hardens on its absence.
    r.inputActive = moveDir !== 0 || this.intent.jumpHeld || this.intent.fireHeld || k.W.isDown || this.dropHeld();
    r.moveInput = moveDir;

    // DIAGONAL AIM ON A KEYBOARD. The touch pads have had up-left and up-right
    // buttons all along, so `player.diagInput` was reachable on a phone and
    // nowhere else — which meant Simon's Whip's Lv3 diagonal could not be
    // played in a browser or reached by the smoke test at all.
    //
    // W rather than UP, because UP is jump. Only set from the keyboard when a
    // key is actually down, so a touch player's diagonal is never cleared by a
    // keyboard that nobody is touching.
    // W alone is straight up ('u'), like the stick's U: reserved, as the diagonals were, for
    // weapons that will read it.
    if (k.W.isDown) p.diagInput = kb < 0 ? 'ul' : kb > 0 ? 'ur' : 'u';
    else if (kb !== 0) p.diagInput = null;

    const wasOnGround = p.onGround;
    const fallVy = p.vy;
    // HELD by a boss (the Grass boss's vine): last step's grant pins him, the
    // same read-a-step-late rule as `coverSlow` above.
    r.heldActive = r.held || null;
    r.held = null;
    // SWIMMING (the Water boss's tsunami): last step's grant lets a jump start
    // in mid-water, through the same short grace a step off a ledge gets.
    if (r.swim) p.coyote = FEEL.coyoteFrames;
    r.swim = false;
    if (r.heldActive && !p.beam) {
      p.x = r.heldActive.x - 12; p.y = r.heldActive.y - PH / 2;
      p.vx = 0; p.vy = 0; p.knockbackVx = 0; p.sliding = false;
    } else if (p.beam) {
      this.stepBeam();
    } else {
      Phys.stepPlayer(p, this.world, {
        moveDir,
        jumpHeld: this.intent.jumpHeld,
        /**
         * Stun is a stacking slow on movement AND attack speed, so it is
         * applied here and again to the weapon cooldown below.
         *
         * `coverSlow` is Thorn Man's overgrowth dragging at your feet, and it
         * MULTIPLIES rather than replaces: at layer 2 the same tile also applies
         * constrict, and a floor that made you slow but immune to being slowed
         * further would be the one place in his room worth standing. Rebuilt to
         * 1 every frame by the hazard loop, exactly like `arena.push`, so
         * stepping off it is instant and no state can be left behind.
         */
        speedMult: Attr.speedMult(this.status) * (this.run.coverSlowActive ?? 1)
          // The Quake Hammer's walking speed while it swings or charges. Zero
          // is handled as `rooted` below instead, so a rooted player cannot
          // turn round on the spot either.
          * (r.moveScale > 0 ? r.moveScale : 1),
        // "Jumps while in contact with knee-deep water have half the jump
        // strength; midair jumps are only affected by the rain forces." Wading
        // is the cost of standing in Tempest Man's floor water, and it does
        // not follow you into the air.
        jumpMult: this.inWadingWater() ? FEEL.wadeJumpMult : 1,
        // Cliff Edge Mastery: how far below a ledge a grab still reaches,
        // and how long it hangs there first. Rank 0 is near enough to zero.
        cliffGrab: r.cliffGrab,
        cliffStick: r.cliffRank > 0 ? FEEL.cliffStickFrames : 0,
        // Simon's Whip plants you for the length of a lash, the Quake Hammer
        // can too (moveScale 0), and the Gale Vortex trades fall speed for air
        // control. All are asserted by the weapon each frame and cleared in
        // stepEquipped, so an unequipped weapon cannot leave one switched on.
        rooted: r.rootFrames > 0 || r.moveScale === 0,
        fallCap: r.glideFall,
        airControl: r.airControl,
      }, GROUND_Y);
      // Where he stands, for the fliers' no-fly band (laneTarget in systems/minions.js).
      if (p.onGround && !p.sliding) p.standY = p.y;
      if (this.world.climb && !this.arena) {
        Phys.stepClimbCamera(this.cam, p, this.viewW, this.world, VIEW_H);   // a tower: both ways, and up and down
      } else if (!this.arena) {
        this.cam.x = Phys.stepCamera(this.cam, p, this.viewW);
        if (p.x < this.cam.x) p.x = this.cam.x; // never walk off the left edge
      }
    }
    // A landing is an EVENT, not a state — Torrent Cannon vents on it and
    // needs the impact speed, which is gone by the time stepPlayer returns.
    this.landVy = fallVy;
    this.justLanded = !wasOnGround && p.onGround;

    // distance is real rightward progress, used for EXP and stats
    // Distance is a stat only. It grants no EXP — walking right is not progress
    // on its own, you have to kill things and go pick up what they drop.
    r.dist = Math.max(r.dist, (p.x - 80) / 8);

    // HAZARDS. Pits and spikes deal the same massive damage and then beam you
    // out — never an instant kill. A pit's damage lands even inside the
    // protection after a hit, so a knockback into a pit costs both hits; spikes
    // do nothing while he flashes. The rules are Phys.hazardTouch's.
    const box = Phys.hitboxOf(p), hurtBox = Phys.hurtboxOf(p);
    // The Granite Form's statue is immune to spikes.
    const hz = Phys.hazardTouch(p, r.stoneArmor > 0 ? [] : this.world.spikes, r.invuln > 0, VIEW_H + 24);
    if (hz) {
      if (hz.pit) this.hurt(p.x, this.hazardDamage(), true);
      else this.hurt(hz.x + hz.w / 2, this.hazardDamage());
      this.beamOut();
    }

    Arena.stepShake(this.shake);
    this.stepAttributes(box);

    if (this.arena) {
      Arena.stepArena(this.arena);
      /**
       * RESYNC THE FIGHT'S TRACK TO THE ROOM, every half second. The track was
       * 3.0s in when this clock started, so that plus the clock is where it
       * should be; slow motion, a hard pause or a struggling phone can pull
       * the two apart, and this pulls them back. Only in Volt Man's room and
       * only while he is up — `beatTrack` is cleared the moment he dies.
       */
      if (this.beatTrack && this.arena.t % 30 === 0) {
        syncMusicTo(this.beatTrack, ARRIVAL_S + this.arena.t / 60);
      }
      // Phasing platforms are real collision only while they are ON. Republishing
      // the list each frame is what makes a platform vanish from under you the
      // instant it phases out, which is the whole point of the mechanic.
      // Solid props (Tempest Man's floating barrels) join the same list, so
      // standing on one uses the ordinary one-way platform path rather than a
      // second copy of it.
      this.world.platforms = [
        ...this.arena.platforms.filter((pl) => pl.on),
        ...this.arena.hazards.filter((h) => h.solid),
      ];
      this.stepArenaHazards(box);
      // Sealed room: no streaming, no camera, walls hold you in. The beam is
      // exempt — it deliberately travels above the ceiling.
      if (!p.beam) Arena.clampToArena(this.arena, p);
      // The wrap door only exists once the boss is down.
      for (const d of this.world.doors) {
        if (!d.alive) continue;
        const on = Shapes.touch(Shapes.boxSet(box), doorShape(this.arena.boss?.id, d, 'exit'));
        // A door that spawned under the player arms only once they step off it.
        if (!d.armed) { if (!on) d.armed = true; continue; }
        if (on) {
          /**
           * THE EXIT DOOR IS WHERE THE LOADOUT IS COMMITTED.
           *
           * "Remains freely open to adjustments until contact with boss exit
           * door, which generates a pop-up confirming the current loadout."
           * Walking into the door used to warp immediately, which meant the
           * re-quip window ended by surprise — you left the room and found out
           * afterwards that you were done choosing. Now the door ASKS, and the
           * answer is what closes the window.
           *
           * Only while the window is open. Once it is shut the door is a door.
           */
          if (this.run.requipOpen && !this.run.confirmExit) {
            this.run.confirmExit = d;
            this.paused = true;
            return;
          }
          d.alive = false;
          this.warpToNextArea();
          return;
        }
      }
    } else {
      this.areaFrame++;
      Terrain.generate(this.world, this.cam.x, this.viewW);
      Terrain.maybeSpawnDoor(this.world, this.cam.x, this.viewW, this.areaFrame,
        this.run.doorMult);
      Terrain.prune(this.world, this.cam.x);

      // walking into the boss door warps you to its arena
      for (const d of this.world.doors) {
        if (d.alive && Shapes.touch(Shapes.boxSet(box), doorShape(this.upcoming?.id, d, 'boss'))) {
          d.alive = false;
          this.warpToArena(this.upcoming);
          return;
        }
      }
    }

    /**
     * I-FRAMES DO NOT TICK WHILE THE PLAYER IS NOT PLAYING.
     *
     * Two holds. The beam is the obvious one — mercy granted for a hazard must
     * not be spent traveling to where the hazard put you. `graceHeld` is the
     * subtler one: after touchdown the clock stays parked until the first thing
     * the player DOES, or until something damages them anyway. Standing there
     * getting your bearings is not a use of your invulnerability.
     */
    if (r.graceHeld && (moveDir !== 0 || this.intent.jumpHeld
      || this.intent.fireHeld || p.sliding)) r.graceHeld = false;
    if (r.invuln > 0 && !p.beam && !r.graceHeld) r.invuln--;
    if (r.cooldown > 0) r.cooldown--;
    if (p.hitAnim > 0) p.hitAnim--;
    if (r.comboTimer > 0 && --r.comboTimer === 0) r.combo = 1;
    // The hold length has to survive the frame the button comes UP, because
    // that is the frame a tap resolves into a jab rather than a finisher.
    const held = this.intent.fireHeld ? r.fireHeldFrames + 1 : r.fireHeldFrames;
    r.fireHeldFrames = this.intent.fireHeld ? held : 0;

    this.stepEquipped();
    this.stepFireInput(held);
    this.intent.firePressed = false;
    this.intent.fireReleased = false;

    this.stepMinions(hurtBox);
    this.stepPickups(box);
    this.stepBullets();
    this.stepBoss();
    this.stepEnding();
  }

  /**
   * AFTER A BOSS FALLS, HIS ROOM WINDS DOWN BY ITSELF (owner, bug of build
   * 1262): "All hazards regardless of source need to resolve after a bosses
   * defeat ... spawned things despawn, hazards complete their final cycle,
   * projectiles time out". His hazard loop keeps running with `ending` set: it
   * starts nothing new, finishes what is under way, and says true once the room
   * is quiet. Enemy shots already time out on their own `life`.
   * ponytail: a 20 s cap in case a hazard never reports quiet.
   */
  stepEnding() {
    const e = this.ending;
    if (!e) return;
    if (!this.arena || ++e.t > 1200 || this.stepFight(e.b, 'hazard')) this.ending = null;
  }

  /**
   * Advance every equipped weapon, plus the allies and effects they own.
   *
   * Runs AFTER movement so a weapon reads the position the player actually
   * ended the frame at, and before collision so anything it spawns is resolved
   * on the same frame it appeared.
   */
  stepEquipped() {
    const r = this.run;
    const ids = Loadout.equippedIds(r.loadout)
      .filter((id) => Loadout.isEnabled(r.loadout, id));
    // EVERY PER-FRAME GRANT IS CLEARED HERE AND RE-ASSERTED BY WHOEVER GRANTS
    // IT. Otherwise benching the Strike Gauntlet mid-swing would leave its
    // damage reduction switched on for the rest of the run, and the same is
    // true of the Gale Vortex's glide, Simon's Whip's root, the Quake Hammer's
    // slowdown and the Sinister Stare's aggro tax. A weapon that is not running
    // grants nothing, and this is the one line that guarantees it.
    r.meleeArmor = 0;
    r.meleeBoxes = [];   // this step's melee swings, for the Grass boss's cover
    r.bossBoxes = [];    // this step's boss hit areas, for the dev overlay's green outlines
    r.rootFrames = 0;
    r.moveScale = 1;
    r.planted = false;
    r.glideFall = null;
    r.stoneArmor = 0;
    r.jumpBreaks = false;
    r.airControl = 1;
    r.aggroFire = 1;
    r.aggroPause = null;
    Wpn.pruneStates(r.wstate, ids);
    Wpn.coolWeapons(r.wstate);
    const ctx = this.weaponCtx(ids);
    Wpn.stepWeapons(ctx, ids);
    if (this.justLanded) Wpn.notify(ctx, ids, 'land');
    // A jump is an input event, so it lands between sim steps. Banked and
    // spent HERE so a weapon never acts outside the fixed timestep — the same
    // rule the fire button follows.
    if (this.jumpEvent) { this.jumpEvent = false; Wpn.notify(ctx, ids, 'jump'); }
    Wpn.stepFx(this.fx);
    if (this.arena) Attr.douseHot(this.arena.patches, this.fx.sand);
    // Boss deaths outlive `this.boss` by design — the body keeps coming apart
    // after the fight is over, which is the whole point of it.
    const dying = this.deaths.length;
    this.deaths = this.deaths.filter((d) => Death.stepDeath(d));
    // THE WHEEL FOLLOWS THE DEATH, never interrupts it. Opening on the frame
    // the boss died would cut the one animation the fight was building toward;
    // waiting until the body has finished coming apart makes the two read as
    // one sequence rather than as a menu popping over a cutscene.
    // The door out arrives with the wheel, for the same reason — see
    // spawnWrapDoor. Outside the `requipOpen` guard because a door the player
    // cannot leave through would strand the run; the wheel is optional, the
    // exit is not.
    if (dying && !this.deaths.length) {
      // A run that just finished the game ends here rather than opening a door
      // out and a wheel: there is nothing left to walk to and nothing left to
      // carry. See the note at recordBossKill.
      if (this.run.won) { this.endRun(true); return; }
      this.music(TRACK.postFight);
      this.spawnWrapDoor();
      if (this.run.requipOpen) this.scene.get('UI')?.promptRequip();
    }
  }

  /**
   * The one object every weapon behavior reads the world through.
   *
   * Built fresh each frame rather than cached, because half of it (the enemy
   * list, the arena) changes underneath it. Keeping the surface small and
   * explicit is what stops systems/weaponry.js reaching into the scene.
   */
  weaponCtx(ids = null) {
    const r = this.run;
    const scene = this;
    const equipped = ids || Loadout.equippedIds(r.loadout);
    return {
      run: r,
      player: this.player,
      bullets: this.bullets,
      allies: r.allies,
      // Minions and the boss are one list to a weapon: nothing in the ladders
      // distinguishes them except Frost Guard, which checks `isBoss` itself.
      enemies: this.foes(),
      // The art-collision trial: a drawn hit area is tested against the enemy's drawing, 5% big.
      shapeOf: (e) => (e.isBoss || e.def ? this.foeShape(e, Shapes.GENEROUS) : Shapes.boxSet(e)),
      arena: this.arena,
      // Live solid platforms — what Simon's Whip's grapple can catch. The
      // same list physics stands the player on, so a vine can never grab a
      // platform that has phased out from under him.
      platforms: this.world.platforms,
      // The player's own status bag, for a weapon that clears it (Eclipse).
      statusBag: this.status,
      floorY: GROUND_Y,
      camY: this.cam.y,   // how far a climb has raised the view; 0 everywhere else
      viewW: this.viewW,
      landVy: this.landVy || 0,
      equipped,
      fx: this.fx,
      levelOf: (id) => r.wpLevels[id] || 1,
      spawn: (spec) => this.spawnPlayerShot(spec),
      // `weaponId` is set by weaponry.js before each weapon runs, so every
      // hit a weapon lands says what element it was — a boss's weakness death
      // reads the last one (bossDeath.js).
      hitEnemy(e, dmg, opts) {
        return scene.hitEnemy(e, dmg,
          { element: this.weaponId ? elementOf(this.weaponId) : undefined, ...opts });
      },
      overGround: (x) => Phys.isOverGround(this.world, x),
      // Floor under x and no spike bed within 2px of it at the height of
      // `feet` — where a lunge or a roll has to stop short (bug, build 1210).
      safeGround: (x, feet) => Phys.isOverGround(this.world, x)
        && !this.world.spikes.some((s) => x >= s.x - 2 && x <= s.x + s.w + 2
          && feet >= s.y - 2 && feet <= s.y + s.h + 2),
      shake: (mag, dur) => { this.shake = { mag, dur, t: dur }; },
      puff: (spec) => Wpn.puff(this.fx, spec),
      // `cx` is the source's center and `outline` its outline length (see surfacePatch).
      patch: (id, cx, outline, surfaceY, frames) => {
        if (!this.arena) return;
        // `source: 'player'` is what makes you immune to your own Hot — see
        // patchAt() in systems/attributes.js.
        Attr.addPatch(this.arena.patches,
          Attr.surfacePatch(id, cx, outline, surfaceY, frames, 'player'));
      },
      sfx: (name, opts) => sfx(name, opts),
      // Lifesteal. Capped at the same ceiling an E-Tank respects, so no weapon
      // can quietly raise the health bar past what the upgrades bought.
      heal: (amount) => {
        r.hp = Math.min(FEEL.hpMax + r.hpBonus + (r.runHpBonus || 0), r.hp + amount);
      },
    };
  }

  /**
   * Damage an enemy from a player weapon, wherever the hit came from.
   *
   * One entry point because minions and bosses die differently but everything
   * that hits them cares about neither — and because `lastDamaged` (which the
   * Swarm Caller's allies prioritize) has to be stamped on every path, not just
   * the projectile one.
   */
  /**
   * Everything a player weapon can hit: minions, the boss, then any live seed
   * pods in the Grass boss's room. The boss comes before the pods, because a
   * weapon that looks for "the boss" takes the first thing marked as one.
   */
  // ── THE ART-COLLISION TRIAL (systems/shapes.js) ─────────────────────────
  /** His body for anything that would hurt him: the picture showing, 5% small. Movement keeps its own box. */
  playerHurt() {
    const p = this.player;
    const box = { x: p.x, y: p.y + (p.sliding ? PH / 2 : 0), w: 24, h: p.sliding ? PH / 2 : PH };
    return Shapes.artRects('player', Shapes.frameAt('player', p.clipName, p.clipT || 0), { box, facing: p.facing }, Shapes.KIND)
      ?? Shapes.boxSet(Phys.hurtboxOf(p));
  }

  /** An enemy's body: its picture this step if it has one, else the box it is drawn as. Kept for the step. */
  foeShape(e, k) {
    const key = k > 1 ? 'big' : 'small';
    let both = this.shapeCache?.get(e);
    if (!both) { both = {}; this.shapeCache?.set(e, both); }
    if (both[key]) return both[key];
    let rects = null;
    if (e.isBoss) {
      const sheet = bossSheet(e.id);
      const cell = sheet ? cellAt(clipOf(sheet, e.clip || 'idle'), e.clip ? bossStep(e) : e.anim, true) : -1;
      if (cell >= 0) rects = Shapes.artRects(sheet, cell, { pivot: { x: e.x + e.w / 2, y: e.y + e.h }, facing: e.facing ?? -1 }, k);
    } else if (e.def) {
      const clip = e.def.kind === 'ground' ? 'walk' : 'fly';
      rects = Shapes.artRects(e.id, Shapes.frameAt(e.id, clip, e.anim), { box: e, facing: Math.sign(e.vx) || 1 }, k);
    }
    return (both[key] = rects ?? Shapes.boxSet(e));
  }

  /** A shot: its drawing if it has one, else the disc it is drawn as. `k` is the favor. */
  shotShape(b, k) {
    const key = `shot:${b.weapon}`;
    b.born ??= this.run.frame;
    const f = Shapes.frameAt(key, 'fly', this.run.frame - b.born);
    const box = { x: b.x - b.radius, y: b.y - b.radius, w: b.radius * 2, h: b.radius * 2 };
    return (f >= 0 && Shapes.artRects(key, f, { box, facing: Math.sign(b.vx) || 1 }, k)) || Shapes.discRects(b.x, b.y, b.radius, k);
  }

  /** A pickup's drawing, 5% big, against the box he walks with. */
  pickupTouch(box, p) {
    const key = `pickup:${Pickups.pickupLook(p)}`;
    const rects = Shapes.artRects(key, Shapes.frameAt(key, 'idle', p.anim), { box: p }, Shapes.GENEROUS) ?? Shapes.boxSet(p);
    return Shapes.touch(Shapes.boxSet(box), rects);
  }

  foes() {
    const list = this.boss ? [...this.minions, this.boss] : [...this.minions];
    for (const pd of this.arena?.pods || []) {
      if (pd.hp <= 0 || pd.state !== 'grow') continue;
      list.push(pd);
      for (const q of pd.pts || []) if (q.foe) list.push(q.foe);   // its vine, segment by segment
    }
    return list;
  }

  hitEnemy(e, dmg, opts = {}) {
    if (!e || e.hp <= 0) return;
    // A seed-pod vine segment is never hurt: the hit makes the vine recede.
    if (e.vineOf) { e.vineOf.vineHit = opts.element || 'hit'; return; }
    e.hp -= dmg;
    // What the hit was made of, for a weakness death (bossDeath.js). A hit
    // with no element leaves the last one alone.
    if (opts.element) e.lastHitElement = opts.element;
    if (e.isBoss && opts.element && BOSS_FLINCH[e.id] === opts.element) e.flinch = FEEL.bossFlinchSteps;
    this.run.lastDamaged = e;
    // A BOSS IS NEVER MOVED BY A HIT. Its position is driven by a state machine
    // that patrols to arena bounds and perches on platforms; shoving it would
    // desync that from what it thinks it is doing. Flinch and knockback are
    // basic hitbox interaction everywhere else, and this is the one exception.
    if (!e.isBoss) {
      if (opts.knockback) {
        const dir = Math.sign((e.x + e.w / 2) - (opts.from ?? this.player.x + 12)) || 1;
        e.kbVx = dir * opts.knockback;
      }
      if (opts.launch) e.vy = -opts.launch;
    }
    if (opts.stun) {
      Attr.applyStatus(e.status || (e.status = {}), 'stun', opts.stun,
        { step: FEEL.stunEnemyStep });
    }
    if (e.hp <= 0) {
      if (e === this.boss) this.killBoss();
      else if (!e.isPod) this.killMinion(e);   // a pod's death is its hazard's
    }
  }

  /**
   * How much of the aimed weapon's cooldown is still to run, 0 (ready) to 1,
   * for the fire pad. The generic path's wait is `run.cooldown`; a runtime's
   * is its `cool`. Neither records where it started, so the start is the
   * highest value seen since it was last ready.
   */
  fireCooldown() {
    const r = this.run, id = r.activeWeapon;
    const beh = Wpn.hasRuntime(id) ? Wpn.RUNTIME[id] : null;
    const left = beh?.fire ? (r.wstate[id]?.cool || 0) : r.cooldown;
    if (left <= 0 || id !== this.cdId) { this.cdId = id; this.cdPeak = left; }
    this.cdPeak = Math.max(this.cdPeak, left);
    return left > 0 ? left / this.cdPeak : 0;
  }

  /** A projectile owned by the player. Player shots use the generous pad. */
  spawnPlayerShot(spec) {
    this.bullets.push({
      vy: 0, life: 180, charged: false, enemy: false, ...spec,
    });
  }

  // ── Weapons ─────────────────────────────────────────────────────────
  /**
   * Route the fire button to whatever is holding it.
   *
   * Three shapes, and which one applies is a property of the weapon:
   *
   *   generic     no runtime yet — auto-repeat on its own cooldown, plus a
   *               charged shot on release. The placeholder path, and still what
   *               the sidearm and eleven specials use.
   *   repeat      a runtime that fires while held (Blaze Wheel, Volt Spark).
   *               It paces itself; this just keeps offering.
   *   longPress   a runtime with two moves on one button (Strike Gauntlet). The heavy move fires the INSTANT the hold
   *               crosses 0.4s rather than waiting for release, because making
   *               the player release to commit adds latency to the move that
   *               can least afford it. Releasing before then gives the tap.
   */
  stepFireInput(held) {
    const r = this.run;
    if (this.intent.firePressed) r.fireConsumed = false;
    // THE SHOT BUFFER (owner, bug of build 1292): a press keeps for FEEL.fireBufferSteps, so a
    // tap shorter than a step, or one made while the weapon is still cooling, fires the moment
    // it can. Only for the plain fire-while-held weapons; a charge or a long press has its own say.
    r.fireBuffer = this.intent.firePressed ? FEEL.fireBufferSteps : Math.max(0, (r.fireBuffer || 0) - 1);
    const wants = this.intent.fireHeld || r.fireBuffer > 0;
    if (r.heldActive) return;   // held by a vine: "unable to act"

    const id = r.activeWeapon;
    const beh = Wpn.hasRuntime(id) ? Wpn.RUNTIME[id] : null;

    if (!beh?.fire) {
      if (wants && r.cooldown === 0) { this.fire(false); if (r.cooldown > 0) r.fireBuffer = 0; }
      if (this.intent.fireReleased) this.releaseFire();
      return;
    }

    const ctx = this.weaponCtx();
    // CHARGE-AND-RELEASE (Quake Hammer): the weapon is told every step the
    // button is down, and the release arrives as the press, with how long it
    // was held. Tap or charge is the weapon's decision.
    if (beh.chargeRelease) {
      if (this.intent.fireHeld) Wpn.holdActive(ctx, id, held);
      if (this.intent.fireReleased) Wpn.fireActive(ctx, id, held);
      return;
    }
    if (!beh.longPress) {
      if (wants && Wpn.fireActive(ctx, id, Math.max(1, held))) r.fireBuffer = 0;
      return;
    }
    // A weapon may declare its OWN hold length (none does today; the Quake
    // Hammer used to, before it became a charge-and-release weapon above);
    // everything else takes the shared 0.4s.
    const holdFor = beh.holdFrames
      ? beh.holdFrames(r.wpLevels[id] || 1)
      : Wpn.LONG_PRESS_FRAMES;
    if (this.intent.fireHeld && held >= holdFor && !r.fireConsumed) {
      if (Wpn.fireActive(ctx, id, held)) r.fireConsumed = true;
    } else if (this.intent.fireReleased && !r.fireConsumed) {
      Wpn.fireActive(ctx, id, held);
      r.fireConsumed = true;
    }
  }

  fire(charged) {
    const r = this.run, p = this.player;
    if (r.cooldown > 0) return;
    const w = weaponOf(r.activeWeapon);
    // No weapon equipped: the player is a bare silhouette and fires nothing.
    if (w === NULL_WEAPON || w.projectiles < 1) return;
    const lv = r.wpLevels[w.id] || 1;
    sfx(charged ? 'shootBig' : 'shoot');
    let dmg = damageAtLevel(w, lv) * r.dmgMult;
    let rad = w.radius * r.bulletSizeMult;
    if (charged) { dmg *= FEEL.chargedDamageMult; rad *= FEEL.chargedSizeMult; }

    const ox = p.facing > 0 ? p.x + 20 : p.x + 4;
    const oy = p.y + PH / 2;

    // DUPLICATOR: each rank adds one echo of the whole volley, stacked
    // perpendicular to travel. Spacing comes from the shape's ACTUAL drawn
    // half-height rather than a constant, because the 18 placeholder shapes
    // range from a thin 0.35r bar to a 1.6r orbiting ring — and radius itself
    // moves with Payload Frame and with charged shots.
    const gap = projectileHalfHeight(w.shape, rad) * 2 + 1;

    for (let v = 0; v <= r.extraShots; v++) {
      const tier = Math.ceil(v / 2);
      const dy = (v % 2 === 1 ? -1 : 1) * tier * gap;
      for (let i = 0; i < w.projectiles; i++) {
        const spread = w.projectiles > 1 ? (i - (w.projectiles - 1) / 2) * 0.5 : 0;
        this.bullets.push({
          x: ox, y: oy + dy,
          vx: w.speed * r.projSpeedMult * p.facing,
          vy: spread,
          radius: rad, damage: dmg, color: w.color, shape: w.shape,
          weapon: w.id, // resolves art as 'shot:<weaponId>' once it exists
          life: 180, charged, enemy: false,
        });
      }
    }
    // Stun cuts attack speed as well as movement, so it stretches the cooldown
    // by the same factor it shrinks the walk by.
    /**
     * Stun stretches the cooldown as well as movement — but the cooldown is
     * computed ONCE, here, from the stun in effect at the instant you fired.
     * That means a long one outlives the status that caused it, so it is capped
     * at a multiple of the weapon's own rhythm. Without this a heavily stunned
     * shot could bank a cooldown measured in minutes and the fire button simply
     * never came back.
     */
    const slowed = w.cooldown * r.cdMult / Attr.speedMult(this.status);
    r.cooldown = Math.max(1, Math.round(Math.min(slowed, w.cooldown * r.cdMult * 4)));
  }

  /**
   * Is the player standing in water deep enough to wade in?
   *
   * Grounded only, deliberately: the tracker is explicit that "midair jumps are
   * only affected by the rain forces", so the question is "are my boots in it",
   * not "am I overlapping it". Lava is excluded — that is a hazard to be
   * escaped, not terrain to slog through.
   */
  inWadingWater() {
    const q = this.arena?.liquid;
    if (!q || q.kind !== 'water' || q.h <= 0.5) return false;
    const p = this.player;
    return p.onGround && p.y + PH > this.arena.floorY - q.h;
  }

  /**
   * Collision box for a shot. Player shots get a slightly GENEROUS box so hits
   * connect when they look close; enemy shots get a stingy one, inverted for the
   * same reason. Both pads are declared in feel.js.
   */
  bulletBox(b) {
    const r = b.radius + (b.enemy ? FEEL.enemyBulletPad : FEEL.playerBulletPad);
    return { x: b.x - r, y: b.y - r, w: r * 2, h: r * 2 };
  }

  releaseFire() {
    const held = performance.now() - this.intent.fireStart;
    if (held >= FEEL.chargeFullMs) this.fire(true);
  }

  /**
   * Character attributes on the player, plus contact with terrain attributes.
   *
   * Burn damage does NOT go through hurt(): the tracker is explicit that it has
   * no flinch and no knockback, and routing it through the hit path would give
   * it both, plus i-frames that would then block real hits. Hot is the opposite
   * — it IS a hit, so it uses hurt() and gets the full reaction.
   */
  stepAttributes(box) {
    const r = this.run;
    /**
     * ONE AGING PASS FOR THE WHOLE ROOM, here rather than per actor, because
     * the pool is shared: aging it inside each emitter would age it once per
     * burning actor and the trail would thin out faster the more things were
     * on fire.
     */
    Attr.stepSmoke();
    Attr.trailSmoke(this.status, this.player.x + this.player.w * 0.5,
      this.player.y + this.player.h * 0.6);
    for (const e of this.minions) {
      if (e.hp > 0 && e.status) Attr.trailSmoke(e.status, e.x + e.w * 0.5, e.y + e.h * 0.6);
    }
    const b = this.boss;
    if (b && b.hp > 0) Attr.trailSmoke(b.status, b.x + b.w * 0.5, b.y + b.h * 0.6);
    const dot = Attr.stepStatus(this.status);
    if (dot > 0) {
      // ENV. SHIELD: smaller, and from rank 1 it never takes the last point.
      r.hp -= Attr.dotDamage(r, dot);
      if (dev('hpFloor')) r.hp = Math.max(1, r.hp);
      // `this.gameOver()` — which has never existed — used to be called here.
      // Burning to death threw a TypeError inside step(), so the one way an
      // elemental attribute can finish you took the crash overlay instead of
      // the results screen. Burn is live on Blaze Man and the Blaze Wheel, so
      // this was reachable in ordinary play. Found by `npm run sim` on its very
      // first simulated fight; tests/scenes.test.js now refuses to let it — or
      // anything like it — back.
      if (r.hp <= 0) return this.die();
    }

    if (!this.arena) return;

    // Hot ground. The tick keeps it from firing every frame while you stand in
    // it; the remaining fraction scales the damage down as it cools.
    const hot = Attr.patchAt(this.arena.patches, box, 'player');
    if (hot && hot.tick === 0 && r.invuln === 0) {
      hot.tick = FEEL.hotTickFrames;
      const frac = Attr.patchFrac(hot);
      this.hurt(box.x + box.w / 2, Math.max(1, Math.round(FEEL.hotDamage * frac)));
      Attr.applyStatus(this.status, 'burn', Math.round(FEEL.burnFrames * frac));
    }

    // Standing in lava is Hot by another name; water is only a current.
    const q = this.arena.liquid;
    if (q && q.kind === 'lava' && q.h > 0.5 && box.y + box.h > this.arena.floorY - q.h) {
      if (r.invuln === 0) {
        this.hurt(box.x + box.w / 2, this.hazardDamage());
        Attr.applyStatus(this.status, 'burn', FEEL.burnFrames);
      }
    }

    // A steady environmental push (rain, current). Applied to position rather
    // than velocity so it is a force you lean against, not something that
    // accumulates into a slide.
    const push = this.arena.push;
    if (push && (push.x || push.y)) {
      this.player.x += push.x;
      this.player.y += push.y;
    }
  }

  /**
   * ARENA HAZARD ENTITIES — the physical objects a hazard loop puts in a room.
   *
   * One list and one contract, because four bosses now need loose objects and
   * writing a bespoke loop per boss is how they end up disagreeing about what a
   * hit is worth. The hazard loop in systems/bossFights.js owns where each one
   * goes and how it moves; this owns what happens when the player meets it.
   *
   * Fields, all optional except x/y/w/h and kind:
   *
   *   damage         a real hit on contact — flinch, knockback, i-frames
   *   burn / stun    an attribute applied with that hit, in frames
   *   crumbles       dies on the first surface it touches, leaving `leaves`
   *   solid          the player can stand on it (it joins world.platforms)
   *   hp             shootable; player fire chips it and destroys it at zero
   *   popsOnBall     dies on contact with the drain's spike ball
   *   ttl            despawns after this many frames whatever else happens
   *
   * Motion is NOT here. A rock falls, a barrel floats and a training bag swings
   * on a rail — those are the hazards' designs, not a shared rule.
   */
  stepArenaHazards(box) {
    const a = this.arena;
    const ball = a.drain?.ball;

    for (let i = a.hazards.length - 1; i >= 0; i--) {
      const h = a.hazards[i];
      if (h.ttl !== undefined && --h.ttl <= 0) { a.hazards.splice(i, 1); continue; }

      const touching = box.x < h.x + h.w && box.x + box.w > h.x
        && box.y < h.y + h.h && box.y + box.h > h.y;
      // A solid prop is footing, not a hit: you are meant to stand on a barrel.
      if (touching && h.damage && this.run.invuln === 0) {
        this.hurt(h.x + h.w / 2, h.damage);
        if (h.burn) Attr.applyStatus(this.status, 'burn', h.burn);
        if (h.stun) {
          Attr.applyStatus(this.status, 'stun', h.stun, { step: FEEL.stunPlayerStep });
        }
        if (h.diesOnHit) { a.hazards.splice(i, 1); continue; }
      }

      // "Barrels break open and despawn on contact with the spike ball" — and
      // at layer 2 the floating spike balls do the same, which is the only
      // thing keeping the room from filling up with them.
      if (h.popsOnBall && ball
        && h.x < ball.x + ball.r && h.x + h.w > ball.x - ball.r
        && h.y < ball.y + ball.r && h.y + h.h > ball.y - ball.r) {
        a.hazards.splice(i, 1);
        sfx('enemyDie', { pitch: 0.7 });
        continue;
      }

      if (h.crumbles) {
        // Crumble on the first surface it meets.
        let landed = h.y + h.h >= a.floorY ? a.floorY : null;
        for (const pl of a.platforms) {
          if (!pl.on) continue;
          if (h.x + h.w > pl.x && h.x < pl.x + pl.w
            && h.y + h.h >= pl.y && h.y + h.h <= pl.y + pl.h + (h.vy || 0) + 1) {
            landed = pl.y;
            if (h.leaves === 'hot') pl.hot = FEEL.hotLingerFrames;
            break;
          }
        }
        if (landed !== null) {
          // A rock leaves a scorch as long as its outline — see surfacePatch.
          if (h.leaves) {
            Attr.addPatch(a.patches,
              Attr.surfacePatch(h.leaves, h.x + h.w / 2, Attr.boxOutline(h.w, h.h), landed, FEEL.hotLingerFrames));
          }
          a.hazards.splice(i, 1);
        }
      }
    }

    // Shootable props. Kept out of the bullet loop because a barrel is scenery
    // rather than an enemy: destroying one scores nothing and drops nothing,
    // and routing it through hitEnemy would give it a combo and an EXP roll.
    for (const b of this.bullets) {
      if (b.enemy || b.life <= 0) continue;
      const bb = this.bulletBox(b);
      for (let i = a.hazards.length - 1; i >= 0; i--) {
        const h = a.hazards[i];
        /**
         * A PSYCHIC HIT LIFTS A TRAINING BAG — "if damaged by psychic type gain
         * a purple outline, slowly rise in the air, then slam the boss".
         *
         * ELEMENT, NOT WEAPON ID. Asking for `psi_orb` by name would be a rule
         * about one weapon; asking for the element is a rule about a KIND, so
         * anything psychic the game gains later works here with no edit. It
         * reads through `elementOf`, which takes the answer from the boss the
         * weapon came from rather than storing a second copy on the weapon.
         *
         * Only psychic registers. An ordinary shot passes straight through, so
         * two bags swinging across the room never turn this fight into waiting
         * for a gap in your own line of fire.
         */
        if (h.psiTarget && h.mode === 'swing') {
          if (elementOf(b.weapon) !== 'Psychic' || !Phys.overlaps(bb, h)) continue;
          b.life = -1;
          h.mode = 'psi';
          h.outline = 0x9C4AFF;
          sfx('charge', { pitch: 1.1 });
          break;
        }
        if (h.hp === undefined) continue;
        if (!Phys.overlaps(bb, h)) continue;
        b.life = -1;
        if ((h.hp -= b.damage) <= 0) { a.hazards.splice(i, 1); sfx('enemyDie', { pitch: 0.8 }); }
        break;
      }
    }
  }

  /**
   * The top of whatever a rolling thing at world-x `wx` would rest on, given
   * that its underside is currently at `y`. Null when there is nothing under it.
   *
   * Deliberately the SAME two surfaces the player stands on — live platforms and
   * ground spans — so a fireball that rolls off a ledge falls exactly where the
   * player would, and a platform that phases out drops both of them. A weapon
   * that used its own idea of the floor would be a second physics model, and the
   * two would drift the first time either was tuned.
   *
   * `slop` allows a shallow step down (platform to ground) to be taken as a roll
   * rather than as a fall, which is what keeps a roller from stuttering into the
   * air at every seam.
   */
  supportY(wx, y, slop = 6) {
    let best = null;
    for (const pl of this.world.platforms) {
      if (wx < pl.x || wx > pl.x + pl.w) continue;
      if (y > pl.y + slop) continue;                 // already past it
      if (best == null || pl.y < best) best = pl.y;
    }
    const floor = this.arena ? this.arena.floorY : GROUND_Y;
    // In a sealed arena the floor runs wall to wall; in the stream it exists
    // only where a span does, and the gaps between spans are the pits.
    const solid = this.arena || Phys.isOverGround(this.world, wx);
    if (solid && y <= floor + slop && (best == null || floor < best)) best = floor;
    return best != null && y >= best ? best : null;
  }

  stepBullets() {
    const r = this.run;
    const pcx = this.player.x + 12, pcy = this.player.y + PH / 2;
    const spawned = [];
    // Built ONCE. Seeking and splitting both need the enemy list, and building
    // a fresh context per bullet per frame was allocating a closure-heavy
    // object dozens of times a frame for two lookups.
    let seekCtx = null;
    const enemyCtx = () => (seekCtx || (seekCtx = this.weaponCtx()));

    for (const b of this.bullets) {
      // Mild auto-aim: steer the velocity toward the player rather than
      // snapping to them, so a homing shot can still be out-maneuvered.
      if (b.homing) {
        const dx = pcx - b.x, dy = pcy - b.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = Math.hypot(b.vx, b.vy) || 1;
        b.vx += (dx / d) * sp * b.homing;
        b.vy += (dy / d) * sp * b.homing;
        const ns = Math.hypot(b.vx, b.vy) || 1;
        b.vx = (b.vx / ns) * sp;
        b.vy = (b.vy / ns) * sp;
      }
      // PLAYER-SIDE seeking, aimed at an enemy rather than at the player. Same
      // steer-don't-snap shape as `homing` above, but it also carries the
      // acceleration the Nullfire Drone's ladder asks for at Lv6 and Lv10.
      if (b.seek) {
        /**
         * A DEAD TARGET NORMALLY MEANS PICK ANOTHER — except where the rung
         * forbids it. The Nullfire Drone's Lv6 fragments "can not change target
         * mid flight", so a locked shot whose target died simply stops steering
         * and carries on where it was pointed.
         */
        if (b.seek.hp <= 0) {
          b.seek = b.seekLock ? null : Wpn.nearestEnemy(enemyCtx(), b.x, b.y);
        }
        if (b.seek) {
          const c = Wpn.centerOf(b.seek);
          const dx = c.x - b.x, dy = c.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = Math.hypot(b.vx, b.vy) || 1;
          b.vx += (dx / d) * sp * (b.seekTurn || 0.05);
          b.vy += (dy / d) * sp * (b.seekTurn || 0.05);
          const ns = Math.hypot(b.vx, b.vy) || 1;
          b.vx = (b.vx / ns) * sp;
          b.vy = (b.vy / ns) * sp;
        }
      }
      if (b.accel && b.accel !== 1) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const cap = b.maxSpeed || 8;
        const next = Math.min(cap, sp * b.accel);
        b.vx = (b.vx / sp) * next;
        b.vy = (b.vy / sp) * next;
      }
      // A ground-hugging wave (Torrent's tidal) rides whatever surface is under
      // it — the floor, a platform — and pours off the end and falls when that
      // surface runs out (owner, 22 Nov 2026: "Pour off and fall"). Its y sits
      // 5 above the surface, which is where drawTidal draws its foot.
      if (b.hugsFloor) {
        const under = this.supportY(b.x, b.y + 5);
        if (under != null) { b.y = under - 5; b.vy = 0; } else b.vy = Math.min(6, b.vy + 0.3);
      }

      // Ballistic shots: gravity, a bounce off the floor, and a climb up the
      // sealed walls. Blaze Man's fireballs are the reason all three exist —
      // "bouncing fireballs that climb up walls and leave hot trails".
      if (b.gravity) b.vy += b.gravity;
      b.x += b.vx; b.y += b.vy; b.life--;

      // BLAZE WHEEL's lob converting to a roll. The arc ends the first time it
      // touches the floor; from there it is a ground weapon that spends a
      // distance budget laying Hot behind it. `drag` below 1 is the Lv3 "rapid
      // deceleration"; above 1 is the Lv10 acceleration. Distance, not time, is
      // what the ladder scales, so the budget is in pixels.
      if (b.roll) {
        const land = this.supportY(b.x, b.y + b.radius);
        if (!b.rolling && land != null) {
          b.rolling = true;
          b.y = land - b.radius;
          b.rollG = b.rollG ?? b.gravity ?? 0.16; // kept, so it can fall again
          b.vy = 0; b.gravity = 0;
          b.vx = Math.sign(b.vx || 1) * b.roll.speed;
          // "High Fireball contact damage, LOW rolling contact damage." The
          // wheel you catch in the air is the dangerous one; the burning trail
          // is area denial. Applied once, on the transition, so a long roll
          // does not keep shedding damage.
          if (b.rollDmgMult) b.damage *= b.rollDmgMult;
          if (b.roll.left <= 0) b.life = -1;      // Lv1: lands and stops dead
        }
        if (b.rolling) {
          // "AFFECTED BY PITS AND PLATFORMS". The roller reads the surface
          // under its new position every step rather than riding a global floor
          // line, so it rolls off a ledge into a pit, rolls along a platform and
          // drops off the end of it, and steps down onto the ground below.
          // Without this a fireball would roll across thin air over a pit, which
          // is the one thing a ground weapon must never do.
          const under = this.supportY(b.x, b.y + b.radius);
          if (under == null) {
            b.rolling = false;                    // ran out of floor: fall
            b.gravity = b.rollG;
          } else {
            b.y = under - b.radius;
            b.roll.left -= Math.abs(b.vx);
            b.vx = Math.max(-6, Math.min(6, b.vx * b.roll.drag));
            if (b.hot && this.arena) {
              Attr.addPatch(this.arena.patches,
                Attr.surfacePatch('hot', b.x, Attr.ballOutline(b.radius), under, b.hot, 'player'));
            }
            if (b.roll.left <= 0 || Math.abs(b.vx) < 0.15) b.life = -1;
          }
        }
      }

      if (b.bounce || b.crawls) {
        const floor = this.arena ? this.arena.floorY : GROUND_Y;
        if (b.y + b.radius >= floor) {
          b.y = floor - b.radius;
          if (b.hot && this.arena) {
            // The trail is as long as the fireball's outline (see surfacePatch).
            Attr.addPatch(this.arena.patches,
              Attr.surfacePatch('hot', b.x, Attr.ballOutline(b.radius), floor, b.hot));
          }
          if (b.crawls) {
            // Tempest Man's water keeps traveling along the floor until it
            // reaches a drain, rather than stopping where it lands.
            b.vy = 0; b.gravity = 0;
            const d = this.arena?.drain;
            if (d && b.x > d.x && b.x < d.x + d.w) b.life = -1;
          } else {
            b.vy = -Math.abs(b.vy) * b.bounce;
            if (Math.abs(b.vy) < 0.6) b.vy = -0.6;   // never settle into a crawl
          }
        }
      }
      if (b.climbs && this.arena) {
        // At a wall the fireball turns and runs UP it instead of dying.
        if (b.x - b.radius <= this.arena.x0) { b.x = this.arena.x0 + b.radius; b.vx = 0; b.vy = -1.6; b.gravity = 0.02; }
        if (b.x + b.radius >= this.arena.x1) { b.x = this.arena.x1 - b.radius; b.vx = 0; b.vy = -1.6; b.gravity = 0.02; }
      }

      /**
       * DISTANCE FALLOFF. Volt Man's bolts weaken with TOTAL TRAVEL DISTANCE,
       * not per bounce: "damage and size and stun duration decrease with total
       * travel distance". Those are different rules and they play differently —
       * per-bounce means a bolt crossing an empty room stays lethal forever and
       * a bolt in a corner dies instantly, which is backwards. Distance makes
       * range the thing you read.
       *
       * Recomputed from the ORIGINALS every frame rather than multiplied down,
       * so it cannot compound with the ricochet loss below or drift as the
       * frame rate banks steps.
       */
      if (b.fadeDist) {
        b.traveled = (b.traveled || 0) + Math.hypot(b.vx, b.vy);
        const k = Math.pow(b.fadeK, b.traveled / b.fadeDist);
        b.damage = Math.max(0.5, b.dmg0 * k);
        // Layer 3 keeps its size: "bolts no longer lose size on bounce, only
        // reduce in damage delt". Same switch, since size and damage are the
        // two halves of the same falloff.
        if (b.fadeSize) b.radius = Math.max(1.5, b.rad0 * Math.max(0.5, k));
        if (b.stun0) b.stun = Math.round(b.stun0 * Math.max(0.25, k));
      }

      // ZIGZAG. Volt Man's bolts do not travel in a line — they kink by a fixed
      // angle on an alternating beat, which is what makes their path readable
      // as a lightning bolt rather than as a slow projectile.
      if (b.zigzag && --b.zigT <= 0) {
        b.zigT = b.zigzag;
        b.zigSign = -(b.zigSign || 1);
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const th = Math.atan2(b.vy, b.vx) + b.zigSign * (b.zigAngle || 0.7);
        b.vx = Math.cos(th) * sp;
        b.vy = Math.sin(th) * sp;
      }

      // RICOCHET off every sealed surface, losing damage each time. `ricochet`
      // is a bounce BUDGET, so a bolt's reach is a count rather than a timer
      // and the tracker's "longer bounce life" at layer 2 is one number.
      if (b.ricochet) {
        const a = this.arena;
        // A SEALED ROOM HAS FOUR SURFACES; THE STREAM HAS TWO. Outside an arena
        // there are no side walls to bounce off — the world is endless — so a
        // ricochet weapon there rebounds off the ground and the top of the
        // screen only. Without this the Alloy Blade would be a weapon that
        // silently stopped ricocheting everywhere except a boss room.
        const x0 = a ? a.x0 : -Infinity;
        const x1 = a ? a.x1 : Infinity;
        const ceil = a ? a.ceilY : 0;
        const floor = a ? a.floorY : GROUND_Y;
        let bounced = 0;
        if (b.x - b.radius <= x0) { b.x = x0 + b.radius; b.vx = Math.abs(b.vx); bounced++; }
        if (b.x + b.radius >= x1) { b.x = x1 - b.radius; b.vx = -Math.abs(b.vx); bounced++; }
        if (b.y - b.radius <= ceil) { b.y = ceil + b.radius; b.vy = Math.abs(b.vy); bounced++; }
        if (b.y + b.radius >= floor) {
          b.y = floor - b.radius; b.vy = -Math.abs(b.vy); bounced++;
        }
        if (bounced) {
          b.damage *= b.bounceDmg ?? 0.75;
          if (b.bounceShrink) b.radius = Math.max(1.5, b.radius * b.bounceShrink);
          // A CORNER IS TWO SURFACES ON ONE FRAME. `cornerSafe` charges it as
          // one bounce — "blades survive contact with terrain corners" — where
          // without it a corner eats two, which is why a shot aimed into one
          // dies visibly early. The budget is the reach the player is reading.
          b.ricochet -= b.cornerSafe ? 1 : bounced;
          if (b.ricochet <= 0) b.life = -1;
        }
      }

      // Split after a delay into a fan of smaller, mildly homing fragments.
      if (b.splitIn) {
        if (--b.splitIn <= 0) {
          b.life = -1;
          const n = b.splitCount || 3;
          // The Nullfire Drone's Lv6 pair sends its two sets after DIFFERENT
          // enemies — "the first set of 3 shall target the nearest enemy and
          // the second set the next nearest" — so the rank the parent was
          // fired at picks which enemy this set locks onto.
          let target = null;
          if (b.splitSeekRank !== undefined) {
            const ranked = Wpn.enemiesByRange(enemyCtx(), b.x, b.y);
            target = ranked[Math.min(b.splitSeekRank, ranked.length - 1)] || null;
          }
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
            spawned.push({
              ...b,
              x: b.x, y: b.y,
              vx: Math.cos(a) * (b.splitSpeed || 1.5),
              vy: Math.sin(a) * (b.splitSpeed || 1.5),
              radius: b.splitRadius || 2.5,
              homing: b.splitHoming || 0,
              seek: target, seekTurn: b.splitSeekTurn, accel: b.splitAccel,
              seekLock: b.splitLock,
              splitIn: 0, life: 240,
            });
          }
        }
      }
    }
    if (spawned.length) this.bullets.push(...spawned);

    // enemy shots hitting the player — nothing did this before, so a boss
    // could not actually land a hit no matter what it fired
    const hurtShape = this.playerHurt();
    for (const b of this.bullets) {
      if (!b.enemy || b.life <= 0) continue;
      if (!Shapes.touch(this.shotShape(b, Shapes.KIND), hurtShape)) continue;

      // A pressure shot PUSHES instead of hurting and does not expire on
      // contact — Tempest Man's water is an obstacle, not a bullet.
      if (b.push) {
        this.player.x += Math.sign(b.vx || 1) * b.push;
        continue;
      }
      // A bolt "bounces and arcs on contact with surfaces OR the player", so
      // it survives the hit and turns around rather than being spent on it.
      if (b.bouncesOffPlayer && b.ricochet > 0) {
        b.vx = -b.vx; b.vy = -Math.abs(b.vy);
        b.damage *= b.bounceDmg ?? 0.75;
        b.ricochet--;
      } else {
        b.life = -1;
      }
      if (r.invuln === 0) {
        this.hurt(b.x, b.damage || 1);
        if (b.burn) Attr.applyStatus(this.status, 'burn', b.burn);
        if (b.stun) {
          Attr.applyStatus(this.status, 'stun', b.stun, { step: FEEL.stunPlayerStep });
        }
      }
    }

    /**
     * Shots flagged `blocks` eat player fire, so cover matters.
     *
     * A DELIBERATE HOOK, kept per CLAUDE.md's fill-don't-delete rule — the
     * design has a jetpack that "blocks player bullets" and a shield rung that
     * blocks projectiles, and neither is built. But NOTHING sets `blocks` on a
     * bullet today, so this walked the whole bullet list every frame to run an
     * inner loop that could never execute, and the shape it walks it in is
     * O(n^2).
     *
     * One `.some()` decides whether the pass is worth entering at all, so the
     * hook stays live and costs a single scan instead of a nested one.
     */
    if (this.bullets.some((w) => w.blocks && w.life > 0)) {
      for (const w of this.bullets) {
        if (!w.blocks || w.life <= 0) continue;
        const wb = this.bulletBox(w);
        for (const b of this.bullets) {
          if (b.enemy || b.life <= 0) continue;
          if (Phys.overlaps(this.bulletBox(b), wb)) b.life = -1;
        }
      }
    }

    // PLAYER SHOTS HITTING ENEMIES.
    //
    // Minions and the boss go through one loop and one entry point, because
    // every property a shot can carry — pierce, knockback, Burn, Stun — applies
    // to both and keeping two copies is how they drift apart.
    //
    // killBoss() nulls this.boss, so a hit that kills it MUST stop touching it.
    // The old loop kept going, and the next bullet overlapping the boss on that
    // same frame dereferenced null — which threw out of update() and killed
    // Phaser's game loop, freezing the game on the frame the boss died. It took
    // two bullets landing on one frame, so the sidearm almost never triggered
    // it and a multi-projectile weapon triggered it most times. `hitEnemy`
    // owns the null now, and the `!this.boss` re-check below is what keeps a
    // pierce shot from carrying on into a boss that no longer exists.
    /**
     * ONE TARGET LIST PER FRAME, NOT ONE PER BULLET.
     *
     * The spread below used to sit inside the bullet loop and again inside the
     * explosion branch, so a busy fight allocated a fresh array of every minion
     * plus the boss for EVERY bullet, every frame — dozens of throwaway arrays
     * a frame, thousands a second, which is steady GC pressure that surfaces as
     * periodic hitches on a phone.
     *
     * Hoisting is safe for exactly the reason the snapshot existed: holding the
     * boss OBJECT is fine after `hitEnemy` nulls `this.boss`, because the object
     * still exists and the `hp <= 0` guard below is what actually stops a pierce
     * shot carrying on into a corpse. What was never safe was re-reading
     * `this.boss` off the scene mid-loop, and nothing here does that.
     */
    const targets = this.foes();

    for (const b of this.bullets) {
      if (b.enemy || b.life <= 0) continue;
      const box = this.bulletBox(b);
      const shot = this.shotShape(b, Shapes.GENEROUS);
      // Normalized to a NUMBER before the loop below decrements it. Not all
      // spawners set `pierce` (weaponry.js:1497 passes `L.pierce` straight
      // through, which is undefined for most rungs), and `undefined--` is NaN —
      // which fails `<= 0` and would leave an ordinary shot immortal.
      b.pierce = b.pierce || 0;
      // Only a piercing shot needs to remember who it has already passed
      // through; everything else dies on first contact and cannot hit twice.
      if (b.pierce > 0 && !b.hitSet) b.hitSet = new Set();

      // A snapshot: hitEnemy can null `this.boss` mid-loop, and reading it
      // again from the scene after that is exactly the crash described above.
      // The `hp <= 0` guard is what stops a pierce shot hitting a corpse.
      for (const e of targets) {
        if (e.hp <= 0 || b.hitSet?.has(e)) continue;
        if (!Shapes.touch(shot, e.isBoss || e.def ? this.foeShape(e, Shapes.GENEROUS) : Shapes.boxSet(e))) continue;

        // A GUARD STANCE EATS THE FIRST SHOT IT TAKES, then drops. Strike Man's
        // layer-2 stance is the only user so far. Resolved before damage and
        // before the hit set, so a guarded shot neither hurts him nor burns a
        // pierce charge — it simply stops, which is what makes chipping a
        // walking boss from across the room stop being free.
        //
        // IT FIZZLES RATHER THAN REFLECTING. Turning the player's own bullet
        // around is a second thing to dodge arriving from a direction nothing
        // else in the game shoots from, and the stance already does its job by
        // denying the damage. Denial is legible; a surprise return shot is not.
        // A blocked shot sparks and tinks on the step it lands, so it never
        // looks like a miss (owner's fairness picks, 2 Dec 2026).
        if (e.guard > 0) {
          e.guard = 0;
          b.life = -1;
          Wpn.puff(this.fx, { x: b.x, y: b.y, w: 8, life: 4, color: 0xFFFFFF, spark: true });
          sfx('tink');
          break;
        }

        /**
         * RANGED DAMAGE IS A DIFFERENT THING FROM DAMAGE, and only the bullet
         * loop knows the difference. Strike Man's layer-2 bag shield answers
         * shots specifically — a Strike Gauntlet jab or a Volt Spark zap calls
         * hitEnemy directly and never becomes a projectile, so a boss reacting
         * to raw HP loss would raise a shield against a weapon already inside
         * his guard. Consumed and cleared by whoever reads it.
         */
        e.rangedHits = (e.rangedHits || 0) + 1;
        b.hitSet?.add(e);

        /**
         * A SHOT THAT BURSTS RATHER THAN PASSING THROUGH. The Blaze Wheel's top
         * rung trades pierce for this: everything inside the blast takes the
         * same damage the direct hit did, and wears the same Burn.
         *
         * Resolved before the direct hit so the victim is not paid twice — it
         * is inside its own blast by definition.
         */
        if (b.explodeR) {
          const bx = b.x, by = b.y, r2 = (b.explodeR + 8) ** 2;
          for (const o of targets) {
            if (o === e || o.hp <= 0) continue;
            const ox = o.x + o.w / 2 - bx, oy = o.y + o.h / 2 - by;
            if (ox * ox + oy * oy > r2) continue;
            if (b.explodeBurn) {
              Attr.applyStatus(o.status || (o.status = {}), 'burn', b.explodeBurn);
            }
            this.hitEnemy(o, b.damage, { from: bx, element: elementOf(b.weapon) });
          }
          Wpn.puff(this.fx, { x: bx, y: by, w: b.explodeR * 4, life: 10, color: 0xE75218 });
        }
        // Attributes land BEFORE the damage, so an enemy the shot kills still
        // shows the element that killed it rather than dying clean.
        if (b.burn) Attr.applyStatus(e.status || (e.status = {}), 'burn', b.burn);
        this.hitEnemy(e, b.damage, {
          knockback: b.knockback, from: b.x, stun: b.stun, element: elementOf(b.weapon),
        });
        if (b.explodeR) { b.life = -1; break; }   // a burst is spent on one hit
        /**
         * PIERCE IS SPENT ON THE BULLET, NOT ON THE FRAME. This decremented a
         * local re-read from `b.pierce` at the top of every frame, so the
         * budget silently reset sixty times a second: a `pierce: 2` blade
         * passed through an UNLIMITED number of enemies as long as no more than
         * three of them overlapped it on the same frame — which is the normal
         * case for a shot traveling through a spread-out row. The Lv1 -> Lv3
         * pierce step was invisible in play because level 1 was already
         * effectively infinite.
         */
        if (b.pierce-- <= 0) { b.life = -1; break; }
      }
    }
    /**
     * CULLED ON BOTH AXES. This tested X only, and inside an arena `cam.x` is 0
     * and the room is exactly 0..viewW — so the horizontal test could never
     * fire in a boss room and nothing culled vertically anywhere. A Blaze
     * fireball that wall-bounces gets `vy = -1.6` against `gravity = 0.02`,
     * climbs off the top of the screen and then lives out its full 420-frame
     * life: seven seconds of invisible bullet still being stepped, drawn and
     * collision-tested every frame, several at a time in a long fight.
     *
     * The vertical margin is generous because lobbed arcs — the Blaze Wheel's
     * catapult, the drone's Lv10 skyward shot — legitimately leave the top of
     * the screen and come back down.
     */
    this.bullets = this.bullets.filter(
      (b) => b.life > 0
        && b.x > this.cam.x - 40 && b.x < this.cam.x + this.viewW + 40
        && b.y > this.cam.y - 200 && b.y < this.cam.y + VIEW_H + 120,
    );
  }

  // ── Minions ─────────────────────────────────────────────────────────
  stepMinions(box) {
    const r = this.run;

    // NO AMBIENT MINIONS DURING A BOSS FIGHT. A boss arena is sealed: the only
    // enemies in it are the boss and anything its own moveset summons (which
    // comes from systems/bossFights.js, not from here). The ambient stream resumes
    // the moment the boss dies — STILL INSIDE HIS ROOM, so minions arrive while
    // you re-quip and walk to the exit. That began as an accident and is kept
    // on purpose, by the owner's call of 17 Oct 2026.
    //
    // ONLY THE SPAWNER IS SUPPRESSED. This used to return outright, which also
    // switched off movement, collision and pruning — so a boss-summoned minion
    // stood frozen and intangible in the middle of its own fight. What a fight
    // must not have is the AMBIENT stream, not minions.
    if (!this.boss) {
      // The weighted total, grown by the ramp, which is keyed to elapsed time —
      // camping does not slow it down. See Minions.spawnReady for the rules.
      const total = Minions.spawnTotal(r.frame, (DEV.enabled && DEV.spawnTotal) || FEEL.spawnTotal);
      const alive = Minions.aliveWeight(this.minions);
      const rule = (DEV.enabled && DEV.spawnRule) || FEEL.spawnRule;
      if (Minions.spawnReady(this.spawner, rule, alive, total)) {
        const m = Minions.trySpawn(this.world, this.cam.x, this.viewW, r.frame, GROUND_Y, this.upcoming, this.cam.y || 0);
        if (m && alive + m.weight <= total) {
          Minions.stagger(m, this.minions);
          this.minions.push(m); Minions.spawned(this.spawner, m.weight);
        }
      }
    }

    // Attribute damage (Burn, Poison) routes through the same kill path as a
    // THE SINISTER STARE'S PURSUIT PAUSES. "When pursuing the player they will
    // pause very briefly at random times" — rolled per minion per frame, so a
    // crowd stutters raggedly rather than all freezing on the same beat, which
    // is what makes it read as losing track of you rather than as lag.
    // The hold is a `held` status so every existing consumer already honors it.
    const ag = r.aggroPause;
    if (ag) {
      for (const e of this.minions) {
        if (e.hp <= 0 || Attr.hasStatus(e.status, 'stareHold')) continue;
        if (Math.random() < ag.chance) Attr.applyStatus(e.status, 'stareHold', ag.frames);
      }
    }
    // bullet, so a minion that burns to death still drops its EXP.
    for (const { e, dot } of Minions.stepMinions(this.minions, this.world, this.player, GROUND_Y)) {
      e.hp -= dot;
      if (e.hp <= 0) this.killMinion(e);
    }
    // THE GUNNER'S BURST: three small shots at once, fanned ahead of it the way it faces. Never
    // from off screen or from under a thumb (Minions.mayFire): that burst is simply skipped.
    const view = { x: this.cam.x, y: this.cam.y || 0, w: this.viewW, h: VIEW_H };
    Minions.watch(this.minions, view);
    for (const e of this.minions) {
      if (!e.burst) continue;
      e.burst = false;
      if (!Minions.mayFire(e, view)) continue;
      const d = e.def, dir = Math.sign(e.vx) || -1;
      for (const lean of [-d.burstFan, 0, d.burstFan]) {
        this.spawnEnemyShot({
          x: e.x + e.w / 2 + dir * e.w / 2, y: e.y + e.h * 0.7,
          vx: dir * d.shotSpeed, vy: lean * d.shotSpeed,
          radius: d.shotRadius, damage: 1, color: '#FFC642', rim: '#080810', shape: 'bolt',
        });
      }
      sfx('shoot', { pitch: 0.6 });
    }

    // THE MOST ENEMY SHOTS EVER ON SCREEN this run, for the dev HUD ("alert me if it goes over 10").
    let shots = 0;
    for (const b of this.bullets) {
      if (b.enemy && b.x > view.x && b.x < view.x + view.w && b.y > view.y && b.y < view.y + view.h) shots++;
    }
    r.maxShots = Math.max(r.maxShots || 0, shots);

    // A SEALED ROOM HOLDS ITS MINIONS TOO. Everything a minion knows about the
    // world says "drift left off the edge of the screen", which is right in the
    // stream and wrong in an arena — a summon would walk into the wall and be
    // pruned out of the fight it was summoned for. They turn at the walls, the
    // same walls that hold the player in.
    if (this.arena) {
      for (const e of this.minions) {
        if (e.x < this.arena.x0) { e.x = this.arena.x0; e.vx = Math.abs(e.vx); }
        if (e.x + e.w > this.arena.x1) { e.x = this.arena.x1 - e.w; e.vx = -Math.abs(e.vx); }
      }
    }

    for (const e of this.minions) {
      if (e.hp <= 0) continue;
      if (r.invuln === 0 && Shapes.touch(this.playerHurt(), this.foeShape(e, Shapes.KIND))) {
        this.hurt(e.x + e.w / 2);
      }
    }
    this.minions = Minions.pruneMinions(this.minions, this.arena ? -1e9 : this.cam.x, !this.arena && this.world.climb ? this.cam.y : null);
  }

  killMinion(e) {
    const r = this.run;
    sfx('enemyDie');
    r.kills++;
    r.combo = Math.min(r.combo + 1, FEEL.comboMax);
    r.maxCombo = Math.max(r.maxCombo, r.combo);
    r.comboTimer = Math.round(FEEL.comboDecayFrames * r.comboDecayMult);
    const base = e.elite ? FEEL.scoreElite : FEEL.scoreMinion;
    r.score += base + r.combo * FEEL.scoreComboStep;
    this.pickups.push(...Pickups.dropsFor(
      e.elite ? 'elite' : 'minion', e.x + e.w / 2 - 3, e.y + e.h / 2, r.luckMult,
      // ELITE HUNTER applies to elites and to nothing else, which is what makes
      // the gold outline worth walking towards rather than around.
      e.elite ? r.eliteExpMult : 1,
    ));
    e.hp = 0; // pruned at the end of the step
  }

  // ── Pickups ─────────────────────────────────────────────────────────
  stepPickups(box) {
    const r = this.run;
    const got = Pickups.stepPickups(
      this.pickups, this.player, box, GROUND_Y, this.world, r.magnetMult,
      (p) => this.pickupTouch(box, p),
    );
    for (const p of got) {
      if (p.type === 'etank') {
        sfx('pickupTank');
        r.hp = Math.min(FEEL.hpMax + r.hpBonus + r.runHpBonus, r.hp + FEEL.pickupHeal);
      } else {
        sfx('pickupExp');
        this.gainExp(p.amount || 0);
      }
    }
    this.pickups = Pickups.prunePickups(this.pickups, this.cam.x);
  }

  // ── Bosses ──────────────────────────────────────────────────────────
  spawnBoss(def, layer) {
    const h = Math.round(24 * def.scale);
    const w = Math.round(h * (def.wide || 0.75));
    const hp = Math.round(def.baseHp * (1 + (layer - 1) * FEEL.bossLayerHpMult));
    // The arena floor is solid wall to wall — no pits in a boss room.
    this.world.groundSpans = [{ x1: -40, x2: this.viewW + 40 }];
    this.world.spikes = [];
    this.world.platforms = [];
    const fight = fightFor(def.id, layer);
    this.boss = {
      ...def, layer, hp, maxHp: hp,
      x: this.viewW - w - 24, y: GROUND_Y - h, w, h,
      anim: 0, state: 'enter',
      fight,
      isBoss: true,      // weapons that treat a boss differently check this
      status: { [Attr.BURN_SCALE]: BOSS_BURN_SCALE[def.id] },  // elemental attributes, same bag shape as the player's
      fs: null, // attack-loop state, owned by systems/bossFights.js
      hs: null, // hazard-loop state
    };
  }

  stepBoss() {
    const b = this.boss;
    if (!b) return;
    b.anim++;
    // Thorn Man is burned by the player's Hot ground too ("contact with Hot
    // surfaces", his arena furniture field). Re-applied each step he stands in
    // it; a burn only ever stretches to the longer of the two, so it cannot pile up.
    if (BOSS_BURN_SCALE[b.id] && this.arena) {
      const hot = Attr.patchAt(this.arena.patches, b, 'boss');
      if (hot) Attr.applyStatus(b.status, 'burn', Math.round(FEEL.burnFrames * Attr.patchFrac(hot)));
    }
    // Elemental attributes tick on the boss exactly as they do on a minion.
    // Burn routed through hitEnemy so a boss finished off by a status still
    // runs the full death path — drops, wrap door, the weapon unlock.
    const tick = {};
    const dot = Attr.stepStatus(b.status, tick);
    if (dot > 0) { this.hitEnemy(b, dot, { element: tick.element }); if (!this.boss) return; }
    if (b.state === 'enter') {
      const tx = this.cam.x + this.viewW * 0.6 - b.w / 2;
      b.x += (tx - b.x) * 0.055;
      if (Math.abs(b.x - tx) < 1) { b.x = tx; b.state = 'idle'; }
      return;
    }
    if (!b.fight?.attack) b.x += Math.sin(b.anim * 0.018) * 0.2; // idle drift only

    // TWO CONCURRENT LOOPS, always layer-synced. They run independently on
    // their own timers — the hazard loop keeps firing no matter what the boss
    // itself is doing, which is the whole point of having both.
    // A flinch (BOSS_FLINCH) stops his attacks only; the room carries on.
    if (b.flinch > 0) b.flinch--;
    else this.stepFight(b, 'attack');
    this.stepFight(b, 'hazard');

    // Contact damage. `contactDamage` lets a boss whose whole attack IS its
    // body — Tempest Man flies at you and never fires — cost more to touch
    // than one whose body is incidental.
    const box = Phys.hurtboxOf(this.player);
    if (this.run.invuln === 0 && !this.run.held && Shapes.touch(this.playerHurt(), this.foeShape(b, Shapes.KIND))) {
      this.hurt(b.x + b.w / 2, b.contactDamage || 1);
    }
  }

  /**
   * Advance one of the boss's two loops. Called every frame so a boss can
   * patrol, telegraph and fire in sequence rather than teleporting between
   * cooldowns. A loop with no behavior for this layer simply does nothing —
   * see the null entries in systems/bossFights.js.
   */
  stepFight(b, kind) {
    const beh = b.fight?.[kind];
    if (!beh) return true;
    return beh.step({
      ending: b !== this.boss,   // he is dead and this is his room winding down
      boss: b,
      player: this.player,
      playerBox: Phys.hurtboxOf(this.player),
      playerShape: this.playerHurt(),   // a boss's drawn hit area against his drawing
      layer: b.layer,
      arena: this.arena,
      floorY: GROUND_Y,
      /**
       * THE PLAYER'S OWN SHOTS AND THE RUN, for a hazard that reacts to what
       * the player is DOING rather than to where they are standing.
       *
       * Thorn Man's ground cover is the first: it retreats from any damage
       * source that passes near it, so the room has to be able to see the
       * bullets. `run` comes with it because the same hazard reads the Swarm
       * Caller's allies off it — a Bug weapon working a Grass room is the type
       * chart showing up as a mechanic.
       */
      bullets: this.bullets,
      run: this.run,
      // A shot's element from its weapon id (data/weapons.js), handed in
      // because bossFights.js cannot import that file without a loop.
      elementOf,
      shoot: (spec) => this.spawnEnemyShot(spec),
      // A fight makes its own noises. `shake` already plays the rumble that
      // goes with it, but a hazard with a moment of its own — Strike Man
      // hurling a bag — needs to be able to say so without shaking the room.
      sfx: (name, opts) => sfx(name, opts),
      shake: (mag, dur) => {
        this.shake = { mag, dur, t: dur };
        // Stretch the rumble to EXACTLY the shake it is announcing, and drop its
        // pitch further as the shake gets heavier so a bigger tell sounds bigger.
        //
        // 96 is not arbitrary: the base rumble is 1.6s, `dur` is in frames, so
        // dur/60/1.6 = dur/96 makes the sound and the shake start and stop
        // together. They are one telegraph and must not disagree about when it
        // is over.
        sfx('rumble', { dur: Math.max(0.7, dur / 96), pitch: mag >= 3 ? 0.72 : 0.9 });
      },
      hurt: (x, dmg) => { if (this.run.invuln === 0) this.hurt(x, dmg); },
      playerInvuln: this.run.invuln,
      /**
       * HOLD THE PLAYER — the Grass boss's vine grab. Pins the middle of the
       * player at (x, y) for one step, with no moving and no firing. A fight
       * asserts it every step it wants him held, so it can never stick.
       */
      hold: (x, y) => { this.run.held = { x, y }; },
      /**
       * WHAT A SPIKE COSTS, AND THE BEAM THAT FOLLOWS IT, for a room whose own
       * furniture is spikes: the spike balls on the Water boss's layer-3 walls.
       */
      hazardDamage: this.hazardDamage(),
      beam: () => this.beamOut(),
      /**
       * SWIMMING — the Water boss's tsunami. For one step the player may jump
       * from where he is, as if he stood on ground, so mashing jump carries him
       * up through the wave and skips him along its top. Asked for again every
       * step he is in the water, so it can never stick.
       */
      swim: () => { this.run.swim = true; },
      /**
       * THE ROOM HITTING ITS OWN BOSS. Strike Man's training bag is the first
       * thing to need it: the player lifts it with a psychic shot and it comes
       * down on him for a quarter of his bar.
       *
       * Routed through `hitEnemy` rather than subtracting from `hp`, so a slam
       * that finishes him runs the whole death path — the drops, the wrap door,
       * the weapon unlock. A boss killed by his own furniture must not be a
       * boss whose room the player can never leave.
       */
      hitBoss: (dmg, from) => {
        if (this.boss) this.hitEnemy(this.boss, dmg, { from });
      },
      status: (id, frames, opts) => Attr.applyStatus(this.status, id, frames, opts),
      // The room's own enemies, for a hazard that travels THROUGH them —
      // Volt Man's layer-3 arc chains along whatever is standing in the way.
      // Minions only: a hazard must never be able to chain into its own boss.
      minions: this.minions,
      // Destroyed BY THE ROOM, so no score, no combo and no EXP. The arc did
      // the work; crediting the player for standing near it would make the
      // hazard a reward.
      vaporize: (e) => {
        if (e.hp <= 0) return;
        e.hp = 0;
        sfx('enemyDie', { pitch: 1.2 });
      },
      /**
       * A BOSS-SUMMONED MINION. The only way an enemy other than the boss gets
       * into a sealed arena — the ambient spawner is off for the whole fight,
       * and this is what "whatever its own moveset summons" means.
       *
       * `cap` is per summoning boss and counts what is already in the room, so
       * a fight cannot slowly fill up with leftovers from earlier cycles.
       */
      summon: (kind, x, y, cap = 99) => {
        if (this.minions.filter((m) => m.hp > 0 && m.def.kind === kind).length >= cap) return null;
        const m = Minions.spawnAt(kind, x, y, this.run.frame, false, this.boss);
        if (m) { m.summoned = true; Minions.stagger(m, this.minions); this.minions.push(m); }
        return m;
      },
      // Move the player without going through the hit path. Tempest Man's
      // jetpack exhaust is a FORCE, not an attack: it repositions you without
      // costing health or granting the i-frames a hit would.
      shove: (dx, dy) => { this.player.x += dx; this.player.y += dy; },
      // Eat player fire in a radius. The same jetpack "blocks player bullets",
      // which needs the projectile list a fight behavior cannot see.
      blockAt: (x, y, r) => {
        for (const b of this.bullets) {
          if (b.enemy || b.life <= 0) continue;
          if ((b.x - x) ** 2 + (b.y - y) ** 2 <= r * r) b.life = -1;
        }
      },
      // A whole-room light flash. `at` is 0-1 across the room width, for
      // placing the lightning bolt that goes with it.
      /**
       * A whole-room light flash. `at` is 0-1 across the room width, for
       * placing the lightning bolt that goes with it. `hard` is how bright the
       * wash burns, 0-1.
       *
       * ONE MECHANISM, TWO JOBS. At 0.34 it is a telegraph you read through —
       * Tempest Man's rain about to turn, Volt Man earthing himself. At 0.92
       * it is layer 3's "bright enough to wash out the screen like a flash
       * bang", and the recovery is the part you play through.
       */
      flash: (frames, at, hard) => {
        if (!this.arena) return;
        this.arena.flash = Math.max(this.arena.flash, frames);
        this.arena.flashN = frames;
        this.arena.flashHard = hard ?? 0.34;
        if (at !== undefined) this.arena.boltX = at;
      },
      patch: (id, x, y, w, h, frames, opts = {}) => {
        if (!this.arena) return;
        Attr.addPatch(this.arena.patches,
          Object.assign(Attr.makePatch(id, x, y, w, h, frames, 'boss'), opts));
      },
      // The walkable span: the sealed arena's inner walls during a fight, the
      // camera view otherwise (a boss met outside an arena still has somewhere
      // to patrol). Every behavior is written against bounds, never the camera.
      bounds: this.arena
        ? { x0: this.arena.x0 + 16, x1: this.arena.x1 - 16 }
        : { x0: this.cam.x + 16, x1: this.cam.x + this.viewW - 16 },
    });
  }

  /** A projectile owned by a boss or hazard. Enemy shots use the stingy pad. */
  spawnEnemyShot(spec) {
    // THE SINISTER STARE'S AGGRO TAX, applied at the one choke point every enemy
    // projectile in the game passes through. "Enemies will fire projectiles
    // slightly less frequently" is a dropped shot rather than a longer
    // cooldown: a cooldown change would desync a boss's telegraph from what
    // comes out of it, and the telegraph is the fight.
    if (this.run.aggroFire < 1 && Math.random() > this.run.aggroFire) return;
    this.bullets.push({
      vy: 0, life: 300, charged: false, weapon: null,
      ...spec,
      enemy: true,
    });
  }

  killBoss() {
    const b = this.boss;
    sfx('bossDie');
    // The fight's music goes with him; the post-fight track arrives when his
    // death animation has finished (stepDeaths), with the door and the wheel.
    fadeOutMusic(1000);
    this.beatTrack = null;
    // The body comes apart in its own element. Purely cosmetic and deliberately
    // NOT gated on anything below: the unlock, the drops and the wrap door all
    // land on this frame, so a death sequence can never strand a run. The
    // player may walk into the door while he is still falling.
    this.deaths.push(Death.makeDeath(b, b.lastHitElement, this.arena?.floorY ?? GROUND_Y));
    // The Fighting boss's training bags go dead with him (bug, build 1217):
    // they stop, hurt no one, hold no one up, can't be lifted, and fade dark.
    for (const h of this.arena?.hazards || []) {
      if (h.kind !== 'bag') continue;
      Object.assign(h, { mode: 'inert', damage: 0, solid: false, warn: false, outline: false, inertAt: this.arena.t });
    }
    this.shake = { mag: 2, dur: 24, t: 24 };
    this.run.kills++;
    this.run.score += 500 + this.run.combo * 100;
    this.run.bossesDefeated.push(b.id);
    this.pickups.push(...Pickups.dropsFor(
      'boss', b.x + b.w / 2 - 3, b.y + b.h / 2, this.run.luckMult,
    ));
    recordBossKill(b.id);
    /**
     * DID THAT FINISH THE GAME? — "game over once lifetime kill of all bosses
     * at level 1-3 is >0".
     *
     * Recorded here and ACTED ON when the death animation resolves, a few lines
     * down in step(). The kill is the moment it becomes true, but cutting to a
     * results screen on that frame would clip the one animation the whole fight
     * was building toward — the same reason the re-quip wheel waits.
     *
     * A final boss is planned to occupy this moment after release; until then
     * the victory screen is what stands in its place.
     */
    if (allBossesMastered(save)) this.run.won = true;
    // THE RE-QUIP WINDOW. Open from here until the next arena is entered, so
    // rearranging the loadout is something you do between fights — with or
    // without a drop to place. See canRequip.
    this.run.requipOpen = true;
    /**
     * ALREADY OWN IT? HIS WEAPON JUMPS A TIER.
     *
     * By the owner's call (17 Oct 2026): beating a boss whose weapon you carry
     * pushes it to the tier for the layer you beat him at — layer 1 to Lv3,
     * layer 2 to Lv6, layer 3 to Lv10 — or one tier past where it already is.
     * The reward stays tied to the thing you just beat.
     */
    if (b.dropWeapon && this.run.unlocked.has(b.dropWeapon)) {
      const lv = this.run.wpLevels[b.dropWeapon] || 1;
      if (lv < FEEL.weaponMaxLevel) {
        this.run.wpLevels[b.dropWeapon] = tierAfterRebeat(lv, b.layer);
        this.run.bonusLevel = b.dropWeapon;
        this.run.wstate = {};   // runtimes cache their rung at creation
      }
    }
    // THE weapon unlock: this is the only way a special enters the run.
    if (b.dropWeapon && !this.run.unlocked.has(b.dropWeapon)) {
      this.run.unlocked.add(b.dropWeapon);
      this.run.wpLevels[b.dropWeapon] = 1;
      this.run.justUnlocked = b.dropWeapon;   // UIScene surfaces this
      // ...and the wheel haloes it for the whole window, banner or no banner.
      this.run.freshWeapon = b.dropWeapon;
      // Slot it silently while there is room; make it a decision once there is
      // not. Benching a weapon the player just fought a boss for without saying
      // so would be the worst possible reading of the slot cap.
      //
      // Unless the class has no tradeable position AT ALL, which is what
      // Loadout Mastery rank 0 means. Then there is no decision to offer and
      // opening a picker onto a padlocked row would only look broken.
      const cls = classOf(b.dropWeapon);
      // His first weapon of a class opens that class's first slot for free, for good.
      if (Loadout.giftFirstSlot(this.run.loadout, save.upgrades, cls)) { persist(); this.run.slotGift = true; }
      if (Loadout.autoEquip(this.run.loadout, b.dropWeapon) < 0
          && Loadout.tradeableSlots(this.run.loadout, cls) > 0) {
        this.run.pendingLoadout = b.dropWeapon;
      }
      this.run.activeWeapon = Loadout.normaliseActive(this.run.loadout, this.run.activeWeapon);
    }
    /**
     * THE ROOM GETS ITS LIGHTS BACK. Volt Man's layer-2 sweep parks `dim` at 1
     * and only its own sequence clears it — and that sequence lives in the
     * HAZARD loop, which stops the frame he dies. Kill him at the wrong moment
     * and the room stayed dark through the death animation, the re-quip wheel
     * and the whole walk to the door, with a live bolt column still standing in
     * it. Anything the fight was mid-way through owning has to be handed back
     * here, because there is no other frame on which to hand it back.
     */
    // What he summoned goes with him: no score, no EXP, like the room's vaporize.
    for (const m of this.minions) if (m.summoned && m.hp > 0) m.hp = 0;
    if (this.arena) this.ending = { b, t: 0 };
    if (this.arena) {
      this.arena.dim = 0;
      for (const c of this.arena.conductors) { c.arc = 0; c.tell = 0; c.fade = 0; }
    }
    // The wrap door is NOT spawned here — see spawnWrapDoor, which runs once
    // the death animation has finished coming apart.
    this.boss = null;
  }

  /**
   * THE WRAP DOOR OUT — late, on the RIGHT, and inert until the player steps
   * clear of it.
   *
   * THREE separate things went wrong with it and all three are fixed here.
   *
   * It used to appear the instant the boss died, so finishing a fight standing
   * on the spot warped you straight out — past the death animation and past the
   * re-quip wheel, the two things the whole fight was building toward. It now
   * spawns from the same moment the wheel does: when the body has finished
   * coming apart.
   *
   * It used to appear at MID-SCREEN. The game reads left to right, so walking
   * forward out of a room you have cleared is the direction the run already
   * moves in; anywhere else asks the player to turn around.
   *
   * And it can still land under someone who happened to be standing there, so
   * it spawns `armed: false` and only becomes usable once they are off it —
   * drawn plainly gray and unlit until then, because a door that ignores you
   * without saying why is indistinguishable from a broken one.
   */
  spawnWrapDoor() {
    if (this.world.doors.length) return;
    this.world.doors = [{
      x: this.viewW - 40, y: GROUND_Y, w: 16, h: 28, alive: true, wrap: true,
      armed: false,
    }];
  }

  // ── Damage / death ──────────────────────────────────────────────────
  /**
   * What a pit or a spike costs, after VIB. DAMPENERS.
   *
   * A method rather than a value read at run start, because `hazardDamage` is a
   * FEEL constant the physics overlay is expected to tune live — caching it
   * would silently pin the old number for the rest of the run.
   */
  hazardDamage() {
    return Math.max(1, Math.ceil(FEEL.hazardDamage * this.run.hazardMult));
  }

  /** `force` lands the hit even inside the protection after a hit: a pit's damage, which is never skipped. */
  hurt(sourceX, amount = 1, force = false) {
    const r = this.run, p = this.player;
    if (r.invuln > 0 && !force) return;
    // Strike Gauntlet's "damage reduction during attack animations". Rounded up
    // so a reduction can never turn a real hit into a free one — armor should
    // make a trade survivable, not make you immune while mashing.
    if (r.meleeArmor > 0) amount = Math.max(1, Math.ceil(amount * (1 - r.meleeArmor)));
    // HARDEN. Applied after the melee window so the two stack multiplicatively
    // rather than summing past 100%. The saved fractions are banked, so it
    // shrinks the 1-energy hits most of the game deals: at 32% about one hit
    // in three costs nothing (owner, 30 Nov 2026). That hit still lands in
    // full — flinch, knockback, i-frames, combo reset — so it is never free.
    amount = Attr.cutDamage(r, 'hardenBank', amount, r.damageReduce);
    // The Granite Form's statue: same floor, and the weapon is told so it can
    // knock a stone loose.
    const stone = r.stoneArmor > 0;
    if (stone) { amount = Math.max(1, Math.ceil(amount * (1 - r.stoneArmor))); r.stoneHit = true; }
    r.hp -= amount;
    // DEV: the hit lands in full — flinch, knockback and i-frames all apply —
    // it just cannot finish you.
    if (dev('hpFloor')) r.hp = Math.max(1, r.hp);
    r.invuln = FEEL.invulnFrames + r.armorBonus;
    // Taking a hit ends the respawn grace even if the player never moved: the
    // hold is there so mercy is not wasted, and a hit is not it being wasted.
    r.graceHeld = false;
    sfx('hurt');
    r.combo = 1; r.comboTimer = 0;
    p.hitAnim = 20;
    p.flinchTimer = FEEL.flinchFrames;
    const dir = Math.sign(p.x + 12 - sourceX) || -p.facing || 1;
    // A statue is never knocked back.
    if (!stone) {
      p.knockbackVx = dir * FEEL.knockbackSpeed;
      p.vy = Math.min(p.vy, -FEEL.knockbackHop);
    }
    if (r.hp <= 0) {
      if (r.revivesLeft > 0) { r.revivesLeft--; r.hp = 3; r.invuln = 150; }
      else this.die();
    }
  }

  /**
   * Begin the hazard beam: straight up and off the top of the screen, then back
   * down at the leftmost safe spot on screen. Control is suspended throughout.
   */
  beamOut() {
    sfx('beam');
    const p = this.player;
    if (p.beam) return;                       // already going
    p.beam = { phase: 'up' };
    p.vx = 0; p.vy = 0;
    p.sliding = false;
    p.flinchTimer = 0; p.knockbackVx = 0;     // the beam overrides the hit reaction
    this.clearInput();
  }

  /**
   * Drop every held and buffered input on the floor.
   *
   * A beam takes the better part of a second and the player's hands do not
   * stop moving during it — so without this you touched down already walking,
   * already firing, and with whatever you pressed mid-beam queued up behind a
   * buffer that outlived the fall. Called at the start of a beam AND on
   * touchdown, because a press made WHILE beaming has to be discarded too.
   */
  clearInput() {
    const p = this.player;
    this.intent.moveDir = 0;
    this.intent.dropHeld = false;
    this.intent.jumpHeld = false;
    this.intent.fireHeld = false;
    this.intent.firePressed = false;
    this.intent.fireReleased = false;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.diagInput = null;
    this.jumpTapFrame = null;
    this.jumpEvent = false;
    this.run.fireHeldFrames = 0;
  }

  stepBeam() {
    const p = this.player;
    // Nothing pressed during the beam survives it — see clearInput. Held keys
    // are re-read from the keyboard the frame control comes back, so a player
    // who never let go simply carries on; a player mashing does not.
    this.clearInput();
    if (p.beam.phase === 'up') {
      p.y -= FEEL.beamSpeed;
      if (p.y < -32) {
        p.beam.phase = 'down';
        p.x = this.findBeamSpot();
        p.y = -32;
      }
      return;
    }
    p.y += FEEL.beamSpeed;
    const rest = GROUND_Y - PH;
    if (p.y >= rest) {                        // touchdown
      p.y = rest;
      p.vx = 0; p.vy = 0;
      p.onGround = true;
      p.beam = null;
      /**
       * THE GRACE. Invulnerability does not start counting down until the
       * player does something — see `run.graceHeld`.
       *
       * The beam is long, and the i-frames it hands you used to be burning
       * through it and through the moment afterward where you are still working
       * out where you have been put. Landing with two thirds of your mercy
       * already spent is what made a pit feel like it cost two hits.
       */
      this.run.invuln = FEEL.respawnInvulnFrames;
      this.run.graceHeld = true;
    }
  }

  /**
   * Leftmost on-screen spot where the player would stand clear of a wall, a
   * spike and a pit. Scans from the left edge rightward and takes the first
   * that works, so you are always put back as far behind as is survivable
   * rather than skipped past the hazard you just failed.
   */
  findBeamSpot() {
    const x0 = this.arena ? this.arena.x0 + 4 : this.cam.x + 4;
    const x1 = (this.arena ? this.arena.x1 : this.cam.x + this.viewW) - 28;
    for (let x = x0; x <= x1; x += 4) if (this.isSafeSpot(x)) return x;

    // Nothing on screen is safe. Rather than beam into a pit, lay down footing.
    const fallback = Math.max(x0, this.cam.x + 40);
    this.world.groundSpans.push({ x1: fallback - 16, x2: fallback + 64 });
    this.world.spikes = this.world.spikes.filter(
      (s) => s.x + s.w < fallback - 16 || s.x > fallback + 64,
    );
    return fallback;
  }

  /** Would the player standing at this x be clear of ground gaps and spikes? */
  isSafeSpot(x) {
    const hb = FEEL.playerHitbox;
    const box = { x: x + hb.offX, y: GROUND_Y - PH + hb.offY, w: hb.w, h: hb.h };
    const inset = FEEL.groundProbeInset;
    if (!Phys.isOverGround(this.world, box.x + inset)) return false;
    if (!Phys.isOverGround(this.world, box.x + box.w - inset)) return false;
    if (!Phys.isOverGround(this.world, x + 12)) return false;
    for (const s of this.world.spikes) if (Phys.overlaps(box, s)) return false;
    return true;
  }

  die() { this.endRun(false); }

  /**
   * THE RUN IS OVER — by death, or by having finished the game.
   *
   * One function for both because the PAYOUT is identical: a victory run still
   * banks its score, its distance and its Chips, and splitting that in two is
   * how the two copies drift. Only the screen differs.
   */
  endRun(won) {
    /**
     * ONCE PER RUN, AND THIS GUARD IS LOAD-BEARING — it writes to the save.
     *
     * `stepAttributes`' damage-over-time death does `return this.die()`, which
     * returns from stepAttributes, NOT from step(). step() then carries on into
     * half a dozen further `this.hurt()` calls — hot patches, arena hazards,
     * enemy shots, contact — and dot damage never sets `invuln`, so burning to
     * death while touching a minion or standing in a hazard reached here twice
     * in one frame and banked the whole payout twice.
     *
     * That is permanent, silent save inflation: save.runs and save.chips both
     * double-count, and it reads from the outside as "the Chip payout is
     * inconsistent". scene.start() only queues, so it cannot stop the step.
     */
    if (this.dead) return;
    this.dead = true;
    // The Mega Man 2 death burst replaces this during the finishing passes.
    save.runs++;
    save.dist += Math.floor(this.run.dist);
    if (this.run.score > save.hi) save.hi = this.run.score;
    save.best = Math.max(save.best || 0, Math.floor(this.run.frame / 60));
    // Itemized so the results screen can show the conversion rather than just
    // a number that appeared from nowhere.
    const earned = chipsBreakdown(
      this.run.score, this.run.bossesDefeated.length, this.run.chipGainMult,
    );
    this.run.chipsEarned = earned;
    save.chips += earned.total;
    persist();
    this.scene.stop('UI');
    // `died` stays true either way: it is what the Title screen reads to know a
    // run just ended and to draw the results at all. `won` picks which words go
    // above them.
    this.scene.start('Title', { died: true, won, run: this.run });
  }

  // ── Progression ─────────────────────────────────────────────────────
  gainExp(amount) {
    const r = this.run;
    // CONT. INTEGRATION. Multiplied at the single point EXP enters the run
    // rather than at each drop, so nothing that grants EXP later can forget it.
    r.exp += Math.max(1, Math.round(amount * r.expMult));
    while (r.exp >= r.expToNext) {
      r.exp -= r.expToNext;
      r.level++;
      r.expToNext = FEEL.expPerLevel;
      // Queue a card screen rather than showing it here: a single big orb can
      // grant several levels at once, and each one deserves its own choice.
      r.pendingLevelUps++;
      sfx('levelUp');
    }
    if (r.pendingLevelUps > 0) this.paused = true;
  }

  // ── Player actions (called by UIScene and keyboard) ─────────────────
  /**
   * Jump is a HELD input, not a tap: physics reads `jumpHeld` every step to
   * decide whether to cut the rise short. Nothing used to set it, which meant
   * the cut fired on literally every jump and variable jump height — the genre
   * signature this engine is built around — never actually worked.
   */
  /**
   * A jump, and the double-tap that turns one into a slide.
   *
   * THE JUMP ALWAYS WINS THE FIRST TAP. Detecting a double-tap before jumping
   * would put input latency on every jump in the game, which is the one thing a
   * Mega Man-grade platformer cannot afford. So the jump fires immediately and a
   * second tap inside a TIGHT window cancels it: the player is put back exactly
   * where he launched from and dropped into a slide instead.
   *
   * The cancel window is deliberately short. A tap at the very tail of it
   * un-does a jump that has visibly started, so the wider the window the more
   * often you see a hop that should not have happened — and there is currently
   * no art for those in-between frames.
   *
   * `jumpFromY` is captured while still GROUNDED, because that is the only
   * moment the launch height is known; the jump itself is buffered and applied
   * inside the fixed step, so reading `y` later would give a rising player.
   */
  doJump() {
    const p = this.player, r = this.run;
    // A weapon may plant the player outright — the Quake Hammer's swing, by
    // the owner's call: once the charge is let go he cannot move at all. The
    // slide is a move too, so this comes before the double-tap check.
    // ...unless the weapon that planted him lets a jump break free (the
    // Granite Form from Lv6): the weapon is told on its next step.
    if (r?.planted && !r.jumpBreaks) return;
    if (r?.jumpBreaks) r.jumpBreak = true;
    // The stick's center dot, or S / Down, held: step off the platform underfoot instead of jumping.
    // Physics refuses on solid ground and on a climb's walkways, and then this is an ordinary jump.
    if (this.dropHeld() && Phys.dropThrough(p)) return;
    if (this.tryCancelIntoSlide()) return;
    this.intent.jumpHeld = true;
    if (p.onGround) { p.jumpFromY = p.y; this.jumpTapFrame = r.frame; }
    // Only sound a jump that actually leaves the ground. A buffered press while
    // airborne may never become a jump at all.
    const kind = Phys.requestJump(this.player);
    if (kind !== 'jump' && kind !== 'double') return;
    sfx('jump');
    // Torrent Cannon vents on a jump from Lv3. Banked rather than fired here,
    // because this runs from an input handler between sim steps — see
    // stepEquipped. Flagged on the real jump only, so a buffered press that
    // never becomes one cannot trigger it.
    this.jumpEvent = true;
  }
  endJump() { this.intent.jumpHeld = false; }

  /**
   * Second tap of a rapid double-tap: undo the jump, slide instead.
   *
   * Refuses unless the jump is still going UP — either still rising, or cut
   * short by the player letting go — and still inside the window, so a player
   * who taps again at the top of an arc gets their double jump rather than
   * being yanked to the floor. Refuses too if the slide would not start (Slide
   * Mastery rank 0), in which case the second tap falls through to the double
   * jump it would otherwise have been — never a dead input.
   *
   * `p.jumpCut` IS WHY A DOUBLE-TAP WORKS AT ALL. The test used to be `vy < 0`
   * alone, and `FEEL.jumpCutMult` is 0 — releasing the jump key while rising
   * sets vy to exactly zero, and gravity has it falling on the very next step.
   * A double TAP is press, release, press, so by the second press the first
   * jump was never rising any more and the cancel refused every time. It only
   * ever fired for a player who held the button down through both taps, which
   * is not a double-tap. Under a thumb that made the slide unreliable; on a
   * keyboard, where the field now gives the slide no key of its own, it would
   * have removed the move outright.
   *
   * The apex case the `vy` test was protecting is covered by the window: ten
   * steps is nowhere near the top of a jump that rises for nineteen, and a
   * HELD jump at its apex has `jumpCut` false, so it still gets its double jump.
   */
  tryCancelIntoSlide() {
    const p = this.player, r = this.run;
    if (this.jumpTapFrame == null || p.onGround) return false;
    if (p.vy >= 0 && !p.jumpCut) return false;
    if (r.frame - this.jumpTapFrame > FEEL.slideTapFrames) return false;
    if (p.jumpFromY == null) return false;

    // Put him back on the ground he left, then slide from there.
    const wasY = p.y, wasVy = p.vy;
    p.y = p.jumpFromY;
    p.vy = 0;
    p.onGround = true;
    p.airActions = FEEL.maxAirActions;
    p.djPause = 0;
    if (!this.toggleSlide()) {
      p.y = wasY; p.vy = wasVy; p.onGround = false;   // rank 0: leave the jump alone
      return false;
    }
    this.jumpTapFrame = null;
    this.intent.jumpHeld = false;
    return true;
  }

  toggleSlide() {
    const r = this.run;
    if (this.player.sliding) { Phys.cancelSlide(this.player); return true; }
    const started = Phys.startSlide(this.player, {
      rank: r.slideRank,             // rank 0 refuses outright — no slide yet
      durMult: r.slideDurMult,
      speedBonus: r.slideSpeedBonus,
    });
    // Rank 3 turns the slide into a dodge. Granted on the opening frames only,
    // so it rewards sliding INTO danger on purpose rather than parking in one.
    if (started && r.slideIframes > 0) r.invuln = Math.max(r.invuln, r.slideIframes);
    if (started) sfx('slide');
    // Reported so the jump-cancel can put the jump back when a slide refuses.
    return started;
  }
  setMove(dir) { this.intent.moveDir = dir; }
  /** The stick's center dot, held. */
  setDrop(on) { this.intent.dropHeld = on; }
  dropHeld() { return !!this.intent?.dropHeld || !!this.keys?.S?.isDown || !!this.keys?.DOWN?.isDown; }

  /**
   * Fire is EDGE-TRACKED, not just held.
   *
   * The press and release flags are consumed inside the fixed step rather than
   * acted on here, so a weapon never fires outside the simulation — a tap
   * arriving between two sim steps has to resolve on the next one, or the whole
   * determinism the fixed timestep buys is gone.
   */
  beginFire() {
    this.intent.fireHeld = true;
    this.intent.firePressed = true;
    this.intent.fireStart = performance.now();
  }
  endFire() {
    this.intent.fireHeld = false;
    this.intent.fireReleased = true;
  }

  /**
   * THE OFFENSIVE MODULE GESTURE: aim first, switch off second.
   *
   * Offensive weapons share one fire button, so "live" and "AIMED" are
   * different states — a rank-2 or rank-3 loadout has two offensive weapons
   * running and exactly one of them on the trigger. Nothing was ever changing
   * which one, so a full offensive row still only ever fired its first weapon
   * and the second slot looked broken. `normaliseActive` cannot do it: it only
   * moves `activeWeapon` when the current one has stopped being firable.
   *
   * One gesture covers both jobs, and which one it does is the obvious one:
   *
   *   a live weapon you are NOT holding   becomes the one you are holding
   *   the one you ARE holding             switches off, handing aim to the other
   *   a switched-off weapon               switches on AND takes the trigger
   *
   * Where mastery caps the class at one live weapon this collapses back into
   * the radio switch it already was — switching one on switches the other off,
   * and the last one standing refuses, so the fire button is never dead.
   */
  aimWeapon(id) {
    const r = this.run, lo = r.loadout;
    if (!r.unlocked.has(id) && !dev('unlockAnyWeapon')) return;
    if (Loadout.firables(lo).includes(id) && r.activeWeapon !== id) {
      r.activeWeapon = id;
      return;
    }
    Loadout.toggleEnabled(lo, id);
    r.activeWeapon = Loadout.normaliseActive(lo, r.activeWeapon);
    // Switching one on is also a request to hold it — otherwise turning a
    // weapon on would leave the trigger pointed at the one you turned it on
    // instead of, which is never what the gesture meant.
    if (Loadout.firables(lo).includes(id)) r.activeWeapon = id;
  }

  /**
   * Can slots be rearranged right now?
   *
   * A LOADOUT CHANGE IS PART OF THE WEAPON ACQUIRE SEQUENCE. The window opens
   * when a boss goes down and closes when you warp into the next arena, so the
   * build you walk into a fight with is the build you fight it with. Swapping
   * mid-fight would turn every hard attack pattern into a menu problem.
   *
   * DEV MODE DOES NOT BYPASS THIS. It used to, and that was a mistake: the
   * whole feel of the loadout is that a change is an event you earn, and a
   * playtest that could re-quip whenever it liked was never testing the thing
   * being designed. Use the boss selector to reach a defeat instead.
   *
   * Switching a slotted weapon ON or OFF is NOT gated by this — that is a
   * moment-to-moment call (quieting the drone in a boss room) and it cannot
   * change what you are carrying.
   */
  canRequip() { return !!this.run.requipOpen; }

  /** The pop-up's YES: the loadout is committed and the door opens. */
  confirmExit() {
    const d = this.run.confirmExit;
    this.run.confirmExit = null;
    this.run.requipOpen = false;
    this.paused = false;
    if (d) d.alive = false;
    this.warpToNextArea();
  }

  /**
   * The pop-up's NO: back into the room with the window still open.
   *
   * The door is DISARMED on the way out, so standing in the doorway does not
   * re-open the pop-up every frame — it re-arms once the player steps off it,
   * which is the same rule a freshly spawned door already follows.
   */
  cancelExit() {
    const d = this.run.confirmExit;
    this.run.confirmExit = null;
    this.paused = false;
    if (d) d.armed = false;
  }

  /** Slot a weapon and keep the fire button pointed at something real. */
  equipSlot(id, index) {
    const r = this.run;
    if (!r.unlocked.has(id) && !dev('unlockAnyWeapon')) return false;
    if (!this.canRequip()) return false;
    if (!Loadout.canEquip(r.loadout, id, index)) return false;
    Loadout.equip(r.loadout, id, index);
    r.activeWeapon = Loadout.normaliseActive(r.loadout, r.activeWeapon);
    return true;
  }

  toggleWeapon(id) {
    const r = this.run;
    Loadout.toggleEnabled(r.loadout, id);
    r.activeWeapon = Loadout.normaliseActive(r.loadout, r.activeWeapon);
  }

  // ── Render ──────────────────────────────────────────────────────────
  /**
   * Everything is drawn through ActorLayers, which resolve each actor to a
   * placeholder shape or to real art from MANIFEST without this file knowing or
   * caring which. Adding art never touches this method.
   */
  draw() {
    const cam = this.cam.x, r = this.run;
    const L = this.layers;
    /**
     * A CLIMB RAISES THE WHOLE VIEW. The game's own camera scrolls up by `cam.y`, so everything drawn at
     * its height in the world moves with it and nothing else has to know; what belongs to the screen
     * rather than the world (the background, an area's backdrop) is raised by the same amount, so it
     * stays put. (A scroll factor of 0 would be the usual way, but under the render-density zoom it
     * pins to the wrong corner.) Whole pixels, like the shake. Everywhere but a climb `cam.y` is 0.
     */
    const camY = Math.round(this.cam.y || 0);
    this.cameras.main.centerOn(this.viewW / 2, VIEW_H / 2 + camY);   // as fitCamera centers it, raised
    L.bg.root.y = camY;
    for (const l of Object.values(L)) l.begin();

    // Screen shake offsets the WORLD, never the HUD. Whole pixels only — the
    // render is integer-scaled, so a fractional offset would shimmer.
    const sh = Arena.shakeOffset(this.shake);
    const theme = this.arena ? this.arena.theme : this.areaTheme;
    L.bg.drawBackground(this.viewW, VIEW_H, cam, theme?.fill ?? 0x080810);

    const g = L.world.g;
    const sx = (wx) => wx - cam + sh.x; // world -> screen, shaken
    /**
     * THE VERTICAL HALF OF THE SAME SHAKE, and it was missing.
     *
     * `sx` folded in `sh.x` so every world actor shook horizontally, but there
     * was no `sy` — only the arena backdrop and the doors moved vertically, and
     * the doors did it by hand-adding `sh.y` at two call sites. So on every
     * boss telegraph the room and the doors bounced up and down while the
     * ground, the player, the boss, the minions and every projectile stayed put
     * on that axis: the door visibly detached from the ground line it stands on.
     *
     * Shake still moves the WORLD and never the HUD — the HUD is a whole scene
     * above this one.
     */
    const sy = (wy) => wy + sh.y;

    // The room's 16-bit art, if it has any — rebuilt whenever the room is new,
    // released when the run leaves it.
    if (this.arenaArt?.arena !== this.arena) {
      this.arenaArt?.destroy();
      this.arenaArt = this.arena ? makeArenaArt(this, this.arena, this.viewW) : null;
    }
    const art = this.arenaArt;

    /**
     * THE AREA'S PICKED WORLD PIECES (systems/area-art), or in a boss room just its exit door —
     * rebuilt whenever the space is new: a fresh area, or the room the door led to (which keeps
     * the same world object). A slice with nothing picked yet keeps the plain shapes below.
     */
    const space = this.arena || this.world;
    if (this.areaArtFor !== space) {
      this.areaArt?.destroy();
      const id = this.arena ? this.arena.boss?.id : this.upcoming?.id;
      this.areaArt = hasAreaArt(id) ? makeAreaArt(this, id, this.viewW, !!this.arena) : null;
      this.areaArtFor = space;
    }
    { const pb = Phys.hitboxOf(this.player); this.areaArt?.update(cam, sh, r.frame, this.world, pb.x + pb.w / 2 - cam, Terrain.doorProgress(this.world, this.areaFrame, this.run.doorMult), this.cam.y || 0); }
    /**
     * HOW DARK A SELF-DARKENING ROOM IS, for the bodies standing in it. Volt
     * Man's room puts its own lights out and keeps its glowing parts lit, so a
     * wash over the whole screen would put those out too; instead the room
     * darkens itself and the boss and the minions are darkened here, in front
     * of it, so a body still blocks the glow behind it. Eighths, like the
     * room's own step down.
     */
    const shadeA = art?.dim && this.arena.dim > 0 ? Math.round(this.arena.dim * 0.72 * 8) / 8 : 0;

    if (this.arena) {
      // `reveal` is 1 except during a staged arena warp's furniture beat.
      const rv = this.warp?.reveal ?? 1;
      art?.update(sh, rv);
      Arena.drawArena(g, this.arena, this.viewW, sh, rv, art);
      // After the room, so a barrel floats ON the water rather than under it.
      Arena.drawHazards(g, this.arena, sh, art?.hazards);
    } else if (!this.areaArt) {
    // ground spans; the gaps between them are the pits
    for (const s of this.world.groundSpans) {
      if (s.x2 < cam - 8 || s.x1 > cam + this.viewW + 8) continue;
      g.fillStyle(AREA_GROUND, 1);
      g.fillRect(sx(s.x1), sy(GROUND_Y), s.x2 - s.x1, VIEW_H - GROUND_Y);
      g.fillStyle(AREA_CAP, 1);
      g.fillRect(sx(s.x1), sy(GROUND_Y), s.x2 - s.x1, 2);
    }
    for (const s of this.world.spikes) {
      g.fillStyle(0xbdbdc6, 1);
      const n = Math.max(1, Math.round(s.w / 5));
      for (let i = 0; i < n; i++) {
        const tx = sx(s.x + i * (s.w / n));
        g.fillTriangle(tx, sy(s.y + s.h), tx + s.w / n / 2, sy(s.y), tx + s.w / n, sy(s.y + s.h));
      }
    }
    for (const p of this.world.platforms) {
      g.fillStyle(AREA_PLAT, 1);
      g.fillRect(sx(p.x), sy(p.y), p.w, p.h);
    }
    }

    // Doors exist in both spaces: the boss door in an area, the wrap door out
    // of an arena. The wrap door is gold-cored to read as an exit, not a threat.
    for (const d of this.world.doors) {
      // AN UNARMED DOOR LOOKS UNARMED: no halo, no pulse, gray. It spawned
      // under the player and will not answer until they step off it, and a door
      // that silently ignores you is indistinguishable from a broken one.
      const live = d.armed !== false;
      if (live) {
        g.fillStyle(0xf7d629, 0.6 + 0.4 * Math.sin(r.frame * 0.08));
        g.fillRect(sx(d.x) - 2, sy(d.y - d.h - 2), d.w + 4, d.h + 4);
      }
      // The door itself, unless the area's art draws it (in front of this pulse).
      if (this.areaArt) continue;
      g.fillStyle(live ? (d.wrap ? 0xf7d629 : 0x5aadd6) : 0x4a4a42, live ? 1 : 0.55);
      g.fillRect(sx(d.x), sy(d.y - d.h), d.w, d.h);
    }

    /**
     * Burn's smoke, on the WORLD layer so it sits behind every actor that can
     * be on fire — a puff drawn over the player would read as damage rather
     * than as something he is trailing. Last thing on this layer, so it is
     * above the terrain it drifts across.
     */
    Attr.drawSmoke(g, -cam + sh.x, sh.y);

    for (const p of this.pickups) {
      const style = Pickups.PICKUP_STYLE[p.type];
      L.pickups.draw(
        { ...p, clip: 'idle', t: p.anim, id: `pickup:${Pickups.pickupLook(p)}`, x: sx(p.x), y: sy(p.y), palette: style },
        (gg, a) => drawPickup(gg, a, style, r.frame),
      );
    }

    for (const e of this.minions) {
      const body = L.minions.draw({
        id: e.id, x: sx(e.x), y: sy(e.y), w: e.w, h: e.h,
        facing: Math.sign(e.vx) || 1,
        clip: e.def.kind === 'ground' ? 'walk' : 'fly', t: e.anim,
        palette: {
          primary: e.def.primary,
          secondary: e.def.secondary,
          // elites keep their palette but take a gold rim — size alone is not a
          // reliable tell once the ramp has been running for a while
          outline: e.elite ? ELITE_OUTLINE : e.def.outline,
        },
        // ...and so does an elite whose drawing has replaced the plain shapes.
        rim: e.elite ? ELITE_OUTLINE : null,
      });
      shadeBody(L.minions, body, sx(e.x), sy(e.y), e.w, e.h, shadeA);
      // Same flashing readout the player gets. An enemy that is burning or
      // frozen has to say so, or a status weapon has no visible effect at all
      // until the health bar you cannot see runs out.
      const ef = Attr.statusFlash(e.status);
      if (ef.tint !== null && Math.floor(r.frame / 4) % 2 === 0) {
        L.minions.g.fillStyle(ef.tint, 0.5 * ef.alpha * Attr.statusIntensity(e.status));
        L.minions.g.fillRect(sx(e.x), sy(e.y), e.w, e.h);
      }
    }

    for (const b of this.bullets) {
      const cx = sx(b.x), cy = sy(b.y);
      const a = {
        ...b, id: `shot:${b.weapon}`, clip: 'fly', t: r.frame - (b.born ?? r.frame),
        x: cx - b.radius, y: cy - b.radius, w: b.radius * 2, h: b.radius * 2,
        facing: Math.sign(b.vx) || 1,
        palette: { primary: b.color, secondary: b.color },
      };
      const plain = (gg) => drawProjectile(gg, { ...a, x: cx, y: cy }, r.frame);
      // A shot with a sheet of its own (`art`, the Grass boss's kunai) shows the
      // picture for the way it flies; a way not drawn yet keeps the plain shape.
      if (b.art) L.bullets.drawCell({ id: b.art, x: cx, y: cy, cell: dirCell(b.art, b.vx, b.vy) }, plain);
      else L.bullets.draw(a, plain);
    }

    /**
     * HITSCAN EFFECTS THAT NAME A WEAPON, through the same layer as a bullet.
     *
     * This is the whole "placeholder becomes art" path for a weapon that throws
     * nothing. `ActorLayer.draw` uses the sprite when one exists and calls the
     * fallback when it does not, so a Volt Spark whose frames are all `wip`
     * builds no sheet, has no manifest entry, and draws the rectangle it always
     * did — and the moment one frame reaches `draft` the drawing takes over.
     * Nothing here is conditional on that; the layer already decides.
     */
    for (const q of this.fx.puffs) {
      if (!q.weapon) continue;
      const cx = sx(q.x);
      const half = q.w / 2;
      L.bullets.draw(
        {
          ...q, id: `shot:${q.weapon}`,
          x: cx - half, y: q.y - half, w: q.w, h: q.w,
          facing: q.facing || 1,
        },
        (gg, a) => Wpn.drawPuff(gg, q, a.x + a.w / 2),
      );
    }

    if (this.arena) Arena.drawGrapple(L, this.arena, this.boss, sx, sy);
    if (this.boss) {
      const b = this.boss;
      /**
       * THE BEAM IS THE ARRIVAL, so the boss is not drawn until it reaches him.
       * A column of his own primary comes down from the ceiling and he is
       * standing in it when it lands — "beam down as an elementally appropriate
       * beam of light". Outside a staged warp `beam` is 1 and none of this runs.
       *
       * BOTH HALVES OF HIM HAVE TO BE GATED. The body is an ActorLayer draw and
       * the hardware is drawBossRig, and gating only the second left an honest
       * rectangle standing in the room through the whole reveal — which is
       * precisely the thing the beam exists to introduce.
       */
      const beam = this.warp?.beam ?? 1;
      if (beam < 1) {
        const bcx = sx(b.x) + b.w * 0.5;
        const top = sy(0);
        // The column's leading edge travels down to his feet over the beat.
        const reach = (sy(b.y + b.h) - top) * Math.min(1, beam / 0.75);
        const bw = Math.max(4, Math.round(b.w * 0.7));
        const col = hexNum(b.primary || '#FFFFFF');
        L.boss.g.fillStyle(col, 0.30);
        L.boss.g.fillRect(Math.round(bcx - bw * 0.5), top, bw, Math.round(reach));
        L.boss.g.fillStyle(0xFFFFFF, 0.55);
        L.boss.g.fillRect(Math.round(bcx - 1), top, 2, Math.round(reach));
      }
      // He materializes out of the last quarter of the beam rather than
      // appearing when it is already gone.
      if (beam >= 0.75) {
        // A boss with a drawn sheet (Strike Man) plays the clip his fight
        // names, on the fight's own clock, held by the floor under his
        // middle and mirrored to face the player. The rest stay rectangles.
        const sheet = bossSheet(b.id);
        const cell = sheet ? cellAt(clipOf(sheet, b.clip || 'idle'), b.clip ? bossStep(b) : b.anim, true) : -1;
        const drawn = cell >= 0 && L.boss.drawCell({
          id: sheet, x: sx(b.x + b.w / 2), y: sy(b.y + b.h), cell, facing: b.facing ?? -1,
        });
        const body = drawn || L.boss.draw({
          id: b.id, x: sx(b.x), y: sy(b.y), w: b.w, h: b.h,
          facing: -1, clip: b.state,
          palette: { primary: b.primary, secondary: b.secondary, outline: b.outline },
        });
        // Hardware whose orientation is game state — see drawBossRig. Not a
        // silhouette: the rectangle underneath is still the honest footprint.
        // A drawn body carries its own pack, so only the water is drawn, over
        // him (sprites sit above `g`). A rectangle gets the whole plain pack.
        drawBossRig(drawn ? L.boss.gAboveSprites : L.boss.g, b, sx(b.x), sy(b.y), !!drawn, this.arena ? sy(this.arena.floorY) : Infinity);
        shadeBody(L.boss, body, sx(b.x), sy(b.y), b.w, b.h, shadeA);
      }
      const bf = Attr.statusFlash(b.status);
      if (bf.tint !== null && Math.floor(r.frame / 4) % 2 === 0) {
        L.boss.gAboveSprites.fillStyle(bf.tint, 0.45 * bf.alpha * Attr.statusIntensity(b.status));
        L.boss.gAboveSprites.fillRect(sx(b.x), sy(b.y), b.w, b.h);
      }
    }

    // A boss coming apart, on the boss layer and in world space, so it shakes
    // and scrolls with everything else and sits exactly where the body was.
    // Over the sprites for the same reason the player's flash is: a death that
    // drew behind the body would be invisible the day bosses have art.
    // A boss with a drawn sheet flashes his own idle picture (see bossDeath.js);
    // a rectangle boss is flashed by the death itself. A weakness death on his
    // drawing falls with his `fall` picture, then plays the pictures bakeDeath made.
    for (const d of this.deaths) {
      const sheet = bossSheet(d.id);
      const at = { x: sx(d.x + d.w / 2), y: sy(d.y + d.h), facing: d.facing };
      let drawn = null;
      if (sheet && d.kind === 'generic') {
        const cell = cellAt(clipOf(sheet, 'idle'), d.t, true);
        drawn = cell >= 0 && L.boss.drawCell({ ...at, id: sheet, cell, ...Death.look(d) });
      } else if (sheet && d.down == null) {
        drawn = L.boss.drawCell({ ...at, id: sheet, cell: cellAt(clipOf(sheet, 'fall'), d.t, true) });
      } else if (sheet) {
        const id = L.boss.bakeCells(`${sheet}:${d.kind}`, sheet, Death.kneelCell(sheet),
          (px, w, h) => Death.bakeDeath(px, w, h, d.kind));
        drawn = L.boss.drawCell({ ...at, id, cell: Death.deathCell(d), alpha: Death.bodyAlpha(d) });
      }
      if (!drawn || d.kind !== 'generic') Death.drawDeath(L.boss.gAboveSprites, sx, d, sy, !!drawn);
    }

    // player — flashes while invulnerable
    const wctx = this.weaponCtx();
    // The blink while protected, twice as fast for its last few steps.
    const blink = FEEL.invulnBlinkFrames / (r.invuln <= FEEL.invulnWarnFrames ? 2 : 1);
    if (!(r.invuln > 0 && Math.floor(r.frame / blink) % 2 === 0)) {
      const p = this.player;
      // A weapon mid-move may pose his whole body (Simon's Whip's body sheet);
      // with nothing drawn for it he is drawn as himself.
      const body = Wpn.bodyArt(wctx);
      // A body with its own plain shape (the Granite Form) replaces him even
      // before it is drawn; the whip's body falls back to him.
      const posed = body && (L.player.drawCell({ ...body, x: sx(body.x), y: sy(body.y) },
        body.shape && ((g) => body.shape(g, sx(body.x), sy(body.y)))) || body.shape);
      const ps = !posed && L.player.draw({
        id: 'player',
        x: sx(p.x), y: sy(p.y + (p.sliding ? PH / 2 : 0)),
        w: 24, h: p.sliding ? PH / 2 : PH,
        facing: p.facing,
        clip: p.clipName ?? playerClip(p), t: p.clipT || 0,
        // THE PLAYER IS ALWAYS THIS BLUE. Equipping a weapon used to recolor
        // the suit from the source boss's palette; that is scrubbed. The suit
        // is the player's identity and does not change, and what you are
        // carrying reads from the hardware drawn on him below.
        palette: PLAYER_PALETTE,
      });
      // Which idle picture he shows, for the Draco-Blaster cannon riding his
      // idle bob. Kept through the invulnerability flicker, when he is not drawn.
      this.idlePic = ps ? (MANIFEST.player?.anims?.idle ?? []).indexOf(Number(ps.frame.name)) : -1;
      // An active attribute flashes its color over the suit. Flashing rather
      // than tinting leaves the suit readable underneath, so a status never
      // makes the player harder to find on a busy screen.
      //
      // ON `gAboveSprites`, NOT `g`. The player has real art now, and within a layer
      // sprites draw above shapes — so every one of these would have gone
      // behind him and silently stopped existing.
      const pf = Attr.statusFlash(this.status);
      if (pf.tint !== null && Math.floor(r.frame / 4) % 2 === 0) {
        L.player.gAboveSprites.fillStyle(pf.tint, 0.45 * pf.alpha * Attr.statusIntensity(this.status));
        L.player.gAboveSprites.fillRect(sx(p.x), sy(p.y + (p.sliding ? 12 : 0)), 24, p.sliding ? 12 : 24);
      }
    }

    /**
     * WEAPONRY IS DRAWN OUTSIDE THE I-FRAME FLASH, and that is the whole fix.
     *
     * This used to sit inside the branch above, so for the 90 frames after
     * every hit the drone, the shield and every summoned ally strobed at 10Hz
     * along with the player. None of them is the player: the flash says "you
     * are briefly invulnerable", and blinking a drone hovering three feet away
     * says nothing at all — it just makes the screen harder to read at exactly
     * the moment the player is trying to recover.
     *
     * Still on the player's layer, so the drone and the shield sit above every
     * world actor with him.
     */
    Wpn.drawWeaponry(L.player.gAboveSprites, sx, wctx);
    // A weapon drawn from its own sheets — the hammer in his hand, its dust
    // behind him — with the frame picked from frame data, so the picture
    // changes on the step the hit lands. Shaken like everything in the world.
    wctx.idlePic = this.idlePic ?? -1;
    Wpn.drawWeaponArt({ effects: L.effects, held: L.held, heldBack: L.heldBack }, sx, sy, wctx);

    /**
     * THE ROOM LOSING POWER. Volt Man's layer-2 sweep ends by flickering the
     * lights and leaving them out, so the bolts that follow arrive in the dark.
     *
     * UNDER the flash rather than over it, and they are opposite gestures on
     * purpose: this one subtracts light from the whole room and holds, the
     * flash adds it and clears. Drawn without the shake for the same reason the
     * flash is — darkness is not an impact.
     *
     * It never reaches full black. At 1.0 the player would lose sight of
     * himself, which is the one thing this game does not do; 0.72 is dark
     * enough that a neon bolt is the brightest thing in the room and light
     * enough that the floor is still readable.
     */
    // A room with its own darkness has already drawn it — see `shadeA`.
    if (this.arena?.dim > 0 && !art?.dim) {
      L.player.g.fillStyle(0x000008, Math.min(0.72, this.arena.dim * 0.72));
      L.player.g.fillRect(0, 0, this.viewW, VIEW_H);
    }
    // ...and the things that EMIT light go on top of it. Volt Man's power-line
    // bolts are the only ones so far, and they are the whole reason the room
    // turned its lights off. They keep the shake, because unlike the flash they
    // are objects in the world rather than light cast across it.
    // THE SAME OFFSET THE REST OF THE FRAME USED. `shakeOffset` re-rolls its
    // random on every call, so calling it a second time here gave the bolts a
    // different displacement from the room they are attached to — during a
    // shake Volt Man's power-line arcs visibly detached from their own
    // conductors. One roll per frame, shared.
    if (!art?.dim) Arena.drawArenaBolts(L.player.g, this.arena, sh);

    // A lightning or arc flash washes the whole room. Drawn on the topmost
    // world layer and WITHOUT the shake offset: light does not shake, and a
    // flash that moved would read as a second impact.
    if (this.arena?.flash > 0) {
      L.player.g.fillStyle(0xBDD6FF, Arena.flashAlpha(this.arena));
      L.player.g.fillRect(0, 0, this.viewW, VIEW_H);
    }

    this.drawDevBoxes(L.held.g, sx, sy);
    for (const l of Object.values(L)) l.end();
  }

  /**
   * THE DEV OVERLAY'S OUTLINES (dev launch, DEBUG HUD on; owner, 11 Nov 2026), one real screen
   * pixel thin. RED is a hurtbox: a body that can be hit (his, a minion's, a boss's).
   * GREEN is a hitbox: something that does the hitting (every shot, a weapon's swing this
   * step, a boss's drawn strike this step, a spike bed). Gold is neither: a pickup or a door.
   */
  drawDevBoxes(g, sx, sy) {
    const lp = this.loupe;
    if (this.loupeCam) {
      // The loupe shows the world under the middle of its box, raised with a climb's camera.
      this.loupeCam.setVisible(!!lp);
      if (lp) this.loupeCam.centerOn(lp.x + lp.w / 2, lp.y + lp.h / 2 + Math.round(this.cam.y || 0));
    }
    if (!(DEV.enabled && DEV.debugHud)) return;
    const thin = 1 / RENDER_SCALE;
    const show = (b, color) => { g.lineStyle(thin, color, 1); g.strokeRect(sx(b.x), sy(b.y), b.w, b.h); };
    const RED = 0xFF2121, GREEN = 0x21FF42, GOLD = 0xFFCE42;
    // The outlines are the fitted shapes the game really tests (systems/shapes.js).
    const all = (rects, color) => { for (const q of rects) show(q, color); };
    all(this.playerHurt(), RED);
    for (const e of this.foes()) if (e.hp > 0) all(e.isBoss || e.def ? this.foeShape(e, Shapes.KIND) : [e], RED);
    for (const b of this.bullets) if (b.life > 0) all(this.shotShape(b, b.enemy ? Shapes.KIND : Shapes.GENEROUS), GREEN);
    for (const b of this.run.meleeBoxes || []) show(b, GREEN);
    for (const b of this.run.bossBoxes || []) show(b, GREEN);
    if (!this.arena) for (const s of this.world.spikes) show(Phys.spikeHurtbox(s), GREEN);
    for (const q of this.pickups) {
      const key = `pickup:${Pickups.pickupLook(q)}`;
      all(Shapes.artRects(key, Shapes.frameAt(key, 'idle', q.anim), { box: q }, Shapes.GENEROUS) ?? [q], GOLD);
    }
    for (const d of this.world.doors) if (d.alive) all(doorShape(this.arena ? this.arena.boss?.id : this.upcoming?.id, d, this.arena ? 'exit' : 'boss'), GOLD);
  }

  /** Open, move or close (null) the dev loupe: a second camera showing the world under `box`, `box.zoom` times bigger. */
  setLoupe(box) {
    this.loupe = box;
    if (!box) { this.loupeCam?.setVisible(false); return; }
    this.loupeCam ??= this.cameras.add(0, 0, 1, 1);
    this.loupeCam.setViewport(box.x * RENDER_SCALE, box.y * RENDER_SCALE, box.w * RENDER_SCALE, box.h * RENDER_SCALE)
      .setZoom(RENDER_SCALE * box.zoom).setBackgroundColor(0x000000).setVisible(true);
  }
}
