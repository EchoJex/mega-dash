import Phaser from 'phaser';
import { VIEW_H, viewWidthOf } from '../config/display.js';
import { fitCamera, label, plate, popup } from '../systems/text.js';
import { CELL_W } from '../systems/font.js';
import { UPGRADES, ZONES, upgradesIn, upgradeLevel, upgradeCost } from '../data/upgrades.js';
import { save, persist } from '../systems/save.js';
import { hexNum } from '../systems/assets.js';
import { playMusic, TRACK } from '../systems/music.js';
import { menuBackdrop } from '../systems/menu-backdrop.js';

/**
 * Dr. Light's Lab — spend Chips on permanent Upgrades.
 *
 * THE ROBOT IS THE MENU (owner, 29 Nov and 1 Dec 2026): the owner's robot in the
 * middle, a label for each body zone beside it, and a list window on the left.
 * Tapping a zone label lists that zone's upgrades; tapping a row shows what it
 * does, and tapping it again buys a rank. The robot is a stand-in cut from the
 * owner's picture (`public/lab/robot.png`) until Claude Design's pixel-art
 * version replaces that file; the labels are the game's, because their words
 * follow the zones in `ZONES`.
 */
const TOP = 40;          // the robot, the labels and the list window start here
const ROW = 12;          // list row pitch: a 7px glyph and room for a thumb
const ADV = CELL_W;      // the font's advance per letter

export default class HubScene extends Phaser.Scene {
  constructor() { super('Hub'); }

  preload() { this.load.image('lab-robot', 'lab/robot.png'); }

  create() {
    playMusic(TRACK.menu);   // same track as the title: carries on, never restarts
    const w = viewWidthOf(this.scale);
    this.w = w;
    // Per visit: Phaser reuses the scene, so nothing picked last time stays picked.
    this.picked = null;
    this.zone = null;
    this.popup = null;
    this.rows = [];
    fitCamera(this, w);
    menuBackdrop(this, w);
    label(this, w / 2, 8, "DR. LIGHT'S LAB", { scale: 2, color: '#F7D629', origin: 0.5 });

    // The top line: Chips on the left, how much of the Lab is bought in the
    // middle, the longest run on the right (the owner's picture's meter and timer).
    this.chipText = label(this, 4, 26, '', { color: '#DEEFFF' });
    this.meterText = label(this, 0, 26, '', { color: '#7B9CB5' });
    this.meter = this.add.graphics();
    const t = save.best || 0;
    const hms = [t / 3600, (t / 60) % 60, t % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
    const best = label(this, 0, 26, `BEST ${hms}`, { color: '#7B9CB5' });
    best.x = w - 4 - best.width;

    // Robot in the middle, labels to its right, list window to its left; the
    // whole group centred, the window as wide as the screen allows up to 200.
    const robot = this.add.image(0, TOP, 'lab-robot').setOrigin(0);
    const rw = robot.width, rh = robot.height;
    const plates = ZONES.map((z) => plate(this, 0, 0, z.name, { color: z.colour, padX: 4, padY: 3, stroke: hexNum(z.colour) }));
    const labelW = Math.max(...plates.map((p) => p.rect.width));
    this.panelW = Math.min(200, w - 8 - 6 - rw - 4 - labelW);
    const x0 = Math.round((w - (this.panelW + 6 + rw + 4 + labelW)) / 2);
    this.panelX = x0;
    robot.x = x0 + this.panelW + 6;
    this.add.rectangle(robot.x - 1, TOP - 1, rw + 2, rh + 2).setOrigin(0).setStrokeStyle(1, 0x293142);

    this.plates = new Map(ZONES.map((z, i) => [z, plates[i]]));
    const lines = this.add.graphics();
    const lx = robot.x + rw + 4;
    ZONES.forEach((z, i) => {
      const p = plates[i];
      // OTHER has no body part: it sits at the foot of the column.
      const y = z.y === null ? TOP + rh - p.rect.height / 2 : Math.round(TOP + z.y * rh);
      p.rect.setPosition(lx + p.rect.width / 2, y);
      p.txt.setPosition(lx + p.rect.width / 2, y);
      if (z.y !== null) {
        lines.fillStyle(hexNum(z.colour), 1).fillRect(robot.x + rw, y, lx - robot.x - rw, 1);
      }
      p.rect.on('pointerdown', () => this.openZone(z));
    });

    // The list window, in the place of the HUD window in the owner's picture.
    this.add.rectangle(x0, TOP, this.panelW, rh, 0x101021, 0.92).setOrigin(0).setStrokeStyle(1, 0x4A6B8C);
    this.head = label(this, x0 + 5, TOP + 4, '', { color: '#DEEFFF' });
    this.add.rectangle(x0 + 1, TOP + 13, this.panelW - 2, 1, 0x4A6B8C).setOrigin(0);
    this.hint = label(this, x0 + this.panelW / 2, TOP + rh / 2, 'TAP A ZONE\nTO SEE ITS\nUPGRADES', { color: '#7B9CB5', origin: 0.5 });

    plate(this, w / 2, VIEW_H - 10, 'BACK', { color: '#5AADD6', padX: 8, padY: 3 })
      .rect.on('pointerdown', () => this.scene.start('Title'));
    this.refresh();
  }

  /** List a zone's upgrades, cheapest first, in the window. */
  openZone(z) {
    this.zone = z;
    this.picked = null;
    for (const r of this.rows) { r.t.destroy(); r.hit.destroy(); }
    this.rows = upgradesIn(z).map((u, i) => {
      const y = TOP + 17 + i * ROW;
      const t = label(this, this.panelX + 5, y, '', { color: '#DEEFFF' });
      // The tap area is a plain box over the whole row, so it always lines up
      // with what is drawn (bug of build 1274: taps missed the right column's rows).
      const hit = this.add.rectangle(this.panelX + 2, y - 2, this.panelW - 4, ROW - 1, 0x000000, 0.001)
        .setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.tap(u));
      return { u, t, hit };
    });
    this.refresh();
  }

