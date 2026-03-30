/** Message encoding/decoding for WebSocket communication. JSON-based with typed wrappers. */

import {
  MessageType,
  type JoinPayload,
  type InputPayload,
  type EvolutionPickPayload,
  type WelcomePayload,
  type SnapshotPayload,
  type EvolutionOptionsPayload,
  type DeathPayload,
  type WorldDataPayload,
} from './types.js';

// --- Wire Format ---

interface WireMessage {
  t: MessageType;
  d: unknown;
}

// --- Encode / Decode ---

export function encode(type: MessageType, payload: unknown): string {
  return JSON.stringify({ t: type, d: payload });
}

export function decode(raw: string): WireMessage | null {
  try {
    const msg = JSON.parse(raw) as WireMessage;
    if (typeof msg.t !== 'number') return null;
    return msg;
  } catch {
    return null;
  }
}

// --- Type Guards ---

export function isJoin(msg: WireMessage): msg is WireMessage & { d: JoinPayload } {
  return msg.t === MessageType.JOIN;
}

export function isInput(msg: WireMessage): msg is WireMessage & { d: InputPayload } {
  return msg.t === MessageType.INPUT;
}

export function isEvolutionPick(msg: WireMessage): msg is WireMessage & { d: EvolutionPickPayload } {
  return msg.t === MessageType.EVOLUTION_PICK;
}

export function isRespawn(msg: WireMessage): msg is WireMessage & { d: JoinPayload } {
  return msg.t === MessageType.RESPAWN;
}

export function isPing(msg: WireMessage): boolean {
  return msg.t === MessageType.PING;
}

export function isWelcome(msg: WireMessage): msg is WireMessage & { d: WelcomePayload } {
  return msg.t === MessageType.WELCOME;
}

export function isSnapshot(msg: WireMessage): msg is WireMessage & { d: SnapshotPayload } {
  return msg.t === MessageType.SNAPSHOT;
}

export function isEvolutionOptions(msg: WireMessage): msg is WireMessage & { d: EvolutionOptionsPayload } {
  return msg.t === MessageType.EVOLUTION_OPTIONS;
}

export function isDeath(msg: WireMessage): msg is WireMessage & { d: DeathPayload } {
  return msg.t === MessageType.DEATH;
}

export function isWorldData(msg: WireMessage): msg is WireMessage & { d: WorldDataPayload } {
  return msg.t === MessageType.WORLD_DATA;
}

export function isPong(msg: WireMessage): boolean {
  return msg.t === MessageType.PONG;
}
