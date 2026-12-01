import React from 'react';
import { PixelText } from '../core/PixelText.jsx';
import { stroke } from '../core/pixel.js';

/**
 * One thumb pad: see-through, a thin ui-gold border at 70%, its glyph at 2× in cyan.
 * Held: the border goes to full strength and the glyph fades to a ghost (UIScene litPad).
 * `cooldown` (0–1) lays the fire pad's draining dark fill over it.
 */
export function TouchPad({ x = 0, y = 199, w = 48, h = 25, glyph = '▶', lit = false, cooldown = 0, onDown, onUp, label }) {
  const ch = Math.round((h - 2) * Math.max(0, Math.min(1, cooldown)));
  const glyphAlpha = lit ? 0.3 : cooldown > 0 ? 0.4 : 0.95;
  const up = (e) => { if (onUp) onUp(e); };
  return (
    <div
      role="button"
      aria-label={label || glyph}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); if (onDown) onDown(e); }}
      onPointerUp={up}
      onPointerCancel={up}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, cursor: 'pointer', touchAction: 'none' }}
    >
      {stroke({ x: 0, y: 0, w, h, color: 'var(--ui-gold)', alpha: lit ? 1 : 0.7 })}
      <PixelText text={glyph} scale={2} x={w / 2} y={h / 2} origin={0.5} color="var(--ui-cyan)" alpha={glyphAlpha} />
      {ch > 0 && <div style={{ position: 'absolute', left: 1, top: h - 1 - ch, width: w - 2, height: ch, background: 'var(--ui-cooldown)', opacity: 0.6 }} />}
    </div>
  );
}
