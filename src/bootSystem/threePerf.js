import * as THREE from 'three';

export function isMobileViewport() {
  return window.innerWidth < 768;
}

export function createRenderer(isMobile) {
  return new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: true,
    powerPreference: isMobile ? 'low-power' : 'default',
  });
}

export function createGlassMaterial(isMobile, options = {}) {
  const {
    color = 0xffffff,
    opacity = 0.28,
    desktopOpacity,
    roughness = 0.1,
    thickness,
    ior = 1.5,
  } = options;

  // Avoid Three.js's extra transmission refraction render pass on phones
  if (isMobile) {
    return new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity,
      roughness,
      metalness: 0.1,
    });
  }

  const params = {
    color,
    transmission: 0.9,
    transparent: true,
    roughness,
    ior,
  };
  if (thickness !== undefined) params.thickness = thickness;
  if (desktopOpacity !== undefined) params.opacity = desktopOpacity;

  return new THREE.MeshPhysicalMaterial(params);
}

// Run requestAnimationFrame only while the canvas is near or inside the viewport
export function observeAnimationLoop(element, onFrame, onResume) {
  let reqId = null;
  let visible = false;

  const tick = () => {
    if (!visible) return;
    reqId = requestAnimationFrame(tick);
    onFrame();
  };

  onFrame();

  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible && reqId === null) {
        if (onResume) onResume();
        tick();
      } else if (!visible && reqId !== null) {
        cancelAnimationFrame(reqId);
        reqId = null;
      }
    },
    { rootMargin: '150px 0px' }
  );

  observer.observe(element);

  return () => {
    visible = false;
    observer.disconnect();
    if (reqId !== null) cancelAnimationFrame(reqId);
  };
}

export function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  scene.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      list.forEach((mat) => {
        materials.add(mat);
        if (mat.map) textures.add(mat.map);
        if (mat.emissiveMap) textures.add(mat.emissiveMap);
      });
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}
