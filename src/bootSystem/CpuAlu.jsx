import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { Calculator, Code, Cpu, Play, RotateCcw, Zap, Layers, ArrowDown } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  isMobileViewport,
  createRenderer,
  disposeRenderer,
  createGlassMaterial,
  observeAnimationLoop,
  disposeScene,
  useNearViewport,
} from './threePerf';

export default function CpuAlu() {
  const canvasHostRef = useRef(null);
  const isNearViewport = useNearViewport(canvasHostRef, '450px 0px');
  const aluController = useRef(null);
  const simTimersRef = useRef([]);
  const simRunIdRef = useRef(0);
  const { theme } = useTheme();

  // === LAB STATE ===
  const [inpA, setInpA] = useState(6);
  const [inpB, setInpB] = useState(3);
  const [selectedOp, setSelectedOp] = useState("ADD");
  const [status, setStatus] = useState("IDLE");
  const [statusColor, setStatusColor] = useState("#06b6d4");
  const [result, setResult] = useState({ dec: "--", bin: "----", carry: "-" });
  const [isComputing, setIsComputing] = useState(false);

  const clearSimTimers = () => {
    simTimersRef.current.forEach((id) => clearTimeout(id));
    simTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      simRunIdRef.current += 1;
      clearSimTimers();
    };
  }, []);

  // === 3D SCENE SETUP ===
  useEffect(() => {
    if (!isNearViewport) return;
    const container = canvasHostRef.current;
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);

    const isMobile = isMobileViewport();
    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 150);

    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    // Desktop keeps side room for overlays; 1024-1499px pulls slightly back; <1024px fills its dedicated canvas
    const fitCameraToContainer = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / h;
      const baseScale = window.innerWidth < 1024 ? 0.78 : (window.innerWidth < 1500 ? 1.15 : 1);
      const minFit = 10.5 / (Math.tan(THREE.MathUtils.degToRad(22.5)) * Math.max(aspect, 0.5) * Math.hypot(17, 22));
      const scale = Math.max(baseScale, minFit);

      camera.aspect = aspect;
      camera.position.set(0, 17 * scale, 22 * scale);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 768 ? 1.5 : 2));
      renderer.setSize(w, h);
    };
    fitCameraToContainer();

    // Root Group centered symmetrically between left and right panels
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, 0, 0);
    scene.add(rootGroup);

    // --- LIGHTING ---
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    const coreLight = new THREE.PointLight(0x00ffff, 0, 12);
    coreLight.position.set(0, 1.5, 0);
    rootGroup.add(coreLight);

    // --- GEOMETRY & MATERIALS ---
    const isDark = theme === 'dark';
    const themeAccentHex = isDark ? 0x8054e8 : 0xff6b00;
    const pcbColor = isDark ? 0x09090d : 0xe2e8f0;
    const gridColor1 = isDark ? 0x8054e8 : 0xff6b00;
    const gridColor2 = isDark ? 0x1b162a : 0xcbd5e1;

    const pcbMaterial = new THREE.MeshStandardMaterial({ 
      color: pcbColor, 
      roughness: 0.8, 
      metalness: 0.2 
    });
    const pinBaseColor = isDark ? 0x334155 : 0x94a3b8;
    const traceMaterial = new THREE.LineBasicMaterial({ 
      color: isDark ? 0x3b2c5c : 0x94a3b8, 
      transparent: true, 
      opacity: 0.6 
    });

    // The Circuit Board
    const board = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 16), pcbMaterial);
    board.position.y = -0.2;
    rootGroup.add(board);

    // Grid lines on PCB
    const grid = new THREE.GridHelper(16, 16, gridColor1, gridColor2);
    grid.position.y = 0.01;
    rootGroup.add(grid);

    // The ALU Core (Classic V-shape schematic symbol)
    const aluShape = new THREE.Shape();
    aluShape.moveTo(-3, 3);
    aluShape.lineTo(-1, 3);
    aluShape.lineTo(0, 1.5);
    aluShape.lineTo(1, 3);
    aluShape.lineTo(3, 3);
    aluShape.lineTo(1.5, -3);
    aluShape.lineTo(-1.5, -3);
    aluShape.lineTo(-3, 3);

    const extrudeSettings = { depth: 0.8, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.1, bevelThickness: 0.1 };
    const aluGeo = new THREE.ExtrudeGeometry(aluShape, extrudeSettings);
    
    const aluMaterial = createGlassMaterial(isMobile, {
      color: themeAccentHex,
      opacity: 0.42,
      desktopOpacity: 0.45,
      roughness: 0.1,
      thickness: 1.2,
      ior: 1.5,
    });
    const aluMesh = new THREE.Mesh(aluGeo, aluMaterial);
    aluMesh.rotation.x = Math.PI / 2; // Lay flat on PCB
    aluMesh.position.set(0, 0.2, 0);
    rootGroup.add(aluMesh);

    // Internal Logic Gates (Small glowing cubes inside the ALU)
    const logicGates = [];
    const gateGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    for(let i = 0; i < 14; i++) {
      const mat = new THREE.MeshStandardMaterial({ 
        color: 0x1e293b, 
        emissive: 0x000000, 
        roughness: 0.2, 
        metalness: 0.8 
      });
      const gate = new THREE.Mesh(gateGeo, mat);
      gate.position.set(
        (Math.random() - 0.5) * 3.6,
        0.4,
        (Math.random() - 0.5) * 3.6
      );
      if (gate.position.z < 0 && Math.abs(gate.position.x) < 1.0) {
        gate.position.x += (gate.position.x < 0 ? -1 : 1);
      }
      rootGroup.add(gate);
      logicGates.push(gate);
    }

    // Setup Pins and Traces
    const inputPinsA = [], inputPinsB = [], outputPins = [];
    const pathsA = [], pathsB = [], pathsOut = [];
    
    const pinGeo = new THREE.BoxGeometry(0.7, 0.35, 1.2);

    function createPin(x, z) {
      const pinMat = new THREE.MeshStandardMaterial({
        color: pinBaseColor,
        metalness: 0.8,
        roughness: 0.3,
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(x, 0.15, z);
      rootGroup.add(pin);
      return pin;
    }

    function createTrace(points) {
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geo, traceMaterial);
      rootGroup.add(line);
      return points;
    }

    // Input A (Top Left: 4 bits)
    for(let i = 0; i < 4; i++) {
      const x = -5.8 + i * 1.1;
      const z = -6.2;
      inputPinsA.push(createPin(x, z));
      pathsA.push(createTrace([
        new THREE.Vector3(x, 0.05, z + 0.6),
        new THREE.Vector3(x, 0.05, z + 2.8),
        new THREE.Vector3(-2.2 + i * 0.35, 0.05, -1.8)
      ]));
    }

    // Input B (Top Right: 4 bits)
    for(let i = 0; i < 4; i++) {
      const x = 2.5 + i * 1.1;
      const z = -6.2;
      inputPinsB.push(createPin(x, z));
      pathsB.push(createTrace([
        new THREE.Vector3(x, 0.05, z + 0.6),
        new THREE.Vector3(x, 0.05, z + 2.8),
        new THREE.Vector3(1.1 + i * 0.35, 0.05, -1.8)
      ]));
    }

    // Output (Bottom: Carry + 4 bits)
    for(let i = 0; i < 5; i++) {
      const x = -2.8 + i * 1.4;
      const z = 6.2;
      outputPins.push(createPin(x, z));
      pathsOut.push(createTrace([
        new THREE.Vector3(-1.0 + i * 0.5, 0.05, 1.8),
        new THREE.Vector3(x, 0.05, 3.8),
        new THREE.Vector3(x, 0.05, z - 0.6)
      ]));
    }

    // --- ANIMATION SYSTEM ---
    const activePulses = [];
    const pulseSegs = isMobile ? 8 : 12;
    const pulseGeo = new THREE.SphereGeometry(0.2, pulseSegs, pulseSegs);
    const pulseMaterials = {};

    function spawnPulse(path, colorHex) {
      if (!pulseMaterials[colorHex]) {
        pulseMaterials[colorHex] = new THREE.MeshBasicMaterial({ color: colorHex });
      }
      const mesh = new THREE.Mesh(pulseGeo, pulseMaterials[colorHex]);
      rootGroup.add(mesh);
      activePulses.push({ mesh, path, progress: 0, speed: 2.0 + Math.random() * 0.4 });
    }

    function getPointOnPath(path, t) {
      const segments = path.length - 1;
      const p = t * segments;
      const idx = Math.floor(p);
      if (idx >= segments) return path[segments].clone();
      const localT = p - idx;
      return new THREE.Vector3().lerpVectors(path[idx], path[idx + 1], localT);
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let computingAnim = false;

    // Connect to Controller
    aluController.current = {
      runSimulation: async (valA, valB, op, calcResult) => {
        computingAnim = true;
        
        // 1. Clear old outputs
        outputPins.forEach(p => p.material.emissive.setHex(0x000000));

        // 2. Highlight Input Pins & spawn bit pulses
        const isUnary = (op === 'CMA' || op === 'CIR' || op === 'INC');
        for(let i = 0; i < 4; i++) {
          const bitA = (valA >> (3 - i)) & 1;
          const bitB = isUnary ? 0 : ((valB >> (3 - i)) & 1);
          
          inputPinsA[i].material.emissive.setHex(bitA ? themeAccentHex : 0x000000);
          inputPinsB[i].material.emissive.setHex(bitB ? 0x1fd655 : 0x000000);
          
          if (bitA) spawnPulse(pathsA[i], themeAccentHex);
          if (bitB) spawnPulse(pathsB[i], 0x1fd655);
        }

        await sleep(750);

        // 3. Compute Phase (Flashing Internal Logic Gates)
        coreLight.intensity = 4;
        coreLight.color.setHex(op === 'SUB' ? 0xff007f : (op === 'ADD' ? themeAccentHex : 0xffcc00));
        
        await sleep(1000);

        coreLight.intensity = 0;
        logicGates.forEach(g => g.material.emissive.setHex(0x000000));

        // 4. Dispatch Output Pulses
        const { finalVal, carry } = calcResult;
        const outBits = [carry, (finalVal >> 3) & 1, (finalVal >> 2) & 1, (finalVal >> 1) & 1, finalVal & 1];
        for(let i = 0; i < 5; i++) {
          if(outBits[i]) spawnPulse(pathsOut[i], 0xff007f);
        }

        await sleep(750);

        // 5. Update Output Pins Emissive
        for(let i = 0; i < 5; i++) {
          outputPins[i].material.emissive.setHex(outBits[i] ? 0xff007f : 0x000000);
        }

        computingAnim = false;
      },
      clearPins: () => {
        [...inputPinsA, ...inputPinsB, ...outputPins].forEach(p => {
          p.material.emissive.setHex(0x000000);
        });
        activePulses.forEach(p => rootGroup.remove(p.mesh));
        activePulses.length = 0;
        coreLight.intensity = 0;
      }
    };

    // --- RENDER LOOP ---
    const startTime = performance.now();
    let lastTime = startTime;

    const stopLoop = observeAnimationLoop(
      container,
      () => {
        const now = performance.now();
        const delta = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        const time = (now - startTime) / 1000;

        // Gentle floating of the entire board
        rootGroup.position.y = Math.sin(time * 1.2) * 0.15;
        rootGroup.rotation.y = Math.sin(time * 0.4) * 0.04;

        // Animate Pulses along traces
        for(let i = activePulses.length - 1; i >= 0; i--) {
          const p = activePulses[i];
          p.progress += delta * p.speed;
          if(p.progress >= 1.0) {
            rootGroup.remove(p.mesh);
            activePulses.splice(i, 1);
          } else {
            const pos = getPointOnPath(p.path, p.progress);
            p.mesh.position.copy(pos);
          }
        }

        // Animate Logic Gates while computing
        if(computingAnim) {
          logicGates.forEach(gate => {
            if(Math.random() > 0.6) {
              const colors = [themeAccentHex, 0xff007f, 0x1fd655, 0xffcc00, 0xffffff];
              gate.material.emissive.setHex(colors[Math.floor(Math.random() * colors.length)]);
            } else {
              gate.material.emissive.setHex(0x000000);
            }
          });
        }

        renderer.render(scene, camera);
      },
      () => {
        lastTime = performance.now();
      }
    );

    const handleResize = () => {
      if (!container) return;
      fitCameraToContainer();
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      stopLoop();
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      disposeScene(scene);
      pulseGeo.dispose();
      Object.values(pulseMaterials).forEach((m) => m.dispose());
      aluController.current = null;
      disposeRenderer(renderer, container);
    };
  }, [theme, isNearViewport]);

  // === ALU MATHEMATICAL LOGIC ===
  const executeOperation = async (op) => {
    if (isComputing || !aluController.current) return;
    if (window.innerWidth < 1024) {
      document.getElementById('alu-simulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const runId = ++simRunIdRef.current;
    clearSimTimers();
    setIsComputing(true);
    setSelectedOp(op);
    setStatus(`FETCHING INPUTS...`);
    setStatusColor("#d97706");
    setResult({ dec: "--", bin: "----", carry: "-" });

    const valA = Number(inpA) & 15;
    const valB = Number(inpB) & 15;

    let res = 0, carry = 0;
    switch(op) {
      case 'ADD': 
        res = valA + valB; 
        carry = res > 15 ? 1 : 0; 
        break;
      case 'SUB': 
        res = valA - valB; 
        carry = res < 0 ? 1 : 0; // Indicates borrow
        break;
      case 'INC': 
        res = valA + 1; 
        carry = res > 15 ? 1 : 0; 
        break;
      case 'AND': 
        res = valA & valB; 
        carry = 0; 
        break;
      case 'OR': 
        res = valA | valB; 
        carry = 0; 
        break;
      case 'XOR': 
        res = valA ^ valB; 
        carry = 0; 
        break;
      case 'CMA': 
        res = (~valA) & 15; 
        carry = 0; 
        break;
      case 'CIR': 
        carry = valA & 1; 
        res = ((valA >> 1) | (carry << 3)) & 15; 
        break;
    }

    const finalVal = res < 0 ? (16 + res) & 15 : res & 15; 
    const bin = finalVal.toString(2).padStart(4, '0');

    simTimersRef.current.push(
      setTimeout(() => {
        if (simRunIdRef.current !== runId) return;
        setStatus(`COMPUTING: ${op}`);
        setStatusColor("#db2777");
      }, 750),
      setTimeout(() => {
        if (simRunIdRef.current !== runId) return;
        setStatus(`OUTPUTTING...`);
        setStatusColor(theme === 'dark' ? "#c084fc" : "#ff6b00");
      }, 1750)
    );

    await aluController.current.runSimulation(valA, valB, op, { finalVal, carry });
    if (simRunIdRef.current !== runId) return;

    setResult({ dec: finalVal.toString(), bin: bin, carry: carry.toString() });
    setStatus("IDLE");
    setStatusColor("#16a34a");
    setIsComputing(false);
  };

  const handleClear = () => {
    if (isComputing) return;
    clearSimTimers();
    setInpA(0);
    setInpB(0);
    setResult({ dec: "--", bin: "----", carry: "-" });
    setStatus("IDLE");
    setStatusColor("#06b6d4");
    if (aluController.current) aluController.current.clearPins();
  };

  const handleNibbleChange = (setter) => (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setter(0);
      return;
    }
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;
    setter(Math.max(0, Math.min(15, Math.trunc(parsed))));
  };

  const glassPanelClass = "bg-white/40 dark:bg-black/60 backdrop-blur-xl border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl p-6 pointer-events-auto";

  const scrollToAluSim = () => {
    document.getElementById('alu-simulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full bg-background">
      {/* INTRODUCTORY CARD: Execution & Logic Engine (Dedicated Space Before 3D ALU) */}
      <div className="lg:min-h-screen flex flex-col items-center justify-center gap-4 2xl:gap-6 pt-20 pb-24 px-4 sm:px-6 border-b border-borderLine">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="module-hero-card w-full max-w-4xl bg-card/80 backdrop-blur-2xl border border-borderLine p-5 sm:p-7 2xl:p-10 rounded-2xl sm:rounded-3xl shadow-2xl space-y-3.5 sm:space-y-4 2xl:space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-borderLine pb-3">
            <span className="font-mono text-primary font-bold text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest px-2.5 sm:px-3 py-1 rounded-xl sm:rounded-full bg-primary/10 border border-primary/20">
              [ PHASE 01 : EXECUTION & LOGIC ENGINE ]
            </span>
            <span className="text-[11px] sm:text-xs font-mono text-textMuted">
              SUBSYSTEM: 4-BIT ALU
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl 2xl:text-5xl font-bold tracking-tight text-textMain">
              The Arithmetic Logic Unit: <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-pink-500">Silicon Computation.</span>
            </h2>
            <p className="text-sm sm:text-base 2xl:text-lg text-textMuted leading-relaxed">
              With the register file established to buffer data, the CPU activates its central execution engine. The ALU performs all fundamental mathematical additions, subtractions, and boolean transformations.
            </p>
          </div>

          {/* Educational Insight Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
            <div className="p-3.5 sm:p-4 2xl:p-5 rounded-xl sm:rounded-2xl bg-background/60 border border-borderLine space-y-1.5">
              <div className="text-[11px] sm:text-xs font-mono font-bold text-primary flex items-center gap-2">
                <Layers size={14} className="shrink-0" /> COMBINATIONAL GATES & PROPAGATION
              </div>
              <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                Logic circuits (AND, OR, Full Adders) settle electrical voltages in nanoseconds, propagating carry bits across high-speed bus lines.
              </p>
            </div>

            <div className="p-3.5 sm:p-4 2xl:p-5 rounded-xl sm:rounded-2xl bg-background/60 border border-borderLine space-y-1.5">
              <div className="text-[11px] sm:text-xs font-mono font-bold text-secondary flex items-center gap-2">
                <Zap size={14} className="shrink-0" /> ARITHMETIC VS BITWISE LOGIC
              </div>
              <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                Distinguishes math operations with carry/borrow flags (<span className="text-[#C2410C] dark:text-[#C084FC] font-mono">ADD</span>, <span className="text-[#ff007f] font-mono">SUB</span>) from bitwise bit-manipulation masks (<span className="text-[#8b5cf6] font-mono">AND</span>, <span className="text-[#ffd700] font-mono">XOR</span>).
              </p>
            </div>
          </div>

          {/* Interactive Operations Roadmap */}
          <div className="pt-2">
            <div className="text-xs font-mono text-textMuted mb-2">SUPPORTED ALU OPERATION SUITE:</div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono text-xs">
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-primary/10 border border-primary/30 text-[#C2410C] dark:text-[#C084FC] hover:bg-primary/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">ADD</div>
                <div className="text-[10px] opacity-80">Sum</div>
              </button>
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-[#ff007f]/10 border border-[#ff007f]/30 text-[#ff007f] hover:bg-[#ff007f]/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">SUB</div>
                <div className="text-[10px] opacity-80">Diff</div>
              </button>
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-[#1fd655]/10 border border-[#1fd655]/30 text-[#1fd655] hover:bg-[#1fd655]/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">INC</div>
                <div className="text-[10px] opacity-80">A + 1</div>
              </button>
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-[#8b5cf6]/10 border border-[#8b5cf6]/30 text-[#8b5cf6] hover:bg-[#8b5cf6]/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">AND</div>
                <div className="text-[10px] opacity-80">Mask</div>
              </button>
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-[#ffd700]/10 border border-[#ffd700]/30 text-[#ffd700] hover:bg-[#ffd700]/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">XOR</div>
                <div className="text-[10px] opacity-80">Parity</div>
              </button>
              <button type="button" onClick={scrollToAluSim} className="p-2.5 rounded-xl bg-primary/10 border border-primary/30 text-[#C2410C] dark:text-[#C084FC] hover:bg-primary/20 hover:scale-[1.02] transition-all cursor-pointer">
                <div className="font-bold">CIR</div>
                <div className="text-[10px] opacity-80">Rotate</div>
              </button>
            </div>
          </div>
        </motion.div>

        <button
          type="button"
          onClick={scrollToAluSim}
          className="inline-flex items-center gap-2.5 px-7 py-3 min-h-[44px] rounded-full bg-gradient-to-r from-[#FF6B00] to-[#CC5500] dark:from-[#8054E8] dark:to-[#512DA8] text-white font-mono font-bold text-xs uppercase tracking-wider shadow-[0_0_24px_var(--accent-primary-glow)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer"
        >
          <Play size={14} className="fill-current" />
          <span>Launch 3D ALU Simulator</span>
          <ArrowDown size={14} />
        </button>
      </div>

      {/* INTERACTIVE 3D ALU SIMULATOR */}
      <div id="alu-simulator" className="relative w-full lg:min-h-screen flex flex-col lg:flex-row lg:items-center bg-background border-b border-borderLine overflow-hidden">
        {/* Mobile/Tablet: dedicated visible 3D stage at top; Desktop: full-screen centered background */}
        <div className="relative w-full h-[230px] sm:h-[320px] mt-16 lg:mt-0 lg:absolute lg:inset-0 lg:h-full z-0 pointer-events-none">
          <div ref={canvasHostRef} className="w-full h-full" />
        </div>

        {/* Mobile/Tablet stacks I/O panel right below 3D board; Desktop keeps left & right symmetrical */}
        <div className="relative z-10 w-full flex flex-col-reverse lg:flex-row items-center justify-between gap-4 lg:gap-6 px-4 sm:px-6 lg:px-10 pt-2 lg:pt-20 pb-24 pointer-events-none">
          
          {/* Left Column: Arithmetic & Bitwise Logic Tables */}
          <div className="w-full max-w-md lg:w-80 xl:w-[340px] flex flex-col gap-3.5">
            {/* Card 1: Arithmetic Table */}
            <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.15 }} className={`${glassPanelClass} !p-4`}>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-1.5 bg-primary/20 rounded-lg">
                  <Calculator size={16} className="text-[#C2410C] dark:text-[#C084FC]" />
                </div>
                <h3 className="font-mono font-bold text-base text-textMain drop-shadow-md dark:drop-shadow-none">Arithmetic Operations</h3>
              </div>
              <p className="text-[11px] text-textMuted mb-2.5">Click any row to trigger circuit pulses:</p>
              
              <div className="flex flex-col gap-1.5">
                <button 
                  onClick={() => executeOperation('ADD')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg border border-borderLine bg-background/40 hover:bg-primary/10 hover:border-primary transition-all text-left group"
                >
                  <div>
                    <span className="text-[#C2410C] dark:text-[#C084FC] font-bold font-mono text-xs mr-2.5">ADD</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A + B (Addition with Carry)</span>
                  </div>
                  <Play size={13} className="text-[#C2410C] dark:text-[#C084FC] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>
                
                <button 
                  onClick={() => executeOperation('SUB')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg border border-borderLine bg-background/40 hover:bg-[#ff007f]/10 hover:border-[#ff007f] transition-all text-left group"
                >
                  <div>
                    <span className="text-[#ff007f] font-bold font-mono text-xs mr-2.5">SUB</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A - B (Subtraction with Borrow)</span>
                  </div>
                  <Play size={13} className="text-[#ff007f] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>

                <button 
                  onClick={() => executeOperation('INC')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg border border-borderLine bg-background/40 hover:bg-[#1fd655]/10 hover:border-[#1fd655] transition-all text-left group"
                >
                  <div>
                    <span className="text-[#1fd655] font-bold font-mono text-xs mr-2.5">INC</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A + 1 (Increment Register A)</span>
                  </div>
                  <Play size={13} className="text-[#1fd655] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>
              </div>
            </motion.div>

            {/* Card 2: Logic Table */}
            <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.15 }} className={`${glassPanelClass} !p-4`}>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-1.5 bg-[#ff007f]/20 rounded-lg">
                  <Code size={16} className="text-[#ff007f]" />
                </div>
                <h3 className="font-mono font-bold text-base text-textMain drop-shadow-md dark:drop-shadow-none">Bitwise Logic Operations</h3>
              </div>
              <p className="text-[11px] text-textMuted mb-2.5">Click any row for bitwise gate operations:</p>
              
              <div className="flex flex-col gap-1.5">
                <button 
                  onClick={() => executeOperation('AND')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-background/40 hover:bg-[#ff007f]/10 hover:border-[#ff007f] transition-all text-left group"
                >
                  <div>
                    <span className="text-[#ff007f] font-bold font-mono text-xs mr-2.5">AND</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A & B (Bitwise Conjunction)</span>
                  </div>
                  <Play size={13} className="text-[#ff007f] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>

                <button 
                  onClick={() => executeOperation('OR')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-background/40 hover:bg-primary/10 hover:border-primary transition-all text-left group"
                >
                  <div>
                    <span className="text-[#C2410C] dark:text-[#C084FC] font-bold font-mono text-xs mr-2.5">OR</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A | B (Bitwise Disjunction)</span>
                  </div>
                  <Play size={13} className="text-[#C2410C] dark:text-[#C084FC] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>

                <button 
                  onClick={() => executeOperation('XOR')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-background/40 hover:bg-[#ffcc00]/10 hover:border-[#ffcc00] transition-all text-left group"
                >
                  <div>
                    <span className="text-[#ffcc00] font-bold font-mono text-xs mr-2.5">XOR</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">A ^ B (Exclusive OR)</span>
                  </div>
                  <Play size={13} className="text-[#ffcc00] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>
                
                <button 
                  onClick={() => executeOperation('CMA')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-background/40 hover:bg-[#8b5cf6]/10 hover:border-[#8b5cf6] transition-all text-left group"
                >
                  <div>
                    <span className="text-[#8b5cf6] font-bold font-mono text-xs mr-2.5">CMA</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">~A (Bitwise Invert / NOT)</span>
                  </div>
                  <Play size={13} className="text-[#8b5cf6] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>

                <button 
                  onClick={() => executeOperation('CIR')} 
                  disabled={isComputing} 
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-background/40 hover:bg-primary/10 hover:border-primary transition-all text-left group"
                >
                  <div>
                    <span className="text-[#C2410C] dark:text-[#C084FC] font-bold font-mono text-xs mr-2.5">CIR</span>
                    <span className="text-xs text-textMuted group-hover:text-textMain transition-colors">Rotate Right A with Carry E</span>
                  </div>
                  <Play size={13} className="text-[#C2410C] dark:text-[#C084FC] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>
              </div>
            </motion.div>
          </div>

          {/* Right Column: I/O Control Panel */}
          <div className="w-full max-w-md lg:w-80 xl:w-[340px]">
            <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.15 }} className={`${glassPanelClass} !p-4 sm:!p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderLine pb-3 mb-3.5 sm:mb-4">
                <h3 className="font-mono text-primary font-bold flex items-center gap-2 text-sm tracking-wide">
                  <Cpu size={16} /> 4-BIT ALU CORE
                </h3>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 whitespace-nowrap">
                  SCHEMATIC V-CORE
                </span>
              </div>
              
              <div className="space-y-2.5 sm:space-y-3">
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 sm:gap-3">
                  <div>
                    <label htmlFor="alu-input-a" className="text-xs font-mono text-textMuted mb-1 flex justify-between">
                      <span>INPUT A</span>
                      <span className="text-primary font-bold">{Number(inpA & 15).toString(2).padStart(4, '0')}</span>
                    </label>
                    <input 
                      id="alu-input-a"
                      name="aluInputA"
                      type="number" min="0" max="15" 
                      value={inpA} 
                      onChange={handleNibbleChange(setInpA)} 
                      disabled={isComputing} 
                      className="w-full bg-background border border-borderLine rounded p-2 text-textMain font-mono text-base sm:text-sm focus:border-primary outline-none transition-colors" 
                    />
                  </div>

                  <div>
                    <label htmlFor="alu-input-b" className="text-xs font-mono text-textMuted mb-1 flex justify-between">
                      <span>INPUT B</span>
                      <span className="text-emerald-600 dark:text-[#1fd655] font-bold">{Number(inpB & 15).toString(2).padStart(4, '0')}</span>
                    </label>
                    <input 
                      id="alu-input-b"
                      name="aluInputB"
                      type="number" min="0" max="15" 
                      value={inpB} 
                      onChange={handleNibbleChange(setInpB)} 
                      disabled={isComputing} 
                      className="w-full bg-background border border-borderLine rounded p-2 text-textMain font-mono text-base sm:text-sm focus:border-primary outline-none transition-colors" 
                    />
                  </div>
                </div>

                {/* Operation Selector & Run Button */}
                <div className="pt-1 sm:pt-2 flex flex-wrap min-[360px]:flex-nowrap gap-2">
                  <select 
                    id="alu-op-select"
                    name="aluOperation"
                    aria-label="ALU Operation"
                    value={selectedOp} 
                    onChange={(e) => setSelectedOp(e.target.value)}
                    disabled={isComputing}
                    className="flex-1 min-w-[155px] bg-background border border-borderLine rounded p-2 min-h-[40px] text-textMain font-mono text-base sm:text-xs focus:border-primary outline-none"
                  >
                    <optgroup label="Arithmetic">
                      <option value="ADD">ADD (A + B)</option>
                      <option value="SUB">SUB (A - B)</option>
                      <option value="INC">INC (A + 1)</option>
                    </optgroup>
                    <optgroup label="Logic">
                      <option value="AND">AND (A & B)</option>
                      <option value="OR">OR (A | B)</option>
                      <option value="XOR">XOR (A ^ B)</option>
                      <option value="CMA">CMA (~A)</option>
                      <option value="CIR">CIR (Rotate A)</option>
                    </optgroup>
                  </select>

                  <button 
                    onClick={() => executeOperation(selectedOp)}
                    disabled={isComputing}
                    className="px-4 py-2 min-h-[40px] bg-primary hover:bg-primary/90 text-white font-mono font-bold text-xs rounded transition-all flex items-center gap-1 shadow-md hover:shadow-primary/30 disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    <Zap size={14} /> RUN
                  </button>

                  <button 
                    onClick={handleClear}
                    disabled={isComputing}
                    className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center border border-borderLine bg-background/50 hover:bg-red-500/20 hover:border-red-500 text-textMuted hover:text-red-400 rounded transition-all shrink-0 cursor-pointer"
                    title="Clear ALU"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
                
                {/* Output Monitor Display */}
                <div className="bg-background/80 p-3.5 rounded-xl border border-borderLine mt-3 space-y-1.5 font-mono" aria-live="polite">
                  <div className="flex justify-between text-xs pb-1.5 border-b border-borderLine">
                    <span className="text-textMuted">Status:</span>
                    <span className="font-bold tracking-wider" style={{ color: statusColor }}>{status}</span>
                  </div>
                  <div className="flex justify-between text-sm pt-1">
                    <span className="text-textMuted text-xs">Decimal Out:</span>
                    <span className="text-pink-600 dark:text-[#ff007f] font-bold">{result.dec}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-textMuted text-xs">4-Bit Binary:</span>
                    <span className="text-[#C2410C] dark:text-[#C084FC] font-bold tracking-widest">{result.bin}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-textMuted text-xs">Carry / Borrow:</span>
                    <span className="text-textMain font-bold">{result.carry}</span>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>

        </div>
      </div>
    </div>
  );
}