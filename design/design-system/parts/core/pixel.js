import React from 'react';

/*
 * Shared helpers for the MEGA DASH components. Lower-case exports only, so they stay
 * off the design-system namespace.
 */

let BUNDLE_BASE = null;
try {
  const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
  if (s && /_ds_bundle/.test(s)) BUNDLE_BASE = new URL('assets/', s).href;
} catch (e) { /* not in a browser */ }

/** URL of a file in this system's assets/ folder. Override with window.MegaDashAssets = '<url>/assets/'. */
export function assetUrl(path) {
  const base = (typeof window !== 'undefined' && window.MegaDashAssets) || BUNDLE_BASE || '../../assets/';
  return base.replace(/\/?$/, '/') + path;
}

/**
 * A Phaser stroke: a line `width` game pixels wide, centered on the edge of the rectangle
 * (or circle, with round) x, y, w, h. The game draws at its render density, so a centered
 * 1px stroke really does straddle the edge.
 */
export function stroke({ x, y, w, h, width = 1, color, alpha = 1, round = false, key }) {
  return React.createElement('div', {
    key,
    style: {
      position: 'absolute', left: x - width / 2, top: y - width / 2,
      width: w + width, height: h + width, boxSizing: 'border-box',
      border: `${width}px solid ${color}`, opacity: alpha,
      borderRadius: round ? '50%' : 0, pointerEvents: 'none',
    },
  });
}

/** A filled rectangle in game pixels. */
export function rect(x, y, w, h, color, alpha = 1, key, extra) {
  return React.createElement('div', {
    key,
    style: { position: 'absolute', left: x, top: y, width: w, height: h, background: color, opacity: alpha, pointerEvents: 'none', ...extra },
  });
}

const REDUCE = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const reducedMotion = () => REDUCE;

/* One shared 60-steps-a-second clock for every animated piece on the page. */
const subs = new Set();
let raf = 0, t0 = 0;
function loop(now) {
  if (!t0) t0 = now;
  const step = Math.floor((now - t0) / (1000 / 60));
  subs.forEach((f) => f(step));
  raf = subs.size ? requestAnimationFrame(loop) : 0;
}

/** Re-render only when `fn(step)` changes. `step` counts game steps (60 a second). */
export function useStepValue(fn, active = true) {
  const [v, setV] = React.useState(() => fn(0));
  const fnRef = React.useRef(fn);
  fnRef.current = fn;
  React.useEffect(() => {
    if (!active || REDUCE || typeof requestAnimationFrame === 'undefined') return undefined;
    const f = (s) => { const nv = fnRef.current(s); setV((old) => (old === nv ? old : nv)); };
    subs.add(f);
    if (!raf) raf = requestAnimationFrame(loop);
    return () => { subs.delete(f); };
  }, [active]);
  return v;
}

/** Which frame of a clip shows at `step`, given each frame's hold in steps. */
export function frameAt(frames, holds, step) {
  if (!frames || frames.length < 2) return frames ? frames[0] : 0;
  const hs = frames.map((_, i) => (holds && holds[i]) || 5);
  const total = hs.reduce((a, b) => a + b, 0);
  let t = ((step % total) + total) % total;
  for (let i = 0; i < frames.length; i++) { if (t < hs[i]) return frames[i]; t -= hs[i]; }
  return frames[0];
}
