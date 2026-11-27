// Every tuning number and colour for Gobble & Run in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the size of the screen the game happens to be shown on.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The whole escape, in metres: three stages of STAGE_LENGTH, then the forest edge. */
export const STAGE_LENGTH = 800;
export const STAGE_COUNT = 3;
export const ESCAPE_DISTANCE = STAGE_LENGTH * STAGE_COUNT;

/** Stage names by index: 0 the farmyard, 1 the barn, 2 the kitchen. */
export const STAGE_NAMES = ['THE FARMYARD', 'THE BARN', 'THE KITCHEN'];

export const TURKEY = {
  /** Where the turkey sits on screen: it runs in place and the world scrolls past it. */
  homeX: 330,
  /** How far it may stray from home, each way, to dodge or to reach a hiding place. */
  roam: 190,
  width: 84,
  height: 62,
  duckHeight: 40,
  /** Scroll speeds in px/s: a trot, and a sprint while stamina lasts. */
  trotSpeed: 305,
  sprintSpeed: 445,
  /** Sideways speed in px/s when the player steers. */
  steerSpeed: 430,
  jumpVelocity: 880,
  gravity: 2350,
  /** Stamina: drains while sprinting, returns while not, a little faster when ducking. */
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 17,
  staminaDuckRegen: 26,
  /** Seconds of mercy after a hit, blinking, while nothing can hurt the turkey again. */
  invulnerable: 1.6,
};

export const FARMER = {
  width: 74,
  height: 128,
  /** The gap, in px of screen space, at which his hands close on the turkey. */
  grabGap: 26,
  /**
   * His speed is the turkey's trot plus a bonus, by what he is doing: chasing in plain
   * sight he is faster than a trot but slower than a sprint, so sprinting opens the gap
   * and trotting in the open does not. While he searches he first hurries to the spot,
   * then dawdles (a lag, not a bonus) while he looks around; trailing, he jogs behind.
   */
  chaseBonus: 46,
  spottedBonus: 34,
  stageBonus: 6,
  searchRunBonus: 30,
  searchLookLag: 120,
  trailLag: 26,
  /** The most gap he can ever have; past it he is off screen and out of mind. */
  maxGap: 460,
  /** Where he starts, and where a grab throws him back to. */
  startGap: 340,
  grabResetGap: 330,
  /** Seconds he spends at the last seen spot, turning this way and that, before giving up. */
  searchSeconds: 2.6,
};

export const SPOTTED = {
  /** Per second gained in plain sight, and lost again while hidden. */
  rise: 0.55,
  fall: 0.85,
  /** Sprinting is noisy: sight of a sprinting turkey fills the meter faster. */
  sprintBonus: 0.35,
};

/** Score: a point a metre, bonuses for close calls and for corn. */
export const SCORE = { perMetre: 1, corn: 25, nearMiss: 15 };

export const LIVES = 3;

/** Corn cobs scattered on the run: points and a bite of stamina each. */
export const CORN = { size: 26, stamina: 16 };

/** Oven flame bursts: a warning glow, then flame, then a rest, on a seeded offset. */
export const OVEN = { warnSeconds: 0.9, burstSeconds: 0.85, restSeconds: 1.7, width: 96, height: 118 };

/** Swinging carving knives: pendulum length, swing arc and period by stage tuning in world.js. */
export const KNIFE = { bladeLength: 92, width: 30 };

/** How many particles (feathers, leaves, dust) can exist at once; the pool is allocated once. */
export const PARTICLE_POOL = 240;

export const PALETTE = {
  sky: ['#f7b733', '#fc4a1a'],
  farmSkyTop: '#ffd98a',
  farmSkyBottom: '#f79d5a',
  barnSkyTop: '#5a3a2e',
  barnSkyBottom: '#8a5a34',
  kitchenSkyTop: '#3d2b33',
  kitchenSkyBottom: '#6e4536',
  forestSkyTop: '#ffe9a8',
  forestSkyBottom: '#a8c686',
  hillFar: '#c96f3b',
  hillNear: '#a34d28',
  ground: '#8a5a2e',
  groundDark: '#6f4520',
  barnWall: '#7a4630',
  barnWallDark: '#5f3421',
  kitchenWall: '#4c3436',
  kitchenTile: '#6b4a44',
  turkeyBody: '#8a5230',
  turkeyWing: '#6f3d20',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#b03a2e', '#7a3b1e'],
  turkeyHead: '#a9bfd0',
  turkeyBeak: '#f2a03c',
  wattle: '#e5534b',
  farmerShirt: '#b03a2e',
  farmerOveralls: '#33526e',
  farmerSkin: '#e8b08a',
  farmerHat: '#d9a441',
  hay: '#e3b94e',
  hayDark: '#c79a35',
  crate: '#9a6a38',
  crateDark: '#77512a',
  corn: '#f2c94c',
  cornHusk: '#7fae4c',
  ovenBody: '#3a3f4a',
  ovenDoor: '#23262e',
  flame: ['#f7b733', '#fc4a1a', '#e5534b'],
  knifeBlade: '#cfd6df',
  knifeHandle: '#5a3a22',
  panel: 'rgba(26,15,10,0.72)',
  text: '#fff6e8',
  muted: '#d8b48f',
  accent: '#f2c94c',
  danger: '#e5534b',
  stamina: '#7fae4c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-and-run.best';
