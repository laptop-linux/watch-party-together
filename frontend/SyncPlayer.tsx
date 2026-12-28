import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { VideoState, WatchPartyRoom } from '../shared/types';

interface SyncPlayerProps {
  roomId: string;
  nickname: string;
  socketUrl: string;
}

export const SyncPlayer: React.FC<SyncPlayerProps> = ({ roomId, nickname, socketUrl }) => {
  const [room, setRoom] = useState<WatchPartyRoom | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<any>(null);
  const iframeContainerId = 'yt-iframe-player';
  const stateRef = useRef<VideoState | null>(null);

  useEffect(() => {
    // Initialize Socket connection
    const socket = io(socketUrl);
    socketRef.current = socket;

    socket.emit('join_room', { roomId, nickname });

    socket.on('room_state', (updatedRoom: WatchPartyRoom) => {
      setRoom(updatedRoom);
      stateRef.current = updatedRoom.videoState;
      if (updatedRoom.videoState.url) {
        setVideoUrl(updatedRoom.videoState.url);
      }
      applyIncomingState(updatedRoom.videoState);
    });

    socket.on('video_synced', ({ videoState }: { videoState: VideoState }) => {
      stateRef.current = videoState;
      applyIncomingState(videoState);
    });

    return () => {
      socket.disconnect();
    };
  }, [roomId, nickname, socketUrl]);

  // Load YouTube Player API script
  useEffect(() => {
    if (!(window as any).YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    (window as any).onYouTubeIframeAPIReady = () => {
      initYTPlayer();
    };

    if ((window as any).YT && (window as any).YT.Player) {
      initYTPlayer();
    }
  }, [videoUrl]);

  const initYTPlayer = () => {
    if (!videoUrl) return;
    const videoId = extractYouTubeId(videoUrl);
    if (!videoId) return;

    playerRef.current = new (window as any).YT.Player(iframeContainerId, {
      height: '100%',
      width: '100%',
      videoId: videoId,
      events: {
        'onStateChange': onPlayerStateChange
      }
    });
  };

  const extractYouTubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const onPlayerStateChange = (event: any) => {
    const playerState = event.data;
    if (!socketRef.current || !stateRef.current) return;

    const isPlaying = playerState === (window as any).YT.PlayerState.PLAYING;
    const isPaused = playerState === (window as any).YT.PlayerState.PAUSED;
    const currentTime = playerRef.current?.getCurrentTime() || 0;

    // Verify permissions before sending synchronization event
    if (room?.permissionMode === 'HOST_ONLY' && room.hostId !== socketRef.current.id) {
      return; // Non-hosts cannot broadcast changes
    }

    if (isPlaying && !stateRef.current.playing) {
      socketRef.current.emit('sync_video', {
        videoState: { url: videoUrl, playing: true, currentTime, updatedAt: Date.now(), sequence: stateRef.current.sequence }
      });
    } else if (isPaused && stateRef.current.playing) {
      socketRef.current.emit('sync_video', {
        videoState: { url: videoUrl, playing: false, currentTime, updatedAt: Date.now(), sequence: stateRef.current.sequence }
      });
    }
  };

  const applyIncomingState = (serverState: VideoState) => {
    if (!playerRef.current || typeof playerRef.current.getPlayerState !== 'function') return;

    const serverNow = Date.now();
    const latencyCorrection = serverState.playing ? (serverNow - serverState.updatedAt) / 1000 : 0;
    const targetTime = serverState.currentTime + latencyCorrection;
    const localTime = playerRef.current.getCurrentTime();

    // If localized drift exceeds 1.5 seconds threshold, seek player state
    if (Math.abs(localTime - targetTime) > 1.5) {
      playerRef.current.seekTo(targetTime, true);
    }

    if (serverState.playing && playerRef.current.getPlayerState() !== (window as any).YT.PlayerState.PLAYING) {
      playerRef.current.playVideo();
    } else if (!serverState.playing && playerRef.current.getPlayerState() !== (window as any).YT.PlayerState.PAUSED) {
      playerRef.current.pauseVideo();
    }
  };

  const handleLoadVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current) return;
    socketRef.current.emit('sync_video', {
      videoState: {
        url: videoUrl,
        playing: false,
        currentTime: 0,
        updatedAt: Date.now(),
        sequence: (stateRef.current?.sequence || 0) + 1
      }
    });
  };

  return (
    <div className="flex flex-col w-full h-full bg-black text-white p-4 rounded-lg">
      <form onSubmit={handleLoadVideo} className="flex gap-2 mb-4">
        <input
          type="text"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="Paste YouTube link here (e.g., https://www.youtube.com/watch?v=dQw4w9WgXcQ)"
          className="flex-1 bg-zinc-800 text-white border border-zinc-700 rounded px-3 py-2 text-sm focus:outline-none"
        />
        <button type="submit" className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-sm font-bold">
          Load Video
        </button>
      </form>
      <div className="flex-1 relative min-h-[400px] w-full bg-zinc-950 rounded overflow-hidden">
        <div id={iframeContainerId} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  );
};