  /**
   * READ, THEN BUY (owner, 30 Nov 2026). The first tap on a row picks it and
   * shows its description; a second tap on the same row buys a rank. A tap on
   * another row picks that one instead, so a look never costs Chips.
   */
  tap(u) {
    if (this.picked === u) this.buy(u);
    this.picked = u;
    this.refresh();
    // Always at the bottom, so it never covers the Chips counter (owner, 30 Nov 2026).
    popup(this, this.w, u.desc(upgradeLevel(save, u.id)), u.color, 0);
  }

  buy(u) {
    const lv = upgradeLevel(save, u.id);
    if (lv >= u.maxLv) return;
    const cost = upgradeCost(u, lv);
    if (save.chips < cost) return;
    save.chips -= cost;
    save.upgrades[u.id] = lv + 1;
    persist();
    this.refresh();
  }

  refresh() {
    this.chipText.setText(`CHIPS: ${save.chips}`);

    // How much of the Lab is bought: ten segments, like the meter in the picture.
    const all = UPGRADES.reduce((n, u) => n + u.maxLv, 0);
    const own = UPGRADES.reduce((n, u) => n + Math.min(u.maxLv, upgradeLevel(save, u.id)), 0);
    const share = all ? own / all : 0;
    this.meterText.setText(`LAB ${Math.round(share * 100)}%`);
    const mx = Math.round(this.w / 2 - (this.meterText.width + 4 + 50) / 2);
    this.meterText.x = mx;
    const g = this.meter.clear(), bx = mx + this.meterText.width + 4;
    const RAMP = [0x29AD18, 0x29AD18, 0x5ABD29, 0x8CCE29, 0xB5DE29, 0xD6D629, 0xF7D629, 0xF7A529, 0xE76B31, 0xDE1018];
    for (let i = 0; i < 10; i++) {
      g.fillStyle(i < Math.round(share * 10) ? RAMP[i] : 0x212139, 1).fillRect(bx + i * 5, 27, 4, 6);
    }

    for (const [z, p] of this.plates) p.rect.setFillStyle(z === this.zone ? 0x29314A : 0x101021, 1);
    this.hint.setVisible(!this.zone);
    this.head.setText(this.zone ? `${this.zone.name}  UPGRADES` : '');
    if (this.zone) this.head.setTint(hexNum(this.zone.colour));

    const chars = Math.floor((this.panelW - 10) / ADV);
    for (const { u, t } of this.rows) {
      const lv = upgradeLevel(save, u.id);
      const maxed = lv >= u.maxLv;
      const cost = maxed ? 0 : upgradeCost(u, lv);
      const right = ` ${lv}/${u.maxLv} ${maxed ? 'MAX' : `${cost}C`}`;
      // A mastery drops the word its name ends in; the rest is trimmed to fit.
      const name = u.name.replace(/ MASTERY$/, '').slice(0, Math.max(4, chars - right.length));
      t.setText(name.padEnd(chars - right.length) + right);
      t.setTint(hexNum(u === this.picked ? '#FFFFFF'
        : maxed ? '#29AD18' : save.chips >= cost ? u.color : '#525252'));
    }
  }
}
