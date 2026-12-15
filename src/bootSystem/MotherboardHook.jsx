import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { Power, CheckCircle2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  isMobileViewport,
  createRenderer,
  disposeRenderer,
  observeAnimationLoop,
  disposeScene,
  useNearViewport,
} from './threePerf';

export default function MotherboardHook() {
  const mountRef = useRef(null);
  const { theme } = useTheme();
  const [bootState, setBootState] = useState('idle');
  const bootStateRef = useRef(bootState);
  const bootTimerRef = useRef(null);

  useEffect(() => {
    bootStateRef.current = bootState;
  }, [bootState]);

  useEffect(() => {
    return () => {
      if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    };
  }, []);

  const statusLightRef = useRef(null);
  const isNearViewport = useNearViewport(mountRef, '450px 0px');

  useEffect(() => {
    if (!isNearViewport) return;
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;

    // 1. SCENE SETUP
    const isMobile = isMobileViewport();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    renderer.shadowMap.enabled = !isMobile;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    // Pull camera back on portrait/narrow or short landscape screens so the full PCB stays in view
    const fitCameraToContainer = () => {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const aspect = width / height;
      const baseDist = Math.hypot(14, 10);
      const neededDist = 7.0 / (Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(aspect, 0.42));
      const shortScale = height < 500 ? 1.35 : 1;
      const scale = Math.max(1, neededDist / baseDist, shortScale);

      camera.aspect = aspect;
      camera.position.set(0, 14 * scale, 10 * scale);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 768 ? 1.5 : 2));
      renderer.setSize(width, height);
    };
    fitCameraToContainer();

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // ========== MATERIALS ==========
    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1A9A49, roughness: 0.9, metalness: 0.1 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.15, metalness: 0.9 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.8 });
    const heatSinkMat = new THREE.MeshStandardMaterial({ color: 0xa0aec0, roughness: 0.3, metalness: 0.85 });
    const plasticMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.5 });
    const portMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.7 });

    // ========== 2. MOTHERBOARD GEOMETRY ==========
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 8), pcbMat);
    pcb.receiveShadow = true;
    boardGroup.add(pcb);

    const socket = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 2.5), plasticMat);
    socket.position.set(0, 0.05, 0);
    boardGroup.add(socket);

    const pinPositions = [];
    for (let x = -1; x <= 1; x += 0.2) {
      for (let z = -1; z <= 1; z += 0.2) {
        if (Math.abs(x) < 0.3 && Math.abs(z) < 0.3) continue;
        pinPositions.push([x, z]);
      }
    }
    const pinMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.06, 0.1, 0.06),
      goldMat,
      pinPositions.length
    );
    const dummy = new THREE.Object3D();
    pinPositions.forEach(([x, z], idx) => {
      dummy.position.set(x, 0.20, z);
      dummy.updateMatrix();
      pinMesh.setMatrixAt(idx, dummy.matrix);
    });
    pinMesh.instanceMatrix.needsUpdate = true;
    boardGroup.add(pinMesh);

    const traceLeftGeo = new THREE.BoxGeometry(2.5, 0.02, 0.04);
    const traceMidGeo = new THREE.BoxGeometry(0.8, 0.02, 0.04);
    const traceRightGeo = new THREE.BoxGeometry(1.5, 0.02, 0.04);
    const traceVertGeo = new THREE.BoxGeometry(0.04, 0.02, 0.6);

    const createTrace = (geo, x, z) => {
      const trace = new THREE.Mesh(geo, silverMat);
      trace.position.set(x, 0.11, z);
      boardGroup.add(trace);
    };

    for (let i = 0; i < 12; i++) {
      const zOffset = -3.5 + i * 0.6;
      createTrace(traceLeftGeo, -4.5, zOffset);
      if (i > 2 && i < 9) createTrace(traceMidGeo, -2.5, zOffset);

      createTrace(traceRightGeo, 4.5, zOffset);
      createTrace(traceVertGeo, 3.75, zOffset + 0.3);
    }

    // ========== 3. ADDITIONAL COMPONENTS ==========
    const vrmLeft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 2.5), heatSinkMat);
    vrmLeft.position.set(-1.8, 0.35, 0);
    boardGroup.add(vrmLeft);
    
    const vrmTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 0.8), heatSinkMat);
    vrmTop.position.set(0, 0.35, -1.8);
    boardGroup.add(vrmTop);

    const capGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.3, isMobile ? 10 : 16);
    for (let i = 0; i < 5; i++) {
      const cap1 = new THREE.Mesh(capGeo, capMat);
      cap1.position.set(-2.5, 0.25, -1.5 + (i * 0.75));
      boardGroup.add(cap1);

      const cap2 = new THREE.Mesh(capGeo, capMat);
      cap2.position.set(-1.5 + (i * 0.75), 0.25, -2.5);
      boardGroup.add(cap2);
    }

    const ramSlotGeo = new THREE.BoxGeometry(0.3, 0.4, 4.5);
    for (let i = 0; i < 4; i++) {
      const ramSlot = new THREE.Mesh(ramSlotGeo, plasticMat);
      ramSlot.position.set(2.2 + (i * 0.5), 0.2, 0);
      boardGroup.add(ramSlot);
    }

    const nbBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 1.5), plasticMat);
    nbBase.position.set(2.5, 0.15, -2.5);
    boardGroup.add(nbBase);
    const nbSink = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.4), heatSinkMat);
    nbSink.position.set(2.5, 0.35, -2.5);
    boardGroup.add(nbSink);

    const sbChip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 1.2), heatSinkMat);
    sbChip.position.set(3.5, 0.15, 2.5);
    boardGroup.add(sbChip);

    const pcieGeo = new THREE.BoxGeometry(5, 0.3, 0.4);
    for (let i = 0; i < 3; i++) {
      const pcie = new THREE.Mesh(pcieGeo, plasticMat);
      pcie.position.set(-1.5, 0.25, 1.8 + (i * 0.8));
      boardGroup.add(pcie);
    }

    const ioBlock1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 1.5), portMat);
    ioBlock1.position.set(-5.6, 0.4, -2.5);
    boardGroup.add(ioBlock1);

    const ioBlock2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 1.0), portMat);
    ioBlock2.position.set(-5.6, 0.5, -1.0);
    boardGroup.add(ioBlock2);

    const ioBlock3 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 2.0), portMat);
    ioBlock3.position.set(-5.6, 0.35, 1.0);
    boardGroup.add(ioBlock3);

    // ========== 4. LIGHTING ==========
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, 1.0);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3); 
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(8, 12, 4);
    dirLight.castShadow = !isMobile;
    scene.add(dirLight);

    const statusLight = new THREE.PointLight(0x1fd655, bootStateRef.current === 'ready' ? 4 : 0, 15);
    statusLight.position.set(0, 2, 0);
    statusLightRef.current = statusLight;
    scene.add(statusLight);

    // ========== 5. ANIMATION LOOP ==========
    const startTime = performance.now();

    const stopLoop = observeAnimationLoop(container, () => {
      const time = (performance.now() - startTime) / 1000;

      boardGroup.position.y = Math.sin(time * 1.5) * 0.1;
      boardGroup.rotation.y = Math.sin(time * 0.5) * 0.02;
      boardGroup.rotation.z = Math.cos(time * 0.8) * 0.01;

      if (statusLightRef.current && statusLightRef.current.intensity > 0) {
        statusLightRef.current.intensity = 3.5 + Math.sin(time * 3) * 1.0;
      }

      renderer.render(scene, camera);
    });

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
      statusLightRef.current = null;
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, [theme, isNearViewport]);

  const handlePowerClick = () => {
    if (bootState !== 'idle') return;
    setBootState('booting');

    if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    bootTimerRef.current = setTimeout(() => {
      setBootState('ready');
      if (statusLightRef.current) {
        statusLightRef.current.intensity = 4;
      }
    }, 1200);
  };

  return (
    <div className="relative w-full h-[100svh] min-h-[360px] [@media(min-height:600px)]:min-h-[560px] bg-background overflow-hidden border-b border-borderLine">
      <div ref={mountRef} className="absolute inset-0 z-0 pointer-events-none" />

      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-4 sm:px-6 pt-16 pb-4 pointer-events-none">
        <AnimatePresence mode="wait">
          {bootState === 'idle' && (
            <motion.div 
              key="power-btn"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex flex-col items-center gap-4 sm:gap-6 pointer-events-auto"
            >
              <button 
                onClick={handlePowerClick}
                aria-label="Initialize System"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-card border-2 border-borderLine flex items-center justify-center text-textMuted hover:text-primary hover:border-primary hover:shadow-[0_0_30px_var(--accent-primary)] transition-all duration-300 group cursor-pointer"
              >
                <Power className="w-8 h-8 sm:w-10 sm:h-10 group-hover:scale-110 transition-transform" />
              </button>
              <span className="font-mono text-xs sm:text-sm tracking-widest text-textMuted uppercase bg-background/60 px-3 py-1 rounded-full backdrop-blur-md text-center">
                Initialize System
              </span>
            </motion.div>
          )}

          {bootState === 'booting' && (
            <motion.div 
              key="booting-text"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="font-mono text-xs sm:text-sm text-primary tracking-widest animate-pulse bg-background/60 px-4 py-2 rounded-full backdrop-blur-md text-center"
            >
              System powering on...
            </motion.div>
          )}

          {bootState === 'ready' && (
            <motion.div
              key="ready-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="pointer-events-auto w-full max-w-lg max-h-[calc(100svh-4.75rem)] overflow-y-auto bg-card/85 backdrop-blur-xl border border-emerald-500/40 dark:border-[#1fd655]/50 p-5 sm:p-8 [@media(max-height:500px)]:py-3 [@media(max-height:500px)]:px-5 rounded-2xl sm:rounded-3xl shadow-[0_0_50px_rgba(31,214,85,0.18)] text-center sm:mt-4 [@media(max-height:500px)]:mt-0"
            >
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-emerald-500/15 dark:bg-[#1fd655]/15 flex items-center justify-center mx-auto mb-4 sm:mb-6 text-emerald-600 dark:text-[#1fd655] [@media(max-height:500px)]:hidden">
                <CheckCircle2 className="w-6 h-6 sm:w-8 sm:h-8" />
              </div>
              <h2 className="text-2xl sm:text-3xl [@media(max-height:500px)]:text-lg font-bold text-textMain mb-3 sm:mb-4 [@media(max-height:500px)]:mb-1.5 tracking-tight">
                System Powered On
              </h2>
              <p className="text-textMuted leading-relaxed mb-5 sm:mb-6 [@media(max-height:500px)]:mb-2.5 font-mono text-xs sm:text-sm bg-background/80 p-3.5 sm:p-4 [@media(max-height:500px)]:p-2.5 rounded-xl border border-borderLine text-left break-words">
                <span className="text-emerald-600 dark:text-[#1fd655] font-bold">POST_OK: 0x00000001</span><br/>
                Mainboard power rails stabilized &amp; system clock synchronized.<br/>
                <span className="text-textMain font-bold">STATUS: Data buses online — explore CPU Registers &amp; ALU below.</span>
              </p>
              <button
                onClick={() => document.getElementById('registers')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-5 py-3 [@media(max-height:500px)]:py-2 min-h-[40px] sm:min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-sm sm:text-base shadow-lg transition-colors w-full tracking-wide cursor-pointer"
              >
                Explore CPU Architecture ↓
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}