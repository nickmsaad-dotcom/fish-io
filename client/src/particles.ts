/** Particle system for visual effects: bubbles, eat bursts, trails. */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
}

const MAX_PARTICLES = 300;
const MAX_PARTICLES_MOBILE = 80;

export class ParticleSystem {
  private particles: Particle[] = [];
  private maxCount: number;

  constructor(isMobile: boolean) {
    this.maxCount = isMobile ? MAX_PARTICLES_MOBILE : MAX_PARTICLES;
  }

  /** Spawn bubbles at a position. */
  spawnBubbles(x: number, y: number, count: number): void {
    for (let i = 0; i < count && this.particles.length < this.maxCount; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 40,
        life: 1 + Math.random() * 0.5,
        maxLife: 1.5,
        size: 2 + Math.random() * 3,
        color: '#6ec6f0',
        alpha: 0.6,
      });
    }
  }

  /** Spawn an eat burst effect. */
  spawnEatBurst(x: number, y: number, color: string): void {
    const count = Math.min(12, this.maxCount - this.particles.length);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const speed = 40 + Math.random() * 60;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 3 + Math.random() * 4,
        color,
        alpha: 0.8,
      });
    }
  }

  /** Update all particles. */
  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.alpha = Math.max(0, (p.life / p.maxLife) * 0.8);

      if (p.life <= 0) {
        // Swap-and-pop removal
        this.particles[i] = this.particles[this.particles.length - 1]!;
        this.particles.pop();
      }
    }
  }

  /** Draw all particles. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const p of this.particles) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
