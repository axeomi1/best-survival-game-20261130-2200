// Ember Vale: the painter. One canvas, one camera, one light. The world is drawn from the
// state's numbers only, so a screenshot is exactly what a player sees at that moment.
import { CAMPFIRE, CYCLE_SECONDS, DAY_FRACTION, HOUND, RECIPES, SHELTER, TORCH, VIEW, WORLD } from './config.js';
import { timeOfDay } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const ICONS = {
  wood: '#c98f4e', stone: '#b9c0c9', fiber: '#cfe08a', berry: '#e86a8a',
  meat: '#d97b6c', roast: '#ffb347', pelt: '#8a6fd6', torch: '#ffd27a', bandage: '#e8f5f5',
};

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** How dark the world is at cycle position t (0..1): day clear, night near-black. */
function darknessAt(t) {
  if (t < 0.06) return lerp(0.35, 0.05, t / 0.06);
  if (t < DAY_FRACTION - 0.08) return 0;
  if (t < DAY_FRACTION) return lerp(0, 0.75, (t - (DAY_FRACTION - 0.08)) / 0.08);
  if (t < 0.94) return 0.85;
  return lerp(0.85, 0.35, (t - 0.94) / 0.06);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawIcon(ctx, kind, x, y, size) {
  const s = size;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-s * 0.42, -s * 0.12, s * 0.84, s * 0.24);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath();
    ctx.arc(s * 0.42, 0, s * 0.14, 0, TAU);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.3);
    ctx.lineTo(-s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.35, -s * 0.25);
    ctx.lineTo(s * 0.4, s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.1, -s * 0.42);
    ctx.lineTo(s * 0.35, -s * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#cfe08a';
    ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.lineCap = 'round';
    for (const lean of [-0.5, -0.15, 0.2, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(lean * s * 0.3, s * 0.4);
      ctx.quadraticCurveTo(lean * s * 0.5, 0, lean * s * 0.7, -s * 0.42);
      ctx.stroke();
    }
  } else if (kind === 'berry') {
    ctx.fillStyle = '#e86a8a';
    for (const [dx, dy] of [[-0.2, -0.1], [0.22, -0.05], [0, 0.25]]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, s * 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ff9db4';
    ctx.beginPath();
    ctx.arc(-s * 0.26, -s * 0.16, s * 0.07, 0, TAU);
    ctx.fill();
  } else if (kind === 'meat') {
    ctx.fillStyle = '#d97b6c';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.42, s * 0.28, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#f5e8d8';
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -s * 0.1);
    ctx.lineTo(s * 0.48, -s * 0.32);
    ctx.stroke();
  } else if (kind === 'roast') {
    ctx.fillStyle = '#a35a24';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.42, s * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, -s * 0.08, s * 0.3, s * 0.18, 0, 0, TAU);
    ctx.fill();
  } else if (kind === 'pelt') {
    ctx.fillStyle = '#8a6fd6';
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, -s * 0.3);
    ctx.quadraticCurveTo(0, -s * 0.5, s * 0.4, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.45, s * 0.3, 0, s * 0.42);
    ctx.quadraticCurveTo(-s * 0.45, s * 0.3, -s * 0.4, -s * 0.3);
    ctx.fill();
    ctx.fillStyle = '#b39ddb';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.14, 0, TAU);
    ctx.fill();
  } else if (kind === 'torch') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.1);
    ctx.lineTo(0, s * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45);
    ctx.quadraticCurveTo(s * 0.26, -s * 0.1, 0, s * 0.12);
    ctx.quadraticCurveTo(-s * 0.26, -s * 0.1, 0, -s * 0.45);
    ctx.fill();
  } else if (kind === 'bandage') {
    ctx.fillStyle = '#e8f5f5';
    ctx.save();
    ctx.rotate(-0.5);
    roundRect(ctx, -s * 0.45, -s * 0.18, s * 0.9, s * 0.36, s * 0.12);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#7fb3b0';
    ctx.beginPath();
    ctx.arc(-s * 0.28, 0, s * 0.05, 0, TAU);
    ctx.arc(s * 0.28, 0, s * 0.05, 0, TAU);
    ctx.fill();
  } else if (kind === 'spear') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = Math.max(2, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.4);
    ctx.lineTo(s * 0.35, -s * 0.35);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.35);
    ctx.lineTo(s * 0.5, -s * 0.2);
    ctx.lineTo(s * 0.2, -s * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'cloak') {
    ctx.fillStyle = '#6a4fb0';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.4, -s * 0.1, s * 0.34, s * 0.4);
    ctx.quadraticCurveTo(0, s * 0.5, -s * 0.34, s * 0.4);
    ctx.quadraticCurveTo(-s * 0.4, -s * 0.1, 0, -s * 0.4);
    ctx.fill();
  }
  ctx.restore();
}

