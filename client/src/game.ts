/** Client game state management: ties together networking, input, rendering, and prediction. */

import {
  type EntityId,
  type EntitySnapshot,
  type FishType,
  EntityKind,
  TICK_RATE,
} from 'shared';
import { NetworkClient } from './network.js';
import { InputManager } from './input.js';
import { Renderer } from './renderer.js';
import { PredictionManager } from './prediction.js';
import { interpolateEntities, type InterpolatedEntity } from './interpolation.js';
import { ParticleSystem } from './particles.js';
import { UIManager } from './ui.js';

export class GameClient {
  readonly net = new NetworkClient();
  readonly renderer: Renderer;
  readonly input: InputManager;
  readonly prediction = new PredictionManager();
  readonly particles: ParticleSystem;
  readonly ui = new UIManager();

  private canvas: HTMLCanvasElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;

  private playing = false;
  private inputSeq = 0;
  private localEntity: EntitySnapshot | null = null;
  private interpolatedEntities = new Map<string, InterpolatedEntity>();
  private lastTickTime = 0;
  private sendAccum = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas);
    this.particles = new ParticleSystem(this.input.isMobile);

    this.minimapCanvas = document.getElementById('minimap') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;

    this.setupCallbacks();
  }

  start(): void {
    this.net.connect();
    this.ui.showNameScreen();
    this.loop(performance.now());
  }

  private setupCallbacks(): void {
    this.net.onWelcome = (data) => {
      this.playing = true;
      this.prediction.x = 400;
      this.prediction.y = 300;
      this.ui.showHUD();
    };

    this.net.onEvolutionOptions = (data) => {
      this.ui.showEvolution(data);
    };

    this.net.onDeath = (data) => {
      this.playing = false;
      this.localEntity = null;
      this.ui.showDeath(data);
    };

    this.ui.onPlay = (name, fishType) => {
      this.net.sendJoin(name, fishType);
    };

    this.ui.onEvolutionPick = (fishType) => {
      this.net.sendEvolutionPick(fishType);
    };

    this.ui.onRespawn = (name, fishType) => {
      this.net.sendRespawn(name, fishType);
    };
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);

    const dt = Math.min(0.1, (now - (this.lastTickTime || now)) / 1000);
    this.lastTickTime = now;

    if (!this.playing || !this.net.state.playerId) {
      this.renderer.render(
        { x: 0, y: 0, size: 0, entity: null },
        this.interpolatedEntities as Map<string, InterpolatedEntity>,
        this.net.state.worldData,
        this.particles,
        now / 1000,
        dt,
      );
      return;
    }

    const playerId = this.net.state.playerId;

    // Process latest snapshot for reconciliation
    const buffer = this.net.state.snapshotBuffer;
    if (buffer.length > 0) {
      const latest = buffer[buffer.length - 1]!;
      this.prediction.reconcile(latest, playerId);

      // Find local entity data in snapshot
      for (const e of latest.entities) {
        if (e.id === playerId) {
          this.localEntity = e;
          break;
        }
      }

      // Update leaderboard
      this.ui.updateLeaderboard(latest.leaderboard, playerId, this.localEntity?.name ?? '');
    }

    // Input
    const renderPos = this.prediction.getRenderPosition();
    const screenX = renderPos.x - this.renderer.camX;
    const screenY = renderPos.y - this.renderer.camY;
    this.input.update(screenX, screenY);

    // Predict local movement
    this.prediction.predict(
      this.input.state.dx,
      this.input.state.dy,
      this.input.state.boost,
      dt,
    );

    // Send input at tick rate
    this.sendAccum += dt;
    const sendInterval = 1 / TICK_RATE;
    if (this.sendAccum >= sendInterval) {
      this.sendAccum -= sendInterval;
      this.inputSeq++;
      const inputPayload = {
        seq: this.inputSeq,
        dx: this.input.state.dx,
        dy: this.input.state.dy,
        boost: this.input.state.boost,
        dt: sendInterval,
      };
      this.net.sendInput(inputPayload);
      this.prediction.pushInput(
        this.inputSeq,
        this.input.state.dx,
        this.input.state.dy,
        this.input.state.boost,
        sendInterval,
      );
    }

    // Interpolate remote entities
    this.interpolatedEntities = interpolateEntities(
      buffer,
      playerId,
      now,
    ) as Map<string, InterpolatedEntity>;

    // Update camera
    const finalPos = this.prediction.getRenderPosition();
    this.renderer.updateCamera(finalPos.x, finalPos.y, dt);

    // Update HUD
    if (this.localEntity) {
      this.ui.updateHUD(
        this.localEntity.fishType,
        this.localEntity.tier,
        this.localEntity.hunger ?? 0,
        this.localEntity.size,
        finalPos.y,
      );
    }

    // Render
    this.renderer.render(
      {
        x: finalPos.x,
        y: finalPos.y,
        size: this.prediction.size,
        entity: this.localEntity,
      },
      this.interpolatedEntities as Map<string, InterpolatedEntity>,
      this.net.state.worldData,
      this.particles,
      now / 1000,
      dt,
    );

    // Minimap
    this.renderer.drawMinimap(
      this.minimapCtx,
      this.minimapCanvas.width,
      this.minimapCanvas.height,
      finalPos.x,
      finalPos.y,
      this.interpolatedEntities as Map<string, InterpolatedEntity>,
    );

    // Mobile touch controls overlay
    this.input.drawControls(this.renderer['ctx']);
  };
}
