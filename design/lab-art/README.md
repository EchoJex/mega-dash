# The Lab's robot — brief for Claude Design

**What is here.** The owner's two pictures (29 Nov 2026): `robot-reference.jpg`, the Lab's
robot, and `grid-reference.jpg`, the grid every menu stands on (already redrawn in code,
`src/systems/menu-backdrop.js`). The robot in the game today is a **stand-in**,
`public/lab/robot.png`: the robot cut out of the owner's picture and shrunk to 109 × 160 game
pixels, with two pointer lines that lead nowhere erased. Claude Design's pixel-art version
replaces that file; no code changes.

**How the Lab uses it** (owner, 1 Dec 2026, `src/scenes/HubScene.js`): the robot stands in the
middle of the screen; the list window is on its left; on its right the game draws a label for
each body zone, **HEAD, CORE, ARMS, LEGS** and **OTHER**, joined to the robot by the picture's
own pointer lines. Tapping a label lists that zone's upgrades. The picture never changes as
upgrades are bought (the owner's call).

## The redraw

- **Pixel art, 109 × 160**, the whole picture: the robot, its background and its four pointer
  lines. Up to about 32 colours; it is a picture, not a sprite.
- **Keep the owner's design**: the white shell on the left half, the see-through insides on the
  right half (brain and chip, glowing eye, core, wiring, bones), cut off at the thighs.
- **No words** in the drawing. The labels are the game's, because their words follow the zones.
- **Four pointer lines** leave the right edge at these heights (pixels from the top), each from
  the part it names: HEAD at 16 (red, from the brain), CORE at 66 (grey, from the chest),
  ARMS at 86 (red, from the arm's wiring), LEGS at 130 (yellow, from the hip or thigh). Move them
  if the drawing wants it, and say the new heights in the handoff note.
- The background behind him should sit well with the menu grid (dark navy, faint lines).

## Prompt to paste into Claude Design

> Using the MEGA DASH design system, read `design/lab-art/README.md` in the repository, then
> redraw the robot in `design/lab-art/robot-reference.jpg` as pixel art at 109 × 160 pixels,
> exactly as that README describes: white shell left, see-through insides right, no words, four
> pointer lines leaving the right edge for HEAD, CORE, ARMS and LEGS. Show it at true size and
> at 4× in the Lab mockup at 320 and 480 wide, and hand it back as `public/lab/robot.png` with a
> short HANDOFF.md.

**On the canvas (1 Dec 2026).** At the owner's ask the robot was redrawn by hand in code by Claude, `robot.py`, as one drawing painted three ways (faithful, bold, dithered), and put on the "Player and Lab Robot Variants" canvas beside the player variants: https://claude.ai/artifact/LLMUHhyn9LeyGAeoBEmGyi, each also shown in the game's own Lab. The pick replaces `public/lab/robot.png`.

**The owner's call (9 Dec 2026): the robot stays as it is.** In their words: "these look like
crap. the build 1285 version looks great. the player sprite is what needed a little bit of a
glow-up". None of the three is picked, and `public/lab/robot.png` does not change.
