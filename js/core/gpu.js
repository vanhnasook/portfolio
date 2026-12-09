/**
 * Shared WebGL renderer lifecycle, geometry pooling/merging, and cleanup helpers.
 */
export function createRenderer(
  THREE,
  canvas,
  { antialias = true, alpha = false, dprCap = 1.5, onContextLost } = {}
) {
  if (!THREE || !canvas) return null;
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias,
      alpha,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));

  const handleContextLost = (event) => {
    event.preventDefault();
    if (typeof onContextLost === 'function') {
      onContextLost();
    }
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  return {
    renderer,
    setDprCap(nextCap) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nextCap));
    },
    cleanupListener() {
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
    },
  };
}

/**
 * Merges an array of non-indexed BufferGeometries (e.g. EdgesGeometry or line pairs)
 * into a single BufferGeometry so all segments sharing one material render in 1 draw call.
 * Disposes each source geometry after copying.
 */
export function mergeLineGeometries(THREE, geometries) {
  let totalFloats = 0;
  for (let i = 0; i < geometries.length; i += 1) {
    const pos = geometries[i].getAttribute('position');
    if (pos) totalFloats += pos.array.length;
  }

  const merged = new Float32Array(totalFloats);
  let offset = 0;
  for (let i = 0; i < geometries.length; i += 1) {
    const pos = geometries[i].getAttribute('position');
    if (pos) {
      merged.set(pos.array, offset);
      offset += pos.array.length;
    }
    geometries[i].dispose();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  return geometry;
}

/**
 * Recursively disposes geometries, materials, and textures under an Object3D.
 */
export function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < list.length; i += 1) {
        const mat = list[i];
        materials.add(mat);
        for (const key in mat) {
          const val = mat[key];
          if (val && typeof val === 'object' && val.isTexture) {
            textures.add(val);
          }
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

/**
 * Aggregates WebGL renderer.info stats across active modules.
 */
export function aggregateStats(modules) {
  let drawCalls = 0;
  let textures = 0;
  let geometries = 0;
  let active = 0;

  for (let i = 0; i < modules.length; i += 1) {
    const mod = modules[i];
    if (!mod || typeof mod.getStats !== 'function') continue;
    const s = mod.getStats();
    if (!s) continue;
    active += 1;
    drawCalls += s.drawCalls || 0;
    textures += s.textures || 0;
    geometries += s.geometries || 0;
  }

  if (active === 0) return null;
  return { drawCalls, textures, geometries };
}
