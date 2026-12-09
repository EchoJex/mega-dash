/**
 * SOUND — chiptune effects synthesised at runtime, plus a narrow sampled path.
 *
 * "No audio files, ever" was the rule here for the whole project's life and it
 * is still the default for everything below `sfxFile`. See that function for
 * what changed and why it is additive rather than a reversal.
 *
 * WHY SYNTHESISED
 * ---------------
 * Every sound here is a handful of numbers: a waveform, a pitch envelope, a
 * volume envelope, a duration. That is exactly how the NES sound hardware
 * worked, so the idiom is authentic rather than an imitation of one, and it
 * means the whole audio layer costs zero bytes of assets and zero art time.
 *
 * It also means a sound is TUNABLE the same way FEEL is: change a number, hear
 * the difference next run. A .wav would have to be re-recorded.
 *
 * WHY NOT PHASER'S AUDIO
 * ----------------------
 * Phaser's audio manager plays loaded files. There are no files. This talks to
 * the WebAudio graph directly, which is less code than wiring synthesised
 * buffers through the asset pipeline would be.
 *
 * MOBILE AUTOPLAY: browsers refuse to start an AudioContext until the user has
 * touched the screen, so the context is created lazily on the first play() and
 * resumed on the first input. Until then every call is a silent no-op — the game
 * must never wait on or throw because of audio.
 */

let ctx = null;
let main = null;      // MASTER slider -> speakers
let master = null;    // the effects bus: every synthesised voice and sample
let music = null;     // the BGM bus, fed by systems/music.js
let enabled = true;

/** Headroom on the effects bus: several effects can overlap. */
const SFX_HEADROOM = 0.32;

/**
 * THE MIXER — master, music and effects, each a slider and the last two also a
 * switch. Per DEVICE, not per save: it lives in its own key the way the dev
 * settings do, so a volume choice is never shaped by, or wiped with, a run.
 *
 * A switch and a slider are kept apart on purpose. Turning music OFF and back
 * ON returns it at the level it was set to, rather than at a volume the switch
 * had to overwrite to mean "off".
 */
const MIX_KEY = 'megadash_audio_v1';
// `flashShake` is not sound, but it is a per-device comfort setting like these, kept in the same
// place: OFF stops the screen shake and softens a room's full-screen flash to a faint tint
// (owner's fairness picks, 2 Dec 2026: "Shake and flashes kept small, with a setting to turn them off").
export const MIX_DEFAULTS = Object.freeze({ master: 0.8, bgm: 0.7, sfx: 1, bgmOn: true, sfxOn: true, flashShake: true });
export const mix = { ...MIX_DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(MIX_KEY) || '{}');
  for (const k of Object.keys(MIX_DEFAULTS)) {
    if (typeof saved[k] === typeof MIX_DEFAULTS[k]) mix[k] = saved[k];
  }
} catch { /* no storage, or a bad value: defaults */ }

/** Change one mixer setting, apply it to the live graph, and remember it. */
export function setMix(key, value) {
  if (!(key in MIX_DEFAULTS)) return;
  mix[key] = typeof MIX_DEFAULTS[key] === 'number'
    ? Math.max(0, Math.min(1, Number(value) || 0)) : !!value;
  applyMix();
  try { localStorage.setItem(MIX_KEY, JSON.stringify(mix)); } catch { /* unsaved, still applied */ }
}

function applyMix() {
  if (!main) return;
  main.gain.value = enabled ? mix.master : 0;
  master.gain.value = mix.sfxOn ? mix.sfx * SFX_HEADROOM : 0;
  music.gain.value = mix.bgmOn ? mix.bgm : 0;
}

/**
 * The shared context and the music bus, for systems/music.js. Null until the
 * browser allows audio at all. One context for everything: phones cap how many
 * a page may open, and two would mean two clocks.
 */
export function audioGraph() {
  const c = audio();
  return c ? { ctx: c, bus: music } : null;
}

/** Lazily build the graph. Returns null until the browser allows audio. */
function audio() {
  if (!enabled) return null;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume?.().catch(() => {});
    return ctx;
  }
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) { enabled = false; return null; }
    ctx = new AC();
    main = ctx.createGain();
    main.connect(ctx.destination);
    master = ctx.createGain();
    master.connect(main);
    music = ctx.createGain();
    music.connect(main);
    applyMix();
  } catch {
    enabled = false;               // no audio available; the game plays on
    return null;
  }
  return ctx;
}

