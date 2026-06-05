import React, { useState, useEffect, useRef } from "react";
import { Player, SensingNode, CsiSample } from "../types";
import { 
  Brain, 
  Cpu, 
  Play, 
  Sparkles, 
  Boxes, 
  Plus, 
  Dumbbell, 
  RefreshCw, 
  Sliders, 
  AlertCircle, 
  Binary,
  Gauge,
  TrendingDown
} from "lucide-react";

interface SnnTrainingMatrixProps {
  players: Player[];
  nodes: SensingNode[];
  csiSample: CsiSample | null;
  onAddCustomTarget: (target: Player) => void;
  selfLearningActive: boolean;
  onToggleSelfLearning: (active: boolean) => void;
}

export const SnnTrainingMatrix: React.FC<SnnTrainingMatrixProps> = ({
  players,
  nodes,
  csiSample,
  onAddCustomTarget,
  selfLearningActive,
  onToggleSelfLearning
}) => {
  // AI hyperparameter states
  const [learningRate, setLearningRate] = useState<number>(0.05);
  const [optimizer, setOptimizer] = useState<string>("SNN_Adam");
  const [epochsCompleted, setEpochsCompleted] = useState<number>(142);
  const [globalLoss, setGlobalLoss] = useState<number>(0.124);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [synapticWeights, setSynapticWeights] = useState<number[]>([
    0.68, 0.42, -0.15, 0.89, 0.31, -0.62, 0.77, 0.22, 0.95
  ]);

  // Target creator form states
  const [targetName, setTargetName] = useState<string>("");
  const [targetType, setTargetType] = useState<"human" | "drone" | "vacuum" | "obstacle">("human");
  const [targetColor, setTargetColor] = useState<string>("#A855F7");
  const [targetChannel, setTargetChannel] = useState<number>(6);

  // Training logs visual list
  const [trainingLogs, setTrainingLogs] = useState<string[]>([
    "🤖 [INIT] Multi-Target SNN Cognitive Classifier loaded...",
    "📡 [DATA] Raw CFO multiplex frames matched on subcarriers index 1-56.",
    "🚀 [SYSTEM] Ready for online signal-based feature alignment."
  ]);

  const lossHistoryRef = useRef<number[]>([0.85, 0.72, 0.61, 0.52, 0.44, 0.38, 0.31, 0.25, 0.19, 0.15, 0.124]);
  const lossCanvasRef = useRef<HTMLCanvasElement>(null);

  // Force one backprop update training epoch manually
  const handleTrainEpoch = () => {
    if (isTraining) return;
    setIsTraining(true);
    
    addLog(`🏋️ [TRAINING] Launching backpropagation iteration on 56-subcarrier input vector...`);

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      
      // Simulative backprop weight modifications
      setSynapticWeights(prev => 
        prev.map(w => {
          const delta = (Math.random() - 0.5) * learningRate * 0.4;
          return Math.max(-1, Math.min(1, Number((w + delta).toFixed(4))));
        })
      );

      // Decelerate loss & increment epochs
      setGlobalLoss(prev => {
        const nextLoss = Math.max(0.015, Number((prev * 0.92).toFixed(4)));
        lossHistoryRef.current = [...lossHistoryRef.current.slice(-15), nextLoss];
        return nextLoss;
      });

      setEpochsCompleted(prev => prev + 1);

      if (currentStep >= 5) {
        clearInterval(interval);
        setIsTraining(false);
        addLog(`✅ [METRICS] Convergence state established. Synaptic weights normalized.`);
      }
    }, 250);
  };

  const addLog = (msg: string) => {
    setTrainingLogs(prev => {
      const updated = [msg, ...prev];
      if (updated.length > 20) updated.pop();
      return updated;
    });
  };

  // Draw training loss history on canvas
  useEffect(() => {
    const canvas = lossCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width;
    const h = canvas.height;

    // Grid lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Plot Loss values
    const history = lossHistoryRef.current;
    if (history.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = "#FF007F";
      ctx.lineWidth = 2;
      const step = w / (history.length - 1);
      
      history.forEach((lossVal, idx) => {
        const x = idx * step;
        // Map 0 -> 1.0 loss to h -> 10px from top
        const y = h - 15 - (lossVal * (h - 25));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Draw a line fill gradient
      ctx.lineTo((history.length - 1) * step, h);
      ctx.lineTo(0, h);
      ctx.fillStyle = "rgba(255, 0, 127, 0.05)";
      ctx.fill();
    }

    ctx.font = "8px monospace";
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.fillText("LOSS VALUE OVER TIME", 10, 15);
  }, [globalLoss]);

  // Periodic automatic learning ticks
  useEffect(() => {
    if (!selfLearningActive) return;

    const interval = setInterval(() => {
      // Periodic stochastic optimization adjustments
      setGlobalLoss(prev => {
        const adjustment = (Math.random() - 0.52) * 0.01; // biased to decrease
        const nextLoss = Math.max(0.01, Number((prev + adjustment).toFixed(4)));
        lossHistoryRef.current = [...lossHistoryRef.current.slice(-15), nextLoss];
        return nextLoss;
      });

      setEpochsCompleted(prev => prev + 1);

      // Periodic weight stabilization logs
      const randomLogs = [
        "🤖 [SNN] Clustered unlabelled multipath shift at position X:+2.5, Z:-4.2",
        "🎯 [CLASSIFIER] Correcting Bayesian density mapping for Target Alpha.",
        "⚡ [OPTIMIZER] Decentered gradient vector normalized with L2 regularizer.",
        "🔬 [SELF-LEARN] Fitting k-nearest neighbor bounds on 5.8GHz beacon peaks.",
        "📦 [AUTONOMOUS] Remapped candidate object footprint in lounge corner."
      ];
      const selected = randomLogs[Math.floor(Math.random() * randomLogs.length)];
      addLog(selected);

    }, 4000);

    return () => clearInterval(interval);
  }, [selfLearningActive]);

  // Handle building form target insertion
  const handleSubmitTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetName.trim()) return;

    const randomAngle = Math.random() * Math.PI * 2;
    const offsetDistance = 2.5 + Math.random() * 3.5;
    const x = Math.sin(randomAngle) * offsetDistance;
    const z = Math.cos(randomAngle) * offsetDistance;

    const customTarget: Player = {
      id: `sensed_${targetType}_${Math.random().toString(36).substr(2, 4)}`,
      name: `${targetName} [${targetType.toUpperCase()}]`,
      color: targetColor,
      x,
      y: 0,
      z,
      angle: randomAngle,
      activity: "idle",
      avatarPreset: targetType === "human" ? 1 : targetType === "drone" ? 8 : targetType === "vacuum" ? 9 : 10,
      lastActive: Date.now(),
      isObject: targetType !== "human",
      objectType: targetType,
      confidence: 0.98
    };

    onAddCustomTarget(customTarget);
    addLog(`✨ [TARGET] Identified new target: "${targetName}" registered as ${targetType.toUpperCase()} on carrier channel ${targetChannel}.`);
    setTargetName("");
  };

  return (
    <div 
      id="snn-training-matrix" 
      className="bg-[#050510]/40 border border-white/10 p-6 rounded-none flex flex-col gap-6 shadow-2xl animate-fade-in"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="p-2.5 bg-[#FF007F]/10 text-[#FF007F] border border-[#FF007F]/20">
            <Brain className="w-5 h-5 animate-pulse" />
          </span>
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-2">
              SNN CLASS-LEARNER MATRIX
            </h3>
            <p className="text-[10px] font-mono text-[#FF007F] uppercase tracking-widest font-black leading-none mt-1">
              ADAPTIVE SELF-LEARNING & OBJECT IDENTIFICATION ENGINE
            </p>
          </div>
        </div>

        {/* Learning Status indicator */}
        <span className={`px-2.5 py-1 rounded-none text-[8px] font-black uppercase tracking-widest border ${
          selfLearningActive
            ? "text-[#00E0FF] border-[#00E0FF]/40 bg-[#00E0FF]/10 animate-pulse"
            : "text-white/40 border-white/10 bg-white/[0.02]"
        }`}>
          {selfLearningActive ? "COGNITIVE_LEARN_ONLINE" : "STATIC_CLASSIFICATION"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sub-col 1: Hyperparameter Controls & Weights alignment */}
        <div className="flex flex-col gap-4">
          <span className="text-[10px] uppercase font-bold text-white/50 tracking-wider">
            ⚙️ MODEL WEIGHTS & PARAMS
          </span>

          {/* Hyper controls */}
          <div className="grid grid-cols-2 gap-3 text-[10px] font-mono">
            <div className="p-2 bg-white/[0.01] border border-white/5">
              <span className="text-white/40 uppercase text-[8px] block font-black">learning_rate</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-bold text-white">{learningRate}</span>
                <input 
                  type="range" 
                  min="0.01" 
                  max="0.2" 
                  step="0.01"
                  value={learningRate}
                  onChange={(e) => setLearningRate(Number(e.target.value))}
                  className="w-16 h-1 bg-white/10 rounded-none appearance-none cursor-pointer accent-[#FF007F]"
                />
              </div>
            </div>

            <div className="p-2 bg-white/[0.01] border border-white/5">
              <span className="text-white/40 uppercase text-[8px] block font-black">optimizer_opt</span>
              <select 
                value={optimizer}
                onChange={(e) => setOptimizer(e.target.value)}
                className="bg-black border border-white/15 text-white text-[9px] font-bold px-1 py-0.5 mt-1 rounded-none h-6 w-full"
              >
                <option value="SNN_Adam">SNN_Adam</option>
                <option value="SGD_Stoch">SGD_Stoch</option>
                <option value="STDP_Pulse">STDP_Hebbian</option>
              </select>
            </div>
          </div>

          {/* Core Metrics gauges */}
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-white/5 border border-white/10 p-3 rounded-none relative">
              <span className="text-[8px] font-mono uppercase text-white/40 block font-black">EPOCHS COMPLETED</span>
              <span className="text-2xl font-black font-sans text-white/90 block mt-1">{epochsCompleted}</span>
            </div>
            <div className="bg-[#FF007F]/5 border border-[#FF007F]/20 p-3 rounded-none relative">
              <span className="text-[8px] font-mono uppercase text-[#FF007F] block font-black flex items-center justify-center gap-1">
                <TrendingDown className="w-3 h-3 text-[#FF007F]" /> CONVERGENCE LOSS
              </span>
              <span className="text-2xl font-black font-sans text-white/90 block mt-1">{globalLoss}</span>
            </div>
          </div>

          {/* Interactive Weight Matrix display */}
          <div className="flex flex-col gap-1.5 p-3.5 bg-black border border-white/5 font-mono text-[9px]">
            <span className="text-[8px] uppercase tracking-widest text-[#00E0FF] font-black pb-1 border-b border-white/5">
              SYNAPTIC WEIGHT MATRIX (W_ij)
            </span>
            <div className="grid grid-cols-3 gap-1 text-center font-bold mt-2">
              {synapticWeights.map((w, i) => (
                <div 
                  key={i} 
                  className="p-1.5 border border-white/10 transition-colors duration-300"
                  style={{
                    backgroundColor: w > 0 ? `rgba(0, 224, 255, ${Math.abs(w) * 0.15})` : `rgba(255, 0, 127, ${Math.abs(w) * 0.15})`
                  }}
                >
                  <span className={w > 0 ? "text-[#00E0FF]" : "text-[#FF007F]"}>
                    {w > 0 ? `+${w}` : w}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button 
            disabled={isTraining}
            onClick={handleTrainEpoch}
            className="w-full py-3 bg-[#FF007F] hover:bg-[#dd006d] transition-all text-white font-sans text-xs uppercase tracking-widest font-black italic flex items-center justify-center gap-2 rounded-none cursor-pointer disabled:opacity-50"
          >
            <Dumbbell className="w-4 h-4" /> {isTraining ? "COMPUTING EPOCH GRADS..." : "FORCE BACKPROP EPOCH"}
          </button>
        </div>

        {/* Sub-col 2: Form to register custom target and physical objects */}
        <div className="flex flex-col gap-4 border-t lg:border-t-0 lg:border-r lg:border-l border-white/10 lg:px-6">
          <span className="text-[10px] uppercase font-bold text-[#00E0FF] tracking-wider flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#00E0FF]" /> ADD & CLASSIFY HIGH-FIDELITY SIGNALS
          </span>

          <form onSubmit={handleSubmitTarget} className="flex flex-col gap-3 font-mono text-xs">
            {/* Target name */}
            <div className="flex flex-col gap-1">
              <label className="text-[8px] text-white/50 uppercase font-black">Target Identity Name</label>
              <input 
                type="text"
                placeholder="e.g. Robot Vacuum, DeliverDrone..."
                value={targetName}
                onChange={(e) => setTargetName(e.target.value)}
                className="bg-black/80 border border-white/15 px-3 py-2 text-white text-[11px] font-sans font-bold select-text focus:outline-none focus:border-[#00E0FF] rounded-none h-9"
              />
            </div>

            {/* Target Type choice */}
            <div className="flex flex-col gap-1">
              <label className="text-[8px] text-white/50 uppercase font-black">Target Classification Type</label>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                {(["human", "drone", "vacuum", "obstacle"] as const).map((type) => (
                  <button 
                    key={type}
                    type="button"
                    onClick={() => setTargetType(type)}
                    className={`p-1.5 border text-center uppercase font-black transition-all cursor-pointer ${
                      targetType === type 
                        ? "bg-[#00E0FF] text-black border-[#00E0FF]" 
                        : "bg-transparent text-white/60 border-white/10 hover:border-white/20"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Color selection & Channel mapping parameters */}
            <div className="grid grid-cols-2 gap-2 mt-1">
              <div className="flex flex-col gap-1">
                <label className="text-[8px] text-white/50 uppercase font-black">Signal Color Theme</label>
                <div className="flex gap-1">
                  {["#FF007F", "#00E0FF", "#A855F7", "#10B981", "#EAB308"].map(c => (
                    <button 
                      key={c}
                      type="button"
                      onClick={() => setTargetColor(c)}
                      className={`h-5 w-5 rounded-none border-2 transition-all cursor-pointer ${
                        targetColor === c ? "border-white scale-110" : "border-transparent opacity-80"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[8px] text-white/50 uppercase font-black">Hopping Channel</label>
                <select 
                  value={targetChannel}
                  onChange={(e) => setTargetChannel(Number(e.target.value))}
                  className="bg-black border border-white/15 text-white text-[10px] font-bold px-2 py-1 rounded-none h-6 w-full"
                >
                  <option value={1}>Ch 1 (2.4/5G)</option>
                  <option value={6}>Ch 6 (5G Coherent)</option>
                  <option value={11}>Ch 11 (2.4G)</option>
                </select>
              </div>
            </div>

            {/* Submit button */}
            <button 
              type="submit"
              className="mt-3 py-3 w-full bg-white hover:bg-zinc-100 text-black text-xs font-sans font-black uppercase tracking-widest italic flex items-center justify-center gap-1.5 transition-all cursor-pointer rounded-none"
            >
              <Boxes className="w-4 h-4 text-black" /> REMAP & CLASSIFY SIGNAL
            </button>
          </form>
        </div>

        {/* Sub-col 3: Auto Self-Learning dashboard feeds */}
        <div className="flex flex-col gap-4">
          
          {/* Autonomous active controller */}
          <div className="flex items-center justify-between p-3.5 bg-white/5 border border-white/10">
            <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase tracking-widest text-white leading-none">
                🧠 AUTONOMOUS SELF-LEARNING
              </span>
              <span className="text-[8px] text-white/40 uppercase font-bold tracking-tight mt-1 leading-none">
                ONLINE REINFORCEMENT
              </span>
            </div>
            
            {/* Slide switch */}
            <button 
              onClick={() => onToggleSelfLearning(!selfLearningActive)}
              className={`w-12 h-6 px-1 flex items-center transition-all cursor-pointer rounded-none relative border ${
                selfLearningActive 
                  ? "bg-[#00E0FF]/25 border-[#00E0FF] justify-end" 
                  : "bg-transparent border-white/20 justify-start"
              }`}
            >
              <div className={`h-4 w-4 bg-white transition-all ${selfLearningActive ? "shadow-[0_0_8px_#00E0FF]" : ""}`} />
            </button>
          </div>

          {/* Training Loss History Graph */}
          <div className="bg-black border border-white/10 h-32 relative">
            <canvas 
              ref={lossCanvasRef} 
              width={260} 
              height={128} 
              className="h-full w-full block" 
            />
          </div>

          {/* SNN Active Live Logs Terminology Ticker */}
          <div className="flex flex-col gap-1 flex-grow">
            <span className="text-[8px] text-white/40 uppercase font-black tracking-widest">
              🔴 SNN NEURON_LOG TAPE_STREAM
            </span>
            <div className="h-28 bg-black/80 border border-white/5 p-2 rounded-none overflow-y-auto flex flex-col font-mono text-[9px] gap-1 leading-relaxed select-text">
              {trainingLogs.map((log, index) => (
                <div key={index} className="text-white/60 truncate border-b border-white/[0.02] pb-0.5" title={log}>
                  {log}
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
