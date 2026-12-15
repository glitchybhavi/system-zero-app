import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  isMobileViewport,
  createRenderer,
  disposeRenderer,
  observeAnimationLoop,
  disposeScene,
  useNearViewport,
} from '../../bootSystem/threePerf';

const OP_COLORS = {
  ADD: 0x8054e8,
  SUB: 0xa855f7,
  AND: 0xff6b00,
  OR: 0x1fd655,
  XOR: 0xffcc00,
};

export default function IsaCpuChip3D({
  operation = 'ADD',
  isExecuting = false,
  flags = { zero: false, sign: false, carry: false },
}) {
  const mountRef = useRef(null);
  const refs = useRef({ coreMat: null, busMats: [], flagMats: [] });
  const executingRef = useRef(isExecuting);
  const isNearViewport = useNearViewport(mountRef, '300px 0px');

  useEffect(() => {
    executingRef.current = isExecuting;
  }, [isExecuting]);

  useEffect(() => {
    if (!isNearViewport) return;
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;

    const isMobile = isMobileViewport();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    camera.position.set(0, 3.0, 4.1);
    camera.lookAt(0, 0, 0);

    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const fitSize = () => {
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 145;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(w, h);
    };
    fitSize();

    const cpuGroup = new THREE.Group();
    cpuGroup.rotation.x = 0.08;
    scene.add(cpuGroup);

    // Matte silicon carrier substrate
    const substrate = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.14, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.25 })
    );
    cpuGroup.add(substrate);

    // Brushed metallic heatspreader bezel
    const ihsFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.08, 1.65),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
    );
    ihsFrame.position.set(0, 0.1, 0);
    cpuGroup.add(ihsFrame);

    // Perimeter LGA gold pins
    const pinGeo = new THREE.BoxGeometry(0.1, 0.05, 0.14);
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });
    for (let i = -6; i <= 6; i++) {
      const topPin = new THREE.Mesh(pinGeo, pinMat);
      topPin.position.set(i * 0.24, 0.08, -0.98);
      cpuGroup.add(topPin);

      const botPin = new THREE.Mesh(pinGeo, pinMat);
      botPin.position.set(i * 0.24, 0.08, 0.98);
      cpuGroup.add(botPin);
    }

    // Central reactive ALU Silicon Die
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      emissive: OP_COLORS.ADD,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    const aluDie = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.9), coreMat);
    aluDie.position.set(0, 0.17, -0.05);
    cpuGroup.add(aluDie);

    // Source Operand Bus Traces: Left AC (#ff007f) & Right DR (#ff8a00)
    const acBusMat = new THREE.MeshStandardMaterial({
      color: 0xff007f,
      emissive: 0xff007f,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.5,
    });
    const acBus = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.18), acBusMat);
    acBus.position.set(-0.92, 0.16, -0.05);
    cpuGroup.add(acBus);

    const drBusMat = new THREE.MeshStandardMaterial({
      color: 0xff8a00,
      emissive: 0xff8a00,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.5,
    });
    const drBus = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.18), drBusMat);
    drBus.position.set(0.92, 0.16, -0.05);
    cpuGroup.add(drBus);

    // 3 Hardware Status Flag LEDs (Z, S, C)
    const flagGeo = new THREE.BoxGeometry(0.24, 0.09, 0.16);
    const flagDefs = [
      { x: -0.45, color: 0x1fd655 }, // Zero flag
      { x: 0, color: 0xffcc00 },     // Sign flag
      { x: 0.45, color: 0xff007f },  // Carry flag
    ];
    const flagMats = flagDefs.map((def) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: def.color,
        emissiveIntensity: 0,
        roughness: 0.3,
        metalness: 0.4,
      });
      const led = new THREE.Mesh(flagGeo, mat);
      led.position.set(def.x, 0.16, 0.62);
      cpuGroup.add(led);
      return { mat, hex: def.color };
    });

    refs.current = { coreMat, busMats: [acBusMat, drBusMat], flagMats };

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(2.5, 6, 4);
    scene.add(dirLight);

    let t = 0;
    const stopLoop = observeAnimationLoop(container, () => {
      t += 0.02;
      cpuGroup.position.y = Math.sin(t * 1.4) * 0.045;
      cpuGroup.rotation.y = Math.sin(t * 0.65) * 0.14;

      if (executingRef.current && refs.current.coreMat) {
        refs.current.coreMat.emissiveIntensity = 0.85 + Math.sin(t * 10) * 0.35;
      }
      renderer.render(scene, camera);
    });

    const resizeObserver = new ResizeObserver(fitSize);
    resizeObserver.observe(container);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      refs.current = { coreMat: null, busMats: [], flagMats: [] };
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, [isNearViewport]);

  // Sync ALU operation color, bus energy, and Z/S/C LEDs with Redux datapath state
  useEffect(() => {
    const { coreMat, busMats, flagMats } = refs.current;
    if (!coreMat) return;

    const opHex = OP_COLORS[operation] || OP_COLORS.ADD;
    coreMat.emissive.setHex(opHex);
    coreMat.emissiveIntensity = isExecuting ? 1.0 : 0.45;

    busMats.forEach((mat) => {
      mat.emissiveIntensity = isExecuting ? 0.95 : 0.35;
    });

    const activeStates = [Boolean(flags.zero), Boolean(flags.sign), Boolean(flags.carry)];
    flagMats.forEach(({ mat, hex }, idx) => {
      if (activeStates[idx]) {
        mat.color.setHex(hex);
        mat.emissive.setHex(hex);
        mat.emissiveIntensity = 0.85;
      } else {
        mat.color.setHex(0x1e293b);
        mat.emissiveIntensity = 0;
      }
    });
  }, [operation, isExecuting, flags.zero, flags.sign, flags.carry, isNearViewport]);

  return (
    <div className="relative w-full h-[145px] rounded-xl border border-borderLine bg-background/70 overflow-hidden mb-3">
      <div ref={mountRef} className="w-full h-full" />
      <span className="absolute top-2 left-2.5 font-mono text-[9px] uppercase tracking-wider text-textMuted pointer-events-none">
        3D CPU Die &middot; {operation} Core
      </span>
      <span className="absolute top-2 right-2.5 font-mono text-[9px] uppercase tracking-wider text-textMuted pointer-events-none">
        Z:{flags.zero ? '1' : '0'} &middot; S:{flags.sign ? '1' : '0'} &middot; C:{flags.carry ? '1' : '0'}
      </span>
    </div>
  );
}
