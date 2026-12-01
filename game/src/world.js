// Ember Vale: the world. One fixed-step simulation: a lone firekeeper gathers by day,
// crafts against the dark, and survives the gloomhounds that hunt at night. Nothing here
// touches the screen or the network; render.js paints this state, main.js drives it.
import {
  BEST_KEY, CAMPFIRE, CYCLE_SECONDS, DAY_FRACTION, EAT, GATHER, HOUND, NODE,
  PLAYER, RECIPES, SHELTER, TORCH, WORLD, WORLD_NODES,
} from './config.js';
import { createRandom, pick, range, rangeInt } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAY = 32;
export const EVENT_COOK = 64;
export const EVENT_EAT = 128;
export const EVENT_HURT = 256;
export const EVENT_SLAIN = 512;

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A point inside the world, clear of the pond and the spawn clearing. */
function scatterPoint(rng, pond, margin) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = range(rng, margin, WORLD.width - margin);
    const y = range(rng, margin, WORLD.height - margin);
    const inPond = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.25;
    const nearSpawn = distance(x, y, WORLD.width / 2, WORLD.height / 2) < 190;
    if (!inPond && !nearSpawn) return { x, y };
  }
  return { x: range(rng, 200, WORLD.width - 200), y: range(rng, 200, WORLD.height - 200) };
}

function makeNode(rng, pond, kind, id) {
  const spot = scatterPoint(rng, pond, 70);
  return { id, kind, x: spot.x, y: spot.y, hits: NODE[kind].hits, maxHits: NODE[kind].hits, active: true, respawnAt: 0, shake: 0 };
}

function makeDecor(rng, pond) {
  const flowers = [];
  const tufts = [];
  const pebbles = [];
  const glowcaps = [];
  const blobs = [];
  for (let i = 0; i < 90; i += 1) {
    const spot = scatterPoint(rng, pond, 50);
    flowers.push({ x: spot.x, y: spot.y, color: pick(rng, ['#e8a2c0', '#f2d06b', '#c9a7f5', '#f5f0e6']), phase: rng() * TAU });
  }
  for (let i = 0; i < 240; i += 1) {
    const spot = scatterPoint(rng, pond, 40);
    tufts.push({ x: spot.x, y: spot.y, lean: range(rng, -0.4, 0.4), tall: range(rng, 7, 14) });
  }
  for (let i = 0; i < 40; i += 1) {
    const spot = scatterPoint(rng, pond, 40);
    pebbles.push({ x: spot.x, y: spot.y, r: range(rng, 3, 8) });
  }
  for (let i = 0; i < 16; i += 1) {
    const spot = scatterPoint(rng, pond, 60);
    glowcaps.push({ x: spot.x, y: spot.y, r: range(rng, 5, 9), phase: rng() * TAU });
  }
  for (let i = 0; i < 14; i += 1) {
    blobs.push({
      x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height),
      rx: range(rng, 90, 210), ry: range(rng, 70, 150),
      color: pick(rng, ['#7fae62', '#8fb573', '#6f9e58', '#a8bd6a']),
    });
  }
  return { flowers, tufts, pebbles, glowcaps, blobs };
}

export function createWorld(rng) {
  const pond = { x: 640, y: 420, rx: 250, ry: 140 };
  const state = {
    rng,
    pond,
    decor: makeDecor(rng, pond),
    time: 0.06 * CYCLE_SECONDS,
    day: 1,
    night: false,
    over: false,
    rain: 0,
    rainUntil: 0,
    nextRainAt: 0,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2 + 60, face: -Math.PI / 2,
      health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      hurtTimer: 0, swingTimer: 0, swingAngle: 0, gatherTimer: 0, moving: false,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, roast: 0, pelt: 0, torch: 0, bandage: 0, spear: 0, cloak: 0 },
    nodes: [],
    campfires: [],
    shelters: [],
    hounds: [],
    particles: [],
    floats: [],
    toasts: [],
    stats: { gathered: 0, crafted: 0, houndsSlain: 0, cooked: 0, eaten: 0, nights: 0 },
    best: 0,
    elapsed: 0,
  };
  let id = 0;
  for (const kind of Object.keys(WORLD_NODES)) {
    for (let i = 0; i < WORLD_NODES[kind]; i += 1) state.nodes.push(makeNode(rng, pond, kind, id += 1));
  }
  try {
    state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    state.best = 0;
  }
  return { state, rng };
}

