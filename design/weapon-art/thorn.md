# Thorn Man — art brief

Read `design/weapon-art/README.md` first: it says how drawn art with its own timing works in
this game, what you may change and what to hand back. This page is Thorn Man himself, the
Grass boss.

**His sheet is finished art** (drawn 4 Nov 2026), all but one new frame, `kneel`. His room's
tile and seed pod are finished art too; his leaf kunai needs seven more directions (below). The sheet, its size, its pivot, every clip, every hold
and every spawn point are real: the game plays them exactly as drawn. To see him, play a dev
build and pick THORN in the dev menu's BOSS PICKER. BOSS LAYER L2 and L3 show the tile
grapple and the kunai.

## What he is, in the owner's words

"Looks: a tall, skinny ninja with coiled grassy vines for arms, which end in 2 very large
shuriken which stretch it to stack the player from afar."

His attack: "Shoots a pair of large straight vines directly at the player's current
location. On hit: constrict for several seconds, reel the player in, then toss diagonally
to the far wall — heavy damage on wall contact. On miss: pulls the boss to that point and
fires again, up to 3 times before a cooldown." At layer 2 he also "uses a random foreground
Phillips head tile to grapple onto, rapidly pulling himself to it, and throwing a spread of
3 leaf-like kunai toward the player".

Inspired by the ninja idea, not a copy: draw an original character, not any existing one.

His room is an overgrown greenhouse with a shattered glass roof. Its floor is thick with
thorny ground cover that grows taller than the player and stands in front of him. Small
square Phillips-head tiles sit in the background; one comes forward when he grapples to it.
At layer 3, two seed pods grow in the floor corners.

**The game draws the vines themselves**, from the spawn point to wherever they reach.

**His two weakness deaths are made from one picture of him, `kneel`** (9 Dec 2026). In the
owner's words, killed by Fire he will "fall to his knees and otherwise limp. Frame by frame
slowly fade all colors on the boss to ash grey, then blow away like grey cherry blossom
petals"; killed by Poison he will "fall to his knees and otherwise limp. Frame by frame slowly
fade all greens on the boss to dry brown, then anything that was originally green gets blown
off like rustling leaves in the fall, leaving a very thin, tree trunk-like silhouette that
blends in well with the background". The game makes the fade and the blowing away itself from
`kneel`: it steps each colour toward its own shade of grey (or each green toward its own shade
of brown), then takes him away a few pixels at a time from the top, and draws the petals and
leaves. So `kneel` is the one picture to draw: him on his knees, slumped and limp. Until it is
drawn the game uses his hunched `aim` pose.

## His room's pieces

Picked on the Thorn Man Art canvas and in the game since 10 Dec 2026:

- **The tile** (`boss-thorn-tile.sprite`), tile #3, the mossy stone: faint in the background,
  solid when it comes forward for him to grapple to.
- **The seed pod** (`boss-thorn-pod.sprite`), pod B, the egg with the leafy base: it rises out
  of the soil as it grows, top first, and breathes. When Poison wilts it, the game swaps each of
  its greens for a brown or a tan (`WILT` in `src/systems/arena.js`), so keep its greens green.
- **The leaf kunai** (`boss-thorn-kunai.sprite`), kunai #4, the bamboo leaf. The game never
  turns a picture, and a kunai can fly any way, so the owner asked for **eight pictures, one for
  each direction** (10 Dec 2026). The picked leaf is in the `right` frame; `downright`, `down`,
  `downleft`, `left`, `upleft`, `up` and `upright` are blank. The game shows each kunai in the
  picture nearest the way it flies, and keeps its plain shape for any direction not drawn yet.
  Every frame is `wip` until the set is drawn, so the plain kunai stays until then.

## Every move, and the clip that shows it

