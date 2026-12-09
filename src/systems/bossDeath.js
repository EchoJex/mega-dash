/**
 * BOSS DEATH — the generic one, and the hook for a weakness death.
 *
 * THE OWNER'S RULE (bug, build 1210): every boss death is either GENERIC or a
 * WEAKNESS DEATH — the one his tracker `boss notes` describe for when his
 * weakness lands the killing blow. The four element deaths that played
 * "whatever killed him" (Fire burning down, Water draining, Electric
 * overloading, Fighting's knockout) went with that rule. A weakness death is
 * added here the day its boss's notes are built.
 *
 * THE GENERIC DEATH: his idle picture flashes white and his primary colour,
 * then fades out. No debris. A boss with a drawn sheet (Strike Man) flashes
 * his own idle sprite — GameScene draws that, using `look(d)` below; every
 * other boss is still a rectangle, so it is drawn here.
 *
 * The bookkeeping in GameScene.killBoss (the unlock, the drops) lands on the
 * frame he dies, so a death can never strand a run. The door out, the
 * post-fight track and the wheel wait until this has finished playing.
 */

import { hexNum } from './assets.js';
import { snesLevel } from './snes.js';
import { clipOf, cellAt, hasClip } from './frame-data.js';

/** How long a death plays, in fixed steps. */
const DEATH_FRAMES = 100;
/** He holds full strength this long, then fades over the rest. */
const HOLD = 50;
/** Steps per flash colour. */
const FLASH = 4;

/**
 * WEAKNESS DEATHS, per boss and per element that landed the killing blow
 * (Burn and Poisoned ticks included). Only the Grass boss has any so far.
 *
 *  ash    (Grass, Fire) "if off the ground return to ground level, then fall
 *         to his knees and otherwise limp. Frame by frame slowly fade all
 *         colors on the boss to ash grey, then blow away like grey cherry
 *         blossom petals."
 *  leaves (Grass, Poison) "...fall to his knees and otherwise limp. Frame by
 *         frame slowly fade all greens on the boss to dry brown, then
 *         anything that was originally green gets blown off like rustling
 *         leaves in the fall, leaving a very thin, tree trunk like silhouette
 *         that blends in well with the background."
 *
 * ON HIS DRAWN SHEET (9 Dec 2026): one picture of him on his knees (his sheet's
 * `kneel`, or his hunched `aim` pose until Claude Design draws it) is turned,
 * once, into FADE_STEPS pictures that step its colours toward ash grey or dry
 * brown, the SNES way (a palette changed a step at a time, each colour keeping
 * its own light and dark), then BLOW_STEPS pictures that take him away a few
 * pixels at a time from the top: all of him for ash, only what was green for
 * leaves. `bakeDeath` makes them; GameScene shows one a step. A boss with no
 * sheet is drawn in plain shapes over his box. Its times count from the step he
 * is back on the floor.
 */
const WEAKNESS_DEATH = { thorn: { Fire: 'ash', Poison: 'leaves' } };
const WEAK = { kneel: 20, fadeAt: 30, fadeLen: 80, blowAt: 120, blowLen: 60, after: 210, petals: 32 };
const ASH = 0x9C9C9C, DRY = 0x8C5A29;
export const FADE_STEPS = 8, BLOW_STEPS = 10;
/** How many pictures `bakeDeath` makes: him unfaded, each fade step, each blow step. */
export const DEATH_CELLS = 1 + FADE_STEPS + BLOW_STEPS;

export function makeDeath(b, element = null, floorY = null) {
  const kind = WEAKNESS_DEATH[b.id]?.[element] || 'generic';
  return {
    id: b.id, kind,
    x: b.x, y: b.y, w: b.w, h: b.h, facing: b.facing ?? -1,
    primary: hexNum(b.primary), secondary: hexNum(b.secondary),
    outline: hexNum(b.outline || '#080810'),
    floorY: floorY ?? b.y + b.h, vy: 0, kneel: 0, bits: [], down: null,
    // A weakness death's length is set when he lands (`down`); until then a cap.
    t: 0, max: kind === 'generic' ? DEATH_FRAMES : 600,
  };
}

/** How far a weakness death has faded and blown away, each 0 to 1. */
export function phase(d) {
  const rel = d.down == null ? -1 : d.t - d.down;
  const at = (from, len) => Math.max(0, Math.min(1, (rel - from) / len));
  return { fade: at(WEAK.fadeAt, WEAK.fadeLen), blow: at(WEAK.blowAt, WEAK.blowLen) };
}

/** Which of `bakeDeath`'s pictures shows this step. */
export function deathCell(d) {
  const { fade, blow } = phase(d);
  return blow > 0 ? FADE_STEPS + Math.ceil(blow * BLOW_STEPS) : Math.floor(fade * FADE_STEPS);
}

