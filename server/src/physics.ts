/** Server-side physics: movement, friction, boundaries, and depth modifiers. */

import {
  type EntityId,
  type InputPayload,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  BASE_SPEED,
  FRICTION,
  BOOST_MULTIPLIER,
  BOOST_HUNGER_COST,
  SIZE_SPEED_FACTOR,
  BOUNDARY_BOUNCE,
  DEPTH_SPEED_BONUS,
  DEPTH_SPEED_PENALTY,
  DEPTH_SIZE_BONUS,
  DT,
} from 'shared';
import type { EntityManager } from './entities.js';

/** Get normalized depth (0 = surface, 1 = abyss) from y-coordinate. */
export function getDepthAt(y: number): number {
  return Math.max(0, Math.min(1, y / WORLD_HEIGHT));
}

/** Check if a depth value is within a fish's preferred range. */
export function isInDepthRange(depth: number, range: [number, number]): boolean {
  return depth >= range[0] && depth <= range[1];
}

/** Calculate effective speed multiplier based on depth affinity. */
export function depthSpeedMultiplier(depth: number, range: [number, number]): number {
  return isInDepthRange(depth, range) ? 1 + DEPTH_SPEED_BONUS : 1 + DEPTH_SPEED_PENALTY;
}

/** Calculate effective size multiplier based on depth affinity. */
export function depthSizeMultiplier(depth: number, range: [number, number]): number {
  return isInDepthRange(depth, range) ? 1 + DEPTH_SIZE_BONUS : 1;
}

/** Apply player input to velocity. */
export function applyInput(em: EntityManager, id: EntityId, input: InputPayload): void {
  const vel = em.velocities.get(id);
  const fc = em.fish.get(id);
  if (!vel || !fc) return;

  const maxSpeed = BASE_SPEED / (1 + Math.sqrt(fc.size) * SIZE_SPEED_FACTOR);
  const pos = em.positions.get(id);
  const depth = pos ? getDepthAt(pos.y) : 0;
  const depthMul = depthSpeedMultiplier(depth, fc.depthRange);

  let speed = maxSpeed * depthMul;

  // Boost
  if (input.boost && fc.hunger > BOOST_HUNGER_COST * DT) {
    speed *= BOOST_MULTIPLIER;
    fc.hunger = Math.max(0, fc.hunger - BOOST_HUNGER_COST * DT);
    fc.boosting = true;
  } else {
    fc.boosting = false;
  }

  // Normalize direction
  const len = Math.sqrt(input.dx * input.dx + input.dy * input.dy);
  if (len > 0.01) {
    const nx = input.dx / len;
    const ny = input.dy / len;
    vel.x = nx * speed;
    vel.y = ny * speed;
  }
}

/** Apply friction to decelerate entities. */
export function applyFriction(em: EntityManager, id: EntityId): void {
  const vel = em.velocities.get(id);
  if (!vel) return;
  vel.x *= FRICTION;
  vel.y *= FRICTION;
}

/** Integrate velocity into position. */
export function integrate(em: EntityManager, id: EntityId): void {
  const pos = em.positions.get(id);
  const vel = em.velocities.get(id);
  const fc = em.fish.get(id);
  if (!pos || !vel) return;

  pos.x += vel.x * DT;
  pos.y += vel.y * DT;

  // Update spatial hash
  const size = fc ? fc.size : 5;
  em.grid.update(id, pos.x, pos.y, size);
}

/** Keep entities within world bounds with soft bounce. */
export function applyBoundary(em: EntityManager, id: EntityId): void {
  const pos = em.positions.get(id);
  const vel = em.velocities.get(id);
  const fc = em.fish.get(id);
  if (!pos || !vel) return;

  const r = fc ? fc.size : 5;

  if (pos.x - r < 0) { pos.x = r; vel.x = Math.abs(vel.x) * BOUNDARY_BOUNCE; }
  if (pos.x + r > WORLD_WIDTH) { pos.x = WORLD_WIDTH - r; vel.x = -Math.abs(vel.x) * BOUNDARY_BOUNCE; }
  if (pos.y - r < 0) { pos.y = r; vel.y = Math.abs(vel.y) * BOUNDARY_BOUNCE; }
  if (pos.y + r > WORLD_HEIGHT) { pos.y = WORLD_HEIGHT - r; vel.y = -Math.abs(vel.y) * BOUNDARY_BOUNCE; }
}

/** Apply NPC-specific movement: wander direction as velocity. */
export function applyNPCMovement(em: EntityManager, id: EntityId): void {
  const vel = em.velocities.get(id);
  const fc = em.fish.get(id);
  const aiComp = em.ai.get(id);
  const pos = em.positions.get(id);
  if (!vel || !fc || !aiComp || !pos) return;

  const maxSpeed = (BASE_SPEED * 0.4) / (1 + Math.sqrt(fc.size) * SIZE_SPEED_FACTOR);
  const depth = getDepthAt(pos.y);
  const depthMul = depthSpeedMultiplier(depth, fc.depthRange);
  const speed = maxSpeed * depthMul;

  vel.x = Math.cos(aiComp.wanderAngle) * speed;
  vel.y = Math.sin(aiComp.wanderAngle) * speed;
}