| clip | when the game plays it |
|---|---|
| `idle` | standing on the floor between attacks, and as he beams in; also the picture his generic death flashes |
| `aim` | the vine grab's warning: arm drawn back, then thrust out. The vines leave from its spawn point |
| `shoot` | arm out while the pair of vines flies |
| `zip` | pulled along his own vine to where it struck (the floor, a wall, the ceiling or a tile) |
| `cling` | clinging to a wall or the ceiling before he fires again; its length is how long he clings |
| `hold` | holding the player on the vine, then reeling him in |
| `toss` | throwing the player diagonally into the far wall |
| `throw` | layer 2 and 3: the leaf-kunai throw from a tile; the kunai leave from its spawn point |
| `fall` | dropping back to the floor after the last try, and falling from a wall or the ceiling when he dies |
| `kneel` | **still to draw**: on his knees, slumped and limp, the picture his weakness deaths are made from (above). Keep every green part green and every other part not green: the Poison death blows away exactly what is green, and what is left (his brown body, his steel shuriken) should read as a thin, dead tree trunk |

## The look

- SNES-era 16-bit (`design/design-system/README.md`, Mega Dash 12/01): up to 15 colours, colour ramps, the
  near-black outline `#080810` round the outside.
- His colours: primary `#29AD18` (green), secondary `#5A4231` (brown). Shades come from
  those two. Steel-grey shuriken.
- About 1.8 times the player's height (the player is 24 pixels tall), tall and skinny.
- **He replaces his plain block**, standing on the pivot. Draw him facing right; the game
  mirrors him to face the player.
- **As drawn (4 Nov 2026):** the owner picked a leaf-horned ninja in leaf armour, with a
  single glowing eye slit, square pouches strapped to his thighs, and stiff vine springs
  for arms, "like the fighters from the ARMS Nintendo game". Their rule for the springs:
  "Attacks (grabs) will make use of this coiled length plus artistic liberties to reach
  across the stage as it is currently programmed to do".

## The contract

Everything below is generated from the sheet by `npm run art:brief`, so it is always what
the game really plays.

<!-- generated:contract -->
### The sheets

| file | size | pivot (the pixel the game holds it by) | drawn | clips |
|---|---|---|---|---|
| [`boss-thorn-body.sprite`](https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-body.sprite) | 64×64 | 32, 60 — the floor under the middle of him | in place of the boss | idle, aim, shoot, zip, cling, hold, toss, throw, fall, kneel |
| [`boss-thorn-tile.sprite`](https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-tile.sprite) | 16×16 | 8, 8 — its middle | behind the player | idle |
| [`boss-thorn-pod.sprite`](https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-pod.sprite) | 32×32 | 16, 32 — the floor under its middle | behind the player | breathe |
| [`boss-thorn-kunai.sprite`](https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-kunai.sprite) | 16×16 | 8, 8 — its middle | behind the player | right, downright, down, downleft, left, upleft, up, upright |

### Every clip, frame by frame

Steps are 1/60 of a second. Frames are listed by how many steps each shows; **bold** is the frame a move connects on (its first step). Hit areas are in the sheet's own pixels, `x, y, width×height`, drawn facing right.

**boss-thorn-body**

| clip | kind | frames (steps each) | lasts | connects on step | hit area | spawn point |
|---|---|---|---|---|---|---|
| idle | loop | 15 · 15 · 15 · 15 | 60 | — | — | — |
| aim | once | 18 · 12 | 30 | — | — | 54, 29 |
| shoot | loop | 6 · 6 | 12 | — | — | — |
| zip | loop | 4 | 4 | — | — | — |
| cling | once | 30 | 30 | — | — | — |
| hold | loop | 8 · 8 | 16 | — | — | — |
| toss | loop | 6 | 6 | — | — | — |
| throw | once | 12 · 8 | 20 | — | — | 52, 27 |
| fall | loop | 6 | 6 | — | — | — |
| kneel | still | 20 | 20 | — | — | — |

**boss-thorn-tile**

| clip | kind | frames (steps each) | lasts | connects on step | hit area | spawn point |
|---|---|---|---|---|---|---|
| idle | still | 5 | 5 | — | — | — |

**boss-thorn-pod**

| clip | kind | frames (steps each) | lasts | connects on step | hit area | spawn point |
|---|---|---|---|---|---|---|
| breathe | loop | 15 · 15 · 15 · 15 | 60 | — | — | — |

**boss-thorn-kunai**

| clip | kind | frames (steps each) | lasts | connects on step | hit area | spawn point |
|---|---|---|---|---|---|---|
| right | still | 5 | 5 | — | — | — |
| downright | still | 5 | 5 | — | — | — |
| down | still | 5 | 5 | — | — | — |
| downleft | still | 5 | 5 | — | — | — |
| left | still | 5 | 5 | — | — | — |
| upleft | still | 5 | 5 | — | — | — |
| up | still | 5 | 5 | — | — | — |
| upright | still | 5 | 5 | — | — | — |

