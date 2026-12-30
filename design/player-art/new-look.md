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

## Where it stands (30 Dec 2026)

**He is 24 wide and 32 tall now** (the owner's 24 × 32 trial of 18 Dec 2026, on branch
`test/player-24x32`), with Mega Man X3's movement kept as it was (owner, 30 Dec 2026). The bosses do
not grow. The first frame of each pose was made from the owner's sprite through SpriteCook and
snapped to 14 exact SNES colors; `design/sprites/player.sprite` holds them, **repeated** to fill
every frame of each clip. So the idle stands still, the run swaps between two poses and the slide is
one picture. **Those six pictures are the guide; every other frame is still to draw.**

## What to draw

**1. His own sheet, `design/sprites/player.sprite`.** Keep its palette, clip names, frame counts and
holds; replace the repeated frames with real in-betweens:

| clip | frames | holds, in steps (1/60 s) | today |
|---|---|---|---|
| `idle` | 6 | 40, 6, 40, 6, 30, 5 | one picture: give it the breath and the blink |
| `run` | 8 | 4, 4, 3, 4, 4, 4, 3, 4 | two pictures: a full stride |
| `jumpRise` | 1 | 5 | drawn |
| `jumpApex` | 1 | 5 | drawn |
| `jumpFall` | 1 | 5 | drawn |
| `slide` | 5 | 4, 4, 4, 9, 5 | one picture: drop into it, hold, get up |

**2. The two weapons that draw his whole body in place of his own picture**, still showing his old
24-tall white suit:

- `design/sprites/weapon-simons_whip-body.sprite` — his Simon poses for every crack (24 frames on
  136 × 76 paper, held by his hand at the whip's handle, `pivot` 50 62). His hand must stay on that
  point in every frame, or the whip comes loose from it.
- `design/sprites/weapon-draco_blaster-body.sprite` — his wide stance while the cannon is busy
  (`rear`, `breathe`, `charge`, `chargeFull`; 9 frames). Its paper is already 24 × 32, held by his
  feet (`pivot` 12 32); the old body sits in the bottom 24 rows.

Same clips, frame counts and holds, and no hits change. Redraw them in the same files.

## Fixed

- **24 × 32 pixels, feet on the bottom row.** His hit box (12 × 29 standing, 16 × 15 sliding) does
  not change.
- **Facing right.** The game mirrors him.
- **His 14 colors are the sheet's palette** (plus the roster's `#080810` outline as key 0), every one
  an exact SNES color. Add one only if a picture truly needs it; 15 is the most.
- **No arm cannon**: his front arm ends in a hand. Weapons are drawn on him by the game.
- **He is never tinted.** He must stay readable on every room, dark or busy, and on the menu grid.
- The rules for anything drawn are the Mega Dash 12/01 design system's. Hand it back as the
  design system's Handoff section says: one zip with the three `.sprite` files and `HANDOFF.md`,
  finished frames marked `draft`.

## Prompt to paste into Claude Design

> Using the Mega Dash 12/01 design system, finish the player's 24 × 32 frames. Read
> `design/player-art/new-look.md` in the repository first; it has the rules. His six drawn poses are
> in `design/sprites/player.sprite`, repeated to fill each clip; my original sprite is
> `design/player-art/new-look/owner-sprite.png`. Keeping his palette, clip names, frame counts and
> holds, draw the in-betweens:
> - idle (6 frames: breathe and blink);
> - run (8 frames: one full stride);
> - slide (5 frames: drop in, hold, get up).
>
> Then redraw his body in `weapon-simons_whip-body.sprite` (24 frames, his hand on the pivot) and
> `weapon-draco_blaster-body.sprite` (9 frames) as this same character at 24 × 32. First show me the
> idle, the run and the slide at true size and at 4×, beside the six poses, on a dark boss room and
> on the menu grid, and ask me a question or two. Once I approve, draw the rest and hand me one zip
> with the three `.sprite` files and `HANDOFF.md`.
