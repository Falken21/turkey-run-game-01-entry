// The renderer: everything the player sees, drawn on canvas from the world state, in code —
// no images. Backgrounds are layered per stage with parallax, the turkey and the farmer are
// little vector actors with run cycles, and the HUD and the title / caught / escaped screens
// are drawn over the top. Nothing here changes the game; it only paints it.

import {
  ESCAPE_DISTANCE, FARMER, FIELD, FONT, KNIFE, OVEN, PALETTE, SCORE, STAGE_LENGTH, STAGE_NAMES, TURKEY,
} from './config.js';
import { MODE_CHASE, MODE_SEARCH } from './farmer.js';
import { KIND_BARREL, KIND_CORN, KIND_CRATE, KIND_FALLKNIFE, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let scale = 1;
  let offX = 0;
  let offY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(viewW / FIELD.width, viewH / FIELD.height);
    offX = (viewW - FIELD.width * scale) / 2;
    offY = (viewH - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ helpers

  function rect(x, y, w, h, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  }

  function ellipse(x, y, rx, ry, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
  }

  function circle(x, y, r, colour) {
    ellipse(x, y, r, r, colour);
  }

  function poly(points, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  function text(str, x, y, size, colour, align = 'center', weight = 700) {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
  }

  /** A wavy horizontal band (hills, hedges) whose bumps are fixed in world space. */
  function ridge(baseY, amp, colour, parallax, scroll, seed) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 32) {
      const wx = x + scroll * parallax;
      const y = baseY + Math.sin(wx * 0.006 + seed) * amp + Math.sin(wx * 0.017 + seed * 2) * amp * 0.4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  // ------------------------------------------------------------ backgrounds

  function drawFarm(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.farmSkyTop);
    grad.addColorStop(1, PALETTE.farmSkyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    circle(1090 - (state.scroll * 0.03) % 1400, 110, 46, '#fff3b0');
    circle(1090 - (state.scroll * 0.03) % 1400, 110, 62, 'rgba(255,243,176,0.35)');
    ridge(430, 26, PALETTE.hillFar, 0.18, state.scroll, 1.7);
    ridge(520, 20, PALETTE.hillNear, 0.42, state.scroll, 4.2);
    // A fence line running along the back of the field.
    const fenceOff = -(state.scroll * 0.65) % 90;
    rect(0, 556, FIELD.width, 7, '#7a4a26');
    for (let x = fenceOff; x < FIELD.width; x += 90) rect(x, 528, 9, 42, '#8a5a2e');
    drawGround(state, PALETTE.ground, PALETTE.groundDark);
  }

  function drawBarn(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.barnSkyTop);
    grad.addColorStop(1, PALETTE.barnSkyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Wall planks and posts sliding slowly past; two windows with the evening in them.
    const plankOff = -(state.scroll * 0.35) % 128;
    for (let x = plankOff; x < FIELD.width; x += 128) rect(x, 0, 5, FIELD.groundY, PALETTE.barnWallDark);
    const winOff = -(state.scroll * 0.35) % 760;
    for (let x = winOff + 300; x < FIELD.width + 760; x += 760) {
      rect(x, 120, 150, 170, '#f7b733');
      rect(x, 120, 150, 10, PALETTE.barnWallDark);
      rect(x + 70, 120, 10, 170, PALETTE.barnWallDark);
      rect(x, 200, 150, 10, PALETTE.barnWallDark);
    }
    const beamOff = -(state.scroll * 0.7) % 420;
    for (let x = beamOff; x < FIELD.width; x += 420) rect(x, 0, 26, FIELD.groundY, '#4c2817');
    rect(0, 84, FIELD.width, 20, '#4c2817');
    drawGround(state, '#96683a', '#7a5228');
  }

  function drawKitchen(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.kitchenSkyTop);
    grad.addColorStop(1, PALETTE.kitchenSkyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Tiles.
    const tileOff = -(state.scroll * 0.3) % 84;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3;
    for (let x = tileOff; x < FIELD.width; x += 84) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, 470);
      ctx.stroke();
    }
    for (let y = 60; y < 470; y += 84) rect(0, y, FIELD.width, 3, 'rgba(0,0,0,0.25)');
    // Hanging pans, silhouetted, swaying a touch.
    const panOff = -(state.scroll * 0.55) % 340;
    for (let x = panOff + 120; x < FIELD.width + 340; x += 340) {
      const sway = Math.sin(state.time * 1.3 + x) * 4;
      rect(x + sway, 60, 4, 62, '#241a1c');
      ellipse(x + 2 + sway, 152, 40, 30, '#241a1c');
      ellipse(x + 2 + sway, 148, 32, 23, '#33262a');
    }
    // The counter the ovens sit in.
    rect(0, 470, FIELD.width, 26, '#33262a');
    drawGround(state, '#5f4034', '#4c332a');
  }

  function drawGround(state, colour, dark) {
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, colour);
    rect(0, FIELD.groundY, FIELD.width, 6, dark);
    // Speed streaks: short dashes fixed in world space, rushing underfoot.
    const off = -(state.scroll % 74);
    ctx.fillStyle = dark;
    for (let x = off; x < FIELD.width; x += 74) {
      ctx.fillRect(x, FIELD.groundY + 22 + ((x * 37) % 3) * 18, 34, 5);
    }
  }

  function drawForest(state) {
    const remainingPx = (ESCAPE_DISTANCE - state.distance) * 25;
    if (remainingPx > FIELD.width + 200) return;
    const baseX = remainingPx + 260;
    for (let i = 0; i < 9; i += 1) {
      const x = baseX + i * 86 - (i % 3) * 22;
      const h = 240 + (i % 4) * 46;
      poly([[x, FIELD.groundY], [x + 34, FIELD.groundY - h], [x + 68, FIELD.groundY]], '#2e5339');
      poly([[x + 8, FIELD.groundY - h * 0.55], [x + 34, FIELD.groundY - h - 44], [x + 60, FIELD.groundY - h * 0.55]], '#3d6b4a');
      rect(x + 28, FIELD.groundY - 26, 12, 26, '#5a3a22');
    }
  }

  // ------------------------------------------------------------ actors

  function drawTurkey(state) {
    const t = state.turkey;
    if (t.invulnerableT > 0 && Math.floor(state.time * 14) % 2 === 0 && state.over === null) return; // mercy blink
    const cx = t.x + t.width / 2;
    const ground = FIELD.groundY - t.lift;
    const bob = t.grounded ? Math.abs(Math.sin(t.runPhase)) * 3.5 : 0;
    const bodyY = ground - t.height / 2 - bob + (t.ducking ? 6 : 0);
    ctx.save();
    ctx.translate(cx, bodyY);
    if (t.ducking) ctx.scale(1.12, 0.78);
    // Tail fan: five feathers fanned behind, trembling with the run.
    const fan = Math.sin(t.runPhase * 0.7) * 0.05;
    for (let i = 0; i < 5; i += 1) {
      const angle = -2.35 + i * 0.34 + fan;
      ctx.save();
      ctx.translate(-26, 2);
      ctx.rotate(angle + Math.PI / 2);
      ellipse(0, -26, 9.5, 30, PALETTE.turkeyTail[i]);
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = '#d98a3c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let leg = 0; leg < 2; leg += 1) {
      const phase = t.runPhase + leg * Math.PI;
      const liftLeg = t.grounded ? Math.max(0, Math.sin(phase)) * 13 : leg === 0 ? 7 : 2;
      const swing = t.grounded ? Math.cos(phase) * 13 : 5 - leg * 7;
      ctx.beginPath();
      ctx.moveTo(-4 + leg * 12, 18);
      ctx.lineTo(-4 + leg * 12 + swing, 30 - liftLeg + bob * 0.4);
      ctx.stroke();
    }
    // Body and wing.
    ellipse(0, 0, 40, 27, PALETTE.turkeyBody);
    const wingFlap = t.grounded ? Math.sin(t.runPhase) * 3 : Math.sin(state.time * 26) * 9;
    ctx.save();
    ctx.translate(-2, 0);
    ctx.rotate(wingFlap * 0.02);
    ellipse(0, 2, 26, 17, PALETTE.turkeyWing);
    ctx.restore();
    // Neck and head, stretched forward when ducking.
    const neckX = t.ducking ? 40 : 32;
    const neckY = t.ducking ? -8 : -22;
    ctx.strokeStyle = PALETTE.turkeyBody;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(22, -8);
    ctx.lineTo(neckX, neckY);
    ctx.stroke();
    circle(neckX + 6, neckY - 4, 13, PALETTE.turkeyHead);
    poly([[neckX + 16, neckY - 6], [neckX + 30, neckY - 2], [neckX + 16, neckY + 1]], PALETTE.turkeyBeak);
    // The wattle, wobbling.
    const wobble = Math.sin(state.time * 9) * 2;
    ellipse(neckX + 13, neckY + 6 + wobble * 0.3, 5, 9 + wobble * 0.4, PALETTE.wattle);
    circle(neckX + 9, neckY - 7, 2.6, '#1a0f0a');
    ctx.restore();
    // A soft "hidden" cue: dashed ring while the bird is behind cover.
    if (t.hidden) {
      ctx.strokeStyle = 'rgba(255,246,232,0.55)';
      ctx.setLineDash([6, 7]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, ground - 30, 56, 44, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawFarmer(state) {
    const f = state.farmer;
    const left = f.leftOf(state.turkey.x);
    if (left + FARMER.width < -30) return;
    const cx = left + FARMER.width / 2;
    const ground = FIELD.groundY;
    const bob = Math.abs(Math.sin(f.animPhase)) * 4;
    ctx.save();
    ctx.translate(cx, ground - bob);
    // Legs in overalls, boots below.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    for (let leg = 0; leg < 2; leg += 1) {
      const phase = f.animPhase + leg * Math.PI;
      const swing = Math.cos(phase) * 16;
      const liftLeg = Math.max(0, Math.sin(phase)) * 10;
      ctx.beginPath();
      ctx.moveTo(-8 + leg * 16, -52);
      ctx.lineTo(-8 + leg * 16 + swing, -liftLeg - 4);
      ctx.stroke();
      rect(-14 + leg * 16 + swing, -8 - liftLeg, 17, 7, '#2b1c11');
    }
    // Torso: shirt, then overalls over it, straps up.
    rect(-24, -108, 48, 58, PALETTE.farmerShirt);
    rect(-21, -88, 42, 40, PALETTE.farmerOveralls);
    rect(-21, -108, 9, 24, PALETTE.farmerOveralls);
    rect(12, -108, 9, 24, PALETTE.farmerOveralls);
    // The reaching arm and the net, out in front.
    const reach = f.mode === MODE_CHASE ? 26 : 14;
    ctx.strokeStyle = PALETTE.farmerSkin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(16, -100);
    ctx.lineTo(16 + reach, -84 + Math.sin(f.animPhase * 0.9) * 4);
    ctx.stroke();
    const netX = 22 + reach;
    const netY = -88 + Math.sin(f.animPhase * 0.9) * 4;
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16 + reach * 0.5, -92);
    ctx.lineTo(netX, netY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,230,220,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(netX + 12, netY, 17, 21, 0.4, 0, TAU);
    ctx.stroke();
    // Head and straw hat.
    circle(0, -122, 15, PALETTE.farmerSkin);
    ellipse(0, -132, 27, 7, PALETTE.farmerHat);
    ellipse(0, -140, 14, 9, PALETTE.farmerHat);
    circle(5, -123, 2.2, '#1a0f0a');
    ctx.restore();
    // His feelings, in punctuation.
    if (f.spotted >= 1 && state.over === null) {
      text('!', cx + 30, ground - 176 + Math.sin(state.time * 10) * 3, 44, PALETTE.danger);
    } else if (f.mode === MODE_SEARCH && state.over === null) {
      text('?', cx + 26 * f.lookDir, ground - 172, 34, PALETTE.text);
    }
  }

  // ------------------------------------------------------------ entities

  function drawHay(e, x) {
    const top = FIELD.groundY - e.h;
    ctx.fillStyle = PALETTE.hay;
    ctx.beginPath();
    ctx.roundRect(x, top, e.w, e.h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hayDark;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + 8, top + 14 + i * 15);
      ctx.quadraticCurveTo(x + e.w / 2, top + 8 + i * 15, x + e.w - 8, top + 14 + i * 15);
      ctx.stroke();
    }
  }

  function drawCrate(e, x) {
    const top = FIELD.groundY - e.h;
    rect(x, top, e.w, e.h, PALETTE.crate);
    ctx.strokeStyle = PALETTE.crateDark;
    ctx.lineWidth = 5;
    ctx.strokeRect(x + 3, top + 3, e.w - 6, e.h - 6);
    ctx.beginPath();
    ctx.moveTo(x + 3, top + 3);
    ctx.lineTo(x + e.w - 3, top + e.h - 3);
    ctx.moveTo(x + e.w - 3, top + 3);
    ctx.lineTo(x + 3, top + e.h - 3);
    ctx.stroke();
  }

  function drawFence(e, x) {
    const top = FIELD.groundY - e.h;
    rect(x + 4, top, 8, e.h, '#8a5a2e');
    rect(x + e.w - 12, top, 8, e.h, '#8a5a2e');
    rect(x, top + 6, e.w, 8, '#a06a38');
    rect(x, top + 20, e.w, 8, '#a06a38');
  }

  function drawBarrel(e, x) {
    const top = FIELD.groundY - e.h;
    ctx.fillStyle = '#7c4f2a';
    ctx.beginPath();
    ctx.roundRect(x, top, e.w, e.h, 12);
    ctx.fill();
    rect(x - 2, top + 12, e.w + 4, 6, '#4c4c55');
    rect(x - 2, top + e.h - 18, e.w + 4, 6, '#4c4c55');
  }

  function drawOven(state, e, x) {
    const top = FIELD.groundY - e.h;
    rect(x, top, e.w, e.h, PALETTE.ovenBody);
    rect(x + 6, top - 16, 16, 18, PALETTE.ovenBody);
    rect(x + 12, top + 14, e.w - 24, e.h - 34, PALETTE.ovenDoor);
    const cycle = OVEN.warnSeconds + OVEN.burstSeconds + OVEN.restSeconds;
    const t = (state.time + e.cycle) % cycle;
    const burning = t >= OVEN.warnSeconds && t < OVEN.warnSeconds + OVEN.burstSeconds;
    const warning = t < OVEN.warnSeconds;
    if (warning) {
      const pulse = 0.35 + 0.3 * Math.sin(state.time * 12);
      ctx.fillStyle = `rgba(252,74,26,${pulse.toFixed(3)})`;
      ctx.fillRect(x + 16, top + 22, e.w - 32, e.h - 50);
    }
    if (burning) {
      // The burst: three layered flames roaring out of the door.
      for (let i = 0; i < 3; i += 1) {
        const fx = x + 16 + i * 24;
        const fh = 74 + Math.sin(state.time * 31 + i * 2.1) * 16;
        poly(
          [[fx, FIELD.groundY - 8], [fx + 11, FIELD.groundY - fh], [fx + 22, FIELD.groundY - 8]],
          PALETTE.flame[i % PALETTE.flame.length],
        );
      }
    }
  }

  function drawSwingKnife(state, e, x) {
    const pivotY = FIELD.groundY - 252;
    const pivotX = x + e.w / 2;
    rect(pivotX - 70, pivotY - 14, 140, 12, '#241a1c');
    if (e.bladeX === undefined) return;
    const arm = 128;
    const tipX = pivotX + Math.sin(e.angle) * (arm + KNIFE.bladeLength);
    const tipY = pivotY + Math.cos(e.angle) * (arm + KNIFE.bladeLength);
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(e.bladeX, e.bladeY);
    ctx.stroke();
    // The blade, pointing away from the pivot through its centre.
    ctx.save();
    ctx.translate(e.bladeX, e.bladeY);
    ctx.rotate(Math.atan2(tipY - e.bladeY, tipX - e.bladeX) - Math.PI / 2);
    poly([[-13, -KNIFE.bladeLength / 2], [13, -KNIFE.bladeLength / 2], [7, KNIFE.bladeLength / 2], [-7, KNIFE.bladeLength / 2]], PALETTE.knifeBlade);
    rect(-4, -KNIFE.bladeLength / 2 - 14, 8, 16, PALETTE.knifeHandle);
    ctx.restore();
  }

  function drawFallKnife(state, e, x) {
    if (e.mode === 'gone') return;
    if (e.mode === 'warn') {
      // A shadow and a shiver: something is about to drop here.
      ellipse(x + e.w / 2, FIELD.groundY - 3, 22 + Math.sin(state.time * 30) * 2, 5, 'rgba(0,0,0,0.35)');
      text('!', x + e.w / 2, FIELD.groundY - 120, 30, PALETTE.danger);
      return;
    }
    const top = e.mode === 'fall' ? -40 + (e.drop ?? 0) : FIELD.groundY - e.h;
    ctx.save();
    ctx.translate(x + e.w / 2, top + e.h / 2);
    poly([[-11, -e.h / 2 + 16], [11, -e.h / 2 + 16], [5, e.h / 2], [-5, e.h / 2]], PALETTE.knifeBlade);
    rect(-4, -e.h / 2, 8, 18, PALETTE.knifeHandle);
    ctx.restore();
  }

  function drawCorn(e, x) {
    if (e.hitDone) return;
    const cy = FIELD.groundY - (e.lift ?? 0) - 22 + Math.sin(e.phase + performance.now() * 0.003) * 2;
    ctx.save();
    ctx.translate(x + 13, cy);
    ctx.rotate(0.5);
    ellipse(0, 0, 10, 16, PALETTE.corn);
    ctx.fillStyle = 'rgba(160,110,20,0.6)';
    for (let r = -1; r <= 1; r += 1) ctx.fillRect(-8, r * 7 - 1, 16, 2);
    poly([[-9, 8], [-16, 20], [-3, 13]], PALETTE.cornHusk);
    poly([[9, 8], [15, 19], [3, 13]], PALETTE.cornHusk);
    ctx.restore();
  }

  function drawEntities(state) {
    for (const e of state.entities) {
      const x = e.worldX - state.scroll;
      if (x < -260 || x > FIELD.width + 260) continue;
      if (e.kind === KIND_HAY) drawHay(e, x);
      else if (e.kind === KIND_CRATE) drawCrate(e, x);
      else if (e.kind === KIND_FENCE) drawFence(e, x);
      else if (e.kind === KIND_BARREL) drawBarrel(e, x);
      else if (e.kind === KIND_OVEN) drawOven(state, e, x);
      else if (e.kind === KIND_KNIFE) drawSwingKnife(state, e, x);
      else if (e.kind === KIND_FALLKNIFE) drawFallKnife(state, e, x);
      else if (e.kind === KIND_CORN) drawCorn(e, x);
    }
  }

  /** When the bird hides, its cover is drawn once more, in front of it. */
  function drawCoverAgain(state) {
    if (!state.turkey.hidden) return;
    const centre = state.turkey.x + state.turkey.width / 2;
    for (const e of state.entities) {
      if (e.kind !== KIND_HAY && e.kind !== KIND_CRATE) continue;
      const x = e.worldX - state.scroll;
      if (centre > x - 6 && centre < x + e.w + 6) {
        if (e.kind === KIND_HAY) drawHay(e, x);
        else drawCrate(e, x);
        return;
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      if (p.shape === 'dot') circle(p.x, p.y, p.size, p.colour);
      else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.x * 0.05 + p.life * 3);
        ellipse(0, 0, p.size, p.size * 0.55, p.colour);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ HUD and screens

  function drawHUD(state) {
    const t = state.turkey;
    panel(18, 16, 300, 62);
    text(`SCORE ${Math.floor(state.score)}`, 34, 48, 30, PALETTE.text, 'left');
    // Progress: the whole escape, ticked by stage, the bird's place on it.
    panel(354, 16, 572, 62);
    const barX = 374;
    const barW = 532;
    rect(barX, 40, barW, 14, 'rgba(255,246,232,0.22)');
    const done = Math.min(1, state.distance / ESCAPE_DISTANCE);
    rect(barX, 40, barW * done, 14, PALETTE.accent);
    for (let s = 1; s < 3; s += 1) rect(barX + (barW * s) / 3 - 1, 36, 3, 22, PALETTE.text);
    text(`${STAGE_NAMES[state.stage]} · ${Math.floor(state.distance)} m`, 640, 66 - 26 + 26, 17, PALETTE.muted);
    // Lives, as little turkey heads.
    panel(942, 16, 320, 62);
    for (let i = 0; i < 3; i += 1) {
      const x = 976 + i * 44;
      const alive = i < t.lives;
      ctx.globalAlpha = alive ? 1 : 0.22;
      circle(x, 44, 13, PALETTE.turkeyHead);
      poly([[x + 10, 40], [x + 22, 44], [x + 10, 48]], PALETTE.turkeyBeak);
      ellipse(x + 6, 52, 4, 7, PALETTE.wattle);
      ctx.globalAlpha = 1;
    }
    // The eye: how sure the farmer is, filling red.
    const eyeX = 1168;
    const eyeY = 47;
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, 24, 13, 0, 0, TAU);
    ctx.stroke();
    const spotted = state.farmer.spotted;
    circle(eyeX, eyeY, 4 + spotted * 6, spotted >= 1 ? PALETTE.danger : PALETTE.accent);
    if (spotted >= 1) text('SPOTTED!', eyeX - 6, 96, 19, PALETTE.danger);
    // Stamina, under the score.
    panel(18, 88, 300, 30);
    rect(30, 97, 276, 12, 'rgba(255,246,232,0.2)');
    rect(30, 97, (276 * t.stamina) / TURKEY.staminaMax, 12, PALETTE.stamina);
    text('SPRINT', 306, 104, 13, PALETTE.muted, 'right', 600);
  }

  function drawTitle(state, best) {
    rect(0, 0, FIELD.width, FIELD.height, 'rgba(26,15,10,0.34)');
    panel(240, 84, 800, 300);
    text('GOBBLE & RUN', 640, 158, 84, PALETTE.accent);
    text('The Great Turkey Escape', 640, 224, 34, PALETTE.text, 'center', 600);
    text('Thanksgiving is coming. Dinner is you. Run.', 640, 272, 23, PALETTE.muted, 'center', 500);
    text('SPACE or CLICK to start', 640, 336, 27, PALETTE.text);
    panel(240, 408, 800, 208);
    const lines = [
      '← → or A / D — steer      ↑ / W / SPACE — jump',
      '↓ / S — duck behind hay bales and crates to hide',
      'SHIFT — sprint (loud: the farmer spots you faster)',
      'Dodge the ovens and the carving knives. Grab corn to keep your legs.',
      'Reach the forest at 2,400 m. Three lives. P pauses, M mutes.',
    ];
    lines.forEach((line, i) => text(line, 640, 444 + i * 34, 20, PALETTE.text, 'center', 500));
    if (best > 0) text(`Best score: ${best}`, 640, 652, 22, PALETTE.accent);
  }

  function drawOver(state, best) {
    rect(0, 0, FIELD.width, FIELD.height, 'rgba(26,15,10,0.5)');
    panel(290, 170, 700, 330);
    if (state.escaped) {
      text('ESCAPED!', 640, 248, 76, PALETTE.accent);
      text('Into the forest, feathers and all.', 640, 316, 26, PALETTE.text, 'center', 500);
      text('Somewhere behind you, a farmer is explaining', 640, 356, 21, PALETTE.muted, 'center', 500);
      text('an empty oven to his family.', 640, 384, 21, PALETTE.muted, 'center', 500);
    } else {
      text('CAUGHT!', 640, 248, 76, PALETTE.danger);
      text('The farmer finally has his dinner guest.', 640, 316, 26, PALETTE.text, 'center', 500);
      text(`You made it ${Math.floor(state.distance)} m of the 2,400 m to the forest.`, 640, 356, 21, PALETTE.muted, 'center', 500);
      text('Duck behind cover to break his gaze next time.', 640, 384, 21, PALETTE.muted, 'center', 500);
    }
    text(`Score ${Math.floor(state.score)} · Best ${Math.max(best, Math.floor(state.score))}`, 640, 436, 26, PALETTE.accent);
    text('SPACE or CLICK to run again', 640, 472, 22, PALETTE.text);
  }

  // ------------------------------------------------------------ the frame

  function draw(state, screen, best) {
    ctx.fillStyle = PALETTE.backdrop ?? '#1a0f0a';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);
    if (state.shakeT > 0) {
      const mag = state.shakeT * 16;
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }
    if (state.stage === 0) drawFarm(state);
    else if (state.stage === 1) drawBarn(state);
    else drawKitchen(state);
    drawForest(state);
    drawEntities(state);
    drawFarmer(state);
    drawTurkey(state);
    drawCoverAgain(state);
    drawParticles(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) {
      rect(0, 0, FIELD.width, FIELD.height, 'rgba(26,15,10,0.45)');
      text('PAUSED', 640, 330, 64, PALETTE.text);
      text('P or SPACE to keep running', 640, 386, 22, PALETTE.muted, 'center', 500);
    }
    if (screen === SCREEN_OVER) drawOver(state, best);
    if (state.flashT > 0) rect(0, 0, FIELD.width, FIELD.height, `rgba(229,83,75,${(state.flashT * 0.9).toFixed(3)})`);
    if (state.slowmoT > 0) rect(0, 0, FIELD.width, FIELD.height, 'rgba(26,15,10,0.18)');
    ctx.restore();
  }

  return { draw };
}
