/**
 * FEEL — every constant that decides how the game *plays*.
 *
 * IMPORTANT CONTEXT: walking, jumping, top falling speed and the knockback from
 * a hit are Mega Man X3's values (owner, 2 Dec 2026: "Implement mmx3 feels"),
 * converted from that game's 8.8 fixed-point; gravity is the same in both games,
 * and the slide keeps NES Mega Man's speed and length. They are a deliberate
 * known-good reference point, not a finished tune.
 *
 * Everything else here still came across from the HTML prototype, where the
 * numbers were off-the-cuff values chosen to get iteration moving. Those are NOT
 * playtested and should not be treated as precious. This file exists so they can
 * be tuned as a group without hunting through gameplay code.
 *
 * A live in-game tuning overlay is planned but deliberately deferred until late
 * in development — FEEL_GROUPS at the bottom of this file exists to drive it
 * when that time comes.
 *
 * All units are per-1/60s-step, in VIRTUAL pixels (see config/display.js).
 * Physics never scale with screen size.
 */

/** The 24x32 test's size factor: his height now over his height before. */
const S = 32 / 24;

export const FEEL = {
  // ── Horizontal movement ──────────────────────────────────────────────
  // Classic Mega Man has NO acceleration curve: you are at full speed on frame
  // 1 and stopped on release. That instant response is a large part of why the
  // platforming reads as precise. Keep accel/friction at 1.0 unless you
  // deliberately want a more modern, weightier feel.
  // MEGA MAN X3 VALUES (owner, 2 Dec 2026: "Implement mmx3 feels"), converted
  // from that game's 8.8 fixed-point into px per 1/60s step. They replaced the
  // NES Mega Man ones (walk 1.375, jump 4.875, top fall 7.0) as the reference
  // feel to tune away from. Source: TASVideos' Mega Man X data pages.
  // TEST BUILD test/player-24x32: he is 32 tall, but his movement stays X3's (owner, 30 Dec
  // 2026: "For base stats, I like the mmx3 feel, not the scaled one we tried"). The x 4/3
  // version is still one tap away in the pause menu (setFeelTest, below).
  moveSpeed: 1.5,          // 0x0180 — walk speed
  slideSpeedMult: 1.54,    // -> 2.31 px/step, NES Mega Man's slide (X3 has none)
  accel: 1.0,     // 1.0 = instant to full speed
  friction: 1.0,  // 1.0 = instant stop

  // ── Gravity & jumping ────────────────────────────────────────────────
  // X3's arc: about 50px of peak over ~40 steps of airtime, a touch higher than
  // NES Mega Man's 47.5px on the same gravity. That long hang is a big part of
  // why both read as Mega Man, and why the jumps feel controllable rather than
  // twitchy. The lower top falling speed gives more time to see where a long
  // drop lands; an ordinary jump never reaches it.
  gravity: 0.25,           // 0x0040, the same in both games
  maxFallSpeed: 5.75,      // 0x05C0 — terminal velocity (NES: 7.0)
  jumpVelocity: -5.0,      // 0x0500 (NES: 4.875)

  // VARIABLE JUMP HEIGHT — a genre signature. Releasing the jump button early
  // cuts upward velocity, giving a short hop; holding gives full height. This
  // is what makes precise platforming possible. Do not remove it.
  // Classic Mega Man KILLS upward velocity outright on release rather than
  // scaling it, which is what makes its short hop so crisp. Hence 0, not 0.45.
  jumpCutMult: 0,         // vy *= this when jump released while still rising

  // NOT classic: neither NES Mega Man nor X3 has coyote time. Both are kept
  // because they only ever rescue an input the player already meant, which a
  // touch screen's lag makes common. The owner picked 4–6 steps of coyote time
  // (2 Dec 2026); 6 is the 0.1 s SpriteCook's jump articles use. Zero them if
  // you disagree.
  jumpBufferFrames: 6,    // press registered this early before landing
  fireBufferSteps: 8,     // a shot pressed this early before the weapon is ready fires when it is (bug 1292)
  coyoteFrames: 6,        // jump still allowed this soon after leaving a ledge

  // ── Double jump ──────────────────────────────────────────────────────
  // HANG, THEN LAUNCH. Pressing jump in mid-air first freezes vertical motion
  // for a few frames — horizontal velocity is untouched, so you keep drifting —
  // and only then fires a second jump using the SAME gravity and the same
  // release-to-cut rule as the first one, at 80% of its peak height.
  //
  // This replaced a Mega Man X-style air dash (an impulse into a long
  // low-gravity float). The primary jump had been retuned to the classic NES
  // arc and the air dash had not, so the two read as two different games: the
  // first jump crisp and weighty, the second mushy. Borrowing the first jump's
  // own physics is the whole point of the fix — do not reintroduce a separate
  // gravity multiplier here.
  //
  // The 80% is a HEIGHT figure, not a velocity one. Peak height goes as v^2/2g,
  // so the impulse is jumpVelocity * sqrt(0.8) — scaling the velocity itself by
  // 0.8 would land at 64% height, noticeably shorter than asked for.
  doubleJumpPauseFrames: 6,    // the hang before the second jump fires
  // Raised from 0.80 after the first playtest: the second jump read as too
  // short next to the first. 0.88 is about 44px of peak against the primary
  // jump's 50 — still clearly the smaller of the two, which is the point.
  doubleJumpHeightMult: 0.88,  // fraction of the PRIMARY jump's peak height
  maxAirActions: 1,           // double jumps available per jump

  // ── Slide ────────────────────────────────────────────────────────────
  // The slide is META-GATED: at Slide Mastery rank 0 the player cannot slide at
  // all. These are the rank-1 baseline; ranks 2 and 3 scale them (see
  // data/upgrades.js, which owns the ladder itself).
  // 26 frames is the classic slide length — a sharp dash, not the 3-second
  // hold the prototype inherited from its endless-runner era.
  slideDurationFrames: 26,
  slideHeightMult: 0.47,    // collision box shrinks, letting you pass low gaps

  // ── Minion fairness (owner's fairness picks, 2 Dec 2026; scope picked 9 Dec 2026) ──
  // "Nothing fires from off-screen: 20+ steps on screen first."
  shotOnScreenSteps: 20,
  // "No threat first appears below y 160 in the two bottom corners", where the thumbs rest
  // (the 4 Dec research: an 80-90 px thumb on a 6-6.7 inch phone). A minion sitting in either
  // corner holds its fire. Ground walkers still enter as before, by the owner's pick.
  thumbCorner: { w: 90, y: 160 },
  // Two minions of a kind that fires never share a firing step: at least this far apart.
  // Placeholder value.
  staggerSteps: 15,
  // The dev HUD turns the most enemy shots ever on screen gold above this ("alert me").
  shotAlert: 10,

  // How long a boss's attacks stop when he flinches (BOSS_FLINCH in bossFights.js). Placeholder.
  bossFlinchSteps: 20,

  // ── Combat ───────────────────────────────────────────────────────────
  // Pits and spikes deal the SAME massive damage rather than an instant kill.
  // A mistake should be brutal and recoverable, not a run ended by one pixel.
  // Falling in a pit also throws you back onto solid ground — the damage is the
  // punishment, the fall is not. Placeholder value.
  hazardDamage: 6,
  // Hazard contact beams you out: straight up past the top of the screen, then
  // back down at the leftmost safe spot. Whole-screen travel at this speed is
  // roughly a third of a second each way — long enough to read as a teleport,
  // short enough not to feel like a cutscene.
  beamSpeed: 4,
  // Protection after a hit. The owner's base is 60 steps (2 Dec 2026), and
  // Armor Plate grows it by 15 a rank. Mega Man X3 gives 92.
  invulnFrames: 60,
  // The blink while protected: shown 4 steps, hidden 4 (3 read as a buzz on a
  // phone), and twice as fast for the last 20, so you can see it running out.
  invulnBlinkFrames: 4,
  invulnWarnFrames: 20,
  /**
   * Invulnerability granted by a hazard beam touchdown — three seconds, and it
   * does not start counting until the player acts.
   *
   * A hazard costs a huge chunk of HP and then puts you somewhere you did not
   * choose, usually well behind where you were. The ordinary window was being
   * spent on the fall and on the moment afterward where you are still finding
   * yourself, so a pit regularly cost two hits instead of one.
   */
  respawnInvulnFrames: 180,
  // Mega Man X3's knockback (owner, 2 Dec 2026: "Use mmx3 feel"): a steady
  // shove of 138/256 px a step with a 2 px/step hop, and control back after
  // 32 steps — about 17px in all.
  flinchFrames: 32,
  knockbackSpeed: 0.539,
  knockbackDecay: 1,
  knockbackHop: 2,
  chargeFullMs: 550,
  chargedDamageMult: 2.0,
  chargedSizeMult: 1.5,

  // ── Elemental attributes ─────────────────────────────────────────────
  // Terrain form / character form pairs. See systems/attributes.js. Flinch and
  // knockback are NOT here — they are basic hitbox interaction on every hit.
  // Every number below is a placeholder taken from the tracker's adjectives
  // ("moderate damage", "very mild damage very rapidly").
  // Hot: "moderate damage/flinch/knockback on touch" from a boss or arena,
  // "mild damage and moderate flinch/knockback" from the player's own weapon.
  // Two numbers because the tracker asks for two — the same attribute is
  // deliberately gentler when you are the one setting the ground on fire.
  hotDamage: 3,             // contact damage from Hot ground, scaled by how much
                            // of the attribute is left, so it cools as it fades
  hotDamageWeapon: 1,       // "mild" — Hot the player laid down, hitting enemies
  hotTickFrames: 26,        // minimum frames between two Hot hits on the same target
  hotLingerFrames: 300,     // 5s — the tracker's default "unless reapplied"
  burnFrames: 180,
  burnDps: 1.6,             // mild, rapid, and scaled down by remaining duration
  /**
   * POISON IS A TICK, NOT A TRICKLE. "Deal small damage in discrete 3 second
   * intervals for 9 seconds" — so it is three separate hits, not a per-frame
   * rate banked until it crosses a point the way Burn is. Nine seconds is a
   * long time to be carrying something, which is why each tick is small and why
   * the shared field says it lands with no flinch and no knockback.
   */
  poisonFrames: 540,        // 9s
  poisonTickFrames: 180,    // one tick every 3s — three over the duration
  poisonTickDamage: 1,      // "small damage", and a whole point so it is felt
  wetFrames: 600,           // 10s
  wetFrictionMult: 0.32,    // reduced contact friction — you slide

  // Stun is a STACKING SLOW, not a hold. Each stack multiplies whatever speed
  // is LEFT, and any fresh application resets the whole 5 seconds. Asymmetric
  // on purpose: the tracker gives the player 15% and enemies 30%, so the same
  // attribute is twice as punishing coming off your weapon as going onto you.
  stunFrames: 300,          // 5s, per stack — each stack expires on its own clock
  stunPlayerStep: 0.85,     // 15% off the remaining speed, per stack
  stunEnemyStep: 0.70,      // 30% off the remaining speed, per stack

  // Wading: a jump launched from knee-deep water leaves at half strength.
  // Only the launch — a midair jump out of it is unaffected.
  // "Jumps while in contact with this knee deep water have 80% the jump
  // strength; midair jumps are only affected by the rain forces." It was 0.5
  // against an earlier field that said "half the jump strength" — the number
  // is the owner's and it moved. It scales the IMPULSE, so 0.8 of the launch
  // speed is 0.64 of the height.
  wadeJumpMult: 0.8,

  // ── Camera ───────────────────────────────────────────────────────────
  // Follows once the player passes this fraction of screen width, and NEVER
  // scrolls back left — walking backwards is allowed but does not rewind the
  // world.
  camDeadzone: 0.5,
  camLerp: 1.0, // 1.0 = hard lock (most authentic); lower = softer follow

  // ── Hitboxes ─────────────────────────────────────────────────────────
  // The collision box is deliberately NARROWER than the 24x24 sprite.
  //
  // Why: the sprite changes silhouette constantly (arms swing, legs
  // tuck, walk cycle swings limbs). If the hitbox followed the art, your
  // vulnerability would change frame to frame — unlearnable, and it feels like
  // cheating. A stable box centered on the body means damage is predictable
  // (precise) and near-misses that clip the helmet visibly miss (fair).
  // 24x32 test: heights x 4/3, widths kept (the drawing is still 24 wide).
  playerHitbox:      { w: 12, h: 29, offX: 6, offY: 3 },
  playerHitboxSlide: { w: 16, h: 15, offX: 4, offY: 17 },
  // The part of him that can be HURT is 2px shorter at the top than the box he
  // stands and lands with, so a shot that skims the helmet misses (owner's pick,
  // 2 Dec 2026: "Shorter hurt area: trim the helmet"). Same feet, same width.
  // Sliding uses the slide box for both.
  playerHurtbox:     { w: 12, h: 27, offX: 6, offY: 5 },

  // Player shots get a slightly GENEROUS box so hits connect when they look
  // close. Enemy shots get a slightly STINGY one for the same reason, inverted.
  playerBulletPad: 1,
  enemyBulletPad: -1,
  // Spikes hurt only from this far below their tips, so grazing a point does
  // not count (owner's pick, 2 Dec 2026: "3px").
  spikeTipInset: 3,

  // Ground collision is narrower still, so you can stand with your boots
  // visually overhanging a ledge — the classic landing-on-a-sliver feel.
  groundProbeInset: 4,

  // ── Cliff Edge Mastery ───────────────────────────────────────────────
  // How far BELOW a ledge the player can be and still claw back onto it,
  // indexed by the meta upgrade's rank. The game used to give the rank-3
  // amount away for free, which quietly made every ledge in the game two
  // dozen pixels taller than it looked.
  //
  // Rank 0 catches 3px and snaps straight up with no hang, by the owner's call
  // (2 Dec 2026): "Rank zero should be 3px, with no animation, and rank 1-3 will
  // unlock unique animations depending on how far from the corner you were".
  // Those animations wait for their art.
  cliffGrabDepth: [3, 8, 16, 24],   // rank 0..3, in px (X3 base; the pause menu's TEST feel makes it [4, 11, 21, 32])
  // Ranks 1-3 hang on the wall before hauling up, so a save READS as a save
  // rather than as the floor twitching. A quarter second, per the tracker.
  cliffStickFrames: 15,

  // ── Difficulty ramp (Vampire Survivors pillar) ───────────────────────
  // Keyed to ELAPSED TIME, not distance. The prototype used rightward distance
  // (a holdover from when the screen force-scrolled), which meant a player who
  // stopped moving froze the ramp. Time-based keeps pressure honest.
  //
  // PLACEHOLDER CURVE: one step every 5 minutes, +5% per step across the board.
  // Deliberately gentle and uniform — a flat 5% makes the SHAPE of the ramp easy
  // to read while playing, which is what you want from a number you intend to
  // replace. Do not mistake the uniformity for a balance decision.
  rampSeconds: 300,         // one "difficulty step" per this many seconds
  rampEnemyHp: 0.05,        // +5% minion HP per step
  rampEnemyCount: 0.05,     // +5% spawn density per step
  rampEliteChance: 0.05,    // +5pp elite chance per step
  eliteChanceBase: 0.03,
  eliteChanceMax: 0.16,
  eliteHpMult: 4.5,
  // NOTE: elites are deliberately the SAME SIZE as their base minion — they
  // share the minion sprite grid (see SPRITE_CLASS in config/display.js) and are
  // told apart by a gold rim. There is no eliteScale.

  // ── Minions ──────────────────────────────────────────────────────────
  // Spawned off the right edge, pruned behind. WEIGHTED (owner, build 1263):
  // `spawnTotal` is how much bestiary weight may be alive at once, grown by the
  // ramp (rampEnemyCount); an elite weighs eliteWeightMult times its base
  // minion; `spawnRule` is how gaps refill, over `spawnWindowSeconds`
  // (systems/minions.js, spawnReady). The dev menu can override the total and
  // the rule for a dev run.
  spawnTotal: 10,
  spawnWindowSeconds: 10,
  spawnRule: 'average',     // 'average' | 'refill' | 'wait'
  eliteWeightMult: 2,
  spawnGapSeconds: 0.5,     // the least time between two spawns, so they never arrive stacked
  scoreMinion: 20,
  scoreElite: 90,
  scoreComboStep: 10,       // extra score per combo tier on a minion kill

  // ── Pickups ──────────────────────────────────────────────────────────
  // Two independent rolls per enemy killed, one per drop type. Neither is
  // guaranteed. Bosses always drop EXP regardless of expDropChance — see
  // dropsFor() in systems/pickups.js.
  pickupChance: 0.05,       // E-Tank (5%, the owner's call of 17 Oct 2026)
  expDropChance: 0.5,       // EXP orb from minions and elites
  pickupHeal: 1,            // energy pips restored by a field E-Tank
  pickupMagnetRange: 18,    // base attract radius, widened by the Item Magnet
  pickupMagnetSpeed: 1.4,
  pickupLifeFrames: 600,

  // ── Run progression ──────────────────────────────────────────────────
  hpMax: 8,
  comboDecayFrames: 180,
  comboMax: 8,

  // ── EXP ──────────────────────────────────────────────────────────────
  // A level is a flat 100 points, always. No escalating curve — the pressure
  // comes from the difficulty ramp, not from levels getting further apart.
  //
  // EXP is NEVER granted directly. An enemy may DROP it on death and the player
  // has to go and collect it, so leveling is something you do rather than
  // something that happens to you while you walk right. Distance grants nothing,
  // and the drop itself is a roll (expDropChance) rather than a certainty.
  expPerLevel: 100,

  // Drop size is weighted so small drops are common and large ones are rare:
  //     t = random^expDropBias ;  amount = min + t * (max - min)
  // A bias above 1 pushes t toward 0, which is what makes the big drops scarce.
  // Minimums scale with the enemy's tier. Every number here is a placeholder.
  expDropBias: 2.5,
  expDrop: {
    minion: { min: 20, max: 50 },
    elite:  { min: 50, max: 120 },
    boss:   { min: 150, max: 400 },
  },
  // A boss splits its drop across several orbs — one orb worth three levels is
  // anticlimactic, and easy to lose down a pit.
  expOrbsBoss: 5,
  // A boss's orbs burst out in a spray (owner, 10 Nov 2026): how fast they fly sideways (either
  // way, up to half this) and upward. An orb worth expBigAt or more wears the big picture.
  expSprayAcross: 5,
  expSprayUp: 3.5,
  expBigAt: 50,

  // ── Level-up cards ───────────────────────────────────────────────────
  // Every level-up pauses and offers: this many weapon level-ups, plus an
  // always-present E-Tank card and Chips card.
  cardWeaponChoices: 2,
  cardChips: 50,

  // ── Boss encounters ──────────────────────────────────────────────────
  doorIntervalSeconds: 60,
  bossLayerHpMult: 0.35, // +35% HP per layer above 1
  // BOSS WARNINGS (owner's fairness picks, 2 Dec 2026): every boss move's wind-up lasts at
  // least bossWarnStart steps at the start of a run, falling evenly to bossWarnFloor by
  // minute bossWarnMinutes; a move whose own wind-up is longer keeps it. A drawn wind-up is
  // played slower to fit ("Play the wind-up slower"). `warnSteps` in bossFights.js.
  bossWarnStart: 60,
  bossWarnFloor: 24,
  bossWarnMinutes: 35,

  // ── Re-quip wheel ────────────────────────────────────────────────────
  // Swiping from the RE-QUIP button drops into slow motion rather than a hard
  // pause, so switching weapons mid-fight costs real seconds and stays a
  // decision instead of a free menu. Tapping the button still pauses outright —
  // the two routes are meant to trade speed against safety.
  //
  // The ramp in is deliberately faster than the ramp out: the drop should feel
  // like a snap, the recovery like being shoved back into the fight.
  requipSlowScale: 0.18,   // time multiplier held while a swipe is in progress
  requipSlowInFrames: 4,
  requipSlowOutFrames: 16,

  // ── Weapon balance ───────────────────────────────────────────────────
  // INVARIANT: every weapon deals the same damage-per-second at level 1, so a
  // slow-heavy weapon and a fast-light one trade blows evenly and weapon choice
  // is about *utility*, not raw power. Derived by weaponDamage() in
  // data/weapons.js; the unit test asserting it is skipped until late tuning.
  // If you add projectiles or pierce to a weapon, rebalance its cooldown.
  dpsTarget: 7.5,
  weaponMaxLevel: 10,

  /**
   * How long after a jump a second tap still cancels it into a slide.
   *
   * TIGHT ON PURPOSE. The jump fires on the first tap, so every frame of this
   * window is a frame in which an already-visible jump can be un-done. Too
   * generous and ordinary double-jump inputs start eating themselves; too mean
   * and the slide is unreachable on a touchscreen. 10 steps is about 170ms,
   * which is a deliberate double-tap and not a fumbled one.
   *
   * It was 8 (about 130ms) until the owner's playtest of 12 Oct 2026 found it
   * "just a tiny bit too narrow". Still far short of the jump's nineteen-step
   * rise, so a tap near the top of an arc is still a double jump.
   */
  slideTapFrames: 10,
  weaponDamagePerLevel: 0.12, // placeholder until real Lv1/3/6/10 ladders land
};

