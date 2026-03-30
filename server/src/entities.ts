/** ECS-lite entity manager with typed component maps and spatial hash integration. */

import {
  type EntityId,
  type Position,
  type Velocity,
  type FishComponent,
  type AIComponent,
  EntityKind,
  SPATIAL_CELL_SIZE,
} from 'shared';
import { SpatialHashGrid } from './spatial-hash.js';

let nextId = 0;

export function createEntityId(): EntityId {
  return `e${nextId++}` as EntityId;
}

export class EntityManager {
  // Component maps
  readonly kinds = new Map<EntityId, EntityKind>();
  readonly positions = new Map<EntityId, Position>();
  readonly velocities = new Map<EntityId, Velocity>();
  readonly fish = new Map<EntityId, FishComponent>();
  readonly ai = new Map<EntityId, AIComponent>();
  readonly names = new Map<EntityId, string>();
  readonly invulnTimers = new Map<EntityId, number>();

  // Spatial index
  readonly grid = new SpatialHashGrid(SPATIAL_CELL_SIZE);

  // Track all entity IDs by kind for fast iteration
  readonly players = new Set<EntityId>();
  readonly npcs = new Set<EntityId>();
  readonly foods = new Set<EntityId>();

  // Food object pool: reuse removed food IDs
  private readonly foodPool: EntityId[] = [];

  /** Create a new entity with required components. Returns the entity ID. */
  add(
    kind: EntityKind,
    pos: Position,
    vel: Velocity,
    size: number,
    fishComp?: FishComponent,
    aiComp?: AIComponent,
    name?: string,
  ): EntityId {
    // Reuse pooled food ID if available
    const id = (kind === EntityKind.FOOD && this.foodPool.length > 0)
      ? this.foodPool.pop()!
      : createEntityId();

    this.kinds.set(id, kind);
    this.positions.set(id, { x: pos.x, y: pos.y });
    this.velocities.set(id, { x: vel.x, y: vel.y });

    if (fishComp) this.fish.set(id, { ...fishComp });
    if (aiComp) this.ai.set(id, { ...aiComp });
    if (name) this.names.set(id, name);

    // Add to kind set
    if (kind === EntityKind.PLAYER) this.players.add(id);
    else if (kind === EntityKind.NPC_FISH) this.npcs.add(id);
    else if (kind === EntityKind.FOOD) this.foods.add(id);

    // Insert into spatial hash
    this.grid.insert(id, pos.x, pos.y, size);

    return id;
  }

  /** Remove an entity, returning its components to pools if applicable. */
  remove(id: EntityId): void {
    const kind = this.kinds.get(id);

    this.kinds.delete(id);
    this.positions.delete(id);
    this.velocities.delete(id);
    this.fish.delete(id);
    this.ai.delete(id);
    this.names.delete(id);
    this.invulnTimers.delete(id);
    this.grid.remove(id);

    if (kind === EntityKind.PLAYER) this.players.delete(id);
    else if (kind === EntityKind.NPC_FISH) this.npcs.delete(id);
    else if (kind === EntityKind.FOOD) {
      this.foods.delete(id);
      this.foodPool.push(id);
    }
  }

  /** Update an entity's position in the spatial hash. */
  updatePosition(id: EntityId, x: number, y: number, size: number): void {
    const pos = this.positions.get(id);
    if (pos) {
      pos.x = x;
      pos.y = y;
      this.grid.update(id, x, y, size);
    }
  }

  /** Get entity count by kind. */
  countByKind(kind: EntityKind): number {
    switch (kind) {
      case EntityKind.PLAYER: return this.players.size;
      case EntityKind.NPC_FISH: return this.npcs.size;
      case EntityKind.FOOD: return this.foods.size;
      default: return 0;
    }
  }

  /** Check if an entity exists. */
  has(id: EntityId): boolean {
    return this.kinds.has(id);
  }
}
