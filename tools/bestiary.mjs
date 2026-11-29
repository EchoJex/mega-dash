/**
 * THE BESTIARY'S SPAWN WEIGHTS, read out of design/TRACKER.md (owner, build 1263):
 * "individual weights should be applied to the bestiary, with a default of 1.0
 * each". Each `bad minion · <Slice> <Minion>` entry ends with a sentence like
 * "Weight 1.0." `npm run sync` writes them to src/data/minion-weights.json, which
 * the game reads; tests/data.test.js fails while the two disagree.
 */
import { parse, fieldsOf } from '../docs/tracker-md.js';
import { BOSSES } from '../src/data/bosses.js';

export function weightsFromTracker(text) {
  const best = parse(text).sections.find((s) => s.title === 'BESTIARY');
  if (!best) throw new Error('TRACKER.md has no "# BESTIARY" section');
  const out = {};
  for (const item of best.items) {
    for (const f of item.title ? fieldsOf(item) : []) {
      const m = /^bad minion · (\w+) (\w+)$/.exec(f.label || '');
      if (!m) continue;
      const boss = BOSSES.find((b) => b.element === m[1]);
      const w = /\bWeight (\d+(?:\.\d+)?)\b/i.exec(f.text);
      if (!boss || !w) throw new Error(`BESTIARY: "${f.label}" needs a known slice and a "Weight 1.0." sentence`);
      (out[boss.id] ||= {})[m[2].toLowerCase()] = Number(w[1]);
    }
  }
  return out;
}