/** His picture on his knees: his sheet's `kneel`, or his hunched `aim` pose until that is drawn. */
export function kneelCell(sheet) {
  const c = hasClip(sheet, 'kneel') ? cellAt(clipOf(sheet, 'kneel'), 0) : -1;
  return c >= 0 ? c : cellAt(clipOf(sheet, 'aim'), 0);
}

/** What is left of him fades into the room over the last 40 steps. */
export const bodyAlpha = (d) => (d.t > d.max - 40 ? Math.max(0, (d.max - d.t) / 40) : 1);

/** Advance one death. Returns false once it is finished and can be dropped. */
export function stepDeath(d) {
  if (!d) return false;
  d.t++;
  if (d.kind !== 'generic') {
    // Back down to the ground first, then onto his knees.
    if (d.y + d.h < d.floorY) {
      d.vy += 0.3;
      d.y = Math.min(d.floorY - d.h, d.y + d.vy);
    } else {
      if (d.down == null) { d.down = d.t; d.max = d.t + WEAK.after; }
      if (d.kneel < 1) d.kneel = Math.min(1, d.kneel + 1 / WEAK.kneel);
    }
    if (d.down != null && d.t === d.down + WEAK.blowAt) {
      // The wind takes him: petals (Fire) or leaves (Poison), from all over him.
      for (let i = 0; i < WEAK.petals; i++) {
        d.bits.push({
          // From the top half of him, so they clear the brambles in front.
          x: (i * 37 % 100) / 100 * d.w, y: d.h * 0.3 + (i * 61 % 100) / 100 * d.h * 0.35,
          vx: 0.5 + (i * 13 % 10) / 10, vy: -0.35 - (i * 7 % 10) / 12, ph: i,
          delay: i % 24,
        });
      }
    }
    for (const bit of d.bits) {
      if (d.t < d.down + WEAK.blowAt + bit.delay) continue;
      bit.x += bit.vx; bit.y += bit.vy + Math.sin((d.t + bit.ph * 9) * 0.15) * 0.4;
    }
  }
  return d.t < d.max;
}

