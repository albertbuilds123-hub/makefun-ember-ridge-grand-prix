// The screenshot scenes behind ?shot=start|play|duel|end. Each one plays the real
// rules forward from the grid for a fixed stretch, steered by an autopilot that
// drives the player's car the way the AI drives (chase the racing line, brake
// early for corners), so every frame is what a real race looks like — and the
// same scene always stages the same race.

import { LAPS, STEP } from './config.js';
import { aiDrive } from './car.js';
import { PHASE_FINISH, PHASE_RACE, PHASE_TITLE, startCountdown, stepRace } from './race.js';

const PLAY_SECONDS = 30;
const DUEL_SECONDS = 58;
const END_LIMIT_SECONDS = 300;

/** Drive the player's car with the AI for one step, a touch more aggressive. */
function autopilot(race) {
  const input = aiDrive(race.player, race.time);
  return { steer: input.steer, throttle: input.throttle, brake: input.brake, held: true };
}

function runRace(race, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISH) break;
    stepRace(race, autopilot(race));
    if (stopWhen && stopWhen(race)) break;
  }
}

/** How close the nearest rival is to the player, in track distance. */
function nearestRivalGap(race) {
  let best = Infinity;
  for (const car of race.cars) {
    if (car.driver.player) continue;
    const gap = Math.abs(car.totalProgress - race.player.totalProgress);
    if (gap < best) best = gap;
  }
  return best;
}

/**
 * Set `race` to the named scene and return the phase to draw. Unknown names
 * stage the title screen.
 */
export function stageShot(name, race) {
  if (name === 'play') {
    startCountdown(race);
    runRace(race, PLAY_SECONDS);
    return { phase: PHASE_RACE };
  }
  if (name === 'duel') {
    startCountdown(race);
    runRace(race, DUEL_SECONDS, (r) => nearestRivalGap(r) < 110 && r.time > 20);
    return { phase: PHASE_RACE };
  }
  if (name === 'end') {
    startCountdown(race);
    runRace(race, END_LIMIT_SECONDS, (r) => r.player.finished);
    // If the autopilot never finished in the cap, keep the race phase: the
    // frame still shows a real race rather than a faked result.
    if (race.phase === PHASE_FINISH) return { phase: PHASE_FINISH };
    return { phase: PHASE_RACE };
  }
  return { phase: PHASE_TITLE };
}

export { LAPS };
