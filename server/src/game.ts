/** Server game loop: tick-based simulation orchestrating all game systems. */

import {
  type EntityId,
  type FishComponent,
  type InputPayload,
  EntityKind,
  FishTier,
  FishType,
  MessageType,
  TICK_RATE,
  DT,
  MAX_FOOD,
  FOOD_RESPAWN_INTERVAL,
  INVULNERABILITY_DURATION,
  HUNGER_TO_EVOLVE,
  SIZE_GAIN_ON_EVOLVE,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  FISH_DATA,
} from 'shared';
import { EVOLUTION_PATHS, STARTER_FISH } from 'shared';
import { EntityManager, createEntityId } from './entities.js';
import { NetworkManager, type ClientConnection } from './network.js';
import { applyInput, applyFriction, integrate, applyBoundary, applyNPCMovement } from './physics.js';
import { detectCollisions } from './collision.js';
import { updateNPCAI, spawnNPCs, spawnSchools } from './npc.js';
import { generateWorld, type WorldState } from './world.js';

export class Game {
  readonly em = new EntityManager();
  readonly net = new NetworkManager();
  world: WorldState | null = null;

  private tick = 0;
  private interval: ReturnType<typeof setInterval> | null = null;
  private foodTimer = 0;

  start(): void {
    // Generate world
    this.world = generateWorld();

    // Spawn initial food
    this.spawnFood(MAX_FOOD);

    // Spawn initial NPCs and schools
    spawnNPCs(this.em);
    spawnSchools(this.em);

    // Wire up network callbacks
    this.net.onJoin = (conn, name, fishType) => this.handleJoin(conn, name, fishType);
    this.net.onEvolutionPick = (conn, fishType) => this.handleEvolutionPick(conn, fishType);
    this.net.onRespawn = (conn, name, fishType) => this.handleJoin(conn, name, fishType);
    this.net.onDisconnect = (conn) => this.handleDisconnect(conn);

    // Start game loop
    this.interval = setInterval(() => this.update(), 1000 / TICK_RATE);
    console.log(`Game started at ${TICK_RATE} TPS`);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  private update(): void {
    this.tick++;

    // 1. Process player inputs
    this.processInputs();

    // 2. Update NPC AI
    updateNPCAI(this.em);

    // 3. Apply physics for all entities
    this.updatePhysics();

    // 4. Detect collisions and resolve consumption
    detectCollisions(this.em, (eaterId, eatenId) => {
      this.handleConsumption(eaterId, eatenId);
    });

    // 5. Update invulnerability timers
    this.updateInvulnTimers();

    // 6. Respawn food periodically
    this.foodTimer++;
    if (this.foodTimer >= FOOD_RESPAWN_INTERVAL) {
      this.foodTimer = 0;
      const deficit = MAX_FOOD - this.em.countByKind(EntityKind.FOOD);
      if (deficit > 0) this.spawnFood(Math.min(deficit, 50));
    }

    // 7. Respawn NPCs to maintain population
    spawnNPCs(this.em);

    // 8. Broadcast snapshots
    this.net.broadcastSnapshots(this.em, this.tick);
  }

  private processInputs(): void {
    for (const [, conn] of this.net.clients) {
      if (!conn.playerId) continue;
      if (!this.em.has(conn.playerId)) continue;

      // Process all queued inputs, keep the latest seq
      let lastInput: InputPayload | null = null;
      for (const input of conn.inputQueue) {
        lastInput = input;
        conn.lastSeq = Math.max(conn.lastSeq, input.seq);
      }
      conn.inputQueue.length = 0;

      if (lastInput) {
        applyInput(this.em, conn.playerId, lastInput);
      }
    }
  }

  private updatePhysics(): void {
    // Players
    for (const id of this.em.players) {
      applyFriction(this.em, id);
      integrate(this.em, id);
      applyBoundary(this.em, id);
    }
    // NPCs
    for (const id of this.em.npcs) {
      applyNPCMovement(this.em, id);
      integrate(this.em, id);
      applyBoundary(this.em, id);
    }
    // Food doesn't move
  }

  private handleConsumption(eaterId: EntityId, eatenId: EntityId): void {
    const eaterKind = this.em.kinds.get(eaterId);
    const eatenKind = this.em.kinds.get(eatenId);
    const eaterFish = this.em.fish.get(eaterId);
    if (!eaterKind || !eatenKind || !eaterFish) return;

    if (eatenKind === EntityKind.FOOD) {
      // Eating food: small hunger gain + slight size increase
      eaterFish.hunger += 4;
      eaterFish.size += 0.3;
      this.em.remove(eatenId);
    } else if (eatenKind === EntityKind.NPC_FISH) {
      // Eating NPC: moderate hunger gain based on NPC size
      const eatenFish = this.em.fish.get(eatenId);
      const sizeGain = eatenFish ? eatenFish.size * 0.15 : 2;
      eaterFish.hunger += 15;
      eaterFish.size += sizeGain;
      this.em.remove(eatenId);
    } else if (eatenKind === EntityKind.PLAYER) {
      // Eating player: large hunger gain
      const eatenFish = this.em.fish.get(eatenId);
      const sizeGain = eatenFish ? eatenFish.size * 0.25 : 5;
      eaterFish.hunger += 30;
      eaterFish.size += sizeGain;

      // Notify the eaten player
      const eaterName = this.em.names.get(eaterId) ?? 'Unknown';
      for (const [, conn] of this.net.clients) {
        if (conn.playerId === eatenId) {
          const score = eatenFish ? Math.round(eatenFish.size * 10) : 0;
          this.net.send(conn.ws, MessageType.DEATH, { killerName: eaterName, score });
          this.em.remove(eatenId);
          conn.playerId = null;
          break;
        }
      }
    }

    // Check for evolution
    if (eaterKind === EntityKind.PLAYER && eaterFish.hunger >= HUNGER_TO_EVOLVE) {
      const paths = EVOLUTION_PATHS[eaterFish.fishType];
      if (paths && paths.length > 0) {
        // Send evolution options to the player
        for (const [, conn] of this.net.clients) {
          if (conn.playerId === eaterId) {
            this.net.send(conn.ws, MessageType.EVOLUTION_OPTIONS, { options: paths });
            break;
          }
        }
      }
    }
  }

  private handleEvolutionPick(conn: ClientConnection, fishType: string): void {
    if (!conn.playerId) return;
    const fc = this.em.fish.get(conn.playerId);
    if (!fc) return;

    const paths = EVOLUTION_PATHS[fc.fishType];
    if (!paths || !paths.includes(fishType as FishType)) return;

    const newDef = FISH_DATA[fishType as FishType];
    if (!newDef) return;

    fc.fishType = fishType as FishType;
    fc.tier = newDef.tier;
    fc.size += SIZE_GAIN_ON_EVOLVE;
    fc.hunger = 0;
    fc.depthRange = newDef.depthRange;
  }

  private handleJoin(conn: ClientConnection, name: string, fishType: string): void {
    // Remove old player if reconnecting
    if (conn.playerId && this.em.has(conn.playerId)) {
      this.em.remove(conn.playerId);
    }

    // Validate fish type
    const ft = STARTER_FISH.includes(fishType as FishType)
      ? fishType as FishType
      : FishType.GUPPY;

    const def = FISH_DATA[ft];

    // Spawn at surface area
    const x = 200 + Math.random() * (WORLD_WIDTH - 400);
    const y = 100 + Math.random() * 400;

    const id = this.em.add(
      EntityKind.PLAYER,
      { x, y },
      { x: 0, y: 0 },
      def.baseSize,
      {
        fishType: ft,
        tier: def.tier,
        size: def.baseSize,
        hunger: 0,
        boosting: false,
        depthRange: def.depthRange,
      },
    );

    // Set invulnerability
    this.em.invulnTimers.set(id, INVULNERABILITY_DURATION);
    this.em.names.set(id, name.slice(0, 16) || 'Fish');

    conn.playerId = id;
    conn.lastSeq = 0;
    conn.inputQueue.length = 0;

    // Send welcome + world data
    this.net.send(conn.ws, MessageType.WELCOME, { playerId: id, tick: this.tick });
    if (this.world) {
      this.net.send(conn.ws, MessageType.WORLD_DATA, {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        islands: this.world.islands,
        caves: this.world.caves,
      });
    }
  }

  private handleDisconnect(conn: ClientConnection): void {
    if (conn.playerId && this.em.has(conn.playerId)) {
      this.em.remove(conn.playerId);
    }
    conn.playerId = null;
  }

  private updateInvulnTimers(): void {
    for (const [id, timer] of this.em.invulnTimers) {
      const newTimer = timer - DT;
      if (newTimer <= 0) {
        this.em.invulnTimers.delete(id);
      } else {
        this.em.invulnTimers.set(id, newTimer);
      }
    }
  }

  private spawnFood(count: number): void {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * WORLD_WIDTH;
      const y = Math.random() * WORLD_HEIGHT;
      this.em.add(EntityKind.FOOD, { x, y }, { x: 0, y: 0 }, 5);
    }
  }
}
