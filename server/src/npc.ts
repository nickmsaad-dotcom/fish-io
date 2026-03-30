/** NPC fish AI: wander, flee, chase, and schooling behaviors. Spawn management. */

import {
  type EntityId,
  type AIComponent,
  EntityKind,
  FishType,
  FishTier,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  TARGET_NPC_COUNT,
  SCHOOL_COUNT,
  SCHOOL_SIZE_MIN,
  SCHOOL_SIZE_MAX,
  DT,
  FISH_DATA,
} from 'shared';
import type { EntityManager } from './entities.js';
import { getDepthAt } from './physics.js';

// NPC fish types per tier for spawning
const NPC_TYPES_BY_TIER: Record<number, FishType[]> = {
  1: [FishType.GUPPY, FishType.MINNOW, FishType.CLOWNFISH],
  2: [FishType.TUNA, FishType.STINGRAY, FishType.PUFFERFISH],
  3: [FishType.BARRACUDA, FishType.SWORDFISH, FishType.LIONFISH],
  4: [FishType.SHARK],
};

const FLEE_RADIUS = 150;
const CHASE_RADIUS = 120;
const WANDER_CHANGE_TIME = 2.0;
const SCAN_LIMIT = 40;

let nextSchoolId = 1;

/** Update AI state for all NPCs. */
export function updateNPCAI(em: EntityManager): void {
  let scanned = 0;

  for (const id of em.npcs) {
    const aiComp = em.ai.get(id);
    const pos = em.positions.get(id);
    const fc = em.fish.get(id);
    if (!aiComp || !pos || !fc) continue;

    // Schooling: if part of a school, apply cohesion and skip individual AI
    if (aiComp.schoolId !== null) {
      updateSchoolMember(em, id, aiComp);
      continue;
    }

    // Wander timer
    aiComp.wanderTimer -= DT;
    if (aiComp.wanderTimer <= 0) {
      aiComp.wanderAngle += (Math.random() - 0.5) * 1.5;
      aiComp.wanderTimer = WANDER_CHANGE_TIME + Math.random() * 2;
    }

    // Depth affinity: drift toward preferred range
    const depth = getDepthAt(pos.y);
    const [minD, maxD] = fc.depthRange;
    const midD = (minD + maxD) / 2;
    if (depth < minD - 0.05) {
      aiComp.wanderAngle = Math.PI * 0.5; // swim down
    } else if (depth > maxD + 0.05) {
      aiComp.wanderAngle = -Math.PI * 0.5; // swim up
    } else if (Math.abs(depth - midD) > 0.15) {
      // Gentle drift toward mid depth
      aiComp.wanderAngle += (depth < midD ? 0.05 : -0.05);
    }

    // Scan for threats and prey (capped for performance)
    if (scanned < SCAN_LIMIT * 10) {
      const nearby = em.grid.queryRadius(pos.x, pos.y, FLEE_RADIUS);
      let threat: { id: EntityId; distSq: number } | null = null;
      let prey: { id: EntityId; distSq: number } | null = null;

      for (const otherId of nearby) {
        if (otherId === id) continue;
        scanned++;
        if (scanned > SCAN_LIMIT * 10) break;

        const oPos = em.positions.get(otherId);
        const oFish = em.fish.get(otherId);
        if (!oPos || !oFish) continue;

        const dx = oPos.x - pos.x;
        const dy = oPos.y - pos.y;
        const distSq = dx * dx + dy * dy;

        if (oFish.size > fc.size * 1.2 && distSq < FLEE_RADIUS * FLEE_RADIUS) {
          if (!threat || distSq < threat.distSq) {
            threat = { id: otherId, distSq };
          }
        } else if (fc.size > oFish.size * 1.3 && distSq < CHASE_RADIUS * CHASE_RADIUS) {
          if (fc.tier >= FishTier.T2 && (!prey || distSq < prey.distSq)) {
            prey = { id: otherId, distSq };
          }
        }
      }

      // React to threats and prey
      if (threat) {
        const tPos = em.positions.get(threat.id);
        if (tPos) {
          aiComp.state = 'flee';
          aiComp.wanderAngle = Math.atan2(pos.y - tPos.y, pos.x - tPos.x);
        }
      } else if (prey) {
        const pPos = em.positions.get(prey.id);
        if (pPos) {
          aiComp.state = 'chase';
          aiComp.wanderAngle = Math.atan2(pPos.y - pos.y, pPos.x - pos.x);
        }
      } else {
        aiComp.state = 'wander';
      }
    }
  }
}

