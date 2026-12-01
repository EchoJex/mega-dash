import React from 'react';
import { PixelText, textSize } from '../core/PixelText.jsx';
import { stroke } from '../core/pixel.js';

/**
 * A label on a filled plate — the game's one button treatment (src/systems/text.js plate()).
 * Give cx/cy to centre it on a game-pixel point, as the game does; leave them out for flow layout.
 */
export function Plate({
  text, cx, cy, color = 'var(--ui-cyan)', bg = 'var(--ui-panel)', padX = 6, padY = 4, alpha = 1,
  stroke: edge = null, scale = 1, cursored = false, onClick, style, ...rest
}) {
  const t = textSize(text, scale);
  const w = t.w + padX * 2, h = t.h + padY * 2;
  const placed = cx != null || cy != null;
  const left = placed ? Math.round(Math.round(cx || 0) - w / 2) : undefined;
  const top = placed ? Math.round(Math.round(cy || 0) - h / 2) : undefined;
  return (
    <div
      role={onClick ? 'button' : undefined}
      onClick={onClick}
      style={{
        position: placed ? 'absolute' : 'relative', left, top, width: w, height: h, flex: 'none',
        display: placed ? 'block' : 'inline-block', cursor: onClick ? 'pointer' : undefined, ...style,
      }}
      {...rest}
    >
      <div style={{ position: 'absolute', inset: 0, background: bg, opacity: alpha }} />
      {edge && stroke({ x: 0, y: 0, w, h, color: edge })}
      <PixelText text={text} scale={scale} color={color} x={padX} y={padY} />
      {cursored && <PixelText text=">" x={-8} y={h / 2} origin={0.5} color="var(--ui-gold)" />}
    </div>
  );
}
