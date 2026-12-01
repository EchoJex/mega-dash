import * as React from 'react';

/** Text in the game's 5×7 capitals, sized and placed like the game's label(). */
export interface PixelTextProps {
  /** The words. Lower case folds to capitals; characters the font lacks show as `?`. `\n` breaks a line. */
  text?: string | number;
  children?: string | number;
  /** Game-pixel x. With x or y set, the text is absolutely placed. */
  x?: number;
  /** Game-pixel y: the glyph top (origin 0) or the block's centre (origin 0.5). */
  y?: number;
  /** 0 = x/y is the top-left; 0.5 = x/y is the centre, as `origin: 0.5` in the game. @default 0 */
  origin?: 0 | 0.5;
  /** Whole multiple of the 7px glyph: 1 body/HUD, 2 headings, 3 the title. @default 1 */
  scale?: 1 | 2 | 3 | 4;
  /** Ink. @default "var(--ui-ink)" */
  color?: string;
  /** @default 1 */
  alpha?: number;
  /** Line alignment inside a multi-line block. The game left-aligns. @default "left" */
  align?: 'left' | 'center' | 'right';
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
}

export declare function PixelText(props: PixelTextProps): JSX.Element;
