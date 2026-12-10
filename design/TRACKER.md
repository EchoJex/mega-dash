# MEGA DASH — DEV TRACKER

The single source of truth for design. Edit it in the tracker web app or
directly here — they are the same file.

## How status markers work

Every field carries one marker. **Claude implements `[draft]` fields only.**

It is a LADDER, not a set — each rung means strictly more done than the last.

| marker | meaning |
|---|---|
| `[deferred]` | The field exists but nothing has been written for it yet. |
| `[wip]` | Being written. Not ready — skip it entirely. |
| `[draft]` | **The green light.** Owner is satisfied; find it and build it. |
| `[ready]` | Built, deploys clean, and untouched since. Nothing to do. |

**Editing a field moves it, and how far depends on how much changed.** A small
edit to a `[ready]` field — under fifty characters — drops it to `[draft]`, so a
typo fix goes back in the queue to be re-checked instead of disappearing into
`[wip]` where nothing looks at it. A larger edit is a rewrite and drops to
`[wip]`. Editing a `[draft]` withdraws the go-ahead and drops to `[wip]`.

Moving a field to `[draft]` yourself is what says it may be built. Claude never
writes `[draft]` — only `[ready]`, and only once the thing verifiably works.

**Renaming something does not move a marker.** If a word changes across the
whole repo — a boss id, a weapon name, jargon swapped for plain English — the
field still describes the same built thing, so it keeps the marker it had.
Moving markers on a rename would either un-build correct fields or have Claude
handing out green lights, and neither is what a rename means.

This is a deliberate reversal of the earlier scheme, where `[ready]` was the
build signal and `[draft]` meant Claude-generated prose awaiting review. Old
comments in code may still describe it the other way round; this table wins.

## Weapon loadout

A run carries up to **two offensive** and **two defensive** weapons. Every weapon
field below says which class its weapon belongs to. The code READS that word to
decide how the weapon plays, so it is not flavour — change it and the weapon
changes.

- **Offensive** weapons share the fire button. The re-quip wheel picks which one
  is aimed. **The sidearm** is one of these — it occupies
  an offensive slot rather than riding above them for free.
- **Defensive** weapons run on their own — a drone that auto-fires, a shield
  that maintains itself, a jetpack that vents on landing. They are not aimed.

### Loadout Mastery

How many slots exist, and how many run at once, is meta progression bought in
the Hub. The two classes are separate upgrades, each rank 0 to 3.

| rank | offensive | defensive |
|---|---|---|
| 0 | sidearm only, welded into its position | no defensive slots |
| 1 | one special slot — it **or** the sidearm, never both | one slot |
| 2 | both live at once; the second position is still the sidearm | two slots, one live |
| 3 | second position freed — two specials, sidearm tradeable | two slots, both live |

Where a rank caps how many may run, tapping a slot switches *between* them
rather than turning one on and off. There is no press-and-hold anywhere on
either wheel — a hold and a tap meaning different things on the same disc is
two gestures told apart by feel, with no feedback until after you committed.

Inactive but unlocked weapons keep their levels for the rest of the run and
still turn up on level-up cards. **Slots only change between fights** — from a
boss going down until you warp into the next arena, which is where the
weapon-acquire sequence lives. Switching a slotted weapon on or off is not
gated that way; it cannot change what you are carrying.

---

# SLICES

One element built end to end at a time: boss, arena, hazards, attribute,
weapon. See CLAUDE.md for what a slice contains and `npm run status` for
where each one stands.

## Proto Mk0 — Typeless

`id` proto

- **boss notes** `[ready]` Looks: placeholder only, a plain grey rectangle in his palette. Weakness reaction: none, he has no weakness. Death: the generic one (owner, bug of build 1210): he flashes white and his primary colour, then fades out.

- **palette primary** `[ready]` #6B7384
- **palette secondary** `[ready]` #313139
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 0.8x player height (prototype chassis)
- **attack name** `[ready]` Ballistic barrage
- **weapon name** `[ready]` Nullfire Drone
- **palette notes** `[ready]` Light grey / dark grey
- **boss weakness A** `[ready]` Typeless — no elemental weakness.
- **boss weakness B** `[ready]` None — this boss has no second weakness on the chart.
- **arena** `[ready]` Military weapons bunker, grey all over, with red kept for warnings. Two small ceiling turrets; sand-colored sandbag positions at both ends with olive ammo cans; a rack of bombs; a rack of artillery shells; a firing chart on the back wall; 3 Nullfire Drones lying about; an armor test plate dented by bullet strikes; a blast door marked 01; bullet pockmarks in the walls; and spent brass cases on the floor. 3 seconds before turrets fire, two searchlights sweep the arena, tracking the player (with no angle limitations), and a red alarm light on the ceiling beam spins up just before the turrets fire.
- **arena furniture** `[ready]` Two ceiling turrets at 28% and 72% of the room width. Same at every layer — what the layers change is how finely they aim, not what is in the room.
- **hazard L1** `[ready]` Turrets visibly track and aim at player to nearest 45°, all firing simultaneous short 3-bullet bursts of slightly slow bullets; 15s cooldown.
- **hazard L2** `[ready]` Same number of turrets; visibly track and aim within nearest 22.5°; slightly reduced cooldown.
- **hazard L3** `[ready]` Same number of turrets; visibly track and aim within nearest 11.25°; further reduced cooldown.
- **attack L1** `[ready]` Moves back and forth on the stage, occasionally stopping, waiting a moment, then fire a 3 bullet spread directly forward toward the player with mild auto-aim, dealing small damage.
- **attack L2** `[ready]` Moves back and forth across the stage, occasionally stopping, waiting a moment, then firing a 3-bullet spread directly forward toward the player with mild auto-aim or aiming directly at the player and shooting a string of 5 bullets that do not auto-aim. Boss stops tracking the player during the 5-bullet string, aiming where the player was at the time the first of 5 bullets comes out.
- **attack L3** `[ready]` Moves back and forth across the stage, occasionally stopping, waiting a moment, then fire either a set of 2 3-bullet spread directly forward toward the player with mild auto-aim or aim directly at the player, tracking the players movements while continuously shooting a string of 5 bullets that do not auto aim, either way, dealing small damage.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; a small gray drone hovers well above and in front of the player's shoulder. Very slowly refills the current clip when no enemies are present. When the clip is fully depleted, indicate this emergency reload by making the drone dark grey and cease firing until the colored clip completes. It continuously auto-aims at the nearest enemy and auto-fires; only if an enemy is on screen is a neutral bullet with a clip cooldown time equal to one and a half times the current level's clip size divided by the current level's shot per second (clip_cooldown=1.5(clip_size/fire_rate)).
- **weapon Lv1** `[ready]` Single shot, mild damage, weapon auto aims but bullet does not auto aim, 1 shot per 3 seconds, 10 ammo clip.
- **weapon Lv3** `[ready]` Weapon auto aims; Bullet does not auto-aim. 3-bullet burst of bullets. One set of bullets per 3 seconds, like a rifle. 9 bullet clip
- **weapon Lv6** `[ready]` 3 bullet burst; bullet does not auto-aim; bullet splits into 3 fragments after a brief time; fragments have moderate auto-aim and rapid acceleration. Fragments can not change target mid flight
- **weapon Lv10** `[ready]` Weapon now fires straight up instead of Auto aiming; each bullet targets a different enemy, traveling in a wide arc with high strong auto aim and rapidly acceleration bullet speed. 5 shots per second;  does not split into fragments; 30 bullet clip
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[wip]` [x] furniture · [x] arena background · [ ] boss · [x] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-proto-stage.ogg` — plays on the overworld approach to Proto Mk0's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-proto-arena.ogg`.

## Blaze Man — Fire

`id` blaze

- **boss notes** `[ready]` Looks: placeholder only, a plain red rectangle in his palette. Weakness reaction: not built yet. Death: the generic one (owner, bug of build 1210): he flashes white and his primary colour, then fades out. A weakness death is added when his notes describe one.

- **palette primary** `[ready]` #DE1018
- **palette secondary** `[ready]` #101010
- **palette outline** `[ready]` #080810
- **scale** `[wip]` 1.75x player height (average build)
- **attack name** `[ready]` Inferno Wheel
- **weapon name** `[ready]` Blaze Wheel
- **palette notes** `[deferred]`
- **boss weakness A** `[wip]` Ground
- **boss weakness B** `[wip]` Water
- **boss weakness secret** `[wip]` Rock
- **arena** `[ready]` Silhouette of a faintly glowing active volcano as the background. A few short platforms phase in and out in random places throughout the entire fight as shelter. Never shall all airborne platforms simultaneously have Hot. Wet cancels out Hot, sand from the quake hammer cancels out Hot. Dealing damage to the boss with the granite form or the granite form stones applies flinch
- **arena furniture** `[ready]` Three phasing platforms at alternating heights, and a floodable floor that the layer-3 lava rises into. AT LAYER 3 ONLY the boss gains his own lift — a fourth platform riding a slow sine that never phases out, so he stops taking one of the player's three with him when the floor disappears.
- **hazard L1** `[ready]` Brief screen shake → occasional player-width hot flaming rocks slowly fall from top of screen, crumbling on contact with the floor or platforms, leaving Hot there for a few seconds. Moderate damage and applies Burn on player contact. Cycle repeats every 20 seconds or so.
- **hazard L2** `[ready]` Slightly more overt screen shake → slightly more rocks on screen, slightly bigger, falling slightly faster.
- **hazard L3** `[ready]` Same arena hazard as Layer 2.
- **attack L1** `[ready]` Launches a 1 very bouncy fireball toward the player that climb up walls and leave hot trails everywhere it contacts.
- **attack L2** `[ready]` 2 fireballs, much higher bounce heights ; boss has multiple stem angle to choose from
- **attack L3** `[ready]` Same as Layer 2; additionally, the boss will regularly pause their normal attack and jump up to a small platform that moves up and down just for himself a few seconds before the screen shake/Rock fall event. the red pixels of the background ebb rapidly, then the entire floor fills with lava, slowly, up to about one default player height; the lava recedes after 20 seconds, leaving Hot on the ground. ~~Rocks shall fall, but not from right above the platforms while the lava is up.~~ 17 Oct 2026: Semi random spawning of falling rocks, up to 5. If an adjacent platform is not Hot, or won't be hot in the next 3 seconds, then it's okay for rocks to fall there
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Offensive; orange/red glowing backpack sits high on the players back like a backpack. From that backpack fire wheels are lobbed in the direction the player is facing, like a backpack catapult; applies Hot to ground or burn to enemy on contact for a scalable time. Base fire rate fixed for all levels at once set per 3 seconds, and up to 2 fireballs on screen at once. High Fireball contact damage, low rolling contact damage. Standard burn dps standard response to gravity, pits, and platforms.
- **weapon Lv1** `[ready]` Very slight rolling distance; up to 2 on screen; 2s Hot duration applied to surfaces and 2s burn applied on contact with enemies.
- **weapon Lv3** `[ready]` 5s Hot trail duration on ground; moderate roll distance with rapid deceleration while on the ground.
- **weapon Lv6** `[ready]` Adds a second fireball launched simultaneously on a slightly taller, much wider arc, contacting the ground shortly after the first, approximately where the first is projected to terminate, then continuing its own equal roll distance. Up to 2 on screen;
- **weapon Lv10** `[ready]` Combined effective roll distance shall be full screen (half for each fireball); fireballs explode on contact with enemies, dealing damage with a one fireball radius in all directions and applying 2s Burn to each event damaged. fireballs rapidly accelerate while on the ground
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[ready]` [x] furniture · [x] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[ready]` `bgm-blaze-stage.ogg` — plays on the overworld approach to Blaze Man's door. AI-made (openmusic.ai, from the fire recipe in the openmusic-bgm skill) at the owner's request, 2026-10-01. 155 BPM, cut to 52 bars (80.42 s) at the bar line, starting on the first sound.
- **bgm arena file** `[ready]` `bgm-blaze-arena.ogg` — plays inside Blaze Man's boss room. AI-made (openmusic.ai, from the fire recipe in the openmusic-bgm skill) at the owner's request, 2026-10-21. 54 bars at about 156 beats a minute: 82.95 s, looped as handed off.

## Tempest Man — Water

`id` tempest

- **boss notes** `[ready]` Looks: placeholder only, a plain rectangle in his palette. Weakness reaction: not built yet. Death: the generic one (owner, bug of build 1210): he flashes white and his primary colour, then fades out. A weakness death is added when his notes describe one.

