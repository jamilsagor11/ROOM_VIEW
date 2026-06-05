import React, { useState, useRef, useEffect } from "react";
import { Player } from "../types";
import { Send, Users, Wifi, MessageSquare, Edit2, Smile } from "lucide-react";

interface ChatMessage {
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: string;
}

interface MultiplayerChatProps {
  players: Player[];
  localPlayerId: string | null;
  onUpdateName: (name: string) => void;
  chatMessages: ChatMessage[];
  onSendMessage: (text: string) => void;
  latencyMs: number;
}

export const MultiplayerChat: React.FC<MultiplayerChatProps> = ({
  players,
  localPlayerId,
  onUpdateName,
  chatMessages,
  onSendMessage,
  latencyMs
}) => {
  const [typedMessage, setTypedMessage] = useState("");
  const [typedName, setTypedName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-fill typedName with local player name once loaded
  useEffect(() => {
    const local = players.find(p => p.id === localPlayerId);
    if (local && !typedName) {
      setTypedName(local.name);
    }
  }, [players, localPlayerId]);

  // Scroll chat window to bottom on new message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedMessage.trim()) return;
    onSendMessage(typedMessage);
    setTypedMessage("");
  };

  const handleUpdateName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedName.trim()) return;
    onUpdateName(typedName);
    setIsEditingName(false);
  };

  return (
    <div className="bg-[#050510]/40 border border-white/10 rounded-none flex flex-col h-[520px] overflow-hidden shadow-2xl">
      {/* Top Header info */}
      <div className="bg-white/[0.02] p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#00E0FF]" />
          <span className="text-[11px] font-mono uppercase tracking-widest font-black text-white">
            NET_PRESENCE ({players.length})
          </span>
        </div>

        {/* Latency ping indicator */}
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <Wifi className="w-3.5 h-3.5 text-[#00E0FF] animate-pulse" />
          <span className="text-white/40 uppercase font-bold">RTT:</span>
          <span className="font-black text-[#00E0FF]">
            {latencyMs}MS
          </span>
        </div>
      </div>

      {/* Connected Players list */}
      <div className="p-4 border-b border-white/10 flex flex-col gap-2 shrink-0 bg-transparent">
        <span className="text-[10px] uppercase font-mono tracking-widest font-black text-white/40 block">
          COGNITUM ROOM OCCUPANTS
        </span>

        <div className="flex flex-wrap gap-2 max-h-[85px] overflow-y-auto scrollbar-none">
          {players.map((p) => {
            const isLocal = p.id === localPlayerId;
            return (
              <div 
                key={p.id}
                className={`flex items-center gap-2 px-3 py-1 rounded-none text-[10px] font-mono border transition-all ${
                  isLocal 
                    ? "bg-[#00E0FF]/10 border-[#00E0FF] text-white font-bold" 
                    : "bg-transparent border-white/10 text-white/60"
                }`}
              >
                <span 
                  className="w-1.5 h-1.5 rounded-full block animate-pulse" 
                  style={{ backgroundColor: p.color, boxShadow: `0 0 6px ${p.color}` }}
                />
                <span className="truncate max-w-[110px] font-black uppercase tracking-tight">{p.name}</span>
                {isLocal && <span className="text-[9px] text-[#00E0FF] font-black uppercase tracking-widest">[YOU]</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Customize Name forms */}
      <div className="p-4 bg-white/[0.01] border-b border-white/10 shrink-0">
        {isEditingName ? (
          <form onSubmit={handleUpdateName} className="flex gap-2">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              className="flex-grow bg-black border border-white/10 rounded-none px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#00E0FF] font-mono"
              maxLength={24}
              required
            />
            <button
              type="submit"
              className="px-3 sm:px-4 py-1.5 bg-white text-black text-[10px] sm:text-xs font-sans font-black uppercase tracking-wider italic cursor-pointer shrink-0"
            >
              <span className="hidden sm:inline">SAVE_REMAPPED_ID</span>
              <span className="sm:hidden">SAVE_ID</span>
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between text-xs font-mono text-white/50">
            <span className="truncate pr-2 font-mono uppercase tracking-wider text-[11px]">
              IDENT_HANDLE: <span className="text-[#00E0FF] font-black">{players.find(p => p.id === localPlayerId)?.name || "JOINING_COGNITUM"}</span>
            </span>
            <button
              onClick={() => setIsEditingName(true)}
              className="text-white hover:text-[#00E0FF] underline flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest font-black cursor-pointer"
            >
              <Edit2 className="w-3 h-3 text-[#00E0FF]" /> RENAME
            </button>
          </div>
        )}
      </div>

      {/* Live Chat messaging grid */}
      <div className="flex-grow flex flex-col min-h-0 bg-transparent p-4">
        <span className="text-[10px] uppercase font-mono tracking-widest font-black text-white/40 block mb-2 shrink-0">
          SECURE_TELEMETRY_FEED
        </span>

        {/* Messages scroll box */}
        <div className="flex-grow overflow-y-auto space-y-3 pr-1 mb-3 scrollbar-none flex flex-col">
          {chatMessages.length === 0 ? (
            <div className="text-white/20 flex flex-col items-center justify-center m-auto gap-2 text-center font-mono py-12">
              <MessageSquare className="w-5 h-5 text-white/10" />
              <span className="text-[10px] uppercase font-bold tracking-widest">LOBBY_STREAM_EMPTY</span>
              <span className="text-[9px] uppercase">Emit sync-wave below</span>
            </div>
          ) : (
            chatMessages.map((msg, idx) => (
              <div key={idx} className="flex flex-col gap-1 text-[11px] text-white/90">
                <div className="flex items-center gap-2">
                  <span 
                    className="w-1.5 h-1.5 rounded-full inline-block" 
                    style={{ backgroundColor: msg.senderColor, boxShadow: `0 0 6px ${msg.senderColor}` }}
                  />
                  <span className="font-extrabold uppercase tracking-wide" style={{ color: msg.senderColor }}>
                    {msg.senderName}
                  </span>
                  <span className="text-[9px] text-white/30 font-mono ml-auto">
                    {msg.timestamp}
                  </span>
                </div>
                <p className="bg-white/[0.02] border border-white/5 rounded-none px-3 py-2 text-white/80 font-mono break-all leading-relaxed whitespace-pre-wrap select-text">
                  {msg.text}
                </p>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input area */}
        <form onSubmit={handleSendChat} className="flex gap-2 mt-auto shrink-0">
          <input
            type="text"
            placeholder="TYPE_SYNC_WAVE_PACKET..."
            value={typedMessage}
            onChange={(e) => setTypedMessage(e.target.value)}
            className="flex-grow bg-black focus:bg-black/60 border border-white/10 rounded-none px-3 py-2 text-xs text-white placeholder-white/25 focus:outline-none focus:border-[#00E0FF] font-mono"
            maxLength={140}
          />
          <button
            type="submit"
            className="p-2.5 bg-[#00E0FF] text-black hover:bg-white hover:text-black rounded-none transition-all aspect-square flex items-center justify-center cursor-pointer font-bold"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

