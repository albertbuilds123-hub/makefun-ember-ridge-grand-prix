// Ember Ridge Grand Prix — the loop, the input and the shot mode.
// Keyboard: steer with ← → or A / D, accelerate with ↑ or W, brake with ↓ or S,
// M mutes, R restarts, Enter starts. Mouse: click the title to race.
// ?shot=start|play|duel|end stages a real race for a screenshot instead.

import { BEST_KEY, STEP } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISH, PHASE_RACE, PHASE_TITLE, bestLapMs, makeRace, startCountdown, stepRace } from './race.js';
import { VIEW, draw } from './render.js';
import { countBeep, finishFanfare, isMuted, setMuted, unlockAudio, updateEngine } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const race = makeRace();
const keys = new Set();
let shotMode = null;
let lastCountStep = -1;
let fanfarePlayed = false;

function readShot() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot');
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function playerInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: up ? 1 : 0,
    brake: down,
    held: true,
  };
}

function startRace() {
  unlockAudio();
  if (race.phase === PHASE_TITLE || race.phase === PHASE_FINISH) {
    fanfarePlayed = false;
    lastCountStep = -1;
    startCountdown(race);
    announce('Race starting. Three laps of the Ember Ridge Circuit.');
  }
}

function announce(text) {
  statusEl.textContent = text;
}

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Enter' || event.code === 'Space') startRace();
  if (event.code === 'KeyM') setMuted(!isMuted());
  if (event.code === 'KeyR') {
    if (race.phase !== PHASE_TITLE) startRace();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
canvas.addEventListener('pointerdown', () => {
  unlockAudio();
  startRace();
});
window.addEventListener('resize', resize);

function frame(now) {
  // Fixed-step simulation: accumulate real time, step in STEP slices.
  frame.last = frame.last ?? now;
  let dt = Math.min(0.1, (now - frame.last) / 1000);
  frame.last = now;
  frame.acc = (frame.acc ?? 0) + dt;
  let stepped = false;
  while (frame.acc >= STEP) {
    frame.acc -= STEP;
    stepped = true;
    if (race.phase === PHASE_COUNTDOWN || race.phase === PHASE_RACE) {
      const before = race.countStep;
      stepRace(race, playerInput());
      if (race.phase === PHASE_COUNTDOWN && race.countStep !== before) {
        countBeep(race.countStep >= 3);
      }
      if (race.phase === PHASE_FINISH && !fanfarePlayed) {
        fanfarePlayed = true;
        finishFanfare();
        saveBestLap();
        announce(`Race over. You finished ${race.standings.indexOf(race.player) + 1} of 4.`);
      }
    }
  }
  if (stepped || race.phase === PHASE_TITLE) {
    updateEngine(race.player.speed, race.player.drifting, race.phase === PHASE_RACE);
  }
  draw(ctx, race, dt, window.innerWidth, window.innerHeight);
  if (!shotMode) requestAnimationFrame(frame);
}

function saveBestLap() {
  try {
    const best = bestLapMs(race);
    if (best === null) return;
    const prev = Number(window.localStorage.getItem(BEST_KEY) || '0');
    if (prev === 0 || best < prev) window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Private mode or no storage: the race still counts.
  }
}

// Boot: a staged shot renders one real frame and stops; a live race loops.
resize();
shotMode = readShot();
if (shotMode) {
  const staged = stageShot(shotMode, race);
  // The staged race already ran its countdown; draw the frame it reached.
  draw(ctx, race, 0, window.innerWidth, window.innerHeight);
  document.title = `Ember Ridge Grand Prix — ${shotMode} shot`;
} else {
  announce('Ember Ridge Grand Prix. Press Enter or click to race.');
  requestAnimationFrame(frame);
}
