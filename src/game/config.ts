export const TOTAL_PAGES = 8;
export const MAZE_COLS = 14;
export const MAZE_ROWS = 14;
export const CELL_SIZE = 8;
export const EYE_HEIGHT = 1.7;
export const PLAYER_RADIUS = 0.42;

export const PLAYER_CONFIG = {
  walkSpeed: 4.4,
  sprintSpeed: 7.1,
  acceleration: 18,
  damping: 10,
  headBobAmount: 0.035,
  headBobSprintAmount: 0.06,
  staminaDrain: 0.24,
  staminaRegen: 0.16,
  maxStamina: 1,
};

export const FLASHLIGHT_CONFIG = {
  maxBattery: 1,
  drainPerSecond: 0.018,
  rechargePerSecond: 0.004,
  lowBatteryThreshold: 0.18,
  coneAngle: Math.PI / 7,
  distance: 22,
};

export const HUNTER_CONFIG = {
  roamSpeed: 2.2,
  investigateSpeed: 3.1,
  huntSpeed: 4.4,
  catchDistance: 1.25,
  visionRange: 28,
  hearingRange: 22,
  flashlightAggroRange: 26,
  searchDuration: 7,
  repathInterval: 0.45,
};

export const WORLD_CONFIG = {
  wallHeight: 3.8,
  wallThickness: 0.45,
  fogNear: 6,
  fogFar: 38,
  ceilingHeight: 3.4,
  fluorescentSpacing: 2,
};