/** The world as a fresh vale again, keeping the best-days record. */
export function resetWorld(world) {
  const best = world.state.best;
  const fresh = createWorld(createRandom((Math.random() * 4294967296) >>> 0));
  fresh.state.best = best;
  world.state = fresh.state;
  world.rng = fresh.rng;
}

export function saveBest(world) {
  const days = world.state.day;
  if (days > world.state.best) {
    world.state.best = days;
    try {
      window.localStorage.setItem(BEST_KEY, String(days));
    } catch {
      // Storage can be off: the best then lasts this visit only.
    }
  }
}

/** Day, dusk, night or dawn, with how far through the cycle we are. */
export function timeOfDay(state) {
  const t = state.time / CYCLE_SECONDS;
  if (t < 0.06) return { phase: 'dawn', t };
  if (t < DAY_FRACTION - 0.08) return { phase: 'day', t };
  if (t < DAY_FRACTION) return { phase: 'dusk', t };
  if (t < 0.94) return { phase: 'night', t };
  return { phase: 'dawn', t };
}

export function isNight(state) {
  const phase = timeOfDay(state).phase;
  return phase === 'night' || phase === 'dusk';
}

export function addToast(state, text) {
  state.toasts = state.toasts.filter((toast) => toast.life > 0.4);
  state.toasts.push({ text, life: 4.5 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, life: 1.1, color });
  if (state.floats.length > 24) state.floats.shift();
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * TAU;
    const v = range(state.rng, speed * 0.4, speed);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 20,
      life: range(state.rng, 0.3, 0.7), maxLife: 0.7, size: range(state.rng, 2, 4.5),
      color, gravity: 60,
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function emberDrift(state, x, y) {
  state.particles.push({
    x: x + range(state.rng, -8, 8), y: y + range(state.rng, -4, 4),
    vx: range(state.rng, -6, 6), vy: range(state.rng, -34, -14),
    life: range(state.rng, 0.8, 1.6), maxLife: 1.6, size: range(state.rng, 1.5, 3),
    color: pick(state.rng, ['#ffb347', '#ff7a3c', '#ffd27a']), gravity: -30,
  });
}

/** The nearest living node of a kind to a point, or null. */
export function nearestNode(state, kind, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active || node.kind !== kind) continue;
    const d = distance(x, y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best === null ? null : { node: best, dist: bestD };
}

/** The nearest hound to a point, or null. */
export function nearestHound(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const hound of state.hounds) {
    const d = distance(x, y, hound.x, hound.y);
    if (d < bestD) {
      bestD = d;
      best = hound;
    }
  }
  return best === null ? null : { hound: best, dist: bestD };
}

/** Whether the player stands in any campfire's keep-out glow. */
export function inFirelight(state, x, y) {
  for (const fire of state.campfires) {
    if (distance(x, y, fire.x, fire.y) < HOUND.fireKeepOut) return true;
  }
  for (const shelter of state.shelters) {
    if (distance(x, y, shelter.x, shelter.y) < SHELTER.healRadius) return true;
  }
  return false;
}

/** Whether a recipe can be afforded right now (and is not already owned, for one-offs). */
export function canCraft(state, id) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (recipe === undefined) return false;
  if (id === 'spear' && state.inv.spear > 0) return false;
  if (id === 'cloak' && state.inv.cloak > 0) return false;
  if (id === 'campfire' && state.campfires.length >= CAMPFIRE.max) return false;
  if (id === 'shelter' && state.shelters.length >= SHELTER.max) return false;
  return Object.entries(recipe.cost).every(([item, n]) => state.inv[item] >= n);
}

