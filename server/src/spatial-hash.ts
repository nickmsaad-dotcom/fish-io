/** Spatial hash grid for efficient collision queries and interest management. */

import type { AABB, EntityId } from 'shared';

export class SpatialHashGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Set<EntityId>>();
  private readonly entityCells = new Map<EntityId, string[]>();

  constructor(cellSize: number) {
    this.cellSize = cellSize;
  }

  /** Insert an entity at a position with a radius into all overlapping cells. */
  insert(id: EntityId, x: number, y: number, radius: number): void {
    const keys = this.getCellKeys(x, y, radius);
    this.entityCells.set(id, keys);
    for (const key of keys) {
      let cell = this.cells.get(key);
      if (!cell) {
        cell = new Set();
        this.cells.set(key, cell);
      }
      cell.add(id);
    }
  }

  /** Remove an entity from all cells. */
  remove(id: EntityId): void {
    const keys = this.entityCells.get(id);
    if (!keys) return;
    for (const key of keys) {
      const cell = this.cells.get(key);
      if (cell) {
        cell.delete(id);
        if (cell.size === 0) this.cells.delete(key);
      }
    }
    this.entityCells.delete(id);
  }

  /** Update an entity's position — removes from old cells and inserts into new ones. */
  update(id: EntityId, x: number, y: number, radius: number): void {
    this.remove(id);
    this.insert(id, x, y, radius);
  }

  /** Query all entity IDs within an axis-aligned bounding box. */
  query(aabb: AABB): Set<EntityId> {
    const result = new Set<EntityId>();
    const minCX = Math.floor(aabb.minX / this.cellSize);
    const maxCX = Math.floor(aabb.maxX / this.cellSize);
    const minCY = Math.floor(aabb.minY / this.cellSize);
    const maxCY = Math.floor(aabb.maxY / this.cellSize);

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cy = minCY; cy <= maxCY; cy++) {
        const cell = this.cells.get(`${cx},${cy}`);
        if (cell) {
          for (const id of cell) result.add(id);
        }
      }
    }
    return result;
  }

  /** Query all entity IDs within a circular radius. */
  queryRadius(x: number, y: number, radius: number): Set<EntityId> {
    return this.query({
      minX: x - radius,
      minY: y - radius,
      maxX: x + radius,
      maxY: y + radius,
    });
  }

  /** Clear all data. */
  clear(): void {
    this.cells.clear();
    this.entityCells.clear();
  }

  // --- Internal ---

  private getCellKeys(x: number, y: number, radius: number): string[] {
    const minCX = Math.floor((x - radius) / this.cellSize);
    const maxCX = Math.floor((x + radius) / this.cellSize);
    const minCY = Math.floor((y - radius) / this.cellSize);
    const maxCY = Math.floor((y + radius) / this.cellSize);
    const keys: string[] = [];
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cy = minCY; cy <= maxCY; cy++) {
        keys.push(`${cx},${cy}`);
      }
    }
    return keys;
  }
}
