# HANDOFF: SNES colour rules (owner, 1 Dec 2026)

A rules change, not a drawing: there are no `.sprite` files in this handoff. Everything under "Requests" is a request for Claude Code, not a change already made.

## What the owner approved, and when

On 1 Dec 2026 (Claude chat):

- **Mega Dash aims for a SNES graphical feel. Every colour is an exact SNES hardware colour**, and a sprite has up to 15 colours plus see-through.
- **Rooms keep the SNES background limit.** A room is built from 8 × 8 tiles, each tile uses one palette of up to 15 colours plus see-through, and a room has at most 8 palettes.
- The same day, the design system page got the new words (version `1796145332-398e`):
  - README "The 16-bit look": two lines replaced.
  - `rooms.md`: a new "Colours" section and a new colour check.
  - The Rooms and Sprites asset READMEs: one line each.
- **Copy those words into `design/design-system/`** so the page and the repository agree. Otherwise the repository wins, and the old "snapping is optional" line comes back at the next sync.

## The rule in numbers

- The SNES stores 15-bit BGR555 colour: 5 bits per channel. In hex, by bit replication (`c × 8 + floor(c ÷ 4)`, so 31 → `FF` and white stays `#FFFFFF`), each of R, G and B is one of:
  `00 08 10 18 21 29 31 39 42 4A 52 5A 63 6B 73 7B 84 8C 94 9C A5 AD B5 BD C6 CE D6 DE E7 EF F7 FF`
- To snap a channel `v` (0–255): `c = round(v × 31 ÷ 255)`, then `c × 8 + floor(c ÷ 4)`. A channel moves 4 at most.
- **An interpretation the owner should confirm:** a row-by-row gradient may change one palette colour or the backdrop per row. That is how SNES games used HDMA for sky and water gradients.
- Screen effects the SNES itself could make may show colours no palette holds: brightness fades, mosaic, and colour-math translucency or shadow. Their output still lands on the 32 levels.

## Requests

1. **One helper, used everywhere colours are defined in code.** For example a `snesSnap(hex)` used by whatever `npm run design:system` reads, by the sprite build, and by the per-boss minion recolours, so every token and baked sheet lands on the grid. The expected token values are in the table below.
2. **Leave two pairs unsnapped until the owner picks.** These pairs merge into one colour when snapped:
   - `menu-line` and `menu-glow`. Without a pick, the menu grid's fine lines vanish.
   - `ui-frame` and `ui-scrim`. Without a pick, the weapon wheel's frame blends into its veil.

   Show the owner the nearest distinct options from the "Merged pairs" table as variants on a canvas. Also, `menu-line-major` and `area-backdrop-gale` both become `#182129`. They're on different screens, so this is probably fine, but mention it.
3. **Sprites.** Snap every palette colour in `design/sprites/*.sprite`. That includes the older three-colour kind, whose outline `#0A0A12` becomes `#080810`. Then run `npm run sprites:build`. A sprite with more than 15 colours plus see-through is reported, not cut down.
4. **Rooms: report, don't change.** For each of the seven drawn rooms, at 320 and 480 wide and at its worst moment (blackout, flood, storm), report:
   - how many pixels are off the grid;
   - how many 8 × 8 tiles use more than 15 colours plus see-through;
   - how many distinct tile palettes the room needs.

   Redraws happen only from variants the owner picks.
5. **Tests.** Add `tests/snes-colours.test.js`, checking that:
   - every colour token and every `.sprite` palette colour is on the grid;
   - every sprite has at most 15 colours plus see-through;
   - once a room is redrawn, its renders keep every tile at 15 colours plus see-through or fewer, with at most 8 palettes.

   Run `tests/contrast.test.js` again after snapping: a 4-level shift can tip a pair under 2 : 1 or 4.5 : 1.
6. **Effects on screen.** Either keep effects to palette swaps and fills, or add a final camera pass that snaps every pixel: `c5 = floor(c × 31 + 0.5)`, `out = (c5 × 8 + floor(c5 ÷ 4)) ÷ 255` per channel. Keep the pass inside the rooms' frame budget.

## Keep exactly as they are

- **The player's look:** white with the cyan accent, never tinted. Snap his colours, nothing else.
- **Every boss's two identity colours:** snap them, nothing else.
- **Gameplay:** sizes, hit boxes, movement and timing are untouched.

