import React from 'react';
import { MENU_GRID } from '../core/game.js';

/** The menu grid's colours, screen edge (first) to the glow in the middle (last). src/systems/menu-backdrop.js */
const GRID = MENU_GRID;   // written from src/systems/menu-backdrop.js into game.js
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function pick(rp, v, x, y) {
  const n = rp.length - 1;
  const f = Math.max(0, Math.min(n, v * n));
  let i = Math.floor(f);
  if (f - i > bayer(x, y)) i++;
  return rp[Math.min(n, i)];
}
const cache = new Map();

/** Paint the grid at a screen width exactly as the game does (224 tall), as a PNG data URL. */
export function paintMenuGrid(w) {
  if (cache.has(w)) return cache.get(w);
  if (typeof document === 'undefined') return '';
  const H = 224, STEP = GRID.step;
  const BG = GRID.ground.map(hex), MINOR = GRID.line.map(hex), MAJOR = GRID.major.map(hex);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, H), d = img.data;
  const cx = w / 2, cy = H / 2, ox = Math.round(cx), oy = Math.round(cy);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / (w * 0.42), dy = (y - cy) / (H * 0.55);
      const t = Math.max(0, 1 - Math.hypot(dx, dy));
      const gx = (((x - ox) % (2 * STEP)) + 2 * STEP) % (2 * STEP);
      const gy = (((y - oy) % (2 * STEP)) + 2 * STEP) % (2 * STEP);
      const rp = gx === 0 || gy === 0 ? MAJOR : gx === STEP || gy === STEP ? MINOR : BG;
      const c = pick(rp, t, x, y), i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL();
  cache.set(w, url);
  return url;
}

/**
 * The owner's grid every menu screen stands on: navy at the edges lifting to a glow in the
 * middle by ordered dithering, a faint line every 7 pixels and a brighter one every 14.
 */
export function MenuGrid({ width = 480, height = 224, alpha = 1, onClick, style }) {
  const url = paintMenuGrid(width);
  return (
    <div
      onClick={onClick}
      style={{
        position: 'absolute', left: 0, top: 0, width, height, opacity: alpha,
        backgroundColor: 'var(--menu-ground)', backgroundImage: url ? `url(${url})` : undefined,
        backgroundSize: `${width}px 224px`, backgroundRepeat: 'no-repeat', imageRendering: 'pixelated', ...style,
      }}
    />
  );
}