/** Pay for a recipe and apply it. Returns true when it was crafted. */
export function craft(state, id) {
  if (!canCraft(state, id)) return false;
  const recipe = RECIPES.find((r) => r.id === id);
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;
  const p = state.player;
  if (id === 'campfire') {
    state.campfires.push({ x: p.x + Math.cos(p.face) * 44, y: p.y + Math.sin(p.face) * 44, born: state.elapsed });
    addToast(state, 'Campfire lit. Its glow is safe ground.');
  } else if (id === 'torch') {
    state.inv.torch += 1;
    addToast(state, 'Torch ready. It burns through the night.');
  } else if (id === 'spear') {
    state.inv.spear = 1;
    addToast(state, 'Spear in hand. Two thrusts end a gloomhound.');
  } else if (id === 'shelter') {
    // A fixed offset from the firekeeper, so it never lands on the campfire.
    state.shelters.push({ x: p.x + 72, y: p.y - 58 });
    addToast(state, 'Shelter raised. Rest beside it to mend.');
  } else if (id === 'bandage') {
    state.inv.bandage += 1;
    addToast(state, 'Bandage stowed. Press B to use it.');
  } else if (id === 'cloak') {
    state.inv.cloak = 1;
    addToast(state, 'Pelt cloak worn. Hound bites hurt half as much.');
  }
  state.stats.crafted += 1;
  burst(state, p.x, p.y - 10, '#ffd27a', 10, 70);
  return true;
}

/** Eat the best food on hand: a berry first, else a roast. */
export function eat(state) {
  const p = state.player;
  if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT.berry.hunger);
    state.stats.eaten += 1;
    addFloat(state, p.x, p.y - 26, '+18 food', '#9be28a');
    return EVENT_EAT;
  }
  if (state.inv.roast > 0) {
    state.inv.roast -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT.roast.hunger);
    p.health = Math.min(PLAYER.maxHealth, p.health + EAT.roast.health);
    state.stats.eaten += 1;
    addFloat(state, p.x, p.y - 26, '+46 food', '#ffb347');
    return EVENT_EAT;
  }
  addToast(state, 'Nothing to eat. Pick glowberries from the bushes.');
  return 0;
}

/** Use a bandage: mends 30 health at once. */
export function useBandage(state) {
  const p = state.player;
  if (state.inv.bandage <= 0) {
    addToast(state, 'No bandage. Craft one: 2 fiber + 1 berry.');
    return 0;
  }
  if (p.health >= PLAYER.maxHealth) {
    addToast(state, 'Already hale. Save the bandage.');
    return 0;
  }
  state.inv.bandage -= 1;
  p.health = Math.min(PLAYER.maxHealth, p.health + 30);
  addFloat(state, p.x, p.y - 26, '+30 health', '#8fd6ff');
  burst(state, p.x, p.y - 8, '#8fd6ff', 8, 50);
  return EVENT_EAT;
}

/** Cook hound meat at a nearby campfire into a roast. */
export function cook(state) {
  const p = state.player;
  if (state.inv.meat <= 0) {
    addToast(state, 'No hound meat to cook. A spear earns it.');
    return 0;
  }
  const nearFire = state.campfires.some((fire) => distance(p.x, p.y, fire.x, fire.y) < 130);
  if (!nearFire) {
    addToast(state, 'Cooking needs a campfire. Stand close to one.');
    return 0;
  }
  state.inv.meat -= 1;
  state.inv.roast += 1;
  state.stats.cooked += 1;
  addFloat(state, p.x, p.y - 26, 'Roast cooked', '#ffb347');
  burst(state, p.x, p.y - 10, '#ff9a3c', 10, 60);
  return EVENT_COOK;
}

function spawnHound(state) {
  // Appear at the world's edge, a good walk from the player, never on top of them.
  for (let tries = 0; tries < 24; tries += 1) {
    const edge = Math.floor(state.rng() * 4);
    const x = edge === 0 ? range(state.rng, 60, WORLD.width - 60) : edge === 1 ? range(state.rng, 60, WORLD.width - 60) : edge === 2 ? 60 : WORLD.width - 60;
    const y = edge === 0 ? 60 : edge === 1 ? WORLD.height - 60 : range(state.rng, 60, WORLD.height - 60);
    if (distance(x, y, state.player.x, state.player.y) > 480) {
      state.hounds.push({ x, y, hp: HOUND.hp, biteTimer: 0, hurtTimer: 0, orbit: state.rng() * TAU, orbitDir: state.rng() < 0.5 ? -1 : 1, flash: 0 });
      return;
    }
  }
}

