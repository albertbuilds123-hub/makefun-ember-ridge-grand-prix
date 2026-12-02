// One racing car: arcade physics with a drift breakaway, off-track drag, wall
// scrapes, car-to-car nudges, and an AI driver that reads the racing line.

import { CAR, DRIVERS, PHYSICS, TRACK, RACE } from './config.js';
import { curvatureAt, gridSlot, lateralOffset, nearestS, pointAt, TRACK_LENGTH } from './track.js';

export function makeCar(driverIndex, slot) {
  const d = DRIVERS[driverIndex];
  return {
    driver: d,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    brake: false,
    offroad: false,
    drifting: false,
    scrape: 0,
    // Race progress.
    s: 0,
    index: 0,
    lap: 0,
    totalProgress: 0,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    // AI only.
    targetOffset: (driverIndex % 2 === 0 ? -1 : 1) * (14 + driverIndex * 6),
    wobble: driverIndex * 1.7,
    slot,
  };
}

export function placeOnGrid(car, slot) {
  const g = gridSlot(slot);
  car.x = g.x;
  car.y = g.y;
  car.angle = g.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.s = TRACK_LENGTH - 26 - Math.floor(slot / 2) * 62;
  car.index = 0;
  car.startS = car.s;
  car.prevS = car.s;
  car.started = false;
  car.lapsDone = 0;
  car.lap = 0;
  car.totalProgress = 0;
  car.lapStart = 0;
  car.lapTimes = [];
  car.finished = false;
}

/**
 * Step one car for `dt` seconds. `input` is { steer (-1..1), throttle (0..1),
 * brake (bool) } for the player, or null for an AI driver.
 */
