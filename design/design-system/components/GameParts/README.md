# GameParts

The game's own interface as drawable parts, for mocking up a screen exactly as the game draws it.

- Mount a part from `window.MegaDash1201` (the bundle `components/bundle.js`), inside a `Screen` (224 game pixels tall, 320 or 480 wide, scaled by a whole number). Positions and sizes are game pixels.
- The parts: `Screen`, `PixelText`, `MenuGrid`, `Plate`, `Popup`, `VolumeSlider`, `LevelCard`, `Hud`, `EnergyBar`, `PauseButton`, `ThumbPads`, `TouchPad`, `RequipButton`, `RequipWheel`, `WheelModule`, `WeaponDisc`, `Sprite`.
- Their numbers (the font, the grid, the wheel's measurements, every boss and weapon) are written from the game's code, so a part cannot drift from the game. Change the game, not a part.
- Lay a screen out from the Screens section, which gives every position on every screen.
- The card draws the title screen and a run's HUD and thumb pads at 320 wide.
