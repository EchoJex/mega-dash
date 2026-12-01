import React from 'react';
import { useStepValue, frameAt } from '../core/pixel.js';

/**
 * A frame of a sprite sheet, shown at true size and stepped on the game's 60-a-second clock.
 * Frames are numbered left to right, top to bottom, `cols` to a row.
 * anchor: 'topleft' (x, y = corner), 'bottom' (x = centre, y = feet), 'center', or 'pivot' (the sheet's pivot pixel lands on x, y).
 */
export function Sprite({
  src, frameW = 16, frameH = 16, cols = 0, frames = [0], holds, x, y, anchor = 'topleft', pivot,
  flip = false, playing = true, alpha = 1, step, style, ...rest
}) {
  const auto = useStepValue((s) => frameAt(frames, holds, s), playing && step == null && frames.length > 1);
  const frame = step != null ? frameAt(frames, holds, step) : auto;
  const col = cols ? frame % cols : frame, row = cols ? Math.floor(frame / cols) : 0;
  const placed = x != null || y != null;
  let left = x || 0, top = y || 0, ox = frameW / 2;
  if (anchor === 'bottom') { left -= frameW / 2; top -= frameH; }
  else if (anchor === 'center') { left -= frameW / 2; top -= frameH / 2; }
  else if (anchor === 'pivot' && pivot) { left -= pivot[0]; top -= pivot[1]; ox = pivot[0]; }
  return (
    <div
      style={{
        position: placed ? 'absolute' : 'relative', left: placed ? Math.round(left) : undefined, top: placed ? Math.round(top) : undefined,
        display: placed ? 'block' : 'inline-block', width: frameW, height: frameH, flex: 'none',
        backgroundImage: src ? `url(${src})` : undefined, backgroundRepeat: 'no-repeat',
        backgroundPosition: `${-col * frameW}px ${-row * frameH}px`, imageRendering: 'pixelated',
        transform: flip ? 'scaleX(-1)' : undefined, transformOrigin: `${ox}px 50%`,
        opacity: alpha, pointerEvents: 'none', ...style,
      }}
      {...rest}
    />
  );
}