## Tracker lines I think should change

Claude Code edits the tracker; `[draft]` stays the owner's word.

- Art: "Snap every colour to the SNES grid (tokens, `.sprite` palettes, per-boss copies)".
- Rooms: "Audit the seven drawn rooms against the SNES background limit; owner picks redraw variants".
- Owner picks: "`menu-line` vs `menu-glow` and `ui-frame` vs `ui-scrim` after snapping".

## Expected token values after snapping

From the design system's `tokens.json` (version `1796102067-3099`); 94 of 98 move, none by more than 4 per channel.

| token | now | snapped |
|---|---|---|
| `outline` | `#0A0A12` | `#080810` |
| `warning-red` | `#FF4A32` | `#FF4A31` |
| `elite-outline` | `#F5D328` | `#F7D629` |
| `player-white` | `#FFFFFF` | `#FFFFFF` (already exact) |
| `player-mid` | `#C3CAD7` | `#C6CED6` |
| `player-light` | `#EDF1F7` | `#EFEFF7` |
| `player-shadow` | `#8990A9` | `#8C94AD` |
| `player-deep` | `#565E78` | `#525A7B` |
| `player-joint` | `#363D52` | `#393952` |
| `player-jointdark` | `#23283A` | `#212939` |
| `player-accentlight` | `#B4ECFF` | `#B5EFFF` |
| `player-accent` | `#3CBCFC` | `#39BDFF` |
| `player-accentshade` | `#1C74C8` | `#1873C6` |
| `player-accentdim` | `#103C70` | `#103973` |
| `boss-proto-primary` | `#687380` | `#6B7384` |
| `boss-proto-secondary` | `#2E3338` | `#313139` |
| `boss-blaze-primary` | `#E11416` | `#DE1018` |
| `boss-blaze-secondary` | `#141414` | `#101010` |
| `boss-tempest-primary` | `#145DBD` | `#105ABD` |
| `boss-tempest-secondary` | `#F5C518` | `#F7C618` |
| `boss-volt-primary` | `#F5D328` | `#F7D629` |
| `boss-volt-secondary` | `#5B21B6` | `#5A21B5` |
| `boss-thorn-primary` | `#2AAB1C` | `#29AD18` |
| `boss-thorn-secondary` | `#5C4033` | `#5A4231` |
| `boss-frost-primary` | `#A0EFE7` | `#9CEFE7` |
| `boss-frost-secondary` | `#FFFFFF` | `#FFFFFF` (already exact) |
| `boss-strike-primary` | `#EA6A34` | `#E76B31` |
| `boss-strike-secondary` | `#7C2D12` | `#7B2910` |
| `boss-venom-primary` | `#A926D9` | `#AD29D6` |
| `boss-venom-secondary` | `#84CC16` | `#84CE18` |
| `boss-quake-primary` | `#A76625` | `#A56321` |
| `boss-quake-secondary` | `#D9B56A` | `#D6B56B` |
| `boss-gale-primary` | `#5CADD5` | `#5AADD6` |
| `boss-gale-secondary` | `#F8FAFC` | `#F7F7FF` |
| `boss-psi-primary` | `#EA43BD` | `#E742BD` |
| `boss-psi-secondary` | `#F9A8D4` | `#F7A5D6` |
| `boss-swarm-primary` | `#B8DC28` | `#B5DE29` |
| `boss-swarm-secondary` | `#4D5C1A` | `#4A5A18` |
| `boss-granite-primary` | `#5F443A` | `#634239` |
| `boss-granite-secondary` | `#A8A296` | `#A5A594` |
| `boss-wraith-primary` | `#A68DD8` | `#A58CD6` |
| `boss-wraith-secondary` | `#2A1F4A` | `#29214A` |
| `boss-drake-primary` | `#C3225D` | `#C6215A` |
| `boss-drake-secondary` | `#6B1220` | `#6B1021` |
| `boss-eclipse-primary` | `#2A273F` | `#292942` |
| `boss-eclipse-secondary` | `#DC2626` | `#DE2929` |
| `boss-alloy-primary` | `#B2BABD` | `#B5BDBD` |
| `boss-alloy-secondary` | `#4B5563` | `#4A5263` |
| `spiglet-primary` | `#788850` | `#7B8C52` |
| `spiglet-secondary` | `#2E3520` | `#313121` |
| `pixie-primary` | `#309888` | `#31948C` |
| `pixie-secondary` | `#10332E` | `#103131` |
| `gunner-primary` | `#309888` | `#31948C` |
| `gunner-secondary` | `#4E5668` | `#4A526B` |
| `ui-text` | `#FFFFFF` | `#FFFFFF` (already exact) |
| `ui-panel` | `#0D1420` | `#101021` |
| `menu-ground` | `#040814` | `#000810` |
| `menu-glow` | `#080D20` | `#081021` |
| `menu-line` | `#0C101E` | `#081021` |
| `menu-line-major` | `#181D2C` | `#182129` |
| `ui-pad` | `#0D1420` | `#101021` |
| `ui-cyan` | `#5CADD5` | `#5AADD6` |
| `ui-gold` | `#F5D328` | `#F7D629` |
| `ui-frame` | `#2A323C` | `#293139` |
| `ui-locked` | `#3A3F4A` | `#39424A` |
| `ui-module` | `#05070C` | `#080808` |
| `ui-pip-off` | `#14243A` | `#102139` |
| `ui-icon` | `#FFFFFF` | `#FFFFFF` (already exact) |
| `ui-scrim` | `#2A2E3A` | `#293139` |
| `pickup-etank-primary` | `#E11416` | `#DE1018` |
| `pickup-etank-secondary` | `#F8FAFC` | `#F7F7FF` |
| `pickup-exp-primary` | `#F5D328` | `#F7D629` |
| `pickup-exp-secondary` | `#5C4A0A` | `#5A4A08` |
| `area-ground` | `#3A6180` | `#396384` |
| `area-cap` | `#8FB8D4` | `#8CB5D6` |
| `area-platform` | `#4D7DA0` | `#4A7B9C` |
| `area-spike` | `#C0C0C8` | `#BDBDC6` |
| `door-boss` | `#5CADD5` | `#5AADD6` |
| `door-exit` | `#F5D328` | `#F7D629` |
| `door-unarmed` | `#4A4A44` | `#4A4A42` |
| `door-halo` | `#F5D328` | `#F7D629` |
| `area-backdrop-proto` | `#17181A` | `#181818` |
| `area-backdrop-blaze` | `#2A090A` | `#290808` |
| `area-backdrop-tempest` | `#091524` | `#081821` |
| `area-backdrop-volt` | `#2D280C` | `#292908` |
| `area-backdrop-thorn` | `#0D210A` | `#102108` |
| `area-backdrop-frost` | `#202C2B` | `#212929` |
| `area-backdrop-strike` | `#2B170E` | `#291810` |
| `area-backdrop-venom` | `#210C29` | `#210829` |
| `area-backdrop-quake` | `#21160C` | `#211808` |
| `area-backdrop-gale` | `#152228` | `#182129` |
| `area-backdrop-psi` | `#2B1124` | `#291021` |
| `area-backdrop-swarm` | `#23290C` | `#212908` |
| `area-backdrop-granite` | `#15110F` | `#181010` |
| `area-backdrop-wraith` | `#211D29` | `#212129` |
| `area-backdrop-drake` | `#250B15` | `#210818` |
| `area-backdrop-eclipse` | `#0D0C10` | `#100810` |
| `area-backdrop-alloy` | `#222424` | `#212121` |

## Merged pairs: nearest distinct options for the owner

Each option keeps the other token at its plain snap and moves this one to the nearest SNES colour that differs from it (distance = largest channel change from today's value).

| token | today | plain snap | nearest distinct options |
|---|---|---|---|
| `menu-glow` | `#080D20` | `#081021` | `#080821` (±5), `#000818` (±8), `#000821` (±8) |
| `menu-line` | `#0C101E` | `#081021` | `#101021` (±4), `#081018` (±6), `#101018` (±6) |
| `ui-frame` | `#2A323C` | `#293139` | `#293142` (±6), `#293939` (±7), `#293942` (±7) |
| `ui-scrim` | `#2A2E3A` | `#293139` | `#292939` (±5), `#312939` (±7), `#313139` (±7) |

