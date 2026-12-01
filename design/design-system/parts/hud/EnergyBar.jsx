import React from 'react';
import { rect } from '../core/pixel.js';

/**
 * Energy pips, one per point of max energy, with EXP as a gold line tracing the bar's outline
 * clockwise from its top-left corner (src/scenes/UIScene.js update / strokeProgress).
 */
export function EnergyBar({ hp = 8, maxHp = 8, exp = 0, x = 5, y = 5 }) {
  const pipW = 4, pipH = 6, gap = 1;
  const barW = maxHp * (pipW + gap) - gap;
  const rx = x - 2, ry = y - 2, rw = barW + 4, rh = pipH + 4;
  let left = Math.max(0, Math.min(1, exp)) * (rw + rh) * 2;
  const seg = (len) => { const d = Math.min(left, len); left -= Math.max(0, d); return Math.max(0, d); };
  const top = seg(rw), right = seg(rh), bottom = seg(rw), lft = seg(rh);
  const T = 'var(--ui-exp-track)', G = 'var(--ui-gold)';
  return (
    <>
      {rect(rx, ry, rw, 1, T, 1, 't1')}
      {rect(rx + rw - 1, ry, 1, rh, T, 1, 't2')}
      {rect(rx, ry + rh - 1, rw, 1, T, 1, 't3')}
      {rect(rx, ry, 1, rh, T, 1, 't4')}
      {top > 0 && rect(rx, ry, top, 1, G, 1, 'g1')}
      {right > 0 && rect(rx + rw - 1, ry, 1, right, G, 1, 'g2')}
      {bottom > 0 && rect(rx + rw - bottom, ry + rh - 1, bottom, 1, G, 1, 'g3')}
      {lft > 0 && rect(rx, ry + rh - lft, 1, lft, G, 1, 'g4')}
      {Array.from({ length: maxHp }, (_, i) =>
        rect(x + i * (pipW + gap), y, pipW, pipH, i < hp ? 'var(--ui-cyan)' : 'var(--ui-pip-off)', 1, 'p' + i))}
    </>
  );
}
