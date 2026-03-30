/** Client-side prediction: apply input locally for responsive movement, reconcile with server. */

import {
  type EntityId,
  type SnapshotPayload,
  type EntitySnapshot,
  BASE_SPEED,
  FRICTION,
  BOOST_MULTIPLIER,
  SIZE_SPEED_FACTOR,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  PREDICTION_SMOOTH_FACTOR,
  PREDICTION_SNAP_DISTANCE,
} from 'shared';

interface StoredInput {
  seq: number;
  dx: number;
  dy: number;
  boost: boolean;
  dt: number;
}

export class PredictionManager {
  // Predicted player position
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  size = 10;

  // Visual smoothing
  private smoothX = 0;
  private smoothY = 0;
  private smoothFrames = 0;

  // Input history for reconciliation
  private inputHistory: StoredInput[] = [];
  private lastAckedSeq = 0;

  /** Record an input for reconciliation. */
  pushInput(seq: number, dx: number, dy: number, boost: boolean, dt: number): void {
    this.inputHistory.push({ seq, dx, dy, boost, dt });
    // Keep history bounded
    if (this.inputHistory.length > 120) {
      this.inputHistory.splice(0, 60);
    }
  }

  /** Predict local movement immediately. */
  predict(dx: number, dy: number, boost: boolean, dt: number): void {
    const maxSpeed = BASE_SPEED / (1 + Math.sqrt(this.size) * SIZE_SPEED_FACTOR);
    let speed = maxSpeed;
    if (boost) speed *= BOOST_MULTIPLIER;

    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 0.01) {
      this.vx = (dx / len) * speed;
      this.vy = (dy / len) * speed;
    }

    this.vx *= FRICTION;
    this.vy *= FRICTION;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Boundary clamp
    this.x = Math.max(this.size, Math.min(WORLD_WIDTH - this.size, this.x));
    this.y = Math.max(this.size, Math.min(WORLD_HEIGHT - this.size, this.y));
  }

  /** Reconcile with authoritative server state. */
  reconcile(snapshot: SnapshotPayload, localId: EntityId): void {
    // Find our entity in the snapshot
    let serverEntity: EntitySnapshot | null = null;
    for (const e of snapshot.entities) {
      if (e.id === localId) {
        serverEntity = e;
        break;
      }
    }
    if (!serverEntity) return;

    this.size = serverEntity.size;
    this.lastAckedSeq = snapshot.lastSeq;

    // Start from server state
    let predX = serverEntity.x;
    let predY = serverEntity.y;
    let predVx = serverEntity.vx;
    let predVy = serverEntity.vy;

    // Replay unacknowledged inputs
    for (const input of this.inputHistory) {
      if (input.seq <= this.lastAckedSeq) continue;

      const maxSpeed = BASE_SPEED / (1 + Math.sqrt(this.size) * SIZE_SPEED_FACTOR);
      let speed = maxSpeed;
      if (input.boost) speed *= BOOST_MULTIPLIER;

      const len = Math.sqrt(input.dx * input.dx + input.dy * input.dy);
      if (len > 0.01) {
        predVx = (input.dx / len) * speed;
        predVy = (input.dy / len) * speed;
      }

      predVx *= FRICTION;
      predVy *= FRICTION;
      predX += predVx * input.dt;
      predY += predVy * input.dt;

      predX = Math.max(this.size, Math.min(WORLD_WIDTH - this.size, predX));
      predY = Math.max(this.size, Math.min(WORLD_HEIGHT - this.size, predY));
    }

    // Prune acknowledged inputs
    this.inputHistory = this.inputHistory.filter(i => i.seq > this.lastAckedSeq);

    // Check correction magnitude
    const corrDx = predX - this.x;
    const corrDy = predY - this.y;
    const corrDist = Math.sqrt(corrDx * corrDx + corrDy * corrDy);

    if (corrDist > PREDICTION_SNAP_DISTANCE) {
      // Snap immediately (e.g., respawn)
      this.x = predX;
      this.y = predY;
      this.smoothFrames = 0;
    } else if (corrDist > 1) {
      // Smooth correction
      this.smoothX = predX - this.x;
      this.smoothY = predY - this.y;
      this.smoothFrames = PREDICTION_SMOOTH_FACTOR;
    }
  }

  /** Apply visual smoothing and return render position. */
  getRenderPosition(): { x: number; y: number } {
    if (this.smoothFrames > 0) {
      const blend = 1 / this.smoothFrames;
      this.x += this.smoothX * blend;
      this.y += this.smoothY * blend;
      this.smoothX *= (1 - blend);
      this.smoothY *= (1 - blend);
      this.smoothFrames--;
    }
    return { x: this.x, y: this.y };
  }
}
