# Screens — every screen of the game, measured from the code

Measured on 1 Dec 2026, after the lettering was set to its true size (6 pixels a letter). The code wins if it moves on: check a screen by drawing it at 320 and 480 wide.

Every number is in game pixels on a 224-tall screen, `w` = screen width (320–480), `cx = w / 2`.
`label(x, y, text, {scale, color, origin})`: origin 0.5 centres the block. `plate(cx, cy, text, {color, padX=6, padY=4, stroke})`: label on a #0D1420 box, width = 6·chars + 2·padX, height = 7 + 2·padY. Caret `>` in #F5D328, centred 8px left of the cursored plate's left edge. Default label ink #E0F0FF.

## Launch (src/scenes/LaunchScene.js) — dev builds only
- menu grid · `MEGA DASH` 3× #5CADD5 at (cx, 34) · `HOW ARE YOU PLAYING` #3A6A8A at (cx, 58)
- plate `DEV MODE` #F5D328 padX 12 padY 5 at (cx, 92), sub `perks, dev menu, debug overlay` #3A6A8A at (cx, 106)
- plate `PLAYTESTER` #2AAB1C at (cx, 140), sub `the shipped game, nothing added` at (cx, 154)
- `BUILD <n>` #2A3A4A at (cx, 212). DEV MODE goes to the dev menu, PLAYTESTER to the title.

## Title (src/scenes/TitleScene.js) — also the results screen
- title 3× at (cx, 46): `MEGA DASH` #5CADD5 / `GAME OVER` #5CADD5 / `ALL LAYERS CLEAR` #F5D328
- sub at (cx, 68): `FIND THE DOOR · BEAT THE BOSS` #3A6A8A (blank after a death; `EVERY BOSS BEATEN AT LAYERS 1, 2 AND 3` #8A7A30 when won)
- after a death: `SCORE n` / `LEVEL n   DIST nm` / `KILLS n   BOSSES n` #E0F0FF at y 80, 91, 102; `+n CHIPS` #F5D328 at 112; `score n  ·  bosses n  ·  x1.25` #8A7A30 at 122
- corner plates padX 8 padY 4 at y 12: `AUDIO` centred x 38; `CREDITS` just right of it (4px gap); `DEV` #F5D328 centred at w−34 (dev launches only)
- plates padX 8 padY 4: `START` / `TRY AGAIN` / `PLAY AGAIN` at (cx, 136); `HUB   (n chips)` at (cx, 158)
- `UPDATE` plate padX 8 padY 3 at (cx, 176), #2AAB1C on a phone, #3A6A8A in a browser; `tap: main · hold: pick branch` #3A6A8A at (cx, 188)
- note line #3A6A8A at (cx, 200); `full reset` #804040 at (cx, 212)
- one-time Lab hint after a death with ≥ 50 chips: black veil 75%, box min(w−16, 300) × 76 centred at (cx, 104), #0D1420 with 1px #F5D328; `YOU HAVE n CHIPS.` gold at 80; `SPEND THEM ON UPGRADES?` at 92; plates `GO TO LAB` (cx−52, 120) and `TRY AGAIN` (cx+52, 120), cyan with cyan stroke

## Credits (src/scenes/CreditsScene.js)
- `CREDITS` 2× #5CADD5 at (cx, 18); lines centred from y 44, 12 apart (a null row is a gap):
  MUSIC #F5D328 · "8BIT TITLE SCREEN" BY JOTH #E0F0FF · OPENGAMEART.ORG/CONTENT/8BIT-TITLE-SCREEN #5CADD5 · CC0 (PUBLIC DOMAIN) #3A6A8A · — · "HERO IMMORTAL" BY TREVOR LENTZ · OPENGAMEART.ORG/CONTENT/HERO-IMMORTAL · CC-BY-SA 3.0 · CREATIVECOMMONS.ORG/LICENSES/BY-SA/3.0 · CUT TO 0:36 FOR GAME OVER, LOOPED AT 0:20 (last three #3A6A8A)
- `BACK` plate padX 10 padY 4 at (cx, 206)

