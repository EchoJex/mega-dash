/**
 * META UPGRADES — bought with Chips in the Hub, persist forever.
 *
 * TERMINOLOGY (do not blur these):
 *   Chips    persistent currency, earned per run, spent here
 *   Upgrades persistent, bought with Chips        <- this file
 *   EXP      run-only, earns player Levels
 *   Levels   run-only, spent on weapon level-ups
 *
 * Each upgrade writes a derived field onto the run state at run start.
 */

import { FEEL } from '../config/feel.js';

/**
 * THE DESCRIPTION FORMAT (owner, 30 Nov 2026): one fixed sentence saying what a
 * level does, then the total at the rank you own — "(now +20%)" — once you own
 * one. Single-rank upgrades and the MASTERY ladders have no total to show; the
 * Lab's row already says the rank. Only glyphs the bitmap font has (no dashes).
 */
const now = (l, total) => (l > 0 ? ` (now ${total})` : '');

/**
 * THE SEVEN MINOR UPGRADES COST TWO THIRDS OF THEIR OLD STARTING PRICE (owner,
 * build 1263): "all minor meta upgrades (base health, base damage, item magnet,
 * combo duration, base fire rate, base chip multiplier, base exp multiplier)
 * need to be cheaper, with all upgrades sorted by their initial chip cost."
 * The Lab sorts by `cost`; the order of this list is not what the player sees.
 */
