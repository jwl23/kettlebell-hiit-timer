// Chimes (Web Audio, synthesized: no files, works offline) and spoken cues
// (Web Speech). Which chime and which voice are chosen on the Settings screen.

let ctx = null;
let master = null; // chime volume
let out = null; // where notes are scheduled right now: master, or a preview bus
let offset = 0; // seconds added to every note scheduled right now (previews)

const prefs = { chime: 'chime', volume: 0.8, voiceURI: null, rate: 1 };

export function setAudioPrefs(p) {
  Object.assign(prefs, p);
  if (master) master.gain.value = prefs.volume;
}

function ensureCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = prefs.volume;
    master.connect(ctx.destination);
    out = master;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

// Must run inside a user gesture (the Start tap): mobile browsers keep audio
// muted until then.
export function unlockAudio() {
  if (!ensureCtx()) return;
  const buf = ctx.createBuffer(1, 1, 22050);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start(0);

  // Prime speech too, so the first real cue isn't blocked.
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}

// ───────── Note makers ─────────

// A held tone with a flat body: the original beep.
function tone(freq, duration, { gain = 0.28, type = 'square', glideTo = null, at = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.01 + offset + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + duration);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.setValueAtTime(gain, t0 + duration - 0.04);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(out);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

// A struck note that rings and fades: bells, chimes, wood. `partials` are
// [frequency ratio, relative gain, decay multiplier].
function strike(freq, decay, { gain = 0.3, type = 'sine', partials = [[1, 1, 1]], attack = 0.004, drop = null, at = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.01 + offset + at;
  for (const [ratio, g, d = 1] of partials) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const len = decay * d;
    osc.type = type;
    osc.frequency.setValueAtTime(freq * ratio, t0);
    if (drop) osc.frequency.exponentialRampToValueAtTime(freq * ratio * drop, t0 + Math.min(len, 0.08));
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain * g, t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + len);
    osc.connect(amp).connect(out);
    osc.start(t0);
    osc.stop(t0 + attack + len + 0.02);
  }
}

// ───────── Chime sets ─────────
// Each has `count` (the three ticks before a change) and `go` (the change itself),
// both given the upcoming segment's type. Work sounds bright/rising, rest
// lower/falling, so the two can be told apart without looking.

const BELL = [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.22, 0.4], [8.93, 0.1, 0.25]];
const GLASS = [[1, 1, 1], [2, 0.35, 0.7], [3, 0.12, 0.5]];