## Audio (src/scenes/AudioScene.js)
- `AUDIO` 2× #5CADD5 at (cx, 28); rows MASTER, MUSIC (switch), SFX (switch) at y 66, 96, 126
- row: name at (cx−138, y−3); ON/OFF plate padX 5 padY 3 at (cx−62, y), ink #2AAB1C / #C04040; bar x cx−36 → cx+94, 4 tall, track #1A2A3A, fill #5CADD5 (#2A3A4A off); knob 4×12 #E0F0FF (#4A5A6A off); `n%` centred at (cx+116, y); caret at (cx−146, y)
- `BACK` plate padX 10 padY 4 at (cx, 170). Steps of 5%.

## Lab (src/scenes/HubScene.js, src/data/upgrades.js)
- `DR. LIGHT'S LAB` 2× #F5D328 at (cx, 8)
- y 26: `CHIPS: n` #E0F0FF at x 4; `LAB n%` #7FA0B8 + ten 4×6 segments (5 apart, y 27; lit ramp #2AAB1C #2AAB1C #5CC02A #8CD028 #B8DC28 #D8D828 #F5D328 #F5A828 #EA6A34 #E11416; unlit #1E2436), the pair centred; `BEST hh:mm:ss` #7FA0B8 right-aligned at w−4
- TOP 40. Robot picture 109×160 (public/lab/robot.png) with a 1px #2C3242 frame. List window left of it, `panelW = min(200, w − 8 − 6 − 109 − 4 − labelW)`, group centred: `x0 = round((w − (panelW + 6 + 109 + 4 + labelW)) / 2)`; robot at x0 + panelW + 6
- zone plates padX 4 padY 3 with a stroke in the zone colour, at robot right + 4: HEAD y 0.098 #E04848, CORE 0.413 #A8B0BC, ARMS 0.539 #E04848, LEGS 0.81 #F5D328 (×160 + 40), OTHER #5CADD5 at the foot of the column; 1px pointer line from the robot's right edge to the plate in the zone colour; open zone plate fill #26304A
- window: #0D1420 at 92%, 1px #4A6A8A; head `<ZONE>  UPGRADES` at (x0+5, 44) in the zone colour; divider at y 53; hint `TAP A ZONE\nTO SEE ITS\nUPGRADES` #7FA0B8 centred; rows from y 57, 12 apart: name padded to `floor((panelW−10)/6)` chars then ` lv/max cost`C or ` lv/max MAX`; ink: picked #FFFFFF, maxed #2AAB1C, affordable = the upgrade's colour, else #555555
- first tap shows the description in a pop-up at the bottom (in the upgrade's colour); a second tap buys. `BACK` plate padX 8 padY 3 at (cx, 214)

## Run HUD and controls (src/scenes/UIScene.js)
- pips 4×6, 1 apart from (5, 5), #5CADD5 / #14243A; EXP traced clockwise round (3, 3, barW+4, 10) in #F5D328 over a #33301A track; max energy 8
- text at (4, 15): `SC 000000  LV1  [DEV]` / `SIDE ARM L1` (`[DEV]` only on a dev launch)
- pause tap (w−20, 2, 18×12) #0D1420 at 70%, `||` #5CADD5
- pads 25 tall from y 199: four movement pads `◀ ◸ ◹ ▶`, colW = clamp(floor(w·0.115), 36, 48); jump `[ ]` and fire `( )`, actW = clamp(floor(w·0.17), 52, 78), from the right edge; 1px #F5D328 border at 70% (100% held), glyph 2× #5CADD5 at 95% (30% held; 40% while the fire pad cools down); cooldown = #05080E at 60% draining from the top
- RE-QUIP between the clusters: width clamp(gap − 6, 44, 64), 19 tall, top at y 195, 1px gold border, cyan `RE-QUIP`, all at 62% until a wheel is up

## Pause
- menu grid at 90% over the run; `PAUSED` 2× #5CADD5 at (cx, 34)
- plates padX 10 padY 4 stacked from y 70, 19 apart: `RESUME` #5CADD5, `AUDIO` #5CADD5, `ABORT RUN` #C04040; then `ends the run and banks your Chips` #6A5A5A at (cx, 119); dev: `dev dials are on the title screen` #6A6A5A at (cx, 129). Caret starts on RESUME.

## Level up
- menu grid at 93%; `LEVEL n` 2× #F5D328 at (cx, 12); `CHOOSE ONE` #5CADD5 at (cx, 30)
- cards: cw = min(64, (w − 16)/n − 4), 4 apart, centred, y 44, 74 tall; fill = tint at 22%, 1px tint rim; title #E0F0FF at y+26, sub #88AABB at y+52, each wrapped to `floor((cw − 4)/6)` letters and centred line by line
- two weapon cards (`short` name, `Lv n -> n+1`, the weapon's colour) + `E-TANK` / `Refill energy` #E11416 + `CHIPS` / `+50` #F5D328
- `REROLL  (n)` #B8DC28 at (cx, 126) only when SALVAGE gives rerolls

## Re-quip wheel
- scrim #2A2E3A: 55% × 55% after a boss, 55% × 25% mid-fight (the whole wheel at 62% mid-fight)
- ring: ellipse centre (cx, 112), rx = min(cx − 22, 96), ry 52, broken 0.34 rad short of horizontal at each side; upper arc cyan 55%, lower 32%; `OFFENSIVE` at (cx, 76), `DEFENSIVE` at (cx, 148), cyan
- modules 26×26, 6 apart, centred on (cx, 112): black #05070C, sword/shield watermark in cyan (75% empty, 16% filled), 2px cyan border running / 1px #2A323C not; trigger bar 22×2 along the bottom; white 4×2 corners when selected; gold rim 2.5 outside when it would take what you hold (90% / 30%) or holds the NEW weapon (85%); abbreviation = first 3 letters of `short` in the weapon's colour at y+5, `L1` #88AABB at y+15
- side arm bench dot at (cx − 35, 40), caption `SIDE ARM  L1` cyan at (cx − 25, 37), only when it is not in a module
- discs r 6 on the arcs in fixed order; equipped ones leave a black dotted ghost; owned 95% (16% mid-fight); picked = 1.5× with a white ring at r+4; NEW = gold halos at r+3 (85%) and r+6 (35%)
- readout: name #E0F0FF at (cx, 172), line #5CADD5 at (cx, 181): `Lv n  OFFENSIVE`, `Lv n  OFF`, `Lv n  FIXED SLOT`, `TAP A SLOT TO EQUIP`, `TAP A WEAPON TO EQUIP`, `CHOOSE A SLOT OR BENCH`, `TIER UP  NOW LV n`, `EMPTY SLOT` / `TAP A WEAPON FROM THE ARC`, `BEAT A BOSS TO RE QUIP`, rank-locked: `OFFENSIVE SLOT 2` / `OFFENSIVE MASTERY OPENS THIS`
- after a boss the HUD text hides; mid-fight it stays. Mid-fight the wheel closes itself after 7 s.
- banner when a boss drops a weapon: `<NAME> ACQUIRED` (+ `\nNEW SLOT OPEN`) #F5D328 at (cx, 44), 2.5 s

## Exit check (walking into the exit door with the re-quip window open)
- menu grid 92%; `LEAVE WITH THIS LOADOUT` #F5D328 at (cx, 26)
- from y 48: `OFFENSIVE` / `DEFENSIVE` #6A6A5A at x 24, then each weapon `NAME  LV n` (+ `  (OFF)`) at x 34, 11 apart, #E0F0FF (#5A6A7A off), `EMPTY` #4A5A6A; 4 extra between classes
- `GO` plate #2AAB1C padX 12 padY 4 at (cx − 52, 202); `BACK` plate padX 10 at (cx + 42, 202); `BACK RETURNS TO THE ROOM, STILL FREE TO RE QUIP` #6A6A5A at (cx, 216)

## World in plain shapes (src/scenes/GameScene.js)
- floor y 184; ground #3A6180 to the bottom with a 2px #8FB8D4 cap; platforms #4D7DA0, 5 thick; spikes #C0C0C8 teeth of about 5px, 7 tall; doors 16×28 on the floor: boss #5CADD5, exit #F5D328, unarmed #4A4A44 at 55%; a live door has a gold pulse 2px round it at 60%–100%, alpha 0.6 + 0.4·sin(step·0.08)
- backdrop = the coming boss's primary at 16% (area-backdrop-*). Feel: walk 1.375 px/step, gravity 0.25, jump −4.875, max fall 7, 100 EXP a level, 8 energy.
