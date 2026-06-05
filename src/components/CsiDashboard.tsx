import React, { useEffect, useRef, useState } from "react";
import { CsiSample, SensingNode, Player } from "../types";
import { Activity, ShieldCheck, Cpu, Zap, Signal, Users, HeartHandshake } from "lucide-react";

interface CsiDashboardProps {
  csiSample: CsiSample | null;
  nodes: SensingNode[];
  recentTicks: CsiSample[];
  vitals: { breathingBpm: number; heartBpm: number };
  players?: Player[];
}

export const CsiDashboard: React.FC<CsiDashboardProps> = ({
  csiSample,
  nodes,
  recentTicks,
  vitals,
  players = []
}) => {
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const sensedTargets = players.filter(p => p.id.startsWith("sensed_"));

  // Draw real-time scrolling wave on canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let localPhase = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;

      // Base wave characteristics driven by live metrics
      const motionScale = csiSample ? Math.min(10, csiSample.motion / 35) : 1;
      const varianceFactor = csiSample ? Math.min(1.5, csiSample.variance / 150) : 0.2;

      // Draw background high-tech grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
      for (let j = 0; j < height; j += 25) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(width, j);
        ctx.stroke();
      }

      // Draw Breathing Wave (Electric Cyan)
      ctx.beginPath();
      ctx.strokeStyle = "#00E0FF";
      ctx.lineWidth = 3;
      const breathingFreq = (vitals.breathingBpm / 60) * 2 * Math.PI;

      for (let x = 0; x < width; x++) {
        const timeFactor = localPhase + (x * 0.015);
        const noiseSum = Math.sin(timeFactor * 1.5) * 4 * varianceFactor;
        const y = (height / 2) + Math.sin(timeFactor * (breathingFreq * 0.4)) * 32 + noiseSum;
        
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Draw Cardiac Wave (Hot Pink/Magenta)
      ctx.beginPath();
      ctx.strokeStyle = "#FF007F";
      ctx.lineWidth = 2;
      const heartFreq = (vitals.heartBpm / 60) * 2 * Math.PI;

      for (let x = 0; x < width; x++) {
        const timeFactor = localPhase * 1.6 + (x * 0.035);
        const basePulse = Math.sin(timeFactor * (heartFreq * 0.2)) * 14 + 
                          Math.sin(timeFactor * (heartFreq * 0.4)) * 5;
        const noiseSum = (Math.random() - 0.5) * motionScale * 1.8;
        const y = (height / 2) - 40 + basePulse + noiseSum;

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Annotate categories with crisp typography
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#00E0FF";
      ctx.fillText("RESPIRATORY PHASE OSCILLATION - " + vitals.breathingBpm + " BPM", 15, 20);
      ctx.fillStyle = "#FF007F";
      ctx.fillText("DIGITIZED CARDIAC FINGERPRINT - " + vitals.heartBpm + " BPM", 15, height - 15);

      // Increment phase offset
      localPhase += 0.04;
      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [csiSample, vitals]);

  // RSSI Colors
  const getRssiColor = (rssi: number) => {
    if (rssi > -40) return "bg-[#00E0FF] text-black border-[#00E0FF]/25 font-black";
    if (rssi > -60) return "bg-[#00E0FF]/60 text-white border-white/10";
    if (rssi > -75) return "bg-zinc-800 text-white/50 border-white/5";
    return "bg-rose-950/40 text-rose-500 border-rose-500/25";
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Real-time CSI Wave Analyzer card */}
      <div 
        id="csi-raw-analyzer"
        className="bg-[#050510]/40 border border-white/10 p-6 rounded-none flex flex-col gap-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-white/5 text-[#00E0FF] rounded-none border border-white/10">
              <Activity className="w-5 h-5 animate-pulse" />
            </span>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white font-mono">UNWRAPPED PHASE DECODER</h3>
              <p className="text-[10px] font-mono text-[#00E0FF] uppercase tracking-widest font-bold">56-SUBCARRIER MULTIPLEX FEED</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00E0FF] animate-ping shadow-[0_0_8px_#00E0FF]"></span>
            <span className="text-[10px] font-mono font-black text-white uppercase tracking-widest bg-white/10 px-2.5 py-1 border border-white/10 rounded-none">
              SNN_DECODER_G1
            </span>
          </div>
        </div>

        {/* Scrolling Waveform Drawing Canvas */}
        <div className="relative w-full h-[180px] bg-black rounded-none border border-white/10 overflow-hidden">
          <canvas 
            id="csi-waveform-canvas"
            ref={waveCanvasRef} 
            width={720} 
            height={180} 
            className="w-full h-full block"
          />
          <div className="absolute top-3 right-3 flex gap-2 text-[9px] font-mono text-white/60">
            <span className="px-2 py-0.5 rounded-none bg-black border border-[#00E0FF]/30 text-[#00E0FF] uppercase font-black">
              CFO_CLEANSED
            </span>
            <span className="px-2 py-0.5 rounded-none bg-black border border-[#FF007F]/30 text-[#FF007F] uppercase font-black">
              HARMONIC_PASS
            </span>
          </div>
        </div>

        {/* Fused Vitals Panel */}
        <div className="grid grid-cols-2 gap-4">
          {/* Respiration Gauge */}
          <div 
            id="respiratory-vitals"
            className="bg-[#00E0FF]/5 border border-[#00E0FF]/25 p-4 rounded-none flex items-center justify-between group hover:border-[#00E0FF]/55 transition-all"
          >
            <div>
              <p className="text-[10px] uppercase font-mono text-[#00E0FF] tracking-widest font-black">EST_RESPIRATION</p>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-3xl font-black font-sans text-white group-hover:text-[#00E0FF] transition-colors">
                  {vitals.breathingBpm}
                </span>
                <span className="text-[10px] text-white/40 uppercase font-mono font-bold font-mono">BPM</span>
              </div>
            </div>
            <div className="h-10 w-10 border border-[#00E0FF]/30 flex items-center justify-center bg-transparent text-[#00E0FF]">
              <span className="text-[10px] font-mono font-black animate-pulse uppercase">WAVE</span>
            </div>
          </div>

          {/* Heart Rate Gauge */}
          <div 
            id="cardiac-vitals"
            className="bg-[#FF007F]/5 border border-[#FF007F]/25 p-4 rounded-none flex items-center justify-between group hover:border-[#FF007F]/55 transition-all"
          >
            <div>
              <p className="text-[10px] uppercase font-mono text-[#FF007F] tracking-widest font-black">EST_CARDIAC</p>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-3xl font-black font-sans text-white group-hover:text-[#FF007F] transition-colors">
                  {vitals.heartBpm}
                </span>
                <span className="text-[10px] text-white/40 uppercase font-mono font-bold font-mono">BPM</span>
              </div>
            </div>
            <div className="h-10 w-10 border border-[#FF007F]/30 flex items-center justify-center bg-transparent text-[#FF007F]">
              <span className="text-[10px] font-mono font-black animate-ping uppercase text-[#FF007F]">PULSE</span>
            </div>
          </div>
        </div>
      </div>

      {/* CSI Metrics Widget & Channel rssi grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Multipath Signal metrics */}
        <div className="bg-[#050510]/40 border border-white/10 p-5 rounded-none flex flex-col gap-4 shadow-2xl">
          <h3 className="text-xs font-mono uppercase tracking-widest text-[#00E0FF] font-black flex items-center gap-2">
            <Zap className="w-4 h-4" /> SCATTERING_VECTORS
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white/[0.01] p-3 border border-white/10 rounded-none">
              <p className="text-[10px] text-white/40 uppercase font-mono font-black mb-1">CSI_VARIANCE</p>
              <span className="text-lg font-black font-mono text-white">
                {csiSample ? csiSample.variance : "--"}
              </span>
              <p className="text-[9px] text-[#00E0FF] font-mono uppercase font-semibold mt-1">AMP_DEV</p>
            </div>

            <div className="bg-white/[0.01] p-3 border border-white/10 rounded-none">
              <p className="text-[10px] text-white/40 uppercase font-mono font-black mb-1">CSI_MOTION</p>
              <span className="text-lg font-black font-mono text-white">
                {csiSample ? csiSample.motion : "--"}
              </span>
              <p className="text-[9px] text-[#00E0FF] font-mono uppercase font-semibold mt-1">INTEGRAL_POWER</p>
            </div>

            <div className="bg-white/[0.01] p-3 border border-white/10 rounded-none">
              <p className="text-[10px] text-white/40 uppercase font-mono font-black mb-1">CONFIDENCE</p>
              <span className="text-lg font-black font-mono text-white">
                {csiSample ? `${Math.round(csiSample.confidence * 100)}%` : "--"}
              </span>
              <p className="text-[9px] text-[#00E0FF] font-mono uppercase font-semibold mt-1">BAYESIAN_SCORE</p>
            </div>

            <div className="bg-white/[0.01] p-3 border border-white/10 rounded-none">
              <p className="text-[10px] text-white/40 uppercase font-mono font-black mb-1">OCCUPANCY</p>
              <span className="text-lg font-black font-mono text-[#00E0FF] flex items-center gap-1">
                <Users className="w-4 h-4" />
                {csiSample ? csiSample.est_persons : "--"}
              </span>
              <p className="text-[9px] text-[#00E0FF] font-mono uppercase font-semibold mt-1">PARTITION_SZ</p>
            </div>
          </div>
        </div>

        {/* Link Signal Level (RSSI) map */}
        <div className="bg-[#050510]/40 border border-white/10 p-5 rounded-none flex flex-col gap-4 shadow-2xl">
          <h3 className="text-xs font-mono uppercase tracking-widest text-white/60 font-black flex items-center gap-2">
            <Signal className="w-4 h-4 text-[#00E0FF]" /> RSSI_LINK_MATRIX
          </h3>

          <div className="flex flex-col gap-3.5 justify-center flex-grow">
            {nodes.map((node, idx) => {
              // Current RSSI for this node if sample exists
              const rssiValue = csiSample && csiSample.rssi && csiSample.rssi[idx] !== undefined 
                ? csiSample.rssi[idx] 
                : -45;
              const normalizedWidth = Math.max(10, Math.min(100, 100 + (rssiValue * 1.1)));
              
              return (
                <div key={node.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono gap-2">
                    <span className="text-white font-black uppercase truncate max-w-[100px] xs:max-w-[130px]">{node.name}</span>
                    <span className="text-white/40 hidden xs:inline">{node.signalType} &bull; Ch {node.channel}</span>
                    <span className={`px-1.5 py-0.5 rounded-none text-[9px] font-black uppercase border shrink-0 ${getRssiColor(rssiValue)}`}>
                      {rssiValue} DBM
                    </span>
                  </div>
                  
                  {/* Gauge bar */}
                  <div className="w-full bg-white/[0.04] h-1.5 rounded-none overflow-hidden border border-white/5">
                    <div 
                      className="h-full bg-[#00E0FF] transition-all duration-300 shadow-[0_0_8px_#00E0FF]"
                      style={{ width: `${normalizedWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Coherent Multi-Target Tracking Matrix */}
      <div 
        id="coherent-multi-target-matrix"
        className="bg-[#050510]/40 border border-white/10 p-5 rounded-none flex flex-col gap-4 shadow-2xl animate-fade-in"
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <h3 className="text-xs font-mono uppercase tracking-widest text-[#00E0FF] font-black flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-[#00E0FF]" /> MULTI-FREQUENCY SPATIAL TARGET LOCALIZER
          </h3>
          <span className="text-[9px] font-mono text-white/40 uppercase tracking-widest font-black">MUT_COHERENCY_METRICS</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sensedTargets.map((target, idx) => {
            // Find corresponding node
            const nodeIds = ["node_1", "node_2", "node_3"];
            const correspondingNode = nodes.find(n => n.id === nodeIds[idx]);
            const isTracking = correspondingNode && correspondingNode.status === "active";
            
            // Generate deterministic yet lively simulated vitals for the targets
            const seedBpm = idx === 0 ? 74 : idx === 1 ? 82 : 68;
            const seedBreaths = idx === 0 ? 15 : idx === 1 ? 18 : 13;
            
            const liveHeart = isTracking ? seedBpm + Math.floor(Math.sin(((csiSample?.tick || Date.now() / 1000)) + idx) * 3) : 0;
            const liveBreath = isTracking ? seedBreaths + Math.floor(Math.sin(((csiSample?.tick || Date.now() / 1000) / 2) + idx) * 1) : 0;

            return (
              <div 
                key={target.id}
                className={`p-4 border rounded-none transition-all flex flex-col justify-between gap-3 ${
                  isTracking 
                    ? "bg-white/[0.01] border-white/10 hover:border-white/20" 
                    : "bg-rose-950/5 border-rose-950/30 opacity-70"
                }`}
              >
                {/* Header Row */}
                <div className="flex items-start justify-between min-w-0 gap-2">
                  <div className="min-w-0 flex-grow">
                    <p className="text-xs font-black uppercase font-mono tracking-tight text-white truncate">
                      {target.name.split(" [")[0]}
                    </p>
                    <p className="text-[9px] font-mono text-white/40 uppercase mt-0.5">
                      Carrier: {correspondingNode ? `${correspondingNode.signalType} • Ch ${correspondingNode.channel}` : "Unknown"}
                    </p>
                    {(() => {
                      const BUILDING_ZONES_SIMPLE = [
                        { label: "LOUNGE ZONE [L1]", x: 3, z: -3, radius: 3.5, color: "#FF007F" },
                        { label: "DEV STATION [D1]", x: -4, z: -1, radius: 3.2, color: "#00E0FF" },
                        { label: "RECOVERY BAY [B1]", x: -5, z: 5, radius: 3.5, color: "#A855F7" },
                        { label: "BOTANY CORNER [P1]", x: 6, z: -6, radius: 2.8, color: "#10B981" },
                        { label: "MAIN FOYER [F1]", x: 0, z: 3, radius: 3.8, color: "#EAB308" }
                      ];
                      const matched = BUILDING_ZONES_SIMPLE.find(z => {
                        const dx = target.x - z.x;
                        const dz = target.z - z.z;
                        return Math.sqrt(dx * dx + dz * dz) <= z.radius;
                      });
                      return (
                        <p 
                          className="text-[9px] font-mono uppercase mt-1 font-black tracking-widest"
                          style={{ color: matched ? matched.color : "#a1a1aa" }}
                        >
                          📍 {matched ? matched.label : "TRANSIT CORRIDOR"}
                        </p>
                      );
                    })()}
                  </div>
                  
                  <span className={`px-2 py-0.5 rounded-none text-[8px] font-black uppercase tracking-widest border shrink-0 ${
                    isTracking 
                      ? "text-[#00E0FF] border-[#00E0FF]/30 bg-[#00E0FF]/5" 
                      : "text-rose-500 border-rose-500/30 bg-rose-500/5 animate-pulse"
                  }`}>
                    {isTracking ? "LOCKED_ON" : "BEAM_LOST"}
                  </span>
                </div>

                {/* Coordinates & Vitals matrix */}
                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                  <div className="bg-white/[0.01] p-1.5 border border-white/5">
                    <span className="text-white/40 block text-[8px] uppercase font-black">X_SENS_POS</span>
                    <span className="font-bold text-white tracking-tighter">
                      {isTracking ? target.x.toFixed(2) : "0.00"}
                    </span>
                  </div>
                  <div className="bg-white/[0.01] p-1.5 border border-white/5">
                    <span className="text-white/40 block text-[8px] uppercase font-black">Z_SENS_POS</span>
                    <span className="font-bold text-white tracking-tighter">
                      {isTracking ? target.z.toFixed(2) : "0.00"}
                    </span>
                  </div>

                  <div className="bg-white/[0.01] p-1.5 border border-white/5">
                    <span className="text-[#00E0FF] block text-[8px] uppercase font-black">CARDIAC</span>
                    <span className="font-black text-white">
                      {isTracking ? `${liveHeart} BPM` : "OFFLINE"}
                    </span>
                  </div>
                  <div className="bg-white/[0.01] p-1.5 border border-white/5">
                    <span className="text-[#FF007F] block text-[8px] uppercase font-black">RESPIRATORY</span>
                    <span className="font-black text-white">
                      {isTracking ? `${liveBreath} BPM` : "OFFLINE"}
                    </span>
                  </div>
                </div>

                {/* Progress bar representing phase lock confidence */}
                <div className="flex flex-col gap-1 mt-1">
                  <div className="flex justify-between items-center text-[8px] font-mono text-white/40 uppercase">
                    <span>COHERENCY PHASE LOCK</span>
                    <span className={isTracking ? "text-[#00E0FF]" : "text-rose-500"}>
                      {isTracking ? "98.2%" : "0.0%"}
                    </span>
                  </div>
                  <div className="w-full bg-white/[0.03] h-1 border border-white/5 rounded-none overflow-hidden">
                    <div 
                      className="h-full transition-all duration-500"
                      style={{ 
                        width: isTracking ? "98.2%" : "0%",
                        backgroundColor: target.color,
                        boxShadow: isTracking ? `0 0 8px ${target.color}` : "none"
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Scrolling Logger. replay in perfect sync */}
      <div 
        id="csi-raw-packet-logger"
        className="bg-[#050510]/40 border border-white/10 p-5 rounded-none flex flex-col gap-3 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <h3 className="text-xs font-mono uppercase tracking-widest text-[#00E0FF] font-black flex items-center gap-2">
            <Cpu className="w-4 h-4" /> REPLAY_PACKET_STREAM_LOGGER
          </h3>
          <span className="text-[9px] font-mono text-white/40 uppercase tracking-widest font-black">SYNC_REPLAY_ENGINE</span>
        </div>

        {/* Scrollable logger box */}
        <div className="bg-black rounded-none p-3 border border-white/10 font-mono text-[10px] text-emerald-400 h-[140px] overflow-y-auto space-y-1 scrollbar-none">
          {recentTicks.length === 0 ? (
            <div className="text-white/20 flex items-center justify-center h-full font-bold uppercase tracking-widest">
              <span>Awaiting WiFI CSI telemetry telemetry packet...</span>
            </div>
          ) : (
            recentTicks.slice().reverse().map((tick, index) => (
              <div key={index} className="flex flex-wrap items-center gap-x-2 text-emerald-400 hover:text-white transition-colors odd:bg-white/[0.01] py-0.5 rounded-none px-2 font-mono">
                <span className="text-[#00E0FF] font-black">[{new Date().toLocaleTimeString()}]</span>
                <span className="text-white">TICK:{tick.tick}</span>
                <span className="text-white/20">|</span>
                <span>PRESENCE:{tick.presence ? "TRUE" : "FALSE"}</span>
                <span className="text-white/20">|</span>
                <span>VAR:{tick.variance}</span>
                <span className="text-white/20">|</span>
                <span>MOTION:{tick.motion}</span>
                <span className="text-white/20">|</span>
                <span>CONF:{tick.confidence.toFixed(2)}</span>
                <span className="text-white/20">|</span>
                <span>RSSI:{JSON.stringify(tick.rssi)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

