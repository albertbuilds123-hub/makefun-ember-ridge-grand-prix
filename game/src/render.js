// Every pixel of Ember Ridge: the circuit and its scenery, four cars told apart
// by silhouette and colour, drift smoke and wall sparks, and a HUD that stays
// off the road. One logical canvas, 1280 x 720, scaled to the window.

import { CAR, FONT, LAPS, PALETTE, WORLD } from './config.js';
import { CENTER, SCENERY, TRACK_LENGTH, pointAt } from './track.js';
import { TRACK } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISH, PHASE_RACE, PHASE_TITLE, bestLapMs, formatLapMs, formatTime, playerPosition } from './race.js';

export const VIEW = { width: 1280, height: 720 };

const particles = [];

/** A puff of tyre smoke at (x, y), drifting with the car's old velocity. */
export function addSmoke(x, y, vx, vy) {
  if (particles.length > 220) return;
  particles.push({ kind: 'smoke', x, y, vx: vx * 0.2, vy: vy * 0.2, life: 0.7, max: 0.7, size: 14 + Math.random() * 10 });
}

/** A burst of wall sparks at (x, y). */
export function addSparks(x, y) {
  for (let i = 0; i < 6 && particles.length < 220; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 180;
    particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, max: 0.35, size: 2.5 });
  }
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') p.size += 26 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

/** Camera: follow the player; the title screen pulls back to the whole circuit. */
export function cameraFor(race, canvasW, canvasH) {
  if (race.phase === PHASE_TITLE) {
    const scale = Math.min(canvasW / (WORLD.width + 120), canvasH / (WORLD.height + 120));
    return { x: WORLD.width / 2, y: WORLD.height / 2, scale, overview: true };
  }
  const p = race.player;
  const scale = Math.min(canvasW / 1150, canvasH / 760);
  return { x: p.x, y: p.y, scale, overview: false };
}

export function draw(ctx, race, dt, canvasW, canvasH) {
  stepParticles(dt);
  const cam = cameraFor(race, canvasW, canvasH);
  ctx.save();
  ctx.clearRect(0, 0, canvasW, canvasH);
  // Logical 1280x720 view, letterboxed.
  const viewScale = Math.min(canvasW / VIEW.width, canvasH / VIEW.height);
  const ox = (canvasW - VIEW.width * viewScale) / 2;
  const oy = (canvasH - VIEW.height * viewScale) / 2;
  ctx.translate(ox, oy);
  ctx.scale(viewScale, viewScale);
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawScenery(ctx);
  drawTrack(ctx);
  drawCars(ctx, race);
  drawParticles(ctx);
  ctx.restore();

  if (race.phase === PHASE_TITLE) drawTitle(ctx, race);
  else if (race.phase === PHASE_COUNTDOWN) { drawHud(ctx, race); drawCountdown(ctx, race); }
  else if (race.phase === PHASE_RACE) drawHud(ctx, race);
  else if (race.phase === PHASE_FINISH) { drawHud(ctx, race); drawResults(ctx, race); }
  if (race.message && race.messageT > 0 && race.phase === PHASE_RACE) drawMessage(ctx, race);
  ctx.restore();
}

