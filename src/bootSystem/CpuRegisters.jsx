import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { Navigation, MapPin, Activity, Database, Code, Shield, Play, RotateCcw, Layers, Zap, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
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

// ==========================================
// 1. DATA TUNNEL INTRO (Warp Speed Entry)
// ==========================================
const IntroAnimation = () => {
  const mountRef = useRef(null);
  const { theme } = useTheme();
  const tunnelLinesRef = useRef([]);
  const flyingCylindersRef = useRef([]);
  const isNearViewport = useNearViewport(mountRef, '450px 0px');

  useEffect(() => {
    if (!isNearViewport) return;
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;

    tunnelLinesRef.current = [];
    flyingCylindersRef.current = [];

    const isMobile = isMobileViewport();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);

    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const tunnelGroup = new THREE.Group();
    scene.add(tunnelGroup);

    const lineColor = theme === 'dark' ? 0x8054e8 : 0xff6b00;
    const lineMat = new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.35 });
    const lineCount = isMobile ? 40 : 70;

    for (let i = 0; i < lineCount; i++) {
      const length = 10 + Math.random() * 20;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -length)
      ]);
      const line = new THREE.Line(geo, lineMat);
      line.position.set(
        (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 30,
        -10 - Math.random() * 80
      );
      tunnelGroup.add(line);
      tunnelLinesRef.current.push(line);
    }

    const silverMetal = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.3, metalness: 0.8 });
    const thickGlass = createGlassMaterial(isMobile, { desktopOpacity: 1 });
    const coreColors = [0xff6b00, 0x1fd655, 0xff007f, 0xffcc00, 0x8054e8, 0xf59e0b];

    const cylSegs = isMobile ? 12 : 16;
    const shellGeo = new THREE.CylinderGeometry(0.8, 0.8, 2, cylSegs);
    const capGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.2, cylSegs);
    const coreGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.8, cylSegs);

    for (let i = 0; i < 8; i++) {
      const grp = new THREE.Group();
      grp.scale.setScalar(0.3 + Math.random() * 0.3);

      const shell = new THREE.Mesh(shellGeo, thickGlass);
      const capTop = new THREE.Mesh(capGeo, silverMetal);
      capTop.position.set(0, 1, 0);
      const capBot = capTop.clone();
      capBot.position.set(0, -1, 0);

      const coreMat = new THREE.MeshBasicMaterial({ color: coreColors[i % coreColors.length] });
      const core = new THREE.Mesh(coreGeo, coreMat);

      grp.add(shell, capTop, capBot, core);
      grp.position.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20, -20 - Math.random() * 60);
      grp.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

      scene.add(grp);
      flyingCylindersRef.current.push({ mesh: grp, rotSpeedX: Math.random() * 0.05, rotSpeedY: Math.random() * 0.05 });
    }

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 768 ? 1.5 : 2));
      renderer.setSize(w, h);
    };
    handleResize();

    const stopLoop = observeAnimationLoop(container, () => {
      tunnelLinesRef.current.forEach(line => {
        line.position.z += 1.4;
        if (line.position.z > 15) line.position.z = -80 - Math.random() * 20;
      });

      flyingCylindersRef.current.forEach(cyl => {
        cyl.mesh.position.z += 0.7;
        cyl.mesh.rotation.x += cyl.rotSpeedX;
        cyl.mesh.rotation.y += cyl.rotSpeedY;
        if (cyl.mesh.position.z > 15) {
          cyl.mesh.position.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20, -60 - Math.random() * 20);
        }
      });
      renderer.render(scene, camera);
    });

    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      stopLoop();
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, [theme, isNearViewport]);

  return <div ref={mountRef} className="w-full h-full" />;
};

// Resize canvas and pull camera back slightly on narrow screens so 3D models stay unclipped
const bindCanvasResize = (container, camera, renderer, camX, camY, camZ) => {
  renderer.domElement.style.touchAction = 'pan-y';

  const syncSize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const zoomOut = aspect < 1.1 ? 1.1 / Math.max(aspect, 0.7) : 1;

    camera.aspect = aspect;
    camera.position.set(camX, camY * zoomOut, camZ * zoomOut);
    camera.lookAt(camX, 0, 0);
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 500 ? 1.5 : 2));
    renderer.setSize(width, height);
  };

  syncSize();
  const observer = new ResizeObserver(syncSize);
  observer.observe(container);
  return () => observer.disconnect();
};

// ==========================================
// 2. FUNCTIONAL 3D VISUALIZERS FOR EACH REGISTER
// ==========================================

