/** World generation: islands, caves, and depth zones. */

import {
  type IslandData,
  type CaveData,
  type Vec2,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from 'shared';

export interface WorldState {
  islands: IslandData[];
  caves: CaveData[];
}

const ISLAND_COUNT = 7;
const ISLAND_MIN_RADIUS = 120;
const ISLAND_MAX_RADIUS = 250;
const CAVE_WIDTH = 50;
const CAVE_DEPTH = 200;

/** Generate the game world: islands at the surface with caves underneath. */
export function generateWorld(): WorldState {
  const islands: IslandData[] = [];
  const caves: CaveData[] = [];

  // Distribute islands evenly along the top of the map
  const spacing = WORLD_WIDTH / (ISLAND_COUNT + 1);

  for (let i = 0; i < ISLAND_COUNT; i++) {
    const cx = spacing * (i + 1) + (Math.random() - 0.5) * spacing * 0.4;
    const cy = 80 + Math.random() * 60;
    const rx = ISLAND_MIN_RADIUS + Math.random() * (ISLAND_MAX_RADIUS - ISLAND_MIN_RADIUS);
    const ry = rx * (0.5 + Math.random() * 0.3);

    // Generate island polygon (irregular ellipse)
    const vertices: Vec2[] = [];
    const pointCount = 8 + Math.floor(Math.random() * 5);
    for (let p = 0; p < pointCount; p++) {
      const angle = (p / pointCount) * Math.PI * 2;
      const noise = 0.8 + Math.random() * 0.4;
      vertices.push({
        x: cx + Math.cos(angle) * rx * noise,
        y: cy + Math.sin(angle) * ry * noise,
      });
    }

    const island: IslandData = {
      id: i,
      vertices,
      bounds: {
        minX: Math.min(...vertices.map(v => v.x)),
        minY: Math.min(...vertices.map(v => v.y)),
        maxX: Math.max(...vertices.map(v => v.x)),
        maxY: Math.max(...vertices.map(v => v.y)),
      },
    };
    islands.push(island);

    // Generate cave under island (vertical tunnel)
    const caveX = cx - CAVE_WIDTH / 2;
    const caveTop = island.bounds.maxY;
    const caveBottom = caveTop + CAVE_DEPTH;

    caves.push({
      id: i,
      islandId: i,
      zones: [
        {
          minX: caveX,
          minY: caveTop,
          maxX: caveX + CAVE_WIDTH,
          maxY: caveBottom,
        },
        // Horizontal extension at the bottom
        {
          minX: caveX - CAVE_WIDTH,
          minY: caveBottom - CAVE_WIDTH,
          maxX: caveX + CAVE_WIDTH * 2,
          maxY: caveBottom,
        },
      ],
    });
  }

  return { islands, caves };
}

/** Check if a point is inside a cave (safe zone). */
export function isInCave(x: number, y: number, caves: CaveData[]): boolean {
  for (const cave of caves) {
    for (const zone of cave.zones) {
      if (x >= zone.minX && x <= zone.maxX && y >= zone.minY && y <= zone.maxY) {
        return true;
      }
    }
  }
  return false;
}
