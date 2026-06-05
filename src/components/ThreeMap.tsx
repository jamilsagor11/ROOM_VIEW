import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Player, SensingNode, CsiSample } from "../types";
import { Shield, Radio, Activity, HelpCircle, Layers } from "lucide-react";

interface BuildingZone {
  id: string;
  name: string;
  label: string;
  color: string;
  x: number;
  z: number;
  radius: number;
  icon: string;
  description: string;
}

const BUILDING_ZONES: BuildingZone[] = [
  {
    id: "zone_lounge",
    name: "Lounge & Reception",
    label: "LOUNGE ZONE [L1]",
    color: "#FF007F", // Hot Pink
    x: 3,
    z: -3,
    radius: 3.5,
    icon: "🛋️",
    description: "Sofa seating for relaxed spatial presence monitoring"
  },
  {
    id: "zone_workstation",
    name: "Dev Workstation",
    label: "DEV STATION [D1]",
    color: "#00E0FF", // Electric Cyan
    x: -4,
    z: -1,
    radius: 3.2,
    icon: "💻",
    description: "High-integrity multi-gigabit workstation analysis"
  },
  {
    id: "zone_med",
    name: "Biometric Recovery Bay",
    label: "RECOVERY BAY [B1]",
    color: "#A855F7", // Purple
    x: -5,
    z: 5,
    radius: 3.5,
    icon: "🛌",
    description: "Medical-grade sleep and posture vital mapping"
  },
  {
    id: "zone_botany",
    name: "Botanical Greenhouse",
    label: "BOTANY CORNER [P1]",
    color: "#10B981", // Emerald Green
    x: 6,
    z: -6,
    radius: 2.8,
    icon: "🌿",
    description: "Foliar multipath buffering & biological filtration"
  },
  {
    id: "zone_foyer",
    name: "Entry Foyer & Lobby",
    label: "MAIN FOYER [F1]",
    color: "#EAB308", // Yellow
    x: 0,
    z: 3,
    radius: 3.8,
    icon: "🚪",
    description: "Multi-gated access control gateway"
  }
];

interface ThreeMapProps {
  players: Player[];
  localPlayerId: string | null;
  nodes: SensingNode[];
  csiSample: CsiSample | null;
  onMove: (x: number, z: number, angle: number) => void;
  privacyMode: boolean;
  isFullscreen?: boolean;
}

