import React from 'react';

const dash = (c, on = 4, off = 3, dir = 'to right') =>
  `repeating-linear-gradient(${dir}, ${c} 0 ${on}px, transparent ${on}px ${on + off}px)`;

/**
 * The game's screen: 224 game pixels tall, 320–480 wide, scaled up by a whole number.
 * Children are placed in game pixels. `guides` draws the HUD band (33), floor (184) and pads line (199).
 */
export function Screen({
  width = 480, height = 224, scale = 2, background = 'var(--menu-ground)', guides = false,
  children, style, innerStyle, ...rest
}) {
  const s = Math.max(1, Math.round(scale));
  return (
    <div style={{ position: 'relative', width: width * s, height: height * s, overflow: 'hidden', flex: 'none', ...style }} {...rest}>
      <div
        data-md-screen=""
        style={{
          position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden', background,
          transform: s === 1 ? undefined : `scale(${s})`, transformOrigin: '0 0',
          imageRendering: 'pixelated', fontFamily: 'var(--font-pixel)', color: 'var(--ui-ink)',
          WebkitFontSmoothing: 'none', userSelect: 'none', ...innerStyle,
        }}
      >
        {children}
        {guides && (
          <>
            <div style={{ position: 'absolute', left: 0, top: 33, width, height: 1, background: dash('var(--ui-ink)'), pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', left: 0, top: 184, width, height: 1, background: 'var(--ui-cyan)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', left: 0, top: 199, width, height: 1, background: dash('var(--ui-gold)'), pointerEvents: 'none' }} />
          </>
        )}
      </div>
    </div>
  );
}
