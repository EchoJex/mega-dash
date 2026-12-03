# Fairness picks — the owner's decisions of 2 Dec 2026

The owner went through a 44-item fairness checklist, built from three AI answers to the same
question about Mega Man X3-style fairness, and decided every item. Their picks and notes are
kept below **word for word**, exactly as they pasted them. This file says which batch builds
each one and how far it has got. Read it before building anything from batch 2 or 3.

A "step" is 1/60 s, what the owner calls a frame.

## Follow-up answers (2 Dec 2026)

Four notes needed one more answer each. The owner's replies, word for word:

- How to act on the picks: **Build batch 1 now** — batch 1 is movement and what happens after
  a hit; bosses follow as batch 2 and minions and the screen as batch 3.
- The note on boss invincibility ("Separate damage from different sources by 30 steps, and
  let weapon functionality dictate if a hot box can reapply damage"): **"lets review this
  again in greater detail"**. Nothing is built for it until that review.
- The note "Base invulnerability should be ___": **60 steps**. Armor Plate still adds 15 a rank.
- Boss warnings starting generous and shrinking with run time: **60 → 24 by minute 35** — every
  boss attack starts with 60 steps of warning and shrinks in a straight line to 24 steps at
  35 minutes into a run.

## Batch 1 — built 2 Dec 2026

| pick | what was built |
|---|---|
| Coyote time 2 → 4–6 steps | 6 steps (`FEEL.coyoteFrames`) |
| Jump buffer, keep 6 | kept |
| Free ledge catch, rank 0 = 3 px, no animation | `cliffGrabDepth[0]` is 3; rank 0 snaps up with no hang |
| Letting go stops the rise; instant start and stop; one gravity | kept |
| Shorter hurtbox | 12 × 20 for every hurt check, 2 px off the top (`FEEL.playerHurtbox`, `hurtboxOf`) |
| Shots a pixel bigger / a pixel smaller | kept |
| Spikes hurt only below their tips, 3 px | `FEEL.spikeTipInset` |
| Protection after a hit, base 60 | `FEEL.invulnFrames` 60, plus Armor Plate |
| Blink 4 on / 4 off; warn before it ends | 4 and 4; twice as fast for the last 20 steps |
| "Implement mmx3 feels" (top falling speed, walk and jump) | walk 1.5, jump 5.0, top fall 5.75; the slide kept at 2.31 |
| Knockback, "Use mmx3 feel" | 0.539 px a step for 32 steps with a 2 px hop, about 17 px |
| Pit damage while protected, "Fix it" | a pit always costs its damage, once (`hazardTouch`) |
| "let a flashing hero touch spikes" | spikes do nothing while he flashes (`hazardTouch`) |
| A hit never drops a charge | checked: a hit never clears it. A pit's or spike's beam still clears every input, because it takes control away. |
| Minion hits 1 pip; E-BANK +1 a rank; pits never need a perfect jump; no instant death; view ahead | kept |

**Waiting on something first:**

- **Head-corner nudge** ("Don't skip, implement"): there are no ceiling corners anywhere yet.
  Every platform is jumped up through, and the only ceilings are flat, wall-to-wall ones (the top
  of the screen, an arena's roof, a climb's top). Build it with the first solid low ceiling.
- **Cliff Edge Mastery ranks 1–3** "will unlock unique animations depending on how far from the
  corner you were": the catch already knows how deep it was; the animations wait for their art.

## Batch 2 — the bosses

**Built 2 Dec 2026:**

| pick | what changed |
|---|---|
| Boss attacks never reach past their drawing | checked every drawn boss move on every frame it hurts. One broke it: the Fighting boss's spin kept its arms-out area while two of its four pictures show the arms turned in, so it hurt 12 px past the drawing each side. Those frames now carry their own area (`hitAt`), and `tests/weapon-art.test.js` holds every boss sheet to the rule. |
| A spark and a "tink" when a shot does nothing | a shot his guard or bag blocks now flashes a white four-ray spark and plays a high ping on the step it lands |
| A breath of about 60 steps after the boss lands | checked: he slides into place for 79–90 steps after the warp lets go, and nothing in the room can hurt you until he is there; then his first move still has its own warning. Nothing needed building. |
| The boss-damage rule | the owner picked "Each hit box: 30 steps" from four readings: each bullet, swing or cloud may hit the same boss once per 30 steps unless its weapon says otherwise. Every weapon so far already hits a target once, so nothing changed; it is the rule for future lingering things. |
| Every boss attack's warning, 60 → 24 by minute 35 | built. Each wind-up lasts at least the run's warning; the drawn ones (the Fighting boss's four, the Water boss's squat, the Grass boss's aim and kunai throw) are played slower, the owner's pick. Already long enough: the Water boss's dive tell (90), the Fire boss's flood (210), the Electric boss's whole beats (120). |

**Parked by the owner (2 Dec 2026):** unavoidable damage 0% and the 18-px safe spot. `npm run sim`
cannot judge them yet: its stand-in player only sees enemy shots, the boss's body, room hazards
and lava, so it is blind to punches, floor tiles, bolts, vines, the tsunami and Hot ground, and its
"no way out" test tries seven simple moves. Its numbers were the same before batch 1.

## Batch 3 — the minions and the screen (not built yet)

- Nothing fires from off-screen: 20+ steps on screen first.
- Stagger the attack cycles of minions of the same kind; log the most enemy shots ever on screen
  and alert the owner if it goes over 10.
- Readable shots as a computer check, after reviewing SpriteCook's and other pixel-art guidance.
- Keep threats readable above the thumb pads, after the same review.
- Shake and flashes kept small, with a setting to turn them off.
- Input lag and "after a death, can you say why?" are the owner's own checks while playtesting.

## Not built, by the owner's call

The Gunner keeps its 10-step burst (minions may not always have a tell); pit and spike damage
stays 6 of 8; boss hits keep no long-warning rule; no big refill; the Ghost tower's fog stays.
The owner's notes on these are below.

## The owner's picks, as pasted (2 Dec 2026)

```
MEGA DASH FAIRNESS PICKS (2 Dec 2026)

YES
- Coyote time: 2 → 4–6 steps. Now: 2 steps. Suggested: 4–6 steps (0.07–0.1 s).
- Jump buffer: keep 6 steps. Now: 6 steps. Suggested: keep 6 (0.1 s).
- Free ledge catch: 1 → 3–4 px. Now: 1 px (Cliff Edge rank 0). Suggested: 3–4 px. My note: Rank zero should be 3px, with no animation, and rank 1-3 will unlock unique animations depending on how far from the corner you were
- Letting go of jump stops the rise: keep. Now: stops at once. Suggested: keep.
- Full speed at once, stop at once: keep. Now: instant. Suggested: keep.
- Heavier fall, or a float at the peak: skip. Now: one gravity. Suggested: skip.
- Shorter hurt area: trim the helmet. Now: 12 × 22 px (92% tall). Suggested: 12 × 19–20 for hurt checks.
- Your shots a pixel bigger, enemy shots a pixel smaller: keep. Now: +1 / −1 px. Suggested: keep.
- Spikes hurt only below their tips. Now: not checked. Suggested: 3–4 px below the tips. My note: 3px
- Boss attacks never reach past their drawing. Now: “a pixel generous”. Suggested: bosses exact or a pixel smaller.
- Minion hits: keep 1 pip. Now: 1 of 8. Suggested: keep.
- Health growth: keep +1 pip per E-BANK rank. Now: 8 → 18 pips. Suggested: keep.
- A hit never drops a charge. Now: not checked. Suggested: keep charges through hits.
- Protection after a hit: keep 90 steps. Now: 90 steps. Suggested: keep. My note: Base invulnerability should be and meta progression allows it to grow from there
- Blink: 3 on / 3 off → 4 on / 4 off. Now: 3 on / 3 off. Suggested: 4 on / 4 off.
- Warn before protection ends. Now: no warning. Suggested: faster blink in the last 20 steps.
- Every boss attack: 24+ steps of warning. Now: 26 and 34 measured. Suggested: 24–40 (heavy 40–60). My note: Start with very generous warning times, scaled linear with run duration to the floor of warm/react
- Unavoidable damage: 0%. Now: npm run sim reports it. Suggested: 0% everywhere.
- Every attack leaves an 18-px safe spot. Now: no rule yet. Suggested: 18+ px.
- A breath after the boss lands. Now: not checked. Suggested: ≈ 60 steps before his first attack.
- Show it when a shot does nothing. Now: not checked. Suggested: a spark and a “tink” on that step.
- Touching a boss costs less than his attacks: keep. Now: 1 pip. Suggested: keep.
- Pits never need a perfect jump: keep. Now: 75% of your reach. Suggested: keep.
- Nothing fires from off-screen. Now: no check. Suggested: 20+ steps on screen first.
- No instant-death hazards: keep. Now: damage, then a beam. Suggested: keep.
- View ahead: keep (already more than MMX3). Now: 160–240 px. Suggested: keep.
- Make “readable shots” a computer check. Now: checked by eye. Suggested: ≈ 3:1 against every backdrop. My note: Review spritecook or similar pixel art best practices
- Thumbs hide the bottom of the screen. Now: pads from y 199. Suggested: keep threats above the pads. My note: Review spritecook or similar pixel art best practices
- Shake and flashes: small, with an off switch. Now: whole px, no setting. Suggested: 3–4 px at most, plus a setting.
- Measure input lag on the phone. Now: not measured. Suggested: 3 steps (50 ms) or less.
- After a death, can you say why?. Now: —. Suggested: if not, log it.

MAYBE
- Pit and spike damage: 6 → 4 pips of 8. Now: 6 of 8 (75%). Suggested: 4 of 8 (50%). My note: Best practices for meta progression roguelite is that health is extremely limited and damage received is likewise overly punishing until meta progression starts to dampen it down to a traditional game
- Boss hits over 2 pips need a long warning. Now: 1–2 (bolts 3). Suggested: 3+ only after 40+ steps of warning. My note: Best practices for meta progression roguelite is that health is extremely limited and damage received is likewise overly punishing until meta progression starts to dampen it down to a traditional game
- At most about 8 enemy shots on screen. Now: not measured. Suggested: 8 or fewer. My note: As spawn density development changes projectile density will. Keep an eye on maximum possible projectiles assuming all minions have spawned. Initial solution is to stagger like minions attack cycles. Log, and alert me if it goes over 10.
- Ghost tower fog stays off hazards. Now: fog over the play. Suggested: spikes, shots and edges stay readable. My note: I like how the fog currently looks. Keep for now

NO
- Head-corner nudge: not needed yet. Now: none. Suggested: skip for now. My note: Don't skip, implement
- Top falling speed: 7.0 → 5.75. Now: 7.0 px/step. Suggested: 5.5–6.0. My note: Implement mmx3 feels
- Walk 1.375 → 1.5, jump 4.875 → 5.0. Now: 1.375 / 4.875. Suggested: leave as is. My note: Implement mmx3 feels
- A rare big refill (half the bar). Now: 1 pip, 5% drop. Suggested: an occasional 4-pip refill. My note: Best practices for meta progression roguelite is that health is extremely limited and damage received is likewise overly punishing until meta progression starts to dampen it down to a traditional game
- Knockback: keep about 16 px over 16 steps. Now: ≈ 16 px, 16 steps. Suggested: keep. My note: Use mmx3 feel
- Knockback into pits: already softened. Now: pit damage skipped. Suggested: optional: stop at ledges. My note: Not taking pit damage because the player was invulnerable from a recent hit with knock back is a big. Fix it
- No boss invincibility after hits: keep. Now: none. Suggested: keep none. My note: Separate damage from different sources by 30 steps, and let weapon functionality dictate if a hot box can reapply damage
- Gunner: a longer warning before its burst. Now: 10 steps. Suggested: 20–24 steps. My note: Minions may not always have a tell; the projectiles size, speed, and reduced hp risk will cover this issue
- Standing in spikes while protected: your rule. Now: standing beams you out. Suggested: keep (your call). My note: let a flashing hero touch spikes

Not decided yet: 0 of 44
```