export const ThreeMap: React.FC<ThreeMapProps> = ({
  players,
  localPlayerId,
  nodes,
  csiSample,
  onMove,
  privacyMode,
  isFullscreen = false
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredObject, setHoveredObject] = useState<string | null>(null);
  const [controlsInfo, setControlsInfo] = useState(true);

  // Keep references for key objects to animate them smoothly
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const playerMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const nodeMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const trackedBeamsRef = useRef<Map<string, THREE.Line>>(new Map());

  // Track keypresses for local movement
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Mouse interaction state for manual orbit-rotation
  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const cameraRotation = useRef({ phi: Math.PI / 4, theta: Math.PI / 4, radius: 15 });

  // Initialize Three.js Scene
  useEffect(() => {
    if (!mountRef.current) return;

    // 1. Setup Scene and Background
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#050505");
    scene.fog = new THREE.FogExp2("#050505", 0.04);
    sceneRef.current = scene;

    // 2. Setup Camera
    const width = mountRef.current.clientWidth || 600;
    const height = mountRef.current.clientHeight || 400;
    const camera = new THREE.PerspectiveCamera(
      45,
      width / height,
      0.1,
      100
    );
    cameraRef.current = camera;
    updateCameraPosition();

    // 3. Setup WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Lights
    const ambientLight = new THREE.AmbientLight("#15151a", 0.8);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight("#00E0FF", 1.5);
    dirLight.position.set(15, 20, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight("#FF007F", 0.8);
    rimLight.position.set(-15, 10, -15);
    scene.add(rimLight);

    // 5. Floor blueprint & holographic grids with neon look
    const gridHelper = new THREE.GridHelper(30, 30, "#00E0FF", "rgba(255, 255, 255, 0.06)");
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);
    gridHelperRef.current = gridHelper;

    const floorGeo = new THREE.PlaneGeometry(30, 30);
    const floorMat = new THREE.MeshPhongMaterial({
      color: "#050505",
      shininess: 20,
      specular: "#00E0FF"
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    // 5.5 Render high-tech neon floor grids and anchors for building zones
    BUILDING_ZONES.forEach(zone => {
      // Outer holographic ring
      const ringGeo = new THREE.RingGeometry(zone.radius - 0.05, zone.radius, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: zone.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.3
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(zone.x, 0.015, zone.z);
      scene.add(ring);

      // Semi-transparent colored floor coverage pad
      const circleGeo = new THREE.CircleGeometry(zone.radius - 0.05, 32);
      const circleMat = new THREE.MeshBasicMaterial({
        color: zone.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.03
      });
      const circle = new THREE.Mesh(circleGeo, circleMat);
      circle.rotation.x = -Math.PI / 2;
      circle.position.set(zone.x, 0.01, zone.z);
      scene.add(circle);

      // Holographic bobbing crystal shape / anchor at zone center
      const markerGeo = new THREE.ConeGeometry(0.12, 0.35, 4);
      const markerMat = new THREE.MeshPhongMaterial({
        color: zone.color,
        transparent: true,
        opacity: 0.85,
        shininess: 90
      });
      const markerMesh = new THREE.Mesh(markerGeo, markerMat);
      markerMesh.name = `anchor_${zone.id}`;
      markerMesh.position.set(zone.x, 0.45, zone.z);
      scene.add(markerMesh);

      // Support line
      const stalkGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4);
      const stalkMat = new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.15 });
      const stalkMesh = new THREE.Mesh(stalkGeo, stalkMat);
      stalkMesh.position.set(zone.x, 0.22, zone.z);
      scene.add(stalkMesh);
    });

    // 6. Build the 3D Room layout / Tech lab Furniture
    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);

    // Sofa Mesh
    const sofaMain = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.6, 1.2),
      new THREE.MeshPhongMaterial({ color: "#1e1b4b" })
    );
    sofaMain.position.set(3, 0.3, -3);
    sofaMain.castShadow = true;
    sofaMain.receiveShadow = true;
    objectsGroup.add(sofaMain);

    const sofaBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.8, 0.3),
      new THREE.MeshPhongMaterial({ color: "#11102f" })
    );
    sofaBack.position.set(3, 0.7, -3.45);
    sofaBack.castShadow = true;
    objectsGroup.add(sofaBack);

    // Tech Desk table
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.1, 1.2),
      new THREE.MeshPhongMaterial({ color: "#18181b" })
    );
    deskTop.position.set(-4, 0.8, -1);
    deskTop.castShadow = true;
    objectsGroup.add(deskTop);

    const deskLegL = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.8, 1.2),
      new THREE.MeshPhongMaterial({ color: "#27272a" })
    );
    deskLegL.position.set(-5.15, 0.4, -1);
    deskLegL.castShadow = true;
    objectsGroup.add(deskLegL);

    const deskLegR = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.8, 1.2),
      new THREE.MeshPhongMaterial({ color: "#27272a" })
    );
    deskLegR.position.set(-2.85, 0.4, -1);
    deskLegR.castShadow = true;
    objectsGroup.add(deskLegR);

    // Tech Screen / monitor
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.6, 0.05),
      new THREE.MeshBasicMaterial({ color: "#000000" })
    );
    monitor.position.set(-4, 1.2, -1);
    objectsGroup.add(monitor);

    const monitorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.55),
      new THREE.MeshBasicMaterial({ color: "#4f46e5", side: THREE.DoubleSide })
    );
    monitorScreen.position.set(-4, 1.2, -0.97);
    objectsGroup.add(monitorScreen);

    // Bed Mesh
    const bedFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.4, 3.8),
      new THREE.MeshPhongMaterial({ color: "#2d1b4e" })
    );
    bedFrame.position.set(-5, 0.2, 5);
    bedFrame.castShadow = true;
    objectsGroup.add(bedFrame);

    const bedSheets = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.1, 3.0),
      new THREE.MeshPhongMaterial({ color: "#312e81" })
    );
    bedSheets.position.set(-5, 0.45, 4.6);
    objectsGroup.add(bedSheets);

    const bedPillow = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.15, 0.7),
      new THREE.MeshPhongMaterial({ color: "#e0e7ff" })
    );
    bedPillow.position.set(-5, 0.5, 6.4);
    objectsGroup.add(bedPillow);

    // Lab potted plant
    const plantPotGeo = new THREE.CylinderGeometry(0.3, 0.2, 0.5, 8);
    const plantPotMat = new THREE.MeshPhongMaterial({ color: "#3f3f46" });
    const plantPot = new THREE.Mesh(plantPotGeo, plantPotMat);
    plantPot.position.set(6, 0.25, -6);
    objectsGroup.add(plantPot);

    const leavesGeo = new THREE.SphereGeometry(0.4, 6, 6);
    const leavesMat = new THREE.MeshPhongMaterial({ color: "#047857" });
    const leavesMesh = new THREE.Mesh(leavesGeo, leavesMat);
    leavesMesh.position.set(6, 0.6, -6);
    objectsGroup.add(leavesMesh);

    // Drag-rotation Event Listeners
    const handleMouseDown = (e: MouseEvent) => {
      isDragging.current = true;
      previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const deltaX = e.clientX - previousMousePosition.current.x;
      const deltaY = e.clientY - previousMousePosition.current.y;

      cameraRotation.current.theta -= deltaX * 0.007;
      cameraRotation.current.phi = Math.max(
        0.1,
        Math.min(Math.PI / 2 - 0.05, cameraRotation.current.phi + deltaY * 0.007)
      );

      previousMousePosition.current = { x: e.clientX, y: e.clientY };
      updateCameraPosition();
    };

    const handleMouseUp = () => {
      isDragging.current = false;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraRotation.current.radius = Math.max(
        5,
        Math.min(30, cameraRotation.current.radius + e.deltaY * 0.01)
      );
      updateCameraPosition();
    };

    // Keyboard handlers
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    const element = mountRef.current;
    element.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    element.addEventListener("wheel", handleWheel);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Animation frames loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const delta = clock.getDelta();

      // Process local keyboard movements
      handleKeyboardMove(delta);

      // Rotate nodes antennas gently
      nodeMeshesRef.current.forEach((group) => {
        const rotatingDish = group.getObjectByName("antenna_dish");
        if (rotatingDish) {
          rotatingDish.rotation.y += delta * 0.4;
        }
      });

      // Gently spin rotor plates for any active hover drones
      playerMeshesRef.current.forEach((group) => {
        for (let idx = 1; idx <= 4; idx++) {
          const rotor = group.getObjectByName(`rotor_${idx}`);
          if (rotor) {
            rotor.rotation.y += delta * 18;
          }
        }
      });

      // Gently rotate and bob building zone core crystals
      const time = clock.getElapsedTime();
      BUILDING_ZONES.forEach(zone => {
        const marker = scene.getObjectByName(`anchor_${zone.id}`);
        if (marker) {
          marker.rotation.y += delta * 1.5;
          marker.position.y = 0.45 + Math.sin(time * 3 + zone.x) * 0.05;
        }
      });

      // Update spatial tracking beams using CSI signals to localize multiple people
      const beams = trackedBeamsRef.current;
      const targetConnections = [
        { nodeId: "node_1", targetId: "sensed_alpha", color: "#00E0FF" },
        { nodeId: "node_2", targetId: "sensed_beta", color: "#FF007F" },
        { nodeId: "node_3", targetId: "sensed_gamma", color: "#10b981" }
      ];

      targetConnections.forEach(({ nodeId, targetId, color }) => {
        const nodeObj = nodes.find(n => n.id === nodeId);
        const playerObj = players.find(p => p.id === targetId);
        
        const key = `${nodeId}_${targetId}`;
        let line = beams.get(key);

        const shouldShowBeam = nodeObj && nodeObj.status === "active" && playerObj && playerObj.activity !== "falling";

        if (shouldShowBeam) {
          const playerGroup = playerMeshesRef.current.get(targetId);

          if (playerGroup) {
            const pStart = new THREE.Vector3(nodeObj.x, nodeObj.y + 0.25, nodeObj.z);
            const pEnd = playerGroup.position.clone();
            pEnd.y += 0.55; // Core torso center

            if (!line) {
              const geometry = new THREE.BufferGeometry().setFromPoints([pStart, pEnd]);
              const material = new THREE.LineDashedMaterial({
                color: new THREE.Color(color),
                dashSize: 0.3,
                gapSize: 0.15,
                transparent: true,
                opacity: 0.45
              });
              line = new THREE.Line(geometry, material);
              line.computeLineDistances();
              scene.add(line);
              beams.set(key, line);
            } else {
              const positions = new Float32Array([
                pStart.x, pStart.y, pStart.z,
                pEnd.x, pEnd.y, pEnd.z
              ]);
              line.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
              line.geometry.attributes.position.needsUpdate = true;
              line.computeLineDistances();
            }
          }
        } else {
          if (line) {
            scene.remove(line);
            line.geometry.dispose();
            if (Array.isArray(line.material)) {
              line.material.forEach(m => m.dispose());
            } else {
              line.material.dispose();
            }
            beams.delete(key);
          }
        }
      });

      // Render loop
      renderer.render(scene, camera);
    };

    animate();

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const width = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;
      cameraRef.current.aspect = width / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(width, height);
    });
    resizeObserver.observe(mountRef.current);

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animationFrameId);
      element.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      element.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      
      // Clean up tracked line beams
      trackedBeamsRef.current.forEach((line) => {
        scene.remove(line);
        line.geometry.dispose();
        if (Array.isArray(line.material)) {
          line.material.forEach(m => m.dispose());
        } else {
          line.material.dispose();
        }
      });
      trackedBeamsRef.current.clear();

      // Dispose and remove WebGL renderer safely to prevent DOMExceptions & memory leaks
      renderer.dispose();
      if (renderer.domElement && element && element.contains(renderer.domElement)) {
        element.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update Camera View Matrix
  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { phi, theta, radius } = cameraRotation.current;
    const x = radius * Math.sin(phi) * Math.sin(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.cos(theta);
    cameraRef.current.position.set(x, y, z);
    cameraRef.current.lookAt(0, 0, 0);
  };

  // Keyboard movement dispatch loops
  const handleKeyboardMove = (delta: number) => {
    const localPlayer = players.find(p => p.id === localPlayerId);
    if (!localPlayer || localPlayer.activity === "falling" || localPlayer.activity === "fallen") return;

    let moveX = 0;
    let moveZ = 0;
    const speed = 4.5; // units per second

    if (keysPressed.current["w"] || keysPressed.current["arrowup"]) moveZ -= 1;
    if (keysPressed.current["s"] || keysPressed.current["arrowdown"]) moveZ += 1;
    if (keysPressed.current["a"] || keysPressed.current["arrowleft"]) moveX -= 1;
    if (keysPressed.current["d"] || keysPressed.current["arrowright"]) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      // Normalize vector
      const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
      const dx = (moveX / length) * speed * delta;
      const dz = (moveZ / length) * speed * delta;

      // Bound player inside 3D room perimeter (-14 to 14)
      const targetX = Math.max(-14, Math.min(14, localPlayer.x + dx));
      const targetZ = Math.max(-14, Math.min(14, localPlayer.z + dz));
      const targetAngle = Math.atan2(dx, dz);

      onMove(targetX, targetZ, targetAngle);
    }
  };

  // Sync real-time Player Avatars with incoming state transitions
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const currentMeshes = playerMeshesRef.current;

    // Remove stale players
    currentMeshes.forEach((group, id) => {
      if (!players.some(p => p.id === id)) {
        scene.remove(group);
        currentMeshes.delete(id);
      }
    });

    // Add or update active players
    players.forEach((player) => {
      let group = currentMeshes.get(player.id);
      const isSensedTarget = player.id.startsWith("sensed_");

      // Create new Group if first rendering
      if (!group) {
        group = new THREE.Group();
        scene.add(group);
        currentMeshes.set(player.id, group);

        const baseColor = privacyMode ? "#4b5563" : player.color;

        if (player.isObject && player.objectType === "drone") {
          // --- Flying Hover Drone geometry ---
          // Center core pod
          const coreGeo = new THREE.SphereGeometry(0.25, 12, 12);
          const coreMat = new THREE.MeshPhongMaterial({ color: baseColor, shininess: 80 });
          const coreMesh = new THREE.Mesh(coreGeo, coreMat);
          coreMesh.position.y = 0.8;
          coreMesh.castShadow = true;
          group.add(coreMesh);

          // Diagonal support arms (4 arms)
          const armGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6);
          armGeo.rotateZ(Math.PI / 4.5);
          const armMat = new THREE.MeshPhongMaterial({ color: "#27272a" });

          const armOffsets = [
            { x: 0.25, z: 0.25, angle: 0 },
            { x: -0.25, z: 0.25, angle: Math.PI / 2 },
            { x: -0.25, z: -0.25, angle: Math.PI },
            { x: 0.25, z: -0.25, angle: -Math.PI / 2 }
          ];

          armOffsets.forEach((offset, idx) => {
            const arm = new THREE.Mesh(armGeo, armMat);
            arm.position.set(offset.x, 0.8, offset.z);
            arm.rotation.y = offset.angle;
            group.add(arm);

            // Rotor blade spinning plate
            const rotorGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.01, 8);
            const rotorMat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.6, wireframe: true });
            const rotor = new THREE.Mesh(rotorGeo, rotorMat);
            rotor.name = `rotor_${idx + 1}`;
            rotor.position.set(offset.x * 1.5, 0.85, offset.z * 1.5);
            group.add(rotor);
          });

          // Head / camera eye lens
          const lensGeo = new THREE.SphereGeometry(0.08, 8, 8);
          const lensMat = new THREE.MeshBasicMaterial({ color: "#00E0FF" });
          const lens = new THREE.Mesh(lensGeo, lensMat);
          lens.position.set(0, 0.72, 0.22);
          group.add(lens);

        } else if (player.isObject && player.objectType === "vacuum") {
          // --- Ground Disc Vacuum cleaner geometry ---
          // Main chassis disk
          const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16);
          const discMat = new THREE.MeshPhongMaterial({ color: baseColor, shininess: 40 });
          const discMesh = new THREE.Mesh(discGeo, discMat);
          discMesh.position.y = 0.08;
          discMesh.castShadow = true;
          group.add(discMesh);

          // Proximity laser bumper line
          const bumperGeo = new THREE.BoxGeometry(0.32, 0.05, 0.1);
          const bumperMat = new THREE.MeshBasicMaterial({ color: "#FF007F" });
          const bumper = new THREE.Mesh(bumperGeo, bumperMat);
          bumper.position.set(0, 0.08, 0.38);
          group.add(bumper);

        } else if (player.isObject && player.objectType === "obstacle") {
          // --- Tall structural obstacle block ---
          const boxGeo = new THREE.BoxGeometry(0.7, 1.4, 0.7);
          const boxMat = new THREE.MeshPhongMaterial({
            color: baseColor,
            transparent: true,
            opacity: 0.4,
            wireframe: true
          });
          const boxMesh = new THREE.Mesh(boxGeo, boxMat);
          boxMesh.position.y = 0.7;
          boxMesh.castShadow = true;
          group.add(boxMesh);

          // Glowing internal indicator
          const coreGeo = new THREE.BoxGeometry(0.2, 0.8, 0.2);
          const coreMat = new THREE.MeshBasicMaterial({ color: baseColor });
          const core = new THREE.Mesh(coreGeo, coreMat);
          core.position.y = 0.7;
          group.add(core);

        } else {
          // --- Standard human humanoid capsule ---
          // Core capsule torso
          const bodyGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.1, 10);
          const bodyMat = isSensedTarget
            ? new THREE.MeshPhongMaterial({
                color: baseColor,
                transparent: true,
                opacity: 0.35,
                wireframe: true,
                shininess: 50
              })
            : new THREE.MeshPhongMaterial({ color: baseColor, shininess: 30 });
          const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
          bodyMesh.position.y = 0.55;
          bodyMesh.castShadow = true;
          group.add(bodyMesh);

          // Tech visor / face helper representing directional sight
          const visorGeo = new THREE.BoxGeometry(0.35, 0.12, 0.25);
          const visorMat = new THREE.MeshBasicMaterial({ 
            color: isSensedTarget ? baseColor : (player.id === localPlayerId ? "#00E0FF" : "#FF007F") 
          });
          const visor = new THREE.Mesh(visorGeo, visorMat);
          visor.position.set(0, 1.1, 0.2);
          visor.name = "visor";
          group.add(visor);

          // Head sphere
          const headGeo = new THREE.SphereGeometry(0.28, 10, 10);
          const headMat = isSensedTarget
            ? new THREE.MeshPhongMaterial({
                color: baseColor,
                transparent: true,
                opacity: 0.5,
                wireframe: true
              })
            : new THREE.MeshPhongMaterial({ color: "#e2e8f0" });
          const headMesh = new THREE.Mesh(headGeo, headMat);
          headMesh.position.y = 1.1;
          group.add(headMesh);
        }

        // Ring pulse marker for localized presence at floor level
        const ringGeo = new THREE.RingGeometry(0.4, 0.45, 16);
        const ringMat = new THREE.MeshBasicMaterial({ color: baseColor, side: THREE.DoubleSide, opacity: 0.8, transparent: true });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.01;
        group.add(ring);
      }

      // Smoothly interpolate position (lerp) otherwise snap if too far
      // Let hover drones have custom flying bobbing on the float axis
      const floatOffset = player.objectType === "drone" ? 0.35 + Math.sin(Date.now() / 250) * 0.12 : 0;
      const targetPos = new THREE.Vector3(player.x, floatOffset, player.z);
      const currentPos = group.position;
      
      if (currentPos.distanceTo(targetPos) > 4) {
        group.position.copy(targetPos);
      } else {
        group.position.lerp(targetPos, 0.25);
      }

      // Smoothly rotate heading angle
      const targetRotation = player.angle || 0;
      let diff = targetRotation - group.rotation.y;
      // Normalize angle difference to -PI to PI
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      group.rotation.y += diff * 0.3;

      // Dynamic Fall Orientation Animations
      const isFailing = player.activity === "falling" || player.activity === "fallen";
      const targetTilt = isFailing ? Math.PI / 2 : 0;
      const speed = 0.25;

      // Animate fall pivot (tilt over on side axis)
      const childBody = group.children[0];
      const childHead = group.children[2];
      const childVisor = group.getObjectByName("visor");

      if (isFailing) {
        group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, -Math.PI / 2, speed);
        group.position.y = THREE.MathUtils.lerp(group.position.y, 0.25, speed);
      } else {
        group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, 0, speed);
        group.position.y = THREE.MathUtils.lerp(group.position.y, 0, speed);
      }
    });
  }, [players, privacyMode, localPlayerId]);

  // Sync virtual WiFi routers list with live state
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const currentNodes = nodeMeshesRef.current;

    // Clear stale nodes
    currentNodes.forEach((mesh, id) => {
      if (!nodes.some(n => n.id === id)) {
        scene.remove(mesh);
        currentNodes.delete(id);
      }
    });

    // Draw active router nodes
    nodes.forEach((node) => {
      let group = currentNodes.get(node.id);

      if (!group) {
        group = new THREE.Group();
        group.position.set(node.x, node.y, node.z);
        scene.add(group);
        currentNodes.set(node.id, group);

        // Core base stand
        const baseGeo = new THREE.CylinderGeometry(0.12, 0.2, 0.8, 8);
        const baseMat = new THREE.MeshPhongMaterial({ color: "#27272a" });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = -0.4;
        group.add(base);

        // Sphere joint
        const jointGeo = new THREE.SphereGeometry(0.15, 8, 8);
        const jointMat = new THREE.MeshPhongMaterial({ color: "#3f3f46" });
        const joint = new THREE.Mesh(jointGeo, jointMat);
        joint.position.y = 0.05;
        group.add(joint);

        // Grid-mesh antenna dish
        const antennaGeo = new THREE.ConeGeometry(0.4, 0.3, 16);
        antennaGeo.rotateX(Math.PI / 2);
        const antennaMat = new THREE.MeshPhongMaterial({
          color: node.id === "node_3" ? "#10b981" : "#4f46e5",
          wireframe: true,
          transparent: true,
          opacity: 0.8
        });
        const antenna = new THREE.Mesh(antennaGeo, antennaMat);
        antenna.name = "antenna_dish";
        antenna.position.set(0, 0.25, 0.1);
        group.add(antenna);

        // Active indicator led
        const ledGeo = new THREE.SphereGeometry(0.06, 6, 6);
        const ledMat = new THREE.MeshBasicMaterial({ color: "#22c55e" });
        const led = new THREE.Mesh(ledGeo, ledMat);
        led.name = "status_led";
        led.position.set(0, 0.45, 0);
        group.add(led);
      }

      // Update LED status light based on active profile states
      const led = group.getObjectByName("status_led") as THREE.Mesh;
      if (led) {
        const material = led.material as THREE.MeshBasicMaterial;
        if (node.status === "active") {
          material.color.setHex(0x22c55e); // Green
        } else if (node.status === "calibrating") {
          // Pulse yellow led
          const pulse = (Math.sin(Date.now() * 0.008) + 1) / 2;
          material.color.setRGB(0.9, 0.7 * pulse, 0.1);
        } else {
          material.color.setHex(0xef4444); // Red offline
        }
      }
    });
  }, [nodes]);

  // Handle WiFi Radar wave expanding sphere triggers on live sensor:tick events
  useEffect(() => {
    if (!csiSample || !sceneRef.current) return;

    const scene = sceneRef.current;
    
    // Create expanding ripple waves originating from each active node position
    nodes.forEach((node) => {
      if (node.status !== "active") return;

      const rippleGeo = new THREE.RingGeometry(0.1, 0.2, 32);
      const rippleMat = new THREE.MeshBasicMaterial({
        color: node.id === "node_1" ? "#6366f1" : "#a855f7",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6
      });

      const ripple = new THREE.Mesh(rippleGeo, rippleMat);
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(node.x, 0.02, node.z);
      scene.add(ripple);

      // Animate expansion and fadeout
      const start = Date.now();
      const duration = 900; // ms

      const animateWave = () => {
        const elapsed = Date.now() - start;
        const pct = elapsed / duration;

        if (pct >= 1) {
          scene.remove(ripple);
          rippleGeo.dispose();
          rippleMat.dispose();
        } else {
          const currentRadius = pct * node.range;
          ripple.scale.set(currentRadius * 5, currentRadius * 5, 1);
          rippleMat.opacity = (1 - pct) * 0.55;
          requestAnimationFrame(animateWave);
        }
      };

      animateWave();
    });
  }, [csiSample, nodes]);

  return (
    <div className={`relative w-full rounded-none bg-[#050510]/30 border border-white/10 overflow-hidden shadow-2xl group flex flex-col md:flex-row ${
      isFullscreen ? "h-full flex-grow min-h-0" : "min-h-[520px] md:h-[520px]"
    }`}>
      
      {/* Left side: 3D Viewport on standard wide screen */}
      <div className="relative flex-grow h-[360px] md:h-full flex flex-col border-b md:border-b-0 md:border-r border-white/10 overflow-hidden">
        {/* 3D Viewport mount point */}
        <div 
          id="presence-map-viewport"
          ref={mountRef} 
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        {/* Floating 3D Room Badges */}
        <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none z-10">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-black border border-[#00E0FF]/30 text-[10px] text-white font-mono tracking-widest uppercase font-black">
            <Radio className="w-3.5 h-3.5 animate-pulse text-[#00E0FF]" />
            <span>LIVE_CSI_MULTIPATH_GRID</span>
          </div>

          {privacyMode && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-none bg-black border border-red-500/35 text-[9px] text-[#FF007F] font-mono tracking-widest uppercase font-black">
              <Shield className="w-3.5 h-3.5 text-[#FF007F]" />
              <span>ANONYMITY_SHIELD_ACTIVE</span>
            </div>
          )}
        </div>

        {/* Manual Controls Information overlay */}
        {controlsInfo && (
          <div className="absolute bottom-12 right-4 bg-black border border-white/10 p-4 rounded-none text-[10px] text-white/60 max-w-xs backdrop-blur-md flex flex-col gap-2.5 shadow-2xl transition-all z-15 pointer-events-auto">
            <div className="flex items-center justify-between font-black text-white font-mono tracking-wider">
              <span className="flex items-center gap-1.5 text-[#00E0FF] uppercase">
                <HelpCircle className="w-3.5 h-3.5" /> SYSTEM_KEYS
              </span>
              <button 
                onClick={() => setControlsInfo(false)} 
                className="text-white/40 hover:text-white transition-colors uppercase text-[9px] tracking-widest font-black pointer-events-auto cursor-pointer border border-white/10 px-2 py-0.5"
              >
                DISMISS
              </button>
            </div>
            <ul className="space-y-1.5 text-white/50 font-mono text-[9px]">
              <li className="list-none"><span className="text-white font-black">[W, A, S, D]</span> OR <span className="text-white font-black">[ARROWS]</span>: ROTATE_AVATAR</li>
              <li className="list-none"><span className="text-[#00E0FF] font-black">[DRAG_MOUSE]</span>: ORBIT_ROTATION</li>
              <li className="list-none"><span className="text-[#FF007F] font-black">[SCROLL]</span>: CAMERA_Z_ZOOM</li>
            </ul>
          </div>
        )}

        {/* Room Legend Info */}
        <div className="absolute bottom-4 left-4 flex gap-4 pointer-events-none text-[9px] font-mono select-none">
          <span className="flex items-center gap-1.5 text-white/60 bg-black/40 px-2 py-0.5 border border-white/5 font-bold uppercase">
            <span className="w-2 h-2 rounded-none bg-[#00E0FF] block"></span> SENSING_NODE
          </span>
          <span className="flex items-center gap-1.5 text-white/60 bg-black/40 px-2 py-0.5 border border-white/5 font-bold uppercase">
            <span className="w-2 h-2 rounded-none bg-emerald-500 block"></span> CONNECTED_USERS
          </span>
          <span className="flex items-center gap-1.5 text-white/60 bg-black/40 px-2 py-0.5 border border-white/5 font-bold uppercase">
            <span className="w-2 h-2 rounded-none bg-zinc-600 block"></span> OBJECTS
          </span>
        </div>
      </div>

      {/* Right side: Building spatial target localizer and directory report */}
      <div className="w-full md:w-[320px] bg-[#050510]/60 p-4 flex flex-col gap-4 overflow-y-auto max-h-[300px] md:max-h-full font-mono text-xs border-t md:border-t-0 border-white/5">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <span className="text-[10px] uppercase font-black text-[#00E0FF] tracking-widest flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#00E0FF]" /> ZONE DIRECTORY
          </span>
          <span className="text-[8px] bg-white/[0.05] border border-white/10 px-1.5 py-0.5 text-white/40 font-black">
            LOC_V2
          </span>
        </div>

        {/* Render each zone in detail */}
        <div className="flex flex-col gap-3.5">
          {BUILDING_ZONES.map(zone => {
            // Find occupants residing in this zone
            const occupants = players.filter(p => {
              const dx = p.x - zone.x;
              const dz = p.z - zone.z;
              const distance = Math.sqrt(dx * dx + dz * dz);
              return distance <= zone.radius;
            });
            const isActive = occupants.length > 0;

            return (
              <div 
                key={zone.id}
                className={`p-3 border transition-colors flex flex-col gap-2 ${
                  isActive 
                    ? "bg-white/[0.02]" 
                    : "bg-transparent hover:bg-white/[0.01]"
                }`}
                style={{
                  borderColor: isActive ? `${zone.color}45` : "rgba(255, 255, 255, 0.05)"
                }}
              >
                {/* Header row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{zone.icon}</span>
                    <div className="flex flex-col">
                      <span className="font-extrabold text-white text-[11px] leading-tight select-all">
                        {zone.name}
                      </span>
                      <span className="text-[8px] uppercase tracking-wide opacity-40 leading-none mt-0.5 font-bold">
                        {zone.label}
                      </span>
                    </div>
                  </div>

                  {/* Active pulses */}
                  <span 
                    className={`h-2 w-2 rounded-full ${
                      isActive ? "animate-pulse" : "opacity-30"
                    }`}
                    style={{ backgroundColor: zone.color, boxShadow: isActive ? `0 0 8px ${zone.color}` : "none" }}
                  />
                </div>

                {/* Zone short descriptive summary */}
                <p className="text-[9px] text-white/40 leading-normal font-sans">
                  {zone.description}
                </p>

                {/* Map occupant list in zone */}
                <div className="flex flex-wrap gap-1.5 mt-1 pt-1.5 border-t border-white/[0.04]">
                  {isActive ? (
                    occupants.map(player => (
                      <div 
                        key={player.id}
                        className="flex items-center gap-1.5 px-2 py-1 bg-white/[0.03] border border-white/10 text-[9px] font-mono rounded-none"
                      >
                        <span 
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: player.color }}
                        />
                        <span className="font-black text-white truncate max-w-[100px] uppercase">
                          {player.name.replace("Sensed ", "").split(" [")[0]}
                        </span>
                        <span className="text-[8px] text-[#00E0FF] opacity-80 uppercase scale-90 font-black">
                          {player.activity === "falling" ? "DOWN" : "LOCKED"}
                        </span>
                      </div>
                    ))
                  ) : (
                    <span className="text-[9px] uppercase font-bold text-white/20 italic tracking-wider">
                      NO SIGNALS RECOVERED
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Transit Corridor Outside All defined rings */}
          {(() => {
            const transitOccupants = players.filter(p => {
              return !BUILDING_ZONES.some(zone => {
                const dx = p.x - zone.x;
                const dz = p.z - zone.z;
                const distance = Math.sqrt(dx * dx + dz * dz);
                return distance <= zone.radius;
              });
            });

            return (
              <div 
                className={`p-3 border border-white/5 transition-colors flex flex-col gap-2 ${
                  transitOccupants.length > 0 ? "bg-white/[0.01]" : "bg-transparent opacity-40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">🚶</span>
                    <div className="flex flex-col">
                      <span className="font-extrabold text-white text-[11px] leading-tight">
                        Transit Corridors
                      </span>
                      <span className="text-[8px] uppercase tracking-wide opacity-40 leading-none mt-0.5 font-bold">
                        UNCHECKED INTERSPACE [S-CORE]
                      </span>
                    </div>
                  </div>
                  <span className={`h-1.5 w-1.5 rounded-full ${transitOccupants.length > 0 ? "bg-zinc-400 animate-pulse animate-duration-1000" : "bg-zinc-700"}`} />
                </div>

                <div className="flex flex-wrap gap-1.5 mt-1 pt-1.5 border-t border-white/[0.04]">
                  {transitOccupants.length > 0 ? (
                    transitOccupants.map(player => (
                      <div 
                        key={player.id}
                        className="flex items-center gap-1.5 px-2 py-1 bg-white/[0.03] border border-white/10 text-[9px] font-mono rounded-none"
                      >
                        <span 
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: player.color }}
                        />
                        <span className="font-black text-white truncate max-w-[100px] uppercase">
                          {player.name.replace("Sensed ", "").split(" [")[0]}
                        </span>
                        <span className="text-[8px] text-yellow-500 opacity-85 uppercase scale-90 font-black">
                          TRANSIT
                        </span>
                      </div>
                    ))
                  ) : (
                    <span className="text-[9px] uppercase font-bold text-white/15 italic tracking-wider font-mono">
                      ALL ACTIVE OCCUPANTS IDENTIFIED
                    </span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

    </div>
  );
};