export const UPGRADES = [
  // E-BANK, renamed from Energy Tank and raised from 4 ranks to 10, each rank x1.2 (owner, bugs of build 1274; price climb 1 Dec 2026).
  { id: 'e_bank', zone: 'core',       name: 'E-BANK',       color: '#E11416', maxLv: 10, cost: 80, mult: 1.2,
    desc: (l) => `Increases max energy by 1 pip per level${now(l, `+${l}`)}`,
    apply: (r, l) => { r.hpBonus = l; } },
  { id: 'quick_charge', zone: 'arms', name: 'QUICK CHARGE', color: '#4A90D9', maxLv: 5, cost: 100, mult: 1.6,
    desc: (l) => `Decreases weapon cooldowns, charge and refill times by 8% per level${now(l, `-${l * 8}%`)}`,
    apply: (r, l) => { r.cdMult = 1 - l * 0.08; } },
  { id: 'combo_chip', zone: 'head',   name: 'COMBO CHIP',   color: '#F5D328', maxLv: 4, cost: 93, mult: 1.55,
    desc: (l) => `Increases combo duration by 25% per level${now(l, `+${l * 25}%`)}`,
    apply: (r, l) => { r.comboDecayMult = 1 + l * 0.25; } },
  // 10 ranks, up from 3, each rank x1.2 (owner, bug of build 1274; price climb 1 Dec 2026).
  { id: 'magnet', zone: 'legs',       name: 'ITEM MAGNET',  color: '#A0EFE7', maxLv: 10, cost: 67, mult: 1.2,
    desc: (l) => `Increases pickup range by 10% per level${now(l, `+${l * 10}%`)}`,
    apply: (r, l) => { r.magnetMult = 1 + l * 0.10; } },
  { id: 'starter_arsenal', zone: 'arms', name: 'STARTER ARSENAL', color: '#2AAB1C', maxLv: 2, cost: 600, mult: 7 / 3,
    // Rank 2 is the old TWIN ARSENAL, folded in by the owner (30 Nov 2026) at
    // its old 1400-Chip price.
    desc: (l) => `Begins each run with 1 random boss weapon unlocked per level${now(l, l)}`,
    apply: (r, l) => { r.headStart = l; } },
  { id: 'rush_rescue', zone: null,  name: 'RUSH RESCUE',  color: '#A68CD8', maxLv: 3, cost: 900, mult: 2.0,
    desc: (l) => `Survives 1 more fatal hit per run at 3 energy per level${now(l, l)}`,
    apply: (r, l) => { r.revives = l; } },
  { id: 'might_core', zone: 'arms',   name: 'MIGHT CORE',   color: '#EA6A34', maxLv: 6, cost: 107, mult: 1.45,
    desc: (l) => `Increases all weapon damage by 10% per level${now(l, `+${l * 10}%`)}`,
    apply: (r, l) => { r.dmgMult = 1 + l * 0.10; } },
  { id: 'overclock', zone: 'arms',    name: 'OVERCLOCK',    color: '#EA43BD', maxLv: 4, cost: 170, mult: 1.5,
    desc: (l) => `Increases projectile speed by 5% per level${now(l, `+${l * 5}%`)}`,
    apply: (r, l) => { r.projSpeedMult = 1 + l * 0.05; } },
  { id: 'payload', zone: 'arms',      name: 'PAYLOAD FRAME', color: '#A76625', maxLv: 10, cost: 180, mult: 1.2,
    desc: (l) => `Increases projectile size by 5% per level${now(l, `+${l * 5}%`)}`,
    apply: (r, l) => { r.bulletSizeMult = 1 + l * 0.05; } },
  { id: 'duplicator', zone: 'arms',   name: 'DUPLICATOR',   color: '#A926D9', maxLv: 2, cost: 800, mult: 2.2,
    desc: (l) => `Repeats every offensive weapon attack 1 more time per level${now(l, l)}`,
    apply: (r, l) => { r.extraShots = l; } },
  { id: 'armor_plate', zone: 'core',  name: 'ARMOR PLATE',  color: '#687380', maxLv: 4, cost: 130, mult: 1.5,
    desc: (l) => `Increases invulnerability after a hit by 15 frames per level${now(l, `+${l * 15}`)}`,
    apply: (r, l) => { r.armorBonus = l * 15; } },
  { id: 'growth', zone: 'head',       name: 'GROWTH MODULE', color: '#B8DC28', maxLv: 5, cost: 100, mult: 1.5,
    desc: (l) => `Increases Chips earned per run by 15% per level${now(l, `+${l * 15}%`)}`,
    apply: (r, l) => { r.chipGainMult = 1 + l * 0.15; } },
  { id: 'luck', zone: 'head',         name: 'LUCK CHIP',    color: '#5CADD5', maxLv: 4, cost: 140, mult: 1.5,
    desc: (l) => `Increases pickup drop rate by 5% per level${now(l, `+${l * 5}%`)}`,
    apply: (r, l) => { r.luckMult = 1 + l * 0.05; } },
  /**
   * THE SECOND WAVE, chosen by the owner from a shortlist and named by them.
   *
   * Every one of these hangs off plumbing that already existed — a multiplier
   * the run state was already carrying, or a single call site — which is why
   * they are cheap. None of them is weapon-specific: "no weapon may be the
   * meta" applies to upgrades that quietly favour one just as much as it
   * applies to world content.
   */
  // VS's own *Growth*, which is EXP — not GROWTH MODULE below, which is Chips.
  // The names collide and the mechanics do not; see the note on that row.
  { id: 'cont_integration', zone: 'head', name: 'CONT. INTEGRATION', color: '#7FD4C1', maxLv: 5, cost: 100, mult: 1.55,
    desc: (l) => `Increases EXP collected by 15% per level${now(l, `+${l * 15}%`)}`,
    apply: (r, l) => { r.expMult = 1 + l * 0.15; } },
  // NOT armor_plate. That buys i-frames — time in which nothing can touch you.
  // This reduces the size of a hit that does land. Two different currencies.
  { id: 'harden', zone: 'core',       name: 'HARDEN',       color: '#9FB4C7', maxLv: 4, cost: 190, mult: 1.6,
    desc: (l) => `Decreases damage from hits by 8% per level${now(l, `-${l * 8}%`)}`,
    apply: (r, l) => { r.damageReduce = l * 0.08; } },
  { id: 'vib_dampeners', zone: 'legs', name: 'VIB. DAMPENERS', color: '#9AD8F0', maxLv: 3, cost: 170, mult: 1.6,
    desc: (l) => `Decreases pit and spike damage by 20% per level${now(l, `-${l * 20}%`)}`,
    apply: (r, l) => { r.hazardMult = 1 - l * 0.20; } },
  /**
   * ENVIRONMENTAL SHIELD — damage over time (Burn, Poisoned), which skips hurt()
   * and so skips Harden, the i-frames and Rush Rescue. Rank 1 stops it taking
   * the last point of energy; each rank after takes 20% off it.
   */
  { id: 'env_shield', zone: null, name: 'ENV. SHIELD', color: '#D98E4A', maxLv: 3, cost: 150, mult: 1.6,
    // The owner's own words (30 Nov 2026).
    desc: (l) => `Decreases player damage-over-time by 20% per level (rank 1: DOT can't kill)${now(l, `-${(l - 1) * 20}%`)}`,
    apply: (r, l) => { r.dotSafe = l > 0; r.dotReduce = Math.max(0, l - 1) * 0.20; } },
  // Gold, because the thing it is about is told by a gold outline.
  { id: 'elite_hunter', zone: 'head', name: 'ELITE HUNTER', color: '#F5D328', maxLv: 1, cost: 700, mult: 1,
    desc: () => 'Makes elites drop double EXP',
    apply: (r, l) => { r.eliteExpMult = l > 0 ? 2 : 1; } },
  { id: 'satnav', zone: 'head',       name: 'SATNAV',       color: '#5CADD5', maxLv: 3, cost: 210, mult: 1.7,
    desc: (l) => `Decreases the time to each boss door by 10% per level${now(l, `-${l * 10}%`)}`,
    apply: (r, l) => { r.doorMult = 1 - l * 0.10; } },
  { id: 'salvage', zone: 'head',      name: 'SALVAGE',      color: '#B8DC28', maxLv: 3, cost: 240, mult: 1.8,
    desc: (l) => `Adds 1 level-up card reroll per run per level${now(l, l)}`,
    apply: (r, l) => { r.rerolls = l; } },
  /**
   * SLIDE MASTERY — the slide is not a starting ability, it is meta progression.
   *
   * Rank 0 means you genuinely cannot slide. That makes the first rank one of
   * the most valuable purchases in the Hub and gives a new save an obvious first
   * goal, rather than handing over the full moveset before the player has earned
   * any of it. Each rank adds a feature rather than another percentage:
   *
   *   1  unlock — the slide exists, at the feel.js baseline
   *   2  reach  — +50% duration and +15% speed, so it crosses real distance
   *   3  dodge  — i-frames on the opening of the slide, making it defensive
   *
   * Rank 1 is priced low on purpose; the later ranks are where the cost is.
   */
  { id: 'slide_mastery', zone: 'legs', name: 'SLIDE MASTERY', color: '#A0EFE7', mastery: true, maxLv: 3, cost: 80, mult: 2.2,
    desc: () => 'Rank 1 unlocks the slide; rank 2 makes it 50% longer and 15% faster; rank 3 makes its first 24 frames invulnerable',
    apply: (r, l) => {
      r.slideRank = l;
      r.slideDurMult = l >= 2 ? 1.5 : 1;
      r.slideSpeedBonus = l >= 2 ? 1.15 : 1;
      r.slideIframes = l >= 3 ? 24 : 0;
    } },
  /**
   * CLIFF EDGE MASTERY — how far below a ledge you can still claw back up.
   *
   * At rank 0 the ledge is nearly absolute: walk off it and you have walked off
   * it. That is the honest default the owner asked for, "similar to the
   * almost-but-not-quite tolerance for incoming bullet hurt box detection" —
   * the edge is where it looks like it is.
   *
   * The recovery the game USED to give for free is now the reward. Each rank
   * buys depth, and ranks 1-3 make the save visible: you stick to the wall for
   * a quarter second before hauling yourself up, so a rescue reads as a rescue
   * rather than as the floor twitching. Rank 3 restores the old full player
   * height, plus that pause.
   */
  { id: 'cliff_mastery', zone: 'legs', name: 'CLIFF EDGE MASTERY', color: '#5CADD5', mastery: true, maxLv: 3, cost: 110, mult: 2.0,
    desc: () => 'Catches a ledge you fall past, from a third of a body below per level',
    apply: (r, l) => {
      r.cliffRank = l;
      r.cliffGrab = FEEL.cliffGrabDepth[l];
    } },
  /**
   * OFFENSIVE MASTERY — how much of the offensive row you are allowed to use.
   *
   * A new save carries the sidearm and nothing else, in a single welded
   * position. That is the honest floor: every special weapon in the game is
   * still earned from a boss, still levels, still shows up on cards, and simply
   * has nowhere to go until this is bought. The ladder gives back one
   * restriction at a time — a slot, then the right to run both at once, then
   * the sidearm's own position.
   *
   * Rank 2 is the one that looks smallest and is not: your thumb can only aim
   * one offensive weapon at a time either way, but at rank 1 switching to the
   * special SILENCES the sidearm, and at rank 2 it does not.
   *
   * RANK 1 IS DELIBERATELY VERY CHEAP on both mastery ladders — cheaper than
   * anything else in the Hub. Without it a player earns weapons they physically
   * cannot use, and an upgrade that gates the whole rest of the arsenal must not
   * also be a grind. The steep multiplier puts the cost back in ranks 2 and 3,
   * where you are buying convenience rather than access.
   */
  { id: 'offensive_mastery', zone: 'arms', name: 'OFFENSIVE MASTERY', color: '#E11416', mastery: true, maxLv: 3, cost: 25, mult: 3.4,
    desc: () => 'Rank 1 opens an offensive slot (it or the side arm); rank 2 runs both at once; rank 3 frees the side arm slot too',
    apply: (r, l) => { r.offRank = l; } },
  /**
   * DEFENSIVE MASTERY — the same ladder without a sidearm to work around.
   *
   * Rank 0 means no defensive row at all, so a defensive weapon dropped by a
   * boss unlocks and benches. That is deliberate: defensive weapons cost no
   * thumb, so being handed two of them for free would make the class strictly
   * additive, which is the thing the slot cap exists to prevent.
   */
  { id: 'defensive_mastery', zone: 'core', name: 'DEFENSIVE MASTERY', color: '#A0EFE7', mastery: true, maxLv: 3, cost: 25, mult: 3.4,
    desc: () => 'Rank 1 opens a defensive slot; rank 2 adds a second, one running at a time; rank 3 runs both at once',
    apply: (r, l) => { r.defRank = l; } },
];

