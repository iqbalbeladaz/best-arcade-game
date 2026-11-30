// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (seek the nearest
// pollen, keep clear of bats, dash when one closes in), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_GOLDEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 64;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How close a bat must be before the careful pilot dashes away from it. */
const DASH_DISTANCE = 110;
/** How close a bat must be before the hurried pilot even notices it. */
const SLOPPY_DISTANCE = 64;

/** The pilot's steering: toward the nearest orb, pushed away from every close bat. */
function autopilot(state, careful) {
  const moth = state.moth;
  let orb = null;
  let orbScore = Infinity;
  for (let index = 0; index < state.orbs.length; index += 1) {
    const candidate = state.orbs[index];
    if (!candidate.active) continue;
    const dx = candidate.x - moth.x;
    const dy = candidate.y - moth.y;
    const distance = Math.hypot(dx, dy) - (candidate.kind === KIND_GOLDEN ? 60 : 0);
    if (distance < orbScore) {
      orbScore = distance;
      orb = candidate;
    }
  }
  let steerX = 0;
  let steerY = 0;
  if (orb !== null) {
    const dx = orb.x - moth.x;
    const dy = orb.y - moth.y;
    const distance = Math.hypot(dx, dy) || 1;
    steerX = dx / distance;
    steerY = dy / distance;
  } else {
    steerX = (FIELD.width / 2 - moth.x) / FIELD.width;
    steerY = (FIELD.height / 2 - moth.y) / FIELD.height;
  }
  let dash = false;
  const avoidRange = careful ? 190 : SLOPPY_DISTANCE + 40;
  for (let index = 0; index < state.bats.length; index += 1) {
    const bat = state.bats[index];
    if (!bat.active) continue;
    const dx = moth.x - bat.x;
    const dy = moth.y - bat.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < avoidRange) {
      const push = (avoidRange - distance) / avoidRange;
      steerX += (dx / distance) * push * 2.4;
      steerY += (dy / distance) * push * 2.4;
    }
    if (careful && distance < DASH_DISTANCE) dash = true;
  }
  const length = Math.hypot(steerX, steerY) || 1;
  return { steer: { x: steerX / length, y: steerY / length }, dash };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0, isNewBest: false };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const pilot = autopilot(world.state, true);
      if (world.step(STEP, pilot.steer, pilot.dash, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score, isNewBest: false };
  }
  if (name === 'wave') {
    for (let index = 0; index < WAVE_SECONDS / STEP; index += 1) {
      const pilot = autopilot(world.state, true);
      if (world.step(STEP, pilot.steer, pilot.dash, false) & EVENT_OVER) break;
      if (world.state.wave >= 4) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score, isNewBest: false };
  }
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const pilot = autopilot(world.state, false);
    if (world.step(STEP, pilot.steer, false, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, isNewBest: true };
}
