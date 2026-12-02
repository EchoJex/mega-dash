# The seven drawn boss rooms against the SNES rules (2 Dec 2026)

Request 4 of the SNES colours handoff (`2026-12-01-snes-colours-handoff.md`). It began as a report
with nothing changed; the owner then chose (2 Dec 2026) to snap the rooms' colours (the same
pictures, no colour moving more than 4 steps out of 255) and to snap the game's finished picture.
The rooms' tiles and palettes change only through redrawn variants the owner picks.

**How it was measured.** Each room was played for 45 seconds of fight (60 pictures, three
quarters of a second apart) at 320 and 480 wide, with the player, the boss, the shots and the
HUD hidden, so each picture is the room alone: its backdrop, furniture, floor and hazards. Each
column is the worst of the 60 pictures. A room is measured flat, all its layers as one picture,
which is the strictest reading (a real SNES room is two or three layers, each tile of each layer
with its own palette). "Palettes needed" packs tiles that can share a palette of 15 colours
together, biggest first; the true smallest number can be a little lower, never higher.

## Now, after the snap

| room | width | pixels off the SNES levels | 8 × 8 tiles over 15 colours | tile palettes needed (limit 8) |
|---|---|---|---|---|
| Typeless (Proto Mk0) | 320 | 0 | 9 of 1120 | 14 |
| | 480 | 0 | 9 of 1680 | 12 |
| Fire (Blaze Man) | 320 | 0 | 0 of 1120 | 16 |
| | 480 | 0 | 1 of 1680 | 15 |
| Water (Tempest Man) | 320 | 0 | 44 of 1120 | 73 |
| | 480 | 0 | 58 of 1680 | 82 |
| Electric (Volt Man) | 320 | 0 | 0 of 1120 | 23 |
| | 480 | 0 | 0 of 1680 | 24 |
| Grass (Thorn Man) | 320 | 0 | 9 of 1120 | 99 |
| | 480 | 0 | 13 of 1680 | 115 |
| Fighting (Strike Man) | 320 | 0 | 2 of 1120 | 15 |
| | 480 | 0 | 2 of 1680 | 16 |
| Ghost (Wraith Man) | 320 | 0 | 1 of 1120 | 22 |
| | 480 | 0 | 1 of 1680 | 18 |

## What it says

- **Colours: done.** Not one pixel of any room is off the 32 levels.
- **Colours per tile: nearly met.** Every room has at most 13 tiles over 15 colours except Water
  (about 1 in 25). A seventh of the Water room's pixels are also drawn between game pixels: its storm
  clouds drift by half a pixel at a time, which the SNES could not do.
- **Palettes: no room is under 8.** Typeless (12 to 14), Fire and Fighting (15 or 16) are closest;
  Electric and Ghost need 18 to 24; Water and Grass need 73 to 115, Grass because of its many
  dithered shades of green and its glass, Water because of its clouds.

## Before the snap, for comparison

Every room had 42% to 100% of its pixels a few steps off the levels; the tile and palette columns
were much the same, except Water, which had 410 to 534 tiles over 15 colours and needed 111 to 142
palettes before snapping merged its near-identical colours.

The pictures and the scripts that made these tables were working files of the session and are not
kept; rerun the measurement after a room is redrawn.
