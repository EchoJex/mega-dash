import React from 'react';
import { stroke } from '../core/pixel.js';
import { padlock } from './WheelModule.jsx';

/**
 * A weapon out on the re-quip ring: a 6px disc in its boss's colour. Owned ones burn at 95% in the
 * Post Boss wheel and drop to 16% mid-fight; a picked one swells 1.5× with a white ring; the weapon
 * a boss just dropped wears the gold halo (NEW, and nothing else). `ghost` is the black, dotted
 * silhouette an equipped weapon leaves on the ring.
 */
export function WeaponDisc({
  x = 0, y = 0, r = 6, color = '#5CADD5', outline = 'var(--outline)', alpha = 0.95,
  picked = false, fresh = false, locked = false, ghost = false, lockAlpha = 1, onClick, title,
}) {
  if (ghost) {
    const n = Math.round(Math.PI * r), dots = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      dots.push(<div key={i} style={{ position: 'absolute', left: Math.round(x + Math.cos(a) * r) - 0.5, top: Math.round(y + Math.sin(a) * r) - 0.5, width: 1, height: 1, background: '#FFFFFF', opacity: 0.9 * lockAlpha }} />);
    }
    return (
      <>
        <div style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: '#000000', opacity: lockAlpha }} />
        {dots}
      </>
    );
  }
  const rr = picked ? r * 1.5 : r;
  const touch = Math.max(r, 9);
  return (
    <>
      {fresh && !locked && stroke({ x: x - r - 3, y: y - r - 3, w: (r + 3) * 2, h: (r + 3) * 2, color: 'var(--ui-gold)', alpha: 0.85, round: true, key: 'h1' })}
      {fresh && !locked && stroke({ x: x - r - 6, y: y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, color: 'var(--ui-gold)', alpha: 0.35, round: true, key: 'h2' })}
      <div style={{ position: 'absolute', left: x - rr, top: y - rr, width: rr * 2, height: rr * 2, opacity: alpha, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: locked ? 'var(--ui-locked)' : color }} />
        {stroke({ x: 0, y: 0, w: rr * 2, h: rr * 2, width: picked ? 3 : 1, color: picked ? '#FFFFFF' : outline, round: true })}
      </div>
      {picked && stroke({ x: x - r - 4, y: y - r - 4, w: (r + 4) * 2, h: (r + 4) * 2, color: '#FFFFFF', alpha: 0.9, round: true, key: 'pk' })}
      {locked && padlock(x, y, r * 1.5, lockAlpha)}
      <div role="button" title={title} onClick={onClick}
        style={{ position: 'absolute', left: x - touch, top: y - touch, width: touch * 2, height: touch * 2, borderRadius: '50%', cursor: onClick ? 'pointer' : undefined }} />
    </>
  );
}
