// Shared typescript interfaces for 3D presence map & multiplayer synchronization

export interface Player {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  activity: "idle" | "walking" | "running" | "falling" | "fallen";
  avatarPreset: number;
  lastActive: number;
  isObject?: boolean;
  objectType?: "drone" | "vacuum" | "obstacle" | "human";
  confidence?: number;
}

export interface CsiSample {
  tick: number;
  n_nodes: number;
  variance: number;
  motion: number;
  presence: boolean;
  confidence: number;
  est_persons: number;
  n_persons_rendered: number;
  kp_spread: number;
  rssi: number[];
}

export interface SensingNode {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  range: number;
  status: "active" | "calibrating" | "offline";
  channel: number;
  signalType: "2.4GHz" | "5GHz" | "60GHz_mmWave";
}

// WebSocket Message structures
export type SocketMessageType =
  | "system:welcome"
  | "player:joined"
  | "player:left"
  | "player:move"
  | "player:fall"
  | "player:reset"
  | "sensor:tick"
  | "sensor:update"
  | "room:action"
  | "chat:message";

export interface SocketMessage {
  type: SocketMessageType;
  senderId?: string;
  payload: any;
  timestamp: number;
}
