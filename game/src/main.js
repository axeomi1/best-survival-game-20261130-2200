// Ember Vale: boot and the one loop. Input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four screens:
// title, play, paused and game over. Mouse clicks gather, fight, craft and cook, wherever
// they land; keys do the same jobs for players who prefer them.
//
// ?seed=N fixes the vale's shape. ?shot=day|night|craft|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, saveBest, stepWorld, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_COOK, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_SLAIN } from './world.js';
import { ACTION_BANDAGE, ACTION_CONFIRM, ACTION_COOK, ACTION_EAT, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.addEventListener('embervale:mute', () => {
  const muted = audio.toggleMute();
  status.textContent = muted ? 'Sound off.' : 'Sound on.';
});

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.state.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    saveBest(world);
    audio.over();
    announce(`The vale claims you. You survived ${world.state.day} days.`);
  }

  /** Where a canvas click landed: a craft button, the bandage slot, or the world itself. */
  function clickAt(x, y) {
    for (const rect of renderer.layout.craft) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        return { craftId: rect.id };
      }
    }
    for (const slot of renderer.layout.inv) {
      if (slot.kind === 'bandage' && x >= slot.x && x <= slot.x + slot.w && y >= slot.y && y <= slot.y + slot.h) {
        return { bandage: true };
      }
    }
    return null;
  }

  function handleActions() {
    const actions = input.takeActions();
    const craftId = input.takeCraft();
    const clicked = input.takeClick();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (clicked) {
      audio.unlock();
      const hit = clickAt(input.mouse().x, input.mouse().y);
      if (hit !== null && hit.craftId !== undefined) {
        world.pendingCraft = hit.craftId;
        return;
      }
      if (hit !== null && hit.bandage === true) {
        world.pendingBandage = true;
        return;
      }
    }
    if (actions & ACTION_EAT) world.pendingEat = true;
    if (actions & ACTION_COOK) world.pendingCook = true;
    if (actions & ACTION_BANDAGE) world.pendingBandage = true;
    if (craftId !== null) world.pendingCraft = craftId;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // The title screen is a still morning in the vale: the world only runs once play begins,
    // so hunger never drains and no hound hunts before the player starts.
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const dir = input.direction();
        const mouse = input.mouse();
        const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, world.state.player.x - VIEW.width / 2));
        const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, world.state.player.y - VIEW.height / 2));
        const stepInput = {
          mx: dir.x,
          my: dir.y,
          aimX: mouse.x + camX,
          aimY: mouse.y + camY,
          gather: input.mouseDown(),
          attack: input.mouseDown(),
          eat: world.pendingEat === true,
          cook: world.pendingCook === true,
          bandage: world.pendingBandage === true,
          craftId: world.pendingCraft ?? null,
        };
        world.pendingEat = false;
        world.pendingCook = false;
        world.pendingBandage = false;
        world.pendingCraft = null;
        const events = stepWorld(world, stepInput, STEP);
        accumulator -= STEP;
        if (events & EVENT_OVER) {
          endGame();
          break;
        }
        if (events & EVENT_HURT) audio.hurt();
        else if (events & EVENT_SLAIN) audio.slain();
        else if (events & EVENT_PICKUP) audio.pickup();
        else if (events & EVENT_CRAFT) audio.craft();
        else if (events & EVENT_COOK) audio.cook();
        else if (events & EVENT_EAT) audio.eat();
        else if (events & EVENT_NIGHT) audio.night();
        else if (events & EVENT_DAY) audio.dawn();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.state.best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Vale. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