function drawPine(ctx, x, y, scale, shake) {
  const lean = shake > 0 ? Math.sin(shake * 40) * 2.5 : 0;
  ctx.save();
  ctx.translate(x + lean, y);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-3.5 * scale, -6 * scale, 7 * scale, 12 * scale);
  const tiers = [[0, -34, 30], [0, -20, 38], [0, -6, 46]];
  for (const [dx, dy, w] of tiers) {
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath();
    ctx.moveTo(dx, dy * scale - 14 * scale);
    ctx.lineTo(dx - (w / 2) * scale, dy * scale + 12 * scale);
    ctx.lineTo(dx + (w / 2) * scale, dy * scale + 12 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f8550';
    ctx.beginPath();
    ctx.moveTo(dx, dy * scale - 14 * scale);
    ctx.lineTo(dx - (w / 4) * scale, dy * scale + 12 * scale);
    ctx.lineTo(dx + (w / 6) * scale, dy * scale + 12 * scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBoulder(ctx, x, y, scale, shake) {
  const lean = shake > 0 ? Math.sin(shake * 40) * 1.5 : 0;
  ctx.save();
  ctx.translate(x + lean, y);
  ctx.fillStyle = '#8d979f';
  ctx.beginPath();
  ctx.moveTo(-20 * scale, 8 * scale);
  ctx.lineTo(-12 * scale, -14 * scale);
  ctx.lineTo(8 * scale, -18 * scale);
  ctx.lineTo(20 * scale, -2 * scale);
  ctx.lineTo(14 * scale, 10 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab3bc';
  ctx.beginPath();
  ctx.moveTo(-12 * scale, -14 * scale);
  ctx.lineTo(8 * scale, -18 * scale);
  ctx.lineTo(2 * scale, -4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, x, y, berries, shake) {
  const lean = shake > 0 ? Math.sin(shake * 40) * 2 : 0;
  ctx.save();
  ctx.translate(x + lean, y);
  ctx.fillStyle = '#3d7a44';
  ctx.beginPath();
  ctx.arc(-8, -4, 13, 0, TAU);
  ctx.arc(8, -6, 14, 0, TAU);
  ctx.arc(0, -12, 13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e86a8a';
  const spots = [[-10, -8], [8, -12], [2, -2], [-2, -14]];
  for (let i = 0; i < berries; i += 1) {
    const [dx, dy] = spots[i % spots.length];
    ctx.beginPath();
    ctx.arc(dx, dy, 3.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawGrassTuft(ctx, x, y) {
  ctx.strokeStyle = '#5da24a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.quadraticCurveTo(x - 7, y - 8, x - 9, y - 13);
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x, y - 10, x + 1, y - 16);
  ctx.moveTo(x + 5, y);
  ctx.quadraticCurveTo(x + 7, y - 8, x + 9, y - 12);
  ctx.stroke();
}

function buildTerrain(state) {
  const base = document.createElement('canvas');
  base.width = WORLD.width;
  base.height = WORLD.height;
  const ctx = base.getContext('2d');
  ctx.fillStyle = '#79a75e';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  for (const blob of state.decor.blobs) {
    ctx.fillStyle = blob.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(blob.x, blob.y, blob.rx, blob.ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Worn dirt around the spawn clearing.
  ctx.fillStyle = '#a98d5f';
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2 + 60, 120, 80, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // The pond.
  ctx.fillStyle = '#7db8d6';
  ctx.beginPath();
  ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9fd0e8';
  ctx.beginPath();
  ctx.ellipse(state.pond.x - 30, state.pond.y - 20, state.pond.rx * 0.7, state.pond.ry * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx + 4, state.pond.ry + 4, 0, 0, TAU);
  ctx.stroke();
  for (const pebble of state.decor.pebbles) {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.arc(pebble.x, pebble.y, pebble.r, 0, TAU);
    ctx.fill();
  }
  for (const tuft of state.decor.tufts) drawGrassTuft(ctx, tuft.x, tuft.y);
  for (const flower of state.decor.flowers) {
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8d8';
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 1.2, 0, TAU);
    ctx.fill();
  }
  return base;
}

function drawCampfire(ctx, fire, elapsed, rain) {
  const flick = Math.sin(elapsed * 9 + fire.x) * 0.5 + Math.sin(elapsed * 23 + fire.y) * 0.5;
  ctx.save();
  ctx.translate(fire.x, fire.y);
  ctx.fillStyle = '#8d979f';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 16, Math.sin(a) * 11, 5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(10, -4);
  ctx.moveTo(10, 4);
  ctx.lineTo(-10, -4);
  ctx.stroke();
  const flame = 13 + flick * 2.5;
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(0, -flame * 1.9);
  ctx.quadraticCurveTo(9, -flame * 0.7, 5, 2);
  ctx.quadraticCurveTo(0, 6, -5, 2);
  ctx.quadraticCurveTo(-9, -flame * 0.7, 0, -flame * 1.9);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(0, -flame * 1.1);
  ctx.quadraticCurveTo(5, -flame * 0.3, 2.5, 2);
  ctx.quadraticCurveTo(0, 4, -2.5, 2);
  ctx.quadraticCurveTo(-5, -flame * 0.3, 0, -flame * 1.1);
  ctx.fill();
  ctx.restore();
}

function drawShelter(ctx, shelter) {
  ctx.save();
  ctx.translate(shelter.x, shelter.y);
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.moveTo(-26, 10);
  ctx.lineTo(0, -26);
  ctx.lineTo(26, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.lineTo(0, -18);
  ctx.lineTo(18, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.lineTo(0, -6);
  ctx.lineTo(8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHound(ctx, hound, elapsed) {
  const run = Math.sin(elapsed * 14 + hound.x * 0.05) * 3;
  ctx.save();
  ctx.translate(hound.x, hound.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 16, 5, 0, 0, TAU);
  ctx.fill();
  const body = hound.flash > 0 ? '#e8e4ff' : '#4a4460';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 10, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(14, -6, 9, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -13);
  ctx.lineTo(11, -21);
  ctx.lineTo(15, -13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -13);
  ctx.lineTo(19, -21);
  ctx.lineTo(22, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = body;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-15, -2);
  ctx.quadraticCurveTo(-24, -8, -22, -16 - run * 0.4);
  ctx.stroke();
  ctx.strokeStyle = '#3a3450';
  ctx.lineWidth = 3;
  for (const [lx, ly] of [[-9, 8], [9, 8]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx + run * 0.4, 12);
    ctx.stroke();
  }
  const glow = hound.flash > 0 ? '#ffffff' : '#c9a7ff';
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(17, -8, 2.2, 0, TAU);
  ctx.arc(20, -5, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, player, inv, elapsed) {
  const bob = player.moving ? Math.sin(elapsed * 11) * 1.6 : Math.sin(elapsed * 2) * 0.8;
  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 5, 0, 0, TAU);
  ctx.fill();
  if (player.swingTimer > 0.25) {
    ctx.strokeStyle = 'rgba(255,210,122,0.85)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 52, player.swingAngle - 0.9, player.swingAngle + 0.9);
    ctx.stroke();
  }
  if (inv.spear > 0) {
    ctx.save();
    ctx.rotate(player.face);
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(30, -8);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(40, -11);
    ctx.lineTo(33, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const cloak = player.hurtTimer > 0 && Math.floor(elapsed * 12) % 2 === 0 ? '#a33' : '#2e6f6a';
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(13, -8, 12, 8);
  ctx.quadraticCurveTo(0, 14, -12, 8);
  ctx.quadraticCurveTo(-13, -8, 0, -16);
  ctx.fill();
  ctx.fillStyle = '#245c57';
  ctx.beginPath();
  ctx.arc(0, -10, 8.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1b1b26';
  ctx.beginPath();
  ctx.arc(0, -9, 5.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(-2, -10, 1.4, 0, TAU);
  ctx.arc(2.5, -10, 1.4, 0, TAU);
  ctx.fill();
  if (inv.torch > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(13, 2, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3c9';
    ctx.beginPath();
    ctx.arc(13, 2, 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,12,0.62)';
  roundRect(ctx, x - 8, y - 8, w + 16, h + 30, 8);
  ctx.fill();
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, x + 22, y - 5, w - 22, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 22, y - 5, Math.max(6, (w - 22) * clamp(frac, 0, 1)), h, 5);
  ctx.fill();
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(label, x + 22, y + h + 8);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lightCtx = light.getContext('2d');
  let terrainFor = null;
  let terrain = null;
  const layout = { craft: [], inv: [], cook: null };

  function ensureTerrain(state) {
    if (terrainFor !== state) {
      terrain = buildTerrain(state);
      terrainFor = state;
    }
  }

  function punchHole(x, y, radius, strength) {
    const g = lightCtx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
    g.addColorStop(0, `rgba(255,255,255,${strength})`);
    g.addColorStop(0.7, `rgba(255,255,255,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(x, y, radius, 0, TAU);
    lightCtx.fill();
  }

  function drawHud(state, screen) {
    const p = state.player;
    const inv = state.inv;
    // Top-left: health and hunger.
    drawBar(ctx, 18, 26, 210, 12, p.health / 100, p.health < 30 ? '#e5484d' : '#7bc96f', `Health ${Math.ceil(p.health)}`, '♥');
    drawBar(ctx, 18, 62, 210, 12, p.hunger / 100, p.hunger < 25 ? '#e8a13c' : '#e8c85a', `Hunger ${Math.ceil(p.hunger)}`, '◐');
    // Top-centre: the day dial.
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,12,0.62)';
    roundRect(ctx, cx - 110, 10, 220, 44, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,240,230,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 44, 26, Math.PI, TAU);
    ctx.stroke();
    const tod = timeOfDay(state);
    const phaseName = { dawn: 'Dawn', day: 'Daytime', dusk: 'Dusk', night: 'Night' }[tod.phase];
    const ang = Math.PI + (state.time / CYCLE_SECONDS) * Math.PI;
    const sx = cx + Math.cos(ang) * 26;
    const sy = 44 + Math.sin(ang) * 26;
    ctx.fillStyle = tod.phase === 'night' ? '#d8d8f5' : '#ffd27a';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Day ${state.day} · ${phaseName}`, cx, 24);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245,240,230,0.75)';
    ctx.fillText(state.rain > 0.4 ? 'Rain — fires burn low' : state.night ? `${state.hounds.length} gloomhound${state.hounds.length === 1 ? '' : 's'} abroad` : 'Gather while the sun is up', cx, 40);
    ctx.restore();
    // Top-right: the tally.
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,12,0.62)';
    roundRect(ctx, VIEW.width - 218, 10, 200, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Hounds slain ${state.stats.houndsSlain}   ·   Best ${state.best} day${state.best === 1 ? '' : 's'}`, VIEW.width - 30, 32);
    ctx.restore();
    // Bottom: the inventory.
    const slots = ['wood', 'stone', 'fiber', 'berry', 'meat', 'roast', 'pelt', 'torch', 'bandage'];
    const slotW = 58;
    const barW = slots.length * slotW + 20;
    const bx = (VIEW.width - barW) / 2;
    const by = VIEW.height - 66;
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,12,0.66)';
    roundRect(ctx, bx, by, barW, 54, 10);
    ctx.fill();
    layout.inv = [];
    slots.forEach((kind, i) => {
      const x = bx + 10 + i * slotW;
      ctx.strokeStyle = 'rgba(245,240,230,0.28)';
      ctx.lineWidth = 1;
      roundRect(ctx, x, by + 7, 50, 40, 6);
      ctx.stroke();
      drawIcon(ctx, kind, x + 16, by + 27, 22);
      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(inv[kind]), x + 31, by + 31);
      if (kind === 'bandage') {
        ctx.fillStyle = 'rgba(245,240,230,0.6)';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText('B', x + 42, by + 16);
      }
      layout.inv.push({ kind, x, y: by + 7, w: 50, h: 40 });
    });
    if (inv.spear > 0) {
      ctx.fillStyle = 'rgba(255,210,122,0.9)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚔ Spear ready', VIEW.width / 2, by - 8);
    }
    ctx.restore();
    // Right: the crafting panel.
    const px = VIEW.width - 196;
    const py = 66;
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,12,0.66)';
    roundRect(ctx, px, py, 178, 34 + RECIPES.length * 34, 10);
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Craft', px + 12, py + 20);
    layout.craft = [];
    RECIPES.forEach((recipe, i) => {
      const y = py + 34 + i * 34;
      const afford = Object.entries(recipe.cost).every(([item, n]) => inv[item] >= n);
      const owned = (recipe.id === 'spear' && inv.spear > 0) || (recipe.id === 'cloak' && inv.cloak > 0);
      const capped = (recipe.id === 'campfire' && state.campfires.length >= 3) || (recipe.id === 'shelter' && state.shelters.length >= 2);
      ctx.fillStyle = owned || capped ? 'rgba(245,240,230,0.35)' : afford ? '#f5f0e6' : 'rgba(245,240,230,0.45)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(`[${recipe.key}] ${recipe.name}`, px + 12, y + 12);
      let cx2 = px + 12;
      ctx.font = '11px system-ui, sans-serif';
      for (const [item, n] of Object.entries(recipe.cost)) {
        drawIcon(ctx, item, cx2 + 6, y + 24, 12);
        ctx.fillStyle = inv[item] >= n ? '#cfe08a' : '#ff9a9a';
        ctx.fillText(String(n), cx2 + 15, y + 28);
        cx2 += 34;
      }
      layout.craft.push({ id: recipe.id, x: px + 6, y: y - 2, w: 166, h: 32 });
    });
    ctx.restore();
    // Toasts.
    ctx.save();
    ctx.textAlign = 'center';
    state.toasts.forEach((toast, i) => {
      ctx.globalAlpha = clamp(toast.life, 0, 1);
      ctx.fillStyle = 'rgba(12,16,12,0.7)';
      const w = ctx.measureText(toast.text).width + 28;
      roundRect(ctx, VIEW.width / 2 - w / 2, 66 + i * 30, w, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#f5f0e6';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(toast.text, VIEW.width / 2, 79 + i * 30);
    });
    ctx.restore();
    // Controls hint.
    ctx.save();
    ctx.fillStyle = 'rgba(245,240,230,0.6)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Click gather / fight · Q eat · F cook · B bandage · 1–6 craft · P pause · M sound', VIEW.width - 14, VIEW.height - 8);
    ctx.restore();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) return;
  }

  function drawScreen(state, screen, best) {
    if (screen === SCREEN_TITLE) {
      ctx.save();
      ctx.fillStyle = 'rgba(8,14,10,0.72)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.fillText('EMBER VALE', VIEW.width / 2, 190);
      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'italic 20px Georgia, serif';
      ctx.fillText('A firekeeper’s survival — gather by day, outlast the dark.', VIEW.width / 2, 232);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(245,240,230,0.85)';
      const lines = [
        'WASD or arrows — walk the vale      Click — gather, chop, fight',
        'Q — eat berries or roast      F — cook meat at a campfire      B — use a bandage',
        '1–6 — craft: campfire, torch, spear, shelter, bandage, pelt cloak',
        'Night belongs to the gloomhounds. Firelight is the only safe ground.',
      ];
      lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 28));
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press Enter or click to begin', VIEW.width / 2, 448);
      if (best > 0) {
        ctx.fillStyle = 'rgba(245,240,230,0.7)';
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText(`Best so far: ${best} day${best === 1 ? '' : 's'}`, VIEW.width / 2, 482);
      }
      ctx.restore();
    } else if (screen === SCREEN_PAUSED) {
      ctx.save();
      ctx.fillStyle = 'rgba(8,14,10,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'bold 40px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Press P to carry on.', VIEW.width / 2, VIEW.height / 2 + 30);
      ctx.restore();
    } else if (screen === SCREEN_OVER) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,8,14,0.78)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9a9a';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText('The vale claims another firekeeper.', VIEW.width / 2, 240);
      ctx.fillStyle = '#f5f0e6';
      ctx.font = '19px system-ui, sans-serif';
      ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} — ${state.stats.houndsSlain} gloomhounds slain, ${state.stats.gathered} things gathered, ${state.stats.cooked} roasts cooked.`, VIEW.width / 2, 300);
      if (state.day >= state.best && state.day > 1) {
        ctx.fillStyle = '#ffd27a';
        ctx.fillText('A new best.', VIEW.width / 2, 336);
      }
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press R to try again', VIEW.width / 2, 400);
      ctx.restore();
    }
  }

  function draw(state, screen, best) {
    ensureTerrain(state);
    const p = state.player;
    const camX = clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    const camY = clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.drawImage(terrain, 0, 0);
    // Glowcaps shimmer after dark.
    const tod = timeOfDay(state);
    if (tod.phase === 'night' || tod.phase === 'dusk') {
      for (const cap of state.decor.glowcaps) {
        const glow = 0.35 + 0.3 * Math.sin(state.elapsed * 2 + cap.phase);
        ctx.fillStyle = `rgba(190,230,140,${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cap.x, cap.y - 4, cap.r + 4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#bfe68c';
        ctx.beginPath();
        ctx.arc(cap.x, cap.y - 4, cap.r, 0, TAU);
        ctx.fill();
      }
    }
    // Resource nodes, deepest first.
    const drawables = [];
    for (const node of state.nodes) {
      if (node.active) drawables.push({ y: node.y, draw: () => {
        if (node.kind === 'pine') drawPine(ctx, node.x, node.y, node.hits === 1 ? 0.8 : 1, node.shake);
        else if (node.kind === 'boulder') drawBoulder(ctx, node.x, node.y, 1, node.shake);
        else if (node.kind === 'bush') drawBush(ctx, node.x, node.y, node.hits, node.shake);
        else drawGrassTuft(ctx, node.x, node.y);
      } });
    }
    for (const shelter of state.shelters) drawables.push({ y: shelter.y, draw: () => drawShelter(ctx, shelter) });
    for (const fire of state.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, state.elapsed, state.rain) });
    for (const hound of state.hounds) drawables.push({ y: hound.y, draw: () => drawHound(ctx, hound, state.elapsed) });
    drawables.push({ y: p.y, draw: () => drawPlayer(ctx, p, state.inv, state.elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    // Particles and floating gains.
    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const fl of state.floats) {
      ctx.globalAlpha = clamp(fl.life, 0, 1);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // --- the light: one darkness pass, holes where fire and lantern burn ---
    const dark = darknessAt(state.time / CYCLE_SECONDS);
    if (dark > 0.01) {
      lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
      lightCtx.globalCompositeOperation = 'source-over';
      lightCtx.fillStyle = `rgba(7,11,30,${dark.toFixed(3)})`;
      lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
      lightCtx.globalCompositeOperation = 'destination-out';
      const px = p.x - camX;
      const py = p.y - camY;
      punchHole(px, py, state.inv.torch > 0 ? TORCH.lightRadius : 120, 0.95);
      for (const fire of state.campfires) {
        punchHole(fire.x - camX, fire.y - camY, CAMPFIRE.lightRadius * (state.rain > 0.4 ? 0.72 : 1), 0.98);
      }
      for (const shelter of state.shelters) punchHole(shelter.x - camX, shelter.y - camY, 110, 0.8);
      for (const cap of state.decor.glowcaps) {
        if (cap.x > camX - 60 && cap.x < camX + VIEW.width + 60 && cap.y > camY - 60 && cap.y < camY + VIEW.height + 60) {
          punchHole(cap.x - camX, cap.y - camY, 42, 0.5);
        }
      }
      ctx.drawImage(light, 0, 0);
      // Warm breath around each fire, over the dark.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fire of state.campfires) {
        const g = ctx.createRadialGradient(fire.x - camX, fire.y - camY, 4, fire.x - camX, fire.y - camY, 150);
        g.addColorStop(0, 'rgba(255,150,60,0.20)');
        g.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fire.x - camX, fire.y - camY, 150, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // Dusk and dawn warm the whole frame a little.
    if (tod.phase === 'dusk' || tod.phase === 'dawn') {
      ctx.fillStyle = 'rgba(255,140,60,0.05)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // Rain streaks.
    if (state.rain > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(200,220,240,${(0.35 * state.rain).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 70; i += 1) {
        const rx = (i * 173 + state.elapsed * 620) % (VIEW.width + 40) - 20;
        const ry = (i * 271 + state.elapsed * 900) % (VIEW.height + 40) - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 16);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Fireflies after dark.
    if (tod.phase === 'night') {
      ctx.save();
      for (let i = 0; i < 42; i += 1) {
        const fx = ((i * 331 + state.elapsed * 12) % (VIEW.width + 80)) - 40;
        const fy = 60 + ((i * 557 + Math.sin(state.elapsed * 0.7 + i) * 40) % (VIEW.height - 120));
        ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(state.elapsed * 1.6 + i * 1.7));
        ctx.fillStyle = '#d8f59a';
        ctx.beginPath();
        ctx.arc(fx, fy, 2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // A soft vignette, so the frame reads as one picture.
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    drawHud(state, screen);
    drawScreen(state, screen, best);
  }

  return { draw, layout, canvas };
}
