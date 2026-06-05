import { useEffect, useState, useRef } from "react";
import { Player, CsiSample, SensingNode, SocketMessage } from "./types";
import { ThreeMap } from "./components/ThreeMap";
import { CsiDashboard } from "./components/CsiDashboard";
import { SensingControls } from "./components/SensingControls";
import { MultiplayerChat } from "./components/MultiplayerChat";
import { SnnTrainingMatrix } from "./components/SnnTrainingMatrix";
import { 
  ShieldAlert, 
  Cpu, 
  RefreshCw, 
  Heart, 
  EyeOff, 
  Bell, 
  BellOff,
  Layers, 
  Info,
  Radio,
  Volume2,
  VolumeX
} from "lucide-react";

interface ChatMessage {
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: string;
}

export default function App() {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [nodes, setNodes] = useState<SensingNode[]>([]);
  const [csiSample, setCsiSample] = useState<CsiSample | null>(null);
  const [recentTicks, setRecentTicks] = useState<CsiSample[]>([]);
  
  // Custom states
  const [privacyMode, setPrivacyMode] = useState(false);
  const [voiceAnnounce, setVoiceAnnounce] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [latency, setLatency] = useState(0);
  const [statusBanners, setStatusBanners] = useState<string[]>([]);
  const [vitals, setVitals] = useState({ breathingBpm: 15, heartBpm: 72 });
  const [selfLearningActive, setSelfLearningActive] = useState(false);
  const [viewMode, setViewMode] = useState<"dashboard" | "fullscreen_grid">("dashboard");
  
  // Custom Controls (Sounds, Notifications and Minimization overlays)
  const [notificationsMuted, setNotificationsMuted] = useState(false);
  const [soundsMuted, setSoundsMuted] = useState(false);
  const [synthVolume, setSynthVolume] = useState(50);
  const [biometricsMinimized, setBiometricsMinimized] = useState(false);
  const [cognitiveMinimized, setCognitiveMinimized] = useState(false);
  
  const pingIntervalRef = useRef<any>(null);
  const lastPingTimeRef = useRef<number>(0);
  const soundSynthRef = useRef<AudioContext | null>(null);

  // Initialize Web Audio API context for offline UI synthesizer effects
  const playAlertSound = (type: "fall" | "ping" | "success") => {
    if (soundsMuted) return;
    try {
      if (!soundSynthRef.current) {
        soundSynthRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = soundSynthRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      const volMultiplier = synthVolume / 100;

      if (type === "fall") {
        // Red alert siren glide
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.6);
        gain.gain.setValueAtTime(0.35 * volMultiplier, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
      } else if (type === "ping") {
        // Radar click
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.08 * volMultiplier, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        // Achievement success chord
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.15); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.3); // G5
        gain.gain.setValueAtTime(0.2 * volMultiplier, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.55);
      }
    } catch (e) {
      console.warn("Audio context not allowed yet by user interaction:", e);
    }
  };

  // Speaks vocal warning messages
  const speakWarning = (msg: string) => {
    if (!voiceAnnounce || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(msg);
    utterance.voice = window.speechSynthesis.getVoices().find(v => v.lang.includes("en")) || null;
    utterance.pitch = 0.92;
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  // Set up auto-connection logic to WebSocket backend
  useEffect(() => {
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const wsUrl = `${wsProtocol}//${host}`;

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("📡 Connected to π RuView Room synchronization Server");
      setSocket(ws);
      addBanner("Coherent sync established with multi-node mesh server");
      playAlertSound("success");

      // Measure periodic latency
      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          lastPingTimeRef.current = Date.now();
          ws.send(JSON.stringify({ type: "room:action", payload: { action: "ping" }, timestamp: Date.now() }));
        }
      }, 3500);
    };

    ws.onmessage = (event) => {
      try {
        const msg: SocketMessage = JSON.parse(event.data);
        
        switch (msg.type) {
          case "system:welcome": {
            setLocalPlayerId(msg.payload.playerId);
            setPlayers(msg.payload.activePlayers);
            setNodes(msg.payload.sensingNodes);
            setCsiSample(msg.payload.initialSample);
            setRecentTicks([msg.payload.initialSample]);
            break;
          }

          case "player:joined": {
            setPlayers(prev => {
              if (prev.some(p => p.id === msg.payload.id)) return prev;
              return [...prev, msg.payload];
            });
            addBanner(`Occupant ${msg.payload.name} entered space perimeter`);
            if (voiceAnnounce) {
              speakWarning(`${msg.payload.name} joined. Syncing coordinates.`);
            }
            break;
          }

          case "player:left": {
            setPlayers(prev => prev.filter(p => p.id !== msg.payload.playerId));
            const leftPlayerName = players.find(p => p.id === msg.payload.playerId)?.name || "User";
            addBanner(`Occupant left: ${leftPlayerName}`);
            if (voiceAnnounce) {
              speakWarning(`${leftPlayerName} left room boundaries.`);
            }
            break;
          }

          case "player:move": {
            // Reconcile and update movement coordinates
            setPlayers(prev => prev.map(p => {
              if (p.id === msg.payload.id) {
                return msg.payload;
              }
              return p;
            }));
            break;
          }

          case "player:fall": {
            const fallenUser = msg.payload.player;
            setPlayers(prev => prev.map(p => {
              if (p.id === fallenUser.id) {
                return { ...p, activity: "falling" };
              }
              return p;
            }));
            addBanner(`⚠️ CRITICAL SENSOR ALERT: ${msg.payload.alertMessage}`);
            playAlertSound("fall");
            speakWarning(`Critical. Fall event registered for occupant ${fallenUser.name}. Dispatching rescue.`);
            break;
          }

          case "player:reset": {
            const resetUser = msg.payload;
            setPlayers(prev => prev.map(p => {
              if (p.id === resetUser.id) {
                return resetUser;
              }
              return p;
            }));
            addBanner(`Sensing envelope reset: ${resetUser.name} restored to stable standing`);
            speakWarning(`${resetUser.name} status normal.`);
            break;
          }

          case "sensor:tick": {
            // Live synchronized WiFi CSI update
            const nextSample: CsiSample = msg.payload;
            setCsiSample(nextSample);
            setRecentTicks(prev => {
              const updated = [...prev, nextSample];
              if (updated.length > 20) updated.shift();
              return updated;
            });

            // Dynamically modulate vital signs based on the sample's signal-variance
            setVitals(v => {
              const varianceOffset = Math.sin(nextSample.tick * 0.1) * 2;
              let breathing = Math.max(10, Math.min(24, Math.round(14 + varianceOffset)));
              let heart = Math.max(60, Math.min(100, Math.round(72 + (nextSample.motion / 40))));
              
              if (nextSample.presence && nextSample.variance > 300) {
                // Simulated high exertion
                breathing = Math.min(28, breathing + 3);
                heart = Math.min(115, heart + 15);
              }
              return { breathingBpm: breathing, heartBpm: heart };
            });

            break;
          }

          case "sensor:update": {
            setNodes(msg.payload.sensingNodes);
            break;
          }

          case "room:action": {
            if (msg.payload.action === "add_target") {
              const target = msg.payload.target;
              setPlayers(prev => {
                if (prev.some(p => p.id === target.id)) return prev;
                return [...prev, target];
              });
              addBanner(`Cognitive tracker locked: ${target.name}`);
            } else if (msg.payload.action === "ping" && msg.senderId === localPlayerId) {
              setLatency(Date.now() - lastPingTimeRef.current);
            }
            break;
          }

          case "chat:message": {
            setChatMessages(prev => [...prev, {
              senderName: msg.payload.senderName,
              senderColor: msg.payload.senderColor,
              text: msg.payload.text,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            }]);
            playAlertSound("ping");
            break;
          }
        }
      } catch (err) {
        console.error("Client parse error:", err);
      }
    };

    ws.onclose = () => {
      console.warn("🔌 Disconnected from sync server. Attempting reconnect...");
      setSocket(null);
      addBanner("Connectivity lost - Reconnecting to grid server...");
      clearInterval(pingIntervalRef.current);
    };

    return () => {
      ws.close();
      clearInterval(pingIntervalRef.current);
    };
  }, [nodes, players, voiceAnnounce]);

  // Add temporary diagnostic banners
  const addBanner = (message: string) => {
    setStatusBanners(prev => [...prev, message]);
    setTimeout(() => {
      setStatusBanners(prev => prev.filter(b => b !== message));
    }, 4500);
  };

  // Local movement dispatch
  const handleLocalPlayerMove = (x: number, z: number, angle: number) => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !localPlayerId) return;
    
    // Optimistic local state update
    setPlayers(prev => prev.map(p => {
      if (p.id === localPlayerId) {
        return { ...p, x, z, angle, activity: "walking" };
      }
      return p;
    }));

    // Send delta to server
    socket.send(JSON.stringify({
      type: "player:move",
      payload: { x, y: 0, z, angle, activity: "walking" }
    }));
  };

  // Trigger fall simulation for local occupant
  const handleLocalTriggerFall = () => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !localPlayerId) return;

    socket.send(JSON.stringify({
      type: "player:fall",
      payload: {}
    }));
  };

  // Reset local occupant back to stable state
  const handleLocalResetPlayer = () => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !localPlayerId) return;

    socket.send(JSON.stringify({
      type: "player:reset",
      payload: {}
    }));
  };

  // Node controls broadcast
  const handleUpdateNodes = (updatedNodes: SensingNode[]) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    setNodes(updatedNodes);
    socket.send(JSON.stringify({
      type: "sensor:update",
      payload: { nodes: updatedNodes }
    }));
  };

  const handleAddCustomTarget = (target: Player) => {
    setPlayers(prev => {
      if (prev.some(p => p.id === target.id)) return prev;
      return [...prev, target];
    });

    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({
        type: "room:action",
        payload: {
          action: "add_target",
          target
        }
      }));
    }
  };

  // Autonomous Self-Learning pattern generation loop
  useEffect(() => {
    if (!selfLearningActive) return;

    const interval = setInterval(() => {
      const possibleNames = ["MOBI-ROVER-7", "DEFLECTION-PROBE-4", "AERO-DRONE-B", "COGNIT_BLADE_X", "BIO_DYNAM_TGT"];
      const selectedName = possibleNames[Math.floor(Math.random() * possibleNames.length)];
      const possibleTypes: ("drone" | "vacuum" | "obstacle")[] = ["drone", "vacuum", "obstacle"];
      const selectedType = possibleTypes[Math.floor(Math.random() * possibleTypes.length)];
      const possibleColors = ["#10b981", "#EAB308", "#A855F7", "#FF007F", "#00E0FF"];

      setPlayers(prev => {
        // If we already have auto targets, move them or converge confidence
        const autoTargets = prev.filter(p => p.id.includes("_auto_"));
        if (autoTargets.length >= 3) {
          return prev.map(p => {
            if (p.id.includes("_auto_") && p.objectType !== "obstacle") {
              const dx = (Math.random() - 0.5) * 1.8;
              const dz = (Math.random() - 0.5) * 1.8;
              return {
                ...p,
                x: Math.max(-10, Math.min(10, p.x + dx)),
                z: Math.max(-10, Math.min(10, p.z + dz)),
                angle: Math.atan2(dx, dz),
                confidence: Math.min(0.99, (p.confidence || 0.6) + 0.08)
              };
            }
            return p;
          });
        }

        // Spawn a brand new self-learned target
        const angle = Math.random() * Math.PI * 2;
        const radius = 2.0 + Math.random() * 5.0;
        const id = `sensed_${selectedType}_auto_${Math.floor(Math.random() * 100)}`;
        const newAuto: Player = {
          id,
          name: `${selectedName} [SELF-TGT]`,
          color: possibleColors[Math.floor(Math.random() * possibleColors.length)],
          x: Math.sin(angle) * radius,
          y: 0,
          z: Math.cos(angle) * radius,
          angle,
          activity: "idle",
          avatarPreset: selectedType === "drone" ? 8 : selectedType === "vacuum" ? 9 : 10,
          lastActive: Date.now(),
          isObject: true,
          objectType: selectedType,
          confidence: 0.58
        };

        setTimeout(() => {
          addBanner(`🧠 [AI] Self-learned device: converged "${selectedName}" [${selectedType.toUpperCase()}]`);
        }, 80);

        return [...prev, newAuto];
      });
    }, 4500);

    return () => clearInterval(interval);
  }, [selfLearningActive]);

  const handleSendChatMessage = (text: string) => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !localPlayerId) return;
    const local = players.find(p => p.id === localPlayerId);
    if (!local) return;

    socket.send(JSON.stringify({
      type: "chat:message",
      payload: {
        senderName: local.name,
        senderColor: local.color,
        text
      }
    }));
  };

  const handleUpdateName = (name: string) => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !localPlayerId) return;
    const local = players.find(p => p.id === localPlayerId);
    if (!local) return;

    // Send renamed state
    socket.send(JSON.stringify({
      type: "player:move",
      payload: {
        ...local,
        name
      }
    }));
    addBanner(`Identity remapped: you are now "${name}"`);
  };

  const isLocalFallen = players.find(p => p.id === localPlayerId)?.activity === "falling" || false;

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col font-sans select-none antialiased relative overflow-x-hidden">
      
      {/* Massive Background Typography */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden h-full w-full opacity-5 flex items-center justify-center font-black italic tracking-tighter text-white/[0.02] text-[15vw] z-0">
        RUVIEW.C6
      </div>

      {/* Upper Navigation Rail */}
      <header className="px-4 md:px-10 min-h-[5rem] py-3 sm:py-0 border-b border-white/10 bg-[#050505]/95 backdrop-blur-md sticky top-0 z-40 flex items-center shrink-0">
        <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-4 justify-between w-full sm:w-auto">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tighter leading-none italic text-white uppercase">
              RUVIEW<span className="text-[#00E0FF] font-black leading-none shrink-0 font-sans">.SPATIAL</span>
            </h1>
            <div className="h-5 w-[1px] bg-white/20 hidden lg:block"></div>
            <span className="font-mono text-[10px] tracking-widest text-[#00E0FF] font-bold hidden lg:inline-block">
              REAL-TIME MULTIPLAYER GRID [v.2.1.0-C6]
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 sm:gap-6 w-full sm:w-auto">
            {/* High-fidelity Segment Tabs Mode Selector */}
            <div className="flex bg-black/60 border border-white/10 p-1 rounded-none font-mono text-[9px] font-black h-9 shrink-0 gap-1">
              <button
                onClick={() => setViewMode("dashboard")}
                className={`px-3 uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
                  viewMode === "dashboard"
                    ? "bg-[#00E0FF] text-black font-black"
                    : "text-white/50 hover:text-white"
                }`}
              >
                📊 DASHBOARD
              </button>
              <button
                onClick={() => setViewMode("fullscreen_grid")}
                className={`px-3 uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
                  viewMode === "fullscreen_grid"
                    ? "bg-[#FF007F] text-white font-black animate-pulse"
                    : "text-white/50 hover:text-white"
                }`}
              >
                <Radio className="w-3 h-3 text-current" />
                📡 FULLSCREEN
              </button>
            </div>

            {/* Sync Status Ledger / Header Stats */}
            <div className="hidden sm:flex gap-4 md:gap-8 text-[11px] font-bold tracking-widest uppercase text-white/50 font-mono items-center">
              <span className="text-[#00E0FF] flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00E0FF] inline-block animate-pulse shadow-[0_0_10px_#00E0FF]" />
                01/ Stable Sync
              </span>
              <span className="hidden md:inline font-black">02/ Ping {latency}ms</span>
              <span className="hidden lg:inline text-white/30 font-black">03/ Nodes {nodes.filter(n => n.status === "active").length}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Floating System Banners */}
      <div className="fixed top-24 right-4 sm:right-10 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm pointer-events-none">
        {!notificationsMuted ? (
          statusBanners.map((banner, index) => (
            <div 
              key={index} 
              className="p-3.5 sm:p-4 bg-black/90 border border-[#00E0FF]/30 text-[9px] sm:text-[10px] font-mono font-bold tracking-wider text-[#00E0FF] uppercase backdrop-blur-md shadow-[0_0_15px_rgba(0,224,255,0.15)] flex items-center gap-2 pointer-events-auto"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#00E0FF] animate-ping shrink-0"></span>
              <span>{banner}</span>
            </div>
          ))
        ) : (
          statusBanners.length > 0 && (
            <div 
              onClick={() => setNotificationsMuted(false)}
              className="p-2 bg-black/99 border border-amber-500/30 text-[8.5px] font-mono font-bold tracking-wider text-amber-500 uppercase backdrop-blur-md shadow-2xl flex items-center gap-2 pointer-events-auto cursor-pointer hover:bg-amber-950/10 transition-all select-none"
              title="Click to restore notification banners"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
              <span>🔕 {statusBanners.length} ALERTS MINIMAL (TAP)</span>
            </div>
          )
        )}
      </div>

      {/* Emergency Global Alert Header */}
      {players.some(p => p.activity === "falling") && (
        <div className="bg-rose-950/20 border-b border-rose-500/30 py-2.5 px-4 md:px-10 animate-pulse z-30">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center sm:justify-between text-[10px] sm:text-[11px] font-bold tracking-widest font-mono text-rose-400 gap-1.5">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500 animate-bounce shrink-0" />
              <span className="font-extrabold uppercase text-center sm:text-left">CRITICAL SYSTEM EVENT: FALL DETECTED</span>
            </span>
            <span className="text-[9px] sm:text-[10px] opacity-85 uppercase">BIO-SENSORS LOCKING ON TARGET IN PROGRESS</span>
          </div>
        </div>
      )}

      {/* Primary Bento Layout Canvas */}
      {viewMode === "fullscreen_grid" ? (
        /* Immersive CSI Multipath Grid viewport container */
        <div key="immersive-grid" className="flex-grow w-full h-[calc(100vh-5rem)] relative overflow-hidden flex flex-col z-10 bg-[#020205]">
          {/* Edge-to-edge ThreeMap container */}
          <div className="w-full h-full relative flex-grow min-h-0">
            <ThreeMap 
              players={players}
              localPlayerId={localPlayerId}
              nodes={nodes}
              csiSample={csiSample}
              onMove={handleLocalPlayerMove}
              privacyMode={privacyMode}
              isFullscreen={true}
            />

            {/* FLOATING SYSTEM ACTION HUD - QUICK CONTROLS */}
            <div className="absolute top-4 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 flex items-center bg-[#050510]/95 backdrop-blur-md border border-white/10 p-1 rounded-none font-mono text-[8px] sm:text-[9px] gap-1.5 sm:gap-2 z-20 shadow-2xl pointer-events-auto overflow-x-auto scrollbar-none max-w-[calc(100vw-2rem)] sm:max-w-none whitespace-nowrap flex-nowrap sm:flex-wrap sm:justify-center">
              
              <button 
                onClick={() => setViewMode("dashboard")}
                className="px-2.5 py-1 bg-[#00E0FF] text-black border border-[#00E0FF] font-black uppercase hover:bg-[#00E0FF]/80 transition-all cursor-pointer h-7 flex items-center gap-1.5 shrink-0"
              >
                <span>←</span> <span className="hidden xs:inline">DASHBOARD</span><span className="xs:hidden">DASH</span>
              </button>

              <div className="h-5 w-[1px] bg-white/15 mx-1" />

              <span className="text-[#00E0FF] font-black px-1.5 uppercase tracking-wider select-none hidden md:inline">[CMD CONTROLS]</span>
              
              <button 
                onClick={() => setPrivacyMode(!privacyMode)}
                className={`px-2.5 py-1 bg-white/5 border text-center uppercase font-bold transition-all cursor-pointer h-7 shrink-0 ${
                  privacyMode ? "bg-[#00E0FF] text-black border-[#00E0FF]" : "text-white/60 border-white/10 hover:border-white/20"
                }`}
              >
                Anon: {privacyMode ? "MASK" : "RAW"}
              </button>

              <button 
                onClick={() => setVoiceAnnounce(!voiceAnnounce)}
                className={`px-2.5 py-1 bg-white/5 border text-center uppercase font-bold transition-all cursor-pointer h-7 shrink-0 ${
                  voiceAnnounce ? "bg-[#00E0FF] text-black border-[#00E0FF]" : "text-white/60 border-white/10 hover:border-white/20"
                }`}
              >
                Voice: {voiceAnnounce ? "ACTIVE" : "MUTED"}
              </button>

              <button 
                onClick={() => setSoundsMuted(!soundsMuted)}
                className={`px-2.5 py-1 bg-white/5 border text-center uppercase font-bold transition-all cursor-pointer h-7 flex items-center gap-1 shrink-0 ${
                  soundsMuted ? "bg-rose-950/30 text-rose-400 border-rose-500/20" : "text-white/60 border-white/10 hover:border-white/20"
                }`}
              >
                {soundsMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#00E0FF]" />}
                <span>Sfx: {soundsMuted ? "OFF" : "ON"}</span>
              </button>

              <button 
                onClick={() => setNotificationsMuted(!notificationsMuted)}
                className={`px-2.5 py-1 bg-white/5 border text-center uppercase font-bold transition-all cursor-pointer h-7 flex items-center gap-1 shrink-0 ${
                  notificationsMuted ? "bg-amber-950/30 text-amber-400 border-amber-500/20" : "text-white/60 border-white/10 hover:border-white/20"
                }`}
              >
                {notificationsMuted ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5 text-[#00E0FF]" />}
                <span>Alerts: {notificationsMuted ? "MIN" : "ON"}</span>
              </button>

              <div className="h-5 w-[1px] bg-white/15 mx-1 hidden md:block" />

              <button 
                onClick={handleLocalTriggerFall}
                disabled={isLocalFallen}
                className="px-2.5 py-1 bg-rose-950/40 hover:bg-rose-900 border border-rose-500/30 text-rose-400 uppercase font-black cursor-pointer disabled:opacity-30 h-7 shrink-0"
              >
                Simulate Fall
              </button>

              {isLocalFallen && (
                <button 
                  onClick={handleLocalResetPlayer}
                  className="px-2.5 py-1 bg-emerald-950/45 hover:bg-emerald-900 border border-emerald-500/30 text-emerald-400 uppercase font-black cursor-pointer h-7 animate-pulse shrink-0"
                >
                  Reset Avatar
                </button>
              )}
            </div>

            {/* FLOATING HUD LEFT: BIOMETRIC DEMODULATOR CHART */}
            {!biometricsMinimized ? (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:bottom-6 sm:left-6 w-auto sm:w-[350px] bg-black/90 border border-white/10 p-4 rounded-none z-20 pointer-events-auto shadow-2xl max-h-[180px] sm:max-h-[380px] overflow-y-auto flex flex-col gap-3 scrollbar-none sm:scrollbar-thin">
                <div className="flex items-center justify-between pb-2 border-b border-white/10 font-mono">
                  <span className="text-[10px] uppercase font-black text-white tracking-widest flex items-center gap-1.5 leading-none">
                    <span className="h-2 w-2 rounded-none bg-[#00E0FF] animate-pulse shrink-0 inline-block" />
                    LIVE DEMODULATOR MULTIPATH
                  </span>
                  <button 
                    onClick={() => setBiometricsMinimized(true)}
                    className="text-[9px] font-bold border border-white/10 hover:border-white/30 text-white/60 hover:text-white px-2 py-0.5 cursor-pointer font-mono"
                  >
                    MINIMIZE
                  </button>
                </div>
                <div className="scale-95 origin-top-left -mr-4">
                  <CsiDashboard 
                    csiSample={csiSample}
                    nodes={nodes}
                    recentTicks={recentTicks}
                    vitals={vitals}
                    players={players}
                  />
                </div>
              </div>
            ) : (
              <button 
                onClick={() => setBiometricsMinimized(false)}
                className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 bg-black/95 border border-[#00E0FF]/40 hover:border-[#00E0FF] hover:bg-[#00E0FF]/10 text-[#00E0FF] px-3.5 py-2 font-mono text-[8px] sm:text-[9px] font-black uppercase tracking-wider transition-all z-20 shadow-xl cursor-pointer"
              >
                + EXPAND DEMODULATOR
              </button>
            )}

            {/* FLOATING HUD RIGHT: ACTIVE REPORT & SNN COGNIT FEED */}
            {!cognitiveMinimized ? (
              <div className="absolute top-16 right-4 left-4 sm:left-auto sm:right-6 sm:top-6 w-auto sm:w-[360px] bg-black/90 border border-white/10 p-4 rounded-none z-20 pointer-events-auto shadow-2xl flex flex-col gap-3 sm:gap-4 max-h-[220px] sm:max-h-[calc(100vh-140px)] overflow-y-auto scrollbar-none sm:scrollbar-thin">
                <div className="flex items-center justify-between pb-2 border-b border-white/10 font-mono">
                  <span className="text-[10px] uppercase font-black text-[#FF007F] tracking-widest flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 animate-pulse text-[#FF007F]" />
                    COGNITIVE MODEL FEED
                  </span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setCognitiveMinimized(true)}
                      className="text-[9px] font-bold border border-white/10 hover:border-white/30 text-[#FF007F]/80 hover:text-[#FF007F] px-2 py-0.5 cursor-pointer font-mono font-black"
                    >
                      MIN
                    </button>
                    <button 
                      onClick={() => setViewMode("dashboard")} 
                      className="text-[9px] font-black border border-[#FF007F]/40 text-[#FF007F] px-2 py-0.5 hover:bg-[#FF007F]/20 cursor-pointer uppercase font-mono"
                    >
                      EXIT
                    </button>
                  </div>
                </div>

                {/* SNN self-learning dashboard stats */}
                <div className="grid grid-cols-2 gap-2 text-[9px] sm:text-[10px] font-mono text-center shrink-0">
                  <div className="bg-white/5 border border-white/5 p-1.5 sm:p-2 rounded-none">
                    <span className="text-[7px] sm:text-[7.5px] uppercase text-white/40 block leading-none">CSI_SAMPLES_PROCESSED</span>
                    <span className="text-sm sm:text-base font-black text-white block mt-1 leading-none">{142 + (csiSample ? 1 : 0)}</span>
                  </div>
                  <div className="bg-[#FF007F]/5 border border-[#FF007F]/20 p-1.5 sm:p-2 rounded-none">
                    <span className="text-[7px] sm:text-[7.5px] uppercase text-[#FF007F] block leading-none">CONVERGENCE_LOSS</span>
                    <span className="text-sm sm:text-base font-black text-white block mt-1 leading-none">0.124</span>
                  </div>
                </div>

                {/* Toggle SNN self learning directly */}
                <div className="flex items-center justify-between p-2 bg-white/[0.02] border border-white/5 font-mono text-[9px] text-white shrink-0">
                  <div className="flex flex-col">
                    <span className="font-extrabold uppercase text-white/80 leading-none">AUTONOMOUS_LEARNING</span>
                    <span className="text-[7px] text-white/40 uppercase mt-0.5 leading-none">SELF_CORRECT_NEURONS</span>
                  </div>
                  <button 
                    onClick={() => setSelfLearningActive(!selfLearningActive)}
                    className={`w-11 h-5.5 px-1 flex items-center transition-all cursor-pointer rounded-none relative border ${
                      selfLearningActive 
                        ? "bg-[#00E0FF]/25 border-[#00E0FF] justify-end" 
                        : "bg-transparent border-white/20 justify-start"
                    }`}
                  >
                    <div className={`h-3 w-3 bg-white ${selfLearningActive ? "shadow-[0_0_8px_#00E0FF]" : ""}`} />
                  </button>
                </div>

                {/* SNN Terminal dynamic feeds */}
                <div className="flex flex-col gap-1 text-[9px] font-mono shrink-0">
                  <span className="text-[8px] text-white/40 uppercase font-black">NEURONAL_STREAM_TICKER:</span>
                  <div className="h-16 sm:h-24 bg-black border border-white/5 p-2 rounded-none overflow-y-auto text-[8.5px] text-white/50 leading-relaxed font-mono select-text scrollbar-thin">
                    <div>🤖 [INIT] Cognit overlay linked to Live Multi-path matrix.</div>
                    {selfLearningActive ? (
                      <div className="text-[#00E0FF]">📡 [ONLINE] Actively reweighting stochastic subcarriers in real-time...</div>
                    ) : (
                      <div>💡 [STANDBY] SNN self-learning loop ready. Toggle parameter above to stream.</div>
                    )}
                    {players.length > 0 && (
                      <div className="text-[#FF007F]">🎯 [COGNIT] Converging on {players.length} active spatial candidates.</div>
                    )}
                    <div>🔬 [GRID] Coherent sync scanning established on Channel 6 (5G).</div>
                  </div>
                </div>

                {/* Audio Master Volume / Custom controls in Fullscreen HUD */}
                <div className="bg-white/[0.02] border border-white/10 p-2.5 sm:p-3.5 flex flex-col gap-2 font-mono text-[9px] shrink-0">
                  <span className="text-[8px] sm:text-[8.5px] text-[#00E0FF] uppercase font-black tracking-widest block font-mono">AUDIO & ALERTS SYSTEM</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => setSoundsMuted(!soundsMuted)}
                      className={`py-1 sm:py-1.5 border uppercase text-[8px] sm:text-[8.5px] font-black cursor-pointer tracking-tighter transition-all ${
                        soundsMuted ? "bg-rose-950/25 border-rose-500/40 text-rose-400" : "bg-white/5 border-white/10 text-white/80"
                      }`}
                    >
                      {soundsMuted ? "🔇 SOUNDS_MUTED" : "🔊 SOUNDS_ACTIVE"}
                    </button>
                    <button 
                      onClick={() => setNotificationsMuted(!notificationsMuted)}
                      className={`py-1 sm:py-1.5 border uppercase text-[8px] sm:text-[8.5px] font-black cursor-pointer tracking-tighter transition-all ${
                        notificationsMuted ? "bg-amber-950/25 border-amber-500/40 text-amber-400" : "bg-white/5 border-white/10 text-white/80"
                      }`}
                    >
                      {notificationsMuted ? "🔕 NOTIFS_MUTED" : "🔔 NOTIFS_ACTIVE"}
                    </button>
                  </div>
                  <div className="bg-[#050510]/50 border border-white/5 p-2 flex flex-col gap-1">
                    <div className="flex justify-between uppercase text-white/50 text-[7.5px] sm:text-[8px] font-bold">
                      <span>WAVE SYNTH VOLUME</span>
                      <span className="text-[#00E0FF]">{synthVolume}%</span>
                    </div>
                    <input 
                      type="range"
                      min="0"
                      max="100"
                      value={synthVolume}
                      onChange={(e) => setSynthVolume(Number(e.target.value))}
                      className="w-full h-1 bg-white/10 rounded-none appearance-none cursor-pointer accent-[#00E0FF]"
                    />
                  </div>
                </div>

                {/* Help & Instruction */}
                <div className="border-t border-white/5 pt-3 flex flex-col gap-1.5 hidden sm:flex shrink-0">
                  <span className="text-[8px] text-white/40 font-mono uppercase font-black">KEYBOARD NAVIGATION / ROTATION:</span>
                  <p className="text-[8.5px] text-white/50 leading-relaxed font-mono">
                    Move your local avatar with <span className="text-white font-bold bg-white/10 px-1 py-0.5">W</span> <span className="text-white font-bold bg-white/10 px-1 py-0.5">A</span> <span className="text-white font-bold bg-white/10 px-1 py-0.5">S</span> <span className="text-white font-bold bg-white/10 px-1 py-0.5">D</span>, and rotate the virtual room with your mouse cursor hover drag.
                  </p>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => setCognitiveMinimized(false)}
                className="absolute top-16 right-4 sm:top-6 sm:right-6 bg-black/95 border border-[#FF007F]/40 hover:border-[#FF007F] hover:bg-[#FF007F]/10 text-[#FF007F] px-3.5 py-2 font-mono text-[8px] sm:text-[9px] font-black uppercase tracking-wider transition-all z-20 shadow-xl cursor-pointer"
              >
                + EXPAND COGNITIVE FEED
              </button>
            )}

          </div>
        </div>
      ) : (
        /* Standard Bento Layout Canvas */
        <main className="flex-grow max-w-7xl mx-auto w-full p-4 sm:p-8 flex flex-col gap-4 sm:gap-8 z-10">
          
          {/* Row 1: 3D map + Sidebar Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Real-time 3D Space model */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-black italic tracking-tighter text-white uppercase leading-none">
                  01/ Virtual Presence Grid
                </h2>
                <span className="font-mono text-[9px] tracking-widest text-white/44 uppercase">30m CSI SCAN ZONE</span>
              </div>
              
              <ThreeMap 
                players={players}
                localPlayerId={localPlayerId}
                nodes={nodes}
                csiSample={csiSample}
                onMove={handleLocalPlayerMove}
                privacyMode={privacyMode}
              />
            </div>

            {/* Tactical Config Panel */}
            <div className="flex flex-col gap-4">
              <h2 className="text-xl font-black italic tracking-tighter text-[#00E0FF] uppercase leading-none">
                02/ Space Control Hub
              </h2>
              <SensingControls 
                nodes={nodes}
                onUpdateNodes={handleUpdateNodes}
                privacyMode={privacyMode}
                onTogglePrivacy={() => setPrivacyMode(!privacyMode)}
                voiceAnnounce={voiceAnnounce}
                onToggleVoice={() => setVoiceAnnounce(!voiceAnnounce)}
                onTriggerFall={handleLocalTriggerFall}
                onResetPlayer={handleLocalResetPlayer}
                isFallen={isLocalFallen}
                notificationsMuted={notificationsMuted}
                onToggleNotifications={() => setNotificationsMuted(!notificationsMuted)}
                soundsMuted={soundsMuted}
                onToggleSounds={() => setSoundsMuted(!soundsMuted)}
                synthVolume={synthVolume}
                onUpdateVolume={setSynthVolume}
              />
            </div>
          </div>

          {/* Row 2: Vitals waves plots + Multiplayer Lobby Chat */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* CSI Signal Analyzer waveforms - occupies 2 cols */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <h2 className="text-xl font-black italic tracking-tighter text-white uppercase leading-none">
                03/ Demodulated Multipath Vector Waveforms
              </h2>
              <CsiDashboard 
                csiSample={csiSample}
                nodes={nodes}
                recentTicks={recentTicks}
                vitals={vitals}
                players={players}
              />
            </div>

            {/* Synchronized Multiplayer Lobby chat */}
            <div className="flex flex-col gap-4">
              <h2 className="text-xl font-black italic tracking-tighter text-[#00E0FF] uppercase leading-none">
                04/ Communications Lobby
              </h2>
              <MultiplayerChat 
                players={players}
                localPlayerId={localPlayerId}
                onUpdateName={handleUpdateName}
                chatMessages={chatMessages}
                onSendMessage={handleSendChatMessage}
                latencyMs={latency}
              />
            </div>
          </div>

          {/* Row 3: Class-Learner Models & Adaptive Object Identification */}
          <div className="flex flex-col gap-4">
            <h2 className="text-xl font-black italic tracking-tighter text-white uppercase leading-none">
              05/ SNN Cognitum Pattern Analyzer & Object Mapping
            </h2>
            <SnnTrainingMatrix 
              players={players}
              nodes={nodes}
              csiSample={csiSample}
              onAddCustomTarget={handleAddCustomTarget}
              selfLearningActive={selfLearningActive}
              onToggleSelfLearning={setSelfLearningActive}
            />
          </div>

          {/* Dynamic Project Documentation Ledger */}
          <div className="mt-8 border-t border-white/10 pt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-[#00E0FF]/5 p-6 rounded-sm border border-[#00E0FF]/25 flex flex-col gap-2 relative overflow-hidden group">
              <div className="absolute right-0 top-0 text-[100px] font-black italic text-white/[0.01] pointer-events-none select-none translate-x-4 -translate-y-6 leading-none">D</div>
              <div className="flex items-center gap-2 text-[#00E0FF] font-mono text-[11px] font-bold tracking-widest uppercase">
                <Layers className="w-4 h-4" /> 17-Keypoint Decoder
              </div>
              <p className="text-white/60 text-xs font-mono leading-relaxed mt-2">
                Constructs whole body skeletons by treating 56 distinct WiFi subcarriers as image pixels, decrystallizing wall shadow indices with 92.9% PCK@20 accuracy metrics.
              </p>
            </div>

            <div className="bg-[#00E0FF]/5 p-6 rounded-sm border border-[#00E0FF]/25 flex flex-col gap-2 relative overflow-hidden group">
              <div className="absolute right-0 top-0 text-[100px] font-black italic text-white/[0.01] pointer-events-none select-none translate-x-4 -translate-y-6 leading-none">M</div>
              <div className="flex items-center gap-2 text-[#00E0FF] font-mono text-[11px] font-bold tracking-widest uppercase">
                <Heart className="w-4 h-4" /> Multi-Frequency Mesh
              </div>
              <p className="text-white/60 text-xs font-mono leading-relaxed mt-2">
                Hop across standard bands (beacons/probe links on Ch 1, 6, 11) using SNN-STDP learning to optimize frequency coherence in under 30s.
              </p>
            </div>

            <div className="bg-[#00E0FF]/5 p-6 rounded-sm border border-[#00E0FF]/25 flex flex-col gap-2 relative overflow-hidden group">
              <div className="absolute right-0 top-0 text-[100px] font-black italic text-white/[0.01] pointer-events-none select-none translate-x-4 -translate-y-6 leading-none">A</div>
              <div className="flex items-center gap-2 text-[#00E0FF] font-mono text-[11px] font-bold tracking-widest uppercase">
                <EyeOff className="w-4 h-4" /> Anonymity Gated Substrate
              </div>
              <p className="text-white/60 text-xs font-mono leading-relaxed mt-2">
                Enables complete diagnostic presence warning loops while masking raw player positional indexes, keeping biometric identifiers locally contained.
              </p>
            </div>
          </div>

        </main>
      )}

      {/* Footer copyright */}
      <footer className="h-16 border-t border-white/10 bg-[#050505] flex items-center px-10 shrink-0 text-[10px] font-mono tracking-widest text-white/40 justify-between">
        <div className="flex gap-10">
          <span className="text-[#00E0FF] font-bold">● LIVE SYNC ACTIVE</span>
          <span className="hidden md:inline">SYSTEM: COGNITUM.V2</span>
          <span className="hidden sm:inline">STATE: OS_NEON_V4</span>
        </div>
        <div className="flex gap-4">
          <span>GLOBAL_CLK: 12:44:09:02</span>
          <span className="text-white font-bold">NODE_ID: usr_mesh_unified</span>
        </div>
      </footer>
    </div>
  );
}
