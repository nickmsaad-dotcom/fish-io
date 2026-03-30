/** Shared type definitions for Fish Eat Fish — used by both client and server. */

// --- Branded Types ---

export type EntityId = string & { readonly __brand: 'EntityId' };

// --- Enums ---

export enum FishTier {
  T1 = 1,
  T2 = 2,
  T3 = 3,
  T4 = 4,
  T5 = 5,
  T6 = 6,
}

export enum FishType {
  // Tier 1
  GUPPY = 'GUPPY',
  MINNOW = 'MINNOW',
  CLOWNFISH = 'CLOWNFISH',
  // Tier 2
  TUNA = 'TUNA',
  STINGRAY = 'STINGRAY',
  PUFFERFISH = 'PUFFERFISH',
  // Tier 3
  BARRACUDA = 'BARRACUDA',
  SWORDFISH = 'SWORDFISH',
  OCTOPUS = 'OCTOPUS',
  LIONFISH = 'LIONFISH',
  // Tier 4
  SHARK = 'SHARK',
  MARLIN = 'MARLIN',
  GIANT_SQUID = 'GIANT_SQUID',
  // Tier 5
  ORCA = 'ORCA',
  HAMMERHEAD = 'HAMMERHEAD',
  MANTA_RAY = 'MANTA_RAY',
  // Tier 6
  GREAT_WHITE = 'GREAT_WHITE',
  MEGALODON = 'MEGALODON',
  KRAKEN = 'KRAKEN',
}

export enum DepthZone {
  SURFACE = 'SURFACE',       // 0.0 – 0.2
  SHALLOWS = 'SHALLOWS',     // 0.2 – 0.4
  MID_WATER = 'MID_WATER',   // 0.4 – 0.6
  DEEP = 'DEEP',             // 0.6 – 0.8
  ABYSS = 'ABYSS',           // 0.8 – 1.0
}

export enum EntityKind {
  PLAYER = 'PLAYER',
  NPC_FISH = 'NPC_FISH',
  FOOD = 'FOOD',
}

export enum MessageType {
  // Client → Server
  JOIN = 1,
  INPUT = 2,
  EVOLUTION_PICK = 3,
  RESPAWN = 4,
  PING = 5,
  // Server → Client
  WELCOME = 10,
  SNAPSHOT = 11,
  EVOLUTION_OPTIONS = 12,
  DEATH = 13,
  WORLD_DATA = 14,
  PONG = 15,
}

// --- Component Interfaces ---

export interface Vec2 {
  x: number;
  y: number;
}

export interface Position extends Vec2 {}

export interface Velocity extends Vec2 {}

export interface FishComponent {
  fishType: FishType;
  tier: FishTier;
  size: number;
  hunger: number;
  boosting: boolean;
  depthRange: [number, number];
}

export interface AIComponent {
  state: 'wander' | 'flee' | 'chase';
  targetId: EntityId | null;
  wanderAngle: number;
  wanderTimer: number;
  schoolId: number | null;
}

// --- Entity Snapshot (sent over network) ---

export interface EntitySnapshot {
  id: EntityId;
  kind: EntityKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  fishType: FishType;
  tier: FishTier;
  name?: string;
  hunger?: number;
  boosting?: boolean;
  invulnerable?: boolean;
}

// --- Message Payloads ---

export interface JoinPayload {
  name: string;
  fishType: FishType;
}

export interface InputPayload {
  seq: number;
  dx: number;
  dy: number;
  boost: boolean;
  dt: number;
}

export interface EvolutionPickPayload {
  fishType: FishType;
}

export interface WelcomePayload {
  playerId: EntityId;
  tick: number;
}

export interface SnapshotPayload {
  tick: number;
  lastSeq: number;
  entities: EntitySnapshot[];
  leaderboard: LeaderboardEntry[];
}

export interface EvolutionOptionsPayload {
  options: FishType[];
}

export interface DeathPayload {
  killerName: string;
  score: number;
}

export interface WorldDataPayload {
  width: number;
  height: number;
  islands: IslandData[];
  caves: CaveData[];
}

// --- World Data ---

export interface IslandData {
  id: number;
  vertices: Vec2[];
  bounds: AABB;
}

export interface CaveData {
  id: number;
  islandId: number;
  zones: AABB[];
}

export interface AABB {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  tier: FishTier;
  fishType: FishType;
}

// --- Fish Definition ---

export interface FishDefinition {
  tier: FishTier;
  baseSpeed: number;
  turnRate: number;
  baseSize: number;
  depthRange: [number, number];
  color: string;
  name: string;
  description: string;
}