export function stepCar(car, dt, input, raceTime, playerS) {
  const d = car.driver;
  let steer = 0;
  let throttle = 0;
  let brake = false;
  if (input) {
    steer = input.steer;
    throttle = input.throttle;
    brake = input.brake;
  } else {
    const ai = aiDrive(car, raceTime);
    steer = ai.steer;
    throttle = ai.throttle;
    brake = ai.brake;
  }

  // Top speed: the driver's own, plus a small rubber-band for a rival the
  // player has left behind, so the field stays close for a whole race.
  let top = d.topSpeed;
  if (!d.player && playerS !== undefined) {
    const gap = playerS - car.totalProgress;
    if (gap > RACE.rubberBandGap) top += RACE.rubberBandBoost;
    if (gap < -RACE.rubberBandGap) top -= 6;
  }

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const speedAbs = Math.hypot(car.vx, car.vy);

  // Throttle, brake and drag along the heading.
  let accel = 0;
  if (throttle > 0) accel += d.accel * throttle * (1 - Math.max(0, forwardSpeed) / top);
  if (brake) {
    accel -= forwardSpeed > 8 ? PHYSICS.brake : PHYSICS.brake * 0.5;
    if (forwardSpeed <= 8 && throttle > 0) accel -= d.accel * 0.4; // reverse out of trouble
  }
  const drag = car.offroad ? PHYSICS.dragOffroad : PHYSICS.dragRoad;
  accel -= forwardSpeed * drag * 0.35;
  const newForward = forwardSpeed + accel * dt;
  const clampedForward = Math.max(-PHYSICS.reverseSpeed, Math.min(top, newForward));

  // Steering: bites harder the faster the car goes, up to full lock.
  const steerAuthority = Math.min(1, speedAbs / PHYSICS.steerFullAt);
  const direction = forwardSpeed >= 0 ? 1 : -1;
  car.angle += steer * PHYSICS.steerRate * steerAuthority * direction * dt;

  // Drift: hard steering at speed breaks the rear loose — grip drops, the tail
  // hangs out, and the car leaves smoke. Off the asphalt grip drops too.
  const hardSteer = Math.abs(steer) > 0.72;
  car.drifting = hardSteer && speedAbs > PHYSICS.driftSpeed && !car.offroad;
  let grip = d.grip * (car.offroad ? PHYSICS.gripOffroad : PHYSICS.gripRoad);
  if (car.drifting) grip *= PHYSICS.driftGrip;

  // Rebuild velocity: keep the forward part, pull the lateral part toward the
  // heading at the grip rate.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const latX = car.vx - forwardX * forwardSpeed;
  const latY = car.vy - forwardY * forwardSpeed;
  const keep = Math.exp(-grip * dt);
  car.vx = nx * clampedForward + latX * keep;
  car.vy = ny * clampedForward + latY * keep;
  car.speed = Math.hypot(car.vx, car.vy);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Stay on the circuit: past the runoff the wall stops the car with a scrape.
  const near = nearestS(car.x, car.y, car.index);
  car.index = near.index;
  car.s = near.s;
  const lat = lateralOffset(car.x, car.y, near.index);
  const limit = TRACK.halfWidth + TRACK.runoff;
  car.offroad = Math.abs(lat) > TRACK.halfWidth;
  if (Math.abs(lat) > limit) {
    const p = pointAt(near.s);
    const over = Math.abs(lat) - limit;
    const sign = lat > 0 ? 1 : -1;
    // Push the car back inside, along the track normal, and kill outward speed.
    car.x -= -p.ty * sign * over;
    car.y -= p.tx * sign * over;
    const normalX = -p.ty * sign;
    const normalY = p.tx * sign;
    const outward = car.vx * normalX + car.vy * normalY;
    if (outward > 0) {
      car.vx -= normalX * outward * (1 + PHYSICS.wallBounce);
      car.vy -= normalY * outward * (1 + PHYSICS.wallBounce);
    }
    car.scrape = 1;
  }
  car.scrape = Math.max(0, car.scrape - dt * 3);

  // Race progress: distance covered since the start, counted in whole laps.
  // The first crossing of the line starts lap 1 (no time is recorded for the
  // short run-up from the grid); each later crossing completes a lap.
  const prevS = car.prevS;
  car.prevS = car.s;
  if (prevS > TRACK_LENGTH * 0.75 && car.s < TRACK_LENGTH * 0.25) {
    if (!car.started) {
      car.started = true;
      car.lapStart = raceTime;
    } else {
      car.lapsDone += 1;
      car.lapTimes.push(Math.round((raceTime - car.lapStart) * 1000));
      car.lapStart = raceTime;
    }
  }
  car.lap = car.lapsDone;
  const covered = (car.s - car.startS + TRACK_LENGTH) % TRACK_LENGTH;
  car.totalProgress = car.lapsDone * TRACK_LENGTH + covered;
}

/** Push two overlapping cars apart and trade a little speed. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 4;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    a.vx += nx * rel * 0.4;
    a.vy += ny * rel * 0.4;
    b.vx -= nx * rel * 0.4;
    b.vy -= ny * rel * 0.4;
  }
}

/** The AI: chase a point ahead on the racing line, brake for corners early. */
export function aiDrive(car, raceTime) {
  const d = car.driver;
  const lookAhead = 90 + car.speed * 0.45;
  const target = pointAt(car.s + lookAhead);
  // Each driver holds their own line through the corner, so cars read apart.
  const wobble = Math.sin(raceTime * 0.6 + car.wobble) * 6;
  const offset = car.targetOffset + wobble;
  const tx = target.x - target.ty * offset;
  const ty = target.y + target.tx * offset;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed: read the bend ahead and brake before it, not in it.
  const bend = Math.abs(curvatureAt(car.s + 60, 130));
  const cornerSpeed = 400 - bend * 620;
  const targetSpeed = Math.min(d.topSpeed * d.skill, Math.max(150, cornerSpeed));
  const throttle = car.speed < targetSpeed ? 1 : 0.12;
  const brake = car.speed > targetSpeed + 26;
  return { steer, throttle, brake };
}
