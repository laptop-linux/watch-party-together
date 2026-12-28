import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { SyncPlayer } from './SyncPlayer';
import { Participant, ChatMessage, PlaybackPermissionMode } from '../shared/types';

interface RoomDashboardProps {
  roomId: string;
  nickname: string;
  socketUrl: string;
}

export const RoomDashboard: React.FC<RoomDashboardProps> = ({ roomId, nickname, socketUrl }) => {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [permissionMode, setPermissionMode] = useState<PlaybackPermissionMode>('EVERYONE');
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const socket = io(socketUrl);
    socketRef.current = socket;

    socket.emit('join_room', { roomId, nickname });

    socket.on('room_state', (roomState) => {
      setPermissionMode(roomState.permissionMode);
      const currentParticipant = roomState.participants[socket.id];
      setIsHost(currentParticipant?.isHost || false);
    });

    socket.on('participants_updated', (updatedParticipants: Participant[]) => {
      setParticipants(updatedParticipants);
    });

    socket.on('new_message', (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
    });

    return () => {
      socket.disconnect();
    };
  }, [roomId, nickname, socketUrl]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !socketRef.current) return;
    socketRef.current.emit('send_message', inputText);
    setInputText('');
  };

  const copyInviteLink = () => {
    const inviteLink = `${window.location.origin}/room/${roomId}`;
    navigator.clipboard.writeText(inviteLink);
    alert('Invite link copied!');
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen w-full bg-zinc-900 text-zinc-100 overflow-hidden">
      {/* Left side: Video Sync player and basic room actions */}
      <div className="flex flex-col flex-1 p-4 gap-4 overflow-y-auto">
        <header className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div>
            <h1 className="text-xl font-bold">WatchParty Room: <span className="text-blue-500">{roomId}</span></h1>
            <p className="text-sm text-zinc-400">Playback Control Mode: <strong className="text-zinc-200">{permissionMode}</strong></p>
          </div>
          <button 
            onClick={copyInviteLink}
            className="bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold px-4 py-2 rounded border border-zinc-700 transition"
          >
            Copy Invite Link
          </button>
        </header>

        <div className="flex-1">
          <SyncPlayer roomId={roomId} nickname={nickname} socketUrl={socketUrl} />
        </div>
      </div>

      {/* Right side: Sidebar showing participants list and real-time chat */}
      <div className="w-full lg:w-80 flex flex-col bg-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-800">
        {/* Participants Sidebar Panel */}
        <div className="p-4 border-b border-zinc-800">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-2">Participants ({participants.length})</h2>
          <ul className="space-y-1">
            {participants.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm py-1">
                <span className="truncate">{p.nickname}</span>
                {p.isHost && <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/30 font-semibold">Host</span>}
              </li>
            ))}
          </ul>
        </div>

        {/* Interactive Chat Panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className="text-sm">
                <span className="font-bold text-blue-400 mr-2">{msg.nickname}:</span>
                <span className="text-zinc-200">{msg.text}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="p-4 border-t border-zinc-800 flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 bg-zinc-800 text-white rounded px-3 py-2 text-sm border border-zinc-700 focus:outline-none focus:border-blue-500"
            />
            <button type="submit" className="bg-blue-600 hover:bg-blue-700 px-3 py-2 rounded text-sm font-bold">
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
