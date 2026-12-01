import React from 'react';
import { PixelText } from '../core/PixelText.jsx';
import { EnergyBar } from './EnergyBar.jsx';
import { PauseButton } from './PauseButton.jsx';

/**
 * The run's HUD in the top band: energy pips with the EXP ring, then
 * `SC 000000  LV1  [DEV]` and the aimed weapon at (4, 15), and the pause tap top-right.
 */
export function Hud({
  screenWidth = 480, hp = 8, maxHp = 8, exp = 0, score = 0, level = 1,
  weapon = 'SIDE ARM', weaponLevel = 1, dev = false, debugLine, onPause, hidden = false,
}) {
  const text = `SC ${String(Math.floor(score)).padStart(6, '0')}  LV${level}${dev ? '  [DEV]' : ''}\n`
    + `${weapon} L${weaponLevel}${debugLine ? `\n${debugLine}` : ''}`;
  return (
    <>
      {!hidden && <EnergyBar hp={hp} maxHp={maxHp} exp={exp} />}
      {!hidden && <PixelText text={text} x={4} y={15} />}
      <PauseButton screenWidth={screenWidth} onClick={onPause} />
    </>
  );
}
