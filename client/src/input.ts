/** Input handling: keyboard/mouse for desktop, virtual joystick for mobile. */

export interface InputState {
  dx: number;
  dy: number;
  boost: boolean;
}

const JOYSTICK_RADIUS = 60;
const DEADZONE = 8;

export class InputManager {
  state: InputState = { dx: 0, dy: 0, boost: false };
  isMobile: boolean;

  private mouseX = 0;
  private mouseY = 0;
  private canvas: HTMLCanvasElement;
  private keys = new Set<string>();

  // Touch joystick state
  private joystickTouchId: number | null = null;
  private joystickBaseX = 0;
  private joystickBaseY = 0;
  private joystickX = 0;
  private joystickY = 0;
  private boostTouchId: number | null = null;

  // Camera offset for mouse-to-world conversion
  cameraX = 0;
  cameraY = 0;
  cameraZoom = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      ('ontouchstart' in window && window.innerWidth < 1200);

    if (this.isMobile) {
      this.setupTouch();
    } else {
      this.setupDesktop();
    }
  }

  /** Get current input state relative to the player's screen center. */
  update(playerScreenX: number, playerScreenY: number): void {
    if (this.isMobile) {
      this.updateMobile();
    } else {
      this.updateDesktop(playerScreenX, playerScreenY);
    }
  }

  /** Draw virtual joystick (mobile only). */
  drawControls(ctx: CanvasRenderingContext2D): void {
    if (!this.isMobile || this.joystickTouchId === null) return;

    // Base circle
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#4dc9f6';
    ctx.beginPath();
    ctx.arc(this.joystickBaseX, this.joystickBaseY, JOYSTICK_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Thumb circle
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#4dc9f6';
    ctx.beginPath();
    ctx.arc(this.joystickX, this.joystickY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private setupDesktop(): void {
    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    });
    window.addEventListener('mousedown', () => { this.state.boost = true; });
    window.addEventListener('mouseup', () => { this.state.boost = false; });
    window.addEventListener('keydown', (e) => { this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.key.toLowerCase()); });

    // Prevent context menu on canvas
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private setupTouch(): void {
    this.canvas.style.touchAction = 'none';

    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.clientX < window.innerWidth / 2) {
          // Left side: joystick
          this.joystickTouchId = touch.identifier;
          this.joystickBaseX = touch.clientX;
          this.joystickBaseY = touch.clientY;
          this.joystickX = touch.clientX;
          this.joystickY = touch.clientY;
        } else {
          // Right side: boost
          this.boostTouchId = touch.identifier;
          this.state.boost = true;
        }
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.identifier === this.joystickTouchId) {
          this.joystickX = touch.clientX;
          this.joystickY = touch.clientY;

          // Clamp to joystick radius
          const dx = this.joystickX - this.joystickBaseX;
          const dy = this.joystickY - this.joystickBaseY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > JOYSTICK_RADIUS) {
            this.joystickX = this.joystickBaseX + (dx / dist) * JOYSTICK_RADIUS;
            this.joystickY = this.joystickBaseY + (dy / dist) * JOYSTICK_RADIUS;
          }
        }
      }
    }, { passive: false });

    const onTouchEnd = (e: TouchEvent) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.identifier === this.joystickTouchId) {
          this.joystickTouchId = null;
          this.state.dx = 0;
          this.state.dy = 0;
        }
        if (touch.identifier === this.boostTouchId) {
          this.boostTouchId = null;
          this.state.boost = false;
        }
      }
    };
    this.canvas.addEventListener('touchend', onTouchEnd);
    this.canvas.addEventListener('touchcancel', onTouchEnd);
  }

  private updateDesktop(playerScreenX: number, playerScreenY: number): void {
    // Direction toward mouse from player's screen position
    const dx = this.mouseX - playerScreenX;
    const dy = this.mouseY - playerScreenY;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 5) {
      this.state.dx = dx / len;
      this.state.dy = dy / len;
    }

    // WASD/Arrow key overrides
    let kx = 0, ky = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) ky -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) ky += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;
    if (kx !== 0 || ky !== 0) {
      const klen = Math.sqrt(kx * kx + ky * ky);
      this.state.dx = kx / klen;
      this.state.dy = ky / klen;
    }
  }

  private updateMobile(): void {
    if (this.joystickTouchId === null) return;

    const dx = this.joystickX - this.joystickBaseX;
    const dy = this.joystickY - this.joystickBaseY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > DEADZONE) {
      this.state.dx = dx / dist;
      this.state.dy = dy / dist;
    } else {
      this.state.dx = 0;
      this.state.dy = 0;
    }
  }
}
