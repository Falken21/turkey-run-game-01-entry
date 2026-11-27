// The world: everything that is not the turkey or the farmer. It scrolls the three stages
// past the bird, spawns hiding places, obstacles, ovens, knives and corn from the seeded
// random, resolves collisions, keeps score and distance, runs the particle pool, and says
// through event flags what just happened (the loop turns those into sound and announcements).
//
// Distances: the world is measured in pixels; PX_PER_METRE of them make a metre of the
// score and of the stage lengths in config.js.

import {
  CORN, ESCAPE_DISTANCE, FARMER, FIELD, KNIFE, OVEN, PARTICLE_POOL, SCORE, STAGE_COUNT, STAGE_LENGTH, TURKEY,
} from './config.js';
import { createTurkey, TURKEY_JUMPED, TURKEY_LANDED } from './turkey.js';
import { createFarmer, FARMER_GAVE_UP, FARMER_SEARCHING, FARMER_SPOTTED } from './farmer.js';

export const PX_PER_METRE = 25;

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_CORN = 4;
export const EVENT_GRAB = 8;
export const EVENT_STUMBLE = 16;
export const EVENT_STAGE = 32;
export const EVENT_NEAR_MISS = 64;
export const EVENT_JUMP = 128;
export const EVENT_LAND = 256;
export const EVENT_SPOTTED = 512;
export const EVENT_FLAME = 1024;

export const KIND_HAY = 'hay';
export const KIND_CRATE = 'crate';
export const KIND_FENCE = 'fence';
export const KIND_BARREL = 'barrel';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_FALLKNIFE = 'fallknife';
export const KIND_CORN = 'corn';

const SIZES = {
  [KIND_HAY]: { w: 96, h: 58 },
  [KIND_CRATE]: { w: 78, h: 64 },
  [KIND_FENCE]: { w: 112, h: 36 },
  [KIND_BARREL]: { w: 56, h: 66 },
  [KIND_OVEN]: { w: OVEN.width, h: OVEN.height },
  [KIND_KNIFE]: { w: 44, h: 230 },
  [KIND_FALLKNIFE]: { w: 30, h: 84 },
  [KIND_CORN]: { w: CORN.size, h: CORN.size },
};
/** Kinds the turkey can hide behind by ducking: the farmer's line of sight stops at these. */
const HIDING = new Set([KIND_HAY, KIND_CRATE]);
/** Kinds that trip the bird up when run into at ground level. */
const SOLID = new Set([KIND_HAY, KIND_CRATE, KIND_FENCE, KIND_BARREL]);
/** How close, in px of gap, the farmer must be before he can see the turkey at all. */
const SIGHT_RANGE = 430;

let nextEntityId = 1;

