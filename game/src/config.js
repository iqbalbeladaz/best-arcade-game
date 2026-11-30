// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MOTH = {
  radius: 15,
  accel: 1500,
  maxSpeed: 380,
  drag: 2.6,
  dashSpeed: 760,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerable: 1.6,
  knockback: 420,
};

export const LIVES = 3;

/** Pollen orbs: the everyday pick-up. Golden sun-orbs are the risk-reward prize. */
export const ORB = {
  radius: 11,
  points: 10,
  goldenRadius: 15,
  goldenPoints: 50,
  spawnInterval: 0.85,
  maxOnField: 9,
  goldenInterval: 13,
};

export const BAT = {
  radius: 16,
  baseSpeed: 148,
  speedPerWave: 20,
  maxSpeed: 330,
  turnRate: 3.4,
  maxOnField: 7,
  spawnInterval: 3.2,
};

/** Combo: each pollen collected within COMBO_WINDOW seconds of the last keeps the chain. */
export const COMBO = { window: 2.5, step: 0.25, maxCombo: 20 };

/** A wave clears when this many pollen orbs are gathered; the quota grows each wave. */
export const WAVE = { baseQuota: 6, quotaPerWave: 2, clearBonus: 100, clearBonusPerWave: 25 };

export const NEAR_MISS = { distance: 52, clearDistance: 100, points: 15 };

/** How many sparks and floating texts can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = { orbs: 16, bats: 8, particles: 160, floaters: 24, stars: 90 };

export const PALETTE = {
  backdrop: '#070a1a',
  skyTop: '#0d1330',
  skyBottom: '#1a1440',
  groundGlow: '#241a4d',
  moth: '#ffc94d',
  mothWing: '#ffd97a',
  mothWingDark: '#f0a832',
  mothBody: '#3a2b12',
  orb: '#ffe066',
  orbGlow: '#ffdf5e',
  golden: '#ff9f1c',
  goldenGlow: '#ffb347',
  bat: '#241d3d',
  batWing: '#1a1430',
  batEye: '#ff4d6d',
  text: '#f4f1ff',
  muted: '#9a94c2',
  accent: '#4de3c2',
  danger: '#ff5d73',
  panel: '#141a38',
  panelEdge: '#2e3a6e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-moth.best';
