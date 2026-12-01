/**
 * THE DESIGN SYSTEM'S NUMBERS MATCH THE GAME.
 *
 * design/design-system/ is the copy of the MEGA DASH design system that Claude
 * Design reads before drawing. Its colours, sizes and timings are written by
 * tools/design-system.mjs from the game's own code; if a boss's colour or a size
 * changes and nobody reruns it, the page quietly tells the artist something the
 * game no longer does. This fails instead, naming the files to rebuild.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stale } from '../tools/design-system.mjs';

test('the design system copy matches the code (npm run design:system)', () => {
  assert.deepEqual(stale(), [], 'out of date: run npm run design:system, then publish design/design-system/ to Claude');
});

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('every menu ink in inks.json is still used by the file it names', () => {
  for (const k of JSON.parse(readFileSync('design/design-system/inks.json', 'utf8')).inks) {
    const src = readFileSync(k.file, 'utf8').toLowerCase();
    assert.ok(src.includes(k.value.slice(1).toLowerCase()), `${k.name} ${k.value}: ${k.file} no longer uses it`);
  }
});

test('the parts bundle sets window.MegaDash1201 with every part', () => {
  const React = { createElement() {}, Fragment: {}, useState() {}, useEffect() {}, useRef() {}, useMemo() {}, useCallback() {} };
  const ctx = { window: { React } };
  vm.runInNewContext(readFileSync('design/design-system/components/bundle.js', 'utf8'), ctx);
  const names = readFileSync('design/design-system/parts/index.js', 'utf8').match(/export \{[^}]+\}/g)
    .flatMap((e) => e.slice(8, -1).split(',').map((x) => x.trim()));
  for (const n of names) assert.ok(ctx.MegaDash1201?.[n], `the bundle has no ${n}`);
});