- **palette primary** `[ready]` #105ABD
- **palette secondary** `[ready]` #F7C618
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.5x player height (below average build)
- **attack name** `[ready]` Aqua Torrent
- **weapon name** `[ready]` Torrent Cannon
- **palette notes** `[ready]` Blue yellow guy with a large grey hydro jet pack. The grey is NOT one of his three palette colours — blue, yellow and the shared outline spend all three. The jetpack is a separate object attached to his back, carrying its own greys, drawn whether or not he is thrusting. 11 Nov 2026: the jetpack is drawn into his body pictures (asked "drawn into his body pictures, or stay a separate piece that swivels?", the owner's answer: "Part of his body"); the game draws only the water.
- **boss weakness A** `[wip]` Electric
- **boss weakness B** `[wip]` Grass
- **arena** `[ready]` Background theme dark cloudy skies. Bolts of lightning and screen flashes telegraph the heavy rain direction changes
- **arena furniture** `[ready]` Two steel pipes protruding from the upper corners, a grate-covered central drain carrying a spike ball, and ankle-deep floor water. Barrels come out of the pipes and are popped by the central ball, which is what caps their number. The boss's placeholder also carries a small grey jetpack with two downward nozzles that pivot appropriately in the direction opposite the boss.
- **hazard L1** `[ready]` Heavy rain pouring straight down top-to-bottom, applies a continuous directional force vector / velocity bias that pushes player in the direction of the rain.
  Steady, powerful water flows out of large steel pipes that are protruding from the walls in the upper corners of the stage. The water cascades down and across the floor toward a grate-covered central drain/pit that all water drains into. Floor water should be ankle-deep with very strong inward-flowing currents that visibly pull toward the center. Jumps while in contact with this ankle deep water have 80% the jump strength; midair jumps are only affected by the rain forces. Occasional very large brown barrels float from the steel pipes which break open and despawn on contact with the spike ball. Player can stand on them or shoot them to destroy them. Player moves with the barrel while standing on it, and takes heavy knockback but no damage if they are standing on the barrel when it breaks
- **hazard L2** `[ready]` Heavy rain cycling through one of 3 directions (top-to-bottom, diagonal down+left, diagonal down+right) applies a continuous directional force vector / velocity bias that pushes player in the direction of the rain. Lightning bolts in the background telegraph the rain direction is about to change.
  Steady, powerful water flows out of large steel pipes that are protruding from the walls in the upper corners of the stage. The water cascades down and across the floor toward a grate-covered central drain/pit that all water drains into. Floor water should be ankle-deep with strong inward-flowing currents that visibly pull toward the center. Jumps while in contact with this ankle deep water have 80% the jump strength; midair jumps are only affected by the rain forces. Occasional large brown barrels. Player can stand on barrels or shoot the barrels to destroy them.
- **hazard L3** `[ready]` Rain changes direction with limited tapering down between direction changes, with a random duration of at least 3s. Lightning bolts in the background are now brought enough to wash it the screen like a flash bang. Steady, powerful water flows out of large steel pipes that are protruding from the walls in the upper corners of the stage. The water cascades down and across the floor toward a grate-covered central drain/pit that all water drains into. Floor water should be ankle-deep with strong inward-flowing currents that visibly pull toward the center. Jumps while in contact with this knee deep water have 80% the jump strength; midair jumps are only affected by the rain forces. Both walls are now lined with spoke balls.
- **attack L1** `[ready]` Boss hovers around the stage periodically dropping spike balls that splash into the water and drift toward the drain. when hovering the jet fuel level slowly decreases. Once the tank hits empty, immediately navigate to the nearest wall and perform a controlled propulsive vertical landing. Then slowly refill the tank bar. Once full short hop ascend to cruising heights again. Player takes moderate damage from contact with boss. Jetpack pushes the player in the direction of the water's travel and blocks player bullets.
- **attack L2** `[ready]` Layer 2 does layer 1 stuff, plus sometimes instead of a hop and takeoff, the boss slightly squats and does a watery dashing charge across the level then regular again. Any random combination
- **attack L3** `[ready]` Same as l1 only instead of a controlled vertical landing on empty, go to the nearest corner, wait 1.5s then divebomb toward the players horizontal location at end of 1.5s ready. Divebomb produces a tsunami 3x the bosses height in both directions on contact with the ground. As the wave approaches, Player must jump to the waters surface when it gets above their head, then basically button mash jump to skip on the waters surface. Failure to stay close to the surface as the wave crashes into the far wall causes player to be pinned against wall spike balls until the wave dissipates
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; small, grey two-nozzle jetpack that has a blue layer on top that indicates a tank fill level. Rapidly self refilling water supply when not producing weapon affects. Tank capacity and refill rate level scalable
- **weapon Lv1** `[ready]` Large Burst of mild damage large knockback water when landing on the ground
- **weapon Lv3** `[ready]` Large Burst of mild damage large knockback water when jumping or double jumping and upon landing on the ground.
- **weapon Lv6** `[ready]` Add the ability to hover at the apex of any jump by holding the jump button which shoots two water jets directly downward with very low damage and large knockback
- **weapon Lv10** `[ready]` Add a straight down nosedive that produces a large tidal wave in both horizontal directions on contact with a surface. Activated by tapping jump after a water hover has started. Consumes all remaining water. Size is initially taller than the player, but scaled down based on the amount of water remaining in the tank
- **weapon art** `[wip]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[ready]` [x] furniture · [x] arena background · [x] boss · [x] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-tempest-stage.ogg` — plays on the overworld approach to Tempest Man's door.
- **bgm arena file** `[ready]` `bgm-tempest-arena.ogg` — plays inside Tempest Man's boss room. AI-made (openmusic.ai, from the water recipe in the openmusic-bgm skill) at the owner's request, 2026-10-19. 50.26 s, looped as handed off.

## Volt Man — Electric

`id` volt

- **boss notes** `[ready]` Looks: placeholder only, a plain rectangle in his palette. Weakness reaction: not built yet. Death: the generic one (owner, bug of build 1210): he flashes white and his primary colour, then fades out. A weakness death is added when his notes describe one.

- **palette primary** `[ready]` #F7D629
- **palette secondary** `[ready]` #5A21B5
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.65x player height (average build)
- **attack name** `[ready]` Chain Spark
- **weapon name** `[ready]` Volt Spark
- **palette notes** `[ready]` Yellow primary; deep purple secondary.
- **boss weakness A** `[wip]` Ground
- **boss weakness B** `[ready]` None — this boss has no second weakness on the chart.
- **arena** `[ready]` All furniture, hazards, and boss layer attacks shall be synched to a common ~~1s~~ 2s beat. Two industrial speakers with pulsing membrane pulse every ~~1s~~ 2s indicating this arena wide beat; ~~several platforms phase in and out slowly in genuinely random locations, 2 at a time, 3 seconds apart, each set lasting 5 seconds 6 seconds apart, each set lasting 10 seconds.~~ 17 Oct 2026: It needs to be 2 second beat, lining up with every other audio beat. Everything in the room runs half as fast. 23 Nov 2026: "For now use an exact 30.000 bpm metronome, and align the following to it". "A fixed count of 4 platforms, at all times, with 4 others as outlines, spawning anywhere in the middle 50% of the horizontal area with 2 states (dashed outline, on) running every 4 beats each". The outlines show where the next set will appear (owner's answer).
- **arena furniture** `[ready]` ~~Four phasing platforms that phase in at a new location each time they phase IN, 2 at a time, 3 seconds apart, each set lasting 5 seconds 6 seconds apart, each set lasting 10 seconds.~~ eight floor panels. Two large industrial speakers that are visual only. ~~two long industrial power lines at 30% and 70% arena width. The cables are drawn at every layer and but the conductors and the electrified tip are only drawn at layer 2 and layer 3.~~ 23 Nov 2026: eight platforms, "A fixed count of 4 platforms, at all times, with 4 others as outlines, spawning anywhere in the middle 50% of the horizontal area with 2 states (dashed outline, on) running every 4 beats each". No power lines; the purple bolts strike at the old cable spots, 30% and 70% of the room (owner's answer).
- **hazard L1** `[ready]` ~~Floor panels electrify in a very slow left-to-right sweep, one panel at a time, visually discharging and leaving that panel electrified. The start of each panels hurt box will be telegraphed by a blinking red and yellow light on the panel 1s 2s before it electrically discharges. Discharge animation lasts 1s 2s and causes flinch and moderate damage and but not stun. Lingering electrification of the panel lasts 3s 6s. Lingering electrified panel deals mild damage and a short Stun. Next panel telegraph starts immediately after discharge duration.~~ 23 Nov 2026: "ground floor tiles warn for one beat, then discharge for one beat, then the next tiles warns for one beat (these tiles will only have 3 states [off, warn, discharge])". One tile at a time, left to right (owner's answer). "Purple stage bolts will strike on every 15th beat, with the 11th beat lights off 12th lights on and 13th-14th beat lights off". The same at every layer (owner's answer).
- **hazard L2** `[ready]` ~~Per sweep: after final panel has finished discharging, the arena brightness flickers dark normal dark, staying dark. then after the last of the electrified panels have finished being electrified the two power lines sparkle for 1s 2s then discharge luminous,  neon purple lightning bolts that stay still for 1s 2s before fading over a second two-second period while the arena brightness returns to normal equivalently. The power lines are inert between arcs and can be stood under safely.~~ 23 Nov 2026: the same as hazard L1 at every layer (owner's answer).
- **hazard L3** `[ready]` ~~The sweep runs in both directions at once, meeting in the middle. Vertical Bolts at the end of a sweep now chain through nearby minions and into the player if the player is close to them, destroying the minions and damaging the player and applying stun~~ 23 Nov 2026: the same as hazard L1 at every layer (owner's answer).
- **attack L1** `[ready]` Infrequently fires up to 1 zigzag lightning bolt toward the player that has a long yellow tail. These lightning bolts ricochet on surfaces. contact with the player deals mild damage and apply mild stun. Damage and size and stun duration decrease with total travel distance 23 Nov 2026: "Boss should never walk, but rather "speed of light move" from one random spot in the arena to another every 4 beats, never affected by gravity". He moves as a blur streak and touching him on the way still hurts; he fires his bolts on the beat after each move (owner's answers).
- **attack L2** `[ready]` 2 sets of bolts with a longer bounce life, fired as a primary bolt and a secondary bolt which is shot on a slightly shallower angle causing the two paths to eventually intersect.
- **attack L3** `[ready]` Bolts no longer lose size on bounce, only reduce in damage delt. ~~Occasionally the boss jumps and slams into the floor, briefly energising every panel destroying any ground minions that are on those panels.~~ 23 Nov 2026: no slam, he is never affected by gravity (owner).
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Fixed-range electric burst with typical fire rate and base damage that chains to nearby enemies with diminishing damage. Chain distance tolerance scaled with level. 17 Oct 2026: I think all enemies touched by the chain get stunned. The same chain shouldn't retouch an enemy, and when breaking ties for distance away to receive the chain hit, prefer the chain. Aim for an enemy that was not hit by a previous chain attack. If a tie continues to persist after this, choose one at random 23 Nov 2026: Likewise, the player lightning weapon needs to have the same semi random advancing zigzag bolt. If you review the pattern from lightning level 1 to lvl 10 you will see this is all about a bolt that grows. Asked when an enemy gets hurt: "When the bolt reaches it".
- **weapon Lv1** `[ready]` 0 chains; 1s stun on first enemy contact.
- **weapon Lv3** `[ready]` Chain damage to 2 additional enemy, ~~first enemy gets stunned, additional enemies do not get stunned. No enemy can be hit more than twice in one complete hit+chain hit attack~~
- **weapon Lv6** `[ready]` 2s stun on first enemy contact; chain damage to a total of 3 additional enemies, stunned for 1 sec. ~~No enemy can be hit more than twice in one complete hit+chain hit attack~~
- **weapon Lv10** `[ready]` Chain damage hits up to 3 nearby enemies near the first enemy contacted; which then continue to chain up to 2 additional nearby enemies, which turn continue to chain to up to 1 additional enemy. ~~No enemy can be hit more than twice in one complete hit+chain hit attack~~
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[ready]` [x] furniture · [x] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-volt-stage.ogg` — plays on the overworld approach to Volt Man's door.
- **bgm arena file** `[ready]` `bgm-volt-arena.ogg` — plays inside Volt Man's boss room: a plain metronome at exactly 30.000 beats a minute, one click on each 2-second beat of his room, 30.00 s, looped as handed off. Made by Claude at the owner's request, 2026-11-23, in their words: "I think I need to have a human make the electric arena music to ensure it works as an audio que. For now use an exact 30.000 bpm metronome". It replaced the openmusic.ai track.

## Thorn Man — Grass

`id` thorn

- **boss notes** `[ready]` Looks: a tall, skinny ninja with coiled grassy vines for arms, which end in 2 very large shuriken, which stretch out to attack the player from afar. Weakness reaction: Fire: Hot keeps his ground cover receded for 3x the normal duration, and he holds a burn twice as long. Poison: while poisoned kunai fall with a much steeper angle. Death: Generic: he flashes white and his primary color. Fire (including burn dps): if off the ground, return to ground level, then fall to his knees and otherwise limp. Frame by frame slowly fade all colors on the boss to ash grey, then blow away like grey cherry blossom petals. Poison (including poisoned dps: if off the ground, return to ground level, then fall to his knees and otherwise limp. Frame by frame slowly fade all greens on the boss to dry brown, then anything that was originally green gets blown off like rustling leaves in the fall, leaving a very thin, tree trunk-like silhouette that blends in well with the background

- **palette primary** `[ready]` #29AD18
- **palette secondary** `[ready]` #5A4231
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.8x player height (tall skinny build)
- **attack name** `[ready]` Vine Lash
- **weapon name** `[ready]` Simon's whip
- **boss weakness A** `[ready]` Fire
- **boss weakness B** `[ready]` Poison
- **arena** `[ready]` Overgrown greenhouse with a shattered glass roof; Small square Phillips head shaped tiles are present at various places in the background that will occasionally fade into the foreground for the boss to interact with
- **arena furniture** `[ready]` Thorny overgrown tiles, referred below as ground cover. When fully grown are slightly taller than the player, reside one layer above the player, dense, but not so dense that the player is hard to discern. Players damage sources cause the growth to recede. Applying Hot attribute to an overgrowth tile causes the tile to STAY RECEDED for 3x the normal duration, and be visually indicated by that tile turning black with small red glowing embers. Scorched earth grows back at the same rate once it starts; it just starts much later. Poison type damage sources start growing back like normal but grow significantly slower
- **hazard L1** `[ready]` Arena starts with all Ground cover tiles fully grown on the floor, covering the full width of the arena. Player damage sources that travel within 1 standing player height of a ground cover tile "scare" the growth to recede for 5 seconds. Hazard level 1 ground cover will only cause a moderate movement speed drop at full height, which will be to about chest level, with the slowdown scaled to the height of that tiles ground cover.
- **hazard L2** `[ready]` First instance of player damage source nearby causes the ground cover to mostly recede instead of fully recede. 2nd damage source within 1s caused it to fully recede for the normal duration.
- **hazard L3** `[ready]`  2 large, high hp Seed pods slowly grow on either corner of the arena, at full size a thin vine from each starts incrementing toward the player, constricting them on contact. If pod is defeated then it burst into a 5 way burst of spores, then slowly regrows. If defeated by poison then the pod wilt to browns and tans and doesn't regrow or burst. If damaged by fire damage then vines rapidly recede and if defeated by fire damage engulf in a brief large inferno, de-spawning the pod and leaving behind fresh Hot attribute 23 Nov 2026: The vines growing out of the seed pods should grow in discrete segments, branching semi randomly, but always in an advancing direction, toward the player zigzagging like a vine. Shooting the vine or the pod should make the vine received a bit. Work with simple geometry and well give it to Design once the coffee is improved. Asked what the branches do: "No branches for the vine, the zigzag is one vine, perhaps glammed up with a leaf every once in a while". Asked how far a hit makes it recede: "Any hit: a few segments".
- **attack L1** `[ready]` Shoots a pair of large straight vines directly at the player's current location. On hit: constrict for several seconds, reel the player in, then toss diagonally to the far wall — heavy damage on wall contact. On miss: pulls the boss to that point and fires again, up to 3 times before a cooldown.
- **attack L2** `[ready]` Same as layer one but increase the consecutive grab attempts from 3 to 4 and add an attack cycle where the boss uses a random foreground Phillips head tile to grapple onto, rapidly pulling himself to it, and throwing a spread of 3 leaf-like kunai toward the player
- **attack L3** `[ready]` Same as layer 2 but now 5-way kunai and the 4 constructive grab attempts steadily increase speed until next cooldown
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Stand still while cracking a directional-input whip-like vine that reels in enemies then immediately throws them back as projectiles. The crack itself is fast — ~~out and back inside a sixth of a second~~ — but the fire rate is low, so each one is a committed read rather than a stream. A small glint marks the tip: a narrow, high-damage zone, and the only part of the vine that catches anything. Contact anywhere else along it deals medium damage and lets go. 17 Oct 2026: What defines the tip will have to be a sweet spot hitbox versus sour spot, which is the rest of the length of the whip. 19 Oct 2026: the crack is Simon's Super Castlevania IV whip at this game's pace, option B of the Whip Timing Lab: whip behind him 5 steps, swung overhead 5 steps, cracked out 10 steps. "Overhead arc hurts too". "Starting out base cooldown should be 90 steps". A crack during a slide: "Keep sliding"; if the slide ends first, "Stands up mid-crack".
- **weapon Lv1** `[ready]` Short reach; can only reel in and damage minions; mild knockback but does not toss or constrict them.
- **weapon Lv3** `[ready]` Increased reach. Each hit applies a stack of constrict and if a minion then tosses straight forward a moderate distance before being affected by gravity and rolling to a stop. ~~Check for lethal damage after completing the toss and the minion comes to rest.~~ 17 Oct 2026: Level three when the minion gets pulled in and tossed back that minion only receives damage on collision with other enemies or obstacles. Minion projectile does not deal damage butt has very large knockback. Affected by diagonal inputs; On enemy contact: perform the attack as described. Else if on the ground and contacting the outer 20% of a platform: grapple on top of that platform. If in the air and contacting a platform or ceiling: swing forward in the current direction, then release.
- **weapon Lv6** `[ready]` Significantly increased reach.
- **weapon Lv10** `[ready]` Now constricts mini-bosses and applies DPS for 5 seconds. Now throws minions as high-damage projectiles.
- **weapon art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **boss art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[wip]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[ready]` Mix of pastoral folk and ninja/Japanese flavour: a flute-like lead, with koto-like plucks and taiko-like drums mixed in. Steady pace, around 130–150 beats a minute. The signature sound in the first bar is wooden percussion: wood blocks, bamboo knocks, hollow log drums. Mysterious color, neither happy nor sad, like an eerie abandoned greenhouse.
- **bgm stage file** `[ready]` `bgm-thorn-stage.ogg` — plays on the overworld approach to Thorn Man's door. AI-made (openmusic.ai, from the openmusic-bgm skill's prompt for his bgm stage field) at the owner's request, 2026-11-22. 56 bars at about 138 beats a minute: 97.04 s, looped as handed off.
- **bgm arena file** `[ready]` `bgm-thorn-arena.ogg` — plays inside Thorn Man's boss room. AI-made (openmusic.ai, from the openmusic-bgm skill's prompt for his bgm stage field) at the owner's request, 2026-11-22: his stage track's song slowed 10% with the pitch dropping with it, as the owner asked, for today. 54 bars at about 124 beats a minute: 104.44 s, looped as handed off.