/**
 * THE 24x32 TEST'S FEEL SWITCH (owner, 21 Dec 2026: "have a toggle for default feels and the
 * test branches' feels"), in the pause menu by their pick. It changes his movement only: the
 * X3 values below, or the same times 4/3. His boxes stay sized to the 32-tall drawing either way.
 * Remembered on the device. Terrain already built keeps the pit widths it was built with, so the
 * first screen or so after a switch can still be sized for the other setting.
 */
const X3 = {
  moveSpeed: 1.5, gravity: 0.25, maxFallSpeed: 5.75, jumpVelocity: -5.0,
  knockbackSpeed: 0.539, knockbackHop: 2, cliffGrabDepth: [3, 8, 16, 24],
};
// v2: every device starts again on the X3 base (owner, 30 Dec 2026); v1 had remembered TEST.
const FEEL_KEY = 'megadash_feel_test_v2';
export function setFeelTest(on) {
  const k = on ? S : 1;
  for (const [key, v] of Object.entries(X3)) {
    FEEL[key] = Array.isArray(v) ? v.map((d) => Math.round(d * k)) : v * k;
  }
  FEEL.test = on;
  try { globalThis.localStorage?.setItem(FEEL_KEY, on ? '1' : '0'); } catch { /* no storage: this session only */ }
}
let stored = null;
try { stored = globalThis.localStorage?.getItem(FEEL_KEY); } catch { /* no storage */ }
setFeelTest(stored === '1');

