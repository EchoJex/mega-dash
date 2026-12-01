import React from 'react';
import { PixelText } from '../core/PixelText.jsx';
import { stroke } from '../core/pixel.js';
import { TouchPad } from './TouchPad.jsx';

/** Where every control sits at a screen width — the arithmetic in UIScene.create and buildRequip. */
export function padLayout(w) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(v)));
  const padH = 25, padY = 224 - padH;
  const colW = clamp(w * 0.115, 36, 48);
  const actW = clamp(w * 0.17, 52, 78);
  const move = [['left', '◀'], ['upLeft', '◸'], ['upRight', '◹'], ['right', '▶']]
    .map(([id, glyph], i) => ({ id, glyph, x: colW * i, y: padY, w: colW, h: padH }));
  const act = [
    { id: 'jump', glyph: '[ ]', x: w - actW * 2, y: padY, w: actW, h: padH },
    { id: 'fire', glyph: '( )', x: w - actW, y: padY, w: actW, h: padH },
  ];
  const gapL = colW * 4, gapR = w - actW * 2;
  const bw = Math.max(44, Math.min(64, gapR - gapL - 6)), bh = padH - 6;
  const requip = { x: Math.round((gapL + gapR) / 2 - bw / 2), y: 224 - padH - 4, w: bw, h: bh };
  return { colW, actW, padH, move, act, requip };
}

/** The RE-QUIP button between the clusters: a gold-edged box at 62% until a wheel is up. */
export function RequipButton({ x, y, w, h, alpha = 0.62, onClick }) {
  return (
    <div role="button" aria-label="Re-quip" onPointerDown={onClick}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: alpha, cursor: 'pointer', touchAction: 'none' }}>
      {stroke({ x: 0, y: 0, w, h, color: 'var(--ui-gold)' })}
      <PixelText text="RE-QUIP" x={w / 2} y={h / 2} origin={0.5} color="var(--ui-cyan)" />
    </div>
  );
}

/**
 * The bottom strip of the run: ◀ ◸ ◹ ▶ on the left, [ ] jump and ( ) fire on the right,
 * RE-QUIP between them. Sized from the screen width, clamped to fit 320 and not sprawl at 480.
 */
export function ThumbPads({ screenWidth = 480, lit = [], cooldown = 0, requipAlpha = 0.62, onPad, onRequip }) {
  const L = padLayout(screenWidth);
  const on = new Set(lit);
  const pad = (b) => (
    <TouchPad key={b.id} {...b} label={b.id} lit={on.has(b.id)} cooldown={b.id === 'fire' ? cooldown : 0}
      onDown={() => onPad && onPad(b.id, true)} onUp={() => onPad && onPad(b.id, false)} />
  );
  return (
    <>
      {L.move.map(pad)}
      {L.act.map(pad)}
      <RequipButton {...L.requip} alpha={requipAlpha} onClick={onRequip} />
    </>
  );
}
