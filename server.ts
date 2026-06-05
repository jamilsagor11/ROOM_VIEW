import express from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import { Player, CsiSample, SensingNode, SocketMessage } from "./src/types";

// Authentic dataset from π RuView WiFi CSI samples
const csiSamples: Omit<CsiSample, "tick">[] = [
  { "n_nodes": 2, "variance": 13.1233, "motion": 29.4234, "presence": true, "confidence": 0.5671, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.6379, "rssi": [-23.0, -23.0] },
  { "n_nodes": 2, "variance": 385.9349, "motion": 351.6904, "presence": true, "confidence": 0.7109, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4713, "rssi": [-26.0, -23.0] },
  { "n_nodes": 2, "variance": 25.0100, "motion": 44.0026, "presence": true, "confidence": 0.6003, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.5665, "rssi": [-26.0, -48.0] },
  { "n_nodes": 2, "variance": 41.8497, "motion": 64.1017, "presence": true, "confidence": 0.4426, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4326, "rssi": [-48.0, -48.0] },
  { "n_nodes": 2, "variance": 54.4875, "motion": 73.9684, "presence": true, "confidence": 0.4546, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4389, "rssi": [-60.0, -48.0] },
  { "n_nodes": 2, "variance": 388.6790, "motion": 351.5587, "presence": true, "confidence": 0.7293, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.5471, "rssi": [-60.0, -24.0] },
  { "n_nodes": 2, "variance": 15.3066, "motion": 33.2499, "presence": true, "confidence": 0.5651, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.5710, "rssi": [-60.0, -21.0] },
  { "n_nodes": 2, "variance": 393.2512, "motion": 355.8947, "presence": true, "confidence": 0.8368, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4277, "rssi": [-26.0, -21.0] },
  { "n_nodes": 2, "variance": 33.1616, "motion": 49.4214, "presence": true, "confidence": 0.3559, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.7706, "rssi": [-26.0, -65.0] },
  { "n_nodes": 2, "variance": 53.1326, "motion": 70.0485, "presence": true, "confidence": 0.4628, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.3779, "rssi": [-60.0, -65.0] },
  { "n_nodes": 2, "variance": 1.2251, "motion": 1.2251, "presence": false, "confidence": 1.2251, "est_persons": 1, "n_persons_rendered": 0, "kp_spread": 0.0, "rssi": [-42.0, -65.0] },
  { "n_nodes": 2, "variance": 388.1237, "motion": 350.8240, "presence": true, "confidence": 0.8205, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 85.7680, "rssi": [-42.0, -24.0] },
  { "n_nodes": 2, "variance": 398.7445, "motion": 361.8138, "presence": true, "confidence": 0.7853, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4107, "rssi": [-26.0, -24.0] },
  { "n_nodes": 2, "variance": 25.7689, "motion": 48.9786, "presence": true, "confidence": 0.6566, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 86.0134, "rssi": [-26.0, -49.0] },
  { "n_nodes": 2, "variance": 26.0674, "motion": 49.5557, "presence": true, "confidence": 0.4890, "est_persons": 1, "n_persons_rendered": 1, "kp_spread": 83.4473, "rssi": [-47.0, -49.0] }
];

