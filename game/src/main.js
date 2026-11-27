// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one, and slower still during the brief
// slow-motion after a hit), and the renderer paints what is there. The game moves between
// four screens: title (over an attract run), play, paused and game over. World events are
// turned into sounds and screen-reader announcements here, nowhere else.
//
// ?seed=N fixes the spawning pattern. ?shot=title|farm|kitchen|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, LIVES, STAGE_NAMES, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_CORN, EVENT_FLAME, EVENT_GRAB, EVENT_HIT, EVENT_JUMP, EVENT_LAND,
  EVENT_OVER, EVENT_SPOTTED, EVENT_STAGE, EVENT_STUMBLE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** How much time dilates while the world is in its post-hit slow-motion. */
const SLOWMO_SCALE = 0.35;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let jumpQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    jumpQueued = false;
    screen = SCREEN_PLAY;
    audio.startMusic();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Reach the forest.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopMusic();
    if (world.state.escaped) {
      audio.escape();
      announce(`Escaped! Score ${Math.floor(world.state.score)}.`);
    } else {
      audio.grab();
      announce(`Caught. Score ${Math.floor(world.state.score)}.`);
    }
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
  }

  function playEvents(events) {
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_LAND) audio.land();
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_STUMBLE) audio.land();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_GRAB) audio.grab();
    if (events & EVENT_SPOTTED) {
      audio.spotted();
      announce('Spotted! The farmer is sprinting.');
    }
    if (events & EVENT_FLAME) audio.flame();
    if (events & EVENT_STAGE) {
      audio.gobble();
      announce(`Now entering ${STAGE_NAMES[world.state.stage]}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_JUMP) jumpQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    audio.setMuted(input.isMuted());
  }

  function stepOnce() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { steer: 0, duck: false, sprint: false }, false, true);
      return;
    }
    const wantJump = jumpQueued;
    jumpQueued = false;
    const events = world.step(STEP, input.steering(), wantJump, false);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & (EVENT_HIT | EVENT_GRAB)) {
      const lives = world.state.turkey.lives;
      announce(lives === 1 ? 'Hit. 1 life left.' : `Hit. ${lives} lives left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let frameSeconds = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (world.state.slowmoT > 0 && screen === SCREEN_PLAY) frameSeconds *= SLOWMO_SCALE;
    accumulator += frameSeconds;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the farmer close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble and Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
