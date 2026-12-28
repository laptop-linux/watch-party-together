import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { WatchPartyRoom, VideoState, Participant, PlaybackPermissionMode } from '../shared/types';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Ephemeral In-Memory State store
const rooms: Record<string, WatchPartyRoom> = {};

const PORT = process.env.PORT || 4000;

io.on('connection', (socket: Socket) => {
  let currentRoomId: string | null = null;
  let currentUserId: string | null = null;

  socket.on('join_room', ({ roomId, nickname }: { roomId: string; nickname: string }) => {
    currentRoomId = roomId;
    currentUserId = socket.id;

    socket.join(roomId);

    if (!rooms[roomId]) {
      // Initialize room with socket sender as Host
      rooms[roomId] = {
        roomId,
        hostId: currentUserId,
        permissionMode: 'EVERYONE',
        videoState: {
          url: null,
          playing: false,
          currentTime: 0,
          updatedAt: Date.now(),
          sequence: 0
        },
        participants: {}
      };
    }

    const isHost = rooms[roomId].hostId === currentUserId;
    const participant: Participant = {
      id: currentUserId,
      nickname,
      isHost,
      joinedAt: Date.now()
    };

    rooms[roomId].participants[currentUserId] = participant;

    // Send current room state to newly joined user (Late-join synchronization)
    socket.emit('room_state', rooms[roomId]);

    // Broadcast updated participant list
    io.to(roomId).emit('participants_updated', Object.values(rooms[roomId].participants));
  });

  socket.on('sync_video', (payload: { videoState: VideoState }) => {
    if (!currentRoomId || !currentUserId || !rooms[currentRoomId]) return;

    const room = rooms[currentRoomId];

    // Permission Enforcement
    if (room.permissionMode === 'HOST_ONLY' && room.hostId !== currentUserId) {
      // Client is not authorized. Push back official state.
      socket.emit('room_state', room);
      return;
    }

    // Increment state sequence and update server clock
    const serverNow = Date.now();
    room.videoState = {
      ...payload.videoState,
      updatedAt: serverNow,
      sequence: room.videoState.sequence + 1
    };

    // Broadcast authoritative update to everyone else
    socket.to(currentRoomId).emit('video_synced', {
      videoState: room.videoState,
      initiatedBy: currentUserId
    });
  });

  socket.on('send_message', (text: string) => {
    if (!currentRoomId || !currentUserId || !rooms[currentRoomId]) return;
    const sender = rooms[currentRoomId].participants[currentUserId];
    if (!sender) return;

    const message = {
      id: Math.random().toString(36).substring(7),
      senderId: currentUserId,
      nickname: sender.nickname,
      text,
      timestamp: Date.now()
    };

    io.to(currentRoomId).emit('new_message', message);
  });

  socket.on('disconnect', () => {
    if (currentRoomId && currentUserId && rooms[currentRoomId]) {
      const room = rooms[currentRoomId];
      delete room.participants[currentUserId];

      if (Object.keys(room.participants).length === 0) {
        delete rooms[currentRoomId];
      } else if (room.hostId === currentUserId) {
        // Automatically assign a new host if active host left
        const remainingIds = Object.keys(room.participants);
        const newHostId = remainingIds[0];
        room.hostId = newHostId;
        room.participants[newHostId].isHost = true;
        io.to(currentRoomId).emit('room_state', room);
      }

      if (rooms[currentRoomId]) {
        io.to(currentRoomId).emit('participants_updated', Object.values(room.participants));
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`WatchParty Server running on port ${PORT}`);
});
