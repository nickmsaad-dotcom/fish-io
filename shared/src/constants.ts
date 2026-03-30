/** Tunable game constants shared by client and server. */

// --- World ---
export const WORLD_WIDTH = 8000;
export const WORLD_HEIGHT = 6000;

// --- Tick ---
export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const SEND_RATE = TICK_RATE;

// --- Depth Zones (normalized 0–1, mapped from y-coordinate) ---
export const DEPTH_SURFACE = 0.0;
export const DEPTH_SHALLOWS = 0.2;
export const DEPTH_MID_WATER = 0.4;
export const DEPTH_DEEP = 0.6;
export const DEPTH_ABYSS = 0.8;

// --- Consumption ---
export const EAT_SIZE_RATIO = 1.3;

// --- Depth Modifiers ---
export const DEPTH_SPEED_BONUS = 0.10;
export const DEPTH_SIZE_BONUS = 0.05;
export const DEPTH_SPEED_PENALTY = -0.15;

// --- Hunger / Evolution ---
export const HUNGER_PER_FOOD = 4;
export const HUNGER_PER_NPC_BASE = 15;
export const HUNGER_PER_PLAYER_BASE = 30;
export const HUNGER_TO_EVOLVE = 100;
export const SIZE_GAIN_PER_FOOD = 0.3;
export const SIZE_GAIN_ON_EVOLVE = 8;

// --- Entity Count Targets ---
export const MAX_PLAYERS = 50;
export const MAX_FOOD = 1000;
export const TARGET_NPC_COUNT = 500;
export const SCHOOL_COUNT = 5;
export const SCHOOL_SIZE_MIN = 8;
export const SCHOOL_SIZE_MAX = 15;

// --- Physics ---
export const BASE_SPEED = 200;
export const FRICTION = 0.82;
export const BOOST_MULTIPLIER = 1.6;
export const BOOST_HUNGER_COST = 0.5;
export const SIZE_SPEED_FACTOR = 0.04;
export const BOUNDARY_BOUNCE = 0.5;

// --- Spawning ---
export const INVULNERABILITY_DURATION = 2.0;
export const FOOD_RESPAWN_INTERVAL = 3;
export const NPC_RESPAWN_DELAY = 3.0;

// --- Networking ---
export const INTERP_DELAY = 75;
export const SNAPSHOT_BUFFER_SIZE = 5;
export const VIEWPORT_MARGIN = 0.25;

// --- Client ---
export const CAMERA_SMOOTH_SPEED = 4;
export const PREDICTION_SMOOTH_FACTOR = 15;
export const PREDICTION_SNAP_DISTANCE = 50;

// --- Spatial Hash ---
export const SPATIAL_CELL_SIZE = 200;
