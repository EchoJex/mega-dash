# The seven drawn boss rooms against the SNES rules (2 Dec 2026)

Request 4 of the SNES colours handoff (`2026-12-01-snes-colours-handoff.md`): **a report, with
nothing changed.** The rooms are redrawn only from variants the owner picks.

**How it was measured.** Each room was played for 45 seconds of fight (60 pictures, three
quarters of a second apart) at 320 and 480 wide, with the player, the boss, the shots and the
HUD hidden, so each picture is the room alone: its backdrop, furniture, floor and hazards. Each
column below is the worst of the 60 pictures. A room is measured flat, all its layers as one
picture, which is the strictest reading (a real SNES room is two or three layers, each tile of
each layer with its own palette).

| room | width | pixels off the SNES levels | 8 × 8 tiles over 15 colours | tile palettes needed (limit 8) |
|---|---|---|---|---|
| Typeless (Proto Mk0) | 320 | all of them (100%) | 9 of 1120 | 14 |
| | 480 | all of them (100%) | 9 of 1680 | 12 |
| Fire (Blaze Man) | 320 | 45% | 1 of 1120 | 15 |
| | 480 | 42% | 1 of 1680 | 16 |
| Water (Tempest Man) | 320 | 62% | 410 of 1120 | 111 |
| | 480 | 56% | 534 of 1680 | 142 |
| Electric (Volt Man) | 320 | all of them (100%) | 0 of 1120 | 23 |
| | 480 | all of them (100%) | 1 of 1680 | 23 |
| Grass (Thorn Man) | 320 | 88% | 12 of 1120 | 124 |
| | 480 | 87% | 18 of 1680 | 132 |
| Fighting (Strike Man) | 320 | 45% | 2 of 1120 | 22 |
| | 480 | 44% | 2 of 1680 | 23 |
| Ghost (Wraith Man) | 320 | all of them (100%) | 1 of 1120 | 25 |
| | 480 | all of them (100%) | 1 of 1680 | 20 |

"Tile palettes needed" packs tiles that can share a palette of 15 colours together, biggest first;
the true smallest number can be a little lower, never higher.

## What it says

- **Off the levels: every room, because each is painted in its own colours from before the rule.**
  The pixels are not wrong in shape, only a few steps off in colour. Snapping each room's colours
  (no redraw, the same pictures, no colour moving more than 4 steps out of 255) would clear this
  column.
- **Colours per tile: nearly met, except Water.** Five rooms have at most 18 tiles over 15 colours.
  The Water room has a third of its tiles over, and a quarter of its pixels are drawn between game
  pixels: its storm clouds drift by half a pixel at a time, which the SNES could not do.
- **Palettes: no room is under 8.** Fire (15 or 16) and Typeless (12 to 14) are closest; Fighting,
  Electric and Ghost need 20 to 25; Grass and Water need over 100, Grass because of its many
  dithered shades of green and its glass, Water because of the clouds above.

The pictures and the scripts that made this table were working files of the session and are not
kept; rerun the measurement after a room is redrawn.
