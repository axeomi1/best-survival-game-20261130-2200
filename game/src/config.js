// Ember Vale: every tuned number lives here, so the world's shape can be read at a glance.
export const STEP = 1 / 60;
export const WORLD = { width: 2600, height: 1900 };
export const VIEW = { width: 1280, height: 720 };

export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;
export const DAY_FRACTION = DAY_SECONDS / CYCLE_SECONDS;

export const PLAYER = {
  radius: 16,
  speed: 178,
  nightSpeed: 168,
  rainSpeed: 158,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 100 / 260,
  starveDamage: 2.2,
  regenRate: 1.6,
  regenHungerFloor: 60,
  hurtCooldown: 0.6,
};

export const GATHER = { range: 62, cooldown: 0.42, yield: 1 };
export const NODE = {
  pine: { hits: 3, give: 'wood', respawn: 50 },
  boulder: { hits: 3, give: 'stone', respawn: 55 },
  bush: { hits: 2, give: 'berry', respawn: 70 },
  grass: { hits: 1, give: 'fiber', respawn: 30 },
};
export const WORLD_NODES = { pine: 42, boulder: 24, bush: 22, grass: 55 };

export const RECIPES = [
  { id: 'campfire', key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light and safety. Hounds will not enter its glow.' },
  { id: 'torch', key: '2', name: 'Torch', cost: { wood: 2, fiber: 1 }, desc: 'Carried light. One torch is burned each night.' },
  { id: 'spear', key: '3', name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'A real weapon. Two thrusts end a gloomhound.' },
  { id: 'shelter', key: '4', name: 'Shelter', cost: { wood: 10, stone: 5 }, desc: 'Rest beside it at night to mend wounds.' },
  { id: 'bandage', key: '5', name: 'Bandage', cost: { fiber: 2, berry: 1 }, desc: 'Mends 30 health at once.' },
  { id: 'cloak', key: '6', name: 'Pelt Cloak', cost: { pelt: 3 }, desc: 'Hound pelts stitched thick. Bites hurt half as much.' },
];
export const COOK = { cost: { meat: 1 }, give: 'roast' };
export const EAT = { berry: { hunger: 18, health: 0 }, roast: { hunger: 46, health: 6 } };

export const HOUND = {
  radius: 15,
  speed: 128,
  nightSpeed: 138,
  hp: 50,
  bite: 8,
  biteCooldown: 1.0,
  spearDamage: 34,
  punchDamage: 10,
  attackRangeSpear: 78,
  attackRangePunch: 46,
  swingCooldown: 0.45,
  fireKeepOut: 205,
  shelterKeepOut: 125,
  torchHesitate: 150,
  dropMeat: 1,
  dropPelt: 1,
};
export const CAMPFIRE = { lightRadius: 265, max: 3 };
export const SHELTER = { healRadius: 130, healRate: 3.2, max: 2 };
export const TORCH = { lightRadius: 225, burnPerNight: 1 };

export const BEST_KEY = 'ember-vale-best-days';
export const START_TOASTS = [
  'Gather wood, stone and berries before dark.',
  'Craft a campfire (1) — its light keeps the gloomhounds away.',
  'Eat berries (Q) when hunger falls. Hunger at zero eats your health.',
];
