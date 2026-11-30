// All sound is synthesized with WebAudio: no audio files, no network. A tiny synth voice
// (oscillator + gain envelope) plays short blips, and a filtered noise burst plays the dash
// and the hit. The context is created on the first user gesture; until then every call is a
// no-op, so the title screen stays silent in a screenshot run.

let context = null;
let master = null;
let muted = false;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMuted() {
  muted = !muted;
  if (master !== null) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(frequency, duration, type, volume, when = 0, slideTo = null) {
  const ctx = ensureContext();
  if (ctx === null || muted || master === null) return;
  try {
    const start = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

function noiseBurst(duration, volume, filterFrequency) {
  const ctx = ensureContext();
  if (ctx === null || muted || master === null) return;
  try {
    const start = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

/** A pollen orb: the pitch climbs with the combo, so a long chain sounds like one. */
export function playCollect(combo) {
  const base = 520 * 2 ** (Math.min(combo, 20) / 24);
  blip(base, 0.12, 'sine', 0.22);
  blip(base * 1.5, 0.1, 'sine', 0.12, 0.03);
}

/** A golden sun-orb: a three-note sparkle. */
export function playGolden() {
  blip(660, 0.1, 'triangle', 0.22);
  blip(880, 0.1, 'triangle', 0.22, 0.06);
  blip(1320, 0.18, 'triangle', 0.2, 0.12);
}

/** A near miss: a quick high tick, quiet enough to sit under the action. */
export function playNearMiss() {
  blip(1560, 0.06, 'square', 0.08);
}

/** The dash: air rushing past. */
export function playDash() {
  noiseBurst(0.16, 0.25, 2400);
}

/** A bat connects: a low thud and a crunch of noise. */
export function playHit() {
  blip(140, 0.28, 'square', 0.3, 0, 55);
  noiseBurst(0.2, 0.3, 700);
}

/** A wave clears: a short rising fanfare. */
export function playWaveClear() {
  blip(392, 0.12, 'triangle', 0.22);
  blip(523, 0.12, 'triangle', 0.22, 0.09);
  blip(659, 0.12, 'triangle', 0.22, 0.18);
  blip(784, 0.22, 'triangle', 0.22, 0.27);
}

/** Game over: three notes falling away. */
export function playGameOver() {
  blip(392, 0.25, 'triangle', 0.22);
  blip(311, 0.25, 'triangle', 0.22, 0.2);
  blip(233, 0.45, 'triangle', 0.22, 0.4);
}

/** Starting a run: two notes stepping up. */
export function playStart() {
  blip(523, 0.1, 'triangle', 0.2);
  blip(784, 0.16, 'triangle', 0.2, 0.08);
}
