/**
 * THE MENUS' GRID — the owner's blank grid picture (29 Nov 2026), redrawn in
 * game pixels: "The blank grid image attached should be the background for all
 * of the main menu interface", on every menu screen in place of the plain dark
 * blue. Measured off the picture: a near-black navy, faint lines every 7 game
 * pixels and a brighter one every 14, both lifting toward a soft glow in the
 * middle. The glow is ordered dithering, like the boss rooms, never a blur.
 *
 * Painted once per screen width and kept, so every menu after the first costs
 * nothing.
 */
import { VIEW_H } from '../config/display.js';
import { Raster, ramp, pick } from './arena-art/pixels.js';

/** Each colour runs from the screen's edge (first) to the glow in the middle (last). */
export const MENU_GRID = {
  ground: ['#000810', '#080818', '#081021'],
  // The lines were toned down to about half their measured brightness (owner,
  // bug of build 1274: the grid had poor contrast with the text over it), as in
  // fix A of the comparison the owner picked on 1 Dec 2026.
  line: ['#081021', '#101829', '#182131'],
  major: ['#182129', '#212939', '#293142'],
  step: 7,   // a faint line every `step` pixels, a bright one every 2 * step
};
const BG = ramp(MENU_GRID.ground), MINOR = ramp(MENU_GRID.line), MAJOR = ramp(MENU_GRID.major);
const STEP = MENU_GRID.step;

function paint(w) {
  const r = new Raster(w, VIEW_H);
  const cx = w / 2, cy = VIEW_H / 2;
  // Lines are counted from the middle, so the glow sits on a crossing at any width.
  const ox = Math.round(cx), oy = Math.round(cy);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / (w * 0.42), dy = (y - cy) / (VIEW_H * 0.55);
      const t = Math.max(0, 1 - Math.hypot(dx, dy));
      const gx = ((x - ox) % (2 * STEP) + 2 * STEP) % (2 * STEP);
      const gy = ((y - oy) % (2 * STEP) + 2 * STEP) % (2 * STEP);
      const rp = gx === 0 || gy === 0 ? MAJOR : gx === STEP || gy === STEP ? MINOR : BG;
      r.set(x, y, pick(rp, t, x, y));
    }
  }
  return r.flush();
}

/** The grid as a full-screen image at the back of `scene`. Chain `.setInteractive()` to swallow taps. */
export function menuBackdrop(scene, w, alpha = 1) {
  const key = `menu-grid-${w}`;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, paint(w));
  return scene.add.image(0, 0, key).setOrigin(0).setAlpha(alpha);
}