## Frost Man — Ice

`id` frost

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #9CEFE7
- **palette secondary** `[ready]` #FFFFFF
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.85x player height (bulky build)
- **attack name** `[ready]` Glacier Spike
- **weapon name** `[ready]` Frost Guard
- **boss weakness A** `[wip]` Fire
- **boss weakness B** `[ready]` Steel
- **arena** `[wip]` Collapsed refrigeration hall. Frost-rimed pipes overhead, a floor of cracked ice over dark water, and a background of frozen machinery.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Icicles form on the ceiling pipes and fall after a visible growth tell. They shatter on impact and leave a slick patch that reduces contact friction for a few seconds.
- **hazard L2** `[wip]` More icicles, forming faster, and the floor slick left behind lasts noticeably longer so patches begin to join up.
- **hazard L3** `[wip]` A section of floor freezes over entirely and stays slick until the layer cycle ends, while icicles continue to fall onto it.
- **attack L1** `[wip]` Blizzard animation freezes all surfaces making them slippery, then drops icicles from above while the boss is protected by projectile-reflecting armor. Armor, blizzard and icicles subside during cooldown.
- **attack L2** `[wip]` The blizzard now also pushes the player toward one wall for its duration, and the reflective armour holds through the whole icicle drop instead of subsiding partway.
- **attack L3** `[wip]` Two blizzard cycles run back to back with no gap between them. During the second the boss slides along the frozen floor, so the armoured body is also a moving obstacle.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; slowly forms a large shield of ice in front of the player that slowly bulks up. Short cooldown if damaged; long cooldown if destroyed by damage.
- **weapon Lv1** `[ready]` Very slow ice buildup. Full Shield blocks the equivalent of 3 minion projectile; breaks and freezes the opponent if contacting a minion instead.
- **weapon Lv3** `[ready]` Full Shield blocks the equivalent of 4 minion attacks; breaks from damage or from contact cause shield to break into 3 small ice shards that shot out from the top edge of the shield with the middle one at a 45 deg angle and side ones at 67.5 degrees and 22.5 def from the horizon; freezes the opponent if contacting a minion or the water boss.
- **weapon Lv6** `[ready]` Shield now breaks into 4 small ice shards, equally spaced but now the bottom one is 22.5deg below the horizon, and all shards pierce
- **weapon Lv10** `[wip]` Standing still briefly forms ice armour around the player: incoming damage and knockback are nulled and projectiles reflect back at whoever fired them. The armour FADES as it nulls damage, the same way the shield does at the lower rungs, rather than running on a timer. When it finally breaks it throws a 7-way spread of ice outward in all directions.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-frost-stage.ogg` — plays on the overworld approach to Frost Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-frost-arena.ogg` — plays inside Frost Man's boss room.

## Strike Man — Fighting

`id` strike

- **boss notes** `[ready]` Looks: a rusty robot boxer on a tank-tread base, one large red eye, round red gloves. Weakness reaction: Psychic: a psychic hit gives a training bag a purple outline, lifts it and throws it at him. He jolts and falls limp, leaned back about 45 degrees with treads planted. Stage 1: eye flickering, yellow stars circling his head, for 5 seconds. Stage 2, if the bag lands while he is staggered or under 30 seconds after a stagger ended: smoke, sparks and yellow birdies. Flying: not built yet. Death: the generic one (owner, bug of build 1210): his idle sprite flashes white and his primary colour, then fades out. A weakness death is added when his notes describe one.

- **palette primary** `[ready]` #E76B31
- **palette secondary** `[ready]` #7B2910
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.83x player height, a little shorter and a bit wider: 44 tall by 38 wide (heavyweight boxer build)
- **attack name** `[ready]` Rush Combo
- **weapon name** `[ready]` Strike Gauntlet
- **boss weakness A** `[ready]` Psychic
- **boss weakness B** `[wip]` Flying
- **arena** `[ready]` Underground fight pit: chain-link cage walls, a stained mat floor, and a background of hanging lamps.
- **arena furniture** `[ready]` Two training bags swing along from above. They can be stood on by the player, and if damaged by psychic type gain a purple outline, slowly rise in the air, then slam the boss for 1/4 boss hp total damage. The punching bags need to be targetable by psychic orb, regardless of orb level, targeting the nearest punching bag, raising slowly, then throwing at the boss, dealing heavy damage. Hit from the first bag knocks the boss down, causes 3 5-point stars to orbit around the bosses head when they get up, and remain in an idle animation for 5 seconds. Subsequent bag thrown by psi orb does the same thing but this time little yellow birdies orbit and the stun lasts 7 seconds.
- **hazard L1** `[ready]` Weighted training bags travel across the room on ceiling rails at a very slow but steady pace, dealing knockback and light damage. Their path is fixed and learnable. Tops of bags can be stood on. Bags can be punched by boss to knock you off them if player stands on them too long
- **hazard L2** `[ready]` Two bags on crossing paths, boss has a moderate chance of pulling one down as a shield whenever taking ranged damage
- **hazard L3** `[ready]` Same as hazard l2 only now the boss will throw the bag at player for gravy damage after using as a shield.
- **attack L1** `[ready]` Attacks are inspired by street fighter 2 balrog, typical American heavyweight boxer type. Short straight jabs, a quick back dash for dodge, and a lunging strike where the boss leans back, readies their punch, then thrusts forward with the gloved fist, traveling a great distance in the process.
- **attack L2** `[ready]` Adds a guard stance between combos that reflects the first shot it takes, and a Rising Break uppercut he throws as an anti-air the moment the player is above him, chasing upward once before he lands — jumping over him stops being free.
- **attack L3** `[ready]` Adds a thrown Force Blast when the player keeps their distance, and a spinning kick that crosses the room and cannot be cleanly jumped. The combo can also be cancelled into a dash mid-string, so he finishes it from the side he did not start on. Near gets jabbed, above gets the uppercut, far gets the blast, and the spin closes whatever gap is left.
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Offensive; Close-range powerful punching gloves with knockback and damage reduction during attack animations. Tap attack for a quick low-damage lunging combo-starter jab; long-press attack 0.4s for a combo finisher.
- **weapon Lv1** `[ready]` 2 jabs, or 1 jab and one combo finisher.
- **weapon Lv3** `[ready]` Jab chain extends to three hits; the third hit causes flinch and moderate knockback. Long-press finisher gains a short forward lunge that travels through the current target, stopping on contact with a second enemy or the edge of a platform or the edge of a pit or a short distance.
- **weapon Lv6** `[ready]` Finisher launches the target upward, opening a juggle. Damage reduction during the animation increases. Finisher lunge travels through the current target, stopping on contact with a third enemy or the edge of a platform or the edge of a pit or a medium distance.
- **weapon Lv10** `[ready]` Finisher becomes a full dash-through that passes through all enemies, hitting every one it crosses and that travels through the current target, stopping on contact with the edge of a platform or the edge of a pit or a very large distance.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[ready]` [x] furniture · [x] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-strike-stage.ogg` — plays on the overworld approach to Strike Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-strike-arena.ogg` — plays inside Strike Man's boss room.

## Venom Man — Poison

`id` venom

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #AD29D6
- **palette secondary** `[ready]` #84CE18
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.7x player height (average build)
- **attack name** `[ready]` Toxic Cloud
- **weapon name** `[ready]` Venom Spray
- **palette notes** `[wip]` Violet primary; lime secondary. Violet is the standard poison read; the original sickly-green primary collided with Thorn.
- **boss weakness A** `[wip]` Ground
- **boss weakness B** `[wip]` Psychic
- **arena** `[wip]` Chemical processing floor: corroded vats, drip lines and grated walkways over a sump. Background is a bank of pressure tanks weeping green.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Overhead drip lines leak at fixed points onto the floor, building small corrosive pools that apply Poisoned on contact and evaporate after several seconds.
- **hazard L2** `[wip]` More leak points, building pools faster, plus a low toxic haze that sits in the bottom few pixels of the room and applies Poisoned while stood in it.
- **hazard L3** `[wip]` The haze rises to about knee height and drifts slowly across the room, so the safe ground moves rather than the player simply avoiding fixed spots.
- **attack L1** `[wip]` Releases lingering poison clouds that drain health over time and reduce player speed.
- **attack L2** `[wip]` Clouds are released in an arc rather than dropped in place, and now linger long enough for two to be present at once.
- **attack L3** `[wip]` On release the clouds slowly drift toward the player instead of staying put, and a popped cloud leaves a corrosive pool where it dispersed.
- **weapon class** `[wip]` Offensive
- **weapon** `[wip]` Sprays a cone of poison that damages over time and weakens enemies. Per-level scaling: larger cloud + stronger DoT.
- **weapon Lv1** `[wip]` Short cone, low DoT; Poisoned lasts a few seconds and does not stack.
- **weapon Lv3** `[wip]` Wider cone and longer Poisoned duration; the cone now passes through the first enemy it hits.
- **weapon Lv6** `[wip]` Lv6+: clouds can be detonated for burst damage.
- **weapon Lv10** `[wip]` Poisoned enemies drop health pickups when killed.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[deferred]` [ ] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-venom-stage.ogg` — plays on the overworld approach to Venom Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-venom-arena.ogg` — plays inside Venom Man's boss room.

## Quake Man — Ground

