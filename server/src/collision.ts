/** Collision detection and consumption resolution using spatial hash grid. */

import {
  type EntityId,
  EntityKind,
  EAT_SIZE_RATIO,
} from 'shared';
import type { EntityManager } from './entities.js';
import { getDepthAt, depthSizeMultiplier } from './physics.js';

type ConsumptionCallback = (eaterId: EntityId, eatenId: EntityId) => void;

/** Detect all collisions this tick and invoke callback for consumption events. */
export function detectCollisions(em: EntityManager, onConsume: ConsumptionCallback): void {
  // Track entities already eaten this tick to prevent double-consumption
  const eaten = new Set<EntityId>();

  // Check player-vs-everything collisions
  for (const playerId of em.players) {
    if (eaten.has(playerId)) continue;

    const pPos = em.positions.get(playerId);
    const pFish = em.fish.get(playerId);
    if (!pPos || !pFish) continue;

    // Skip invulnerable players as eaters (they can still be invulnerable)
    const invuln = em.invulnTimers.get(playerId);
    const playerInvuln = invuln !== undefined && invuln > 0;

    const depth = getDepthAt(pPos.y);
    const effectiveSize = pFish.size * depthSizeMultiplier(depth, pFish.depthRange);

    // Query nearby entities
    const nearby = em.grid.queryRadius(pPos.x, pPos.y, effectiveSize * 3);

    for (const otherId of nearby) {
      if (otherId === playerId || eaten.has(otherId)) continue;

      const oPos = em.positions.get(otherId);
      const oKind = em.kinds.get(otherId);
      if (!oPos || !oKind) continue;

      // Distance check (circle overlap)
      const dx = pPos.x - oPos.x;
      const dy = pPos.y - oPos.y;
      const distSq = dx * dx + dy * dy;

      if (oKind === EntityKind.FOOD) {
        // Player eats food if overlapping
        const touchDist = effectiveSize + 5;
        if (distSq < touchDist * touchDist) {
          eaten.add(otherId);
          onConsume(playerId, otherId);
        }
        continue;
      }

      // For NPC or other players, check size ratio
      const oFish = em.fish.get(otherId);
      if (!oFish) continue;

      const oDepth = getDepthAt(oPos.y);
      const oEffectiveSize = oFish.size * depthSizeMultiplier(oDepth, oFish.depthRange);

      const touchDist = effectiveSize + oEffectiveSize;
      if (distSq >= touchDist * touchDist) continue;

      // Check if target is invulnerable (can't be eaten)
      if (oKind === EntityKind.PLAYER) {
        const oInvuln = em.invulnTimers.get(otherId);
        if (oInvuln !== undefined && oInvuln > 0) continue;
      }

      // Consumption: bigger eats smaller if ratio met
      if (!playerInvuln && effectiveSize >= oEffectiveSize * EAT_SIZE_RATIO) {
        eaten.add(otherId);
        onConsume(playerId, otherId);
      } else if (oKind === EntityKind.PLAYER && !playerInvuln &&
                 oEffectiveSize >= effectiveSize * EAT_SIZE_RATIO) {
        // Other player eats this player
        eaten.add(playerId);
        onConsume(otherId, playerId);
        break;
      }
    }
  }

  // NPC-vs-food collisions (NPCs eat food but don't grow)
  for (const npcId of em.npcs) {
    if (eaten.has(npcId)) continue;

    const nPos = em.positions.get(npcId);
    const nFish = em.fish.get(npcId);
    if (!nPos || !nFish) continue;

    const nearby = em.grid.queryRadius(nPos.x, nPos.y, nFish.size * 2);
    for (const otherId of nearby) {
      if (otherId === npcId || eaten.has(otherId)) continue;
      if (em.kinds.get(otherId) !== EntityKind.FOOD) continue;

      const oPos = em.positions.get(otherId);
      if (!oPos) continue;

      const dx = nPos.x - oPos.x;
      const dy = nPos.y - oPos.y;
      const touchDist = nFish.size + 5;
      if (dx * dx + dy * dy < touchDist * touchDist) {
        eaten.add(otherId);
        em.remove(otherId);
      }
    }
  }
}
