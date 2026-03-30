/** WebSocket server: connection lifecycle, input handling, snapshot broadcasting. */

import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import type { Server as HttpServer } from 'http';
import {
  type EntityId,
  type SnapshotPayload,
  type EntitySnapshot,
  type LeaderboardEntry,
  type InputPayload,
  type AABB,
  MessageType,
  EntityKind,
  FishTier,
  VIEWPORT_MARGIN,
  FISH_DATA,
} from 'shared';
import { encode, decode, isInput, isJoin, isEvolutionPick, isRespawn, isPing } from 'shared';
import type { EntityManager } from './entities.js';

const VIEWPORT_W = 1200;
const VIEWPORT_H = 800;

export interface ClientConnection {
  ws: WebSocket;
  playerId: EntityId | null;
  lastSeq: number;
  inputQueue: InputPayload[];
}

export class NetworkManager {
  private wss: WebSocketServer | null = null;
  readonly clients = new Map<WebSocket, ClientConnection>();

  // Callbacks for game events
  onJoin: ((conn: ClientConnection, name: string, fishType: string) => void) | null = null;
  onInput: null = null; // Inputs are queued, read by game loop
  onEvolutionPick: ((conn: ClientConnection, fishType: string) => void) | null = null;
  onRespawn: ((conn: ClientConnection, name: string, fishType: string) => void) | null = null;
  onDisconnect: ((conn: ClientConnection) => void) | null = null;

  attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ server });
    this.wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
      const conn: ClientConnection = {
        ws,
        playerId: null,
        lastSeq: 0,
        inputQueue: [],
      };
      this.clients.set(ws, conn);

      ws.on('message', (data) => {
        const raw = typeof data === 'string' ? data : data.toString();
        const msg = decode(raw);
        if (!msg) return;

        if (isJoin(msg)) {
          this.onJoin?.(conn, msg.d.name, msg.d.fishType);
        } else if (isInput(msg)) {
          conn.inputQueue.push(msg.d);
        } else if (isEvolutionPick(msg)) {
          this.onEvolutionPick?.(conn, msg.d.fishType);
        } else if (isRespawn(msg)) {
          this.onRespawn?.(conn, msg.d.name, msg.d.fishType);
        } else if (isPing(msg)) {
          ws.send(encode(MessageType.PONG, null));
        }
      });

      ws.on('close', () => {
        this.onDisconnect?.(conn);
        this.clients.delete(ws);
      });

      ws.on('error', () => {
        this.clients.delete(ws);
      });
    });
  }

  /** Send a message to a specific client. */
  send(ws: WebSocket, type: MessageType, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(encode(type, payload));
    }
  }

  /** Build and send per-player snapshots with interest management. */
  broadcastSnapshots(em: EntityManager, tick: number): void {
    // Build leaderboard once
    const leaderboard = this.buildLeaderboard(em);

    for (const [ws, conn] of this.clients) {
      if (!conn.playerId || ws.readyState !== WebSocket.OPEN) continue;

      const pos = em.positions.get(conn.playerId);
      if (!pos) continue;

      // Interest management: query viewport + margin
      const margin = VIEWPORT_MARGIN;
      const halfW = VIEWPORT_W * (1 + margin) / 2;
      const halfH = VIEWPORT_H * (1 + margin) / 2;
      const aabb: AABB = {
        minX: pos.x - halfW,
        minY: pos.y - halfH,
        maxX: pos.x + halfW,
        maxY: pos.y + halfH,
      };

      const nearbyIds = em.grid.query(aabb);
      // Always include self
      nearbyIds.add(conn.playerId);

      const entities: EntitySnapshot[] = [];
      for (const id of nearbyIds) {
        const snap = this.serializeEntity(em, id);
        if (snap) entities.push(snap);
      }

      const snapshot: SnapshotPayload = {
        tick,
        lastSeq: conn.lastSeq,
        entities,
        leaderboard,
      };

      ws.send(encode(MessageType.SNAPSHOT, snapshot));
    }
  }

  private serializeEntity(em: EntityManager, id: EntityId): EntitySnapshot | null {
    const kind = em.kinds.get(id);
    const pos = em.positions.get(id);
    const vel = em.velocities.get(id);
    if (!kind || !pos || !vel) return null;

    const fc = em.fish.get(id);
    const snap: EntitySnapshot = {
      id,
      kind,
      x: Math.round(pos.x * 10) / 10,
      y: Math.round(pos.y * 10) / 10,
      vx: Math.round(vel.x * 10) / 10,
      vy: Math.round(vel.y * 10) / 10,
      size: fc?.size ?? 5,
      fishType: fc?.fishType ?? ('FOOD' as never),
      tier: fc?.tier ?? FishTier.T1,
    };

    // Optional fields for players
    if (kind === EntityKind.PLAYER) {
      snap.name = em.names.get(id);
      snap.hunger = fc?.hunger;
      snap.boosting = fc?.boosting;
      const invuln = em.invulnTimers.get(id);
      snap.invulnerable = invuln !== undefined && invuln > 0;
    }

    return snap;
  }

  private buildLeaderboard(em: EntityManager): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];
    for (const id of em.players) {
      const fc = em.fish.get(id);
      const name = em.names.get(id) ?? 'Unknown';
      if (fc) {
        entries.push({
          name,
          score: Math.round(fc.size * 10),
          tier: fc.tier,
          fishType: fc.fishType,
        });
      }
    }
    entries.sort((a, b) => b.score - a.score);
    return entries.slice(0, 10);
  }
}
