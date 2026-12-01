/*
 * The game's parts, for Claude Design to draw screens with exactly as the game does.
 * `npm run design:system` bundles this file into ../components/bundle.js, which sets
 * window.MegaDash1201. Each part reads the game's numbers from core/game.js, which the
 * same command writes from the game's code, so a part cannot drift from the game.
 */
export { RequipButton, ThumbPads } from './controls/ThumbPads.jsx';
export { TouchPad } from './controls/TouchPad.jsx';
export { FONT_CHARS, PixelText } from './core/PixelText.jsx';
export { Screen } from './core/Screen.jsx';
export { EnergyBar } from './hud/EnergyBar.jsx';
export { Hud } from './hud/Hud.jsx';
export { PauseButton } from './hud/PauseButton.jsx';
export { LevelCard } from './menu/LevelCard.jsx';
export { MenuGrid } from './menu/MenuGrid.jsx';
export { Plate } from './menu/Plate.jsx';
export { Popup } from './menu/Popup.jsx';
export { VolumeSlider } from './menu/VolumeSlider.jsx';
export { Sprite } from './sprites/Sprite.jsx';
export { RequipWheel } from './wheel/RequipWheel.jsx';
export { WeaponDisc } from './wheel/WeaponDisc.jsx';
export { WheelModule } from './wheel/WheelModule.jsx';
