import React, { useState } from "react";
import { SensingNode } from "../types";
import { Sliders, Shield, Plus, Volume2, VolumeX, AlertTriangle, RefreshCw, Layers, Bell, BellOff } from "lucide-react";

interface SensingControlsProps {
  nodes: SensingNode[];
  onUpdateNodes: (nodes: SensingNode[]) => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  voiceAnnounce: boolean;
  onToggleVoice: () => void;
  onTriggerFall: () => void;
  onResetPlayer: () => void;
  isFallen: boolean;
  notificationsMuted: boolean;
  onToggleNotifications: () => void;
  soundsMuted: boolean;
  onToggleSounds: () => void;
  synthVolume: number;
  onUpdateVolume: (volume: number) => void;
}

export const SensingControls: React.FC<SensingControlsProps> = ({
  nodes,
  onUpdateNodes,
  privacyMode,
  onTogglePrivacy,
  voiceAnnounce,
  onToggleVoice,
  onTriggerFall,
  onResetPlayer,
  isFallen,
  notificationsMuted,
  onToggleNotifications,
  soundsMuted,
  onToggleSounds,
  synthVolume,
  onUpdateVolume
}) => {
  const [recalibratingId, setRecalibratingId] = useState<string | null>(null);

  // Trigger individual node recalib
  const handleRecalibrate = (id: string, name: string) => {
    setRecalibratingId(id);
    
    // Change node status to calibrating
    const updatedNodes = nodes.map(n => {
      if (n.id === id) {
        return { ...n, status: "calibrating" as const };
      }
      return n;
    });
    onUpdateNodes(updatedNodes);

    if (voiceAnnounce) {
      speak(`Recalibrating spatial zone ${name}. Searching and removing static multipath obstruction.`);
    }

    setTimeout(() => {
      // Revert back and set active
      const restored = nodes.map(n => {
        if (n.id === id) {
          return { ...n, status: "active" as const };
        }
        return n;
      });
      onUpdateNodes(restored);
      setRecalibratingId(null);
      if (voiceAnnounce) {
        speak(`Zone ${name} calibration complete. Slices coherent!`);
      }
    }, 2500);
  };

  // Speaks out announcements out loud
  const speak = (msg: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(msg);
    utterance.rate = 1.05;
    utterance.pitch = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  // Change individual node's operating channel
  const handleChannelChange = (id: string, channel: number) => {
    const updated = nodes.map(n => {
      if (n.id === id) {
        return { ...n, channel };
      }
      return n;
    });
    onUpdateNodes(updated);
    if (voiceAnnounce) {
      speak(`Relocating channel map to hopping slot ${channel}.`);
    }
  };

  // Toggle active / offline status
  const handleToggleNode = (id: string) => {
    const updated = nodes.map(n => {
      if (n.id === id) {
        const nextStatus = n.status === "offline" ? "active" : "offline";
        return { ...n, status: nextStatus };
      }
      return n;
    });
    onUpdateNodes(updated);
  };

  return (
    <div className="bg-[#050510]/40 border border-white/10 p-6 rounded-none flex flex-col gap-6 shadow-2xl h-full justify-between">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <span className="text-[11px] font-mono uppercase font-black text-[#00E0FF] tracking-widest flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#00E0FF]" /> ADAP-MESH CONFIG
          </span>
          <span className="text-[10px] font-mono bg-white text-black px-2 py-0.5 uppercase font-black tracking-wider">
            ADMIN_CTL
          </span>
        </div>

        {/* Global Security / Toggles */}
        <div className="grid grid-cols-2 gap-4">
          {/* Privacy Button */}
          <button
            onClick={onTogglePrivacy}
            className={`flex flex-col items-center justify-center p-4 rounded-none border transition-all text-center gap-2 cursor-pointer ${
              privacyMode
                ? "bg-[#00E0FF]/10 border-[#00E0FF] text-white shadow-[0_0_15px_rgba(0,224,255,0.2)]"
                : "bg-transparent border-white/10 text-white/50 hover:border-white/30 hover:text-white"
            }`}
          >
            <Shield className={`w-5 h-5 ${privacyMode ? "text-[#00E0FF]" : "text-white/35"}`} />
            <div className="text-center leading-none">
              <span className="text-[10px] font-mono block uppercase font-black tracking-widest">PRIV_MASK</span>
              <span className="text-[9px] text-[#00E0FF] font-mono block mt-1 uppercase">
                {privacyMode ? "ON / ANON" : "OFF / RAW"}
              </span>
            </div>
          </button>

          {/* Voice Announcer */}
          <button
            onClick={onToggleVoice}
            className={`flex flex-col items-center justify-center p-4 rounded-none border transition-all text-center gap-2 cursor-pointer ${
              voiceAnnounce
                ? "bg-[#00E0FF]/10 border-[#00E0FF] text-white shadow-[0_0_15px_rgba(0,224,255,0.2)]"
                : "bg-transparent border-white/10 text-white/50 hover:border-white/30 hover:text-white"
            }`}
          >
            {voiceAnnounce ? (
              <Volume2 className="w-5 h-5 text-[#00E0FF] animate-pulse" />
            ) : (
              <VolumeX className="w-5 h-5 text-white/35" />
            )}
            <div className="text-center leading-none">
              <span className="text-[10px] font-mono block uppercase font-black tracking-widest">VOX_ALERTS</span>
              <span className="text-[9px] text-[#00E0FF] font-mono block mt-1 uppercase">
                {voiceAnnounce ? "ON / ACTIVE" : "OFF / MUTED"}
              </span>
            </div>
          </button>
        </div>

        {/* Emergency Simulator */}
        <div className="bg-white/[0.02] p-4 rounded-none border border-white/10 flex flex-col gap-3">
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#00E0FF] font-black block">
            DIAGNOSTICS & SIMULATIONS
          </span>

          <div className="flex gap-3">
            {isFallen ? (
              <button
                onClick={onResetPlayer}
                className="flex-grow flex items-center justify-center gap-2 py-3 px-4 bg-[#00E0FF] hover:bg-[#00c0dd] text-black font-sans text-xs uppercase font-black tracking-widest italic transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 animate-spin" /> RESET FIELD PATIENT
              </button>
            ) : (
              <button
                onClick={onTriggerFall}
                className="flex-grow flex items-center justify-center gap-2 py-3 px-4 bg-rose-600 hover:bg-rose-500 text-white font-sans text-xs uppercase font-black tracking-widest italic transition-all cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 animate-pulse" /> SIMULATE BIOMET_FALL
              </button>
            )}
          </div>
        </div>

        {/* Alerts & Sound System Config Section */}
        <div className="bg-white/[0.02] p-4 rounded-none border border-white/10 flex flex-col gap-3">
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#00E0FF] font-black block">
            ALERTS CONFIG & MASTER VOLUME
          </span>

          <div className="grid grid-cols-2 gap-2 text-[9px] font-mono">
            {/* SFX Sounds Mute Toggle */}
            <button 
              onClick={onToggleSounds}
              className={`p-2 border text-center font-bold tracking-tight uppercase cursor-pointer flex flex-col items-center justify-center gap-1.5 transition-all ${
                soundsMuted 
                  ? "bg-rose-950/20 border-rose-500/40 text-rose-400" 
                  : "bg-transparent border-white/10 text-white/70 hover:border-white/20"
              }`}
            >
              {soundsMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#00E0FF]" />}
              <span className="block">{soundsMuted ? "SFX_MUTED" : "SFX_ACTIVE"}</span>
            </button>

            {/* Notification Banner Mute/Minimize Toggle */}
            <button 
              onClick={onToggleNotifications}
              className={`p-2 border text-center font-bold tracking-tight uppercase cursor-pointer flex flex-col items-center justify-center gap-1.5 transition-all ${
                notificationsMuted 
                  ? "bg-amber-950/20 border-amber-500/40 text-amber-400" 
                  : "bg-transparent border-white/10 text-white/70 hover:border-white/20"
              }`}
            >
              {notificationsMuted ? <BellOff className="w-4 h-4 text-amber-400" /> : <Bell className="w-4 h-4 text-[#00E0FF]" />}
              <span className="block">{notificationsMuted ? "NOTIFS_MIN" : "NOTIFS_ON"}</span>
            </button>
          </div>

          {/* Volume Control Input slider */}
          <div className="flex flex-col gap-2 font-mono text-[9px] text-[#00E0FF] bg-black/40 border border-white/5 p-2">
            <div className="flex justify-between items-center text-[8px] font-black uppercase font-mono text-white/50">
              <span>WAVE SYNTH GAIN</span>
              <span className="text-white font-bold">{synthVolume}%</span>
            </div>
            <input 
              type="range"
              min="0"
              max="100"
              value={synthVolume}
              onChange={(e) => onUpdateVolume(Number(e.target.value))}
              className="w-full h-1 bg-white/10 rounded-none appearance-none cursor-pointer accent-[#00E0FF]"
            />
          </div>
        </div>

        {/* Node Channel Map */}
        <div className="flex flex-col gap-3">
          <span className="text-[10px] uppercase font-mono tracking-widest text-white/50 font-black block">
            PERSISTENT HARDWARE NODES
          </span>

          <div className="space-y-3">
            {nodes.map((node) => (
              <div 
                key={node.id} 
                className={`p-3 rounded-none border transition-all flex flex-col gap-2 ${
                  node.status === "active" 
                    ? "bg-transparent border-white/10" 
                    : node.status === "calibrating" 
                      ? "bg-amber-950/10 border-amber-500/50" 
                      : "bg-transparent border-white/5 opacity-50"
                }`}
              >
                {/* Node info row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2 h-2 rounded-full ${
                      node.status === "active" 
                        ? "bg-[#00E0FF] shadow-[0_0_8px_#00E0FF]" 
                        : node.status === "calibrating" 
                          ? "bg-amber-400 animate-ping" 
                          : "bg-white/20"
                    }`} />
                    <span className="text-xs text-white font-black tracking-tight uppercase font-mono truncate">{node.name}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      disabled={recalibratingId !== null}
                      onClick={() => handleRecalibrate(node.id, node.name)}
                      className="text-[10px] font-mono font-bold uppercase text-[#00E0FF] hover:underline disabled:opacity-50 cursor-pointer"
                      title="Recalibrate Node static multipath signature"
                    >
                      Calib
                    </button>
                    <button
                      onClick={() => handleToggleNode(node.id)}
                      className={`text-[10px] font-mono font-bold uppercase ${node.status === "offline" ? "text-white/60" : "text-rose-500"} hover:underline cursor-pointer`}
                    >
                      {node.status === "offline" ? "On" : "Off"}
                    </button>
                  </div>
                </div>

                {/* Node details */}
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 mt-1">
                  <span className="text-white/40 font-bold uppercase tracking-wider">Channel Mapping</span>
                  <div className="flex gap-1.5 items-center">
                    {[1, 6, 11].map((channelNum) => (
                      <button
                        key={channelNum}
                        onClick={() => handleChannelChange(node.id, channelNum)}
                        className={`px-2 py-0.5 rounded-none text-[9px] uppercase border transition-all cursor-pointer ${
                          node.channel === channelNum
                            ? "bg-white text-black border-white font-black"
                            : "bg-transparent text-white/40 border-white/10 hover:text-white"
                        }`}
                      >
                        Ch {channelNum}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Seed Attestation Footer */}
      <div className="pt-4 border-t border-white/10 text-[10px] text-white/40 flex items-center justify-between font-mono mt-4">
        <span className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#00E0FF]" />
          <span>CRYPTOGRAPHIC LINK</span>
        </span>
        <span className="text-[#00E0FF] border border-[#00E0FF]/30 px-2 py-0.5 rounded-none text-[8px] font-black uppercase tracking-widest bg-[#00E0FF]/5">
          WITNESS_OK
        </span>
      </div>
    </div>
  );
};

