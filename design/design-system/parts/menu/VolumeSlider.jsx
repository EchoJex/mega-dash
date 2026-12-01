import React from 'react';
import { PixelText } from '../core/PixelText.jsx';
import { Plate } from './Plate.jsx';

/**
 * One row of the AUDIO screen (src/scenes/AudioScene.js): name, an ON/OFF switch for MUSIC and SFX,
 * a bar you touch or drag anywhere along, and the percentage. `cx` is the screen's centre.
 */
export function VolumeSlider({ cx = 240, y = 66, name = 'MASTER', value = 1, on, cursored = false, onChange, onToggle }) {
  const live = on === undefined ? true : !!on;
  const x0 = cx - 36, x1 = cx + 94, bw = x1 - x0;
  const v = Math.max(0, Math.min(1, value));
  const hit = React.useRef(null);
  const drag = React.useRef(false);
  const from = (e) => {
    const r = hit.current.getBoundingClientRect();
    const pad = (r.width * 6) / (bw + 12);
    const nv = (e.clientX - r.left - pad) / (r.width - pad * 2);
    if (onChange) onChange(Math.round(Math.max(0, Math.min(1, nv)) / 0.05) * 0.05);
  };
  return (
    <>
      <PixelText text={name} x={cx - 138} y={y - 3} />
      {on !== undefined && (
        <Plate text={live ? 'ON' : 'OFF'} cx={cx - 62} cy={y} padX={5} padY={3}
          color={live ? 'var(--ui-go)' : 'var(--ui-danger)'} onClick={onToggle} />
      )}
      <div style={{ position: 'absolute', left: x0, top: y - 2, width: bw, height: 4, background: 'var(--ui-slider-track)' }} />
      <div style={{ position: 'absolute', left: x0, top: y - 2, width: bw * v, height: 4, background: live ? 'var(--ui-cyan)' : 'var(--ui-slider-off)' }} />
      <div style={{ position: 'absolute', left: x0 + bw * v - 2, top: y - 6, width: 4, height: 12, background: live ? 'var(--ui-ink)' : 'var(--ui-empty)' }} />
      <PixelText text={`${Math.round(v * 100)}%`} x={cx + 116} y={y} origin={0.5} color={live ? 'var(--ui-ink)' : 'var(--ui-empty)'} />
      <div
        ref={hit}
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); from(e); }}
        onPointerMove={(e) => { if (drag.current) from(e); }}
        onPointerUp={() => { drag.current = false; }}
        style={{ position: 'absolute', left: x0 - 6, top: y - 11, width: bw + 12, height: 22, cursor: 'pointer', touchAction: 'none' }}
      />
      {cursored && <PixelText text=">" x={cx - 146} y={y} origin={0.5} color="var(--ui-gold)" />}
    </>
  );
}