/**
 * Groupings for the debug overlay, so related values tune together.
 */
export const FEEL_GROUPS = {
  Movement: ['moveSpeed', 'slideSpeedMult', 'accel', 'friction'],
  Jump: ['gravity', 'maxFallSpeed', 'jumpVelocity', 'jumpCutMult', 'jumpBufferFrames', 'coyoteFrames'],
  DoubleJump: ['doubleJumpPauseFrames', 'doubleJumpHeightMult', 'maxAirActions'],
  Slide: ['slideDurationFrames', 'slideHeightMult'],
  Combat: ['invulnFrames', 'invulnBlinkFrames', 'invulnWarnFrames', 'flinchFrames', 'knockbackSpeed', 'knockbackHop', 'chargeFullMs'],
  Camera: ['camDeadzone', 'camLerp'],
  Difficulty: ['rampSeconds', 'rampEnemyHp', 'rampEnemyCount', 'rampEliteChance'],
  Minions: ['spawnTotal', 'spawnWindowSeconds', 'spawnGapSeconds', 'eliteWeightMult', 'eliteChanceBase', 'eliteHpMult'],
  // `pickupExp` used to be listed here and has never existed in FEEL — a dead
  // key the overlay would have silently rendered as undefined.
  Pickups: ['pickupChance', 'expDropChance', 'pickupHeal', 'pickupMagnetRange', 'pickupMagnetSpeed'],
  Hazards: ['hazardDamage', 'beamSpeed', 'respawnInvulnFrames', 'spikeTipInset'],
  Exp: ['expPerLevel', 'expDropBias', 'expOrbsBoss'],
  Run: ['hpMax', 'comboDecayFrames', 'comboMax'],
  Bosses: ['doorIntervalSeconds', 'bossLayerHpMult', 'bossWarnStart', 'bossWarnFloor', 'bossWarnMinutes'],
  Requip: ['requipSlowScale', 'requipSlowInFrames', 'requipSlowOutFrames'],
};
