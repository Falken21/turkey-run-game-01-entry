// The farmer: a pursuer with eyes, a memory and a net. He gains on the turkey while he can
// see it, sprints when the SPOTTED meter fills, runs to the last place he saw the bird when
// it vanishes, looks around there, then falls back to a trailing cruise. The world tells
// him each step whether he can see the turkey (line of sight, blocked by hiding places and
// by the bird ducking behind them); everything else — the gap between them, the meter, the
// search — is decided here.

import { FARMER, SPOTTED, TURKEY } from './config.js';

export const FARMER_SPOTTED = 1;
export const FARMER_SEARCHING = 2;
export const FARMER_GAVE_UP = 4;

export const MODE_CHASE = 'chase';
export const MODE_SEARCH = 'search';
export const MODE_TRAIL = 'trail';

/** Seconds of lost sight he spends running to the last seen spot before he starts looking. */
const SEARCH_RUN_SECONDS = 0.8;
/** Seconds without sight before a chase becomes a search. */
const LOSE_SIGHT_SECONDS = 0.4;

export function createFarmer() {
  const farmer = {
    /** Screen-space distance in px between the farmer's hands and the turkey. */
    gap: FARMER.startGap,
    mode: MODE_TRAIL,
    /** 0..1: how sure he is. Full means a sprint with the net. */
    spotted: 0,
    searchT: 0,
    unseenT: 0,
    /** Leg-swing phase for the renderer. */
    animPhase: 0,
    /** Facing for the search look-around: -1, 0 or 1, flipped while he searches. */
    lookDir: 1,

    reset() {
      this.gap = FARMER.startGap;
      this.mode = MODE_TRAIL;
      this.spotted = 0;
      this.searchT = 0;
      this.unseenT = 0;
      this.animPhase = 0;
      this.lookDir = 1;
    },

    /** His left edge on screen, given the turkey's left edge. */
    leftOf(turkeyLeft) {
      return turkeyLeft - this.gap - FARMER.width;
    },

    /** A grab happened: he is thrown back and the chase starts over. */
    onGrab() {
      this.gap = FARMER.grabResetGap;
      this.mode = MODE_CHASE;
      this.spotted = Math.min(this.spotted, 0.6);
      this.unseenT = 0;
    },

    /**
     * Advance one step. `view` is { sees, sprinting, turkeySpeed, stage }, where
     * turkeySpeed is the turkey's actual forward speed this step in px/s.
     * Returns FARMER_* event flags.
     */
    update(dt, view) {
      let events = 0;
      const wasFull = this.spotted >= 1;

      // The meter: sight fills it (a sprinting bird is loud and obvious), hiding drains it.
      if (view.sees) {
        const rate = SPOTTED.rise + (view.sprinting ? SPOTTED.sprintBonus : 0);
        this.spotted = Math.min(1, this.spotted + rate * dt);
      } else {
        this.spotted = Math.max(0, this.spotted - SPOTTED.fall * dt);
      }
      if (!wasFull && this.spotted >= 1) events |= FARMER_SPOTTED;

      // Mode changes on sight and on losing it.
      if (view.sees) {
        this.unseenT = 0;
        if (this.mode !== MODE_CHASE) this.mode = MODE_CHASE;
      } else if (this.mode === MODE_CHASE) {
        this.unseenT += dt;
        if (this.unseenT >= LOSE_SIGHT_SECONDS) {
          this.mode = MODE_SEARCH;
          this.searchT = 0;
          events |= FARMER_SEARCHING;
        }
      }

      // His speed against the turkey's actual speed this step. Chasing, he outruns a
      // trot but not a sprint; searching, he hurries to the last seen spot and then
      // dawdles while he looks; trailing, he jogs. A stumble shrinks the turkey's own
      // speed, so it is punished here without needing a special case.
      let farmerSpeed;
      if (this.mode === MODE_CHASE) {
        farmerSpeed = TURKEY.trotSpeed + FARMER.chaseBonus + view.stage * FARMER.stageBonus;
        if (this.spotted >= 1) farmerSpeed += FARMER.spottedBonus;
      } else if (this.mode === MODE_SEARCH) {
        this.searchT += dt;
        if (this.searchT < SEARCH_RUN_SECONDS) {
          farmerSpeed = TURKEY.trotSpeed + FARMER.searchRunBonus;
        } else {
          farmerSpeed = TURKEY.trotSpeed - FARMER.searchLookLag;
          this.lookDir = Math.sin(this.searchT * 2.4) > 0 ? 1 : -1;
          if (this.searchT >= SEARCH_RUN_SECONDS + FARMER.searchSeconds) {
            this.mode = MODE_TRAIL;
            events |= FARMER_GAVE_UP;
          }
        }
      } else {
        farmerSpeed = TURKEY.trotSpeed - FARMER.trailLag;
      }
      const closing = farmerSpeed - view.turkeySpeed;

      this.gap -= closing * dt;
      this.gap = Math.max(0, Math.min(FARMER.maxGap, this.gap));
      this.animPhase += dt * (7 + Math.max(0, closing) * 0.12);
      return events;
    },
  };
  farmer.reset();
  return farmer;
}
