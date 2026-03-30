/** WebSocket client: connection, message handling, snapshot buffering. */

import {
  type EntityId,
  type SnapshotPayload,
  type WelcomePayload,
  type EvolutionOptionsPayload,
  type DeathPayload,
  type WorldDataPayload,
  type InputPayload,
  type FishType,
  MessageType,
  SNAPSHOT_BUFFER_SIZE,
} from 'shared';
import { encode, decode, isSnapshot, isWelcome, isEvolutionOptions, isDeath, isWorldData } from 'shared';

export interface NetworkState {
  connected: boolean;
  playerId: EntityId | null;
  snapshotBuffer: SnapshotPayload[];
  worldData: WorldDataPayload | null;
}

type EventCallback<T> = (data: T) => void;

export class NetworkClient {
  private ws: WebSocket | null = null;
  private url: string;

  state: NetworkState = {
    connected: false,
    playerId: null,
    snapshotBuffer: [],
    worldData: null,
  };

  // Event callbacks
  onWelcome: EventCallback<WelcomePayload> | null = null;
  onEvolutionOptions: EventCallback<EvolutionOptionsPayload> | null = null;
  onDeath: EventCallback<DeathPayload> | null = null;

  constructor() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.url = `${protocol}//${location.host}`;
  }

  connect(): void {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.state.connected = true;
    };
    this.ws.onmessage = (event) => {
      const msg = decode(event.data as string);
      if (!msg) return;

      if (isSnapshot(msg)) {
        this.state.snapshotBuffer.push(msg.d);
        if (this.state.snapshotBuffer.length > SNAPSHOT_BUFFER_SIZE) {
          this.state.snapshotBuffer.shift();
        }
      } else if (isWelcome(msg)) {
        this.state.playerId = msg.d.playerId;
        this.onWelcome?.(msg.d);
      } else if (isEvolutionOptions(msg)) {
        this.onEvolutionOptions?.(msg.d);
      } else if (isDeath(msg)) {
        this.onDeath?.(msg.d);
      } else if (isWorldData(msg)) {
        this.state.worldData = msg.d;
      }
    };
    this.ws.onclose = () => {
      this.state.connected = false;
      // Reconnect after delay
      setTimeout(() => this.connect(), 2000);
    };
    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  sendJoin(name: string, fishType: FishType): void {
    this.send(MessageType.JOIN, { name, fishType });
  }

  sendInput(input: InputPayload): void {
    this.send(MessageType.INPUT, input);
  }

  sendEvolutionPick(fishType: FishType): void {
    this.send(MessageType.EVOLUTION_PICK, { fishType });
  }

  sendRespawn(name: string, fishType: FishType): void {
    this.send(MessageType.RESPAWN, { name, fishType });
  }

  private send(type: MessageType, payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(encode(type, payload));
    }
  }
}
