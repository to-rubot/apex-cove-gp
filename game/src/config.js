// Every tuning number and colour for APEX COVE GP in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const RACE = {
  laps: 3,
  rivals: 3,
  countdown: 3.2,
};

/** Car handling, in logical pixels and seconds. Top speed reads about 238 km/h. */
export const CAR = {
  length: 34,
  width: 17,
  accel: 265,
  brake: 420,
  reverseMax: 70,
  maxSpeed: 330,
  nitroMaxSpeed: 430,
  drag: 0.55,
  rollingDrag: 26,
  steerRate: 2.65,
  grip: 9.5,
  driftGrip: 3.1,
  offroadMaxSpeed: 118,
  offroadDrag: 2.4,
  nitroBurn: 34,
  nitroFromDrift: 26,
  nitroFromPad: 55,
  boostPadTime: 0.9,
};

export const PALETTE = {
  grass: '#2e7d46',
  grassDark: '#27703d',
  sand: '#d9c27a',
  water: '#1d6f8e',
  waterDark: '#185d79',
  road: '#3c4148',
  roadEdge: '#e8e6df',
  kerbRed: '#d64541',
  kerbWhite: '#f4f1e8',
  player: '#12c2b2',
  playerDark: '#0a7d74',
  rivals: ['#ef476f', '#ffd23f', '#9b5de5'],
  rivalDark: ['#a92c4d', '#c79a17', '#65359c'],
  panel: 'rgba(10, 22, 18, 0.78)',
  panelLine: 'rgba(255,255,255,0.16)',
  text: '#f2f7f2',
  muted: '#a9bfae',
  accent: '#ffd23f',
  nitro: '#38bdf8',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap and best total time are kept between visits (this browser only). */
export const BEST_KEY = 'apex-cove-gp.best';
