# MEGA DASH — DESIGN BRIEF

**Read this before drawing anything for this game.** It is the game's look and its limits
on one page, written for Claude Design and for anyone else drawing for MEGA DASH. Every
number here was read out of the game's own code on 6 Oct 2026, and checked against it again on 27 Nov 2026.

If this page and `CLAUDE.md` disagree, `CLAUDE.md` is right and this page is the bug.
What the game SHOULD contain is `design/TRACKER.md`; the words used here are explained in
`design/GLOSSARY.md`. The **MEGA DASH design system** in Claude Design is built from this
page: when this page changes, update it too (link at the bottom).

---

## 1. The screen

- **224 pixels tall, 320 to 480 wide** depending on the phone. Everything is drawn one game
  pixel at a time and then scaled up by a whole number, so nothing is ever blurred, rotated
  smoothly or placed between pixels. **Draw and check every screen at both 320 and 480.**
- **The floor line is at y = 184.** Below it is a 40-pixel band, and the thumb pads cover
  its lower part (y = 199 to 224). The top 33 pixels can carry the HUD text.
  Anything the player must see happen goes between the two.
- **A boss room is exactly one screen**: walls at both edges, ceiling at y = 0, the camera
  never moves. The whole fight is always in view.
- **One clock: 60 steps a second.** "Frames" in a duration means steps. A beat is two
  seconds (Volt Man's room runs on it).

## 2. The look — 16-bit, SNES era (the owner's call, 29 Sep 2026)

- **A sprite has up to 15 colours plus see-through.** How it is shaded and outlined is
  yours to decide, by the owner's call (17 Oct 2026) — keep every character and bullet
  readable against a dark room.
- **Colours are free.** Snapping to the SNES's 32 levels per channel is optional.
- **Rooms are richer than sprites** and have no colour cap: the approved rooms build their
  own ramps and use ordered dithering and row-by-row gradients, as SNES backgrounds did.
- **The examples to follow** are the player's sheet (`public/sprites/player.png`, source
  `design/sprites/player.sprite`), the drawn boss rooms (`src/systems/arena-art/`, seven so far:
  Typeless, Fire, Water, Electric, Grass, Fighting and Ghost) and the picked world pieces of the
  areas between them (`src/systems/area-art/`, thirteen slices so far). A `.sprite` file with no
  `palette` lines is the older three-colour kind — not an example.
- **It is a visual upgrade, not a feel change.** Sizes, collision and movement stay as
  they are.

## 3. Colours that carry meaning

