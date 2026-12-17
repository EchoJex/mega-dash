# The player's helmet and new colors — brief for Claude Design

**Turned down, 17 Dec 2026.** The owner did not like any of the four helmets and gave a sprite of
their own instead: `new-look.md` replaces this brief.

**Asked for by the owner on 15 Dec 2026.** A canvas of helmet variants, each shown in a few
looping animations, with the player's colors moved to the owner's new set. Nothing here goes into
the game until the owner picks a helmet in its comment thread.

This is separate from the six body variants (A to F) on the "Player and Lab Robot Variants"
canvas, which still wait for a pick. These helmets are drawn on **today's player**
(`design/sprites/player.sprite`), so the two choices can be combined later.

## The new colors

The owner gave three colors. Every color in the game must be an exact SNES color (5 bits a
channel), so each one is moved to its nearest SNES color:

| part | the owner's color | nearest SNES color, use this |
|---|---|---|
| red: on the headgear (it must have some) | `#D7372B` (or `#D23C32`) | `#D63929` (or `#D63931`) |
| white: the suit | `#F4F6F8` (or `#F2F4F7`) | `#F7F7F7` (or `#EFF7F7`) |
| blue: replaces the old light-blue accent | `#006FBA` (or `#0058B2`) | `#006BBD` (or `#005AB5`) |

- **The blue takes the accent's place** (owner's answer, 15 Dec 2026): the white suit stays, and
  `#006BBD` goes wherever `#39BDFF` is today (the visor and the trim). Its lighter and darker
  shades are rebuilt around `#006BBD`. `#005AB5` is a good darker shade.
- **The suit's main white is `#F7F7F7`**, not pure white. A pure `#FFFFFF` may stay only as a
  small highlight.
- **The red has two or three shades** (a light, `#D63929`, a dark), all exact SNES colors.
- **15 colors plus see-through at most.** Today's sheet uses 12. Four blues and three reds fit
  if one gray or the pure white goes.
- **Every shade must be an exact SNES color too**: each of R, G and B is one of 00 08 10 18 21 29
  31 39 42 4A 52 5A 63 6B 73 7B 84 8C 94 9C A5 AD B5 BD C6 CE D6 DE E7 EF F7 FF.

## The helmet variants

Four helmets, **H1 to H4**, each with red in it. They should be truly different from each other,
for example:
- a red crest or fin;
- a red dome with a white face plate;
- a white helmet with a red band and ear pieces;
- a red visor frame.

It is a robot's helmet, not a cloth cap. The red must read as part of his helmet, never as a hit
flash or as a boss's warning red (Proto Mk0's shots are warning red).

## The animations, all looping

For every helmet:
1. **Idle**: today's 6 frames, or smoother.
2. **Run**: today's 8 frames, or smoother.
3. **Jump and fall**: the rise and the top pose as today, then a fall of 2 to 4 frames that loops
   for as long as he falls.

Each is played as a loop on the canvas, at true size and at 4×. Beside them: today's player,
Strike Man and a Spiglet at true size, on a dark boss room and on the menu grid.

## Fixed, whatever the helmet

- **24 × 24 pixels**, feet on the bottom row. His hit box (12 × 22 standing) does not change. A
  taller helmet may rise into the empty rows above his head, but no higher than the 24.
- **No arm cannon**: his front arm ends in a hand.
- He must stay readable in every room: dark ones, busy ones, and the menu grid.
- Draw facing right; the game mirrors him.
- The rules for anything drawn are the Mega Dash 12/01 design system's
  (`design/design-system/README.md`).

## Prompt to paste into Claude Design

> Using the Mega Dash 12/01 design system, make a canvas called "Player Helmets". Read
> `design/player-art/helmets.md` in the repository first; it has the rules and the colors. Start
> from today's player in `design/sprites/player.sprite` (24 × 24). Move his colors to the new set,
> using exact SNES colors only:
> - the suit's white is #F7F7F7;
> - #006BBD replaces the old #39BDFF accent on the visor and trim, with #005AB5 as a darker shade;
> - #D63929 is the red, with a light and a dark shade.
>
> Keep to 15 colors at most. Draw four truly different helmet variants, H1 to H4, each with red
> in it: a robot's helmet, not a cloth cap. For each, play three looping animations at true size
> and at 4×:
> - idle (6 frames);
> - run (8 frames);
> - jump and fall (rise, top, then a 2 to 4 frame fall loop).
>
> Show each beside today's player, Strike Man and a Spiglet, on a dark boss room and on the menu
> grid. Ask me one or two questions in each variant's thread.
