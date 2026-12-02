import Phaser from 'phaser';
import { VIEW_H, viewWidthOf } from '../config/display.js';
import { fitCamera, label, plate } from '../systems/text.js';
import { playMusic, TRACK } from '../systems/music.js';
import { menuBackdrop } from '../systems/menu-backdrop.js';

/**
 * CREDITS — who made what the game borrows, opened from the title screen.
 *
 * An overlay, like AUDIO, so opening it from GAME OVER keeps the run's results
 * underneath. It plays the credits track once, and BACK gives the screen that
 * opened it its own track again (`back`).
 *
 * A track under CC-BY-SA owes its title, its author as he asks to be named,
 * where it came from and its licence wherever the game is shared. This screen
 * is where the game itself says so; the tracker's `bgm` lines say it in full.
 * The font has no long dash, so the lines use `-` and `·`.
 */
const LINES = [
  ['MUSIC', '#F7D629'],
  ['"8BIT TITLE SCREEN" BY JOTH', '#DEEFFF'],
  ['OPENGAMEART.ORG/CONTENT/8BIT-TITLE-SCREEN', '#5AADD6'],
  ['CC0 (PUBLIC DOMAIN)', '#396B8C'],
  null,
  ['"HERO IMMORTAL" BY TREVOR LENTZ', '#DEEFFF'],
  ['OPENGAMEART.ORG/CONTENT/HERO-IMMORTAL', '#5AADD6'],
  ['CC-BY-SA 3.0', '#396B8C'],
  ['CREATIVECOMMONS.ORG/LICENSES/BY-SA/3.0', '#396B8C'],
  ['CUT TO 0:36 FOR GAME OVER, LOOPED AT 0:20', '#396B8C'],
];

export default class CreditsScene extends Phaser.Scene {
  constructor() { super('Credits'); }
  init(data) { this.back = data?.back ?? TRACK.menu; }

  create() {
    const w = viewWidthOf(this.scale), cx = w / 2;
    fitCamera(this, w);
    menuBackdrop(this, w).setInteractive();
    label(this, cx, 18, 'CREDITS', { scale: 2, color: '#5AADD6', origin: 0.5 });
    LINES.forEach((l, i) => l && label(this, cx, 44 + i * 12, l[0], { color: l[1], origin: 0.5 }));
    playMusic(TRACK.credits);

    const { rect } = plate(this, cx, VIEW_H - 18, 'BACK', { color: '#5AADD6', padX: 10, padY: 4 });
    rect.on('pointerdown', () => this.close());
    // Esc on key UP, as AUDIO does: the key-down must not reach anything else first.
    this.input.keyboard?.on('keyup-ESC', () => this.close());
    this.input.keyboard?.on('keydown-ENTER', () => this.close());
  }

  close() {
    playMusic(this.back);
    this.scene.stop();
  }
}
