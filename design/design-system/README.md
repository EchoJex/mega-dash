**Mega Dash 12/01 is the one design system for MEGA DASH** (the owner, 1 Dec 2026). It replaces the two older ones, "MEGA DASH" and "MEGA DASH Design System", and the repository's one-page brief: every rule for anything drawn for the game lives here and nowhere else. Its source is `design/design-system/` in the game's repository.

MEGA DASH is a phone game: a 16-bit side-scrolling platformer with Mega Man 2's movement and Vampire Survivors' leveling, built in Phaser and shipped as an Android app and a Windows app. Use this system for anything drawn for it — a boss room, a sprite, a menu, a mockup. **The game's code wins over this page's numbers**, and they are written from it: every token, the boss footprints, the player's clips and the game parts' numbers come from the code by `npm run design:system`, and a check fails while any of them is out of date. `design/TRACKER.md` says what the game should contain; `design/weapon-art/README.md` how a weapon's drawings plug in. If this page and the game disagree, say which line differs.

## The screen

- Draw at the game's own size: `screen-height` (224) tall and `screen-width-min` (320) to `screen-width-max` (480) wide. **Check every design at both widths.** The real screen scales the picture up by a whole number, so place everything on whole pixels and never smooth-scale, rotate or blur.
- Characters stand on `floor-y` (184). The thumb pads cover `pads-top` (199) to the bottom edge, see-through with a thin `ui-gold` border each, so the ground shows behind them; the HUD may use the top `hud-band` (33). Keep anything the player must see between the two.
- A boss room is exactly one screen: walls at both edges, ceiling at the top, the camera never moves.
- Time is counted in steps, 60 a second. "Frames" in a duration means steps. A beat is two seconds (Volt Man's room runs on it).

## The 16-bit look

- **A sprite has up to 15 colors plus see-through.** How it is shaded and outlined is yours to decide (the owner's call, 17 Oct 2026); keep every character and bullet readable against a dark room.
- **Every color is an exact SNES color** (owner, 1 Dec 2026). The SNES keeps 5 bits per channel, so each of R, G and B is one of 32 levels, written in hex by bit replication so white stays `#FFFFFF`: `00 08 10 18 21 29 31 39 42 4A 52 5A 63 6B 73 7B 84 8C 94 9C A5 AD B5 BD C6 CE D6 DE E7 EF F7 FF`. Snap a channel `v` with `c = round(v × 31 ÷ 255)`, then `c × 8 + floor(c ÷ 4)`; it moves 4 at most (`outline` `#0A0A12` became `#080810`). Screen effects the SNES itself could make (a brightness fade, mosaic, color-math translucency) may show colors no palette holds; their results still land on the same levels, and the game makes sure of it by snapping its whole finished picture as the last step (owner, 2 Dec 2026). The game's code, its sprites, the boss rooms' colors and the tokens on this page are all snapped (2 Dec 2026).
- **A boss room's pictures hint at the game its boss's weapon comes from; its music hints at the element** (owner, 22 Oct 2026). The weapon is named in the boss's tracker slice.
- **Rooms keep the SNES's background limit** (owner, 1 Dec 2026): a room is built from 8 × 8 tiles, each tile uses one palette of up to 15 colors plus see-through, and a room has at most 8 such palettes. Within that, rooms build their own ramps and use ordered dithering and row-by-row gradients, the way SNES backgrounds did; a row-by-row gradient may change one palette color or the backdrop per row, as SNES games did. The seven drawn rooms came before this rule: their colors are snapped (2 Dec 2026), but their tiles and palettes stay as they are until the owner picks redrawn variants. Their pictures are in the Rooms asset group.
- **Follow the player's sheet, the seven drawn boss rooms and the picked world pieces of the areas.** A `.sprite` file with no `palette` lines is the older three-color kind and is not an example to follow.
- It is a visual upgrade only: sizes, hit boxes and movement stay exactly as they are.

## Colors that mean something

- **The player wears the colors of the owner's own sprite (17 Dec 2026), and is never tinted or recolored**: a white robot head with a red crest, a cyan visor, blue chest armor and green bands, `player-white`, `player-light`, `player-mid`, `player-dark`, `player-deep` for the body and helmet; `player-red`, `player-redshade` for the crest; `player-blue`, `player-blueshade` for the chest; `player-visor`, `player-visorshine` for the visor; `player-green`, `player-greenshade` for the wrist and shoulder bands. **He has no arm cannon** (owner, 18 Oct 2026): his front arm ends in a hand. What he carries is shown by hardware drawn on him, never by his color. **He is drawn 24 wide and 32 tall** from that sprite; `design/player-art/new-look.md` has the brief for his remaining frames. **He must stay visible in every room**: put him in front of the brightest and busiest part of a room and check.
- **A boss is his two colors.** `boss-<id>-primary` and `boss-<id>-secondary` are his identity; build his 16-bit shades from them. **A boss's sprite is made only when the owner asks for that boss by name**; until then the game draws him as a plain rectangle at his true footprint (the BossFootprints card). Three are drawn and in the game: Strike Man (Fighting), Thorn Man (Grass) and Tempest Man (Water, with the tank on his back and its bar, his jets and the tsunami). Strike Man's and Thorn Man's sheets are in the Sprites asset group.
- **Every boss has a single eye** (owner, 4 Nov 2026): "all bosses will have a common theme of a single 'eye'. This theme should be interpreted with very wide creativity." Strike Man's and Thorn Man's are the examples the owner liked; Thorn Man's is one glowing slit in his hood.
- **A boss's shots must show against his own room.** Proto Mk0's gray shots vanished into his gray bunker, so his and his turrets' shots are `warning-red` with a one-pixel `outline` rim. Check a new room by putting that boss's own shots across it.
- **Red means warning in Proto Mk0's bunker**; keep `warning-red` for that there.
- Minions: `spiglet-primary` and `spiglet-secondary` walk the ground; `pixie-primary` and `pixie-secondary` float; the GUNNER (`gunner-primary`, `gunner-secondary`) flies, stops, and fires a three-shot fan every third stop. All three are drawn and in the game. **Elites swap `outline` for `elite-outline`** and change nothing else (the EliteMinion card); a drawn minion gets a one-pixel gold rim round its drawing. Each boss has his own copy of each minion: SPIGLET's and PIXIE's most common color turns into his primary (Typeless keeps the originals), and the GUNNER, drawn in full color, has its body shaded from his color, with a black eye in the Fire area. Key `3` in a three-color drawing is white in every copy (the Pixie's wings).
- Pickups: the E-Tank is the owner's own heart drawing; EXP is a glow orb, and a drop worth 50 or more wears the big orb, 2.5 times the size.
- **Every menu screen stands on the owner's grid** (29 Nov 2026): `menu-ground` at the edges lifting to `menu-glow` in the middle by ordered dithering, a single-pixel `menu-line` every 7 game pixels and a `menu-line-major` every 14, crossing at the center. The game paints it in `src/systems/menu-backdrop.js`; draw menu mockups on it.
- **Menu inks.** Every word is `ui-text` (#DEEFFF, what the game's lettering really is) unless it has a job: `ui-ink-muted` hints and subtitles, `ui-ink-soft` quiet readouts, `ui-ink-sub` second lines, `ui-go` go and yes, `ui-danger` stop and no, `ui-gold` new. Each of the game's other menu colors has its own `ui-` token with its job; never use a color the list does not have.
- Menus and HUD: `ui-text` on `ui-panel`, `ui-pad` or the room. `ui-cyan` fills health pips (`ui-pip-off` when empty) and marks what is running: **a cyan border means a module is running its weapon, a solid cyan bar across its top means the fire button is aimed at it, and white corners mark the selected module**. `ui-gold` means NEW and only new (the halo on a weapon a boss just dropped) and borders the touch pads. `ui-frame`, `ui-module` and `ui-locked` build the weapon wheel; `ui-scrim` veils the game behind it.

## Sizes and draw order

- Drawing boxes: `grid-player` 24, `grid-minion` 16, `grid-boss` 48, `grid-shot` 16, `grid-pickup` 18 (the most a pickup should fill; its pick-up box stays 7 × 7), `grid-miniboss` 40 (reserved). **The drawing is not the hit box**: the player's hit box is `hitbox-player-w` × `hitbox-player-h` standing and `hitbox-slide-w` × `hitbox-slide-h` sliding, and it stays still while the drawing changes. Never stretch a drawing to fit a box.
- Characters stand with their feet on the floor; bullets are drawn from their middle. The biggest bullet is `shot-max` (8); the rest of its 16-pixel box is for a glow or a trail.
- How the game layers things today, back to front: `depth-background`, `depth-arena`, `depth-world`, `depth-pickups`, `depth-minions`, `depth-bullets`, `depth-boss`, `depth-effects` (a weapon's dust and debris), `depth-heldBack` (the weapon in his FAR hand, drawn behind him a quarter darker by the game, so draw every weapon at full color), `depth-player`, `depth-held` (the weapon in his NEAR hand). Offensive slot 1 is his right hand, slot 2 his left, and his hands stay his own as he turns (owner, 21 Oct 2026); the HUD and pads sit on their own layer above.
- **Draw order is not a fixed rule** (the owner's call, 17 Oct 2026); it follows ordinary 2D practice. Layer by role, in bands set on purpose. What can hurt the player, and the player himself, should read first — by contrast, outline and placement, not only by being on top; a sparse or see-through foreground piece may pass in front of actors. What an actor holds moves with it (near hand in front of the body, far hand behind). Effects sit by what made them. The HUD never moves with the world.

## The area between rooms

A run alternates between areas (an endless strip of ground, pits, spikes and platforms) and one-screen boss rooms.

- **Each slice has its own world pieces**, picked by the owner from variants: a backdrop, ground, platforms, spike bed, boss door, and the exit door in that boss's room. **In the game (13):** Typeless, Fire, Water, Electric, Grass, Fighting, Ice, Ground, Rock, Dark, Dragon, Steel and Ghost. **Paused by the owner (4):** Poison, Flying, Psychic and Bug, because "artistically they could go many ways"; draw nothing for those until the owner settles each. The picks, in the owner's words, are in `design/world-art/README.md`; the code is `src/systems/area-art/`.
- **Painted once, then only placed**, like the rooms: a backdrop is a strip that repeats without a seam (some in layers scrolling at different speeds), plus small moving pictures named once, and everything that moves by itself comes back to where it started on a loop, so it never jumps.
- **A backdrop that tells a story in order is shown by progress, not repeated** (owner, 6 Nov 2026): Steel's assembly line moves through its phases as the time to the boss door runs.
- **Some areas climb** (owner, 9 Nov 2026): Ghost's grave tower is three screens wide and scrolls up, with five full-width walkways as checkpoints and a fog over the play. Draw a climbing area to its own fixed width, never the screen's.
- **The backdrop tells you who is next.** A slice with nothing picked falls back to plain shapes, where `area-backdrop-<id>` is the coming boss's primary, heavily darkened.
- **A pit is only the gap in the ground**, so the ground does all the work. `area-ground` stands apart from every backdrop by brightness alone (at least 2 : 1), and its lit top edge, `area-cap`, is `ground-cap` (2) tall, at least 4.5 : 1 against every backdrop, and always in the top ten rows of the ground band, which the thumb pads never cover. The white player must read against the ground at 4.5 : 1. `tests/contrast.test.js` checks all three.
- Pits are `pit-width-min` to `pit-width-max` wide. Platforms (`area-platform`) are `platform-thickness` (5) thick, `platform-width-min` to `platform-width-max` wide, and sit `platform-rise-min` to `platform-rise-max` above the floor. Spike beds (`area-spike`) are `spike-height` (7) tall and `spike-width-min` to `spike-width-max` wide.
- **Doors are `door-width` × `door-height` (16 × 28)**, standing on the floor. A boss door that will open is `door-boss` with a pulsing `door-halo` edge; one that will not answer yet is `door-unarmed`, with no halo; the exit door out of a room is `door-exit`, gold, to read as a way out. Those are the plain-shapes colors: a picked door is drawn in front of the game's gold pulse, and a door not open yet is the same picture, grayed and see-through.
- The shape of an area leans toward the coming boss (Gale Man's is airy and broken, Granite Man's solid slabs), always within what a jump can clear.

## Text

- Set every word in `text-1x`: the game's own 5×7 capitals (`--font-pixel`), **6 pixels per letter** with its gap, lines 9 apart. Use `text-2x` for headings, `text-3x` for the title, `text-4x` for reading letter detail; only whole multiples stay sharp. (Until 1 Dec 2026 the game drew its letters 7/6 too big; now game and font agree.)
- The font has A–Z, 0–9, space and `. , : ; - + / \ ( ) [ ] ! ? ' " < > = % * # _ | · × → ◀ ▶ ◸ ◹`. Lower case is shown as capitals; anything else, such as `@` or `&`, shows as `?`.
- **Check text and menus by drawing them** at 320 and 480 wide. Working spacing out from the letter size has put things on top of each other three times.
- Names in the game are capitals: BLAZE MAN, SIDE ARM, RE-QUIP.

## Icons

There is no icon set. The movement pads use the font's own arrows (`◀ ▶ ◸ ◹`) and the controls carry small drawn shapes in `ui-icon`. Do not use emoji anywhere.

## Movement and timing

- Everything that moves is a run of finished pictures, each held for a whole number of steps. The player's run is eight pictures over 30 steps; his idle holds a picture for up to 40 steps.
- Screen shake moves the world in whole pixels, never the HUD. A far layer (sky, distant things) moves at 0.3 times the shake.
- Arriving at a boss: the screen fades to black over `warp-out` (three seconds), then the room fades in over `arrival-room`, its furniture over `arrival-furniture`, and the boss beams down over `arrival-beam`.
- Other clocks: `beat` (two seconds), `hold-default` (a sprite frame's hold when its sheet does not say), `invuln` (the flicker after a hit), `slide-tap` (a second jump tap inside it slides instead).

## Who may make what

- **A sprite, a music track or a room is made by Claude only when the owner asks for that one by name.** Each is labeled where it lives and listed in `CLAUDE.md` under AI-made sprites and music.
- Placeholder shapes, terrain, the HUD font and sound effects need no ask.
- **Art is picked from variants** (owner, 5 Nov 2026): "Every type of thing should have a couple questions and/or a few variants to review before getting a label as 'Picked.'" The owner answers and picks in each thing's comment thread on the canvas; only a picked variant is built. The world pieces and the minions and pickups have been picked; the HUD is the group still to come.
- **A canvas is archived once its art is in the game** (owner, 10 Nov 2026), into `design/archive/` in the repository, unpicked variants included, and then removed from Claude, asking the owner first.
- **SpriteCook costs the owner's credits**: use it only when the owner explicitly asks (19 Nov 2026).
- The music is SNES-era chiptune, to match the art.

## Game parts

The game's own interface, drawable in a design: the bundle `components/bundle.js` sets `window.MegaDash1201`. Mount a part with `<x-import component-from-global-scope="MegaDash1201.<Part>" …>`. Each part draws in game pixels, so put it inside a `Screen` (224 tall, 320 or 480 wide) and scale the whole screen by a whole number.

- `Screen`, `PixelText` (with `FONT_CHARS`), `MenuGrid`, `Plate`, `Popup`, `VolumeSlider`, `LevelCard`
- `Hud`, `EnergyBar`, `PauseButton`, `ThumbPads`, `TouchPad`, `RequipButton`
- `RequipWheel`, `WheelModule`, `WeaponDisc`, `Sprite`

The parts read their numbers (the font, the grid, the wheel's measurements, every boss and weapon) from the game's code, so they cannot drift from it. **Every screen of the game, measured from the code**, is in the Screens section: draw a menu from it rather than from memory.

## Weapons and handoffs

- **Drawing a weapon**: the Weapons section. Its timing and hit areas live in the drawing itself.
- **Handing work back to Claude Code**: the Handoff section. A handoff goes straight into the game when every check passes.

## Where things live in the repository

| what | where |
|---|---|
| this system's source: words, colors, parts | `design/design-system/` (`npm run design:system` writes the numbers) |
| what the game should be | `design/TRACKER.md` |
| the words | `design/GLOSSARY.md` |
| sprite sources and built sheets | `design/sprites/*.sprite`, `public/sprites/*.png` |
| how to draw a weapon, and each weapon's brief | `design/weapon-art/` |
| world pieces, minions and pickups, the player, the Lab robot: briefs and picks | `design/world-art/`, `design/minion-art/`, `design/player-art/`, `design/lab-art/` |
| the drawn rooms and their drawing kit | `src/systems/arena-art/` (rooms), `src/systems/area-art/` (areas) |
| finished canvases, unpicked variants included | `design/archive/` |
| past handoffs | `design/handoffs/` |

## Words

The game has its own vocabulary, explained in `design/GLOSSARY.md`: step, beat, layer, slice, room art, pre-drawn, blackout, rim, color ramp. Use those words; a word the glossary lacks is a gap in the glossary.
