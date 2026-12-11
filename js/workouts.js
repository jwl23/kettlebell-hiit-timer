// ─────────────────────────────────────────────────────────────
// Exercise library and workout definitions — this is the file to edit.
//
// The app's main workout is a circuit of 4 exercises picked on the
// Edit Workout screen from EXERCISES below. Each exercise is one set:
// 40 seconds of work, then 20 seconds of rest. After the 4 sets comes a
// long rest (1–2 minutes), then the circuit repeats.
//
// Exercise fields:
//   name     what the big screen shows                      (required)
//   set      label for the chip and lists                   (optional, defaults to name)
//   short    compact label for the Start screen             (optional)
//   say      how the voice cue pronounces it                (optional)
//   sides    true → 20 s left, then 20 s right               (optional)
//
// Add an exercise here and it shows up in the Edit Workout library.
// ─────────────────────────────────────────────────────────────

export const WORK_SECONDS = 40;
export const REST_SECONDS = 20;
export const CIRCUIT_SIZE = 4;
export const LONG_REST_CHOICES = [60, 90, 120];

export const EXERCISES = {
  halos: { name: 'Halos', sides: true, sideName: 'Halo', short: 'Halo' },
  curls_overheads: { name: 'Curls/overheads', set: 'Curls & Overheads', say: 'curls and overheads' },
  up_over_back: { name: 'Up, over, over, back', set: 'Up, Over, Over, Back', short: 'Up/over/back' },
  swings: { name: 'Swings' },
  thrusters: { name: 'Thrusters', sides: true },
  tricep_extensions: { name: 'Tricep extensions', short: 'Tricep ext' },
  bent_rows: { name: 'Bent rows' },
  high_pulls: { name: 'High pulls' },
  rdls: { name: 'RDLs', say: 'R D Ls' },
  floor_press: { name: 'Floor press' },
  kb_pullovers: { name: 'KB pullovers', say: 'kettlebell pullovers' },
};

export const DEFAULT_CIRCUIT = {
  exercises: ['halos', 'curls_overheads', 'swings', 'thrusters'],
  longRestSeconds: 120,
};

// Keeps only a usable circuit: 4 known, distinct exercises and an allowed rest.
export function sanitizeCircuit(c) {
  const ids = Array.isArray(c?.exercises) ? c.exercises : [];
  const ok = ids.length === CIRCUIT_SIZE && ids.every((id) => EXERCISES[id]) && new Set(ids).size === ids.length;
  return {
    exercises: ok ? [...ids] : [...DEFAULT_CIRCUIT.exercises],
    longRestSeconds: LONG_REST_CHOICES.includes(c?.longRestSeconds) ? c.longRestSeconds : DEFAULT_CIRCUIT.longRestSeconds,
  };
}

function exerciseBlock(id) {
  const ex = EXERCISES[id];
  const half = WORK_SECONDS / 2;
  const base = ex.sideName ?? ex.name;
  const shortBase = ex.short ?? base;
  const work = ex.sides
    ? [
        { name: `${base}, left`, short: `${shortBase} L`, seconds: half, type: 'work', ...(ex.say && { say: `${ex.say}, left` }) },
        { name: `${base}, right`, short: `${shortBase} R`, seconds: half, type: 'work', ...(ex.say && { say: `${ex.say}, right` }) },
      ]
    : [{ name: ex.name, short: ex.short ?? ex.name, seconds: WORK_SECONDS, type: 'work', ...(ex.say && { say: ex.say }) }];
  return { set: ex.set ?? ex.name, segments: [...work, { name: 'Rest', seconds: REST_SECONDS, type: 'rest' }] };
}

// Turns a circuit ({ exercises: [4 ids], longRestSeconds }) into a workout definition.
export function buildCircuitWorkout(circuit, { id = 'kb-hiit-circuit', name = 'Kettlebell HIIT' } = {}) {
  const c = sanitizeCircuit(circuit);
  const blocks = {};
  for (const exId of c.exercises) blocks[exId] = exerciseBlock(exId);
  blocks.longRest = { set: 'Rest', segments: [{ name: 'Rest', seconds: c.longRestSeconds, type: 'longRest' }] };
  return {
    id,
    name,
    getReadySeconds: 10,
    repeat: true,
    blocks,
    sequence: [...c.exercises, 'longRest'],
  };
}

// Fixed workouts, opened with ?workout=<id>. Without that parameter the app
// plays the circuit saved on the Edit Workout screen.
//
// A workout is a library of `blocks` plus a `sequence` (block keys, in order;
// a key can repeat). Segment fields: name, seconds, type ('work' | 'rest' |
// 'longRest'), and optional short / say. Block fields: set, optional accent,
// segments. A flat `blocks: [ … ]` array with no sequence works too.
export const WORKOUTS = [
  buildCircuitWorkout(DEFAULT_CIRCUIT, { id: 'kb-hiit-6', name: 'Kettlebell HIIT 6' }),
];
