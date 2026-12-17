# The player's new look — brief for Claude Design

**The owner's own sprite, 17 Dec 2026.** The owner turned down all four helmets on the
"Player Helmets" canvas ("I don't like any of them") and gave a new sprite of their own instead,
asking for every picture of the player to be redrawn from it. This replaces the helmet brief
(`helmets.md`) and the six body variants (A to F, `README.md`).

## The pictures

| file | what it is |
|---|---|
| `new-look/owner-sprite.png` | the owner's picture exactly as they sent it: 2048 × 2048, each game pixel about 43 screen pixels wide, on a gray backdrop that is not part of the sprite |
| `new-look/owner-sprite-24.png` | the same sprite brought back to its real size, 24 × 24 with a see-through background: one color per pixel, read from the middle of each square, and nearly identical shades merged. Use it to count pixels; the big picture is the original |

What it shows: a 16-wide, 24-tall robot facing the viewer. A white and gray helmet with a red
crest on top and a small antenna at his right side; a cyan visor across a dark slot, with a gray
face plate below; blue chest armor with white and yellow details; gray arms with green bands at
the wrists and one shoulder; dark legs and red-and-white boots.

**His colors are the sprite's own** (owner, 17 Dec 2026: "Follow the new sprite's colors"), not the
red, white and blue set of 15 Dec 2026. **It uses 18 colors**, three more than a sprite may have, and they are not all exact SNES colors.

## What to draw

Every picture in today's sheet, `design/sprites/player.sprite`, redrawn as this new character,
with the same clip names, the same number of frames and the same holds:

| clip | frames | holds, in steps (1/60 s) |
|---|---|---|
| `idle` | 6 | 40, 6, 40, 6, 30, 5 |
| `run` | 8 | 4, 4, 3, 4, 4, 4, 3, 4 |
| `jumpRise` | 1 | 5 |
| `jumpApex` | 1 | 5 |
| `jumpFall` | 1 | 5 |
| `slide` | 5 | 4, 4, 4, 9, 5 |

Redraw them in that same file, so `npm run design:import` can bring it straight in.

## Fixed

- **24 × 24 pixels, feet on the bottom row.** His hit box (12 × 22 standing, 16 × 11 sliding)
  does not change. The owner's sprite is already 24 tall.
- **Facing right.** The owner's picture faces the viewer; the game draws him facing right and
  mirrors him, as today's sheet does. Turn him, keeping everything that makes him him.
- **Up to 15 colors plus see-through, every one an exact SNES color**: each of R, G and B one of
  00 08 10 18 21 29 31 39 42 4A 52 5A 63 6B 73 7B 84 8C 94 9C A5 AD B5 BD C6 CE D6 DE E7 EF F7 FF.
- **No arm cannon**: his front arm ends in a hand. Weapons are drawn on him by the game.
- **He is never tinted.** He must stay readable on every room, dark or busy, and on the menu grid.
- The rules for anything drawn are the Mega Dash 12/01 design system's. Hand it back as the
  design system's Handoff section says: one zip, `player.sprite` and `HANDOFF.md`, finished
  frames marked `draft`.

## Prompt to paste into Claude Design

> Using the Mega Dash 12/01 design system, redraw the player. Read
> `design/player-art/new-look.md` in the repository first; it has the rules. My new sprite is
> `design/player-art/new-look/owner-sprite.png` (the original) and
> `design/player-art/new-look/owner-sprite-24.png` (the same at its real 24 × 24 size). Redraw
> every picture in `design/sprites/player.sprite` as this character, turned to face right:
> - idle (6 frames);
> - run (8 frames);
> - jump rise, top and fall (1 frame each);
> - slide (5 frames).
>
> Same clip names, frame counts and holds; 24 × 24 with his feet on the bottom row; no arm
> cannon. Bring his colors down from 18 to 15 at most, every one an exact SNES color, keeping
> his look. First show me the idle, two run frames, the jump's top pose and the slide at true
> size and at 4×, beside the sprite I gave you, on a dark boss room and on the menu grid, and
> ask me a question or two. Once I approve, draw the rest and hand me one zip with
> `player.sprite` and `HANDOFF.md`.
