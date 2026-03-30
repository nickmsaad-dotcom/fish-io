/** Fish shape drawing, island rendering, and food particle drawing. */

import { type FishType, type FishTier, FishTier as FT, FISH_DATA } from 'shared';

/** Draw a fish entity on the canvas. */
export function drawFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fishType: FishType,
  vx: number,
  vy: number,
  isLocal: boolean,
  time: number,
  name?: string,
  invulnerable?: boolean,
): void {
  const def = FISH_DATA[fishType];
  if (!def) return;

  const angle = Math.atan2(vy, vx);
  const tailWag = Math.sin(time * 8) * 0.3;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Invulnerability flash
  if (invulnerable && Math.floor(time * 8) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  // Local player glow
  if (isLocal) {
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 15;
  }

  // Body (ellipse)
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Darker top for depth
  ctx.fillStyle = darken(def.color, 0.2);
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.1, size * 0.85, size * 0.3, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Tail (triangle with wag)
  ctx.fillStyle = darken(def.color, 0.1);
  ctx.beginPath();
  const tailX = -size;
  ctx.moveTo(tailX, 0);
  ctx.lineTo(tailX - size * 0.6, -size * 0.45 + tailWag * size * 0.3);
  ctx.lineTo(tailX - size * 0.6, size * 0.45 + tailWag * size * 0.3);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin for T3+
  if (def.tier >= FT.T3) {
    ctx.fillStyle = darken(def.color, 0.15);
    ctx.beginPath();
    ctx.moveTo(size * 0.2, -size * 0.5);
    ctx.lineTo(-size * 0.2, -size * 0.8);
    ctx.lineTo(-size * 0.4, -size * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  // Eye
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  const eyeX = size * 0.5;
  const eyeY = -size * 0.15;
  const eyeR = size * 0.15;
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // Pupil
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.25, eyeY, eyeR * 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Name label
  if (name) {
    ctx.save();
    ctx.font = `${Math.max(10, size * 0.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(name, x, y - size - 6);
    ctx.restore();
  }
}

/** Draw a food particle. */
export function drawFood(ctx: CanvasRenderingContext2D, x: number, y: number, depth: number): void {
  // Color shifts with depth: green near surface, blue deeper
  const r = Math.floor(100 + depth * 50);
  const g = Math.floor(220 - depth * 100);
  const b = Math.floor(130 + depth * 120);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw an island. */
export function drawIsland(ctx: CanvasRenderingContext2D, vertices: { x: number; y: number }[]): void {
  if (vertices.length < 3) return;

  ctx.fillStyle = '#3a6b35';
  ctx.strokeStyle = '#2d5229';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(vertices[0]!.x, vertices[0]!.y);
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i]!.x, vertices[i]!.y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sandy beach edge
  ctx.strokeStyle = '#c4a35a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Draw a cave entrance. */
export function drawCave(
  ctx: CanvasRenderingContext2D,
  zone: { minX: number; minY: number; maxX: number; maxY: number },
): void {
  const cx = (zone.minX + zone.maxX) / 2;
  const w = zone.maxX - zone.minX;
  ctx.fillStyle = 'rgba(10, 10, 30, 0.8)';
  ctx.beginPath();
  ctx.arc(cx, zone.minY, w / 2, 0, Math.PI);
  ctx.fill();
}

/** Draw a preview fish for the UI picker. */
export function drawFishPreview(
  canvas: HTMLCanvasElement,
  fishType: FishType,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = 80;
  canvas.height = 60;
  ctx.clearRect(0, 0, 80, 60);
  drawFish(ctx, 40, 30, 18, fishType, 1, 0, false, 0);
}

// --- Helpers ---

function darken(hex: string, amount: number): string {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((num >> 16) & 0xff) * (1 - amount));
  const g = Math.max(0, ((num >> 8) & 0xff) * (1 - amount));
  const b = Math.max(0, (num & 0xff) * (1 - amount));
  return `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`;
}