export const upgradeLevel = (save, id) => save.upgrades[id] || 0;

/**
 * THE LAB'S BODY ZONES (owner, 1 Dec 2026): each label on the robot opens the
 * upgrades whose `zone` it names, cheapest first. OTHER holds the ones with no
 * zone. `y` is where the zone's pointer line leaves the robot picture, as a
 * share of its height (the CPU, CORE, WIRING and JOINTS lines of the owner's
 * picture); the colour is that line's.
 */
export const ZONES = [
  { id: 'head', name: 'HEAD', y: 0.098, colour: '#E04848' },
  { id: 'core', name: 'CORE', y: 0.413, colour: '#A8B0BC' },
  { id: 'arms', name: 'ARMS', y: 0.539, colour: '#E04848' },
  { id: 'legs', name: 'LEGS', y: 0.81, colour: '#F5D328' },
  { id: null, name: 'OTHER', y: null, colour: '#5CADD5' },
];
export const upgradesIn = (zone) =>
  UPGRADES.filter((u) => (u.zone ?? null) === zone.id).sort((a, b) => a.cost - b.cost);
export const upgradeCost = (u, lv) => Math.round(u.cost * Math.pow(u.mult, lv));

export function applyUpgrades(save, run) {
  for (const u of UPGRADES) u.apply(run, upgradeLevel(save, u.id));
}

/**
 * Score -> Chips at the end of a run, itemised so the results screen can show
 * the player where each Chip came from.
 *
 * Score converting at all is what lets meta progression start before the first
 * boss ever falls: a run that ends badly still buys something, so the Hub is
 * never gated behind a win.
 */
const CHIPS_PER_SCORE = 50;   // score needed for one Chip
const CHIPS_PER_BOSS = 40;

export function chipsBreakdown(score, bossCount, mult = 1) {
  const fromScore = Math.floor(score / CHIPS_PER_SCORE);
  const fromBosses = bossCount * CHIPS_PER_BOSS;
  return {
    fromScore, fromBosses, mult,
    total: Math.round((fromScore + fromBosses) * mult),
  };
}
