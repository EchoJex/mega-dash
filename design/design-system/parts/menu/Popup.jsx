import React from 'react';
import { PixelText, textSize } from '../core/PixelText.jsx';
import { stroke } from '../core/pixel.js';

/** Break a sentence into lines of at most 40 characters, as the game's popup() does. */
export function wrap40(text) {
  const lines = [''];
  for (const wd of String(text).split(' ')) {
    if ((lines[lines.length - 1] + ' ' + wd).trim().length > 40) lines.push('');
    lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + wd).trim();
  }
  return lines.join('\n');
}

/**
 * A sentence in a box, on the half of the screen away from what was just tapped
 * (src/systems/text.js popup()). It never blocks a tap; the game removes it after 4.5 s.
 */
export function Popup({ text, color = 'var(--ui-ink)', screenWidth = 480, at = 'bottom', style }) {
  if (!text) return null;
  const body = wrap40(text);
  const t = textSize(body);
  const bw = Math.min(screenWidth - 16, t.w + 14), bh = t.h + 12;
  const x = Math.round((screenWidth - bw) / 2);
  const y = at === 'top' ? 26 : 224 - 26 - bh;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: bw, height: bh, pointerEvents: 'none', zIndex: 10, ...style }}>
      <div style={{ position: 'absolute', inset: 0, background: 'var(--ui-panel)', opacity: 0.97 }} />
      {stroke({ x: 0, y: 0, w: bw, h: bh, color })}
      <PixelText text={body} x={7} y={6} color={color} />
    </div>
  );
}
