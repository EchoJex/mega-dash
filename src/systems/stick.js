/**
 * THE MOVEMENT STICK (owner, 9 Dec 2026): one half circle on the bottom-left edge with five
 * directions, left to right L, UL, U, UR, R, each a fifth of the half circle, and a dot at its
 * centre. Holding the dot stands still and arms the drop: jump then steps off a platform.
 *
 * `dx` is the thumb's distance right of the centre and `up` its distance above it, in virtual
 * pixels. Below the centre counts as level with it, so the straight sides under the arch are L
 * and R. Returns 'dot', or the direction's index 0-4.
 */
export const STICK_DIRS = [
  { dir: -1, diag: null, glyph: '◀' },
  { dir: -1, diag: 'ul', glyph: '◸' },
  { dir: 0, diag: 'u', glyph: '▲' },
  { dir: 1, diag: 'ur', glyph: '◹' },
  { dir: 1, diag: null, glyph: '▶' },
];

export function stickPart(dx, up, dotR) {
  const h = Math.max(0, up);
  if (Math.hypot(dx, h) <= dotR) return 'dot';
  const a = Math.atan2(h, dx);                       // 0 is straight right, PI straight left
  return 4 - Math.min(4, Math.floor(a / (Math.PI / 5)));
}
