export type PlaybackPermissionMode = 'HOST_ONLY' | 'EVERYONE';

export interface Participant {
  id: string;
  nickname: string;
  isHost: boolean;
  joinedAt: number;
}

export interface VideoState {
  url: string | null;
  playing: boolean;
  currentTime: number;
  updatedAt: number; // Server epoch milliseconds
  sequence: number;   // Ordered authoritative event index
}

export interface WatchPartyRoom {
  roomId: string;
  hostId: string;
  permissionMode: PlaybackPermissionMode;
  videoState: VideoState;
  participants: Record<string, Participant>;
}

// Socket Server and Client Interaction Payloads
export interface SyncPayload {
  videoState: VideoState;
  initiatedBy: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  nickname: string;
  text: string;
  timestamp: number;
}
