/**
 * EVERY COLOUR IS AN EXACT SNES COLOUR (owner, 1 Dec 2026; the SNES colours
 * handoff in design/handoffs/). This fails when a colour written anywhere the
 * game, the sprite build or the design system reads it is off the 32-level grid,
 * or a sprite declares more than 15 colours.
 *
 * Not checked yet: the drawn rooms (src/systems/arena-art/, area-art/). They are
 * audited, not changed, until the owner picks redraws; once one is redrawn, its
 * renders join this file (15 colours plus see-through per 8 x 8 tile, at most 8
 * palettes a room).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { snesSnap, onGrid } from '../src/systems/snes.js';
import { parse } from '../docs/sprite-fmt.js';

const R = new URL('..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// Two pairs that would merge into one colour when snapped: left as they are
// until the owner picks (handoff request 2). Delete a pair once it is picked.
const PENDING = new Set(['#2A323C', '#2A2E3A', '#080D20', '#0C101E']);

const offGrid = (text) => [...text.matchAll(/(?:#|0x)([0-9A-Fa-f]{6})\b/g)]
  .map((m) => '#' + m[1].toUpperCase())
  .filter((h) => !onGrid(h) && !PENDING.has(h));

test('the snap: 32 levels a channel, by bit replication, never more than 4 off', () => {
  assert.equal(snesSnap('#FFFFFF'), '#FFFFFF');
  assert.equal(snesSnap('#000000'), '#000000');
  assert.equal(snesSnap('#0A0A12'), '#080810');
  for (let v = 0; v < 256; v++) {
    const s = parseInt(snesSnap('#' + v.toString(16).padStart(2, '0').repeat(3)).slice(1, 3), 16);
    assert.ok(Math.abs(s - v) <= 4, `${v} moved to ${s}`);
    assert.equal(s, (s >> 3) * 8 + (s >> 5), `${s} is not a replicated 5-bit level`);
  }
});

test("every colour in the game's code is on the grid (rooms aside)", () => {
  for (const f of walk(join(R, 'src')).filter((p) => /\.(js|json)$/.test(p) && !/arena-art|area-art/.test(p))) {
    assert.deepEqual(offGrid(readFileSync(f, 'utf8')), [], f.slice(R.length));
  }
});

test('every sprite colour is on the grid, and no sprite has more than 15', () => {
  for (const f of walk(join(R, 'design/sprites')).filter((p) => p.endsWith('.sprite'))) {
    const pal = parse(readFileSync(f, 'utf8')).palette || [];
    assert.ok(pal.length <= 15, `${f.slice(R.length)} declares ${pal.length} colours`);
    assert.deepEqual(offGrid(pal.map((p) => p.hex).join(' ')), [], f.slice(R.length));
  }
  // The colours a three-colour sprite is drawn in: the bosses' and the sprite build's own.
  for (const f of ['design/boss-data.json', 'tools/sprites-build.mjs']) {
    assert.deepEqual(offGrid(readFileSync(join(R, f), 'utf8')), [], f);
  }
});

test("every colour in the design system's numbers is on the grid", () => {
  const { color } = JSON.parse(readFileSync(join(R, 'design/design-system/tokens.json'), 'utf8'));
  assert.deepEqual(offGrid(color.tokens.map((t) => t.value).join(' ')), []);
});
