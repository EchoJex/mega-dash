/** The movement stick: which direction a thumb is on. Behaviour only, never its size. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stickPart, STICK_DIRS } from '../src/systems/stick.js';

test('the stick reads five directions left to right, and the dot at its centre', () => {
  const at = (deg) => stickPart(40 * Math.cos(deg * Math.PI / 180), 40 * Math.sin(deg * Math.PI / 180), 10);
  assert.deepEqual([170, 126, 90, 54, 10].map(at), [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => STICK_DIRS[i].glyph), ['◀', '◸', '▲', '◹', '▶']);
  assert.equal(stickPart(3, 4, 10), 'dot');
  assert.equal(stickPart(-30, -8, 10), 0, 'below the centre on the left is still left');
  assert.equal(stickPart(30, -8, 10), 4, 'and on the right, right');
  assert.equal(STICK_DIRS[2].dir, 0, 'straight up stands still');
});
