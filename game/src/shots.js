// Ember Vale: the screenshot scenes behind ?shot=day|night|craft|dawn. Each one plays the
// real rules forward from a fresh world with a scripted firekeeper — gather, craft, then
// hold the frame at a chosen hour — so the picture is what a short game really looks like
// and the same seed always gives the same frame.
import { CYCLE_SECONDS, HOUND, STEP } from './config.js';
import { craft, eat, nearestNode, stepWorld } from './world.js';
import { SCREEN_PLAY } from './render.js';

const MAX_STEPS = 60 * 240;

/** Walk toward (x, y) until close, one fixed step at a time. */
function walkTo(world, x, y, maxSteps) {
  const state = world.state;
  let steps = 0;
  while (steps < maxSteps) {
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) return true;
    holdDaylight(state);
    stepWorld(world, { mx: dx / d, my: dy / d, aimX: x, aimY: y }, STEP);
    steps += 1;
  }
  return false;
}

/** Keep the clock in the morning while the scripted firekeeper gathers. */
function holdDaylight(state) {
  if (state.time > 0.5 * CYCLE_SECONDS) state.time = 0.1 * CYCLE_SECONDS;
}

/** Gather `count` of a resource kind by walking to its nodes and working them. */
function gatherKind(world, kind, count) {
  const state = world.state;
  const give = { pine: 'wood', boulder: 'stone', bush: 'berry', grass: 'fiber' }[kind];
  let steps = 0;
  while (state.inv[give] < count && steps < MAX_STEPS) {
    const found = nearestNode(state, kind, state.player.x, state.player.y);
    if (found === null) break;
    const node = found.node;
    const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    holdDaylight(state);
    if (d < 46) {
      stepWorld(world, { mx: 0, my: 0, aimX: node.x, aimY: node.y, gather: true }, STEP);
    } else {
      stepWorld(world, { mx: (node.x - state.player.x) / d, my: (node.y - state.player.y) / d, aimX: node.x, aimY: node.y }, STEP);
    }
    steps += 1;
  }
}

/** Craft when affordable; gather the missing piece and retry, a few times. */
function craftWith(world, id, needs) {
  const state = world.state;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (craft(state, id)) return true;
    for (const [kind, count] of Object.entries(needs ?? {})) gatherKind(world, kind, count);
  }
  return craft(state, id);
}

/** The shared opening every shot plays: a firekeeper stocks up and lights a fire. */
function stockUp(world, big) {
  gatherKind(world, 'pine', big ? 26 : 18);
  gatherKind(world, 'boulder', big ? 16 : 12);
  gatherKind(world, 'grass', 6);
  gatherKind(world, 'bush', 6);
  craftWith(world, 'campfire', { pine: 5, boulder: 3 });
  craftWith(world, 'torch', { pine: 2, grass: 1 });
  craftWith(world, 'torch', { pine: 2, grass: 1 });
  craftWith(world, 'spear', { pine: 3, boulder: 2 });
  if (big) craftWith(world, 'shelter', { pine: 10, boulder: 5 });
  const state = world.state;
  const fire = state.campfires[0];
  if (fire !== undefined) walkTo(world, fire.x + 70, fire.y + 40, 60 * 20);
}

/** Chase the nearest hound and cut it down with the spear. */
function chaseAndKill(world, maxSeconds) {
  const state = world.state;
  for (let i = 0; i < maxSeconds / STEP; i += 1) {
    if (state.hounds.length === 0) return true;
    const hound = state.hounds[0];
    const dx = hound.x - state.player.x;
    const dy = hound.y - state.player.y;
    const d = Math.hypot(dx, dy) || 1;
    stepWorld(world, { mx: dx / d, my: dy / d, aimX: hound.x, aimY: hound.y, attack: true }, STEP);
    if (state.over) return false;
  }
  return state.hounds.length === 0;
}

/** Place a gloomhound at a chosen offset from the player. */
function placeHound(world, dx, dy) {
  const state = world.state;
  state.hounds.push({
    x: state.player.x + dx, y: state.player.y + dy,
    hp: HOUND.hp, biteTimer: 0, hurtTimer: 0, orbit: Math.atan2(dy, dx), orbitDir: 1, flash: 0,
  });
}

/** Let the world breathe for `seconds` with no input, so flames and particles settle. */
function settle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepWorld(world, { mx: 0, my: 0, aimX: world.state.player.x, aimY: world.state.player.y }, STEP);
  }
}

/**
 * Set `world` to the named scene (day, night, craft or dawn; any other name is day) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  const state = world.state;
  state.time = 0.1 * CYCLE_SECONDS;
  if (name === 'craft') {
    stockUp(world, true);
    state.time = 0.12 * CYCLE_SECONDS;
    gatherKind(world, 'pine', 10);
    gatherKind(world, 'boulder', 8);
    gatherKind(world, 'bush', 8);
    const fire0 = state.campfires[0];
    if (fire0 !== undefined) walkTo(world, fire0.x + 70, fire0.y + 40, 60 * 20);
    settle(world, 1.2);
    return { screen: SCREEN_PLAY };
  }
  stockUp(world, false);
  if (name === 'night') {
    state.time = 0.8 * CYCLE_SECONDS;
    state.night = true;
    placeHound(world, 300, -180);
    placeHound(world, -320, 140);
    placeHound(world, 120, 330);
    settle(world, 2.6);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dawn') {
    // Step out of the firelight so the hound comes to the player, cut it down with the
    // spear, then carry its meat back to the fire and roast it. The hour is set last, so
    // the frame holds the dawn itself.
    const fire = state.campfires[0];
    if (fire !== undefined) walkTo(world, fire.x + 380, fire.y, 60 * 12);
    placeHound(world, 60, 20);
    chaseAndKill(world, 8);
    if (fire !== undefined) walkTo(world, fire.x + 60, fire.y + 30, 60 * 12);
    stepWorld(world, { mx: 0, my: 0, aimX: state.player.x, aimY: state.player.y, cook: true }, STEP);
    eat(state);
    state.day = 2;
    state.time = 0.03 * CYCLE_SECONDS;
    state.night = false;
    settle(world, 1.2);
    return { screen: SCREEN_PLAY };
  }
  // Day: late afternoon, the fire lit, one hound already nosing at the treeline.
  state.time = 0.45 * CYCLE_SECONDS;
  placeHound(world, 430, -120);
  settle(world, 1.2);
  return { screen: SCREEN_PLAY };
}
