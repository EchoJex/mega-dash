/*
 * The game's roster: bosses, weapons and the re-quip ring's order, written from the
 * game's code into game.js by `npm run design:system`, so they cannot drift.
 * Lower-case exports, so they stay off the design-system namespace.
 */
export { bossList, bossById, weaponList, weaponById, arcOrder } from './game.js';

/** Readable ink for a fill: Rec. 709 luma over 140 takes dark ink (src/systems/text.js inkFor). */
export function inkFor(hex) {
  if (!hex) return '#E0F0FF';
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140 ? '#0A0A12' : '#E0F0FF';
}
