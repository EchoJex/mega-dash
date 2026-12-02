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
