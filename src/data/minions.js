/**
 * MINIONS — the two ordinary enemy archetypes.
 *
 * Bosses are events; minions are weather. There are deliberately only two, one
 * per plane of movement, because the interesting variable in this game is the
 * difficulty RAMP and the boss fight — not enemy variety. More archetypes can
 * land later without changing anything here.
 *
 * PALETTE: the same rule as bosses — primary, secondary and the shared
 * near-black outline are the minion's identity, drawn as exactly those three
 * by the placeholder, and the base of any 16-bit ramps real art builds (up to
 * 15 colours, see CLAUDE.md) — but otherwise UNRELATED to the boss palette. The 17 boss
 * primaries are perceptually spaced against each other; minions are not part of
 * that set and carry no constraint against it. Pick whatever colour suits the
 * minion as it develops.
 *
 * Collision box is the whole rectangle here. Unlike the player there is no
 * sprite-vs-hitbox split, because a minion never changes silhouette.
 */

export const MINIONS = [
  {
    id: 'spiglet', name: 'SPIGLET', kind: 'ground',
    primary: '#7B8C52', secondary: '#313121', outline: '#080810',
    swap: 'secondary',    // its most common colour; see minionFor
    w: 14, h: 14,
    hp: 3,
    speed: 0.45,
    // Walks its span and turns at the edge rather than marching into a pit.
    // A minion that suicides into a hole is free score and teaches nothing.
    turnsAtLedge: true,
  },
  {
    id: 'pixie', name: 'PIXIE', kind: 'air',
    primary: '#31948C', secondary: '#103131', outline: '#080810',
    swap: 'primary',      // the placeholder's body fill is most of it
    w: 12, h: 12,
    hp: 2,
    speed: 0.72,          // drifts leftward faster than the player walks right
    trackStrength: 0.02,  // how hard it corrects toward the player's altitude
    trackMax: 0.5,        // ...and the cap, so it arcs instead of snapping
    // The no-fly band (owner, bug of build 1292): it never settles between these heights, in
    // pixels up from his standing shot line. null turns it off. See `laneTarget` in systems/minions.js.
    noFlyMin: 4, noFlyMax: 18,
    bobAmp: 0.35,
    bobRate: 0.08,
  },
  {
    // The owner's ask (10 Nov 2026): "create a new flying minion [Gunner] ... movement will be
    // average horizontal, slow vertical, moving for 3s then stopping briefly." It heads for
    // the player along both axes, so it is a flier you have to deal with, not one that passes.
    // Every number but the 3 s is a placeholder: "average" is between the Pixie and the
    // player's walk, and "briefly" is half a second.
    id: 'gunner', name: 'GUNNER', kind: 'air', move: 'stopGo',
    primary: '#31948C', secondary: '#4A526B', outline: '#080810',
    swap: 'primary',
    w: 12, h: 12,
    hp: 3,
    speed: 1.0,           // along, toward the player
    climb: 0.3,           // up or down, toward the player's height
    noFlyMin: 4, noFlyMax: 18,   // the no-fly band, as the Pixie's
    moveFrames: 180,      // "moving for 3s"
    stopFrames: 30,       // "then stopping briefly"
    turnWide: 48,         // how far past the player it flies before coming about: the wide U-turn
    // The owner's pick (10 Nov 2026): "gunner should fire a small 3 round burst every 3 pause
    // cycles", and by their answer the three go "ahead, fanned out": one flat, one a little up,
    // one a little down, all at once, the way it faces. Every number here is a placeholder.
    burstEvery: 3,        // it fires on every third stop
    burstAt: 10,          // steps into that stop, so the stop itself is the warning
    burstFan: 0.3,        // how far up and down the outer two lean, as a slope
    shotSpeed: 1.8,
    shotRadius: 2,
    // "for fire slice, make the red eye black": the drawing's lens colour, per area.
    eye: { blaze: '#080810' },
  },
];

/**
 * EVERY SLICE HAS ITS OWN COPY OF EACH MINION — the Fire Spiglet, the Water
 * Pixie — by the owner's roster field (26 Oct 2026). A copy is the same
 * creature with its most common colour (`swap`) turned into that boss's
 * primary. Typeless keeps the originals as they are.
 *
 * The id is `<minion>_<boss>`, which is also the name of its sheet:
 * `npm run sprites:build` bakes one per boss from the original's drawing.
 */
const copies = new Map();
export function minionFor(def, boss) {
  if (!boss || boss.element === 'Typeless') return def;
  const id = `${def.id}_${boss.id}`;
  if (!copies.has(id)) {
    copies.set(id, {
      ...def, id, slice: boss.id,
      name: `${boss.element.toUpperCase()} ${def.name}`,
      [def.swap]: boss.primary,
    });
  }
  return copies.get(id);
}

/**
 * Elites reuse their base palette but swap the outline for UI gold. The
 * silhouette is already bigger; the rim is what makes "this one is dangerous"
 * legible at a glance against a dark background, and it costs no fourth colour
 * on the sprite itself.
 */
export const ELITE_OUTLINE = '#F7D629';
