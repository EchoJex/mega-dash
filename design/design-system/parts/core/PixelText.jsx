import React from 'react';
import { FONT_CHARS as CHARS, CELL_W, LINE_PITCH } from './game.js';

/** Every character the game's font can draw (src/systems/font.js). Anything else shows as `?`. */
export const FONT_CHARS = CHARS;
const CHARSET = new Set(FONT_CHARS);

/** Upper-case fold, and `?` for anything the font lacks — exactly what the game's fold() does. */
export function fold(s) {
  return String(s == null ? '' : s).toUpperCase().split('')
    .map((c) => (c === '\n' || CHARSET.has(c) ? c : '?')).join('');
}

/** Layout size of a label in game pixels: CELL_W (6) per letter, 7 tall, lines LINE_PITCH (9) apart. */
export function textSize(str, scale = 1) {
  const lines = fold(str).split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * CELL_W * scale;
  const h = (lines.length * LINE_PITCH - 2) * scale;
  return { w, h, lines };
}

/**
 * Text in the game's 5×7 capitals, measured like the game's label().
 * Give x/y (game pixels) to place it absolutely; origin 0.5 centres the block on x/y.
 */
export function PixelText({
  children, text, x, y, origin = 0, scale = 1, color = 'var(--ui-ink)', alpha = 1,
  align = 'left', style, ...rest
}) {
  const str = text != null ? String(text)
    : (typeof children === 'string' || typeof children === 'number' ? String(children) : '');
  const { w, h, lines } = textSize(str, scale);
  const placed = x != null || y != null;
  const c = origin === 0.5;
  return (
    <div
      style={{
        position: placed ? 'absolute' : 'relative',
        left: placed ? Math.round((x || 0) - (c ? w / 2 : 0)) : undefined,
        top: placed ? Math.round((y || 0) - (c ? h / 2 : 0)) : undefined,
        width: w, height: h, color, opacity: alpha,
        display: placed ? 'flex' : 'inline-flex', flexDirection: 'column', gap: 2 * scale,
        fontFamily: 'var(--font-pixel)', fontSize: 7 * scale, lineHeight: `${8 * scale}px`,
        fontWeight: 400, letterSpacing: 0, whiteSpace: 'pre', textAlign: align,
        WebkitFontSmoothing: 'none', flex: 'none', ...style,
      }}
      {...rest}
    >
      {lines.map((l, i) => <div key={i} style={{ height: 7 * scale, overflow: 'visible' }}>{l}</div>)}
    </div>
  );
}
