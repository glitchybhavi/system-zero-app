import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TOTAL_RAM_KB } from './memoryEngine';
import {
  isMobileViewport,
  createRenderer,
  disposeRenderer,
  observeAnimationLoop,
  disposeScene,
  useNearViewport,
} from '../../bootSystem/threePerf';

const CHIP_COUNT = 8; // 8 chips x 32 KB = 256 KB physical RAM

export default function MemoryRam3D({ blocks = [] }) {
  const mountRef = useRef(null);
  const chipsRef = useRef([]);
  const isNearViewport = useNearViewport(mountRef, '300px 0px');

  useEffect(() => {
    if (!isNearViewport) return;
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;

    const isMobile = isMobileViewport();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(0, 3.2, 5.4);
    camera.lookAt(0, 0, 0);

    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const fitSize = () => {
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 150;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(w, h);
    };
    fitSize();

    const ramGroup = new THREE.Group();
    ramGroup.rotation.x = -0.15;
    scene.add(ramGroup);

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.12, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x0a2e1f, roughness: 0.75, metalness: 0.2 })
    );
    ramGroup.add(pcb);

    // Gold edge pins along front
    const pinGeo = new THREE.BoxGeometry(0.11, 0.13, 0.22);
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.25 });
    for (let i = 0; i < 24; i++) {
      if (i === 12) continue;
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(-3.1 + i * 0.27, -0.01, 0.72);
      ramGroup.add(pin);
    }

    // 8 DRAM bank chips mapped to 32 KB slices
    const chipGeo = new THREE.BoxGeometry(0.68, 0.16, 0.86);
    const createdChips = [];
    for (let i = 0; i < CHIP_COUNT; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x161b26,
        emissive: 0x000000,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.7,
      });
      const chip = new THREE.Mesh(chipGeo, mat);
      chip.position.set(-2.73 + i * 0.78, 0.12, -0.06);
      ramGroup.add(chip);
      createdChips.push(chip);
    }
    chipsRef.current = createdChips;

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(2, 6, 4);
    scene.add(dirLight);

    let t = 0;
    const stopLoop = observeAnimationLoop(container, () => {
      t += 0.02;
      ramGroup.position.y = Math.sin(t) * 0.06;
      renderer.render(scene, camera);
    });

    const resizeObserver = new ResizeObserver(fitSize);
    resizeObserver.observe(container);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      chipsRef.current = [];
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, [isNearViewport]);

  // Sync chip colors with active Redux RAM partitions
  useEffect(() => {
    const chips = chipsRef.current;
    if (!chips || chips.length === 0) return;
    const kbPerChip = TOTAL_RAM_KB / CHIP_COUNT;

    chips.forEach((chip, idx) => {
      const chipStart = idx * kbPerChip;
      const chipMid = chipStart + kbPerChip / 2;
      const owner = blocks.find(
        (b) => b.type === 'allocated' && chipMid >= b.startKb && chipMid < b.startKb + b.sizeKb
      );
      if (owner && owner.color) {
        chip.material.color.set(owner.color);
        chip.material.emissive.set(owner.color);
        chip.material.emissiveIntensity = 0.55;
      } else {
        chip.material.color.setHex(0x161b26);
        chip.material.emissive.setHex(0x000000);
        chip.material.emissiveIntensity = 0;
      }
    });
  }, [blocks, isNearViewport]);

  return (
    <div className="relative w-full h-[150px] rounded-xl border border-borderLine bg-background/70 overflow-hidden mb-3">
      <div ref={mountRef} className="w-full h-full" />
      <span className="absolute top-2 left-2.5 font-mono text-[9px] uppercase tracking-wider text-textMuted pointer-events-none">
        3D DRAM Module · 8 × 32 KB Banks
      </span>
    </div>
  );
}
