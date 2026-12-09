# The player, redrawn — brief for Claude Design

**Step 1 of 2: variants to pick from.** Nothing here goes into the game until the owner picks.
By the owner's call (29 Nov 2026), the player's sprite is redrawn by Claude Design, starting
from **six variants on one canvas: three based on the white robot in the Lab picture and three
based on today's player.** The owner picks one in its comment thread. Step 2, after the pick, is
the full sheet: today's 22 frames drawn better, smoother run and idle, and three new poses
(hurt flinch, ledge grab, beam in and out).

## What to read

| | where |
|---|---|
| today's player, the sheet every sprite in the game follows | `design/sprites/player.sprite` (source), `public/sprites/player.png` (22 frames, 528 × 24) |
| the white robot, the other starting point | `design/lab-art/robot-reference.jpg`: use its left half, the white shell |
| the look and the limits | the Mega Dash 12/01 design system (`design/design-system/README.md`) |

## Fixed, whatever the variant

- **24 × 24 pixels**, feet on the bottom row. His hit box (12 × 22 standing, 16 × 11 sliding) does
  not change, so the drawing may sit a little wider than it, never shift away from it.
- **Up to 15 colours plus see-through.** A **white suit with the `#39BDFF` accent on the visor and
  the helmet fin**; he is never tinted. The robot's deeper blue bands may use the accent's darker
  shades (today's sheet already has `#1873C6` and `#103973`).
- **No arm cannon**: his front arm ends in a hand. Weapons are drawn on him by the game.
- He must stay readable on every room: dark ones, busy ones, and the menu grid.
- Draw facing right; the game mirrors him.

## On the canvas, for each variant

1. Its idle, two run frames, the jump's top pose and the slide, at true size and at 4×.
2. The same, next to today's player, a boss (Strike Man's sheet) and a minion, at true size, so
   the scale can be judged.
3. Both on a dark boss room and on the menu grid.

Label them A to F: A–C from the robot, D–F from today's player. Ask the owner one or two
questions per variant in its thread (for example, how round the helmet should be, or whether
the visor should glow).

## Prompt to paste into Claude Design

> Using the MEGA DASH design system, make a canvas called "Player Variants". Read
> `design/player-art/README.md` in the repository first; it has the rules. Draw six variants
> of the 24 × 24 player sprite: A, B and C based on the white robot's shell in
> `design/lab-art/robot-reference.jpg`, and D, E and F improving today's player in
> `design/sprites/player.sprite`. Keep the white suit with the #39BDFF visor and helmet fin,
> no arm cannon, up to 15 colours. For each, show idle, two run frames, the jump's top pose
> and the slide at true size and at 4×, beside today's player, Strike Man and a Spiglet, on a
> dark room and on the menu grid. Ask me a question or two in each variant's thread.

**On the canvas (1 Dec 2026).** At the owner's ask the six variants were drawn by Claude here rather than in Claude Design, by `variants.py` (same poses as today, so they compare fairly), and put on the "Player and Lab Robot Variants" canvas: https://claude.ai/artifact/LLMUHhyn9LeyGAeoBEmGyi. The owner picks in each board's comment thread.

**Picked: A (9 Dec 2026).** The owner picked variant A: the robot dome, a dark visor with one
cyan eye, and robot-blue joints. Claude put it on every frame that shows him, the same way
`variants.py` drew it on the canvas: today's 22 frames in `design/sprites/player.sprite` (his
blink dims the eye), and his poses in the Simon's Whip and Draco-Blaster body sheets, where an
arm raised in front of his face stays in front. His colours are 13, all SNES colours.

Step 2 is still to do when the owner wants it: Claude Design draws the full sheet in look A,
with a smoother run and idle. (The three new poses from 29 Nov, hurt flinch, ledge grab and
beam in and out, wait until the game has a move that plays each.) Paste this into Claude
Design, with the repository linked:

> Using the MEGA DASH design system, read `design/player-art/README.md` in the repository. The
> owner picked look A for the player (robot dome, dark visor, one cyan eye, robot-blue joints),
> and `design/sprites/player.sprite` already wears it on all 22 frames. Redraw that sheet in look
> A, better: a smoother run and idle, the same clip names, holds you may change, 24 × 24 frames
> standing on the bottom row, up to 15 SNES colours, facing right. Keep the white suit with the
> #39BDFF accent and no arm cannon. Show every clip at game speed beside today's sheet, on a dark
> room and on the menu grid, and hand back one zip holding the .sprite file and a HANDOFF.md.