function startNight(state) {
  state.night = true;
  state.stats.nights += 1;
  const count = Math.min(1 + state.day, 6);
  for (let i = 0; i < count; i += 1) spawnHound(state);
  if (state.inv.torch > 0) {
    state.inv.torch -= 1;
    addToast(state, 'Night falls. A torch burns down to light your way.');
  } else {
    addToast(state, 'Night falls, and the gloomhounds wake. Stay by the fire!');
  }
  if (state.campfires.length === 0) addToast(state, 'No campfire lit. Craft one (1) before the hounds find you.');
}

function startDay(state) {
  state.night = false;
  state.day += 1;
  for (const hound of state.hounds) burst(state, hound.x, hound.y, '#ffd27a', 12, 90);
  state.hounds = [];
  addToast(state, `Day ${state.day}. The dawn burns the hounds away.`);
  // Roll the day's weather: a one-in-five chance of rain.
  if (state.rng() < 0.22) {
    state.nextRainAt = state.elapsed + range(state.rng, 8, 30);
    state.rainUntil = state.nextRainAt + range(state.rng, 18, 36);
    addToast(state, 'Clouds gather. Rain is coming — fires burn low in it.');
  } else {
    state.nextRainAt = 0;
    state.rainUntil = 0;
  }
}

function stepHound(state, hound, dt) {
  const p = state.player;
  hound.biteTimer = Math.max(0, hound.biteTimer - dt);
  hound.hurtTimer = Math.max(0, hound.hurtTimer - dt);
  hound.flash = Math.max(0, hound.flash - dt);
  const dPlayer = distance(hound.x, hound.y, p.x, p.y);
  let tx = p.x;
  let ty = p.y;
  let speed = isNight(state) ? HOUND.nightSpeed : HOUND.speed;
  // A hound will not step into firelight or a shelter's yard: it circles the edge instead.
  let circling = false;
  for (const fire of state.campfires) {
    if (distance(p.x, p.y, fire.x, fire.y) < HOUND.fireKeepOut) {
      hound.orbit += hound.orbitDir * dt * 0.9;
      tx = fire.x + Math.cos(hound.orbit) * (HOUND.fireKeepOut + 22);
      ty = fire.y + Math.sin(hound.orbit) * (HOUND.fireKeepOut + 22);
      circling = true;
      break;
    }
  }
  if (!circling) {
    for (const shelter of state.shelters) {
      if (distance(p.x, p.y, shelter.x, shelter.y) < SHELTER.healRadius) {
        hound.orbit += hound.orbitDir * dt * 0.9;
        tx = shelter.x + Math.cos(hound.orbit) * (SHELTER.healRadius + 30);
        ty = shelter.y + Math.sin(hound.orbit) * (SHELTER.healRadius + 30);
        circling = true;
        break;
      }
    }
  }
  // Carried torchlight makes them hesitate: they close only to a wary ring.
  if (!circling && state.inv.torch > 0 && isNight(state) && dPlayer < HOUND.torchHesitate + 90) {
    hound.orbit += hound.orbitDir * dt * 0.7;
    tx = p.x + Math.cos(hound.orbit) * HOUND.torchHesitate;
    ty = p.y + Math.sin(hound.orbit) * HOUND.torchHesitate;
    circling = true;
    speed *= 0.8;
  }
  if (hound.hurtTimer > 0) {
    // Stung: back away from the player for a beat.
    const away = Math.atan2(hound.y - p.y, hound.x - p.x);
    tx = hound.x + Math.cos(away) * 120;
    ty = hound.y + Math.sin(away) * 120;
  }
  const dx = tx - hound.x;
  const dy = ty - hound.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    hound.x += (dx / d) * speed * dt;
    hound.y += (dy / d) * speed * dt;
  }
  hound.x = clamp(hound.x, 30, WORLD.width - 30);
  hound.y = clamp(hound.y, 30, WORLD.height - 30);
  // Separation: hounds do not pile onto one spot.
  for (const other of state.hounds) {
    if (other === hound) continue;
    const od = distance(hound.x, hound.y, other.x, other.y);
    if (od > 0 && od < 30) {
      const push = (30 - od) / 2;
      const ax = (hound.x - other.x) / od;
      const ay = (hound.y - other.y) / od;
      hound.x += ax * push;
      hound.y += ay * push;
    }
  }
  // The bite, when close enough and the player is not behind firelight.
  if (dPlayer < HOUND.radius + PLAYER.radius + 8 && hound.biteTimer <= 0 && !inFirelight(state, p.x, p.y)) {
    const bite = state.inv.cloak > 0 ? Math.ceil(HOUND.bite / 2) : HOUND.bite;
    p.health -= bite;
    p.hurtTimer = PLAYER.hurtCooldown;
    hound.biteTimer = HOUND.biteCooldown;
    burst(state, p.x, p.y - 6, '#e5484d', 10, 90);
    addFloat(state, p.x, p.y - 26, `-${bite}`, '#ff6b6b');
    return EVENT_HURT;
  }
  return 0;
}