/** Call once from a real input event so mobile browsers unlock the context. */
export function unlockAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume?.().catch(() => {});
}

/** Silence everything, whatever the mixer says. The headless sim uses this. */
export function setMuted(m) {
  enabled = !m;
  applyMix();
}

/**
 * One voice.
 *
 *   wave     'square' | 'triangle' | 'sawtooth' | 'sine' | 'noise'
 *   f0 -> f1 pitch sweep across the sound's life. A downward sweep is the
 *            classic "hit"; upward is the classic "pickup".
 *   dur      seconds
 *   vol      peak gain before the master
 *   decay    'exp' snaps and rings out; 'flat' holds then cuts
 */
/**
 * ONE CACHED NOISE BUFFER, REUSED FOR EVERY NOISE VOICE.
 *
 * White noise is white noise — there is no reason to synthesise a fresh one per
 * play, and doing so was expensive in exactly the wrong place. The old code
 * allocated a Float32Array of `sampleRate * dur` and filled it with Math.random()
 * SYNCHRONOUSLY ON THE MAIN THREAD, inside the call that starts the sound. For a
 * short hit that is a few thousand samples and invisible. For the rumble — 2-3
 * seconds long — it is a six-figure loop and a megabyte of allocation, running
 * at the precise frame the screen starts shaking, so the telegraph announced
 * itself with a stutter.
 *
 * One buffer, built on first use and looped to whatever length the caller wants.
 * Two seconds is long enough that the loop point is inaudible in noise, and a
 * small random playback rate per voice decorrelates repeats so consecutive
 * rumbles do not sound like the same recording twice.
 */
const NOISE_SECONDS = 2;
let noiseBuf = null;

