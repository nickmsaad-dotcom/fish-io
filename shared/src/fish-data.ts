/** Fish definitions and evolution paths for all 19 fish types across 6 tiers. */

import { FishTier, FishType, type FishDefinition } from './types.js';

export const FISH_DATA: Record<FishType, FishDefinition> = {
  // --- Tier 1: Starter fish (small, fast, surface-dwelling) ---
  [FishType.GUPPY]: {
    tier: FishTier.T1, baseSpeed: 5.0, turnRate: 8, baseSize: 10,
    depthRange: [0, 0.4], color: '#7ec8e3', name: 'Guppy',
    description: 'A tiny, nimble fish. Great for beginners.',
  },
  [FishType.MINNOW]: {
    tier: FishTier.T1, baseSpeed: 6.0, turnRate: 9, baseSize: 8,
    depthRange: [0, 0.3], color: '#a8d8ea', name: 'Minnow',
    description: 'The fastest starter. Fragile but hard to catch.',
  },
  [FishType.CLOWNFISH]: {
    tier: FishTier.T1, baseSpeed: 4.5, turnRate: 7, baseSize: 12,
    depthRange: [0, 0.35], color: '#ff9944', name: 'Clownfish',
    description: 'A colorful fish with a bit more bulk.',
  },

  // --- Tier 2: Early predators ---
  [FishType.TUNA]: {
    tier: FishTier.T2, baseSpeed: 7.0, turnRate: 5, baseSize: 18,
    depthRange: [0.1, 0.6], color: '#4a90d9', name: 'Tuna',
    description: 'Fast open-water hunter. Poor maneuverability.',
  },
  [FishType.STINGRAY]: {
    tier: FishTier.T2, baseSpeed: 4.0, turnRate: 7, baseSize: 22,
    depthRange: [0.2, 0.8], color: '#6b5b95', name: 'Stingray',
    description: 'Wide and agile. Thrives in deeper water.',
  },
  [FishType.PUFFERFISH]: {
    tier: FishTier.T2, baseSpeed: 3.5, turnRate: 6, baseSize: 24,
    depthRange: [0.05, 0.5], color: '#f5d76e', name: 'Pufferfish',
    description: 'Slow but large for its tier. Hard to eat.',
  },

  // --- Tier 3: Mid-tier specialists ---
  [FishType.BARRACUDA]: {
    tier: FishTier.T3, baseSpeed: 8.0, turnRate: 4, baseSize: 26,
    depthRange: [0.1, 0.5], color: '#c0c0c0', name: 'Barracuda',
    description: 'Lightning fast in a straight line. Deadly ambusher.',
  },
  [FishType.SWORDFISH]: {
    tier: FishTier.T3, baseSpeed: 7.5, turnRate: 5, baseSize: 28,
    depthRange: [0.2, 0.7], color: '#5b8fd4', name: 'Swordfish',
    description: 'A versatile mid-water predator with great reach.',
  },
  [FishType.OCTOPUS]: {
    tier: FishTier.T3, baseSpeed: 4.0, turnRate: 10, baseSize: 30,
    depthRange: [0.3, 0.9], color: '#9b59b6', name: 'Octopus',
    description: 'Extremely agile. Excels in caves and tight spaces.',
  },
  [FishType.LIONFISH]: {
    tier: FishTier.T3, baseSpeed: 4.5, turnRate: 7, baseSize: 25,
    depthRange: [0.15, 0.6], color: '#e74c3c', name: 'Lionfish',
    description: 'Beautiful and dangerous. Balanced stats.',
  },

  // --- Tier 4: Apex predators emerging ---
  [FishType.SHARK]: {
    tier: FishTier.T4, baseSpeed: 6.5, turnRate: 4, baseSize: 38,
    depthRange: [0.1, 0.7], color: '#7f8c8d', name: 'Shark',
    description: 'The classic ocean predator. Fast and powerful.',
  },
  [FishType.MARLIN]: {
    tier: FishTier.T4, baseSpeed: 8.5, turnRate: 3, baseSize: 34,
    depthRange: [0.05, 0.5], color: '#2c82c9', name: 'Marlin',
    description: 'The fastest large fish. Dominates open water.',
  },
  [FishType.GIANT_SQUID]: {
    tier: FishTier.T4, baseSpeed: 4.5, turnRate: 8, baseSize: 42,
    depthRange: [0.5, 1.0], color: '#8e44ad', name: 'Giant Squid',
    description: 'Deep-sea terror. Massive but slow outside the abyss.',
  },

  // --- Tier 5: Ocean titans ---
  [FishType.ORCA]: {
    tier: FishTier.T5, baseSpeed: 7.0, turnRate: 5, baseSize: 48,
    depthRange: [0, 0.6], color: '#2c3e50', name: 'Orca',
    description: 'Intelligent apex predator. Fast and versatile.',
  },
  [FishType.HAMMERHEAD]: {
    tier: FishTier.T5, baseSpeed: 6.0, turnRate: 6, baseSize: 52,
    depthRange: [0.2, 0.8], color: '#95a5a6', name: 'Hammerhead',
    description: 'Wide detection range. Excels across many depth zones.',
  },
  [FishType.MANTA_RAY]: {
    tier: FishTier.T5, baseSpeed: 5.0, turnRate: 7, baseSize: 56,
    depthRange: [0.1, 0.7], color: '#1a5276', name: 'Manta Ray',
    description: 'Massive glider. Huge size compensates for moderate speed.',
  },

  // --- Tier 6: Legendary leviathans ---
  [FishType.GREAT_WHITE]: {
    tier: FishTier.T6, baseSpeed: 7.5, turnRate: 4, baseSize: 62,
    depthRange: [0, 0.7], color: '#bdc3c7', name: 'Great White',
    description: 'The ultimate surface predator. Fast, huge, and terrifying.',
  },
  [FishType.MEGALODON]: {
    tier: FishTier.T6, baseSpeed: 6.0, turnRate: 3, baseSize: 72,
    depthRange: [0.2, 0.9], color: '#5d6d7e', name: 'Megalodon',
    description: 'Ancient giant. The largest fish in the sea.',
  },
  [FishType.KRAKEN]: {
    tier: FishTier.T6, baseSpeed: 5.0, turnRate: 9, baseSize: 68,
    depthRange: [0.6, 1.0], color: '#4a235a', name: 'Kraken',
    description: 'Deep-sea legend. Unstoppable in the abyss.',
  },
};

