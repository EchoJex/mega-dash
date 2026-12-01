import React from 'react';
import { PixelText } from '../core/PixelText.jsx';
import { stroke } from '../core/pixel.js';
import { CELL_W } from '../core/game.js';

/** Words wrapped to the card's width, as the game does (src/scenes/UIScene.js openCards). */
function wrap(text, width) {
  const fit = Math.max(4, Math.floor((width - 4) / CELL_W));
  return String(text).split(' ').reduce((ls, wd) => {
    const last = ls[ls.length - 1];
    if (last && (last + ' ' + wd).length <= fit) ls[ls.length - 1] = last + ' ' + wd; else ls.push(wd);
    return ls;
  }, []).join('\n');
}

/**
 * One card of the level-up hand (src/scenes/UIScene.js buildCardPanel): its colour at 22% with a
 * 1px rim, the title at 26 and the sub-line at 52, each wrapped to the card's width.
 */
export function LevelCard({ x = 0, y = 44, width = 64, height = 74, title, sub, tint = '#5CADD5', onPick, style }) {
  return (
    <div
      role={onPick ? 'button' : undefined}
      onClick={onPick}
      style={{ position: 'absolute', left: Math.round(x), top: y, width, height, cursor: onPick ? 'pointer' : undefined, ...style }}
    >
      <div style={{ position: 'absolute', inset: 0, background: tint, opacity: 0.22 }} />
      {stroke({ x: 0, y: 0, w: width, h: height, color: tint })}
      <PixelText text={wrap(title, width)} x={width / 2} y={26} origin={0.5} align="center" />
      <PixelText text={wrap(sub, width)} x={width / 2} y={52} origin={0.5} align="center" color="var(--ui-ink-sub)" />
    </div>
  );
}
