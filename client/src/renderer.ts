/** Canvas renderer: camera system, ocean background, viewport culling, entity drawing. */

import {
  type EntitySnapshot,
  type WorldDataPayload,
  EntityKind,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  CAMERA_SMOOTH_SPEED,
  FISH_DATA,
} from 'shared';
import { drawFish, drawFood, drawIsland, drawCave } from './assets.js';
import type { InterpolatedEntity } from './interpolation.js';
import type { ParticleSystem } from './particles.js';

// Depth zone colors (surface → abyss)
const DEPTH_COLORS: { y: number; color: [number, number, number] }[] = [
  { y: 0, color: [40, 120, 200] },
  { y: 0.2, color: [30, 90, 170] },
  { y: 0.4, color: [20, 60, 130] },
  { y: 0.6, color: [15, 40, 95] },
  { y: 0.8, color: [10, 20, 60] },
  { y: 1.0, color: [5, 10, 30] },
];

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Camera state
  camX = 0;
  camY = 0;
  private targetCamX = 0;
  private targetCamY = 0;
  width = 0;
  height = 0;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /** Update camera to follow target position with smooth lerping. */
  updateCamera(targetX: number, targetY: number, dt: number): void {
    this.targetCamX = targetX - this.width / 2;
    this.targetCamY = targetY - this.height / 2;
    const t = 1 - Math.exp(-CAMERA_SMOOTH_SPEED * dt);
    this.camX += (this.targetCamX - this.camX) * t;
    this.camY += (this.targetCamY - this.camY) * t;
  }

  /** Render the full frame. */
  render(
    localPlayer: { x: number; y: number; size: number; entity: EntitySnapshot | null },
    entities: Map<string, InterpolatedEntity>,
    worldData: WorldDataPayload | null,
    particles: ParticleSystem,
    time: number,
    dt: number,
  ): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Ocean background gradient based on camera position
    this.drawOceanBackground(ctx, w, h);

    // Grid for movement reference
    this.drawGrid(ctx, w, h);

    // World elements
    if (worldData) {
      // Islands
      for (const island of worldData.islands) {
        if (this.isInView(island.bounds.minX, island.bounds.minY,
          island.bounds.maxX - island.bounds.minX,
          island.bounds.maxY - island.bounds.minY)) {
          ctx.save();
          const verts = island.vertices.map(v => ({
            x: v.x - this.camX,
            y: v.y - this.camY,
          }));
          drawIsland(ctx, verts);
          ctx.restore();
        }
      }
      // Caves
      for (const cave of worldData.caves) {
        for (const zone of cave.zones) {
          if (this.isInView(zone.minX, zone.minY,
            zone.maxX - zone.minX, zone.maxY - zone.minY)) {
            drawCave(ctx, {
              minX: zone.minX - this.camX,
              minY: zone.minY - this.camY,
              maxX: zone.maxX - this.camX,
              maxY: zone.maxY - this.camY,
            });
          }
        }
      }
    }

    // Draw entities sorted by size (smaller first, so bigger fish appear on top)
    const sortedEntities = Array.from(entities.values())
      .sort((a, b) => a.size - b.size);

    for (const e of sortedEntities) {
      const sx = e.interpX - this.camX;
      const sy = e.interpY - this.camY;

      // Viewport culling
      if (sx < -e.size * 2 || sx > w + e.size * 2 ||
          sy < -e.size * 2 || sy > h + e.size * 2) continue;

      if (e.kind === EntityKind.FOOD) {
        drawFood(ctx, sx, sy, e.y / WORLD_HEIGHT);
      } else {
        drawFish(ctx, sx, sy, e.size, e.fishType, e.vx, e.vy, false, time, e.name, e.invulnerable);
      }
    }

    // Draw local player on top
    if (localPlayer.entity) {
      const sx = localPlayer.x - this.camX;
      const sy = localPlayer.y - this.camY;
      drawFish(
        ctx, sx, sy, localPlayer.size,
        localPlayer.entity.fishType,
        localPlayer.entity.vx, localPlayer.entity.vy,
        true, time,
        localPlayer.entity.name,
        localPlayer.entity.invulnerable,
      );
    }

    // Particles
    particles.update(dt);
    particles.draw(ctx, this.camX, this.camY);

    // World boundary indicators
    this.drawBoundary(ctx, w, h);
  }

  /** Draw minimap on a separate canvas. */
  drawMinimap(
    mmCtx: CanvasRenderingContext2D,
    mmW: number,
    mmH: number,
    localX: number,
    localY: number,
    entities: Map<string, InterpolatedEntity>,
  ): void {
    mmCtx.clearRect(0, 0, mmW, mmH);
    mmCtx.fillStyle = 'rgba(10, 30, 60, 0.8)';
    mmCtx.fillRect(0, 0, mmW, mmH);

    const scaleX = mmW / WORLD_WIDTH;
    const scaleY = mmH / WORLD_HEIGHT;

    // Draw entities as dots
    for (const e of entities.values()) {
      if (e.kind === EntityKind.FOOD) continue;
      mmCtx.fillStyle = e.kind === EntityKind.PLAYER ? '#4dc9f6' : '#446688';
      const dotSize = Math.max(1, e.size * scaleX * 0.3);
      mmCtx.fillRect(e.interpX * scaleX - dotSize / 2, e.interpY * scaleY - dotSize / 2, dotSize, dotSize);
    }

    // Local player
    mmCtx.fillStyle = '#ff4466';
    mmCtx.fillRect(localX * scaleX - 2, localY * scaleY - 2, 4, 4);

    // Viewport rectangle
    mmCtx.strokeStyle = 'rgba(255,255,255,0.4)';
    mmCtx.lineWidth = 1;
    mmCtx.strokeRect(
      this.camX * scaleX, this.camY * scaleY,
      this.width * scaleX, this.height * scaleY,
    );
  }

  private drawOceanBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const depth = Math.max(0, Math.min(1, (this.camY + h / 2) / WORLD_HEIGHT));

    // Find bracketing color stops
    let from = DEPTH_COLORS[0]!;
    let to = DEPTH_COLORS[1]!;
    for (let i = 0; i < DEPTH_COLORS.length - 1; i++) {
      if (depth >= DEPTH_COLORS[i]!.y && depth <= DEPTH_COLORS[i + 1]!.y) {
        from = DEPTH_COLORS[i]!;
        to = DEPTH_COLORS[i + 1]!;
        break;
      }
    }
    const t = (to.y - from.y) > 0 ? (depth - from.y) / (to.y - from.y) : 0;
    const r = Math.floor(from.color[0] + (to.color[0] - from.color[0]) * t);
    const g = Math.floor(from.color[1] + (to.color[1] - from.color[1]) * t);
    const b = Math.floor(from.color[2] + (to.color[2] - from.color[2]) * t);

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, w, h);
  }

  private drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const gridSize = 120;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;

    const startX = -(this.camX % gridSize);
    const startY = -(this.camY % gridSize);

    ctx.beginPath();
    for (let x = startX; x < w; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = startY; y < h; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawBoundary(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.strokeStyle = 'rgba(255, 60, 60, 0.3)';
    ctx.lineWidth = 4;

    // Only draw boundary lines that are visible
    const left = -this.camX;
    const top = -this.camY;
    const right = WORLD_WIDTH - this.camX;
    const bottom = WORLD_HEIGHT - this.camY;

    if (left > 0 && left < w) { ctx.beginPath(); ctx.moveTo(left, 0); ctx.lineTo(left, h); ctx.stroke(); }
    if (right > 0 && right < w) { ctx.beginPath(); ctx.moveTo(right, 0); ctx.lineTo(right, h); ctx.stroke(); }
    if (top > 0 && top < h) { ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top); ctx.stroke(); }
    if (bottom > 0 && bottom < h) { ctx.beginPath(); ctx.moveTo(0, bottom); ctx.lineTo(w, bottom); ctx.stroke(); }
  }

  private isInView(worldX: number, worldY: number, objW: number, objH: number): boolean {
    const sx = worldX - this.camX;
    const sy = worldY - this.camY;
    return sx + objW > -100 && sx < this.width + 100 &&
           sy + objH > -100 && sy < this.height + 100;
  }
}