function stepGather(state, input, dt) {
  const p = state.player;
  p.gatherTimer = Math.max(0, p.gatherTimer - dt);
  if (!input.gather || p.gatherTimer > 0) return 0;
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active) continue;
    const d = distance(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  if (best === null || bestD > GATHER.range) return 0;
  p.gatherTimer = GATHER.cooldown;
  p.face = Math.atan2(best.y - p.y, best.x - p.x);
  best.hits -= 1;
  best.shake = 0.22;
  const give = NODE[best.kind].give;
  state.inv[give] += GATHER.yield;
  state.stats.gathered += 1;
  const label = { wood: '+1 wood', stone: '+1 stone', berry: '+1 berry', fiber: '+1 fiber' }[give];
  addFloat(state, best.x, best.y - 24, label, '#e8f5d8');
  burst(state, best.x, best.y - 6, give === 'wood' ? '#c98f4e' : give === 'stone' ? '#b9c0c9' : give === 'berry' ? '#e86a8a' : '#cfe08a', 7, 55);
  if (best.hits <= 0) {
    best.active = false;
    best.respawnAt = state.elapsed + NODE[best.kind].respawn;
  }
  return EVENT_PICKUP;
}

function stepAttack(state, input, dt) {
  const p = state.player;
  p.swingTimer = Math.max(0, p.swingTimer - dt);
  if (!input.attack || p.swingTimer > 0) return 0;
  const reach = state.inv.spear > 0 ? HOUND.attackRangeSpear : HOUND.attackRangePunch;
  const near = nearestHound(state, p.x, p.y);
  // A swing only happens when a hound is actually in reach: holding the mouse near
  // nothing does nothing, so gathering never makes the firekeeper flail at the air.
  if (near === null || near.dist > reach + HOUND.radius) return 0;
  p.swingTimer = HOUND.swingCooldown;
  p.swingAngle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  p.face = p.swingAngle;
  const damage = state.inv.spear > 0 ? HOUND.spearDamage : HOUND.punchDamage;
  const hound = near.hound;
  hound.hp -= damage;
  hound.flash = 0.16;
  hound.hurtTimer = 0.55;
  const away = Math.atan2(hound.y - p.y, hound.x - p.x);
  hound.x += Math.cos(away) * 46;
  hound.y += Math.sin(away) * 46;
  burst(state, hound.x, hound.y - 6, '#ffd27a', 12, 110);
  addFloat(state, hound.x, hound.y - 24, `-${damage}`, '#ffd27a');
  if (hound.hp <= 0) {
    state.hounds = state.hounds.filter((h) => h !== hound);
    state.inv.meat += HOUND.dropMeat;
    state.inv.pelt += HOUND.dropPelt;
    state.stats.houndsSlain += 1;
    addFloat(state, hound.x, hound.y - 40, '+1 meat  +1 pelt', '#ffb347');
    burst(state, hound.x, hound.y, '#8a6fd6', 16, 120);
    return EVENT_HIT | EVENT_SLAIN;
  }
  return EVENT_HIT;
}