export const CHIMES = [
  {
    id: 'chime',
    name: 'Soft chime',
    hint: 'Gentle glassy notes',
    count: (w) => strike(w ? 988 : 659, 0.35, { gain: 0.32, partials: GLASS }),
    go: (w) => {
      if (w) {
        strike(1047, 0.5, { gain: 0.34, partials: GLASS });
        strike(1568, 0.9, { gain: 0.34, partials: GLASS, at: 0.13 });
      } else {
        strike(784, 0.5, { gain: 0.34, partials: GLASS });
        strike(523, 1.1, { gain: 0.34, partials: GLASS, at: 0.16 });
      }
    },
  },
  {
    id: 'bell',
    name: 'Temple bell',
    hint: 'Rich, long ring',
    count: (w) => strike(w ? 740 : 494, 0.5, { gain: 0.26, partials: BELL }),
    go: (w) => strike(w ? 988 : 392, w ? 1.6 : 2.2, { gain: 0.32, partials: BELL }),
  },
  {
    id: 'marimba',
    name: 'Marimba',
    hint: 'Warm, mellow mallet',
    count: (w) => strike(w ? 784 : 523, 0.22, { gain: 0.42, partials: [[1, 1, 1], [4, 0.25, 0.3]] }),
    go: (w) => {
      const notes = w ? [523, 659, 784] : [784, 659, 523];
      notes.forEach((f, i) => strike(f, i === 2 ? 0.5 : 0.22, { gain: 0.42, partials: [[1, 1, 1], [4, 0.25, 0.3]], at: i * 0.1 }));
    },
  },
  {
    id: 'wood',
    name: 'Woodblock',
    hint: 'Short, dry knocks',
    count: (w) => strike(w ? 1400 : 950, 0.07, { gain: 0.5, type: 'triangle', drop: 0.85 }),
    go: (w) => {
      strike(w ? 1400 : 950, 0.08, { gain: 0.5, type: 'triangle', drop: 0.85 });
      strike(w ? 1900 : 700, 0.12, { gain: 0.5, type: 'triangle', drop: 0.85, at: 0.12 });
    },
  },
  {
    id: 'watch',
    name: 'Sports watch',
    hint: 'Clean digital pips',
    count: (w) => tone(w ? 2093 : 1568, 0.07, { type: 'sine', gain: 0.22 }),
    go: (w) => {
      if (w) {
        tone(2093, 0.09, { type: 'sine', gain: 0.22 });
        tone(2093, 0.09, { type: 'sine', gain: 0.22, at: 0.14 });
      } else tone(1568, 0.45, { type: 'sine', gain: 0.22 });
    },
  },
  {
    id: 'pulse',
    name: 'Low pulse',
    hint: 'Soft and deep, least shrill',
    count: (w) => strike(w ? 330 : 247, 0.25, { gain: 0.55, attack: 0.02, partials: [[1, 1, 1], [2, 0.2, 0.6]] }),
    go: (w) => tone(w ? 294 : 330, 0.5, { type: 'sine', gain: 0.45, glideTo: w ? 440 : 220 }),
  },
  {
    id: 'classic',
    name: 'Classic beep',
    hint: 'The original buzzy beeps',
    count: (w) => tone(w ? 880 : 523, 0.13),
    go: (w) => (w ? tone(1320, 0.42, { glideTo: 1760 }) : tone(440, 0.6, { glideTo: 294 })),
  },
  {
    id: 'none',
    name: 'Silent',
    hint: 'No chimes; voice only',
    count: () => {},
    go: () => {},
  },
];

const chime = (id = prefs.chime) => CHIMES.find((c) => c.id === id) ?? CHIMES[0];

function ready() {
  if (!ctx) return false;
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

// One of the three short beeps before a change; `type` is the upcoming segment's type.
export function countBeep(type) {
  if (ready()) chime().count(type === 'work');
}

// The beep on the change itself.
export function goBeep(type) {
  if (ready()) chime().go(type === 'work');
}

// Plays a chime set as it sounds in a workout: count-in and go into work,
// then the change into rest. A new preview cuts off the previous one.
let previewBus = null;
export function previewChime(id) {
  if (!ensureCtx()) return;
  if (previewBus) previewBus.disconnect();
  previewBus = ctx.createGain();
  previewBus.connect(master);
  const c = chime(id);
  out = previewBus;
  try {
    for (const at of [0, 0.5, 1]) withDelay(at, () => c.count(true));
    withDelay(1.5, () => c.go(true));
    for (const at of [2.6, 3.1, 3.6]) withDelay(at, () => c.count(false));
    withDelay(4.1, () => c.go(false));
  } finally {
    out = master;
  }
}

// Shift every note scheduled inside fn by `at` seconds.
function withDelay(at, fn) {
  offset = at;
  try {
    fn();
  } finally {
    offset = 0;
  }
}

// ───────── Voice ─────────

// English voices, on-device ones first. Voices load asynchronously on some
// browsers; `onVoicesChanged` fires when the list arrives.
export function listVoices() {
  if (!('speechSynthesis' in window)) return [];
  const all = speechSynthesis.getVoices();
  const en = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
  return (en.length ? en : all).slice().sort((a, b) =>
    Number(b.localService) - Number(a.localService) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

export function onVoicesChanged(cb) {
  if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', cb);
}

export const speechSupported = () => 'speechSynthesis' in window;

export function say(text, { voiceURI = prefs.voiceURI, rate = prefs.rate } = {}) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = voiceURI ? speechSynthesis.getVoices().find((x) => x.voiceURI === voiceURI) : null;
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  } else u.lang = 'en-US';
  u.rate = rate;
  u.pitch = 1.0;
  u.volume = 1.0;
  speechSynthesis.speak(u);
}

export function hush() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