// --- A. PROGRAM COUNTER (PC) 3D VISUALIZER ---
const PcVisualizer = ({ pcVal }) => {
  const mountRef = useRef(null);
  const pulseRef = useRef(null);
  const themeMatsRef = useRef(null);
  const { theme } = useTheme();
  const initialThemeRef = useRef(theme);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;
    const coreSegs = isMobile ? 12 : 16;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0.9, 1.8, 7.0);

    const grp = new THREE.Group();
    scene.add(grp);

    // PC Cylinder Capsule
    const glass = createGlassMaterial(isMobile);
    const silver = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.6, segs), glass);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.2, segs), silver);
    capTop.position.y = 1.3;
    const capBot = capTop.clone();
    capBot.position.y = -1.3;
    const pcHex = initialThemeRef.current === 'dark' ? 0x8054e8 : 0xff6b00;
    const coreMat = new THREE.MeshBasicMaterial({ color: pcHex });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.4, coreSegs), coreMat);
    grp.add(shell, capTop, capBot, core);

    // Pointer Ray to RAM
    const rayGeo = new THREE.CylinderGeometry(0.04, 0.04, 4, 8);
    const rayMat = new THREE.MeshBasicMaterial({ color: pcHex, transparent: true, opacity: 0.6 });
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.rotation.z = Math.PI / 2;
    ray.position.set(2.8, 0, 0);
    grp.add(ray);

    // Light
    const light = new THREE.PointLight(pcHex, 3, 8);
    grp.add(light);
    themeMatsRef.current = { coreMat, rayMat, light };
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));

    let pulseTimer = null;
    pulseRef.current = () => {
      light.intensity = 8;
      core.scale.set(1.4, 1.0, 1.4);
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => {
        light.intensity = 3;
        core.scale.set(1.0, 1.0, 1.0);
      }, 400);
    };

    const stopLoop = observeAnimationLoop(container, () => {
      grp.rotation.y += 0.01;
      renderer.render(scene, camera);
    });

    return () => {
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseRef.current = null;
      themeMatsRef.current = null;
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    initialThemeRef.current = theme;
    if (!themeMatsRef.current) return;
    const nextHex = theme === 'dark' ? 0x8054e8 : 0xff6b00;
    themeMatsRef.current.coreMat.color.setHex(nextHex);
    themeMatsRef.current.rayMat.color.setHex(nextHex);
    themeMatsRef.current.light.color.setHex(nextHex);
  }, [theme]);

  useEffect(() => {
    if (pulseRef.current) pulseRef.current();
  }, [pcVal]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// --- B. ADDRESS REGISTER (AR) 3D VISUALIZER ---
const ArVisualizer = ({ arAddress }) => {
  const mountRef = useRef(null);
  const laserRef = useRef(null);
  const memoryCellsRef = useRef([]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;
    const coreSegs = isMobile ? 12 : 16;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0, 2.3, 6.8);

    const grp = new THREE.Group();
    scene.add(grp);

    // AR Cylinder (Left)
    const glass = createGlassMaterial(isMobile);
    const silver = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, segs), glass);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.2, segs), silver);
    capTop.position.y = 1.2;
    const capBot = capTop.clone();
    capBot.position.y = -1.2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, coreSegs), new THREE.MeshBasicMaterial({ color: 0x1fd655 }));
    const arCyl = new THREE.Group();
    arCyl.position.set(-2.2, 0, 0);
    arCyl.add(shell, capTop, capBot, core);
    grp.add(arCyl);

    // Memory Matrix Grid (Right: 4x3 array of cells)
    const cellGeo = new THREE.BoxGeometry(0.55, 0.35, 0.55);
    const cells = [];

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const cell = new THREE.Mesh(cellGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
        cell.position.set(1.0 + c * 0.75, 1.1 - r * 0.55, 0);
        grp.add(cell);
        cells.push(cell);
      }
    }
    memoryCellsRef.current = cells;

    // Laser Beam Pointer
    const laserMat = new THREE.MeshBasicMaterial({ color: 0x1fd655 });
    const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 8), laserMat);
    laser.rotation.z = Math.PI / 2;
    laser.position.set(-0.6, 0, 0);
    grp.add(laser);
    laserRef.current = laser;

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const stopLoop = observeAnimationLoop(container, () => {
      arCyl.rotation.y += 0.01;
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    // Highlight specific memory cell based on address
    const cells = memoryCellsRef.current;
    if (!cells || cells.length === 0) return;
    const idx = (parseInt(arAddress, 16) || 0) % cells.length;
    cells.forEach((cell, i) => {
      if (i === idx) {
        cell.material.color.setHex(0x1fd655);
        cell.material.emissive.setHex(0x1fd655);
        cell.material.emissiveIntensity = 2.0;
        if (laserRef.current) {
          laserRef.current.position.y = cell.position.y;
        }
      } else {
        cell.material.color.setHex(0x1e293b);
        cell.material.emissive.setHex(0x000000);
      }
    });
  }, [arAddress]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// --- C. ACCUMULATOR (AC) 3D VISUALIZER ---
const AcVisualizer = ({ acValue }) => {
  const mountRef = useRef(null);
  const coreRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0, 0, 5.4);

    const grp = new THREE.Group();
    scene.add(grp);

    // AC Chamber
    const glass = createGlassMaterial(isMobile);
    const silver = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, segs), glass);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.2, segs), silver);
    capTop.position.y = 1.3;
    const capBot = capTop.clone();
    capBot.position.y = -1.3;

    // Glowing Math Core (Octahedron / Sphere)
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({
      color: 0xff007f,
      emissive: 0xff007f,
      emissiveIntensity: 1.5,
      metalness: 0.8
    }));
    coreRef.current = core;

    // Orbiting Data Rings
    const ringGeo = new THREE.TorusGeometry(1.4, 0.04, isMobile ? 12 : 16, isMobile ? 36 : 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff007f });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ringRef.current = ring;

    grp.add(shell, capTop, capBot, core, ring);

    const light = new THREE.PointLight(0xff007f, 4, 10);
    grp.add(light);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));

    const stopLoop = observeAnimationLoop(container, () => {
      grp.rotation.y += 0.015;
      core.rotation.x += 0.02;
      core.rotation.y += 0.03;
      ring.rotation.x += 0.02;
      ring.rotation.y -= 0.01;
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    if (!coreRef.current) return undefined;
    coreRef.current.scale.set(1.5, 1.5, 1.5);
    const timer = setTimeout(() => {
      if (coreRef.current) coreRef.current.scale.set(1.0, 1.0, 1.0);
    }, 300);
    return () => clearTimeout(timer);
  }, [acValue]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// --- D. DATA REGISTER (DR) 3D VISUALIZER ---
const DrVisualizer = ({ drValue }) => {
  const mountRef = useRef(null);
  const ledsRef = useRef([]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0, 0, 5.6);

    const grp = new THREE.Group();
    scene.add(grp);

    const glass = createGlassMaterial(isMobile);
    const silver = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.8, segs), glass);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.2, segs), silver);
    capTop.position.y = 1.4;
    const capBot = capTop.clone();
    capBot.position.y = -1.4;
    grp.add(shell, capTop, capBot);

    // Stack of 8 LED Data Disks inside DR (shared geometry)
    const diskGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.12, isMobile ? 12 : 16);
    const leds = [];
    for (let i = 0; i < 8; i++) {
      const disk = new THREE.Mesh(
        diskGeo,
        new THREE.MeshStandardMaterial({ color: 0x332200, emissive: 0x000000 })
      );
      disk.position.y = -0.9 + i * 0.26;
      grp.add(disk);
      leds.push(disk);
    }
    ledsRef.current = leds;

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const stopLoop = observeAnimationLoop(container, () => {
      grp.rotation.y += 0.01;
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    // Update internal LED disks based on 8 bits of DR value
    const leds = ledsRef.current;
    if (!leds || leds.length === 0) return;
    const num = Number(drValue) || 0;
    leds.forEach((disk, i) => {
      const bit = (num >> i) & 1;
      if (bit) {
        disk.material.color.setHex(0xffcc00);
        disk.material.emissive.setHex(0xffcc00);
        disk.material.emissiveIntensity = 2.0;
      } else {
        disk.material.color.setHex(0x332200);
        disk.material.emissive.setHex(0x000000);
      }
    });
  }, [drValue]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// --- E. INSTRUCTION REGISTER (IR) 3D VISUALIZER ---
const IrVisualizer = ({ irInstruction }) => {
  const mountRef = useRef(null);
  const segmentsRef = useRef({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0, 0, 6.0);

    const grp = new THREE.Group();
    scene.add(grp);

    // 3 Distinct Functional Segments (Split Instruction)
    // 1. Indirect Bit I (Top Segment - Purple)
    const segI = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 0.5, segs),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 1.2, metalness: 0.8 })
    );
    segI.position.y = 1.1;

    // 2. Opcode (Middle Segment - Pink)
    const segOp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 0.7, segs),
      new THREE.MeshStandardMaterial({ color: 0xff007f, emissive: 0xff007f, emissiveIntensity: 1.2, metalness: 0.8 })
    );
    segOp.position.y = 0.35;

    // 3. Address Field (Bottom Segment - Primary Accent)
    const segAddr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 1.1, segs),
      new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff6b00, emissiveIntensity: 1.2, metalness: 0.8 })
    );
    segAddr.position.y = -0.7;

    grp.add(segI, segOp, segAddr);
    segmentsRef.current = { segI, segOp, segAddr };

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const stopLoop = observeAnimationLoop(container, () => {
      grp.rotation.y += 0.012;
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    // Mechanical split animation on instruction change
    const segs = segmentsRef.current;
    if (!segs.segI) return undefined;
    segs.segI.position.y = 1.5;
    segs.segAddr.position.y = -1.1;
    const timer = setTimeout(() => {
      if (segs.segI) {
        segs.segI.position.y = 1.1;
        segs.segAddr.position.y = -0.7;
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [irInstruction]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// --- F. TEMPORARY REGISTER (TR) 3D VISUALIZER ---
const TrVisualizer = ({ isStashed }) => {
  const mountRef = useRef(null);
  const shieldRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || container.childNodes.length > 0) return;
    const isMobile = isMobileViewport();
    const segs = isMobile ? 16 : 32;
    const coreSegs = isMobile ? 12 : 16;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = createRenderer(isMobile);
    if (!renderer) return;
    container.appendChild(renderer.domElement);
    const stopResize = bindCanvasResize(container, camera, renderer, 0, 0, 5.6);

    const grp = new THREE.Group();
    scene.add(grp);

    // TR Core Cylinder
    const glass = createGlassMaterial(isMobile);
    const silver = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, segs), glass);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.2, segs), silver);
    capTop.position.y = 1.2;
    const capBot = capTop.clone();
    capBot.position.y = -1.2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, coreSegs), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    grp.add(shell, capTop, capBot, core);

    // Protective Energy Shield Barrier (Wireframe / transparent dome)
    const shieldSegs = isMobile ? 12 : 24;
    const shieldGeo = new THREE.SphereGeometry(1.6, shieldSegs, shieldSegs);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.3,
      wireframe: true,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5
    });
    const shield = new THREE.Mesh(shieldGeo, shieldMat);
    shield.scale.set(0.01, 0.01, 0.01);
    grp.add(shield);
    shieldRef.current = shield;

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const stopLoop = observeAnimationLoop(container, () => {
      grp.rotation.y += 0.01;
      shield.rotation.y -= 0.02;
      shield.rotation.x += 0.01;
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      stopResize();
      disposeScene(scene);
      disposeRenderer(renderer, container);
    };
  }, []);

  useEffect(() => {
    if (shieldRef.current) {
      if (isStashed) {
        shieldRef.current.scale.set(1.0, 1.0, 1.0);
      } else {
        shieldRef.current.scale.set(0.01, 0.01, 0.01);
      }
    }
  }, [isStashed]);

  return <div ref={mountRef} className="w-full h-[185px] sm:h-[260px] md:h-[300px] lg:h-[460px]" />;
};