- **The player** is a white suit with a `#3CBCFC` accent (visor and helmet
  fin), twelve colours in all. He is **never tinted or recoloured**, and must stay visible
  in every room — put him in front of the brightest and busiest part of each room and check.
  **He has no arm cannon** (owner, 18 Oct 2026): his front arm ends in a hand. What he carries
  is shown as weapon hardware drawn on him (so far the Nullfire Drone, the Torrent Cannon's
  tank, Frost Guard and the Sinister Stare's shroud), never by changing his colours.
- **A boss's primary and secondary are his identity**; his 16-bit shades are built from
  them. His **shots must show against his own room**: Proto Mk0's are warning red `#FF4A32`
  with a one-pixel near-black **rim**, because grey shots vanished into his grey bunker.
- **Every boss has a single eye** (the owner, 4 Nov 2026): "all bosses will have a common
  theme of a single 'eye'. This theme should be interpreted with very wide creativity."
  Strike Man's and Thorn Man's are the examples the owner liked.
- **Elite minions** wear a gold outline `#F5D328` instead of the near-black one. A minion
  drawn as a sheet gets a one-pixel gold rim round its drawing, frame by frame, so one drawing
  serves both forms: never draw a separate elite.
- **Red means warning in Proto Mk0's bunker** and is kept for that.

| boss | type | primary | secondary | footprint (w×h) |
|---|---|---|---|---|
| PROTO MK0 | Typeless | `#687380` | `#2E3338` | 14×19 |
| BLAZE MAN | Fire | `#E11416` | `#141414` | 32×42 |
| TEMPEST MAN | Water | `#145DBD` | `#F5C518` | 27×36 |
| VOLT MAN | Electric | `#F5D328` | `#5B21B6` | 30×40 |
| THORN MAN | Grass | `#2AAB1C` | `#5C4033` | 32×43 |
| FROST MAN | Ice | `#A0EFE7` | `#FFFFFF` | 33×44 |
| STRIKE MAN | Fighting | `#EA6A34` | `#7C2D12` | 38×44 |
| VENOM MAN | Poison | `#A926D9` | `#84CC16` | 31×41 |
| QUAKE MAN | Ground | `#A76625` | `#D9B56A` | 35×47 |
| GALE MAN | Flying | `#5CADD5` | `#F8FAFC` | 27×36 |
| PSI MAN | Psychic | `#EA43BD` | `#F9A8D4` | 28×37 |
| SWARM MAN | Bug | `#B8DC28` | `#4D5C1A` | 29×38 |
| GRANITE MAN | Rock | `#5F443A` | `#A8A296` | 36×48 |
| WRAITH MAN | Ghost | `#A68DD8` | `#2A1F4A` | 29×38 |
| DRAKE MAN | Dragon | `#C3225D` | `#6B1220` | 35×46 |
| ECLIPSE MAN | Dark | `#2A273F` | `#DC2626` | 32×42 |
| ALLOY MAN | Steel | `#B2BABD` | `#4B5563` | 35×46 |

Minions, all three drawn and in the game: **SPIGLET** (ground) `#788850` / `#2E3520`, 14×14 ·
**PIXIE** (air) `#309888` / `#10332E`, 12×12 · **GUNNER** (air, moves and stops, fires a
three-shot fan every third stop) `#309888` / `#4E5668`, 12×12. These tables are copies of
`src/data/bosses.js` and `src/data/minions.js`; the code wins if they ever differ.

- **Each slice has its own copy of each minion.** SPIGLET's and PIXIE's most common colour turns
  into that boss's primary (Typeless keeps the originals). The GUNNER is drawn in full colour, and
  each area's copy shades its body from that boss's colour, with a black eye in the Fire area.
- **Key `3` in a three-colour drawing is white in every copy** (the Pixie's wings).
- **Pickups:** the E-Tank is the owner's own heart drawing; EXP is a glow orb, and a drop worth 50
  or more wears the big orb, 2.5 times the size. A boss's EXP bursts out in a spray of both.

## 4. Sizes

| kind | drawing box | notes |
|---|---|---|
| player | 24×24 | hit box 12×22 standing, 16×11 sliding |
| minion | 16×16 | elites share the box and the art |
| boss | 48×48 | his hit box is the footprint above |
| miniboss | 32×32 | reserved, nothing uses it yet |
| shot | 16×16 | the biggest shot is an 8-pixel ball; the rest is room for a glow or trail |
| pickup | 18×18 | the most a pickup should fill (owner, 10 Nov 2026); its pick-up box stays 7×7, big orb or small |
| weapon art | set per sheet | a weapon's own sheets (the hammer in his hand, its dust): sizes, pivots, timing and hit areas are in `design/weapon-art/<weapon>.md` |

- **The drawing is not the hit box.** The hit box stays still while the drawing changes, so
  draw the silhouette freely inside the box; never stretch a drawing to fit a hit box.
- Characters stand with their **feet on the floor line**; bullets are drawn from their
  middle.
- **Bosses stay plain rectangles at their true footprint** until the owner asks for that
  boss's sprite by name. Do not invent silhouettes. Three are drawn and in the game: Strike Man
  (Fighting, asked for 31 Oct 2026, brief `design/weapon-art/strike.md`), Thorn Man (Grass,
  4 Nov 2026, `design/weapon-art/thorn.md`) and Tempest Man (Water, picked on his canvas and in
  the game 16 Nov 2026: body 16 with the tank on his back and its bar, his jets, and the tsunami).
- **The area between rooms** is built from fixed sizes: doors 16×28, spike beds 7 tall and 12 to 24
  wide, platforms 5 thick and 28 to 52 wide, pits 22 to 39 wide. A pit is only the gap in the
  ground, so the ground must stand apart from every area backdrop by brightness alone (2 : 1), and
  its lit 2-pixel top edge, which shows every pit edge, by 4.5 : 1, in the top ten rows of the ground
  band where no thumb pad covers it (`tests/contrast.test.js`). Nothing drawn changes a size, a
  position or a hit box.

## 5. The areas between rooms (`src/systems/area-art/`)

- **Each slice has its own world pieces**: a backdrop, ground, platforms, spike bed, boss door, and
  the exit door in that boss's room. The owner picks them from variants on a canvas, about six
  slices at a time; `design/world-art/README.md` keeps every pick in the owner's words.
- **In the game (13):** Typeless, Fire, Water, Electric, Grass, Fighting, Ice, Ground, Rock, Dark,
  Dragon, Steel and Ghost. **Paused by the owner (4):** Poison, Flying, Psychic and Bug, because
  "artistically they could go many ways". Draw nothing for those four until the owner settles each.
- **Painted once, then only placed**, like the rooms. A backdrop is a strip that repeats without a
  seam (some in layers scrolling at different speeds, for depth), plus small moving pictures
  named once. **Everything that moves by itself comes back to where it started on a loop**, so a
  moving picture never jumps.
- **A backdrop that tells a story in order is shown by progress, not repeated** (owner, 6 Nov
  2026). Steel's assembly line is the first: each stretch takes its phase from how much of the
  time to the boss door has run.
- **Some areas climb instead of running left to right** (owner, 9 Nov 2026: "i will soon be adding
  verticality to several levels"). Ghost's grave tower is the first: three screens wide, scrolling
  up, with five walkways the width of the tower as checkpoints and a fog over the play. Draw a
  climbing area to its own fixed width, never the screen's.
- **The game still draws a door's gold pulse; the art draws the door in front of it.** A door that
  is not open yet is the same picture, greyed and see-through.

## 6. Draw order, back to front

background → **room art** → ground, spikes, doors → pickups → minions → bullets → boss →
a weapon's dust and debris → the weapon in his far hand (a quarter darker) → **player** → the weapon in
his near hand → HUD and thumb pads (a
separate layer above the game).

That is how the game layers things today (`DEPTH` in `src/config/display.js`). **It is not a
fixed rule**: by the owner's call (17 Oct 2026), draw order follows ordinary 2D practice.

- **Layer by role, in bands set on purpose**: far background, room, terrain, things to
  collect, enemies, shots, the player, effects, then the HUD on its own layer.
- **What can hurt the player, and the player himself, should read first** — by contrast,
  outline and placement, not only by being on top. A foreground piece (a pillar, a wisp of
  mist) may pass in front of actors if it is sparse or see-through.
- **What belongs to an actor moves with it**: a weapon in the near hand in front of the body,
  anything in the far hand behind it; a hit flash or glow on top of what it belongs to.
- **Effects sit by what made them**: dust behind the feet, sparks over the impact.
- **The HUD never moves with the world** and sits above it.

## 7. Drawing a boss room so it goes straight into the game

- **A room hints at the game its boss's weapon comes from.** The owner's words
  (22 Oct 2026): "Boss Arena visual cues will allude to the weapons game origin. Boss Arena
  musical theming will allude to the element itself." The weapon is named in the boss's
  tracker slice (the Rock boss's is Kirby's Rock form; the Typeless bunker's field asks for Nullfire
  Drones lying about). The music follows the element instead.
- **Everything that moves is drawn ahead of time.** Paint each moving thing once, into
  numbered frames or small named pieces, while the room builds behind the warp's black.
  While playing, a room may only pick a frame and a position for each piece. **Never repaint
  pixels one at a time during play** — that is what a phone cannot afford. A looping effect
  in the approved rooms is 4 to 32 frames.
- **Use the game's own drawing kit** so the code moves across as written:
  `src/systems/arena-art/pixels.js` (raster painting, dithering, row gradients, `frames`,
  `pieces`) and the stage in `src/systems/arena-art/index.js` (`S.layer`, `S.image`,
  `S.tile`, `S.rect`, `S.crops`, `S.pool`). A room is one function `(S, arena, viewW)` that
  returns `{ update(arena) }`, plus the lists of hazards and ground effects it draws itself.
- **Read the room's real state** — the room in `src/systems/arena.js`, the fight in `src/systems/bossFights.js` — and use their
  names (`turrets`, `panels`, `cover`, `rails`). A demo may need stand-in movement to show
  something; **label every stand-in "not to be built"**.
- **Warnings the game draws must stay visible**, such as the flashing bar on a bag Strike
  Man is about to punch.
- **Shake:** a `far` layer (sky, distant things) moves at 0.3 times the screen shake,
  everything else moves fully, always in whole pixels.
- **Arrival:** the room fades in over one second, its furniture over the next, then the
  boss beams down. Put furniture on `furn` layers so it fades on its own beat.
- **Blackout:** in a room that loses power, everything that gives off light is drawn after
  the darkness so it keeps glowing; the boss and minions darken but stay in front of it.
  The player and shots are never darkened.
- **Furniture lives in the room's file.**
- **Budgets measured on the approved rooms:** 0.9 to 2.5 thousandths of a second per frame
  in a browser slowed to a sixth of its speed (the old plain rooms: 0.7), and about 7KB of
  download each. A new room should land in that range.

## 8. Text and menus

- **Every menu screen stands on the owner's grid** (29 Nov 2026): a near-black navy with a faint
  single-pixel line every 7 game pixels and a brighter one every 14, crossing at the centre, lifting to
  a soft dithered glow in the middle (`src/systems/menu-backdrop.js`; its colours are the `menu-`
  tokens in the design system). Draw menu mockups on it.
- **One 5×7 pixel font, capitals only.** It has A–Z, 0–9, space and
  `. , : ; - + / \ ( ) [ ] ! ? ' " < > = % * # _ | · × → ◀ ▶ ◸ ◹`. Lower case becomes upper
  case; anything else (`@`, `&`, `$`…) shows as `?`.
- **Check text and menus by drawing them**, at 320 and 480 wide. Working spacing out from
  the letter size has put things on top of each other three times.
- Touch targets are for thumbs: the movement and action pads are 25 pixels tall along the
  bottom edge, see-through, each with a thin yellow border.

## 9. Who may make what

- **A sprite or a music track is made by Claude only when the owner asks for that one by
  name**, in the conversation. Rooms likewise: the owner asks for a room by name. Each made
  asset is labelled where it lives and listed in `CLAUDE.md` (*AI-made sprites and music*).
- Placeholder shapes, terrain, the HUD font and sound effects need no ask.
- **Art is picked from variants** (owner, 5 Nov 2026): "Every type of thing should have a couple
  questions and/or a few variants to review before getting a label as 'Picked.'" The variants go on
  a canvas; the owner answers and picks in each thing's comment thread; only a picked variant is built.
  The world pieces (section 5) and the minions and pickups have been picked; the HUD is the group
  still to come.
- **A canvas is archived once its art is in the game** (owner, 10 Nov 2026), into
  `design/archive/`, with its pages, its pictures and the owner's words from its threads, unpicked
  variants included. It is then removed from Claude, asking the owner first.
- **SpriteCook costs the owner's credits**: use it only when the owner explicitly asks
  (19 Nov 2026). The Water boss's tsunami came from it.
- Music is SNES-era chiptune, matching the art.

## 10. Handing work to Claude Code

- **A weapon's art has its own page: `design/weapon-art/README.md`.** Its timing and hit
  areas are drawn into its sheets, the handoff is the `.sprite` files plus a `HANDOFF.md`
  note, and by the owner's call it goes into the game as soon as it passes the checks.

- **Show the worst moments before asking for approval**: layer 3, every hazard at once, a
  blackout or flood, and the player and the boss's own shots across the room — at 320 and
  480 wide.
- **Hand off as one zip file the owner downloads** (Export → Hand off to Claude Code where
  the menu has it), with a short **handoff note** alongside (the arena
  one, `HANDOFF-arenas.md`, is the model):
  - what was approved, by whom, and when;
  - what must be kept exactly as drawn;
  - what is a stand-in and must not be built;
  - which tracker lines change, and to which marker. `[draft]` is the owner's word: it is
    written only by the owner, or when the owner says so.

## 11. Where things live

| what | where |
|---|---|
| what the game should be | `design/TRACKER.md` |
| the rules, and why | `CLAUDE.md` |
| the words | `design/GLOSSARY.md` |
| the screen, sprite boxes, draw order | `src/config/display.js` |
| boss and minion colours and sizes | `src/data/bosses.js`, `src/data/minions.js` |
| sprite sources and built sheets | `design/sprites/*.sprite`, `public/sprites/*.png` |
| how to draw a weapon, and each weapon's brief | `design/weapon-art/` |
| the sprite format's reader and writer, and a preview kit | `docs/sprite-fmt.js`, `docs/sprite-kit.js` |
| past handoffs: what came in and what changed | `design/handoffs/` |
| the drawn rooms and their drawing kit | `src/systems/arena-art/` |
| the areas' picked world pieces | `src/systems/area-art/` (picks in `design/world-art/README.md`) |
| minion and pickup picks | `design/minion-art/README.md` |
| finished canvases, unpicked variants included | `design/archive/` |
| the design system's own files (its numbers written from the code) | `design/design-system/` (`npm run design:system`) |
| room state and furniture | `src/systems/arena.js` |
| fights and hazards | `src/systems/bossFights.js` |

**Design system:** [MEGA DASH](https://claude.ai/artifact/HhsA3oC7MAiDw647SUYzsw), in Claude Design: these rules as its
brand book, every colour and size as a named token, the game's font as a font file, six of the
rooms and the drawn sprite sheets as pictures, and live cards for the screen, the player, the boss
footprints, readable shots, the elite minion and the font. Its files are kept in
`design/design-system/`: `npm run design:system` rewrites its numbers from the code, and `npm test`
fails until it has been run. When this page changes, change those files and publish them there.
