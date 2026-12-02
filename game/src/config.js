// Ember Ridge Grand Prix — every tuning number, colour and the circuit itself.
// The playfield is a fixed world (2400 x 1600); the renderer scales and pans a
// camera over it, so no rule below depends on the screen size.

export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps of a race, and the drivers on the grid (player first). */
export const LAPS = 3;

export const DRIVERS = [
  { name: 'Comet',  color: '#19c2b8', dark: '#0e7d77', number: 7,  player: true,  topSpeed: 342, accel: 235, grip: 7.0, skill: 1.0 },
  { name: 'Blaze',  color: '#ff7a1a', dark: '#b34d05', number: 23, player: false, topSpeed: 338, accel: 228, grip: 6.6, skill: 0.97 },
  { name: 'Violet', color: '#9b5cff', dark: '#5f2fb0', number: 41, player: false, topSpeed: 330, accel: 222, grip: 6.4, skill: 0.93 },
  { name: 'Fern',   color: '#7ed321', dark: '#4d8a10', number: 88, player: false, topSpeed: 322, accel: 216, grip: 6.2, skill: 0.88 },
];

/**
 * The Ember Ridge Circuit, clockwise, as control points of a closed Catmull-Rom
 * spline. Start/finish sits on the long southern straight; the lap then runs
 * through the Turn 1 right-hander, the high northern sweepers, the S-curves and
 * the western hairpin before the straight again — a shape you can read at a glance.
 */
export const TRACK_POINTS = [
  [350, 1150],
  [720, 1300],
  [1300, 1330],
  [1850, 1250],
  [2100, 1050],
  [2050, 700],
  [1850, 450],
  [1400, 380],
  [1100, 520],
  [800, 360],
  [450, 420],
  [300, 700],
  [380, 950],
];

export const TRACK = {
  /** Half the asphalt width, in world units. */
  halfWidth: 58,
  /** How far past the asphalt a car may run before the wall stops it. */
  runoff: 26,
  /** Samples per spline segment when the centreline is baked. */
  samplesPerSegment: 24,
};

/** A car is 46 long, 24 wide; collision radius is a little smaller than half its length. */
export const CAR = { length: 46, width: 24, radius: 20 };

export const PHYSICS = {
  /** Top speed is per driver; these are the shared limits. */
  reverseSpeed: 120,
  brake: 420,
  /** Steering rate at full lock, radians per second, scaled by speed below. */
  steerRate: 2.6,
  /** Below this speed steering barely bites; above it, full lock. */
  steerFullAt: 140,
  /** How fast velocity is pulled toward the heading (per second): tarmac vs grass. */
  gripRoad: 1.0,
  gripOffroad: 0.42,
  /** Extra drag off the asphalt, and the wall scrape that stops a runaway. */
  dragRoad: 0.12,
  dragOffroad: 0.85,
  wallBounce: 0.35,
  /** Steering while hard on the throttle at speed breaks the rear loose: drift. */
  driftSpeed: 235,
  driftGrip: 0.45,
};

export const RACE = {
  /** Countdown lights, seconds apart, then GO. */
  countStep: 0.9,
  /** False starts are impossible: the cars are held until GO. */
  /** Seconds a car may sit still after GO before the autopilot nudges it (shots only). */
  /** Rubber-band: rivals within this gap to the player gain a little top speed. */
  rubberBandGap: 420,
  rubberBandBoost: 12,
};

export const PALETTE = {
  grass: '#3d7a34',
  grassDark: '#356b2d',
  grassLight: '#478a3c',
  dirt: '#8a6a42',
  asphalt: '#3a3f47',
  asphaltEdge: '#e8e4d8',
  kerbRed: '#d8402e',
  kerbWhite: '#f2ede0',
  line: '#f5f1e2',
  startLine: '#111111',
  wall: '#c8b48a',
  water: '#2e6f8e',
  sand: '#d9c27a',
  hud: '#10151c',
  hudPanel: 'rgba(12, 17, 24, 0.78)',
  text: '#f4f6f8',
  muted: '#a9b2bd',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'ember-ridge.best-lap-ms';