/** Maps each fish type to valid evolution options at the next tier. */
export const EVOLUTION_PATHS: Partial<Record<FishType, FishType[]>> = {
  // Tier 1 → Tier 2
  [FishType.GUPPY]:     [FishType.TUNA, FishType.PUFFERFISH],
  [FishType.MINNOW]:    [FishType.TUNA, FishType.STINGRAY],
  [FishType.CLOWNFISH]: [FishType.STINGRAY, FishType.PUFFERFISH],

  // Tier 2 → Tier 3
  [FishType.TUNA]:       [FishType.BARRACUDA, FishType.SWORDFISH],
  [FishType.STINGRAY]:   [FishType.OCTOPUS, FishType.LIONFISH],
  [FishType.PUFFERFISH]: [FishType.LIONFISH, FishType.SWORDFISH, FishType.OCTOPUS],

  // Tier 3 → Tier 4
  [FishType.BARRACUDA]: [FishType.SHARK, FishType.MARLIN],
  [FishType.SWORDFISH]: [FishType.MARLIN, FishType.SHARK],
  [FishType.OCTOPUS]:   [FishType.GIANT_SQUID, FishType.SHARK],
  [FishType.LIONFISH]:  [FishType.SHARK, FishType.GIANT_SQUID],

  // Tier 4 → Tier 5
  [FishType.SHARK]:       [FishType.ORCA, FishType.HAMMERHEAD],
  [FishType.MARLIN]:      [FishType.ORCA, FishType.MANTA_RAY],
  [FishType.GIANT_SQUID]: [FishType.HAMMERHEAD, FishType.MANTA_RAY],

  // Tier 5 → Tier 6
  [FishType.ORCA]:       [FishType.GREAT_WHITE, FishType.MEGALODON],
  [FishType.HAMMERHEAD]: [FishType.MEGALODON, FishType.KRAKEN],
  [FishType.MANTA_RAY]:  [FishType.GREAT_WHITE, FishType.KRAKEN],
};

/** Tier 1 fish available as starting choices. */
export const STARTER_FISH: FishType[] = [
  FishType.GUPPY,
  FishType.MINNOW,
  FishType.CLOWNFISH,
];
