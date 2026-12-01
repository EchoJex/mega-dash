import React from 'react';
import { PixelText } from '../core/PixelText.jsx';

/** The pause tap in the top-right corner: 18 × 12 at 70% ui-panel, `||` in cyan (UIScene mkTap). */
export function PauseButton({ screenWidth = 480, onClick }) {
  const x = screenWidth - 20, y = 2, w = 18, h = 12;
  return (
    <div role="button" aria-label="Pause" onClick={onClick}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, cursor: onClick ? 'pointer' : undefined }}>
      <div style={{ position: 'absolute', inset: 0, background: 'var(--ui-panel)', opacity: 0.7 }} />
      <PixelText text="||" x={w / 2} y={h / 2} origin={0.5} color="var(--ui-cyan)" />
    </div>
  );
}
