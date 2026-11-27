// The screenshot scenes behind ?shot=title|farm|kitchen|end. Each plays the real rules
// forward from a fresh world, steered by a simple autopilot (run, hop what can be hopped,
// duck under knives and behind cover when the farmer is close), so a frame is what a short
// game really looks like — and the same seed always gives the same frame. The kitchen
// scene is a long run: the pilot is quietly kept alive on the way there (its lives are
// topped back up), then left to play honestly once the tiles are in sight. The end scene's
// pilot is reckless — all sprint, no dodging — and is caught, as a hurried player is.

import { FIELD, STAGE_LENGTH, TURKEY } from './config.js';
import { EVENT_OVER, KIND_FENCE, KIND_HAY, KIND_CRATE, KIND_KNIFE, KIND_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const TITLE_SECONDS = 4;
const FARM_SECONDS = 13;
const KITCHEN_TARGET = STAGE_LENGTH * 2 + 150; // metres: inside the kitchen, a little way in
const MAX_STEPS = 24000;

/** The nearest entity of any of `kinds` whose left edge is within `ahead` px of the bird. */
function nearestAhead(state, kinds, ahead) {
  const centre = state.turkey.x + state.turkey.width / 2;
  let best = null;
  let bestDist = ahead;
  for (const e of state.entities) {
    if (!kinds.includes(e.kind)) continue;
    const dist = e.worldX - state.scroll + e.w / 2 - centre;
    if (dist > -20 && dist < bestDist) {
      best = e;
      bestDist = dist;
    }
  }
  return best;
}

/** One step of the honest pilot: { steering, jump } for the world. */
function pilot(state) {
  const t = state.turkey;
  const steering = { steer: 0, duck: false, sprint: false };
  let jump = false;
  // Drift back toward home when nothing needs doing.
  if (t.offsetX > 24) steering.steer = -1;
  else if (t.offsetX < -24) steering.steer = 1;

  // The farmer is close and there is cover ahead: get behind it and duck.
  const cover = nearestAhead(state, [KIND_HAY, KIND_CRATE], 460);
  if (state.farmer.gap < 280 && cover !== null) {
    const coverCentre = cover.worldX - state.scroll + cover.w / 2;
    const centre = t.x + t.width / 2;
    if (Math.abs(coverCentre - centre) > 14) steering.steer = coverCentre > centre ? 1 : -1;
    else steering.duck = true;
    return { steering, jump };
  }
  // No cover in reach and he is right behind: sprint for the next one.
  if (state.farmer.gap < 140 && cover === null) steering.sprint = true;

  const hazard = nearestAhead(state, [KIND_FENCE, KIND_OVEN, KIND_KNIFE, KIND_HAY, KIND_CRATE], 300);
  if (hazard !== null) {
    const dist = hazard.worldX - state.scroll + hazard.w / 2 - (t.x + t.width / 2);
    if (hazard.kind === KIND_KNIFE) {
      if (dist < 170 && dist > -30) steering.duck = true;
    } else if (hazard.kind === KIND_OVEN) {
      if (dist < 128 && t.grounded) jump = true;
    } else if (dist < 104 && t.grounded) {
      jump = true;
    }
  }
  return { steering, jump };
}

/** The reckless pilot of the end scene: sprints, never dodges, never hides. */
function reckless(state) {
  return { steering: { steer: 0, duck: false, sprint: true }, jump: false };
}

/** A few calm steps so flashes and shakes settle before the frame is taken. The bird
 * stays ducked only while it is actually behind cover; otherwise it trots, so the frame
 * shows a runner, not a crouch. */
function settle(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, { steer: 0, duck: world.state.turkey.hidden, sprint: false }, false);
  }
  world.state.shakeT = 0;
  world.state.flashT = 0;
  world.state.slowmoT = 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Names: title, farm, kitchen, end; any other name is the title.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'farm' || name === 'kitchen') {
    const target = name === 'farm' ? FARM_SECONDS / STEP : MAX_STEPS;
    for (let i = 0; i < target; i += 1) {
      const { steering, jump } = pilot(state);
      world.step(STEP, steering, jump, false);
      if (name === 'kitchen') {
        if (state.turkey.lives < 3) {
          state.turkey.lives = 3;
          state.turkey.invulnerableT = 0;
        }
        if (state.distance >= KITCHEN_TARGET && i > 60 * 8) break;
      }
      if (state.over !== null) break;
    }
    settle(world, 0.7);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < MAX_STEPS; i += 1) {
      const { steering, jump } = reckless(state);
      if (world.step(STEP, steering, jump, false) & EVENT_OVER) break;
    }
    settle(world, 0.3);
    return { screen: state.over !== null ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(state.score) };
  }
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { steer: 0, duck: false, sprint: false }, false, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
