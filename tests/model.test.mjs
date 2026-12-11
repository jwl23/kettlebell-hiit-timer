// Run with: node tests/model.test.mjs
import assert from 'node:assert/strict';
import { WORKOUTS, EXERCISES, buildCircuitWorkout, sanitizeCircuit } from '../js/workouts.js';
import { normalizeWorkout, positionAt, summarize } from '../js/model.js';
import { Player } from '../js/player.js';
import { sanitizeType, headFontCss, TYPE_DEFAULTS } from '../js/type.js';

// Every workout you define must load without errors.
for (const w of WORKOUTS) normalizeWorkout(w);

// Every library exercise builds a valid 60-second set.
for (const id of Object.keys(EXERCISES)) {
  const others = Object.keys(EXERCISES).filter((x) => x !== id).slice(0, 3);
  const cw = normalizeWorkout(buildCircuitWorkout({ exercises: [id, ...others], longRestSeconds: 60 }));
  assert.equal(cw.blocks[0].workSeconds, 40);
  assert.equal(cw.blocks[0].restSeconds, 20);
}

// A custom circuit plays in the chosen order with the chosen long rest.
const C = normalizeWorkout(buildCircuitWorkout({ exercises: ['rdls', 'halos', 'kb_pullovers', 'swings'], longRestSeconds: 90 }));
assert.equal(C.roundSeconds, 4 * 60 + 90);
assert.deepEqual(C.blocks.map((b) => b.set), ['RDLs', 'Halos', 'KB pullovers', 'Swings', 'Rest']);
assert.equal(positionAt(C, 10).name, 'RDLs');
assert.equal(positionAt(C, 75).name, 'Halo, left');
assert.equal(positionAt(C, 95).name, 'Halo, right');
assert.equal(positionAt(C, 10 + 240).type, 'longRest');
assert.equal(positionAt(C, 10 + 330).round, 2);

// Bad saved data falls back to the default circuit.
assert.deepEqual(sanitizeCircuit({ exercises: ['swings', 'swings', 'rdls', 'halos'] }).exercises, ['halos', 'curls_overheads', 'swings', 'thrusters']);
assert.deepEqual(sanitizeCircuit(null).longRestSeconds, 120);
assert.equal(sanitizeCircuit({ exercises: ['rdls', 'halos', 'swings', 'thrusters'], longRestSeconds: 45 }).longRestSeconds, 120);

// The logic tests use a fixed copy of the original routine, so editing
// workouts.js never breaks them.
const upper = { set: 'Upper', segments: [
  { name: 'Halo, clockwise', seconds: 10, type: 'work' },
  { name: 'Halo, counterclockwise', seconds: 10, type: 'work' },
  { name: 'Curls/overheads', seconds: 20, type: 'work' },
  { name: 'Rest', seconds: 20, type: 'rest' }] };
const fullBody = { set: 'Full Body', segments: [
  { name: 'Swings', seconds: 20, type: 'work' },
  { name: 'Thrusters, left', seconds: 10, type: 'work' },
  { name: 'Thrusters, right', seconds: 10, type: 'work' },
  { name: 'Rest', seconds: 20, type: 'rest' }] };
const W = normalizeWorkout({
  name: 'Fixture', getReadySeconds: 10, repeat: true,
  blocks: { upper, fullBody, longRest: { set: 'Rest', segments: [{ name: 'Rest', seconds: 120, type: 'longRest' }] } },
  sequence: ['upper', 'fullBody', 'upper', 'fullBody', 'longRest'],
});
const at = (t) => positionAt(W, t);

assert.equal(W.roundSeconds, 360);
assert.equal(W.strip.length, 6);
assert.deepEqual(W.strip.map((c) => c.kind), ['work', 'work', 'work', 'work', 'rest', 'rest']);

assert.equal(at(0).type, 'getready');
assert.equal(at(0).next.name, 'Halo, clockwise');
assert.equal(at(10).name, 'Halo, clockwise');
assert.equal(at(25).name, 'Halo, counterclockwise');
assert.equal(at(55).type, 'rest');
assert.equal(at(55).next.name, 'Swings');
assert.equal(at(70).name, 'Swings');
assert.equal(at(70).minute, 2);
assert.equal(at(70).set, 'Full Body');
assert.equal(at(250).type, 'longRest');
assert.equal(at(250).minute, 5);
assert.equal(at(369).minute, 6);
assert.equal(at(369).next.name, 'Halo, clockwise');
assert.equal(at(370).round, 2);
assert.equal(at(370).minute, 1);
assert.equal(at(370).name, 'Halo, clockwise');

// Brief / design example: three full rounds
const s = summarize(W, 10 + 3 * 360);
assert.equal(s.fullRounds, 3);
assert.equal(s.sets, 12);
assert.equal(s.workSeconds, 480);
assert.equal(s.stoppedIn, null);

const s2 = summarize(W, 10 + 360 + 35); // round 2, minute 1, mid-curls
assert.equal(s2.fullRounds, 1);
assert.equal(s2.sets, 4);
assert.equal(s2.workSeconds, 160 + 35);

// The flat "blocks array" shape from the brief works too
const flat = normalizeWorkout({
  name: 'Flat', getReadySeconds: 5, repeat: false,
  blocks: [{ set: 'A', segments: [{ name: 'Press', seconds: 30, type: 'work' }, { name: 'Rest', seconds: 30, type: 'rest' }] }],
});
assert.equal(positionAt(flat, 6).name, 'Press');
assert.equal(positionAt(flat, 65).done, true);
assert.throws(() => normalizeWorkout({ name: 'Bad', blocks: {}, sequence: ['nope'] }), /unknown block/);

// Player keeps time from the clock and excludes paused time
let now = 0;
const p = new Player(W, { speed: 10, now: () => now });
p.start();
now = 1000; assert.equal(p.elapsed(), 10);
p.pause(); now = 60000; assert.equal(p.elapsed(), 10);
p.resume(); now = 61000; assert.equal(p.elapsed(), 20);

// Saved font settings: unknown fonts fall back, sizes clamp to 80–140%.
assert.deepEqual(sanitizeType(null), TYPE_DEFAULTS);
assert.deepEqual(sanitizeType({ textFont: 'comic-sans', headFont: 'nope', textSize: 300, headSize: 10 }),
  { textFont: 'lato', headFont: 'fell-french-canon', textSize: 140, headSize: 80 });
assert.match(headFontCss({ textFont: 'figtree', headFont: 'match-text' }), /Figtree/);

console.log('model tests passed');