`id` quake

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #A56321
- **palette secondary** `[ready]` #D6B56B
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.95x player height (bulky build)
- **attack name** `[ready]` Seismic Stomp
- **weapon name** `[ready]` Quake Hammer
- **boss weakness A** `[wip]` Water
- **boss weakness B** `[wip]` Grass
- **arena** `[wip]` Deep excavation site: layered rock strata walls, timber shoring, and a background of stalled drilling rigs.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` The ground fissures at telegraphed points and a rock pillar rises, dealing damage on the way up and remaining as a solid obstacle until it sinks again.
- **hazard L2** `[wip]` Pillars rise in pairs, and some now rise from the ceiling downward so the safe lane is a gap rather than a floor position.
- **hazard L3** `[wip]` A rolling wave of pillars crosses the room end to end, forcing continuous movement rather than choosing a spot to stand.
- **attack L1** `[wip]` Causes screen-wide tremors and rising rock pillars.
- **attack L2** `[wip]` The stomp now sends two shockwaves in both directions, and the tremor briefly disables the player's footing so a jump has to be timed before the shake, not during it.
- **attack L3** `[wip]` The stomp collapses part of the ceiling, adding falling debris to the shockwave, and pillars raised by the arena hazard are shattered into projectiles by the wave.
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Offensive; a big rock hammer in the style of King Dedede's. TAP is a jab: three taps make jab, jab, finisher, following Dedede's neutral A-A-A in Smash Ultimate without the rapid-fire spin in the middle (jab 1 hits on frame 10 and takes the next press from frame 13 to 30; jab 2 hits on its frame 11 and takes the next press from 18 to 27; the finisher hits 4 frames in, launches, and lets go on frame 50). HOLD is a charge modelled on Dedede's Jet Hammer, with the hammer held overhead as in his forward smash; it can be held as long as the player likes. RELEASE swings it: it lands about 10 frames later (9 at full charge) and does heavy damage at full charge. Once the charge is let go the player cannot move at all — no walking, turning or jumping — until the swing is over. Let go in the air and the hammer drives the player straight down (the air dive); the swing lands on the ground where they land. Damage is in broad words until it is dialled in: jabs low-medium, finisher medium, the swing medium-heavy rising toward heavy, heavy at full charge. Nothing the hammer does stuns. No charge bar: the tell is the hammer held overhead. (From the owner's messages of 10 Oct 2026.)
- **weapon Lv1** `[ready]` Slow charge (Jet Hammer's 2 seconds) and nothing special at full charge. The player cannot walk while charging or swinging, jabs included.
- **weapon Lv3** `[ready]` Faster charge (1.5 seconds). The swing makes a small, medium or large DAMAGING dust cloud where it lands, on an enemy or on the ground: small under half a charge, medium up to full, large at full. The cloud hurts what is caught in it, apart from the enemy the hammer itself hit. A full charge shows itself with small dust clouds puffing round the hammer head, which also trembles. Jabs and the charge can be done while moving, at walking speed (half the normal speed).
- **weapon Lv6** `[ready]` Jabs at full running speed. Much faster charge (0.75 seconds). Still slowed to walking speed while charging.
- **weapon Lv10** `[ready]` A full charge that lands on the GROUND throws long slender sand spikes diagonally forward from where the hammer hit. They hurt only while growing; then they stand for half a second, hurting nothing but blocking enemy shots and minions; then they fall as a free-falling shower of sand, each grain vanishing at its own random moment between 0.1 and 3 seconds. A boss walks straight through them: a spike he touches turns to sand at once instead of standing its half second.
- **weapon art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-quake-stage.ogg` — plays on the overworld approach to Quake Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-quake-arena.ogg` — plays inside Quake Man's boss room.

## Gale Man — Flying

`id` gale

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #5AADD6
- **palette secondary** `[ready]` #F7F7FF
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.5x player height (petite build)
- **attack name** `[ready]` Wind Vortex
- **weapon name** `[ready]` Gale Vortex
- **boss weakness A** `[wip]` Electric
- **boss weakness B** `[wip]` Rock
- **arena** `[wip]` Open turbine deck at altitude: no side walls, only railings, with slow cloud layers passing behind and a vast rotor turning in the background.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` A steady crosswind pushes the player toward one railing, reversing direction on a slow, clearly telegraphed cycle.
- **hazard L2** `[wip]` The wind gusts rather than holding steady — short, strong bursts strong enough to break a jump arc, separated by calm.
- **hazard L3** `[wip]` Gusts alternate with vacuum pockets that pull toward the rotor, so the player is fighting force in both directions within one cycle.
- **attack L1** `[wip]` Creates tornadoes that suck the player in and launch them upward.
- **attack L2** `[wip]` Two smaller tornadoes at once on crossing paths, and the boss dives through one of them to close distance.
- **attack L3** `[wip]` A single large vortex parks in the centre of the room and pulls continuously while the boss fires wind blades from the edge, so the fight becomes about holding position.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; Mario cape/leaf raccoon tail. white puffs of smoke emerge when falling, significantly reducing fall speed and significantly increasing midair horizontal movement
- **weapon Lv1** `[ready]` Up to 1 puffs while falling, each one cancelling vertical velocity, and separated by a very brief time
- **weapon Lv3** `[wip]` Up to 3 puffs. Puffs pull in nearby enemies underneath player with a small radius during initial frames, then push them straight downward for moderate damage when player midair jumps after a puff has occurred.
- **weapon Lv6** `[wip]` Cape swirl (pitch B, Mario's Cape, picked 9 Dec 2026): each puff swirls the cape and turns nearby enemies around, as the Cape does in Smash, so a Gunner mid-burst fires the wrong way.
- **weapon Lv10** `[wip]` Cape flight, as in Super Mario World: a running jump and steady puffs keep you flying for a few seconds.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[deferred]` [ ] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-gale-stage.ogg` — plays on the overworld approach to Gale Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-gale-arena.ogg` — plays inside Gale Man's boss room.

## Psi Man — Psychic

`id` psi

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #E742BD
- **palette secondary** `[ready]` #F7A5D6
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.55x player height (petite build)
- **attack name** `[ready]` Mind Lift
- **weapon name** `[ready]` Psi Orb
- **boss weakness A** `[ready]` Bug
- **boss weakness B** `[ready]` Ghost
- **arena** `[wip]` Sterile observation chamber: white panelled walls, one-way glass, and slowly rotating geometric shapes suspended in the background.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Sections of floor lose gravity on a slow cycle, telegraphed by the panel dimming; standing in one lifts the player and drops them when it ends.
- **hazard L2** `[wip]` More panels, cycling faster, and some invert to heavy gravity instead — jumps out of them are much shorter.
- **hazard L3** `[wip]` The whole room alternates between low and heavy gravity, with the panels only marking where the effect is strongest.
- **attack L1** `[wip]` Levitates the player and drops them from height while firing homing psychic orbs.
- **attack L2** `[wip]` Levitation now sweeps the player sideways before dropping them, and the homing orbs fire in a ring rather than a stream.
- **attack L3** `[wip]` The boss holds the player suspended while orbs converge, releasing only when an orb connects or the hold times out.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Psychic orb defensive weapon conceptually will auto target and lock incoming bullets/enemies and at high levels throw bullets/enemies back. The punching bags need to be targetable by psychic orb, regardless of orb level, targeting the nearest punching bag.
- **weapon Lv1** `[ready]` One orb circles the player. It flies to the nearest incoming bullet or minion and locks it in place for a moment; a locked bullet then fades and a locked minion is let go. In Strike Man's room it also lifts the nearest training bag.
- **weapon Lv3** `[ready]` Longer reach, a faster orb and a longer lock.
- **weapon Lv6** `[ready]` A second orb. Locked bullets are thrown back at the nearest enemy.
- **weapon Lv10** `[ready]` Locked minions are thrown too, hurled at the nearest enemy as heavy projectiles.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[deferred]` [ ] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-psi-stage.ogg` — plays on the overworld approach to Psi Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-psi-arena.ogg` — plays inside Psi Man's boss room.

## Swarm Man — Bug

`id` swarm

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #B5DE29
- **palette secondary** `[ready]` #4A5A18
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.6x player height (petite build)
- **attack name** `[ready]` Infestation
- **weapon name** `[ready]` Swarm Caller
- **boss weakness A** `[wip]` Fire
- **boss weakness B** `[ready]` Flying
- **arena** `[wip]` Hollowed hive interior: chambered comb walls, resin-slick floor, and a background of drifting larvae sacs.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Comb cells on the walls hatch on a slow cycle, releasing a single drone that tracks lazily and expires after a few seconds.
- **hazard L2** `[wip]` Cells hatch in clusters, and the resin floor now slows movement in patches where a sac has burst.
- **hazard L3** `[wip]` Hatching is continuous from both walls, and the ceiling drops sacs that burst into slowing resin where they land.
- **attack L1** `[wip]` Releases bug drones that home in and explode on contact.
- **attack L2** `[wip]` Drones are released in a wave that spreads before homing, and a drone that misses circles once and makes a second pass.
- **attack L3** `[wip]` The boss splits into a drone cloud and reforms elsewhere in the room, taking reduced damage while dispersed.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; Summons temporary bug allies that attack nearby enemies. Per-level scaling: tougher bugs + longer duration.
- **weapon Lv1** `[ready]` One bug ally, short duration; it attacks the nearest minion and must return to the player briefly between targets
- **weapon Lv3** `[ready]` 2 allies with a longer duration; they now prioritise whatever the player last damaged.
- **weapon Lv6** `[ready]` Lv6: 3 bugs; every other bug spawned will prioritize intercepting projectiles as a meat shield
- **weapon Lv10** `[ready]` Lv10: 5 bugs continuously swarm all over the player forming a shield and slowly respawn after tanking enough damage. Additionally, 3 bugs simultaneously converge on an enemy and kamikaze with an explosive blast.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[deferred]` [ ] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-swarm-stage.ogg` — plays on the overworld approach to Swarm Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-swarm-arena.ogg` — plays inside Swarm Man's boss room.

## Granite Man — Rock

`id` granite

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #634239
- **palette secondary** `[ready]` #A5A594
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 2.0x player height (bulky build)
- **attack name** `[ready]` Boulder Roll
- **weapon name** `[ready]` Granite Form
- **boss weakness A** `[ready]` Grass
- **boss weakness B** `[ready]` Steel
- **arena** `[wip]` Quarry face: stepped stone benches, loose scree, and a background of cut rock walls with old blast scars.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Loose rock sheds from the upper wall at telegraphed points, bouncing once off the floor before settling as a small obstacle that erodes away.
- **hazard L2** `[wip]` Larger rock, more of it, and settled pieces now stack into a low barrier that has to be jumped or destroyed.
- **hazard L3** `[wip]` A sustained rockslide down one side of the room, changing sides between cycles.
- **attack L1** `[wip]` Pushes massive rolling rocks that crush and block paths.
- **attack L2** `[wip]` Two boulders on staggered timing so the gap between them is the only safe window; boulders now break into two smaller rolling pieces on wall contact.
- **attack L3** `[wip]` The boss rides a boulder, so the safe window is beneath a jump rather than behind the roll, and impacts shed debris upward.
- **weapon class** `[ready]` Defensive
- **weapon** `[ready]` Defensive; the player turns to stone — Kirby's Rock form. It is driven by the ABSENCE OF PLAYER INPUT, not by a lack of movement or momentum. 80% damage reduction and total knockback immunity while hardened. Spike immunity while in the rock form. Taking damage in this form causes small stones to spawn around the player that can be attacked by the player to launch them at foes. despawn stones after 15s or after being launched at opponents. Anything the stone lands on gets heavy knockback and heavy damage. the granite statue shapes are: a rocky treasure chest, 8bit megaman in shooting pose, a simple geometric monolith rectangle like from 2001. Random each time. the stones produced need to be a bit larger, affected by normal gravity until struck, need to get launched relative to the location they were hit like billiards, behave a bit more like they have rounded edges. all transforms related to granite form need to have a puff that fades rapidly obscuring the transformation, and although the stat boosts kick in on step 1, the visual should take 10 frames to resolve. i like that attacks while a statue still work, thats fun.
- **weapon Lv1** `[ready]` ~~On the ground, hardening takes about a second of no input. In the air it takes HALF that time, and hardening mid-air slams the player downward with limited horizontal navigation on the way down.~~ standing statue needs to come out slower: 1.5 seconds of no input. get rid of any wait time on the airborne statue: any moment with no input in the air, the airborne statue activates and slams. remove the steering portion for lv 1. reasserting a direction will do nothing at level one, they will stay the stationary statue until it times out. Once the statue contacts any horizontal surface, it cannot move, and the form wears off after 5 seconds. small, 1/4th the player size, stones spawn when incoming damage is detected, up to 3. Hitting lv1 stones knocks it a medium distance along the ground and crumbles on impact like a dirt claud dealing mild damage. all granite form need to have a base cool down of 5 seconds
- **weapon Lv3** `[ready]` ~~If any horizontal movement remains on contact with the ground, it turns into a large (1.2x player) round boulder and rolls for 5x the remaining horizontal movement.~~ If while slamming downward the player reasserts a direction, then puff into a round boulder (1.2x player) and roll the corresponding direction. roll distance/duration scaled to the total vertical distance traveled from reassertion of a direction and landing, sort of like a spinup factor, with diminishing returns for delta height greater than a perfect jump+midair jump. yes to the spin up animation. reduce the weakest roll to 12px. Stop moving and cancel out of form just before falling off cliff edges. boulder rolls and crushes through minions instead of stopping on the first. determine if statue or rolling boulder instead of shifting to boulder from statue.
- **weapon Lv6** `[ready]` Stones can be kicked with ballistic properties like billiards, and explode on contact with enemy instead of just crumble. Jump button cancels granite form. if you jump cancel granite form you need to land
- **weapon Lv10** `[ready]` The player can now walk while hardened. Pressing jump while hardened cancels the form early and throws stone shards out in all directions. This 360 finish is deliberately the same shape as Frost Guard Lv10's — overlap between two weapons is accepted, especially at the deep rungs; no more than two may share a function. once walking is possible, the walking form will be rocker. at level 10 stones explode on contact with enemy after struck and launched. pressing jump cancels out of walking statue or wears off whichever comes first. Rocker walks at half walking speed. Jump while hardened: shards, then he jumps.
- **weapon art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-granite-stage.ogg` — plays on the overworld approach to Granite Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-granite-arena.ogg` — plays inside Granite Man's boss room.

## Wraith Man — Ghost

`id` wraith

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #A58CD6
- **palette secondary** `[ready]` #29214A
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.6x player height (petite build)
- **attack name** `[ready]` Spectral Shift
- **weapon name** `[wip]` Vampiric Touch
- **boss weakness A** `[wip]` Dark
- **boss weakness B** `[wip]` Ghost
- **arena** `[ready]` Derelict chapel: broken pews, a collapsed rose window, and shafts of pale light through dust with partially lit candelabra in the background. No secular imagery
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Cold spots drift slowly through the room, invisible except for a faint distortion; entering one drains a little energy and slows movement briefly.
- **hazard L2** `[wip]` More cold spots, moving faster, and they now leave a short trail that is also unsafe.
- **hazard L3** `[wip]` Cold spots actively track the player at a slow, unhurried pace so they can be outrun but never lost.
- **attack L1** `[wip]` Phases through attacks and counters with intangibility + surprise teleports.
- **attack L2** `[wip]` The boss now leaves an afterimage on each teleport that attacks once before fading, so the real body has to be identified.
- **attack L3** `[wip]` Two afterimages per teleport, and the boss is intangible for longer than it is solid — the fight becomes about recognising the tell for solidity.
- **weapon class** `[wip]` Defensive
- **weapon** `[wip]` Defensive; Vampiric Touch, themed around life steal. (Before: A set of 3 very small bats circle overhead. Temporary invisibility with a damaging burst upon reappearing. Per-level scaling: duration + burst damage.)
- **weapon Lv1** `[wip]` Brief invisibility (depicted as a white dashed line silhouette) on activation; reappearing deals a small burst around the player.
- **weapon Lv3** `[wip]` Longer duration and a larger reappear burst; movement speed is increased while cloaked.
- **weapon Lv6** `[wip]` Lv6+: can phase through walls for short distances.
- **weapon Lv10** `[wip]` Max: leaves damaging ghost copies that mimic your movement.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-wraith-stage.ogg` — plays on the overworld approach to Wraith Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-wraith-arena.ogg` — plays inside Wraith Man's boss room.

## Drake Man — Dragon

`id` drake

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #C6215A
- **palette secondary** `[ready]` #6B1021
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.9x player height (bulky build)
- **attack name** `[ready]` Dragon Breath
- **weapon name** `[ready]` Draco-Blaster
- **boss weakness A** `[wip]` Ice
- **boss weakness B** `[wip]` Dragon
- **arena** `[wip]` Volcanic caldera rim: basalt columns, a glowing fissure crossing the floor, and a background of ash cloud lit from below.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` The floor fissure vents in bursts at telegraphed points, each vent a brief vertical jet dealing moderate damage.
- **hazard L2** `[wip]` More vents in quicker succession, and the fissure widens so the safe standing area either side narrows.
- **hazard L3** `[wip]` Vents fire in a travelling sequence along the fissure, sweeping the room end to end.
- **attack L1** `[wip]` Sweeping fire/ice beam + fireball projectiles.
- **attack L2** `[wip]` The beam now sweeps in both directions across a single pass, and fireballs are released along its path rather than before it.
- **attack L3** `[wip]` The boss takes flight for the beam, sweeping from above so there is no crouching under it, and lands with a fireball burst.
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Offensive; a dragon head cannon. Dragon is going to be pretty busy: use colors like indigo, violet and teal when the animation might otherwise resemble fire. Holding fire rears the dragon head cannon back for a short wind-up — you cannot move, and the player conveys the rear-back with a slightly broad stance. (From the owner's messages of 23 Oct 2026.) 23 Oct 2026, for the art handoff to Design: i like the lucario soul fire colors and like his final smash beam too.
- **weapon Lv1** `[ready]` Something like Bowser's neutral B on hold. 23 Oct 2026: like Bowser's, the breath shrinks the longer it is held, then recovers. 23 Oct 2026: the lv1 part should be diagonally downward puffs that travel along the ground, again, indigo, violet and teal flamethrower-like attack similar to bowser neutral B.
- **weapon Lv3** `[ready]` Add a wide energy wave like Guile's Flash Kick on attack release, giving this weapon the high and overhead functionality, but somewhat limited range for this wave. 23 Oct 2026: wave arc should be from slightly below ground level arcing to about 2 head spaces above the player but travel straight forward (the wave will help with overhead and diagonally overhead enemies, but not protect behind at all.
- **weapon Lv6** `[ready]` Add Corrin's neutral B: the Lv1 and Lv3 effect, plus it also charges up a medium size blast that releases on attack release. A cone like hybrid, where the wave retains its termination point but the blast continues.
- **weapon Lv10** `[ready]` Basically the Gaster Blaster beam: an ultra quick narrow beam telegraphing a magnificent massive laminar beam with the same overhead reach as the Lv3 wave, traveling nearly full screen, lasting 2s before dissipating just like Gaster Blaster does. 23 Oct 2026: beam max width is too wide. Beam shall match that wave width and destroy incoming projectiles as long as the beam is active, erasing them is the streaky way that DBZ foes get erased.
- **weapon art** `[ready]` [x] ready for design · [x] back from design · [x] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[ready]` `bgm-drake-stage.ogg` — plays on the overworld approach to Drake Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-drake-arena.ogg` — plays inside Drake Man's boss room.

## Eclipse Man — Dark

`id` eclipse

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #292942
- **palette secondary** `[ready]` #DE2929
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.75x player height (average build)
- **attack name** `[ready]` Shadow Bind
- **weapon name** `[wip]` Sinister Stare
- **boss weakness A** `[wip]` Fighting
- **boss weakness B** `[wip]` Bug
- **arena** `[wip]` Moonlit ruin: toppled columns, a cracked floor mosaic, and a background of overgrown arches with light entering from a single high gap.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` Patches of darkness drift across the room, reducing visibility to a short radius while the player is inside one.
- **hazard L2** `[wip]` Larger and more numerous patches, and a shadow clone of an ordinary minion spawns inside each one.
- **hazard L3** `[wip]` The room blacks out entirely on a slow cycle, leaving only silhouettes and the boss's own outline visible.
- **attack L1** `[wip]` Creates darkness zones that slow the player and spawn shadow clones.
- **attack L2** `[wip]` Shadow clones now mimic the boss's previous attack on a short delay, so the pattern arrives twice from two places.
- **attack L3** `[wip]` The boss merges into the darkness and is untargetable while the room is dark, surfacing only to attack.
- **weapon class** `[ready]` Defensive
- **weapon** `[wip]` Defensive; Sinister Stare acts like the bug swarm, only it is a light black, semi-transparent, sparkly cloud. Instead of damaging the target it touches, it makes that target move confused, like Pac-Man's Clyde, with its scatter corner being the spot it spawned in from.
- **weapon Lv1** `[wip]` The cloud, as the weapon field says: a target it touches moves confused, like Pac-Man's Clyde, with its scatter corner being the spot it spawned in from. (Pitch B, Bayonetta's Witch Time, picked 9 Dec 2026; the old cloak's Lv1, Lv3 and Lv6 are replaced by it.)
- **weapon Lv3** `[wip]` Witch Time: an enemy attack that only just misses you stops every confused enemy in time for a moment.
- **weapon Lv6** `[wip]` Stopped enemies take extra damage.
- **weapon Lv10** `[wip]` A near miss slows the whole screen for two seconds while you keep full speed.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-eclipse-stage.ogg` — plays on the overworld approach to Eclipse Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-eclipse-arena.ogg` — plays inside Eclipse Man's boss room.

## Alloy Man — Steel

`id` alloy

- **boss notes** `[deferred]`

- **palette primary** `[ready]` #B5BDBD
- **palette secondary** `[ready]` #4A5263
- **palette outline** `[ready]` #080810
- **scale** `[ready]` 1.9x player height (bulky build)
- **attack name** `[ready]` Metal Barrage
- **weapon name** `[ready]` Alloy Blade
- **boss weakness A** `[ready]` Fighting
- **boss weakness B** `[wip]` Ground
- **arena** `[wip]` Rolling mill floor: steel plate walls, an overhead crane gantry, and a background of glowing billets on a stalled conveyor.
- **arena furniture** `[deferred]` Nothing built. The room's props, platforms and moving parts — anything a hazard or an attack needs to exist in order to work.
- **hazard L1** `[wip]` The overhead crane traverses the room and drops a steel plate at a telegraphed position, which stands as a solid obstacle before being lifted away.
- **hazard L2** `[wip]` Two plates per pass, and a dropped plate now stays long enough for two to be present at once, splitting the room.
- **hazard L3** `[wip]` The crane also drags a plate along the floor between drops, sweeping the ground the length of the room.
- **attack L1** `[wip]` Fires homing metal blades + deploys temporary shields.
- **attack L2** `[wip]` Blades are fired in a spread and ricochet twice instead of once; the deployed shield now orbits the boss rather than sitting in front of it.
- **attack L3** `[wip]` The shield breaks into blades when destroyed, so removing it is itself an attack the player has to answer.
- **weapon class** `[ready]` Offensive
- **weapon** `[ready]` Offensive; Throws penetrative metal blades that ricochet multiple times. Per-level scaling: more ricochets + higher damage.
- **weapon Lv1** `[ready]` Single blade, one ricochet, pierces the first enemy hit.
- **weapon Lv3** `[ready]` Two ricochets and increased pierce; blades survive contact with terrain corners.
- **weapon Lv6** `[wip]` Lv5+: blades can be recalled early.
- **weapon Lv10** `[wip]` Temporary steel armor mode that greatly reduces damage taken.
- **weapon art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **boss art** `[deferred]` [ ] ready for design · [ ] back from design · [ ] in game
- **world pieces** `[ready]` [x] in game
- **sprite sheet** `[deferred]` [ ] furniture · [ ] arena background · [ ] boss · [ ] boss atk
- **bgm stage** `[wip]`
- **bgm stage file** `[wip]` No file yet. Hand off as `bgm-alloy-stage.ogg` — plays on the overworld approach to Alloy Man's door.
- **bgm arena file** `[wip]` No file yet. Hand off as `bgm-alloy-arena.ogg` — plays inside Alloy Man's boss room.

---

# BESTIARY

Every creature, by slice: minions (bad, good, neutral), mini-bosses, and Other.
Each slice's Spiglet, Pixie and Gunner is the original with its most common colour
turned to that boss's primary. Typeless keeps the originals unchanged.

## Proto Mk0 — Typeless

- **bad minion · Typeless Spiglet** `[ready]` The original Spiglet, unchanged. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Typeless Pixie** `[ready]` The original Pixie, unchanged. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Typeless Gunner** `[ready]` The original Gunner, unchanged. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Blaze Man — Fire

- **bad minion · Fire Spiglet** `[ready]` The Spiglet with its most common colour turned to Blaze Man's primary, #DE1018. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Fire Pixie** `[ready]` The Pixie with its most common colour turned to Blaze Man's primary, #DE1018. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Fire Gunner** `[ready]` The Gunner with its most common colour turned to Blaze Man's primary, #DE1018. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Its eye is black. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Tempest Man — Water

- **bad minion · Water Spiglet** `[ready]` The Spiglet with its most common colour turned to Tempest Man's primary, #105ABD. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Water Pixie** `[ready]` The Pixie with its most common colour turned to Tempest Man's primary, #105ABD. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Water Gunner** `[ready]` The Gunner with its most common colour turned to Tempest Man's primary, #105ABD. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Volt Man — Electric

- **bad minion · Electric Spiglet** `[ready]` The Spiglet with its most common colour turned to Volt Man's primary, #F7D629. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Electric Pixie** `[ready]` The Pixie with its most common colour turned to Volt Man's primary, #F7D629. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Electric Gunner** `[ready]` The Gunner with its most common colour turned to Volt Man's primary, #F7D629. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Thorn Man — Grass

- **bad minion · Grass Spiglet** `[ready]` The Spiglet with its most common colour turned to Thorn Man's primary, #29AD18. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Grass Pixie** `[ready]` The Pixie with its most common colour turned to Thorn Man's primary, #29AD18. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Grass Gunner** `[ready]` The Gunner with its most common colour turned to Thorn Man's primary, #29AD18. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Frost Man — Ice

- **bad minion · Ice Spiglet** `[ready]` The Spiglet with its most common colour turned to Frost Man's primary, #9CEFE7. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Ice Pixie** `[ready]` The Pixie with its most common colour turned to Frost Man's primary, #9CEFE7. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Ice Gunner** `[ready]` The Gunner with its most common colour turned to Frost Man's primary, #9CEFE7. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Strike Man — Fighting

- **bad minion · Fighting Spiglet** `[ready]` The Spiglet with its most common colour turned to Strike Man's primary, #E76B31. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Fighting Pixie** `[ready]` The Pixie with its most common colour turned to Strike Man's primary, #E76B31. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Fighting Gunner** `[ready]` The Gunner with its most common colour turned to Strike Man's primary, #E76B31. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Venom Man — Poison

- **bad minion · Poison Spiglet** `[ready]` The Spiglet with its most common colour turned to Venom Man's primary, #AD29D6. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Poison Pixie** `[ready]` The Pixie with its most common colour turned to Venom Man's primary, #AD29D6. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Poison Gunner** `[ready]` The Gunner with its most common colour turned to Venom Man's primary, #AD29D6. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Quake Man — Ground

- **bad minion · Ground Spiglet** `[ready]` The Spiglet with its most common colour turned to Quake Man's primary, #A56321. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Ground Pixie** `[ready]` The Pixie with its most common colour turned to Quake Man's primary, #A56321. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Ground Gunner** `[ready]` The Gunner with its most common colour turned to Quake Man's primary, #A56321. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Gale Man — Flying

- **bad minion · Flying Spiglet** `[ready]` The Spiglet with its most common colour turned to Gale Man's primary, #5AADD6. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Flying Pixie** `[ready]` The Pixie with its most common colour turned to Gale Man's primary, #5AADD6. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Flying Gunner** `[ready]` The Gunner with its most common colour turned to Gale Man's primary, #5AADD6. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Psi Man — Psychic

- **bad minion · Psychic Spiglet** `[ready]` The Spiglet with its most common colour turned to Psi Man's primary, #E742BD. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Psychic Pixie** `[ready]` The Pixie with its most common colour turned to Psi Man's primary, #E742BD. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Psychic Gunner** `[ready]` The Gunner with its most common colour turned to Psi Man's primary, #E742BD. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Swarm Man — Bug

- **bad minion · Bug Spiglet** `[ready]` The Spiglet with its most common colour turned to Swarm Man's primary, #B5DE29. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Bug Pixie** `[ready]` The Pixie with its most common colour turned to Swarm Man's primary, #B5DE29. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Bug Gunner** `[ready]` The Gunner with its most common colour turned to Swarm Man's primary, #B5DE29. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Granite Man — Rock

- **bad minion · Rock Spiglet** `[ready]` The Spiglet with its most common colour turned to Granite Man's primary, #634239. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Rock Pixie** `[ready]` The Pixie with its most common colour turned to Granite Man's primary, #634239. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Rock Gunner** `[ready]` The Gunner with its most common colour turned to Granite Man's primary, #634239. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Wraith Man — Ghost

- **bad minion · Ghost Spiglet** `[ready]` The Spiglet with its most common colour turned to Wraith Man's primary, #A58CD6. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Ghost Pixie** `[ready]` The Pixie with its most common colour turned to Wraith Man's primary, #A58CD6. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Ghost Gunner** `[ready]` The Gunner with its most common colour turned to Wraith Man's primary, #A58CD6. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Drake Man — Dragon

- **bad minion · Dragon Spiglet** `[ready]` The Spiglet with its most common colour turned to Drake Man's primary, #C6215A. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Dragon Pixie** `[ready]` The Pixie with its most common colour turned to Drake Man's primary, #C6215A. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Dragon Gunner** `[ready]` The Gunner with its most common colour turned to Drake Man's primary, #C6215A. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Eclipse Man — Dark

- **bad minion · Dark Spiglet** `[ready]` The Spiglet with its most common colour turned to Eclipse Man's primary, #292942. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Dark Pixie** `[ready]` The Pixie with its most common colour turned to Eclipse Man's primary, #292942. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Dark Gunner** `[ready]` The Gunner with its most common colour turned to Eclipse Man's primary, #292942. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

## Alloy Man — Steel

- **bad minion · Steel Spiglet** `[ready]` The Spiglet with its most common colour turned to Alloy Man's primary, #B5BDBD. SPIGLET walks its span and turns at pit edges. Weight 1.0.
- **bad minion · Steel Pixie** `[ready]` The Pixie with its most common colour turned to Alloy Man's primary, #B5BDBD. PIXIE drifts left while tracking the player's altitude. Weight 1.0.
- **bad minion · Steel Gunner** `[ready]` The Gunner with its most common colour turned to Alloy Man's primary, #B5BDBD. GUNNER heads for the player, along at an average speed and up or down slowly, moving for 3 seconds then stopping briefly. On every third stop it fires three small shots at once, fanned ahead of it. Weight 1.0.
- **good minion** `[deferred]`
- **neutral minion** `[deferred]`
- **mini-boss 1** `[deferred]`
- **mini-boss 2** `[deferred]`
- **other** `[deferred]`

---

# ELEMENTAL ATTRIBUTES

Terrain form / character form pairs, shared across bosses and weapons.
**Flinch and knockback are NOT attributes** — they are basic hitbox
interaction present on every hit.

## All attributes
- **owner** `[ready]` An attribute never affects whoever applied it: a boss's never affects that boss, and a weapon's never affects the player. 17 Oct 2026: This goes for all attributes
- **terrain duration** `[ready]` 17 Oct 2026: All ground, terrain, attributes last 5s unless reapplied or otherwise specified
- **terrain width** `[ready]` 17 Oct 2026: Attributes applied to terrain shall be as wide as the circumference, not diameter, of the object that applied it unless otherwise specified

## Hot
- **shared** `[ready]` Environmental attribute: Faint red hue that gets more faint until the attribute subsides. Causes burn on contact
- **boss-applied** `[ready]` Does not affect boss; Spot is 'red hot'. add a low transparency red hue that becomes more transparent as the effect diminishes; moderate damage/flinch/knockback on touch and applies burn, all of which scale down until Hot subsides. Hot affect shall last for 5s unless reapplied
- **weapon-applied** `[ready]` Does not affect player; Spot is 'red hot'. add a low transparency red hue that becomes more transparent as the effect diminishes; mild damage and moderate flinch/knockback on touch and applies burn, all of which scale down until Hot subsides. Hot affect shall last for 5s unless reapplied

## Burn
- **shared** `[ready]` Character attribute: Faint red hue that gets more faint until the attribute subsides. Smoke trails behind the character. The player or enemy is on fire: rapid but weak burn DPS, no flinch or knockback, scaling down until the duration concludes.
- **boss-applied** `[ready]` The player is on fire. Deal very mild damage very rapidly, while rapidly diminishing. No flinch or knockback.
- **weapon-applied** `[ready]` The enemy is on fire. Deal very mild damage very rapidly, while rapidly diminishing. No flinch or knockback.

## Wet
- **shared** `[wip]` Environmental attribute: The spot wet and slippery
- **boss-applied** `[wip]` Does not affect boss
- **weapon-applied** `[wip]` the surface is slippery reducing contact friction if terrain and reducing enemy movement speed if an enemy. visually indicated by an initially low transparency blue hue that fades until the attribute has expired. Lasts 10 seconds.

## Poisoned
- **shared** `[ready]` The object has come in contact with toxins. Faint purple hue that fades in discrete increments as the poison wears off. Mild damage with no flinch or knockback
- **boss-applied** `[ready]` Deal small damage to player in discrete 3 second intervals for 9 seconds.
- **weapon-applied** `[ready]` Deal small damage to enemy in discrete 3 second intervals for 9 seconds.

## Stun
- **shared** `[ready]` Very mild flinch with a faint yellow hue that becomes more intense with each additional stack
- **boss-applied** `[ready]` Player movement and attack speed reduced by 15 percent. Return to normal after 5 seconds. Stun stacks Using a multiplicative reduction of remaining movement and attack speed
- **weapon-applied** `[ready]` Enemy movement and attack speed reduced by 30 percent. Return to normal after 5 seconds. Stun stacks Using a multiplicative reduction of remaining speed
- **stacking** `[ready]` Applies to Stun, Constrict and Freeze — they are one mechanic in three colours and share this rule. EACH STACK CARRIES ITS OWN TIMER and expires on it alone, so a short stack ages out from under a long one instead of the whole affliction sharing a single clock. A SOURCE MAY APPLY ONLY ONE STACK ON A TARGET AT A TIME: while its stack is alive that source applies nothing further — no second stack, and no refresh of the one it owns — so how many frames the two objects stay in contact cannot deepen or extend the effect. A different source stacks normally, which is what stacking is for; two live panels are two stacks. A discrete hit is a new application every time, so repeated shots still stack.

## Constrict
- **shared** `[ready]` Functionally the same as stun/freeze; elementally correct color hue while the target has this attribute.
- **boss-applied** `[ready]` See stun
- **weapon-applied** `[ready]` See stun

## Freeze
- **shared** `[ready]` Functionally the same as stun/constrict; elementally correct color hue while the target has this attribute.
- **boss-applied** `[ready]` See stun
- **weapon-applied** `[ready]` See stun

---

# SYSTEMS

Everything that is not one boss's slice. These are the decisions that cut across
the whole game — the protagonist, the loadout, the wheel, the room, the meta —
and they had no home here until now, which meant the biggest creative choices in
the project were the only ones that could not be audited or edited from the app.

Most of these start at `[ready]` because they describe what the game already
does. That is not a claim they are settled forever; it is the honest marker for
"built and untouched since". Edit one and the app drops it to `[wip]` like any
other field, and it becomes a thing to build rather than a thing to read.

## Player

- **palette** `[ready]` Fixed white suit with a #39BDFF accent, in look A since 9 Dec 2026 (picked from six variants: a white robot dome, a dark visor with one cyan eye, robot-blue joints) — thirteen colours plus transparency (16-bit), declared in the palette lines of `design/sprites/player.sprite` and baked into `public/sprites/player.png`. `PLAYER_PALETTE` keeps the placeholder's three. He was blue (#1863BD) for the whole placeholder era and the owner's sheet arrived white; the art wins. White is also the strongest answer to "never lose sight of the player" against arenas running from Blaze Man's dark red to Eclipse Man's near-black.
- **sprite grid** `[ready]` 24x24, the NES reference size, drawn 16-bit. Twenty-two frames in one 528x24 sheet: a six-frame idle that breathes and blinks, an eight-frame run on the same 30-step stride, three jump poses and a five-frame slide on the same 26 steps. The jump is registered as three one-frame clips rather than a loop, so the pose is picked from `vy` and the arc reads.
- **equipment visuals** `[ready]` What the player is carrying is told by weapon hardware DRAWN ON him, never by his colour. Live recolouring of the suit from the source boss's palette is scrubbed and must not return: a tint multiplies the whole texture, so it was quietly blocking the real baked-colour art, and a protagonist whose colour changes is one you have to re-find after every re-quip.
- **collision box** `[ready]` The sprite box and the collision box are deliberately different. The silhouette changes constantly — arms swing, legs tuck, slide flattens — and a hitbox that followed the art would make vulnerability change frame to frame. A stable narrower box is both precise and fair. 2 Dec 2026, fairness picks: Yes to "Shorter hurt area: trim the helmet" (12 × 19–20 for hurt checks). Settled: the hurtbox is 12 × 20, 2px off the top of the collision box, with the same feet and width; a slide uses the slide box for both.
- **movement** `[ready]` ~~Walk, jump, gravity, terminal velocity, slide speed and duration are the classic NES Mega Man values converted from that game's 8.8 fixed point.~~ A known-good reference feel to tune away from, not a finished tune. 17 Oct 2026: The numbers feel okay for now, but I need the flexibility to reference other games physics to model. 2 Dec 2026, fairness picks: "Implement mmx3 feels" (top falling speed; walk and jump), "Use mmx3 feel" (knockback), and Yes to coyote time 2 → 4–6 steps. Settled: walk 1.5, jump 5.0, top falling speed 5.75 and Mega Man X3's knockback (about 17px, control back after 32 frames); gravity is the same in both games; the slide keeps NES Mega Man's speed and length; coyote time 6 frames.
- **hazard response** `[ready]` Pits and spikes deal the same massive damage, never an instant kill, then beam the player up past the top of the screen and back down at the leftmost clear spot. The ~~90-frame~~ invulnerability countdown starts on player hit, and for spikes and pits is frozen while the beam travels and starts actually counting down after the beam finishes transporting the player back to the safe spot. Beam out and beam in need Claude Design handoff. 2 Dec 2026, fairness picks: "Not taking pit damage because the player was invulnerable from a recent hit with knock back is a big. Fix it"; "let a flashing hero touch spikes"; spikes hurt only below their tips, "3px"; base invulnerability 60 frames, and "meta progression allows it to grow from there". Settled: a pit costs its damage once even while the player flashes; spikes do nothing while he flashes, standing or jumping; Armor Plate still adds 15 frames a rank.
  
  
  A "Respawn Art" checkbox needs to replace this sentence, unchecked.

## Loadout

- **slot budget** `[ready]` Up to two offensive positions and two defensive ones. The sidearm OCCUPIES an offensive position rather than riding above the loadout, so it is not a free extra.
- **offensive mastery** `[ready]` 9 Dec 2026: sidearm shall always be equippable. A new game starts with it equipped in slot one. This would be offence lvl 0. off lvl 1 allows for Either Sidearm OR unlocked weapon, but still no Slot 2. Off lvl 2 unlocks Slot 2 but only one offensive weapon active at a time, and then level 3 is when 1 to 2 offencive slots can be active at a time. The first weapon won of this class opens rank 1 for free, for good (owner, 11 Nov 2026).
- **defensive mastery** `[ready]` Rank 0 is no defensive row at all. Rank 1 is one slot, rank 2 is two slots with only one live, rank 3 is two slots both live. The first weapon won of this class opens rank 1 for free, for good (owner, 11 Nov 2026).
- **class split** `[wip]` Aiming for 9 offensive and 9 defensive
- **weakness rule** `[ready]` Elemental weakness can be up to 2 offensive weapons, or at least 1 offensive, plus 1 defensive, and up to 1 secret (defensive only). This rule will balance player access to damage dealing moves. Where the chart offers a boss no offensive weapon at all (Fighting, Psychic, Ghost), two defensive weaknesses are allowed
- **re-quip window** `[ready]` Slots may only be rearranged after the boss defeat animation resolves, and remains freely open to adjustments until contact with boss exit door, which generates a pop-up confirming the current loadout. Note: toggling which slot(s) is active or inactive can be done at any time

## The re-quip wheel

- **Active wheel** `[ready]` Opened by the RE-QUIP button while in a stage or during conflict with the boss. Slow motion, HUD stays up, the ring of weapons is dimmed to scenery and cannot be touched — you may aim a slot via swipe direction, tap, click, or click+drag to switch one slot on or off, and nothing else. It closes itself after seven seconds, or by tapping or clicking well outside the 2x2 slot grid, or the successful completion of a diagonal input. The code calls this mode `active` and the seven seconds `ACTIVE_TIMEOUT_MS`.
- **Post Boss wheel** `[ready]` Opens by itself after the boss death animation has fully resolved plus a small delay. This mode is the only way the loadout can be rearranged. Two taps in either order — a weapon then a slot, or a slot then a weapon. Continue allowing adjustments until the player taps outside the wheel. 17 Oct 2026: Tapping significantly outside the weapon wheel area or in any of the zones interface zones
- **ring layout** `[ready]` An oval, because the playfield is 224 tall and 320-480 wide. Arc positions fan out from the centre as weapons unlock, spreading at the full arc's step so a weapon lands where it will eventually live. Trades absolute position for relative position deliberately. Maintain a distinct gap between the top half and the bottom half separating offensive slots and offensive weapons vs defensive slots and defensive weapons
- **keyboard and gamepad** `[wip]` Mouse for menu interface but keyboard only for gameplay. The Active wheel has Q/E/Z/C to toggle; the Post Boss wheel shall have a simple cursor to cycle through the weapon you want attached and the slot you want it attached to. Repeat until escape key or jump key

## Minions

- **roster** `[ready]` ~~The dev tracker needs a bestiary broken down first by slice, then by minions (bad, good, neutral), mini-bosses, and Other. Assign the current spigot and drifter to Normal, renaming them Normal Spiglet and Normal Drifter and label them [Ready]. Add 2 placeholder mini-bosses per slice in the deferred state. Copy spiglet to each slice as [Slice] Spiglet, and [Slice] Drifter pallete swapping the most common color used on each to the Boss's primary color, then labeled as [Ready].~~ Done 26 Oct 2026: see the BESTIARY section. 
  SPIGLET walks its span and turns at pit edges. 
  PIXIE drifts left while tracking the player's altitude.
  
  ~~Leave the following note in the Dev Tracker>Systems>Minions>Roster:~~ Some passive and good become enraged when damaged by the player.
- **elites** `[ready]` The same size as their base minion — same grid, same silhouette — told apart by a gold outline. Size would be a weak tell once the ramp has been running, and sharing the grid means one piece of art covers both forms.
- **spawn ramp** `[ready]` Cadence and HP scale off elapsed SIM time, not distance. Slow motion slows the ramp too, which is intended. No ambient minions inside a boss arena. Boss may summon based on description within boss attack layer. Build 1263: spawning is too erratic. solve with weighted minion spawn, scaled with the duration/difficulty ramp. individual weights should be applied to the bestiary, with a default of 1.0 each. realtime total spawn needs a 10 second hysteresis and the total should be a part of feels for realtime tuning. starting total spawn should be 10. elites should be double the weight of their base minion. 29 Nov 2026: Develop all 3, with a selector in the Dev menu. Done 29 Nov 2026: the total is how much weight may be alive at once (each bestiary entry's Weight, doubled for an elite), grown by the ramp. The three refill rules are SPAWN RULE in the dev menu (a playtester gets the 10-second average) and the total is SPAWN TOTAL; two spawns are always at least half a second apart so they never arrive stacked. A Weight changed in the BESTIARY reaches the game when the next Claude session runs npm run sync.

## HUD and controls

- **touch layout** `[ready]` Four zones. Movement is four adjacent real buttons, not an invisible band; jump and fire are separate pads so both can be held. A held input ends when the finger lifts, never when it wanders off a 44px pad. 17 Oct 2026: Make them 25px tall, and fully transparent with a thin yellow border for each button. 9 Dec 2026: adapt the 4 button movement buttons into a single 5 point half circle (L, UL,U,UR,R) stick plus a central dot that when held and jump is asserted allows for drop down from platforms. Picked 9 Dec 2026: a true half circle, taller (about 100 px across); climb walkways stay solid; drag-to-slide removed, double-tap jump still slides.
- **keyboard** `[ready]` A/D walks, W aims up, RSHIFT fires, double tap jump to cancel into a slide, SPACE jumps, Q or E open the Active wheel. Q, E, ESC closes it. Esc or Enter pauses and brings up pause menu. Esc or enter key while Resume is cursored closes and unpauses. Esc closes the Post Boss wheel. Picked 9 Dec 2026: S or Down + Space drops through a platform.
- **slide** `[ready]` Double-tap jump. The jump always wins the first tap — detecting a double-tap first would put latency on every jump in the game — and the second tap inside the window puts the player back where he launched and slides instead.
- **font** `[ready]` A hand-authored 5x7 bitmap font. `fold()` shows `?` in place of any glyph it lacks, so HUD strings stay inside plain uppercase, digits, spaces and the punctuation the font has.
- **dev HUD** `[ready]` A `[DEV]` marker whenever dev mode is on, plus a diagnostic line carrying the build, the run's world seed, and render density with the viewport it was picked from. The marker is not switchable; the diagnostic line is.
- **dev menu** `[ready]` Every dev setting is one tap to change. 17 Oct 2026: tapping on a feature makes a pop-up with a ~120 character description
- **dev run start** `[ready]` 17 Oct 2026: Dev mode always starts a run with the post boss requip wheel

## Meta progression

- **chips** `[ready]` Earned from score and boss kills at run end, spent on Upgrades. Score alone earns Chips, so a run that never reaches a boss still buys something.
- **spend chips pop-up** `[ready]` Build 1263: a single time, once at least 50 chips have been obtained, popup after game over screen, when trying to click try again, suggesting to spend chips on upgrades. 29 Nov 2026: chips in hand; GO TO LAB / TRY AGAIN. Done 29 Nov 2026.
- **upgrade prices** `[ready]` Build 1263: all minor meta upgrades (base health, base damage, item magnet, combo duration, base fire rate, base chip multiplier, base exp multiplier) need to be cheaper, with all upgrades sorted by their initial chip cost. 29 Nov 2026: Two thirds. Done 29 Nov 2026: Energy Tank, Might Core, Item Magnet, Combo Chip, Quick Charge, Growth Module and Cont. Integration start at two thirds of their old price, and the Lab lists cheapest first.
- **upgrades** `[ready]` Twenty-four permanent stat boosts bought with Chips in the Hub, split into 20 ordinary percentage upgrades and the 4 MASTERY ladders that unlock abilities. A ramp-difficulty-for-reward upgrade (Vampire Survivors' Curse) was considered and rejected — this game does not want one.
- **lab** `[ready]` 1 Dec 2026: initial graphic will the body zone text fields are clickable, displaying the items that correspond to that body zone. Done 1 Dec 2026: the Lab shows the owner's robot (a stand-in cut from their picture until Claude Design's pixel art) with HEAD, CORE, ARMS and LEGS on its pointer lines, and OTHER for the upgrades with no zone (Rush Rescue, Env. Shield). Tapping a zone lists its upgrades cheapest first in the window on the left; tapping a row shows what it does, tapping it again buys a rank. The top line shows Chips, how much of the Lab is bought, and the longest run (BEST).
- **upgrade offensive mastery** `[ready]` Zone: arms. 3 ranks, from 25 Chips, each rank x3.4 the last. Rank 1 opens an offensive slot (it or the side arm); rank 2 runs both at once; rank 3 frees the side arm slot too.
- **upgrade defensive mastery** `[ready]` Zone: core. 3 ranks, from 25 Chips, each rank x3.4 the last. Rank 1 opens a defensive slot; rank 2 adds a second, one running at a time; rank 3 runs both at once.
- **upgrade item magnet** `[ready]` Zone: legs. 10 ranks, from 67 Chips, each rank x1.2 the last. Increases pickup range by 10% per level.
- **upgrade e-bank** `[ready]` Zone: core. 10 ranks, from 80 Chips, each rank x1.2 the last. Increases max energy by 1 pip per level.
- **upgrade slide mastery** `[ready]` Zone: legs. 3 ranks, from 80 Chips, each rank x2.2 the last. Rank 1 unlocks the slide; rank 2 makes it 50% longer and 15% faster; rank 3 makes its first 24 frames invulnerable.
- **upgrade combo chip** `[ready]` Zone: head. 4 ranks, from 93 Chips, each rank x1.55 the last. Increases combo duration by 25% per level.
- **upgrade quick charge** `[ready]` Zone: arms. 5 ranks, from 100 Chips, each rank x1.6 the last. Decreases weapon cooldowns, charge and refill times by 8% per level. Its special cases: the Strike Gauntlet needs fewer jabs before the one that knocks back, the Torrent Cannon's tank refills faster, and the Draco-Blaster reaches each fire mode sooner (breath, wave, long-range ball, beam), all by the same share.
- **upgrade growth module** `[ready]` Zone: head. 5 ranks, from 100 Chips, each rank x1.5 the last. Increases Chips earned per run by 15% per level.
- **upgrade cont. integration** `[ready]` Zone: head. 5 ranks, from 100 Chips, each rank x1.55 the last. Increases EXP collected by 15% per level.
- **upgrade might core** `[ready]` Zone: arms. 6 ranks, from 107 Chips, each rank x1.45 the last. Increases all weapon damage by 10% per level.
- **upgrade cliff edge mastery** `[ready]` Zone: legs. 3 ranks, from 110 Chips, each rank x2 the last. Catches a ledge you fall past, from a third of a body below per level. 2 Dec 2026, fairness picks: "Rank zero should be 3px, with no animation, and rank 1-3 will unlock unique animations depending on how far from the corner you were". Settled: rank 0 catches from 3px below and snaps straight up; the rank 1-3 animations wait for their art.
- **upgrade armor plate** `[ready]` Zone: core. 4 ranks, from 130 Chips, each rank x1.5 the last. Increases invulnerability after a hit by 15 frames per level.
- **upgrade luck chip** `[ready]` Zone: head. 4 ranks, from 140 Chips, each rank x1.5 the last. Increases pickup drop rate by 5% per level.
- **upgrade env. shield** `[ready]` Zone: none. 3 ranks, from 150 Chips, each rank x1.6 the last. Decreases player damage-over-time by 20% per level (rank 1: DOT can't kill).
- **upgrade overclock** `[ready]` Zone: arms. 4 ranks, from 170 Chips, each rank x1.5 the last. Increases projectile speed by 5% per level.
- **upgrade vib. dampeners** `[ready]` Zone: legs. 3 ranks, from 170 Chips, each rank x1.6 the last. Decreases pit and spike damage by 20% per level.
- **upgrade payload frame** `[ready]` Zone: arms. 10 ranks, from 180 Chips, each rank x1.2 the last. Increases projectile size by 5% per level.
- **upgrade harden** `[ready]` Zone: core. 4 ranks, from 190 Chips, each rank x1.6 the last. Decreases damage from hits by 8% per level.
- **upgrade satnav** `[ready]` Zone: head. 3 ranks, from 210 Chips, each rank x1.7 the last. Decreases the time to each boss door by 10% per level.
- **upgrade salvage** `[ready]` Zone: head. 3 ranks, from 240 Chips, each rank x1.8 the last. Adds 1 level-up card reroll per run per level.
- **upgrade starter arsenal** `[ready]` Zone: arms. 2 ranks, 600 Chips then 1400 (rank 2 is the old Twin Arsenal, folded in 30 Nov 2026). Begins each run with 1 random boss weapon unlocked per level.
- **upgrade elite hunter** `[ready]` Zone: head. 1 rank, 700 Chips. Makes elites drop double EXP.
- **upgrade duplicator** `[ready]` Zone: arms. 2 ranks, from 800 Chips, each rank x2.2 the last. Repeats every offensive weapon attack 1 more time per level. A shot is copied above and below; a melee blow (Strike Gauntlet, Quake Hammer, Simon's Whip) lands again on the same enemy 8 steps later with no knockback; the Volt Spark fires extra bolts that never hit one enemy twice; the Draco-Blaster copies its wave and fireball, never the breath or the beam.
- **upgrade rush rescue** `[ready]` Zone: none. 3 ranks, from 900 Chips, each rank x2 the last. Survives 1 more fatal hit per run at 3 energy per level.
- **boss layers** `[ready]` Per boss, 1 to 3, earned by lifetime clears of that boss. A layer-2 boss uses layer-2 hazards AND layer-2 attacks. Game over once lifetime kill of all bosses at level 1-3 is >0
- **run progression** `[ready]` Weapons are earned by killing the boss that carries them. EXP is COLLECTED from enemy drops and never granted; distance grants nothing. A level is a flat 100 EXP and pauses for a card screen.
- **beating a boss again** `[ready]` 17 Oct 2026: Subsequent boss defeats push the corresponding weapon to the next tier e.g. layer 1 boss defeat pushes their weapon to lv3, layer 2 boss defeat pushes their weapon to level 6, layer 3 defeat pushes their weapon to lv10
- **E-Tank drops** `[ready]` An enemy has a chance to drop an E-Tank. 17 Oct 2026: Make it 5%

## Run structure

- **area** `[ready]` The endless procedural stream. Its background and its ground are themed to the boss whose door is coming, so the arena is foreshadowed before you reach it.
- **arena** `[ready]` Exactly one screen, walled left and right, floored and ceilinged, camera locked, no ambient minions. One screen wide matches the NES boss rooms and guarantees the whole fight stays visible. 17 Oct 2026: There is a happy accident that currently causes minions to spawn after a boss is defeated, I want that codified
- **door and warp** `[ready]` The door does not open into the arena, it warps you there: contact freezes everything even player position, slow fade to black over 3s, builds the room behind full black, then fades back in 3s. Fade in the boss arena background for 1s then fade in arena furniture for 1s, then have the boss beam down as an elementally appropriate beam of light before unfreezing everything
- **pacing targets** `[ready]` Early: about 5 minutes and 1 boss on minimal meta with weapons below Lv3, and it should feel hard. Mid: 10-15 minutes and 2-3 bosses at Lv3-6. Late: 15-35+ minutes and 4-6 bosses. Boss COUNT is the real dial, since run length is boss count. How to ramp difficulty without the player feeling it is still open.

## Bosses

- **boss hits** `[ready]` 2 Dec 2026, fairness picks: "Separate damage from different sources by 30 steps, and let weapon functionality dictate if a hot box can reapply damage". Settled, the owner's pick of four readings, "Each hit box: 30 steps": every bullet, swing or cloud may hit the same boss once per 30 steps unless its weapon says otherwise; different weapons, drones, Burn and Poison still add up, and a boss has no protection after a hit. Today every bullet and swing already hits a target once, so nothing changed.
- **boss warnings** `[ready]` 2 Dec 2026, fairness picks: "Every boss attack: 24+ steps of warning", "Start with very generous warning times, scaled linear with run duration to the floor of warm/react", then "60 → 24 by minute 35" and, for a drawn wind-up, "Play the wind-up slower". Settled: every boss move's wind-up lasts at least 60 steps at the start of a run, falling evenly to 24 by minute 35; a move whose own wind-up is longer keeps it. Claude's reading, not yet confirmed: in a chain of jabs only the first needs the warning, and each of the Grass boss's vine tries is its own move.

## Look

- **art direction** `[ready]` 16-bit, SNES-era pixel art, by the owner's call on 29 Sep 2026. A visual upgrade, not a resolution or feel change: the 224-pixel playfield, the sprite grids and the movement stay exactly as they were. Each sprite may use up to 15 colours plus see-through. ~~Shaded in ramps of 3 to 5 tones per material, with the shared near-black outline (#080810) round the outside.~~ Identity colours rule: the player stays white with the #39BDFF accent and is never tinted, and a boss's shades are built from his own primary and secondary. ~~Placeholders keep their plain look until art replaces them.~~ The player's sheet and the drawn boss rooms are the examples to follow. 17 Oct 2026: Shading and outlines are Claude Design's problem now.
- **snes colours** `[ready]` 1 Dec 2026: every colour is an exact SNES colour, and rooms keep the SNES background limit (8 × 8 tiles, 15 colours plus see-through each, at most 8 palettes a room). Snapped 2 Dec 2026: the game's colours, every sprite palette and its per-boss copies, the seven boss rooms' colours and the design system's numbers, and as a last step the whole finished picture on screen (owner's answers of 2 Dec 2026: snap the menu grid's and the wheel's colour pairs too; snap the final picture; snap the room colours now). The rooms' tiles and palettes are measured in design/handoffs/2026-12-02-snes-room-report.md and change only through redrawn variants the owner picks.
- **menu background** `[ready]` 29 Nov 2026: The blank grid image attached should be the background for all of the main menu interface. All menu screens, replacing the bland dark blue background that is currently in place. Done 29 Nov 2026: redrawn in code in crisp game pixels, on the title, the Lab, launch, audio, credits, the dev menu, pause, the leave-the-room screen and the level-up cards.
- **boss rooms** `[ready]` A drawn boss room paints itself while it builds behind the warp's black: backdrop, furniture and the hazards it knows. Everything that moves in it is drawn ahead of time, so during a fight the phone only picks and places finished pictures. ~~The pictures never change how a fight plays.~~ Six rooms were drawn in Claude Design and approved on 4 Oct 2026; which rooms are drawn is each slice's `sprite sheet` line, and a room without art keeps the placeholder look.
- **readable shots** `[ready]` A boss's shots must show against his own room. Proto Mk0's shots and his turrets' are the bunker's warning red (#FF4A31) with a one-pixel near-black rim, because grey shots vanished into the grey bunker. A new room is checked with its boss's own shots across it before it is approved.
- **blackout** `[ready]` When a room loses power, as Volt Man's does, the room darkens and everything in it that gives off light keeps glowing. The bodies in the room — the boss and any minions — darken too but stay in front, so Volt Man walking in front of the lamp blocks its light. The player and the shots in the air are never darkened.

## Music

Background music ships OUTSIDE the game download: every push rebuilds the APK
and the phone re-downloads all of it, so music lives in `design/music/` and the
game downloads it from there, once, and keeps it on the phone. Sound effects are
the opposite — small, and built into the game. Each boss slice carries a
`bgm stage` and a `bgm arena` line beside these. `[wip]` means no file yet;
`[ready]` means the file named in the line is in `design/music/` and the game
plays it.

- **direction** `[ready]` SNES-era chiptune, chosen with the 16-bit art on 29 Sep 2026. A track that sounds NES-era or modern is off-style, the same way a three-colour sprite now is.
- **bgm main menu** `[ready]` `bgm-menu-main.ogg` — plays on the title screen and main menu. "8Bit Title Screen" by Joth, from https://opengameart.org/content/8bit-title-screen, licence CC0 (public domain: no credit required; Joth is credited on the CREDITS screen anyway). Converted to Ogg on 22 Oct 2026, with the MP3's added silence at each end trimmed: exactly 64 beats at 175 beats a minute (21.94 s), looped whole.
- **bgm game over** `[ready]` `bgm-game-over.ogg` — plays on the GAME OVER screen. "Hero Immortal" by Trevor Lentz, from https://opengameart.org/content/hero-immortal, licence CC-BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/); his page asks to be credited as "Trevor Lentz", and the CREDITS screen does. Cut on 22 Oct 2026 to the song's first 36.29 s: the first 20.29 s play once, then 20.29 s to the end loops (16 s, 7 bars at 105 beats a minute, both ends on a bar line). This cut is shared under the same licence.
- **bgm credits** `[ready]` `bgm-credits.ogg` — plays once, with no loop, on the CREDITS screen. "Hero Immortal" by Trevor Lentz, as above (CC-BY-SA 3.0): the whole song, 3:30, converted to Ogg on 22 Oct 2026 and otherwise unchanged.
- **bgm post fight** `[ready]` `bgm-post-fight.ogg` — plays after any boss goes down, while the player stays in the cleared room. Shared by all seventeen bosses.
- **transitions** `[ready]` Music fades out and in with the picture. A door's fade to black fades the old track out over the same time; the new track fades in as the black lifts — at a boss door, across the whole 3-second arrival (room, furniture, boss). The boss room's clock starts when that arrival ends, so its first beat always falls 3.0 seconds into the arena track: line a beat-locked track's first downbeat up at 3.0s. During the fight the track is checked against the room's clock every half second and put back if it has drifted. The music slows with the re-quip wheel's slow motion (the pitch drops with it, like a slowed tape) and speeds back up with the game. The pause menu plays the main menu track; leaving it brings the fight's track back where it stopped, and the game and the music both ramp from slow motion back to full speed, the same way leaving the re-quip wheel does. The level-up cards do the same, except the music is silent while they are up rather than playing the menu track; several level-ups in a row keep it silent until the last card is picked. A boss's death fades his track out, and the post-fight track fades in when his death animation has finished. A place with no track yet is silent.
- **audio settings** `[ready]` An AUDIO screen, from the title screen's top-left corner and from the pause menu. MASTER, MUSIC and SFX sliders — touch or drag anywhere along the bar — and ON/OFF switches for MUSIC and SFX that leave the slider where it was. Remembered on the phone, separately from the save.

# BUGS

Shorthand is fine. `build` is the versionCode shown on the title screen.
Every Claude Code session starts by fixing the bugs here that are not yet
struck through, tells you what it fixed, then strikes them through
(`~~like this~~`) and marks them `[ready]`.


---

| build | status | bug |
|---|---|---|
| — | `[ready]` | ~~In playtest mode I am unable to equip the newly unlocked weapon.~~ |
| 1240 (main) | `[ready]` | ~~Maybe the psi sand bags missed the boss, but it seemed like the first of each set of sand bags getting tossed at strike man didn't do anything~~ |
| 1242 (main) | `[ready]` | ~~Enemies that make contact with the player can not stop inside the player. Pursuit is allowed, but after passing through the player the enemy must make a wide U-turn instead of instantly turning around~~ |
| 1262 (main) | `[ready]` | ~~Town cabin waves move away too fast and to far. 1/4 the movement speed, and have the entire wave crash animation travel a max of 1/3 a screen width~~ |
| 1262 (main) | `[ready]` | ~~All hazards regardless of source need to resolve after a bosses defeat. Third will be done organically, spawned things despawn, hazards complete their final cycle, projectiles time out etc.~~ |
| 1274 (main) | `[ready]` | ~~right hand column touch interface grid does not line up with cells in dr lights lab screen~~ |
| 1274 (main) | `[ready]` | ~~not a bug but a feedback: rename energy tank to E-Bank, and increase from 4 to 10 max levels~~ |
| 1274 (main) | `[ready]` | ~~feedback: increase item magnet max to 10~~ |
| 1274 (main) | `[ready]` | ~~grid style background in main menu has poor contrast with text.~~ |
| 1292 (main) | `[ready]` | ~~Implement two targeted gameplay and mobile UX improvements in `mega-dash`: (1) a silent, per-minion vertical no-fly exclusion band (`no_fly_min` / `no_fly_max`) for aerial enemies, and (2) NES-style single-thumb rocking touch zones for `Jump` and `Shoot`.  ### Context & Token Hygiene - Check `CLAUDE.md` and `design/GLOSSARY.md` for existing player physics, touch control, and aerial minion (`drifter`, `pixie`) conventions before editing. - Do **not** read `design/archive/` (large `.dc.html` and PNG files); keep context focused strictly on active runtime source and config files.  ### 1. Per-Minion No-Fly Zone (`no_fly_min` / `no_fly_max`) — Organic Flight, No Telegraphing Make the vertical no-fly band a silent, natural flight characteristic of aerial minion definitions so enemies organically cruise at either standing-shot height or jump-shot height without feeling like they are pausing, signaling, or accommodating the player: - **Minion Config Schema:** Add `no_fly_min` and `no_fly_max` (in pixels, measured upward from the player's standing projectile centerline) to aerial minion definitions/configs (such as `drifter` and `pixie`), with an option to disable (`null` / `0`) for special archetypes. - **Default Band (Skeptic Tuning):** Set the default exclusion band to a tight **12–16 px** span just above standing shot height (e.g., `no_fly_min: 4`, `no_fly_max: 18`) so enemies don't linger in the awkward dead band right above standing bullets while still fitting cleanly under low ceilings and stepped terrain. - **Seamless Lane Commitment (No Telegraphing or Wind-Up):**   - When a minion's projected flight path enters `[no_fly_min, no_fly_max]` relative to the player's ground/standing-shot reference, smoothly bias its vertical velocity toward either the **lower lane** (standing-shot height) or the **upper lane** (cleanly above `no_fly_max` for a crisp jump-shot).   - Do **not** add any wind-up pause, dive telegraph, pitch animation, or artificial hesitation—the vertical adjustment should blend seamlessly into normal flight movement so players read the enemy's trajectory naturally and feel rewarded for executing their own jump-and-shoot timing.   - Add vertical hysteresis and ceiling/floor clearance checks so uneven steps or low corridors do not cause rapid vertical oscillation or trap minions against geometry.  ### 2. NES-Style Thumb-Rocking Touch Zones Update the mobile touch control layout and pointer handling so a single right thumb can rock across `Jump` and `Shoot` like a physical NES `A`/`B` pad without lifting off the screen: - **Adjacent Hitboxes:** Place the `Jump` and `Shoot` touch hitboxes immediately adjacent (with minimal or no dead-gap between active zones, while keeping visual button art distinct) so the ball/tip of one thumb can rock from `Jump` onto `Shoot` in a single motion. - **Continuous Slide / Multi-Zone Pointer Tracking:** Update touch pointer tracking (`pointerdown` / `pointermove` / `pointerup`) so sliding a single active touch from the `Jump` zone into the adjacent `Shoot` zone triggers `Shoot` immediately without requiring a lift-and-retap—while preserving variable jump-height cut if the thumb rolls off `Jump`, or sustained jump if the thumb rocks across both. - **Input Buffer Synergy:** Pair the touch zones with a short (~6–8 frame) `Jump+Shoot` input buffer so rapid thumb rocks register reliably across 60Hz mobile WebViews.  ### 3. Verification - Keep logic modular within the existing enemy AI and mobile input modules. - Run the project's existing unit/headless tests and web build check to verify there are no regressions, and report the exact files changed along with the tuned `no_fly_min`/`no_fly_max` and touch-zone constants.~~ |

## Archived bugs

Fixed and struck through. Kept for the record; the tracker app does not edit this table.

| build | status | bug |
|---|---|---|
| 1195 (main) | `[ready]` | ~~update the dev tracker so that pallatte colors are not in hex but shown~~ |
| 1195 (main) | `[ready]` | ~~charging the rollout is too hard. once the rollout inputs are performed, have the falling, winding up form fall significantly slowerlike jigglypuffs rollout fall slowdown. this does not affect global gravity, just this forms fall speed~~ |
| 1195 (main) | `[ready]` | ~~weapon toggling still feels rudimentary. i think in use weapons should leave behind a silhouette (black with white dotted line trace) and that every weapon the player has currently unlocked should use their idle sprite instead of the primary color~~ |
| 1210 (main) | `[ready]` | ~~Long press of lv 10 gauntlet travels a bit too far, and should always stop short of touching spikes or pits~~ |
| 1210 (main) | `[ready]` | ~~Playtest the fighting boss later 1. Stand still with Dev perks on and the boss will get stuck inside the player. All enemies should wait until the player has past their rear vertical edge of their spirit box before determining to turn around.~~ |
| 1210 (main) | `[ready]` | ~~All boss death animation will be either generic (placeholder will be their idle animation flashing white and black before fading out) or death animation caused by lethal damage from their weakness~~ |
| 1217 (main) | `[ready]` | ~~After strike Man is defeated the punching bags should become inert, and fade dark to blend in with the background.~~ |
| 1217 (main) | `[ready]` | ~~Strike man l1 1 needs longer cool down between attacks~~ |
| 1217 (main) | `[ready]` | ~~Thornman level 1 aims a little too well, when the overgrowth has receded the player with bass speed stats and now weapon enhancements should just barely be able to out run the first grapple but not subsequent grapple in the set.~~ |
| 1217 (main) | `[ready]` | ~~Thornman grapple hitbox seems too big appeared to grab but when I didn't feel like I was close enough for it to be a hit~~ |

# BRAINSTORM — context only, never implemented

Claude reads this to understand where the game is heading and to avoid
building things that contradict it, but **implements nothing from here and
never suggests promoting an idea**. Move something into a slice yourself when
it is ready to be real.

## Boss ideas


## Game pacing


## Play feel
Defeating bosses rewards you with greetings and thanks from elementally appropriate critters who gift you the new power-up
## Cosmetics