/** Mix two 0xRRGGBB colours, `k` of the way from a to b. */
const mix = (a, b, k) => {
  const ch = (s) => snesLevel(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** This step's flash colour and how solid he still is. */
export function look(d) {
  return {
    fill: Math.floor(d.t / FLASH) % 2 === 0 ? 0xFFFFFF : d.primary,
    alpha: d.t < HOLD ? 1 : Math.max(0, 1 - (d.t - HOLD) / (d.max - HOLD)),
  };
}

/**
 * Draw a rectangle boss's death. `sx`/`sy` convert world to screen, shake
 * included, as every other draw path in GameScene does. `bodyDrawn`: his sheet
 * already drew him, so only the petals or leaves are drawn here.
 */
export function drawDeath(g, sx, d, sy = (v) => v, bodyDrawn = false) {
  if (!d) return;
  if (d.kind === 'generic') {
    const { fill, alpha } = look(d);
    g.fillStyle(fill, alpha);
    g.fillRect(sx(d.x), sy(d.y), d.w, d.h);
    return;
  }
  const { fade, blow } = phase(d);
  const ash = d.kind === 'ash';
  if (!bodyDrawn) drawBox(g, sx, d, sy, fade, blow, ash);
  for (const bit of d.bits) {
    if (d.t < d.down + WEAK.blowAt + bit.delay) continue;
    const bx = sx(d.x) + bit.x, by = sy(d.y) + bit.y;
    if (ash) {
      // Grey cherry-blossom petals: a pale grey and a darker one.
      g.fillStyle(bit.ph % 3 ? 0xDEDEDE : 0xA5A5A5, 1 - blow * 0.6);
      g.fillRect(Math.round(bx), Math.round(by), 3, 2);
    } else {
      // Autumn leaves: dry browns and an orange.
      g.fillStyle([0x8C5A29, 0xAD7B39, 0xC66329][bit.ph % 3], 1 - blow * 0.6);
      g.fillRect(Math.round(bx), Math.round(by), 3, 3);
    }
  }
}

/** A boss with no sheet: his weakness death in plain shapes over his box. */
function drawBox(g, sx, d, sy, fade, blow, ash) {
  // Ash: every colour to grey. Leaves: only the greens (his primary) to brown.
  const prim = mix(d.primary, ash ? ASH : DRY, fade);
  const sec = ash ? mix(d.secondary, ASH, fade) : d.secondary;
  // On his knees: shorter, a little wider, slumped to one side.
  const h = Math.round(d.h * (1 - 0.3 * d.kneel)), w = Math.round(d.w * (1 + 0.1 * d.kneel));
  const x = sx(d.x) + Math.round((d.w - w) / 2), y = sy(d.y + d.h) - h;
  if (ash) {
    // The body thins out as the petals leave it.
    const a = 1 - blow;
    if (a > 0) {
      g.fillStyle(d.outline, a); g.fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle(prim, a); g.fillRect(x, y, w, h);
      g.fillStyle(sec, a); g.fillRect(x, y, w, Math.max(2, Math.round(h * 0.28)));
    }
  } else {
    // The green blows away and leaves a thin trunk in his secondary brown,
    // which fades into the room over the last stretch.
    const trunkW = Math.max(3, Math.round(w * (1 - 0.75 * blow)));
    const tx = x + Math.round((w - trunkW) / 2), a = bodyAlpha(d);
    g.fillStyle(d.outline, a); g.fillRect(tx - 1, y - 1, trunkW + 2, h + 2);
    g.fillStyle(blow > 0 ? sec : prim, a); g.fillRect(tx, y, trunkW, h);
    if (blow < 1 && blow > 0) { g.fillStyle(prim, 1 - blow); g.fillRect(x, y, w, Math.round(h * 0.6)); }
    if (!blow) { g.fillStyle(sec, a); g.fillRect(x, y, w, Math.max(2, Math.round(h * 0.28))); }
  }
}

const OUTLINE_RGB = 0x080810;
const luma = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
/** Green: his leaves and vines (green the strongest of the three). */
const isGreen = (r, g, b) => g > r && g > b;

/**
 * His weakness death, made once from one picture of him (`px`, RGBA, `w` x `h`).
 * Returns DEATH_CELLS pictures: him as drawn, then FADE_STEPS that step each
 * colour toward its own shade of ash grey (`ash`: every colour but the outline)
 * or dry brown (`leaves`: the greens only), then BLOW_STEPS that each take a
 * few more of those pixels away, top first, in a fixed scatter. For leaves an
 * outline pixel goes once nothing it outlined is left, so what stays is a thin
 * trunk with clean edges. Every colour lands on the SNES grid.
 */
export function bakeDeath(px, w, h, kind) {
  const ash = kind === 'ash';
  const base = ash ? ASH : DRY;
  const bl = luma(base >> 16, (base >> 8) & 255, base & 255);
  const n = w * h, out = [new Uint8ClampedArray(px)];
  const changes = new Array(n).fill(false);
  for (let i = 0; i < n; i++) {
    const o = i * 4, rgb = (px[o] << 16) | (px[o + 1] << 8) | px[o + 2];
    if (!px[o + 3] || rgb === OUTLINE_RGB) continue;
    changes[i] = ash || isGreen(px[o], px[o + 1], px[o + 2]);
  }
  // Each changing colour's target: the base colour at that colour's own lightness.
  const target = (o) => {
    const k = luma(px[o], px[o + 1], px[o + 2]) / bl;
    return [base >> 16, (base >> 8) & 255, base & 255].map((c) => Math.min(255, c * k));
  };
  for (let s = 1; s <= FADE_STEPS; s++) {
    const f = new Uint8ClampedArray(px), k = s / FADE_STEPS;
    for (let i = 0; i < n; i++) {
      if (!changes[i]) continue;
      const o = i * 4, t = target(o);
      for (let c = 0; c < 3; c++) f[o + c] = snesLevel(px[o + c] + (t[c] - px[o + c]) * k);
    }
    out.push(f);
  }
  // Who blows away, in order: everything that shows (ash) or what was green (leaves).
  const hash = (i) => ((((i % w) * 73856093) ^ (Math.floor(i / w) * 19349663)) >>> 0) % 1000 / 1000;
  const goes = [];
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] && (ash || changes[i])) goes.push(i);
  goes.sort((a, b) => (hash(a) * 0.6 + Math.floor(a / w) / h * 0.4) - (hash(b) * 0.6 + Math.floor(b / w) / h * 0.4));
  const last = out[FADE_STEPS];
  for (let s = 1; s <= BLOW_STEPS; s++) {
    const f = new Uint8ClampedArray(last);
    for (const i of goes.slice(0, Math.ceil(goes.length * s / BLOW_STEPS))) f[i * 4 + 3] = 0;
    if (!ash) {
      // An outline pixel stays only beside something it still outlines.
      const ink = (x, y) => x >= 0 && y >= 0 && x < w && y < h && f[(y * w + x) * 4 + 3]
        && ((f[(y * w + x) * 4] << 16) | (f[(y * w + x) * 4 + 1] << 8) | f[(y * w + x) * 4 + 2]) !== OUTLINE_RGB;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        if (!f[o + 3] || ((f[o] << 16) | (f[o + 1] << 8) | f[o + 2]) !== OUTLINE_RGB) continue;
        const x = i % w, y = Math.floor(i / w);
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && ink(x + dx, y + dy)) { near = true; break; }
        if (!near) f[o + 3] = 0;
      }
    }
    out.push(f);
  }
  return out;
}