function drawScenery(ctx) {
  // Mown grass bands, so the infield reads as fields, not flat colour.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = PALETTE.grassLight;
  for (let i = 0; i < 8; i += 1) {
    ctx.fillRect(0, i * 200 + 40, WORLD.width, 60);
  }
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.ellipse(220 + i * 380, 300 + (i % 3) * 420, 90, 46, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lake inside the northern loop, and the beach at the south-east corner.
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(SCENERY.lake.x, SCENERY.lake.y, SCENERY.lake.rx, SCENERY.lake.ry, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(SCENERY.lake.x - 40, SCENERY.lake.y - 30, 120, 46, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.arc(SCENERY.beach.x, SCENERY.beach.y, SCENERY.beach.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.arc(SCENERY.beach.x + 140, SCENERY.beach.y + 70, SCENERY.beach.r + 60, 0, Math.PI * 2);
  ctx.fill();
  // Grandstand blocks beside the main straight.
  ctx.fillStyle = '#5a6270';
  ctx.fillRect(SCENERY.grandstand.x, SCENERY.grandstand.y, SCENERY.grandstand.w, SCENERY.grandstand.h);
  ctx.fillStyle = '#79818f';
  for (let i = 0; i < 7; i += 1) {
    ctx.fillRect(SCENERY.grandstand.x + 12 + i * 58, SCENERY.grandstand.y + 8, 44, 12);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('EMBER RIDGE', SCENERY.grandstand.x + SCENERY.grandstand.w / 2, SCENERY.grandstand.y - 16);
}

/** One boundary of the asphalt: centreline point `i` pushed `off` to the side. */
function offsetPoint(i, off) {
  const p = CENTER[i];
  const q = CENTER[(i + 1) % CENTER.length];
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  return [p[0] + (-(q[1] - p[1]) / len) * off, p[1] + ((q[0] - p[0]) / len) * off];
}

/**
 * The asphalt as a ring: the outer boundary forward, the inner boundary back,
 * so the fill is the band of road alone and the infield stays grass.
 */
function trackPath(ctx, offset) {
  const n = CENTER.length;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const p = offsetPoint(i, offset);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const p = offsetPoint(i, -offset);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
}

/** Stroke one boundary of the band (outer when `off` is positive). */
function trackEdge(ctx, off) {
  const n = CENTER.length;
  ctx.beginPath();
  for (let i = 0; i <= n; i += 1) {
    const p = offsetPoint(i % n, off);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
}

function drawTrack(ctx) {
  // Kerbs: a wide red-white band under the asphalt edge.
  ctx.fillStyle = PALETTE.kerbRed;
  trackPath(ctx, TRACK.halfWidth + 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.kerbWhite;
  trackPath(ctx, TRACK.halfWidth + 4);
  ctx.fill();
  // Asphalt.
  ctx.fillStyle = PALETTE.asphalt;
  trackPath(ctx, TRACK.halfWidth);
  ctx.fill();
  // Centre dashes.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 30]);
  ctx.beginPath();
  for (let i = 0; i <= CENTER.length; i += 1) {
    const p = CENTER[i % CENTER.length];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines, one along each side of the asphalt.
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = 3;
  trackEdge(ctx, TRACK.halfWidth - 4);
  ctx.stroke();
  trackEdge(ctx, -(TRACK.halfWidth - 4));
  ctx.stroke();
  // Start/finish: a chequered band across the southern straight.
  const s0 = pointAt(0);
  const nx = -s0.ty;
  const ny = s0.tx;
  const cell = 9;
  for (let row = -1; row <= 1; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const across = -TRACK.halfWidth + col * (TRACK.halfWidth * 2 / 12);
      const along = row * cell;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f5f1e2' : '#141414';
      ctx.fillRect(s0.x + s0.tx * along + nx * across - 4.5, s0.y + s0.ty * along + ny * across - 4.5, 9, 9);
    }
  }
}

function drawCars(ctx, race) {
  // Far cars first, so the leader draws on top in a pack.
  const ordered = [...race.cars].sort((a, b) => a.totalProgress - b.totalProgress);
  for (const car of ordered) drawCar(ctx, car, race);
}

function drawCar(ctx, car, race) {
  const d = car.driver;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, CAR.length / 2, CAR.width / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: each driver reads apart — Comet is a wedge, Blaze a long nose,
  // Violet a rounded coupe, Fern a boxy hatch.
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  if (d.number === 7) {
    ctx.moveTo(CAR.length / 2, 0);
    ctx.lineTo(CAR.length / 2 - 12, -CAR.width / 2);
    ctx.lineTo(-CAR.length / 2 + 6, -CAR.width / 2 + 2);
    ctx.lineTo(-CAR.length / 2, 0);
    ctx.lineTo(-CAR.length / 2 + 6, CAR.width / 2 - 2);
    ctx.lineTo(CAR.length / 2 - 12, CAR.width / 2);
  } else if (d.number === 23) {
    ctx.moveTo(CAR.length / 2 + 4, -6);
    ctx.lineTo(CAR.length / 2 - 20, -CAR.width / 2);
    ctx.lineTo(-CAR.length / 2, -CAR.width / 2 + 3);
    ctx.lineTo(-CAR.length / 2, CAR.width / 2 - 3);
    ctx.lineTo(CAR.length / 2 - 20, CAR.width / 2);
    ctx.lineTo(CAR.length / 2 + 4, 6);
  } else if (d.number === 41) {
    ctx.ellipse(0, 0, CAR.length / 2, CAR.width / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.color;
  ctx.beginPath();
  if (d.number === 7) {
    ctx.moveTo(CAR.length / 2 - 3, 0);
    ctx.lineTo(CAR.length / 2 - 14, -CAR.width / 2 + 3);
    ctx.lineTo(-CAR.length / 2 + 8, -CAR.width / 2 + 4);
    ctx.lineTo(-CAR.length / 2 + 2, 0);
    ctx.lineTo(-CAR.length / 2 + 8, CAR.width / 2 - 4);
    ctx.lineTo(CAR.length / 2 - 14, CAR.width / 2 - 3);
  } else if (d.number === 23) {
    ctx.moveTo(CAR.length / 2 + 1, -5);
    ctx.lineTo(CAR.length / 2 - 20, -CAR.width / 2 + 3);
    ctx.lineTo(-CAR.length / 2 + 3, -CAR.width / 2 + 5);
    ctx.lineTo(-CAR.length / 2 + 3, CAR.width / 2 - 5);
    ctx.lineTo(CAR.length / 2 - 20, CAR.width / 2 - 3);
    ctx.lineTo(CAR.length / 2 + 1, 5);
  } else if (d.number === 41) {
    ctx.ellipse(-1, 0, CAR.length / 2 - 3, CAR.width / 2 - 3, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(-CAR.length / 2 + 3, -CAR.width / 2 + 3, CAR.length - 6, CAR.width - 6);
  }
  ctx.closePath();
  ctx.fill();
  // Cabin + rear wing.
  ctx.fillStyle = '#18202a';
  ctx.fillRect(-8, -8, 16, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-6, -6, 8, 12);
  ctx.fillStyle = d.dark;
  ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 5, CAR.width + 2);
  // Number roundel on the roof.
  ctx.fillStyle = '#f5f1e2';
  ctx.beginPath();
  ctx.arc(6, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(d.number), 6, 0.5);
  // Drift smoke from the rear wheels, sparks when scraping the wall.
  if (car.drifting) {
    addSmoke(car.x - Math.cos(car.angle) * 18, car.y - Math.sin(car.angle) * 18, -car.vx, -car.vy);
  }
  if (car.scrape > 0.6) addSparks(car.x, car.y);
  ctx.restore();
}

function drawParticles(ctx) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(230,230,225,${(a * 0.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,190,60,${a.toFixed(3)})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawHud(ctx, race) {
  const p = race.player;
  const pos = playerPosition(race);
  const lap = Math.min(p.lap + 1, LAPS);
  const speedKmh = Math.round(Math.abs(p.speed) * 0.9);
  ctx.textBaseline = 'alphabetic';

  // Top left: lap + position.
  panel(ctx, 18, 16, 250, 86);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lap}/${LAPS}`, 34, 50);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.text;
  ctx.fillText(`${ordinal(pos)}  /  4`, 34, 82);

  // Top right: speed.
  panel(ctx, VIEW.width - 218, 16, 200, 86);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 40px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(speedKmh), VIEW.width - 52, 58);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('km/h', VIEW.width - 52, 84);
  ctx.fillStyle = speedKmh > 260 ? '#ff5a3c' : '#7ed321';
  ctx.fillRect(VIEW.width - 40, 26, 10, 56);

  // Bottom left: race time + best lap.
  panel(ctx, 18, VIEW.height - 78, 300, 60);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TIME', 34, VIEW.height - 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(formatTime(race.time), 34, VIEW.height - 28);
  const best = bestLapMs(race);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('BEST LAP', 190, VIEW.height - 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(best === null ? '--:--.---' : formatLapMs(best), 190, VIEW.height - 28);

  drawMinimap(ctx, race);
}

function drawMinimap(ctx, race) {
  const w = 190;
  const h = 126;
  const x0 = VIEW.width - w - 18;
  const y0 = VIEW.height - h - 18;
  panel(ctx, x0, y0, w, h);
  const scale = Math.min((w - 24) / WORLD.width, (h - 24) / WORLD.height);
  const ox = x0 + (w - WORLD.width * scale) / 2;
  const oy = y0 + (h - WORLD.height * scale) / 2;
  ctx.strokeStyle = 'rgba(245,241,226,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= CENTER.length; i += 1) {
    const c = CENTER[i % CENTER.length];
    const x = ox + c[0] * scale;
    const y = oy + c[1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.driver.player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawCountdown(ctx, race) {
  const step = race.countStep;
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  // Three lights, then GO.
  for (let i = 0; i < 3; i += 1) {
    const lit = step > i;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, 150, 26, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.strokeStyle = 'rgba(255,59,48,0.5)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(step < 3 ? String(3 - Math.max(0, step)) : 'GO!', cx, 250);
}

function drawMessage(ctx, race) {
  ctx.textAlign = 'center';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillStyle = 'rgba(16,21,28,0.55)';
  ctx.fillText(race.message, VIEW.width / 2 + 3, 123);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(race.message, VIEW.width / 2, 120);
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('MAKE.FUN  •  EMBER RIDGE CIRCUIT', VIEW.width / 2, 92);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('EMBER RIDGE', VIEW.width / 2, 178);
  ctx.font = `800 84px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 262);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('3 laps  •  4 drivers  •  one ridge, no brakes till the hairpin', VIEW.width / 2, 312);
  // The grid, left to right.
  const names = race.cars.map((c) => `${c.driver.number}  ${c.driver.name}`).join('      ');
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(names, VIEW.width / 2, 352);
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 250, 396, 500, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', VIEW.width / 2, 438);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Steer ← → or A / D   •   Accelerate ↑ or W   •   Brake ↓ or S   •   M mute   •   R restart', VIEW.width / 2, 520);
  ctx.fillText('Stay on the asphalt. The grass is slow, the wall is slower.', VIEW.width / 2, 552);
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const p = race.player;
  const pos = playerPosition(race);
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `P${pos} — RACE OVER`, VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(`Your time ${formatTime(p.finishTime)}   •   Best lap ${formatLapMs(bestLapMs(race))}`, VIEW.width / 2, 196);
  // Standings table.
  const x0 = VIEW.width / 2 - 280;
  const y0 = 240;
  panel(ctx, x0, y0, 560, 44 + race.standings.length * 44);
  ctx.textAlign = 'left';
  race.standings.forEach((car, i) => {
    const y = y0 + 44 + i * 44;
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(x0 + 34, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(`${i + 1}.  ${car.driver.name}  #${car.driver.number}`, x0 + 58, y + 8);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', x0 + 520, y + 8);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Press R or Enter to race again', VIEW.width / 2, y0 + 44 + race.standings.length * 44 + 44);
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export { TRACK_LENGTH };