/** Advance the world one fixed step. `input` is {mx, my, aimX, aimY, gather, attack, eat, cook, bandage, craftId}. */
export function stepWorld(world, input, dt) {
  const state = world.state;
  if (state.over) return 0;
  let events = 0;
  const p = state.player;
  state.elapsed += dt;

  // --- the clock: day into dusk into night into dawn ---
  const wasNight = state.night;
  const prevTime = state.time;
  state.time += dt;
  if (state.time >= CYCLE_SECONDS) {
    state.time -= CYCLE_SECONDS;
    startDay(state);
    events |= EVENT_DAY;
  } else if (!wasNight && state.time / CYCLE_SECONDS >= DAY_FRACTION) {
    startNight(state);
    events |= EVENT_NIGHT;
  }
  if (prevTime < state.time && state.day === 1 && state.time > 14 && state.toasts.length === 0) {
    for (const line of ['Gather wood, stone and berries before dark.', 'Craft a campfire (1) — its light keeps the gloomhounds away.']) addToast(state, line);
  }

  // --- weather: rain fades in and out around its window ---
  const raining = state.elapsed >= state.nextRainAt && state.elapsed < state.rainUntil && state.nextRainAt > 0;
  state.rain = clamp(state.rain + (raining ? dt / 3 : -dt / 3), 0, 1);

  // --- movement ---
  const speed = state.rain > 0.5 ? PLAYER.rainSpeed : isNight(state) ? PLAYER.nightSpeed : PLAYER.speed;
  const mx = input.mx ?? 0;
  const my = input.my ?? 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.1;
  if (p.moving) {
    p.x += (mx / len) * speed * dt;
    p.y += (my / len) * speed * dt;
    p.face = Math.atan2(my, mx);
  }
  p.x = clamp(p.x, 26, WORLD.width - 26);
  p.y = clamp(p.y, 26, WORLD.height - 26);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);

  // --- hunger, health, shelter rest ---
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
  else if (p.hunger > PLAYER.regenHungerFloor && p.hurtTimer <= 0) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regenRate * dt);
  const resting = state.shelters.some((s) => distance(p.x, p.y, s.x, s.y) < SHELTER.healRadius);
  if (resting && isNight(state)) p.health = Math.min(PLAYER.maxHealth, p.health + SHELTER.healRate * dt);

  // --- actions ---
  events |= stepGather(state, input, dt);
  events |= stepAttack(state, input, dt);
  if (input.eat) events |= eat(state);
  if (input.bandage) events |= useBandage(state);
  if (input.cook) events |= cook(state);
  if (input.craftId) {
    if (craft(state, input.craftId)) events |= EVENT_CRAFT;
    else if (!canCraft(state, input.craftId)) addToast(state, 'Not enough gathered for that yet.');
  }

  // --- hounds hunt ---
  for (const hound of [...state.hounds]) events |= stepHound(state, hound, dt);

  // --- nodes grow back elsewhere ---
  for (const node of state.nodes) {
    node.shake = Math.max(0, node.shake - dt);
    if (!node.active && state.elapsed >= node.respawnAt) {
      const spot = scatterPoint(state.rng, state.pond, 70);
      node.x = spot.x;
      node.y = spot.y;
      node.hits = node.maxHits;
      node.active = true;
    }
  }

  // --- campfire embers drift up ---
  if (state.elapsed % 0.12 < dt) {
    for (const fire of state.campfires) emberDrift(state, fire.x, fire.y - 6);
  }

  // --- particles and floating text age ---
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const fl of state.floats) {
    fl.life -= dt;
    fl.y -= 26 * dt;
  }
  state.floats = state.floats.filter((fl) => fl.life > 0);
  for (const toast of state.toasts) toast.life -= dt;
  state.toasts = state.toasts.filter((toast) => toast.life > 0);

  // --- the end ---
  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    saveBest(world);
    events |= EVENT_OVER;
  }
  return events;
}
