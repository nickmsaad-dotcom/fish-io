/** Snapshot interpolation for smooth remote entity rendering. */

import { type EntityId, type EntitySnapshot, type SnapshotPayload, INTERP_DELAY, TICK_RATE } from 'shared';

export interface InterpolatedEntity extends EntitySnapshot {
  interpX: number;
  interpY: number;
}

const TICK_MS = 1000 / TICK_RATE;

/** Interpolate entities between two snapshots for smooth rendering.
 *  Returns a map of interpolated entities excluding the local player. */
export function interpolateEntities(
  buffer: SnapshotPayload[],
  localPlayerId: EntityId | null,
  now: number,
): Map<EntityId, InterpolatedEntity> {
  const result = new Map<EntityId, InterpolatedEntity>();

  if (buffer.length < 2) {
    // Not enough snapshots — just use latest
    const latest = buffer[buffer.length - 1];
    if (!latest) return result;

    for (const e of latest.entities) {
      if (e.id === localPlayerId) continue;
      result.set(e.id, { ...e, interpX: e.x, interpY: e.y });
    }
    return result;
  }

  // Render time: slightly behind real time for interpolation headroom
  const renderTime = now - INTERP_DELAY;

  // Find the two snapshots bracketing renderTime
  // Estimate snapshot timestamps: latest snapshot arrived ~now, each prior one ~TICK_MS earlier
  const latestIdx = buffer.length - 1;
  const latestTime = now;

  let fromIdx = 0;
  let toIdx = 1;

  for (let i = latestIdx; i >= 1; i--) {
    const iTime = latestTime - (latestIdx - i) * TICK_MS;
    const prevTime = latestTime - (latestIdx - (i - 1)) * TICK_MS;
    if (renderTime >= prevTime && renderTime <= iTime) {
      fromIdx = i - 1;
      toIdx = i;
      break;
    }
  }

  const from = buffer[fromIdx]!;
  const to = buffer[toIdx]!;
  const fromTime = latestTime - (latestIdx - fromIdx) * TICK_MS;
  const toTime = latestTime - (latestIdx - toIdx) * TICK_MS;
  const duration = toTime - fromTime;
  const t = duration > 0 ? Math.max(0, Math.min(1, (renderTime - fromTime) / duration)) : 0;

  // Build lookup for "from" snapshot
  const fromMap = new Map<EntityId, EntitySnapshot>();
  for (const e of from.entities) {
    fromMap.set(e.id, e);
  }

  // Interpolate "to" entities
  for (const toEntity of to.entities) {
    if (toEntity.id === localPlayerId) continue;

    const fromEntity = fromMap.get(toEntity.id);
    if (fromEntity) {
      result.set(toEntity.id, {
        ...toEntity,
        interpX: fromEntity.x + (toEntity.x - fromEntity.x) * t,
        interpY: fromEntity.y + (toEntity.y - fromEntity.y) * t,
      });
    } else {
      result.set(toEntity.id, { ...toEntity, interpX: toEntity.x, interpY: toEntity.y });
    }
  }

  return result;
}