export function createWorld(random) {
  const turkey = createTurkey();
  const farmer = createFarmer();
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, colour: '#fff', grav: 0, shape: 'dot' });
  }

  const state = {
    turkey,
    farmer,
    particles,
    entities: [],
    /** World pixels scrolled so far; an entity's screen x is its worldX minus this. */
    scroll: 0,
    distance: 0,
    score: 0,
    stage: 0,
    time: 0,
    /** Seconds of stumble left: the world crawls and the farmer closes in. */
    slowT: 0,
    shakeT: 0,
    flashT: 0,
    slowmoT: 0,
    /** null while running; 'caught' or 'escaped' when the run has ended. */
    over: null,
    escaped: false,
  };

  let nextSpawnX = 700;
  let fallKnifeT = 3.2;
  let ambientT = 0.4;

  function spawnParticle(x, y, options) {
    const p = particles.find((q) => !q.active);
    if (p === undefined) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = options.vx ?? 0;
    p.vy = options.vy ?? 0;
    p.maxLife = options.life ?? 0.7;
    p.life = p.maxLife;
    p.size = options.size ?? 4;
    p.colour = options.colour ?? '#ffffff';
    p.grav = options.grav ?? 500;
    p.shape = options.shape ?? 'feather';
  }

  function burstFeathers(x, y, count) {
    const colours = ['#a0522d', '#d2691e', '#e8a33c', '#f5e0c0'];
    for (let i = 0; i < count; i += 1) {
      spawnParticle(x, y, {
        vx: random.range(-190, 190),
        vy: random.range(-260, -30),
        life: random.range(0.5, 1.1),
        size: random.range(4, 8),
        colour: colours[random.int(0, colours.length - 1)],
        grav: 620,
        shape: 'feather',
      });
    }
  }

  function addEntity(kind, worldX, extra = {}) {
    const size = SIZES[kind];
    const entity = {
      id: nextEntityId,
      kind,
      worldX,
      w: size.w,
      h: size.h,
      hitDone: false,
      nearMissDone: false,
      phase: random.range(0, Math.PI * 2),
      ...extra,
    };
    nextEntityId += 1;
    state.entities.push(entity);
    return entity;
  }

  /** Choose and place the next thing ahead, by stage; nextSpawnX walks forward. */
  function spawnNext() {
    const stage = Math.min(STAGE_COUNT - 1, Math.floor(nextSpawnX / PX_PER_METRE / STAGE_LENGTH));
    const roll = random.next();
    let kind;
    let gapAfter;
    if (stage === 0) {
      if (roll < 0.34) kind = KIND_HAY;
      else if (roll < 0.58) kind = KIND_FENCE;
      else if (roll < 0.68) kind = KIND_CRATE;
      else kind = KIND_CORN;
      gapAfter = random.range(300, 560);
    } else if (stage === 1) {
      if (roll < 0.30) kind = KIND_CRATE;
      else if (roll < 0.52) kind = KIND_BARREL;
      else if (roll < 0.64) kind = KIND_FENCE;
      else if (roll < 0.72) kind = KIND_HAY;
      else kind = KIND_CORN;
      gapAfter = random.range(320, 580);
    } else {
      if (roll < 0.24) kind = KIND_CRATE;
      else if (roll < 0.46) kind = KIND_OVEN;
      else if (roll < 0.68) kind = KIND_KNIFE;
      else if (roll < 0.78) kind = KIND_BARREL;
      else kind = KIND_CORN;
      gapAfter = random.range(360, 620);
    }
    if (kind === KIND_CORN) {
      // A trail of cobs, some at hopping height.
      const count = random.int(3, 5);
      const hop = random.chance(0.4);
      for (let i = 0; i < count; i += 1) {
        addEntity(KIND_CORN, nextSpawnX + i * 44, { lift: hop ? 74 + Math.sin((i / (count - 1)) * Math.PI) * 26 : 0 });
      }
      nextSpawnX += count * 44 + gapAfter;
      return;
    }
    const entity = addEntity(kind, nextSpawnX);
    if (kind === KIND_OVEN) entity.cycle = random.range(0, OVEN.warnSeconds + OVEN.burstSeconds + OVEN.restSeconds);
    if (kind === KIND_KNIFE) entity.period = random.range(1.7, 2.3);
    nextSpawnX += entity.w + gapAfter;
  }

  function ovenBurning(entity) {
    const cycle = OVEN.warnSeconds + OVEN.burstSeconds + OVEN.restSeconds;
    const t = (state.time + entity.cycle) % cycle;
    return t >= OVEN.warnSeconds && t < OVEN.warnSeconds + OVEN.burstSeconds ? 1 : t < OVEN.warnSeconds ? 0.5 : 0;
  }

  /** The turkey's box, shrunk a little in its favour. */
  function turkeyBox() {
    return {
      left: turkey.x + 8,
      right: turkey.x + turkey.width - 8,
      top: FIELD.groundY - turkey.lift - turkey.height,
      bottom: FIELD.groundY - turkey.lift,
      centreX: turkey.x + turkey.width / 2,
    };
  }

  function hurtTurkey(events, grab) {
    if (!turkey.hurt()) return events;
    burstFeathers(turkey.x + turkey.width / 2, FIELD.groundY - turkey.lift - 30, 16);
    state.shakeT = 0.4;
    state.flashT = 0.25;
    state.slowmoT = 0.5;
    if (grab) {
      farmer.onGrab();
      events |= EVENT_GRAB;
    } else {
      events |= EVENT_HIT;
    }
    if (turkey.lives <= 0) {
      state.over = 'caught';
      events |= EVENT_OVER;
    }
    return events;
  }

  function step(dt, steering, wantJump, attract = false) {
    let events = 0;
    state.time += dt;

    // The bird.
    const tev = turkey.update(dt, attract ? { steer: 0, duck: false, sprint: false } : steering, attract ? false : wantJump);
    if (tev & TURKEY_JUMPED) events |= EVENT_JUMP;
    if (tev & TURKEY_LANDED) events |= EVENT_LAND;

    // Scroll, distance, score.
    if (state.slowT > 0) state.slowT = Math.max(0, state.slowT - dt);
    const slowFactor = state.slowT > 0 ? 0.35 : 1;
    const speed = turkey.scrollSpeed() * slowFactor * (attract ? 0.6 : 1);
    state.scroll += speed * dt;
    const metres = (speed * dt) / PX_PER_METRE;
    state.distance += metres;
    state.score += metres * SCORE.perMetre;
    const stage = Math.min(STAGE_COUNT - 1, Math.floor(state.distance / STAGE_LENGTH));
    if (stage !== state.stage) {
      state.stage = stage;
      events |= EVENT_STAGE;
    }

    // Spawn ahead, cull behind.
    while (nextSpawnX < state.scroll + FIELD.width + 520) spawnNext();
    const turkeyWorldX = state.scroll + turkey.x + turkey.width / 2;
    state.entities = state.entities.filter((e) => e.worldX + e.w > state.scroll - 260);

    // Hiding: ducking, grounded, with a hiding place covering the bird's centre.
    const box = turkeyBox();
    turkey.hidden = false;
    if (turkey.ducking && turkey.grounded) {
      for (const e of state.entities) {
        if (!HIDING.has(e.kind)) continue;
        if (box.centreX > e.worldX - state.scroll - 6 && box.centreX < e.worldX - state.scroll + e.w + 6) {
          turkey.hidden = true;
          break;
        }
      }
    }

    // The farmer. On the title screen he just jogs along behind, at a fixed,
    // cinematic distance — the chase logic only runs in a real game.
    const sees = !turkey.hidden && farmer.gap <= SIGHT_RANGE && !attract;
    if (attract) {
      farmer.gap = 330;
      farmer.animPhase += dt * 9;
    } else {
      const fev = farmer.update(dt, {
        sees,
        sprinting: turkey.sprinting,
        turkeySpeed: speed,
        stage: state.stage,
      });
      if (fev & FARMER_SPOTTED) events |= EVENT_SPOTTED;
      // A grab needs eyes on the bird: a turkey ducked behind cover cannot be snatched
      // out of it sight unseen — he has to be looking at it when his hands close.
      if (sees && farmer.gap <= FARMER.grabGap && state.over === null) {
        events = hurtTurkey(events, true);
      }
    }

    // Falling knives in the barn and the kitchen: a warning, then down it comes.
    if (!attract && state.stage >= 1) {
      fallKnifeT -= dt;
      if (fallKnifeT <= 0) {
        fallKnifeT = random.range(2.8, 4.6);
        addEntity(KIND_FALLKNIFE, turkeyWorldX + random.range(-30, 130), { mode: 'warn', timer: 0.75, vy: 0 });
      }
    }

    // Entities: collisions and effects.
    for (const e of state.entities) {
      const screenX = e.worldX - state.scroll;
      if (screenX < -240 || screenX > FIELD.width + 240) {
        if (e.kind === KIND_FALLKNIFE && e.mode === 'warn') e.mode = 'gone';
        continue;
      }
      if (e.kind === KIND_CORN) {
        const cy = FIELD.groundY - (e.lift ?? 0) - CORN.size;
        if (!e.hitDone && box.right > screenX && box.left < screenX + e.w && box.bottom > cy && box.top < cy + CORN.size) {
          e.hitDone = true;
          e.w = 0;
          state.score += SCORE.corn;
          turkey.eatCorn();
          events |= EVENT_CORN;
          for (let i = 0; i < 5; i += 1) {
            spawnParticle(screenX + 13, cy + 10, { vx: random.range(-60, 60), vy: random.range(-120, -30), life: 0.4, size: 3, colour: '#f2c94c', grav: 300, shape: 'dot' });
          }
        }
        continue;
      }
      if (attract) continue;
      if (SOLID.has(e.kind)) {
        const overlaps = box.right > screenX + 4 && box.left < screenX + e.w - 4;
        const tooLow = turkey.lift < e.h - 6;
        if (overlaps && tooLow && !e.hitDone) {
          if (HIDING.has(e.kind) && turkey.ducking && turkey.grounded) {
            // Slipping behind cover is the whole point of it: no stumble.
          } else {
            e.hitDone = true;
            state.slowT = 0.55;
            events |= EVENT_STUMBLE;
            burstFeathers(box.centreX, FIELD.groundY - 20, 6);
          }
        }
        continue;
      }
      if (e.kind === KIND_OVEN) {
        const burning = ovenBurning(e);
        if (burning === 1) {
          if (!e.warned) {
            e.warned = true;
            events |= EVENT_FLAME;
          }
          const flameLeft = screenX + 8;
          const flameRight = screenX + e.w - 8;
          if (box.right > flameLeft && box.left < flameRight && box.bottom > FIELD.groundY - 104) {
            events = hurtTurkey(events, false);
          } else if (!e.nearMissDone && Math.abs(box.centreX - (screenX + e.w / 2)) < 130 && box.bottom > FIELD.groundY - 104) {
            e.nearMissDone = true;
            state.score += SCORE.nearMiss;
            events |= EVENT_NEAR_MISS;
          }
        } else e.warned = false;
        continue;
      }
      if (e.kind === KIND_KNIFE) {
        // The blade swings on its arm; its centre is the danger, a circle the bird must not touch.
        const pivotY = FIELD.groundY - 252;
        const angle = Math.sin((state.time / e.period) * Math.PI * 2 + e.phase) * 0.85;
        const arm = 128;
        const bx = screenX + e.w / 2 + Math.sin(angle) * (arm + KNIFE.bladeLength / 2);
        const by = pivotY + Math.cos(angle) * (arm + KNIFE.bladeLength / 2);
        e.bladeX = bx;
        e.bladeY = by;
        e.angle = angle;
        const dx = box.centreX - bx;
        const dy = (box.top + box.bottom) / 2 - by;
        const dist = Math.hypot(dx, dy);
        if (dist < 44 && state.over === null) {
          events = hurtTurkey(events, false);
        } else if (!e.nearMissDone && dist < 92 && dist >= 44) {
          e.nearMissDone = true;
          state.score += SCORE.nearMiss;
          events |= EVENT_NEAR_MISS;
        }
        continue;
      }
      if (e.kind === KIND_FALLKNIFE) {
        if (e.mode === 'warn') {
          e.timer -= dt;
          if (e.timer <= 0) {
            e.mode = 'fall';
            e.vy = 60;
          }
        } else if (e.mode === 'fall') {
          e.vy += 2600 * dt;
          e.drop = (e.drop ?? 0) + e.vy * dt;
          const tipY = -40 + e.drop + e.h;
          if (tipY >= FIELD.groundY - 4) {
            e.mode = 'stuck';
            e.timer = 0.7;
          } else if (box.right > screenX && box.left < screenX + e.w && box.bottom > -40 + e.drop && box.top < tipY) {
            e.mode = 'stuck';
            e.timer = 0.7;
            events = hurtTurkey(events, false);
          }
        } else if (e.mode === 'stuck') {
          e.timer -= dt;
          if (e.timer <= 0) e.mode = 'gone';
        }
        continue;
      }
    }

    // Ambient particles: leaves on the farm, dust in the barn, sparks in the kitchen.
    ambientT -= dt;
    if (ambientT <= 0) {
      ambientT = state.stage === 0 ? 0.5 : 0.9;
      const colours = ['#d2691e', '#e8a33c', '#b03a2e'];
      spawnParticle(random.range(0, FIELD.width), random.range(-10, 120), {
        vx: random.range(-46, -18),
        vy: random.range(16, 42),
        life: random.range(2.2, 3.6),
        size: random.range(3, 6),
        colour: state.stage === 0 ? colours[random.int(0, 2)] : '#cbb59a',
        grav: -6,
        shape: state.stage === 0 ? 'leaf' : 'dot',
      });
    }
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.grav * dt;
      p.x += p.vx * dt - (p.shape === 'feather' || p.shape === 'leaf' ? speed * dt * 0.92 : 0);
      p.y += p.vy * dt;
      if (p.shape === 'feather' || p.shape === 'leaf') p.vx *= 0.985;
    }

    if (state.shakeT > 0) state.shakeT = Math.max(0, state.shakeT - dt);
    if (state.flashT > 0) state.flashT = Math.max(0, state.flashT - dt);
    if (state.slowmoT > 0) state.slowmoT = Math.max(0, state.slowmoT - dt);

    // The forest edge.
    if (state.over === null && state.distance >= ESCAPE_DISTANCE) {
      state.over = 'escaped';
      state.escaped = true;
      state.score += 500;
      events |= EVENT_OVER;
    }
    return events;
  }

  function reset() {
    turkey.reset();
    farmer.reset();
    state.entities = [];
    state.scroll = 0;
    state.distance = 0;
    state.score = 0;
    state.stage = 0;
    state.time = 0;
    state.slowT = 0;
    state.shakeT = 0;
    state.flashT = 0;
    state.slowmoT = 0;
    state.over = null;
    state.escaped = false;
    for (const p of particles) p.active = false;
    nextSpawnX = 700;
    fallKnifeT = 3.2;
    ambientT = 0.4;
  }

  reset();
  return { state, step, reset };
}
