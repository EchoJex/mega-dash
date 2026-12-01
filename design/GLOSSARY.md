# MEGA DASH — GLOSSARY

The vocabulary the tracker and the code use. If a word here
means something different in a field you are writing, the word is wrong, not the field.

**If you meet a word in the code, in CLAUDE.md or in a tracker field that is not on this
page, that is a bug in THIS FILE.** Say so and it gets added. Nothing in this project is
allowed to need a word only its author knows — a name that has to be explained in person
is a name that will be wrong in six months and nobody will notice.

---

## FRAMES ARE STEPS, at 60 a second.

**A "frame" in anything you write is one sixtieth of a second** — one step of the game's
clock. Write it however reads best; the game makes sure a 90Hz or 120Hz phone plays at
exactly the same speed as a 60Hz one, and that is Claude's job, not yours.

| you might write | it means |
|---|---|
| 10 frames | 10 steps = 1/6 second |
| 30 frames | 30 steps = half a second |
| 60 frames, 1 second | 60 steps |
| 1 beat (Volt Man's room) | 2 seconds = 120 steps |

---

## Timing

| term | meaning |
|---|---|
| **step** *(alias: frame)* | 1/60s of the simulation. Every duration in the game is a whole number of these. |
| **screen refresh** | One repaint of the display — 60 or 120 a second depending on the phone. Never a unit for design. |
| **hold** | How many steps one drawn picture stays on screen. The player's slide holds 8, then 5, then 13. |
| **fps** | The old way of spelling hold: one number for a whole sheet. 12fps means every picture holds 5 steps, because 60 ÷ 12 = 5. It is the same idea with less control. |
| **cycle** | One pass through an animation. The run is 6 pictures × 5 steps = 30 steps. |
| **beat** | Two seconds — 120 steps, one bar of Volt Man's music. His room runs on it. |

## Pictures

| term | meaning |
|---|---|
| **sprite** | One drawable thing: the player, a boss, a bullet. |
| **drawn frame** | One picture. `[run 3]`. (Here "frame" means a picture, not a unit of time — the two senses never appear in the same sentence.) |
| **pose** | A picture meant to be held still rather than cycled. The three jump pictures are poses, chosen by how fast you are falling. |
| **action** | A named group of pictures: `run`, `idle`, `slide`. One plays at a time. |
| **index** | Which picture within that action, starting at 1. |
| **clip** | The name the game asks for when it wants an animation. "Play his `slide` clip." |
| **sheet** | All of a sprite's pictures in one PNG strip. |
| **grid / cell** | The fixed box each picture is drawn in. Player 24×24, bullet 16×16. |
| **anchor** | Which part of the picture sits at the character's position. Feet on the ground for actors, middle for bullets. |
| **pivot** | The one pixel the game holds a sheet by, written on the sheet's `pivot` line: the Quake Hammer's grip goes in his hand, a spike's foot on the floor. Facing left, the picture is mirrored around it. |
| **weapon art** | A weapon drawn as its own sheets — the hammer in his hand, the dust it throws up — rather than as a bullet. Listed in `src/data/weapon-art.js`; drawn in front of the player (in his hand) or behind him (effects). |
| **placeholder sheet** | A weapon's sheet painted in plain shapes by `npm run art:placeholders`, with its real timing and hit areas already in it, so the game plays it exactly as it will play the finished drawing. |
| **16-bit** | The game's look since 29 Sep 2026, after the SNES: up to 15 colours plus see-through per sprite. How it is shaded is Claude Design's call. The player's sheet and the drawn boss rooms are the examples to follow. |
| **declared palette** | How a 16-bit sprite stores its colours: `palette` lines at the top of a `.sprite` file list up to 15 fixed colours, and each pixel names one of them. The standard for new art. Those colours do not follow a palette re-tune; they are changed by hand. |
| **role** | The original, three-colour way: a pixel is stored as *primary / secondary / outline*, never as a colour, so re-tuning the palette recolours every sprite drawn this way. What the placeholder era drew in. |
| **colour ramp** | Three to five shades of one material, dark to light, used to shade a 16-bit sprite. Nothing to do with the difficulty **ramp** below. |
| **outline** | The shared near-black edge, `#0A0A12`, round every character and bullet. It is what keeps them readable against a dark room. |
| **silhouette** | The drawn shape, ignoring transparency. |
| **collision box** | The invisible rectangle the game uses for hits. Deliberately not the same as the drawing. |
| **fudge factor** | The ratio between the two. 0.70 wide, 1.00 tall. |

## A run, start to finish

| term | meaning |
|---|---|
| **run** | One playthrough — title screen until you die or quit. Almost nothing survives it: you keep Chips and boss layers, and lose weapons, levels and EXP. |
| **area** | The scrolling outdoor stretch between boss doors. Built fresh every run, so no two walks cover the same ground. |
| **door** | What you walk into to start a boss fight. It turns up on a timer as the area scrolls. |
| **arena** | The boss room. Exactly one screen wide, walls both sides, no ordinary enemies — so the whole fight stays in view and the camera never has to choose. |
| **warp** | How you get into the arena. The screen freezes and fades rather than you walking through the door, so the room is never seen half-built. |
| **layer** | How hard one particular boss fights, 1 to 3. It rises with how many times you have beaten **him**, and never falls back. |
| **the bag** | How the next boss is picked. All seventeen go in, one comes out, and none repeats until the bag empties. Borrowed from how Tetris picks pieces. |
| **ramp** | Difficulty rising with how long the run has lasted. Keyed to TIME, not distance — standing still does not pause it. |
| **slice** | One boss built all the way through: his fight, his room, his hazards and his weapon. The unit of work on this project, and why the plan is "one element at a time". |

## Hitting, and being hit

| term | meaning |
|---|---|
| **hurtbox** | The invisible rectangle where a character CAN BE hurt. |
| **hitbox** | The invisible rectangle that DOES the hurting. Two words one letter apart, which is unhelpful and is what the industry calls them. |
| **hit area** | A weapon's hitbox, drawn on the frame where its move lands: `hit=x,y,w,h` on that frame's line in the `.sprite` file, in the sheet's own pixels. Move it in the drawing and the game hits there. |
| **connects** | The step a move lands its blow: the first step of the frame carrying the hit area. "Jab two connects on step 11." |
| **frame data** | A move's timing and hit areas — how long each frame shows, the step it connects on, what it hits, where things come out. Kept on the frames in the weapon's `.sprite` files, so it moves with the drawing; the game reads it from `src/data/frame-data.json`. Fighting games use the same name for the same thing. |
| **spawn point** | `spawn=x,y` on a frame: where something comes out of the drawing on that frame — the dust where the hammer head meets the floor. |
| **i-frames** | Short for *invulnerability frames*: the moment after taking a hit where nothing can hit you again. It is why you flicker. |
| **flinch / knockback** | The stagger and the shove that every hit causes. Present on every hit regardless of element — they are NOT status effects. |
| **beam out** | What a pit or a spike bed does to you: massive damage, then lifted off the screen and set down at the nearest safe spot. Never an instant death, and it is what stops spikes being walkable. |
| **projectile** | A bullet — a thing that travels and can be dodged. |
| **hitscan** | A weapon with no bullet at all: it hits instantly wherever you aimed. The Volt Spark is one. |
| **puff** | The little burst drawn where something landed. A hitscan weapon has no bullet to draw, so its art hangs off a puff instead. |
| **attribute** | An elemental status — Burn, Wet, Stun and so on. Each has a **terrain form** (the ground is Hot) and a **character form** (you are Burning). |

## Enemies

| term | meaning |
|---|---|
| **minion** | An ordinary enemy. There are exactly two, and they are weather rather than events: SPIGLET walks the ground, PIXIE floats. |
| **elite** | A tougher version of a minion, same size and shape, told apart by a gold outline. |
| **body zone** | Where an upgrade lives on the Lab's robot: HEAD, CORE, ARMS or LEGS, or OTHER for one with no zone. Tapping a zone's label lists its upgrades. Each upgrade's tracker field says its zone. |
| **weight** | How much of the spawn total one minion uses up. Every bestiary entry has one, 1.0 unless changed; an elite counts double. |
| **spawn total** | How much minion weight may be alive at once: 10 at the start of a run, growing with the difficulty ramp. |
| **spawn rule** | How the gap refills after minions die, one of three, picked in the dev menu: **10s average** (refill when the last ten seconds were short on average), **refill** (spread the gap over ten seconds), **wait** (refill only after ten seconds short). |
| **boss** | One of the seventeen, one per element. An event, met behind a door. |
| **hazard** | The room hurting you on its own timer, separately from the boss. Every arena runs both at once. |
| **furniture** | The things built into a boss room that its hazards need — platforms, turrets, conveyors. A room with 16-bit art draws its own. |
| **room art** | A boss room's 16-bit drawing: backdrop, furniture, and the hazards it knows. It is code in `src/systems/arena-art/`, one file per room, not a picture file. |
| **pre-drawn** | Painted once, while the room builds behind the warp's black, and after that only picked and placed. Everything that moves in a room is pre-drawn, so a phone never repaints pixels one at a time during a fight. |
| **blackout** | Volt Man's room losing power. The room goes dark, its lights keep glowing, and the bodies in front of them go dark. `dim` in the code. |
| **rim** | A one-pixel near-black edge round a shot, so it shows against its own room. Proto Mk0's red shots have one. |

## Weapons, and what you are carrying

| term | meaning |
|---|---|
| **sidearm** | The gun you always start with. It takes up one of your offensive slots rather than riding above them for free. |
| **special** | Any of the seventeen boss weapons. You get one by beating the boss who carries it. |
| **slot** | A position in your loadout that a weapon sits in. You have at most two offensive and two defensive. |
| **bench** | Where an unlocked weapon sits when it is not in a slot. It still gains levels there and is one tap from going in. |
| **class** | Whether a weapon is **offensive** (shares the fire button, you aim it) or **defensive** (runs by itself — a drone, a shield, a jetpack). |
| **live / aimed** | Two different things. Several weapons can be *live* (running); exactly one offensive weapon is *aimed* (on the fire button). |
| **ladder / rung** | A weapon's list of upgrades by level. Each **rung** — levels 1, 3, 6 and 10 — adds a real feature; the levels between just add damage. |
| **tier** | Another name for those four rungs: Lv 1, 3, 6 and 10. Beating a boss whose weapon you already carry pushes it up a tier. |
| **jab / chain / window** | A jab is a quick attack. A chain is attacks in a row: on the Quake Hammer, a swing charged less than half, then jab two (a press during that swing, or up to 10 steps after it), then the finisher (there is no jab one). The window is the stretch of steps in which another press carries on into the next jab; press after it closes and the chain is over. |
| **charge** | Holding the fire button to wind up a stronger attack, which goes off when you let go. The Quake Hammer's is modelled on King Dedede's Jet Hammer. A **full charge** is one held long enough to reach its strongest. |
| **rooted** | Unable to walk or turn round while a weapon is busy. Jumping still works. `moveScale` 0 in the code. |
| **planted** | Rooted and unable to jump as well: the Quake Hammer's swing once a charge is let go. `planted` in the code. |
| **air dive** | Letting go of the Quake Hammer's charge in the air: the hammer drives you straight down, and the swing lands on the ground where you land. |
| **walking speed** | Half the normal running speed: what a weapon may slow you to instead of rooting you. `moveScale` 0.5. |
| **damage words** | How a rung states damage until the numbers are tuned: low, low-medium, medium, medium-heavy, heavy. Each word is a multiple of that weapon's own base hit, set in one table (`DAMAGE_WORDS`). |
| **mastery** | The meta upgrade that decides how many slots you own at all, and how many run at once. Rank 0 to 3, bought separately for each class. |
| **re-quip** | Changing which weapons are in your slots. Coined here; it just means re-equip. |
| **the wheel** | The screen where you do it. Two modes: the **Active wheel** (during a fight: slow motion, aim a slot or switch one on or off) and the **Post Boss wheel** (after a boss falls: hard pause, actually swap weapons). The code calls them `active` and `postBoss`. |
| **in-situ / mid-fight** | RETIRED names for the Active wheel. You will still meet them in old commits. |
| **between-fights** | RETIRED name for the Post Boss wheel. |

## What you earn

| term | meaning |
|---|---|
| **EXP** | Dropped by enemies, and you have to walk over it to collect it. 100 makes a level. |
| **level** | Your level THIS RUN. It buys a weapon upgrade from a card screen, and it is gone when the run ends. |
| **weapon level** | Separate, per weapon, 1 to 10. What climbs a ladder. |
| **Chips** | The currency that SURVIVES a run, earned from score and boss kills. Never called Bolts. |
| **Upgrade** | A permanent boost bought with Chips in the Hub. Twenty-four of them. |
| **zone** | The part of the player's body an Upgrade belongs to: head, core, arms or legs, or none. A label on each Upgrade for now; nothing on screen uses it yet. |
| **damage over time** | Damage a status keeps dealing on its own, like Burn, rather than in one hit. It skips the hit rules (no flinch, no flicker), which is why HARDEN does not cut it and ENV. SHIELD does. |
| **meta** | Anything that outlives a single run — Chips, Upgrades, boss layers. The opposite of *run-scoped*. |
| **E-Tank** | A health refill. A pickup, and also one of the level-up cards. |

## The pipeline

| term | meaning |
|---|---|
| **source** | The file you edit: `design/sprites/player.sprite`. Text, diffable. |
| **build output** | The file the game reads: `public/sprites/player.png`. Never edit directly. |
| **build** | `npm run sprites:build`. Turns sources into outputs. |
| **MANIFEST** | The game's list of what art exists. Generated for you now. |
| **promote** | Move a marker up: `draft` → `ready`. What `npm run sprites:ship` does. |
| **gate** | A rule deciding whether something reaches the game. `wip` frames are gated out. |
| **music pack** | The background music, kept in `design/music/` and downloaded by the game rather than built into it, so a code fix never re-downloads the music. |
| **pack.json** | The music pack's list: every track's name, size and fingerprint. `npm run music` writes it after a track is handed off. |
| **fingerprint** | A short code worked out from a file's exact bytes. Change one byte and it changes, which is how the phone knows a track was re-exported and needs downloading again. |
| **BGM / SFX** | Background music / sound effects. SFX are built into the game; BGM is the music pack. |
| **loop point** | Where a track goes back to when it reaches its end. Most tracks start again from the top; the game over track jumps back to 0:20.29, so its opening plays once as an intro, and the credits track plays once and stops. `LOOP_FROM` in the code. |
| **Ogg (Vorbis)** | The kind of audio file every track is. Unlike an MP3, it records its exact length, so a loop joins with no hiccup. |
| **CC0 / CC-BY-SA** | Licences that let anyone use a piece of work. CC0 asks for nothing. CC-BY-SA asks you to name the author, the work, where it came from and the licence, and to share anything you change from it under the same licence. The game does this on its CREDITS screen. |
| **design brief** | `design/DESIGN-BRIEF.md`: once the game's look on one page; since 1 Dec 2026 a pointer to the design system, which holds every look rule. |
| **design system** | **Mega Dash 12/01**, the one set of rules, colours, game parts and screen layouts for anything drawn for the game, published to Claude. Its source is `design/design-system/`; its numbers are written from the game's code. |
| **design system** | Claude Design's reusable reference — a rules page, named colours, preview cards and images — read before every new design. MEGA DASH's is built from the design brief; its files are kept in `design/design-system/`, and `npm run design:system` writes its numbers from the game's code. |
| **variant** | One of the two or three ways a thing is drawn on a canvas for the owner to choose from. |
| **world pieces** | An area's backdrop, ground, platforms, spike beds and doors. Each slice's are picked from variants on a canvas, then drawn in the game by `src/systems/area-art/`. |
| **strip** | One backdrop layer painted once, a few screens wide, that repeats as it scrolls without a seam showing where it starts again. |
| **moving part** | Something in a backdrop that moves by itself (an ember, a cheering crowd, a shark). Its small pictures are painted once; the game only puts them in place each step. |
| **PICKED** | The label a thing gets on its canvas once the owner has chosen one of its variants in its comment thread. Only a picked variant is drawn in full and brought into the game. |
| **handoff** | The zip Claude Design exports for Claude Code: the drawings, the chat, a README, and a note saying what is approved and what to build. |
| **contract** | What a weapon's code needs from its sheets: their sizes, and every clip it plays, each of the right kind. `npm run design:import` and the build refuse a sheet that breaks it. |
| **clip kind** | What the code expects of a clip: **hit** (plays once and connects on one frame), **loop** (repeats while the move lasts), **once** (plays once; its length is how long the thing lasts), **grow** (hurts while its first frames show, then stands), **lash** (the whip's crack: a light hit, then the main one at the tip), **travel** (loops while a move carries a boss along, and hurts from its hit frame until the move ends), **still** (one picture). |
| **design import** | `npm run design:import`: brings a Claude Design handoff into the game. It checks every sheet, puts the files in, builds and runs every test — and if anything fails, puts every file back. What changed is written to `design/handoffs/`. |
| **weapon brief** | `design/weapon-art/<weapon>.md`: what a weapon is and every number of its sheets, for Claude Design. Its tables and its prompt are generated (`npm run art:brief`), so they cannot go stale. |

## Markers

The ladder, in both tools: **deferred → wip → draft → ready**.

| marker | meaning |
|---|---|
| **deferred** | The field exists; nothing written or drawn yet. |
| **wip** | Being written or drawn. Not to be built from. |
| **draft** | You are satisfied. **Find it and build it.** |
| **ready** | Built, deploys clean, untouched since. |

Editing moves the marker: a small change to `ready` (under 50 characters, or under 50
pixels) drops to `draft` so it gets re-checked; anything larger drops to `wip`.

## Words from the engineering side

| term | meaning |
|---|---|
| **derived** | Worked out fresh from the real source every time, never typed by hand — so it cannot go stale. |
| **drift** | Two copies of one fact disagreeing because someone updated one. Most rules in CLAUDE.md exist to prevent it. |
| **invariant** | A relationship that must always hold whatever the numbers are. "The slide's holds sum to the slide's duration" is one. |
| **guard** | A check that refuses to proceed when something is wrong. |
| **regression** | Something that worked and broke. A *regression test* fails loudly when it does. |
| **mutation test** | Deliberately breaking code to confirm the test catches it. A test that cannot fail protects nothing. |
| **round-trip** | Read a file, write it back, check it is byte-identical. Proves nothing was quietly mangled. |
| **fallback** | What happens when something is missing. Good: a boss with no art draws a rectangle. Bad: the page goes blank. |
| **whole-file PUT** | Every save replaces the entire file — so an old browser tab saving over new work is a silent revert, not a conflict. Reload before you draw. |

---

## Where these live in the apps

Both shots are the real apps with the glossary's words laid over the controls they name.
They are regenerated by `tools/glossary-shots.mjs`, so they cannot drift from the UI.

**The tracker** — a field, its marker and its prose. Whichever field the shot lands on, the
three parts are always the same: the label, the dropdown holding its marker, and the text.
The caption used to name one field and one marker; the generator picks the row itself, so
the caption was wrong the moment that field moved on.

![the tracker, labelled](glossary-tracker.png)

