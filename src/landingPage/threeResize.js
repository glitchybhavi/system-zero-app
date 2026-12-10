export function fitCameraToContainer(camera, renderer, container, baseFov) {
  if (!container) return;
  const width = container.clientWidth || 1;
  const height = container.clientHeight || 1;
  const aspect = width / height;

  camera.aspect = aspect;
  // Widen FOV slightly in portrait/narrow containers so models stay inside the frame
  camera.fov = aspect < 1 ? Math.min(75, baseFov / Math.max(aspect, 0.65)) : baseFov;
  camera.updateProjectionMatrix();

  const maxRatio = window.innerWidth <= 600 ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'pan-y';
}