async function main() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;

  // Active in-memory state
  const activePlayers = new Map<string, Player>();

  // Frequency-Sensed Passive Targets identified by router signals
  const passiveTargets: Player[] = [
    {
      id: "sensed_alpha",
      name: "Target Alpha [5GHz Ch 1]",
      color: "#00E0FF", // Electric Cyan
      x: -4.5,
      y: 0,
      z: -3.8,
      angle: 0,
      activity: "walking",
      avatarPreset: 2,
      lastActive: Date.now()
    },
    {
      id: "sensed_beta",
      name: "Target Beta [5GHz Ch 6]",
      color: "#FF007F", // Hot Pink
      x: 4.8,
      y: 0,
      z: 3.5,
      angle: Math.PI / 3,
      activity: "walking",
      avatarPreset: 3,
      lastActive: Date.now()
    },
    {
      id: "sensed_gamma",
      name: "Target Gamma [2.4GHz Ch 11]",
      color: "#10b981", // Emerald Green
      x: 0,
      y: 0,
      z: -5.0,
      angle: Math.PI,
      activity: "idle",
      avatarPreset: 4,
      lastActive: Date.now()
    }
  ];

  passiveTargets.forEach(target => {
    activePlayers.set(target.id, target);
  });
  
  // Starting sensor nodes inside our multi-node 3D space
  let sensingNodes: SensingNode[] = [
    {
      id: "node_1",
      name: "π-RuView Principal [H01]",
      x: -5,
      y: 1.5,
      z: -4,
      range: 8.5,
      status: "active",
      channel: 1,
      signalType: "5GHz"
    },
    {
      id: "node_2",
      name: "π-RuView Sectorial [H02]",
      x: 5,
      y: 1.8,
      z: 4,
      range: 7.0,
      status: "active",
      channel: 6,
      signalType: "5GHz"
    },
    {
      id: "node_3",
      name: "Cognitum Seed Auxiliary",
      x: 0,
      y: 2.2,
      z: -6,
      range: 10.0,
      status: "calibrating",
      channel: 11,
      signalType: "2.4GHz"
    }
  ];

  let currentSampleIdx = 0;
  let simulatedTick = 51131;

  // Track simple API endpoints
  app.get("/api/health", (req, res) => {
    res.json({
      status: "online",
      clients_connected: wss.clients.size,
      uptime: process.uptime(),
      sample_rate_hz: 2,
      firmware_target: "ESP32-S3/C6 Unified Kernel",
      seed_witness_chain: true
    });
  });

  // Client connection handler
  wss.on("connection", (ws) => {
    const playerId = `usr_${Math.random().toString(36).substr(2, 9)}`;
    const randomColors = [
      "#FF5733", "#33FF57", "#3357FF", "#FF33ED", "#33FFF0", 
      "#F3FF33", "#FFAF33", "#AF33FF", "#33FFAF", "#FF3383"
    ];
    const adjectives = ["Quantum", "Spectral", "Cognitum", "Phase", "Coherent", "Multistatic", "Fresnel", "Unwrapped", "Resilient", "Sensing"];
    const nouns = ["Tracker", "Observer", "SNN_Blade", "Resonator", "Waveling", "Fiducial", "Reflector", "Scatterer", "Fresnelian", "Decoded"];
    
    const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
    
    const newPlayer: Player = {
      id: playerId,
      name: `${randomAdjective} ${randomNoun}`,
      color: randomColors[Math.floor(Math.random() * randomColors.length)],
      x: (Math.random() * 8) - 4,
      y: 0, // Floor level
      z: (Math.random() * 8) - 4,
      angle: Math.random() * Math.PI * 2,
      activity: "idle",
      avatarPreset: Math.floor(Math.random() * 6),
      lastActive: Date.now()
    };

    activePlayers.set(playerId, newPlayer);

    // 1. Welcome the new client with initial sync
    const welcomeMsg: SocketMessage = {
      type: "system:welcome",
      timestamp: Date.now(),
      payload: {
        playerId,
        playerState: newPlayer,
        activePlayers: Array.from(activePlayers.values()),
        sensingNodes,
        initialSample: {
          tick: simulatedTick,
          ...csiSamples[currentSampleIdx]
        }
      }
    };
    ws.send(JSON.stringify(welcomeMsg));

    // 2. Broadcast join event to everyone else
    const joinMsg: SocketMessage = {
      type: "player:joined",
      senderId: playerId,
      timestamp: Date.now(),
      payload: newPlayer
    };
    broadcast(joinMsg, [ws]);

    // Setup incoming message handler
    ws.on("message", (raw) => {
      try {
        const msg: SocketMessage = JSON.parse(raw.toString());
        msg.senderId = playerId;
        msg.timestamp = Date.now();

        switch (msg.type) {
          case "player:move": {
            const cached = activePlayers.get(playerId);
            if (cached) {
              cached.x = msg.payload.x;
              cached.y = msg.payload.y;
              cached.z = msg.payload.z;
              cached.angle = msg.payload.angle || 0;
              cached.activity = msg.payload.activity || "idle";
              cached.lastActive = Date.now();
              activePlayers.set(playerId, cached);

              // Broadcast movement
              const moveBcast: SocketMessage = {
                type: "player:move",
                senderId: playerId,
                timestamp: Date.now(),
                payload: cached
              };
              broadcast(moveBcast, [ws]);
            }
            break;
          }

          case "player:fall": {
            const cached = activePlayers.get(playerId);
            if (cached) {
              cached.activity = "falling";
              activePlayers.set(playerId, cached);
              
              // Broadcast fall alarm
              const fallBcast: SocketMessage = {
                type: "player:fall",
                senderId: playerId,
                timestamp: Date.now(),
                payload: {
                  player: cached,
                  alertMessage: `⚠️ CRITICAL: Fall detected - ${cached.name} is down!`
                }
              };
              broadcast(fallBcast);
            }
            break;
          }

          case "player:reset": {
            const cached = activePlayers.get(playerId);
            if (cached) {
              cached.activity = "idle";
              cached.x = (Math.random() * 8) - 4;
              cached.z = (Math.random() * 8) - 4;
              cached.y = 0;
              activePlayers.set(playerId, cached);

              const resetBcast: SocketMessage = {
                type: "player:reset",
                senderId: playerId,
                timestamp: Date.now(),
                payload: cached
              };
              broadcast(resetBcast);
            }
            break;
          }

          case "room:action": {
            broadcast(msg);
            break;
          }

          case "chat:message": {
            broadcast(msg);
            break;
          }

          case "sensor:update": {
            // Adjust virtual nodes parameters
            if (msg.payload.nodes) {
              sensingNodes = msg.payload.nodes;
            }
            broadcast({
              type: "sensor:update",
              timestamp: Date.now(),
              payload: { sensingNodes }
            });
            break;
          }
        }
      } catch (err) {
        console.error("WebSocket message parse error:", err);
      }
    });

    ws.on("close", () => {
      activePlayers.delete(playerId);
      const leaveMsg: SocketMessage = {
        type: "player:left",
        senderId: playerId,
        timestamp: Date.now(),
        payload: { playerId }
      };
      broadcast(leaveMsg);
    });
  });

  // Client broadcast utility
  function broadcast(msg: SocketMessage, exclude: WebSocket[] = []) {
    const raw = JSON.stringify(msg);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && !exclude.includes(client)) {
        client.send(raw);
      }
    });
  }

  // Periodic WiFi Sensing Telemetry Ingestion Loop (Multiplayer Synchronized)
  setInterval(() => {
    simulatedTick++;
    currentSampleIdx = (currentSampleIdx + 1) % csiSamples.length;

    // Update passive targets positions autonomously to simulate live movement
    const alphaAngle = simulatedTick * 0.05;
    const alphaTarget = activePlayers.get("sensed_alpha");
    if (alphaTarget && alphaTarget.activity !== "falling") {
      alphaTarget.x = -5 + Math.sin(alphaAngle) * 2.8;
      alphaTarget.z = -4 + Math.cos(alphaAngle) * 2.0;
      alphaTarget.angle = alphaAngle + Math.PI / 2;
      alphaTarget.activity = "walking";
      activePlayers.set("sensed_alpha", alphaTarget);
      
      broadcast({
        type: "player:move",
        timestamp: Date.now(),
        payload: alphaTarget
      });
    }

    const betaAngle = simulatedTick * 0.03;
    const betaTarget = activePlayers.get("sensed_beta");
    if (betaTarget && betaTarget.activity !== "falling") {
      betaTarget.x = 5 + Math.cos(betaAngle) * 3.2;
      betaTarget.z = 4 + Math.sin(betaAngle * 2) * 1.4;
      betaTarget.angle = betaAngle;
      betaTarget.activity = "walking";
      activePlayers.set("sensed_beta", betaTarget);

      broadcast({
        type: "player:move",
        timestamp: Date.now(),
        payload: betaTarget
      });
    }

    const gammaAngle = simulatedTick * 0.02;
    const gammaTarget = activePlayers.get("sensed_gamma");
    if (gammaTarget && gammaTarget.activity !== "falling") {
      gammaTarget.x = 0 + Math.sin(gammaAngle) * 2.2;
      gammaTarget.z = -5 + Math.cos(gammaAngle * 0.6) * 1.8;
      gammaTarget.angle = gammaAngle;
      gammaTarget.activity = Math.sin(gammaAngle * 2.5) > 0.2 ? "walking" : "idle";
      activePlayers.set("sensed_gamma", gammaTarget);

      broadcast({
        type: "player:move",
        timestamp: Date.now(),
        payload: gammaTarget
      });
    }
    
    const baseSample = csiSamples[currentSampleIdx];
    
    // Add real-time fluctuation to simulated environment based on active player count
    const extraVariance = Array.from(activePlayers.values()).reduce((sum, p) => {
      return sum + (p.activity === "walking" ? 45 : p.activity === "falling" ? 150 : 5);
    }, 0);

    const extraMotion = Array.from(activePlayers.values()).reduce((sum, p) => {
      return sum + (p.activity === "walking" ? 50 : p.activity === "falling" ? 300 : p.activity === "running" ? 150 : 2);
    }, 0);

    const totalPersons = activePlayers.size;
    const computedPresence = totalPersons > 0 ? true : baseSample.presence;
    const computedVariance = baseSample.variance + extraVariance;
    const computedMotion = baseSample.motion + extraMotion;

    const sensorPacket: CsiSample = {
      tick: simulatedTick,
      n_nodes: sensingNodes.filter(n => n.status === "active").length,
      variance: Math.round(computedVariance),
      motion: Math.round(computedMotion),
      presence: computedPresence,
      confidence: totalPersons > 0 ? 0.92 : baseSample.confidence,
      est_persons: totalPersons > 0 ? totalPersons : baseSample.est_persons,
      n_persons_rendered: totalPersons > 0 ? totalPersons : baseSample.n_persons_rendered,
      kp_spread: totalPersons > 0 ? (75 + Math.random() * 15) : baseSample.kp_spread,
      rssi: sensingNodes.map(node => {
        // Compute simple path loss based on player distance
        if (totalPersons === 0) return -45 + Math.floor(Math.random() * 5);
        let minDistance = 100;
        activePlayers.forEach(p => {
          const dx = p.x - node.x;
          const dz = p.z - node.z;
          const dist = Math.sqrt(dx*dx + dz*dz);
          if (dist < minDistance) minDistance = dist;
        });
        return Math.max(-90, Math.min(-20, Math.round(-30 - (minDistance * 5) + (Math.random() * 3))));
      })
    };

    // Broadcast synchronized sensory tick
    const tickMsg: SocketMessage = {
      type: "sensor:tick",
      timestamp: Date.now(),
      payload: sensorPacket
    };
    broadcast(tickMsg);
  }, 1000); // 1 Hz tracking pulse rate exactly like real-world edge devices

  // Vite Integration for Hot Middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind to port 3000
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`📡 Full-Stack π RuView Spatial Server running on port ${PORT}`);
    console.log(`🌐 Development sandbox address: http://0.0.0.0:${PORT}`);
  });
}

main().catch((err) => {
  console.error("🚨 Fatal Server error:", err);
});
