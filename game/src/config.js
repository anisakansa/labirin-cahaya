// Labirin Cahaya — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** Height of the HUD bar across the top of the screen. */
export const HUD_HEIGHT = 64;

/** Pixels of one maze cell. */
export const CELL = 32;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds to glide from one cell to the next. */
export const MOVE_SECONDS = 0.13;

/** Lives at the start of a run. */
export const LIVES = 3;

/** Time penalty, in seconds, for stepping on a spike trap. */
export const TRAP_PENALTY_SECONDS = 5;

/** Seconds of invulnerability after a trap hit. */
export const TRAP_INVULNERABLE = 1.5;

/** Score for one light gem. */
export const GEM_POINTS = 100;

/** Score for finishing a level, before the time bonus. */
export const LEVEL_POINTS = 500;

/** Seconds of play the level-clear time bonus is measured against. */
export const LEVEL_PAR_SECONDS = 90;

/** The four levels of one run: maze size, keys, gems, traps and bombs. */
export const LEVEL_TABLE = [
  { cols: 21, rows: 13, keys: ['red'], gems: 4, traps: 2, portals: 1, bombs: 1 },
  { cols: 29, rows: 17, keys: ['red', 'blue'], gems: 7, traps: 4, portals: 2, bombs: 2 },
  { cols: 37, rows: 21, keys: ['red', 'blue', 'gold'], gems: 10, traps: 6, portals: 2, bombs: 3 },
  { cols: 41, rows: 25, keys: ['red', 'blue', 'gold'], gems: 12, traps: 8, portals: 3, bombs: 3 },
];

/** Key and door colours, by colour name. */
export const KEY_COLORS = {
  red: '#ff5a5a',
  blue: '#4da3ff',
  gold: '#ffd34d',
};

export const PALETTE = {
  backdrop: '#0b0e1a',
  hud: '#10142a',
  hudBorder: '#2a3358',
  floorA: '#171c2e',
  floorB: '#1a2036',
  floorSeen: '#12162a',
  wall: '#3b4a7a',
  wallTop: '#6f7fd0',
  wallEdge: '#232c52',
  player: '#4ef0e0',
  playerTrail: '#1d7f78',
  exit: '#ffd34d',
  exitRing: '#fff3c4',
  gem: '#7df9ff',
  portal: '#b678ff',
  trap: '#ff3d5e',
  bomb: '#ff9f43',
  text: '#eef1f5',
  muted: '#9aa3c0',
  gold: '#ffd34d',
  danger: '#ff5a6e',
  panel: '#141830',
  panelBorder: '#3a4470',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'labirin-cahaya.best';

/** Fixed base seed: every level's maze is generated from it, so the same seed
 *  always builds the same run and the screenshots are reproducible. */
export const BASE_SEED = 20261212;
