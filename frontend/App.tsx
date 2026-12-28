import React, { useState } from 'react';
import { RoomDashboard } from './RoomDashboard';

export const App: React.FC = () => {
  const [roomId, setRoomId] = useState('');
  const [nickname, setNickname] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [socketUrl] = useState('http://localhost:4000');

  const handleCreateRoom = () => {
    const randomId = Math.random().toString(36).substring(2, 10);
    setRoomId(randomId);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (roomId.trim() && nickname.trim()) {
      setIsJoined(true);
    } else {
      alert('Please enter both a valid Room Code and Nickname!');
    }
  };

  if (isJoined) {
    return <RoomDashboard roomId={roomId} nickname={nickname} socketUrl={socketUrl} />;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-950 text-white p-6">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-8 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-blue-500">WatchParty</h1>
          <p className="text-zinc-400 mt-2">Synchronized cinema with friends, zero lag.</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Your Nickname</label>
            <input
              type="text"
              required
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g., Alex"
              className="w-full bg-zinc-800 text-white border border-zinc-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Room Code</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter or generate a code"
                className="flex-1 bg-zinc-800 text-white border border-zinc-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleCreateRoom}
                className="bg-zinc-800 hover:bg-zinc-700 text-xs px-3 rounded-lg border border-zinc-700 transition font-semibold"
              >
                Generate
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-sm font-extrabold py-3.5 rounded-lg transition transform active:scale-95 shadow-lg shadow-blue-500/20"
          >
            Join Watch Party
          </button>
        </form>
      </div>
    </div>
  );
};
