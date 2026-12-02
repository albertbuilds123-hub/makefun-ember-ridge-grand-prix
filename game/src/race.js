// The race itself: countdown lights, laps, positions, the finish and the
// results. The simulation never trusts the wall clock: it advances in fixed
// STEP slices, so a staged screenshot and a live race run the same rules.

import { DRIVERS, LAPS, RACE, STEP } from './config.js';
import { makeCar, placeOnGrid, separateCars, stepCar } from './car.js';
import { TRACK_LENGTH } from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';

export function makeRace() {
  const race = {
    phase: PHASE_TITLE,
    cars: DRIVERS.map((d, i) => makeCar(i, i)),
    time: 0,
    countT: 0,
    countStep: -1,
    message: '',
    messageT: 0,
    player: null,
    standings: [],
    winner: null,
    raceOver: false,
  };
  race.cars.forEach((car, i) => placeOnGrid(car, i));
  race.player = race.cars[0];
  race.standings = [...race.cars];
  return race;
}

export function startCountdown(race) {
  race.phase = PHASE_COUNTDOWN;
  race.countT = 0;
  race.countStep = -1;
  race.time = 0;
  race.cars.forEach((car, i) => placeOnGrid(car, i));
  setMessage(race, 'GET READY', 2.5);
}

export function setMessage(race, text, seconds) {
  race.message = text;
  race.messageT = seconds;
}

/** Advance the race one fixed step. `input` drives the player car (or null). */
export function stepRace(race, input) {
  if (race.phase === PHASE_TITLE || race.phase === PHASE_FINISH) return;

  if (race.phase === PHASE_COUNTDOWN) {
    race.countT += STEP;
    const step = Math.floor(race.countT / RACE.countStep);
    if (step !== race.countStep) {
      race.countStep = step;
      if (step >= 3) {
        race.phase = PHASE_RACE;
        race.time = 0;
        race.cars.forEach((car) => { car.lapStart = 0; });
        setMessage(race, 'GO!', 1.2);
      }
    }
    return;
  }

  // PHASE_RACE
  race.time += STEP;
  const player = race.player;
  const held = input && input.held ? input : null;
  for (const car of race.cars) {
    if (car.finished) continue;
    const drive = car.driver.player ? held : null;
    stepCar(car, STEP, drive, race.time, player.totalProgress);
  }
  // Car-to-car contact.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      separateCars(race.cars[i], race.cars[j]);
    }
  }

  // Lap calls and the finish.
  for (const car of race.cars) {
    if (car.finished) continue;
    if (car.lapsDone >= LAPS) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
  if (player.lapsDone === LAPS - 1 && player.started && !race.finalLapCalled) {
    race.finalLapCalled = true;
    setMessage(race, 'FINAL LAP', 2.0);
  }
  if (player.finished && !race.raceOver) {
    race.raceOver = true;
    race.phase = PHASE_FINISH;
    setMessage(race, '', 0);
  }

  updateStandings(race);
  if (race.messageT > 0) race.messageT -= STEP;
}

/** Order the cars by race progress (finished cars first, by finish time). */
export function updateStandings(race) {
  race.standings = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function playerPosition(race) {
  return race.standings.indexOf(race.player) + 1;
}

export function formatTime(seconds) {
  if (seconds === undefined || seconds === null || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatLapMs(ms) {
  if (ms === undefined || ms === null) return '--:--.---';
  return formatTime(ms / 1000);
}

export function bestLapMs(race) {
  let best = null;
  for (const car of race.cars) {
    for (const t of car.lapTimes) {
      if (best === null || t < best) best = t;
    }
  }
  return best;
}

export { TRACK_LENGTH };
