/**
 * EVERY COLOUR IS AN EXACT SNES COLOUR (owner, 1 Dec 2026). The SNES has 5 bits
 * a channel: 32 levels of red, green and blue. Written in hex they are the level
 * times 8 plus a quarter of the level (so level 31 is FF and white stays white):
 * 00 08 10 18 21 29 31 39 42 4A 52 5A 63 6B 73 7B 84 8C 94 9C A5 AD B5 BD C6 CE D6 DE E7 EF F7 FF.
 *
 * The one copy of that rule, used by the game, the sprite build and the design
 * system's numbers. A channel moves 4 at most.
 */
export const snesLevel = (v) => {
  const c = Math.round(Math.max(0, Math.min(255, v)) * 31 / 255);
  return c * 8 + (c >> 2);
};

/** '#RRGGBB' -> the nearest SNES colour, '#RRGGBB' in capitals. */
export const snesSnap = (hex) => '#' + [1, 3, 5]
  .map((i) => snesLevel(parseInt(hex.slice(i, i + 2), 16)).toString(16).padStart(2, '0'))
  .join('').toUpperCase();

/** True when a '#RRGGBB' colour is already on the SNES grid. */
export const onGrid = (hex) => snesSnap(hex) === hex.toUpperCase();

/**
 * THE FINAL PICTURE IS SNAPPED TOO (owner, 2 Dec 2026). Things the game mixes
 * as it runs (see-through menus, fades, the wheel's veil, the Electric room's
 * blackout) can land between the levels, the way a SNES's own colour mixing
 * never did. So the browser runs every pixel of the finished picture through a
 * lookup of this same rule, after all drawing: a filter on the game's canvas,
 * three 256-entry tables, no game code involved. Remove the call in main.js to
 * turn it off.
 */
export function snapScreen() {
  // A quarter level over the target, so the browser lands on it whether it rounds
  // its answer back to 0-255 or cuts the fraction off (Chromium cuts it).
  const table = Array.from({ length: 256 }, (_, v) => +Math.min(1, (snesLevel(v) + 0.25) / 255).toFixed(6)).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  svg.innerHTML = '<filter id="snes" color-interpolation-filters="sRGB"><feComponentTransfer>'
    + ['R', 'G', 'B'].map((c) => `<feFunc${c} type="discrete" tableValues="${table}"/>`).join('')
    + '</feComponentTransfer></filter>';
  const css = document.createElement('style');
  css.textContent = '#app canvas{filter:url(#snes)}';
  document.body.append(svg);
  document.head.append(css);
}
