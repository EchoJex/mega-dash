import Phaser from 'phaser';
import { VIEW_H, viewWidthOf } from '../config/display.js';
import { fitCamera, label, plate } from '../systems/text.js';
import { save, persist, fullReset, saveWiped, SAVE_BREAK } from '../systems/save.js';
import { checkForUpdate, pickChannel, canUpdate, onUpdateMessage } from '../systems/updater.js';
import { DEV } from '../config/dev.js';
import { playMusic, TRACK } from '../systems/music.js';
import { menuBackdrop } from '../systems/menu-backdrop.js';

const LONG_PRESS_MS = 500;
const LAB_HINT_CHIPS = 50;   // the one-time spend-your-chips pop-up (owner, build 1263)

/**
 * Title + results. Doubles as the game-over screen (pass { died, run }).
 * The full Vampire-Survivors style results panel lands in the finishing passes.
 */
export default class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  init(data) { this.died = data?.died; this.won = data?.won; this.run = data?.run; }

  create() {
    const w = viewWidthOf(this.scale), cx = w / 2;
    fitCamera(this, w);
    menuBackdrop(this, w);

    /**
     * THREE STATES, NOT TWO. A run that finished the game reads its own words
     * and its own colour — landing on GAME OVER after beating all seventeen at
     * every layer would be the game's worst-timed lie.
     *
     * A FINAL BOSS IS PLANNED TO OCCUPY THIS MOMENT after release. This screen
     * is the placeholder for it, which is why it says what was achieved rather
     * than trying to feel like an ending.
     */
    const title = this.won ? 'ALL LAYERS CLEAR' : this.died ? 'GAME OVER' : 'MEGA DASH';
    label(this, cx, 46, title,
      { scale: 3, color: this.won ? '#F7D629' : '#5AADD6', origin: 0.5 });
    label(this, cx, 68,
      this.won ? 'EVERY BOSS BEATEN AT LAYERS 1, 2 AND 3'
        : this.died ? '' : 'FIND THE DOOR · BEAT THE BOSS',
      { color: this.won ? '#8C7B31' : '#396B8C', origin: 0.5 });

    if (this.died && this.run) {
      const s = this.run;
      const stats = [
        `SCORE ${Math.floor(s.score)}`,
        `LEVEL ${s.level}   DIST ${Math.floor(s.dist)}m`,
        `KILLS ${s.kills}   BOSSES ${s.bossesDefeated.length}`,
      ];
      stats.forEach((t, i) => label(this, cx, 80 + i * 11, t, { color: '#DEEFFF', origin: 0.5 }));

      // The conversion, itemised. Score alone earns Chips, so even a run that
      // never reaches a boss still buys something in the Hub.
      const c = s.chipsEarned;
      if (c) {
        const parts = [`score ${c.fromScore}`];
        if (c.fromBosses) parts.push(`bosses ${c.fromBosses}`);
        if (c.mult !== 1) parts.push(`x${c.mult.toFixed(2)}`);
        /**
         * 112/122, NOT 116/126. The breakdown line was running UNDER the first
         * button: both are origin 0.5, the plate is ~15px tall so its top edge
         * sits at ~128, and a 126-centred line reaches ~130. Every run has
         * ended on a half-hidden line since the breakdown was added — found by
         * screenshotting the screen rather than by reading the numbers, which
         * is the whole reason CLAUDE.md says to render menu layout.
         */
        label(this, cx, 112, `+${c.total} CHIPS`, { color: '#F7D629', origin: 0.5 });
        label(this, cx, 122, parts.join('  ·  '), { color: '#8C7B31', origin: 0.5 });
      }
    }

    /**
     * THE DEV MENU LIVES HERE AND NOWHERE ELSE — top corner, out of the run of
     * buttons, present only on a DEV MODE launch. Its presence IS the marker
     * that says which branch you launched into; a playtester launch draws
     * nothing here and has no way to reach any of it.
     */
    if (DEV.enabled) {
      this.btn(w - 34, 12, 'DEV', () => this.scene.start('DevMenu'), '#F7D629');
    }
    // The other top corner, mirroring DEV. Present in every launch.
    const audio = this.btn(38, 12, 'OPTIONS', () => this.scene.launch('Audio'));
    // CREDITS sits just right of AUDIO, because the far corner is DEV's.
    const track = this.died && !this.won ? TRACK.gameOver : TRACK.menu;
    const cr = plate(this, 0, 12, 'CREDITS', { color: '#5AADD6', padX: 8, padY: 4 });
    cr.rect.x = cr.txt.x = Math.round(audio.x + audio.width / 2 + 4 + cr.rect.width / 2);
    cr.rect.on('pointerdown', () => this.scene.launch('Credits', { back: track }));
    playMusic(track);

    this.btn(cx, 136, this.won ? 'PLAY AGAIN' : this.died ? 'TRY AGAIN' : 'START', () => {
      if (this.died && !this.won && !save.labHint && save.chips >= LAB_HINT_CHIPS) this.labHint(w);
      else this.scene.start('Game');
    });
    this.btn(cx, 158, `HUB   (${save.chips} chips)`, () => this.scene.start('Hub'));
    this.updateBtn(cx, 176);

    /**
     * THE WIPE IS ANNOUNCED, ALWAYS. Losing a save to a development build is
     * fine; finding out by noticing your chips are gone is not. `saveWiped` is
     * set during the boot that threw the old save away, so this is the first
     * screen after the update that did it — which is exactly when to say so.
     *
     * Gold rather than the note line's usual blue, and it takes the note line
     * over instead of sitting beside it, because nothing else on this screen is
     * worth reading first.
     */
    this.note = label(this, cx, VIEW_H - 24, saveWiped ? SAVE_BREAK.note : '',
      { color: saveWiped ? '#F7D629' : '#396B8C', origin: 0.5 });

    // The Windows app reports update progress on this same line. Cleared on the
    // way out so a message arriving after this screen is gone cannot reach it.
    onUpdateMessage((m) => this.say(m));
    this.events.once('shutdown', () => onUpdateMessage(null));

    label(this, cx, VIEW_H - 12, 'full reset', { color: '#844242', origin: 0.5 })
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => confirm('Wipe ALL saved data and reload?') && fullReset());
  }

  /**
   * UPDATE — tap for main's newest build, long-press to pick a branch channel.
   *
   * This is how builds reach the phone during development, so it lives on the
   * title screen rather than behind a menu. The button renders in the browser
   * too and explains itself there instead of silently doing nothing.
   */
  updateBtn(x, y) {
    const { rect: t } = plate(this, x, y, 'UPDATE', {
      color: canUpdate() ? '#29AD18' : '#396B8C', padX: 8, padY: 3,
    });

    let timer = null, fired = false;
    t.on('pointerdown', () => {
      fired = false;
      timer = this.time.delayedCall(LONG_PRESS_MS, () => {
        fired = true;                       // long-press wins; the tap is cancelled
        this.say(pickChannel() || 'Pick a build channel…');
      });
    });
    const release = () => {
      if (timer) { timer.remove(); timer = null; }
      // "Checking…" and nothing after it. The result — up to date, downloading,
      // no network, a branch build that main cannot install over — arrives as a
      // native toast, because the system installer takes the screen and this
      // label would otherwise sit on "Checking" as the last thing said.
      if (!fired) this.say(checkForUpdate() || 'Checking main… watch for the toast');
    };
    t.on('pointerup', release);
    t.on('pointerout', () => { if (timer) { timer.remove(); timer = null; } });

    label(this, x, y + 12, 'tap: main · hold: pick branch', { color: '#396B8C', origin: 0.5 });
    return t;
  }

  /** Native builds report via toasts; the browser has nowhere else to put this. */
  say(msg) {
    this.note?.setText(msg);
  }

  /**
   * ONCE EVER: "a single time, once at least 50 chips have been obtained, popup
   * after game over screen, when trying to click try again, suggesting to spend
   * chips on upgrades" (owner, build 1263). Chips in hand, so it is always
   * affordable. Marked shown the moment it opens, so closing the app cannot
   * bring it back.
   */
  labHint(w) {
    save.labHint = true; persist();
    // A full-screen veil that swallows taps, so nothing behind it can be pressed.
    this.add.rectangle(0, 0, w, VIEW_H, 0x000000, 0.75).setOrigin(0).setInteractive().setDepth(50);
    const cx = w / 2;
    this.add.rectangle(cx, 104, Math.min(w - 16, 300), 76, 0x101021).setStrokeStyle(1, 0xF7D629).setDepth(51);
    label(this, cx, 80, `YOU HAVE ${save.chips} CHIPS.`, { color: '#F7D629', origin: 0.5, depth: 52 });
    label(this, cx, 92, 'SPEND THEM ON UPGRADES?', { origin: 0.5, depth: 52 });
    for (const [x, text, fn] of [[cx - 52, 'GO TO LAB', () => this.scene.start('Hub')],
      [cx + 52, 'TRY AGAIN', () => this.scene.start('Game')]]) {
      const b = plate(this, x, 120, text, { color: '#5AADD6', padX: 8, padY: 4, stroke: 0x5AADD6 });
      b.rect.setDepth(52); b.txt.setDepth(53);
      b.rect.on('pointerdown', fn);
    }
  }

  btn(x, y, text, fn, colour = '#5AADD6') {
    const { rect } = plate(this, x, y, text, { color: colour, padX: 8, padY: 4 });
    rect.on('pointerdown', fn);
    return rect;
  }
}