Clip kinds: **hit** plays once; exactly one frame carries hit=x,y,w,h — the step it connects and its hit area; **loop** loops for as long as the move lasts; no hit; **once** plays once, and its length is how long the thing lasts; no hit; **grow** plays once; starts with frames marked with a bare hit (they hurt), then frames without (they stand); **lash** plays once; exactly two frames carry hit=x,y,w,h — the first hurts lightly while it shows, the second is the main hit and its area is the tip; **still** a single frame; no hit; **travel** loops while the move carries him; exactly one frame carries hit=x,y,w,h — from the step that frame first shows, that area hurts until the move ends.

### What the code holds the drawing to

Worked out from the weapon's ladder; `npm test` checks every one, and a handoff that breaks one is refused with the reason.

- **he stands on the pivot**, the floor under the middle of him. His collision box (what the player's shots hit, and what hurts to touch) is 32 wide and 43 tall, centred on the pivot and standing on it; draw his tall, skinny body to fill about that.
- **`aim` has exactly one spawn point**: the shuriken the pair of vines leaves from, on its last frame. The vines fly from there straight at the player, so it can be anywhere on his front arm.
- **`aim` is the vine grab's warning**: it has to read at a glance — the arm drawn back, then thrust out — because a catch costs the player two seconds held and a throw into the wall. Its length is how long the warning lasts, and at layer 3 the game plays it faster with each try.
- **the vines are fast, so `aim` carries the fight**: each vine lands at the player's feet just after a player walking at base speed could have stepped clear (owner, bug of build 1217). The first vine of a set can be outrun on foot, only just; the later ones lead the player. Reacting to `aim` is the only way out, so it must be unmistakable.
- **`throw` has exactly one spawn point**, the hand the leaf kunai leave from; they leave on that frame's first step.
- **`cling` is how long he clings** to a wall or the ceiling before he fires again.
- **the vines themselves are not on this sheet**: the game draws them from the spawn point to wherever they reach. Draw his arms so a vine leaving the shuriken looks like it belongs to them.
- **colours**: Thorn Man's green `#29AD18` and brown `#5A4231` with shades built from them, the near-black outline, and steel-grey shuriken.
<!-- /generated:contract -->

## Handing this boss to Claude Design

**Two jobs are left, and they can go to Claude Design separately:** the `kneel` frame, and the
kunai's seven other directions. For `kneel`, paste this into Claude Design, with the repository
linked:

```text
Draw one more frame for MEGA DASH's Thorn Man, the Grass boss: [kneel 1] in
https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-body.sprite
(the frame is there, blank and marked status=wip). Read
https://github.com/EchoJex/mega-dash/blob/main/design/weapon-art/thorn.md first: it says what
`kneel` is for and what the game does with it. Every other frame of the sheet is finished art
the owner approved: leave them exactly as they are, and draw `kneel` in the same style and
colours, facing right, on the same pivot. Show the owner the frame beside his idle pose, and
when they approve, hand back one zip holding the .sprite file and a HANDOFF.md note.
```

For the kunai:

```text
Draw the leaf kunai for MEGA DASH's Thorn Man, the Grass boss, in eight directions:
https://github.com/EchoJex/mega-dash/blob/main/design/sprites/boss-thorn-kunai.sprite
Read the "His room's pieces" section of
https://github.com/EchoJex/mega-dash/blob/main/design/weapon-art/thorn.md first. The `right`
frame holds the bamboo leaf the owner picked: keep it as it is. Draw the same kunai pointing
down-right, down, down-left, left, up-left, up and up-right, each in its own frame, centred
on the same pivot, in the same colours (a 16x16 grid, the near-black #080810 outline). The game
never rotates a picture, so each direction is its own drawing; keep the diagonals the same
length as the straight ones. Show the owner all eight in a ring, and when they approve, mark
every frame status=ready and hand back one zip holding the .sprite file and a HANDOFF.md note.
```

<!-- generated:prompt -->
Every sheet of the THORN MAN is finished art, so there is no prompt to paste.
<!-- /generated:prompt -->
