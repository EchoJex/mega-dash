import React from 'react';
import { WHEEL } from '../core/game.js';
import { PixelText } from '../core/PixelText.jsx';
import { stroke, rect } from '../core/pixel.js';

const CYAN = 'var(--ui-cyan)', GOLD = 'var(--ui-gold)', { MOD } = WHEEL;

/** The sword watermark of an offensive module (UIScene drawSword), centered on cx, cy, s = 16. */
function sword(cx, cy, s, a) {
  const b = Math.round(s * 0.5);
  return [
    rect(cx - 1, cy - b, 3, Math.round(s * 0.62), CYAN, a, 'blade'),
    rect(cx - Math.round(s * 0.34), cy + 1, Math.round(s * 0.68) + 1, 2, CYAN, a, 'guard'),
    rect(cx - 1, cy + 3, 3, Math.round(s * 0.24), CYAN, a, 'grip'),
    rect(cx - 3, cy + Math.round(s * 0.42), 7, 2, CYAN, a, 'pommel'),
  ];
}

/** The shield watermark of a defensive module (UIScene drawShield), tapering in whole-pixel steps. */
function shield(cx, cy, s, a) {
  const w = Math.round(s * 0.66), h = Math.round(s * 0.8);
  const x = cx - Math.round(w / 2), y = cy - Math.round(h / 2);
  const flat = Math.round(h * 0.52);
  const out = [rect(x, y, w, flat, CYAN, a, 'top')];
  const steps = 4, band = Math.max(1, Math.round((h - flat) / steps));
  for (let i = 0; i < steps; i++) {
    const iw = Math.max(2, w - Math.round(((i + 1) / steps) * (w - 2)));
    out.push(rect(cx - Math.round(iw / 2), y + flat + i * band, iw, band, CYAN, a, 'b' + i));
  }
  return out;
}

/** A padlock: shackle arch over a body with a keyhole (UIScene drawPadlock), centered on x, y. */
export function padlock(x, y, s, alpha = 1, key = 'lock') {
  const lw = Math.max(1, s * 0.15);
  return (
    <svg key={key} width={s * 2} height={s * 2} viewBox={`${-s} ${-s} ${s * 2} ${s * 2}`}
      style={{ position: 'absolute', left: x - s, top: y - s, overflow: 'visible', opacity: alpha, pointerEvents: 'none' }}>
      <path d={`M ${-s * 0.3} ${-s * 0.2} A ${s * 0.3} ${s * 0.3} 0 0 1 ${s * 0.3} ${-s * 0.2}`} fill="none" stroke="var(--ui-padlock)" strokeWidth={lw} />
      <rect x={-s * 0.42} y={-s * 0.04} width={s * 0.84} height={s * 0.6} fill="var(--ui-padlock)" />
      <rect x={-s * 0.08} y={s * 0.14} width={s * 0.16} height={s * 0.24} fill="var(--ui-scrim)" />
    </svg>
  );
}

/**
 * One square loadout module of the re-quip wheel. Black, with a sword or shield watermark; the
 * border IS the state: cyan 2px = carrying something and running it, dark frame = not running,
 * a cyan bar along the bottom = the fire button is aimed here, white corners = selected,
 * a gold outline = would take what you hold (or holds the NEW weapon).
 */
export function WheelModule({
  x = 0, y = 0, mark = 'sword', abbr, color = '#E0F0FF', level, filled, off = false,
  aimed = false, selected = false, wanted = null, fresh = false, swipe = false,
  rankLocked = false, locked = false, lockAlpha = 1, onClick,
}) {
  const has = filled != null ? filled : !!abbr;
  const running = has && !off && !rankLocked;
  const markA = rankLocked ? 0.16 : !has ? 0.75 : 0.16;
  const cx = MOD / 2, cy = MOD / 2;
  return (
    <div role="button" onClick={onClick}
      style={{ position: 'absolute', left: x, top: y, width: MOD, height: MOD, cursor: onClick ? 'pointer' : undefined }}>
      {rect(0, 0, MOD, MOD, 'var(--ui-module)', 1, 'body')}
      {mark === 'sword' ? sword(cx, cy, 16, markA) : shield(cx, cy, 16, markA)}
      {running
        ? stroke({ x: 0.5, y: 0.5, w: MOD - 1, h: MOD - 1, width: 2, color: CYAN, alpha: 0.95, key: 'edge' })
        : stroke({ x: 0.5, y: 0.5, w: MOD - 1, h: MOD - 1, width: 1, color: 'var(--ui-frame)', alpha: rankLocked ? 0.4 : 0.8, key: 'edge' })}
      {aimed && running && rect(2, MOD - 4, MOD - 4, 2, CYAN, 0.95, 'trigger')}
      {selected && [[0, 0], [MOD - 4, 0], [0, MOD - 2], [MOD - 4, MOD - 2]].map(([dx, dy], i) => rect(dx, dy, 4, 2, '#FFFFFF', 0.95, 'c' + i))}
      {wanted && stroke({ x: -2.5, y: -2.5, w: MOD + 4, h: MOD + 4, color: GOLD, alpha: wanted === 'open' ? 0.9 : 0.3, key: 'want' })}
      {fresh && stroke({ x: -2.5, y: -2.5, w: MOD + 4, h: MOD + 4, color: GOLD, alpha: 0.85, key: 'fresh' })}
      {swipe && stroke({ x: -2, y: -2, w: MOD + 4, h: MOD + 4, width: 2, color: GOLD, alpha: 0.95, key: 'aim' })}
      {has && abbr && <PixelText text={String(abbr).slice(0, 3)} x={cx} y={5} origin={0.5} color={color} alpha={off ? 0.4 : 1} />}
      {has && level != null && <PixelText text={`L${level}`} x={cx} y={15} origin={0.5} color="var(--ui-ink-sub)" alpha={off ? 0.4 : 1} />}
      {(locked || rankLocked) && padlock(cx, cy, MOD * 0.4, lockAlpha)}
    </div>
  );
}