// ==========================================
// 3. MAIN CPU REGISTERS PAGE
// ==========================================
const REGISTER_NAV_ITEMS = [
  { id: 'reg-pc', code: 'PC', name: 'Program Counter (PC)', activeClass: 'bg-primary/20 text-[#C2410C] dark:text-[#C084FC] border-primary/50 shadow-sm' },
  { id: 'reg-ar', code: 'AR', name: 'Address Register (AR)', activeClass: 'bg-[#1fd655]/20 text-emerald-700 dark:text-[#1fd655] border-[#1fd655]/50 shadow-sm' },
  { id: 'reg-ac', code: 'AC', name: 'Accumulator (AC)', activeClass: 'bg-[#ff007f]/20 text-[#ff007f] border-[#ff007f]/50 shadow-sm' },
  { id: 'reg-dr', code: 'DR', name: 'Data Register (DR)', activeClass: 'bg-[#ffcc00]/20 text-amber-700 dark:text-[#ffcc00] border-[#ffcc00]/50 shadow-sm' },
  { id: 'reg-ir', code: 'IR', name: 'Instruction Register (IR)', activeClass: 'bg-secondary/20 text-[#CC5500] dark:text-[#B69DFF] border-secondary/50 shadow-sm' },
  { id: 'reg-tr', code: 'TR', name: 'Temporary Register (TR)', activeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/50 shadow-sm' },
];

export default function CpuRegisters() {
  // Interactive Lab States for each register
  const [pcVal, setPcVal] = useState(0);
  const [arAddress, setArAddress] = useState("0x020");
  const [acValue, setAcValue] = useState(5);
  const [drValue, setDrValue] = useState(42);
  const [irInstruction, setIrInstruction] = useState("ADD 0x120");
  const [isStashed, setIsStashed] = useState(false);

  const registersListRef = useRef(null);
  const isRegStageNear = useNearViewport(registersListRef, '450px 0px');
  const [activeReg, setActiveReg] = useState('reg-pc');
  const [showSideNav, setShowSideNav] = useState(false);

  // Show the floating side rail only while viewing the single-register simulator stage
  useEffect(() => {
    const stageEl = registersListRef.current;
    if (!stageEl) return;

    const stageObserver = new IntersectionObserver(
      ([entry]) => setShowSideNav(entry.isIntersecting),
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    stageObserver.observe(stageEl);

    return () => stageObserver.disconnect();
  }, []);

  const activeIndex = REGISTER_NAV_ITEMS.findIndex((r) => r.id === activeReg);

  const openRegisterInSim = (id) => {
    setActiveReg(id);
    registersListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToRegisterSection = () => {
    document.getElementById('register-file')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToRegisterSim = () => {
    registersListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const goPrevRegister = () => {
    const prevIdx = (activeIndex - 1 + REGISTER_NAV_ITEMS.length) % REGISTER_NAV_ITEMS.length;
    setActiveReg(REGISTER_NAV_ITEMS[prevIdx].id);
  };

  const goNextRegister = () => {
    const nextIdx = (activeIndex + 1) % REGISTER_NAV_ITEMS.length;
    setActiveReg(REGISTER_NAV_ITEMS[nextIdx].id);
  };

  // Track horizontal touch swipes on mobile/tablet without interfering with vertical scroll
  const touchStartRef = useRef({ x: 0, y: 0 });

  const handleTouchStart = (e) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNextRegister();
      else goPrevRegister();
    }
  };

  return (
    <div className="w-full bg-background overflow-x-hidden">
      {/* Intro Space (Warp Speed Tunnel Animation) */}
      <div
        onClick={scrollToRegisterSection}
        className="w-full h-[100svh] flex flex-col items-center justify-center relative overflow-hidden border-b border-borderLine cursor-pointer"
      >
        <div className="absolute inset-0 z-0">
          <IntroAnimation />
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="z-10 text-center px-4"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollToRegisterSection();
            }}
            aria-label="Scroll to Register File section"
            className="font-mono text-base sm:text-xl md:text-2xl font-bold tracking-[0.28em] sm:tracking-[0.5em] text-[#C2410C] dark:text-[#C084FC] drop-shadow-[0_0_20px_var(--accent-primary)] hover:scale-105 active:scale-95 transition-transform cursor-pointer px-5 py-3"
          >
            ENTERING CORE
          </button>
        </motion.div>
      </div>

      {/* INTRODUCTORY CARD: The Register Architecture & Forging Sequence */}
      <div id="register-file" className="lg:min-h-screen flex flex-col items-center justify-center gap-4 2xl:gap-6 pt-20 pb-24 px-4 sm:px-6 relative z-10 border-b border-borderLine">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="module-hero-card w-full max-w-4xl bg-card/80 backdrop-blur-2xl border border-borderLine p-5 sm:p-7 2xl:p-10 rounded-2xl sm:rounded-3xl shadow-2xl space-y-3.5 sm:space-y-4 2xl:space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-borderLine pb-3">
            <span className="font-mono text-primary font-bold text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest px-2.5 sm:px-3 py-1 rounded-xl sm:rounded-full bg-primary/10 border border-primary/20">
              [ PHASE 01 : INTERNAL MICROARCHITECTURE ]
            </span>
            <span className="text-[11px] sm:text-xs font-mono text-textMuted">
              SYSTEM STATUS: FORGING DATAPATH
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl 2xl:text-5xl font-bold tracking-tight text-textMain">
              The Register File: <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF6B00] via-[#FF8A00] to-[#CC5500] dark:from-[#C084FC] dark:via-[#8054E8] dark:to-[#512DA8]">Fast Storage at the Core.</span>
            </h2>
            <p className="text-sm sm:text-base 2xl:text-lg text-textMuted leading-relaxed">
              To forge a functioning processor, we must first establish its <strong>internal register file</strong>.
            </p>
          </div>

          {/* Educational Insight Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
            <div className="p-3.5 sm:p-4 2xl:p-5 rounded-xl sm:rounded-2xl bg-background/60 border border-borderLine space-y-1.5">
              <div className="text-[11px] sm:text-xs font-mono font-bold text-primary flex items-center gap-2">
                <Layers size={14} className="shrink-0" /> THE SPEED GAP & VON NEUMANN BOTTLENECK
              </div>
              <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                Accessing main memory (RAM) takes dozens of clock cycles. To operate at high frequencies, the processor relies on local flip-flop registers embedded directly beside the arithmetic unit with zero-wait-state access.
              </p>
            </div>

            <div className="p-3.5 sm:p-4 2xl:p-5 rounded-xl sm:rounded-2xl bg-background/60 border border-borderLine space-y-1.5">
              <div className="text-[11px] sm:text-xs font-mono font-bold text-secondary flex items-center gap-2">
                <Zap size={14} className="shrink-0" /> THE 6-STAGE DATAPATH SEQUENCE
              </div>
              <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                Data flows through a coordinated pipeline: <span className="text-[#C2410C] dark:text-[#C084FC] font-mono">PC</span> (Fetch) &rarr; <span className="text-[#1fd655] font-mono">AR</span> (Latch) &rarr; <span className="text-[#ffcc00] font-mono">DR</span> (Buffer) &rarr; <span className="text-[#ff007f] font-mono">AC</span> (Calculate) &rarr; <span className="text-[#CC5500] dark:text-[#B69DFF] font-mono">IR</span> (Decode) &rarr; <span className="text-amber-600 dark:text-amber-400 font-mono">TR</span> (Hold).
              </p>
            </div>
          </div>

          {/* Interactive Pipeline Roadmap */}
          <div className="pt-2">
            <div className="text-xs font-mono text-textMuted mb-2">DATAPATH PIPELINE REGISTERS:</div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono text-xs">
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-pc')}
                className="p-2.5 rounded-xl bg-primary/10 border border-primary/30 text-[#C2410C] dark:text-[#C084FC] hover:bg-primary/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">PC</div>
                <div className="text-[10px] opacity-80">Pointer</div>
              </button>
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-ar')}
                className="p-2.5 rounded-xl bg-[#1fd655]/10 border border-[#1fd655]/30 text-[#1fd655] hover:bg-[#1fd655]/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">AR</div>
                <div className="text-[10px] opacity-80">Address</div>
              </button>
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-dr')}
                className="p-2.5 rounded-xl bg-[#ffcc00]/10 border border-[#ffcc00]/30 text-[#ffcc00] hover:bg-[#ffcc00]/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">DR</div>
                <div className="text-[10px] opacity-80">Operand</div>
              </button>
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-ac')}
                className="p-2.5 rounded-xl bg-[#ff007f]/10 border border-[#ff007f]/30 text-[#ff007f] hover:bg-[#ff007f]/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">AC</div>
                <div className="text-[10px] opacity-80">Math Core</div>
              </button>
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-ir')}
                className="p-2.5 rounded-xl bg-[#8b5cf6]/10 border border-[#8b5cf6]/30 text-[#8b5cf6] hover:bg-[#8b5cf6]/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">IR</div>
                <div className="text-[10px] opacity-80">Decoder</div>
              </button>
              <button
                type="button"
                onClick={() => openRegisterInSim('reg-tr')}
                className="p-2.5 rounded-xl bg-[#06b6d4]/10 border border-[#06b6d4]/30 text-[#06b6d4] hover:bg-[#06b6d4]/20 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <div className="font-bold">TR</div>
                <div className="text-[10px] opacity-80">Scratchpad</div>
              </button>
            </div>
          </div>
        </motion.div>

        <button
          type="button"
          onClick={scrollToRegisterSim}
          className="inline-flex items-center gap-2.5 px-7 py-3 min-h-[44px] rounded-full bg-gradient-to-r from-[#FF6B00] to-[#CC5500] dark:from-[#8054E8] dark:to-[#512DA8] text-white font-mono font-bold text-xs uppercase tracking-wider shadow-[0_0_24px_var(--accent-primary-glow)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer"
        >
          <Play size={14} className="fill-current" />
          <span>Launch Register Simulator</span>
          <ArrowDown size={14} />
        </button>
      </div>

      {/* Floating Left Register Switcher Sidebar (Desktop >= 1280px) */}
      <aside
        aria-label="Register navigation"
        className={`hidden xl:flex fixed left-4 top-1/2 -translate-y-1/2 z-30 flex-col gap-1.5 bg-card/90 backdrop-blur-xl border border-borderLine p-2 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.35)] font-mono transition-all duration-300 ${
          showSideNav ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'
        }`}
      >
        <span className="text-[9px] text-textMuted text-center tracking-widest uppercase pb-1 border-b border-borderLine">
          REGS
        </span>
        {REGISTER_NAV_ITEMS.map((reg) => (
          <button
            key={reg.id}
            type="button"
            onClick={() => setActiveReg(reg.id)}
            title={reg.name}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all text-center ${
              activeReg === reg.id
                ? reg.activeClass
                : 'border-transparent text-textMuted hover:text-textMain hover:bg-background/60'
            }`}
          >
            {reg.code}
          </button>
        ))}
      </aside>

      {/* FULL-VIEWPORT SINGLE REGISTER SIMULATOR STAGE */}
      <div
        ref={registersListRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="min-h-[100svh] flex flex-col items-center justify-center pt-[76px] pb-24 px-4 sm:px-6 xl:pl-24 xl:pr-8 border-b border-borderLine"
      >
        {/* Compact register switcher for screens < 1280px where the left rail is hidden */}
        <div className="flex xl:hidden flex-wrap items-center justify-center gap-1 sm:gap-1.5 mb-2 sm:mb-4 bg-card/80 backdrop-blur-xl border border-borderLine p-1 sm:p-1.5 rounded-2xl font-mono max-w-full">
          {REGISTER_NAV_ITEMS.map((reg) => (
            <button
              key={reg.id}
              type="button"
              onClick={() => setActiveReg(reg.id)}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 min-h-[34px] sm:min-h-[36px] rounded-xl text-xs font-bold border transition-all ${
                activeReg === reg.id
                  ? reg.activeClass
                  : 'border-transparent text-textMuted hover:text-textMain'
              }`}
            >
              {reg.code}
            </button>
          ))}
        </div>

        {/* Mobile/tablet (<1024px) keeps left/right middle arrows; desktop (>=1024px) uses Prev/Next below */}
        <div className="relative w-full max-w-[1520px] mx-auto">
          <button
            type="button"
            onClick={goPrevRegister}
            aria-label="Previous register"
            className="flex lg:hidden absolute left-0 top-[92px] sm:top-[130px] md:top-[150px] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-card/85 backdrop-blur-xl border border-borderLine text-textMuted hover:text-textMain hover:border-primary/60 shadow-lg items-center justify-center transition-all cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={goNextRegister}
            aria-label="Next register"
            className="flex lg:hidden absolute right-0 top-[92px] sm:top-[130px] md:top-[150px] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-card/85 backdrop-blur-xl border border-borderLine text-textMuted hover:text-textMain hover:border-primary/60 shadow-lg items-center justify-center transition-all cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>

          <motion.div
            key={activeReg}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22 }}
            className="w-full"
          >
          {/* 1. PROGRAM COUNTER (PC) */}
          {activeReg === 'reg-pc' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-primary/20 text-[#C2410C] dark:text-[#C084FC] shrink-0">
                          <Navigation size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Program Counter (PC)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">1 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      Holds the memory address of the next instruction to be fetched. It automatically advances sequentially after each instruction fetch cycle.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">Current Address:</span>
                      <span className="text-[#C2410C] dark:text-[#C084FC] font-bold text-xl">0x{pcVal.toString(16).toUpperCase().padStart(3, '0')}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm border-t border-borderLine pt-3">
                      <span className="text-textMuted">Instruction Ptr:</span>
                      <span className="text-textMain font-semibold">Memory Slot #{pcVal}</span>
                    </div>
                    <div className="pt-2 flex gap-2.5">
                      <button 
                        onClick={() => setPcVal(prev => (prev + 1) & 0xFFF)}
                        className="flex-1 py-3 px-4 bg-primary/20 hover:bg-primary/30 border border-primary/40 text-[#C2410C] dark:text-[#C084FC] text-xs md:text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
                      >
                        <Play size={15} /> FETCH NEXT (PC++)
                      </button>
                      <button 
                        onClick={() => setPcVal(0)}
                        className="p-3 border border-borderLine bg-background/50 hover:bg-red-500/20 text-textMuted hover:text-red-400 rounded-xl transition-all"
                        title="Reset PC"
                      >
                        <RotateCcw size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <PcVisualizer pcVal={pcVal} />}
              </div>
            </div>
          )}

          {/* 2. ADDRESS REGISTER (AR) */}
          {activeReg === 'reg-ar' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-[#1fd655]/20 text-[#1fd655] shrink-0">
                          <MapPin size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Address Register (AR)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">2 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      Locks onto the direct 12-bit physical address in memory for read/write operations. The green pointer laser shows AR latching onto a target memory cell.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">Latched Address:</span>
                      <span className="text-[#1fd655] font-bold text-xl">{arAddress}</span>
                    </div>
                    <div className="text-xs md:text-sm text-textMuted">Select Target Memory Address:</div>
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {['0x020', '0x08A', '0x1F4', '0x3A0'].map(addr => (
                        <button
                          key={addr}
                          onClick={() => setArAddress(addr)}
                          className={`py-3 text-xs md:text-sm rounded-xl border transition-all ${
                            arAddress === addr 
                              ? 'bg-[#1fd655]/20 border-[#1fd655] text-[#1fd655] font-bold' 
                              : 'bg-background border-borderLine text-textMuted hover:text-textMain'
                          }`}
                        >
                          {addr}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <ArVisualizer arAddress={arAddress} />}
              </div>
            </div>
          )}

          {/* 3. ACCUMULATOR (AC) */}
          {activeReg === 'reg-ac' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-[#ff007f]/20 text-[#ff007f] shrink-0">
                          <Activity size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Accumulator (AC)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">3 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      The primary processor calculation register. The ALU constantly pulls operands from it and dumps arithmetic & logic results back into the accumulator.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">AC Decimal:</span>
                      <span className="text-[#ff007f] font-bold text-2xl">{acValue}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm border-t border-borderLine pt-3">
                      <span className="text-textMuted">Binary Output:</span>
                      <span className="text-textMain font-bold tracking-wider">{acValue.toString(2).padStart(8, '0')}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 pt-2">
                      <button onClick={() => setAcValue(v => (v + 1) & 0xFF)} className="py-3 bg-background border border-borderLine hover:border-[#ff007f] hover:text-[#ff007f] text-xs md:text-sm font-bold rounded-xl transition-all">+1</button>
                      <button onClick={() => setAcValue(v => (v + 5) & 0xFF)} className="py-3 bg-background border border-borderLine hover:border-[#ff007f] hover:text-[#ff007f] text-xs md:text-sm font-bold rounded-xl transition-all">+5</button>
                      <button onClick={() => setAcValue(v => (v * 2) & 0xFF)} className="py-3 bg-background border border-borderLine hover:border-[#ff007f] hover:text-[#ff007f] text-xs md:text-sm font-bold rounded-xl transition-all">x2</button>
                      <button onClick={() => setAcValue(0)} className="py-3 bg-background border border-borderLine hover:border-red-500 hover:text-red-400 text-xs md:text-sm font-bold rounded-xl transition-all">CLR</button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <AcVisualizer acValue={acValue} />}
              </div>
            </div>
          )}

          {/* 4. DATA REGISTER (DR) */}
          {activeReg === 'reg-dr' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-[#ffcc00]/20 text-[#ffcc00] shrink-0">
                          <Database size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Data Register (DR)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">4 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      Acts as a high-speed buffer for memory operands. When data is pulled out of RAM, it rests inside the DR chamber before the ALU executes computations.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">Buffered Byte:</span>
                      <span className="text-[#ffcc00] font-bold text-xl">0x{drValue.toString(16).toUpperCase().padStart(2, '0')} ({drValue})</span>
                    </div>
                    <div className="flex justify-between items-center text-sm border-t border-borderLine pt-3">
                      <span className="text-textMuted">8-Bit Bitstream:</span>
                      <span className="text-textMain font-bold tracking-wider">{drValue.toString(2).padStart(8, '0')}</span>
                    </div>
                    <div className="pt-2 flex gap-2">
                      <button 
                        onClick={() => setDrValue(Math.floor(Math.random() * 256))}
                        className="flex-1 py-3 px-4 bg-[#ffcc00]/20 hover:bg-[#ffcc00]/30 border border-[#ffcc00]/40 text-[#ffcc00] text-xs md:text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
                      >
                        <Zap size={15} /> FETCH RANDOM OPERAND
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <DrVisualizer drValue={drValue} />}
              </div>
            </div>
          )}

          {/* 5. INSTRUCTION REGISTER (IR) */}
          {activeReg === 'reg-ir' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-[#8b5cf6]/20 text-[#8b5cf6] shrink-0">
                          <Code size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Instruction Register (IR)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">5 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      Holds the fetched 16-bit instruction word. The 3D cylinder splits mechanically into Addressing Mode [I], Operation Code [Opcode], and Memory Address.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">Instruction Word:</span>
                      <span className="text-[#8b5cf6] font-bold text-xl">{irInstruction}</span>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                      <div className="p-2.5 rounded-xl bg-[#8b5cf6]/20 border border-[#8b5cf6]/40 text-[#8b5cf6]">
                        <div className="font-bold">I (Bit 15)</div>
                        <div>Direct (0)</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#ff007f]/20 border border-[#ff007f]/40 text-[#ff007f]">
                        <div className="font-bold">OP (14-12)</div>
                        <div>{irInstruction.split(' ')[0]}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-primary/20 border border-primary/40 text-[#C2410C] dark:text-[#C084FC]">
                        <div className="font-bold">ADDR (11-0)</div>
                        <div>{irInstruction.split(' ')[1]}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      {['ADD 0x120', 'LDA 0x200', 'BUN 0x050'].map(inst => (
                        <button
                          key={inst}
                          onClick={() => setIrInstruction(inst)}
                          className={`py-2.5 text-xs md:text-sm rounded-xl border transition-all ${
                            irInstruction === inst 
                              ? 'bg-[#8b5cf6]/20 border-[#8b5cf6] text-[#8b5cf6] font-bold' 
                              : 'bg-background border-borderLine text-textMuted hover:text-textMain'
                          }`}
                        >
                          {inst.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <IrVisualizer irInstruction={irInstruction} />}
              </div>
            </div>
          )}

          {/* 6. TEMPORARY REGISTER (TR) */}
          {activeReg === 'reg-tr' && (
            <div className="flex flex-col-reverse lg:flex-row items-center justify-between gap-2 sm:gap-5 lg:gap-14">
              <div className="w-full max-w-2xl lg:max-w-none lg:w-[52%] flex">
                <div className="w-full bg-card/70 backdrop-blur-xl border border-borderLine p-4 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <div className="p-2.5 rounded-xl bg-[#06b6d4]/20 text-[#06b6d4] shrink-0">
                          <Shield size={24} />
                        </div>
                        <h3 className="font-mono font-bold text-base sm:text-2xl lg:text-3xl text-textMain">Temporary Register (TR)</h3>
                      </div>
                      <span className="font-mono text-xs text-textMuted whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full bg-background/70 border border-borderLine">6 / 6</span>
                    </div>
                    <p className="text-xs sm:text-sm md:text-base text-textMuted leading-relaxed mb-3 sm:mb-6">
                      Provides a protected scratchpad chamber for in-flight intermediate values during multi-step micro-operations without corrupting primary registers.
                    </p>
                  </div>
                  
                  <div className="bg-background/80 p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-borderLine space-y-2.5 sm:space-y-4 font-mono">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-textMuted">Chamber Status:</span>
                      <span className={isStashed ? "text-[#06b6d4] font-bold" : "text-textMuted"}>
                        {isStashed ? "[DATA SHIELDED & STASHED]" : "[EMPTY / READY]"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm border-t border-borderLine pt-3">
                      <span className="text-textMuted">Stored Word:</span>
                      <span className="text-textMain font-bold">{isStashed ? "0x9B1C (Active)" : "--"}</span>
                    </div>
                    <div className="pt-2 flex gap-2">
                      <button 
                        onClick={() => setIsStashed(prev => !prev)}
                        className={`w-full py-3 px-4 text-xs md:text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
                          isStashed 
                            ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30' 
                            : 'bg-[#06b6d4]/20 border border-[#06b6d4]/40 text-[#06b6d4] hover:bg-[#06b6d4]/30'
                        }`}
                      >
                        <Shield size={15} /> {isStashed ? "RESTORE DATA TO BUS" : "STASH IN-FLIGHT VALUE"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full lg:w-[48%] flex items-center justify-center">
                {isRegStageNear && <TrVisualizer isStashed={isStashed} />}
              </div>
            </div>
          )}
          </motion.div>

          <div className="hidden lg:flex mt-8 items-center justify-center gap-3 font-mono">
            <button
              type="button"
              onClick={goPrevRegister}
              aria-label="Previous register"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-full bg-card/85 backdrop-blur-xl border border-borderLine text-textMuted hover:text-textMain hover:border-primary/60 shadow-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer"
            >
              <ChevronLeft size={16} />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={goNextRegister}
              aria-label="Next register"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-full bg-card/85 backdrop-blur-xl border border-borderLine text-textMuted hover:text-textMain hover:border-primary/60 shadow-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}