function noiseBuffer(c) {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const n = Math.floor(c.sampleRate * NOISE_SECONDS);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function voice({ wave = 'square', f0 = 440, f1 = f0, dur = 0.12, vol = 0.3, decay = 'exp', delay = 0 }) {
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const g = c.createGain();
  g.connect(master);

  let src;
  if (wave === 'noise') {
    // White noise for hits and explosions — the NES had a dedicated noise
    // channel, and percussive sounds are unconvincing without one.
    src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    // Anything longer than the cached buffer loops rather than allocating.
    if (dur > NOISE_SECONDS * 0.9) src.loop = true;
  } else {
    src = c.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) src.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  }

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.2));
  if (decay === 'flat') {
    g.gain.setValueAtTime(vol, t0 + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  } else {
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  src.connect(g);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
  src.onended = () => { try { g.disconnect(); } catch { /* already gone */ } };
}

/**
 * THE SOUND SET.
 *
 * Every entry is a list of voices, so a sound can layer a tone and a noise burst
 * the way NES effects did. These are first-pass numbers chosen to be readable
 * and distinct from each other — tune them freely, nothing reads them but here.
 */
const SOUNDS = {
  shoot:     [{ wave: 'square', f0: 880, f1: 330, dur: 0.07, vol: 0.18 }],
  shootBig:  [{ wave: 'sawtooth', f0: 660, f1: 160, dur: 0.20, vol: 0.26 },
              { wave: 'noise', dur: 0.10, vol: 0.10 }],
  charge:    [{ wave: 'triangle', f0: 220, f1: 880, dur: 0.45, vol: 0.12, decay: 'flat' }],
  jump:      [{ wave: 'square', f0: 320, f1: 720, dur: 0.11, vol: 0.20 }],
  land:      [{ wave: 'noise', dur: 0.05, vol: 0.10 }],
  slide:     [{ wave: 'noise', dur: 0.22, vol: 0.13, decay: 'flat' }],
  hitEnemy:  [{ wave: 'square', f0: 520, f1: 260, dur: 0.06, vol: 0.16 },
              { wave: 'noise', dur: 0.05, vol: 0.12 }],
  hurt:      [{ wave: 'sawtooth', f0: 300, f1: 90, dur: 0.30, vol: 0.30 },
              { wave: 'noise', dur: 0.14, vol: 0.16 }],
  enemyDie:  [{ wave: 'noise', dur: 0.18, vol: 0.20 },
              { wave: 'square', f0: 400, f1: 80, dur: 0.18, vol: 0.14 }],
  bossDie:   [{ wave: 'noise', dur: 0.5, vol: 0.26 },
              { wave: 'sawtooth', f0: 300, f1: 50, dur: 0.6, vol: 0.22 },
              { wave: 'noise', dur: 0.4, vol: 0.20, delay: 0.25 }],
  pickupExp: [{ wave: 'square', f0: 660, f1: 990, dur: 0.08, vol: 0.16 }],
  pickupTank:[{ wave: 'square', f0: 520, f1: 780, dur: 0.09, vol: 0.20 },
              { wave: 'square', f0: 780, f1: 1170, dur: 0.09, vol: 0.20, delay: 0.09 }],
  levelUp:   [{ wave: 'square', f0: 523, dur: 0.09, vol: 0.20 },
              { wave: 'square', f0: 659, dur: 0.09, vol: 0.20, delay: 0.09 },
              { wave: 'square', f0: 784, dur: 0.09, vol: 0.20, delay: 0.18 },
              { wave: 'square', f0: 1047, dur: 0.16, vol: 0.22, delay: 0.27 }],
  requip:    [{ wave: 'triangle', f0: 700, f1: 1200, dur: 0.07, vol: 0.16 }],
  select:    [{ wave: 'square', f0: 900, dur: 0.04, vol: 0.14 }],
  // A shot that does nothing: a high metal ping (owner's fairness picks, 2 Dec 2026).
  tink:      [{ wave: 'square', f0: 2200, f1: 2600, dur: 0.05, vol: 0.13 },
              { wave: 'triangle', f0: 3300, dur: 0.08, vol: 0.07 }],
  door:      [{ wave: 'triangle', f0: 180, f1: 900, dur: 0.5, vol: 0.22, decay: 'flat' }],
  warp:      [{ wave: 'sine', f0: 1200, f1: 120, dur: 0.55, vol: 0.20 }],
  beam:      [{ wave: 'sine', f0: 200, f1: 1600, dur: 0.35, vol: 0.18 }],
  // Arena hazards. The rockfall shake and Blaze Man's flood need to be heard
  // coming, not just seen — the shake is the telegraph and this is its voice.
  //
  // Long and LOW on purpose: it is meant to read as an earthquake building, not
  // as a short hit. The pitch sits under the rest of the sound set so it never
  // competes with a shot or a jump, and callers stretch it to match the length
  // of the shake it is announcing (see the `shake` hook in GameScene).
  //
  // HOW "DEEPER" IS ACTUALLY ACHIEVED. A phone speaker cannot move enough air to
  // reproduce a 15Hz fundamental at all, so simply dropping the numbers makes the
  // sound quieter, not deeper. What the ear reads as depth on a small speaker is
  // the HARMONIC SERIES of a very low tone — a sawtooth at 15Hz puts energy at
  // 30/45/60/75Hz, which the speaker can move, and the brain reconstructs the
  // missing fundamental underneath it. So the sawtooth carries the depth, the
  // triangle adds body, and the sine is there for headphones and any device with
  // a real driver, where it is felt rather than heard.
  rumble:    [{ wave: 'noise', dur: 1.6, vol: 0.15, decay: 'flat' },
              { wave: 'sawtooth', f0: 33, f1: 13, dur: 1.6, vol: 0.20, decay: 'flat' },
              { wave: 'triangle', f0: 25, f1: 11, dur: 1.6, vol: 0.16, decay: 'flat' },
              { wave: 'sine', f0: 19, f1: 9, dur: 1.6, vol: 0.15, decay: 'flat' }],
  lava:      [{ wave: 'noise', dur: 1.6, vol: 0.14, decay: 'flat' }],
  turret:    [{ wave: 'square', f0: 420, f1: 300, dur: 0.05, vol: 0.12 }],
  // ELEMENT SOUNDS (owner, 9 Dec 2026: the six built slices get sounds of their own): each built
  // boss's attacks and its weapon share one voice, so a sound says which element made it.
  laser:     [{ wave: 'square', f0: 1400, f1: 700, dur: 0.06, vol: 0.15 }],                     // Typeless
  fireball:  [{ wave: 'noise', dur: 0.16, vol: 0.16 },
              { wave: 'sawtooth', f0: 260, f1: 120, dur: 0.16, vol: 0.14 }],                     // Fire
  splash:    [{ wave: 'noise', dur: 0.22, vol: 0.16 },
              { wave: 'triangle', f0: 700, f1: 180, dur: 0.14, vol: 0.14 }],                     // Water
  zap:       [{ wave: 'sawtooth', f0: 1800, f1: 500, dur: 0.07, vol: 0.14 },
              { wave: 'square', f0: 2400, f1: 900, dur: 0.05, vol: 0.08, delay: 0.03 }],         // Electric
  whip:      [{ wave: 'noise', dur: 0.04, vol: 0.18 },
              { wave: 'square', f0: 1600, f1: 400, dur: 0.06, vol: 0.12 }],                      // Grass
  throw:     [{ wave: 'noise', dur: 0.09, vol: 0.10 },
              { wave: 'triangle', f0: 900, f1: 1500, dur: 0.08, vol: 0.08 }],                    // Grass kunai
  punch:     [{ wave: 'noise', dur: 0.07, vol: 0.20 },
              { wave: 'square', f0: 180, f1: 60, dur: 0.10, vol: 0.18 }],                        // Fighting
};

/**
 * Play a named sound. Unknown names are a silent no-op rather than a throw:
 * audio must never be able to break a run.
 *
 * `opts.dur` and `opts.pitch` are MULTIPLIERS, so a caller can stretch or drop
 * a sound without inventing a second copy of it. The rumble uses this to match
 * the length of the screen shake it announces — a layer that shakes twice as
 * long should sound like it, or the telegraph and the tell disagree.
 */
export function sfx(name, opts = {}) {
  const s = SOUNDS[name];
  if (!s) return;
  const dur = opts.dur || 1, pitch = opts.pitch || 1;
  for (const v of s) {
    voice(dur === 1 && pitch === 1 ? v : {
      ...v,
      dur: v.dur * dur,
      delay: (v.delay || 0) * dur,
      f0: v.f0 ? v.f0 * pitch : v.f0,
      f1: v.f1 ? v.f1 * pitch : v.f1,
    });
  }
}

export const SFX_NAMES = Object.keys(SOUNDS);

/**
 * SAMPLED ONE-SHOTS — the narrow exception to "no audio files, ever".
 *
 * That rule at the top of this file is still the default and still right for
 * everything it covers: a synthesised effect is a handful of numbers, costs no
 * asset bytes, and is tunable the way FEEL is. What it cannot do is let someone
 * who is not a sound engineer DROP IN a sound they already like, and the owner
 * asked for exactly that.
 *
 * So this is additive and deliberately small. Nothing synthesised changes,
 * `sfx()` is untouched, and a game with no files in `public/sfx/` behaves
 * exactly as it did. A sprite FRAME may name one (`sfx=` in the `.sprite`
 * header) and `assets.js` fires it when that frame comes up.
 *
 * DECODED ONCE, CACHED FOREVER. `decodeAudioData` is not cheap and a footstep
 * fires several times a second; the cache is keyed on the name so a sound
 * shared by ten frames is one buffer. An in-flight decode is cached as its own
 * promise, or the first six frames of a run would each start a separate fetch
 * of the same file.
 *
 * IT IS NEVER ALLOWED TO BREAK A RUN. Every failure path here — no context yet,
 * a missing file, a codec the device will not decode — resolves to silence. The
 * game must never wait on or throw because of audio, which is the same contract
 * the synthesised path has had from the start.
 */
const samples = new Map();

/** Where a named one-shot lives, mirroring `public/sprites/` for sheets. */
export const sampleUrl = (name) => `sfx/${name}`;

function loadSample(name) {
  if (samples.has(name)) return samples.get(name);
  const c = audio();
  if (!c) return null;                 // before the first touch; try again later
  const p = fetch(sampleUrl(name))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
    .then((buf) => c.decodeAudioData(buf))
    .catch(() => null);                // a bad file is silence, never a crash
  samples.set(name, p);
  return p;
}

/**
 * Play a sampled one-shot by name. Safe to call every frame: it is a no-op
 * until the browser has allowed audio and until the buffer has decoded.
 */
export function sfxFile(name, opts = {}) {
  if (!name || !enabled) return;
  const pending = loadSample(name);
  if (!pending) return;
  pending.then((buf) => {
    const c = audio();
    if (!buf || !c || !enabled) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.pitch || 1;
    const g = c.createGain();
    g.gain.value = opts.vol ?? 1;
    src.connect(g).connect(master);
    src.start();
  });
}

/** Drop every decoded buffer. The editor calls this after replacing a file. */
export function clearSamples() { samples.clear(); }
