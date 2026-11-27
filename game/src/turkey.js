// The turkey: a runner that stays near its home spot while the world scrolls past. This
// module owns only the bird itself — steering, jumping, ducking, sprint stamina, lives and
// the mercy blink after a hit. The world decides what the bird runs into; the turkey just
// reports back through the event flags its update returns.

import { CORN, LIVES, TURKEY } from './config.js';

export const TURKEY_JUMPED = 1;
export const TURKEY_LANDED = 2;

export function createTurkey() {
  const turkey = {
    /** Offset from homeX in px, steered by the player, clamped to the roam band. */
    offsetX: 0,
    /** Height of the feet above the ground in px; 0 is grounded. */
    lift: 0,
    vy: 0,
    grounded: true,
    ducking: false,
    sprinting: false,
    stamina: TURKEY.staminaMax,
    lives: LIVES,
    invulnerableT: 0,
    /** Run-cycle phase, advanced by distance so the legs match the ground speed. */
    runPhase: 0,
    /** Whether a hiding place is covering the bird this step; the world sets it. */
    hidden: false,

    reset() {
      this.offsetX = 0;
      this.lift = 0;
      this.vy = 0;
      this.grounded = true;
      this.ducking = false;
      this.sprinting = false;
      this.stamina = TURKEY.staminaMax;
      this.lives = LIVES;
      this.invulnerableT = 0;
      this.runPhase = 0;
      this.hidden = false;
    },

    /** The turkey's screen x (its left edge). */
    get x() {
      return TURKEY.homeX + this.offsetX - TURKEY.width / 2;
    },
    get width() {
      return TURKEY.width;
    },
    get height() {
      return this.ducking ? TURKEY.duckHeight : TURKEY.height;
    },
    /** The scroll speed of the world right now: a trot, or a sprint while it lasts. */
    scrollSpeed() {
      return this.sprinting ? TURKEY.sprintSpeed : TURKEY.trotSpeed;
    },

    /**
     * Advance one step. `steering` is input.steering(); `wantJump` is the jump press.
     * Returns TURKEY_* event flags for what happened.
     */
    update(dt, steering, wantJump) {
      let events = 0;
      this.offsetX += steering.steer * TURKEY.steerSpeed * dt;
      this.offsetX = Math.max(-TURKEY.roam, Math.min(TURKEY.roam, this.offsetX));
      this.ducking = steering.duck && this.grounded;

      if (wantJump && this.grounded && !this.ducking) {
        this.vy = TURKEY.jumpVelocity;
        this.grounded = false;
        events |= TURKEY_JUMPED;
      }
      if (!this.grounded) {
        this.vy -= TURKEY.gravity * dt;
        this.lift += this.vy * dt;
        if (this.lift <= 0) {
          this.lift = 0;
          this.vy = 0;
          this.grounded = true;
          events |= TURKEY_LANDED;
        }
      }

      this.sprinting = steering.sprint && this.stamina > 0;
      if (this.sprinting) this.stamina = Math.max(0, this.stamina - TURKEY.staminaDrain * dt);
      else {
        const regen = this.ducking ? TURKEY.staminaDuckRegen : TURKEY.staminaRegen;
        this.stamina = Math.min(TURKEY.staminaMax, this.stamina + regen * dt);
      }

      if (this.invulnerableT > 0) this.invulnerableT = Math.max(0, this.invulnerableT - dt);
      this.runPhase += this.scrollSpeed() * dt * 0.05;
      return events;
    },

    /** A bite of corn: a little stamina back. */
    eatCorn() {
      this.stamina = Math.min(TURKEY.staminaMax, this.stamina + CORN.stamina);
    },

    /**
     * Something caught the bird. Returns true when a life was lost; false while the mercy
     * blink (or being already out of lives) makes the hit not count.
     */
    hurt() {
      if (this.invulnerableT > 0 || this.lives <= 0) return false;
      this.lives -= 1;
      this.invulnerableT = TURKEY.invulnerable;
      return true;
    },
  };
  turkey.reset();
  return turkey;
}
