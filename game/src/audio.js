// Sound, synthesized live with WebAudio: an engine hum that follows speed, a
// skid hiss when the rear breaks loose, countdown beeps and a finish fanfare.
// No audio files, no network — and nothing plays until the player interacts.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidNode = null;
let skidGain = null;
let muted = false;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 900;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  skidNode = ctx.createBufferSource();
  skidNode.buffer = noise;
  skidNode.loop = true;
  const skidFilter = ctx.createBiquadFilter();
  skidFilter.type = 'bandpass';
  skidFilter.frequency.value = 1400;
  skidGain = ctx.createGain();
  skidGain.gain.value = 0;
  skidNode.connect(skidFilter);
  skidFilter.connect(skidGain);
  skidGain.connect(ctx.destination);
  skidNode.start();
  return true;
}

export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (engineGain) engineGain.gain.value = 0;
  if (skidGain) skidGain.gain.value = 0;
}

export function isMuted() {
  return muted;
}

/** Call every frame with the player's speed and drift state. */
export function updateEngine(speed, drifting, racing) {
  if (!ctx || muted || !racing) {
    if (engineGain) engineGain.gain.value = 0;
    if (skidGain) skidGain.gain.value = 0;
    return;
  }
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.55, t, 0.06);
  engineGain.gain.setTargetAtTime(0.05 + Math.min(0.06, Math.abs(speed) / 6000), t, 0.1);
  skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.08);
}

function beep(freq, when, dur, type = 'sine', vol = 0.12) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime + when);
  gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + dur + 0.05);
}

export function countBeep(final) {
  if (!ensure()) return;
  beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 'square', final ? 0.14 : 0.1);
}

export function finishFanfare() {
  if (!ensure()) return;
  [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.35, 'triangle', 0.12));
}
