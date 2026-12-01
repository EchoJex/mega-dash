import * as React from 'react';

/**
 * The game's screen — 224 game pixels tall, 320 to 480 wide, scaled by a whole number.
 * Children are positioned in game pixels.
 * @startingPoint section="Screens" subtitle="An empty 480×224 game screen on the menu grid" viewport="960x448"
 */
export interface ScreenProps {
  /** Game-pixel width. Check every design at 320 and 480. @default 480 */
  width?: number;
  /** Game-pixel height. The game is always 224; other values are for specimen crops only. @default 224 */
  height?: number;
  /** Whole-number scale to the real screen. Never fractional. @default 2 */
  scale?: number;
  /** CSS background of the playfield. @default "var(--menu-ground)" */
  background?: string;
  /** Draw the HUD band (y 33), floor (y 184) and thumb-pad line (y 199). @default false */
  guides?: boolean;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  /** Style for the inner game-pixel layer. */
  innerStyle?: React.CSSProperties;
}

export declare function Screen(props: ScreenProps): JSX.Element;
