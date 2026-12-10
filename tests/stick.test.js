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

// THUMB ROCKING (owner, bug of build 1292): Jump and Shoot touch; on the 8 px seam a thumb holds both.
test('a thumb on the seam between Jump and Shoot holds both', async () => {
  const { padsAt } = await import('../src/systems/stick.js');
  const jump = { x: 300, y: 199, w: 60, h: 25 }, fire = { x: 360, y: 199, w: 60, h: 25 };
  const within = (b, v) => v.x >= b.x - 10 && v.x <= b.x + b.w + 10 && v.y >= b.y - 34;
  const at = (x, y = 210) => padsAt(jump, fire, { x, y }, within).join('+');
  assert.equal(at(320), 'jump');
  assert.equal(at(355), 'jump');
  assert.equal(at(356), 'jump+fire', 'the seam starts 4 px before Shoot');
  assert.equal(at(363), 'jump+fire', 'and ends 4 px into it');
  assert.equal(at(364), 'fire');
  assert.equal(at(400), 'fire');
  assert.equal(at(330, 120), '', 'a thumb well above the pads holds nothing');
});