/** Schooling member follows its school leader with boids-like behavior. */
function updateSchoolMember(em: EntityManager, id: EntityId, aiComp: AIComponent): void {
  const pos = em.positions.get(id);
  if (!pos) return;

  // Find school neighbors
  const nearby = em.grid.queryRadius(pos.x, pos.y, 80);
  let avgX = 0, avgY = 0, avgAngle = 0, count = 0;
  let sepX = 0, sepY = 0;

  for (const otherId of nearby) {
    if (otherId === id) continue;
    const oAi = em.ai.get(otherId);
    if (!oAi || oAi.schoolId !== aiComp.schoolId) continue;

    const oPos = em.positions.get(otherId);
    if (!oPos) continue;

    count++;
    avgX += oPos.x;
    avgY += oPos.y;
    avgAngle += oAi.wanderAngle;

    // Separation
    const dx = pos.x - oPos.x;
    const dy = pos.y - oPos.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0 && d < 25) {
      sepX += dx / d;
      sepY += dy / d;
    }
  }

  if (count > 0) {
    // Cohesion: steer toward center
    avgX /= count;
    avgY /= count;
    const towardCenter = Math.atan2(avgY - pos.y, avgX - pos.x);

    // Alignment: match average angle
    avgAngle /= count;

    // Separation angle
    const sepAngle = Math.atan2(sepY, sepX);

    // Blend: cohesion 0.3 + alignment 0.5 + separation 0.2
    aiComp.wanderAngle = avgAngle * 0.5 + towardCenter * 0.3 + sepAngle * 0.2;
  }

  // Add small wander noise
  aiComp.wanderAngle += (Math.random() - 0.5) * 0.1;
}

/** Spawn NPCs to maintain target population across depth zones. */
export function spawnNPCs(em: EntityManager): void {
  const current = em.countByKind(EntityKind.NPC_FISH);
  const deficit = TARGET_NPC_COUNT - current;
  if (deficit <= 0) return;

  // Spawn up to 10 per tick to avoid spikes
  const toSpawn = Math.min(deficit, 10);
  for (let i = 0; i < toSpawn; i++) {
    spawnRandomNPC(em);
  }
}

function spawnRandomNPC(em: EntityManager): void {
  // Pick a random depth zone (weighted toward surface/shallows)
  const y = Math.random() * WORLD_HEIGHT;
  const depth = getDepthAt(y);

  // Pick tier based on depth
  let tier: number;
  if (depth < 0.3) tier = 1;
  else if (depth < 0.5) tier = Math.random() < 0.7 ? 1 : 2;
  else if (depth < 0.7) tier = Math.random() < 0.5 ? 2 : 3;
  else tier = Math.random() < 0.6 ? 3 : 4;

  const types = NPC_TYPES_BY_TIER[tier];
  if (!types || types.length === 0) return;

  const fishType = types[Math.floor(Math.random() * types.length)]!;
  const def = FISH_DATA[fishType];

  const x = Math.random() * WORLD_WIDTH;
  const sizeVariation = 0.8 + Math.random() * 0.4;

  em.add(
    EntityKind.NPC_FISH,
    { x, y },
    { x: 0, y: 0 },
    def.baseSize * sizeVariation,
    {
      fishType,
      tier: def.tier,
      size: def.baseSize * sizeVariation,
      hunger: 0,
      boosting: false,
      depthRange: def.depthRange,
    },
    {
      state: 'wander' as const,
      targetId: null,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: Math.random() * 3,
      schoolId: null,
    },
  );
}

/** Spawn initial schools of fish. */
export function spawnSchools(em: EntityManager): void {
  for (let s = 0; s < SCHOOL_COUNT; s++) {
    const schoolId = nextSchoolId++;
    const cx = 200 + Math.random() * (WORLD_WIDTH - 400);
    const cy = 100 + Math.random() * (WORLD_HEIGHT * 0.4);
    const count = SCHOOL_SIZE_MIN + Math.floor(Math.random() * (SCHOOL_SIZE_MAX - SCHOOL_SIZE_MIN + 1));
    const fishType = FishType.MINNOW;
    const def = FISH_DATA[fishType];
    const angle = Math.random() * Math.PI * 2;

    for (let i = 0; i < count; i++) {
      const x = cx + (Math.random() - 0.5) * 60;
      const y = cy + (Math.random() - 0.5) * 60;

      em.add(
        EntityKind.NPC_FISH,
        { x, y },
        { x: 0, y: 0 },
        def.baseSize,
        {
          fishType,
          tier: def.tier,
          size: def.baseSize,
          hunger: 0,
          boosting: false,
          depthRange: def.depthRange,
        },
        {
          state: 'wander' as const,
          targetId: null,
          wanderAngle: angle + (Math.random() - 0.5) * 0.5,
          wanderTimer: Math.random() * 3,
          schoolId,
        },
      );
    }
  }
}
