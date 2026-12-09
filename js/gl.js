/**
 * Hero 3D Stage ("Creative Studio Orbit") — Dependency-injected ES module.
 * Features:
 * - Pooled curved PlaneGeometry showcase for .card[data-featured]
 * - 3D Cinema Aperture & 24fps Timecode Ring (Video Editing craft artifact)
 * - 3D Golden-Ratio Packaging Prism (Graphic & Brand Design craft artifact)
 * - Studio key/rim/fill lighting + seeded atmospheric dust
 * - IntersectionObserver + modal pause + reduced/freeze on-demand rendering
 */
import { EVENTS } from 'app/core/bus.js';
import { createRenderer, mergeLineGeometries, disposeObject3D } from 'app/core/gpu.js';

function createCurvedPanelGeometry(THREE, width, height, radius, segX) {
  const geo = new THREE.PlaneGeometry(width, height, segX, 1);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k += 1) {
    const x = pos.getX(k);
    const th = x / radius;
    pos.setX(k, Math.sin(th) * radius);
    pos.setZ(k, Math.cos(th) * radius - radius);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBorderGeometry(THREE, width, height, radius, segX) {
  const pts = [];
  const halfW = width * 0.51;
  const halfH = height * 0.508;
  const addPoint = (x, y) => {
    const th = x / radius;
    pts.push(Math.sin(th) * radius, y, Math.cos(th) * radius - radius + 0.012);
  };
  // Top edge (left -> right)
  for (let i = 0; i < segX; i += 1) {
    addPoint(-halfW + (i / segX) * halfW * 2, halfH);
    addPoint(-halfW + ((i + 1) / segX) * halfW * 2, halfH);
  }
  // Bottom edge (right -> left)
  for (let i = 0; i < segX; i += 1) {
    addPoint(halfW - (i / segX) * halfW * 2, -halfH);
    addPoint(halfW - ((i + 1) / segX) * halfW * 2, -halfH);
  }
  // Left and right vertical edges
  addPoint(-halfW, -halfH);
  addPoint(-halfW, halfH);
  addPoint(halfW, -halfH);
  addPoint(halfW, halfH);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

function createPackagingPrismLines(THREE, size) {
  const geos = [];
  const cube = new THREE.BoxGeometry(size, size, size);
  geos.push(new THREE.EdgesGeometry(cube, 1));
  cube.dispose();

  // Golden-ratio internal guide lines (phi = 0.618)
  const h = size * 0.5;
  const g = size * (0.618 - 0.5);
  const guide = new THREE.BufferGeometry();
  guide.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        // Front face golden vertical & horizontal divisions
        g, -h, h, g, h, h,
        -h, g, h, h, g, h,
        // Back face mirror
        -g, -h, -h, -g, h, -h,
        -h, -g, -h, h, -g, -h,
        // Diagonal brace across top face
        -h, h, -h, h, h, h,
      ],
      3
    )
  );
  geos.push(guide);
  return mergeLineGeometries(THREE, geos);
}

async function createTimecodeTexture(THREE) {
  try {
    if (document.fonts && typeof document.fonts.load === 'function') {
      await Promise.race([
        document.fonts.load('600 28px Inter'),
        new Promise((r) => window.setTimeout(r, 400)),
      ]);
    }
  } catch {
    // Fallback to system sans-serif if font load rejects
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(28, 25, 23, 0.86)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 248, 36, 18);
  ctx.fill();

  ctx.strokeStyle = 'rgba(183, 121, 31, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle REC indicator dot
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(26, 24, 5, 0, Math.PI * 2);
  ctx.fill();

  // Decorative timecode digits (non-translatable)
  ctx.fillStyle = '#f5f1ea';
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('24FPS · 00:24:08', 42, 24.5);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export async function init({
  THREE,
  tier,
  config,
  flags,
  rng,
  clock,
  scroll,
  bus,
  onContextLost,
}) {
  const stage = document.getElementById('stage');
  const canvas = stage ? stage.querySelector('canvas') : null;
  if (!stage || !canvas) return null;

  const gpuCtx = createRenderer(THREE, canvas, {
    antialias: config.heroAA,
    alpha: true,
    dprCap: config.heroDpr,
    onContextLost,
  });
  if (!gpuCtx) return null;

  const { renderer, setDprCap, cleanupListener } = gpuCtx;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf5f1ea, 11.5, 20);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.55, 10.9);

  // Studio Lighting (Warm Key + Terracotta Rim + Heritage Gold Fill)
  const ambientLight = new THREE.AmbientLight(0xfff8ee, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.15);
  keyLight.position.set(-5, 7, 8);
  const rimLight = new THREE.PointLight(0xea580c, 1.5, 16);
  rimLight.position.set(5.5, 2.2, -3.2);
  const fillLight = new THREE.PointLight(0xb7791f, 1.0, 14);
  fillLight.position.set(-4.2, -3.2, 4.5);
  scene.add(ambientLight, keyLight, rimLight, fillLight);

  const group = new THREE.Group();
  scene.add(group);

  const R = 3;
  const W = 1.5;
  const H = 1.875;
  const isFull = config.craftDetail === 'full';
  const panelSegX = isFull ? 24 : 14;
  const torusSegs = isFull ? 140 : 72;

  // Declare interaction & animation state before async font/texture loads (prevents TDZ)
  let activeTier = tier;
  let autoActive = config.heroAuto && !flags.freeze;
  let autoSpeed = autoActive ? 0.16 : 0; // rad/sec
  let rot = 0;
  let vel = autoSpeed;
  let drag = false;
  let lastX = 0;
  let moved = 0;
  let tx = 0;
  let ty = 0;
  let mx = 0;
  let my = 0;
  let hovered = null;
  let inView = true;
  let modalOpen = false;
  let stageTime = 0;
  let sceneReady = false;

  // 1. Pooled Curved Showcase Panels (1 shared PlaneGeometry + 1 shared border geometry)
  const sharedPanelGeo = createCurvedPanelGeometry(THREE, W, H, R, panelSegX);
  const sharedBorderGeo = createCurvedBorderGeometry(THREE, W, H, R, 12);

  const items = [...document.querySelectorAll('.card[data-featured]')].map((c) => ({
    src: c.querySelector('img')?.src || c.dataset.img || '',
    el: c,
  }));

  const N = Math.max(1, items.length);
  const meshes = [];
  const loader = new THREE.TextureLoader();
  let loadedCount = 0;
  let resolveFirstTexture;
  const firstTextureReady = new Promise((resolve) => {
    resolveFirstTexture = resolve;
  });

  const markReady = () => {
    if (!stage.classList.contains('ready')) {
      stage.classList.add('ready');
      stage.dataset.state = 'ready';
    }
    if (resolveFirstTexture) {
      resolveFirstTexture();
      resolveFirstTexture = null;
    }
  };

  items.forEach((it, i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xddd5c9,
      roughness: 0.65,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });

    const borderMat = new THREE.LineBasicMaterial({
      color: 0xb7791f,
      transparent: true,
      opacity: 0.14,
    });

    loader.load(
      it.src,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const ar = tex.image.width / Math.max(1, tex.image.height);
        const pa = W / H;
        if (ar > pa) {
          tex.repeat.set(pa / ar, 1);
          tex.offset.set((1 - pa / ar) / 2, 0);
        } else {
          tex.repeat.set(1, ar / pa);
          tex.offset.set(0, (1 - ar / pa) / 2);
        }
        mat.map = tex;
        mat.color.set(0xffffff);
        mat.emissive.set(0xffffff);
        mat.emissiveMap = tex;
        mat.emissiveIntensity = 0.48;
        mat.needsUpdate = true;
        loadedCount += 1;
        if (loadedCount === 1) markReady();
        if (sceneReady && !autoActive) renderFrame(0);
      },
      undefined,
      () => {
        markReady();
      }
    );

    const panelHolder = new THREE.Group();
    panelHolder.position.z = R;

    const mesh = new THREE.Mesh(sharedPanelGeo, mat);
    mesh.userData = {
      ...it,
      holder: panelHolder,
      borderMat,
      hoverAmt: 0,
    };

    const border = new THREE.LineSegments(sharedBorderGeo, borderMat);
    panelHolder.add(mesh, border);

    const pivot = new THREE.Group();
    pivot.rotation.y = (i / N) * Math.PI * 2;
    pivot.add(panelHolder);
    group.add(pivot);
    meshes.push(mesh);
  });

  // 2. Video Editing Artifact — 3D Cinema Aperture & 24fps Timecode Ring
  const timecodeGroup = new THREE.Group();
  timecodeGroup.position.y = H / 2 + 0.28;
  group.add(timecodeGroup);

  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.42,
    metalness: 0.38,
  });
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.42, 0.014, 10, torusSegs),
    outerRingMat
  );
  outerRing.rotation.x = Math.PI / 2;
  timecodeGroup.add(outerRing);

  // 24fps cinema frame ticks in 1 single InstancedMesh
  const tickCount = 24;
  const tickGeo = new THREE.BoxGeometry(0.018, 0.095, 0.018);
  const tickMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tickInst = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
  const dummy = new THREE.Object3D();
  const cCharcoal = new THREE.Color(0x1c1917);
  const cAccent = new THREE.Color(0xc2410c);
  const cGold = new THREE.Color(0xb7791f);

  for (let i = 0; i < tickCount; i += 1) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const rad = R + 0.42;
    dummy.position.set(Math.sin(angle) * rad, 0.055, Math.cos(angle) * rad);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(1, isMajor ? 1.55 : 0.85, 1);
    dummy.updateMatrix();
    tickInst.setMatrixAt(i, dummy.matrix);
    tickInst.setColorAt(i, isMajor ? (i === 0 ? cAccent : cGold) : cCharcoal);
  }
  tickInst.instanceMatrix.needsUpdate = true;
  if (tickInst.instanceColor) tickInst.instanceColor.needsUpdate = true;
  timecodeGroup.add(tickInst);

  // Decorative floating 24fps timecode badge (single sprite, waits for Inter font)
  let timecodeSprite = null;
  const tcTexture = await createTimecodeTexture(THREE);
  if (tcTexture) {
    const tcMat = new THREE.SpriteMaterial({
      map: tcTexture,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    timecodeSprite = new THREE.Sprite(tcMat);
    timecodeSprite.scale.set(1.22, 0.23, 1);
    timecodeSprite.position.set(0, 0.25, R + 0.42);
    timecodeGroup.add(timecodeSprite);
  }

  // Bottom Inner Aperture Accent Arc (Terracotta + pulsing REC dot)
  const apertureGroup = new THREE.Group();
  apertureGroup.position.y = -H / 2 - 0.26;
  group.add(apertureGroup);

  const bottomDarkRing = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.42, 0.008, 8, torusSegs),
    outerRingMat
  );
  bottomDarkRing.rotation.x = Math.PI / 2;
  apertureGroup.add(bottomDarkRing);

  const arcAngle = Math.PI * 1.35;
  const apertureArcMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    emissive: 0xc2410c,
    emissiveIntensity: 0.22,
    roughness: 0.38,
    metalness: 0.25,
  });
  const apertureArc = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.34, 0.017, 10, Math.round(torusSegs * 0.7), arcAngle),
    apertureArcMat
  );
  apertureArc.rotation.x = Math.PI / 2;
  apertureGroup.add(apertureArc);

  const recDotMat = new THREE.MeshBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.95,
  });
  const recDot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), recDotMat);
  recDot.position.set(
    Math.cos(arcAngle) * (R + 0.34),
    0,
    Math.sin(arcAngle) * (R + 0.34)
  );
  apertureGroup.add(recDot);

  // 3. Graphic & Brand Design Artifact — 3D Golden-Ratio Packaging Prism
  const prismGroup = new THREE.Group();
  const prismLines = new THREE.LineSegments(
    createPackagingPrismLines(THREE, 0.78),
    new THREE.LineBasicMaterial({ color: 0xb7791f, transparent: true, opacity: 0.82 })
  );
  const innerOctaGeo = new THREE.OctahedronGeometry(0.32, 0);
  const innerOcta = new THREE.Mesh(
    innerOctaGeo,
    new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.32,
      metalness: 0.28,
      transparent: true,
      opacity: 0.84,
    })
  );
  const innerOctaEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(innerOctaGeo, 1),
    new THREE.LineBasicMaterial({ color: 0xf5f1ea, transparent: true, opacity: 0.45 })
  );
  innerOcta.add(innerOctaEdges);
  prismGroup.add(prismLines, innerOcta);
  scene.add(prismGroup);

  const positionPrism = () => {
    const compact = window.innerWidth < 760 || stage.clientWidth < 460;
    if (compact) {
      prismGroup.position.set(1.85, 1.38, -0.35);
      prismGroup.scale.setScalar(0.68);
    } else {
      prismGroup.position.set(R + 0.72, 1.12, -0.4);
      prismGroup.scale.setScalar(1);
    }
  };
  positionPrism();

  // 4. Seeded Atmospheric Dust Particles
  const dustCount = config.dust || 200;
  const dustGeo = new THREE.BufferGeometry();
  const pts = new Float32Array(dustCount * 3);
  for (let i = 0; i < pts.length; i += 3) {
    pts[i] = (rng() - 0.5) * 14;
    pts[i + 1] = (rng() - 0.5) * 7;
    pts[i + 2] = (rng() - 0.5) * 10;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xc2410c,
      size: 0.042,
      transparent: true,
      opacity: 0.42,
    })
  );
  scene.add(dust);

  // Interaction helpers
  sceneReady = true;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const sv = new THREE.Vector3();

  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1
    );
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes)[0];
    return hit && hit.object.getWorldPosition(tmp).z > -0.5 ? hit.object : null;
  };

  const frontMesh = () =>
    meshes.reduce(
      (best, m) => (m.getWorldPosition(tmp).z > best.z ? { m, z: tmp.z } : best),
      { m: null, z: -1e9 }
    ).m;

  function renderFrame(dt) {
    const stepDt = flags.freeze ? 0 : Math.min(Math.max(dt, 0), 0.05);
    stageTime += stepDt;

    if (!drag) {
      const blend = stepDt > 0 ? 1 - Math.exp(-stepDt * 2.4) : 1;
      vel += (autoSpeed - vel) * blend;
      rot += vel * stepDt;
    }

    group.rotation.y = rot;
    const pBlend = stepDt > 0 ? 1 - Math.exp(-stepDt * 3.8) : 1;
    mx += (tx - mx) * pBlend;
    my += (ty - my) * pBlend;

    group.rotation.x = 0.14 + my * 0.28;
    group.rotation.z = -mx * 0.075;
    camera.position.x = mx * 1.35;
    camera.lookAt(0, 0, 0);

    // Pull heroExit from scroll store (replaces direct scrollY / innerHeight)
    group.position.y = scroll.heroExit * 1.35;

    // Craft objects subtle choreography
    if (autoActive) {
      timecodeGroup.rotation.y -= 0.048 * stepDt;
      apertureGroup.rotation.y += 0.032 * stepDt;
      const recPulse = 0.68 + 0.32 * Math.sin(stageTime * 3.2);
      recDotMat.opacity = recPulse;
      recDot.scale.setScalar(0.88 + recPulse * 0.2);

      prismGroup.rotation.y = stageTime * 0.28 + mx * 0.45;
      prismGroup.rotation.x = 0.32 + Math.sin(stageTime * 0.55) * 0.14 - my * 0.35;
      innerOcta.rotation.y = -stageTime * 0.55;
      innerOcta.rotation.z = stageTime * 0.35;
      dust.rotation.y += 0.042 * stepDt;
    } else {
      prismGroup.rotation.y = 0.45 + mx * 0.25;
      prismGroup.rotation.x = 0.32 - my * 0.2;
      innerOcta.rotation.y = 0.6;
    }

    // Hover scale + radial elevation + Heritage Gold border glow
    for (let i = 0; i < meshes.length; i += 1) {
      const m = meshes[i];
      const targetH = m === hovered ? 1 : 0;
      const hBlend = stepDt > 0 ? 1 - Math.exp(-stepDt * 9) : 1;
      m.userData.hoverAmt += (targetH - m.userData.hoverAmt) * hBlend;
      const amt = m.userData.hoverAmt;
      const s = 1 + amt * 0.07;
      m.scale.lerp(sv.set(s, s, 1), hBlend);
      m.userData.holder.position.z = R + amt * 0.18;
      m.userData.borderMat.opacity = 0.14 + amt * 0.78;
    }

    renderer.render(scene, camera);
  }

  const clockHandle = clock.onFrame(({ dt }) => renderFrame(dt), {
    priority: 20,
    fps: config.heroFps || 60,
    paused: !autoActive,
    id: 'gl',
  });

  const syncPlayback = () => {
    if (autoActive && inView && !modalOpen && !document.hidden) {
      clockHandle.resume();
    } else {
      clockHandle.pause();
    }
  };

  // Pointer & keyboard controls
  const onPointerDown = (e) => {
    drag = true;
    moved = 0;
    lastX = e.clientX;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without active pointerId
    }
    stage.classList.add('drag');
  };

  const onPointerMove = (e) => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    if (drag) {
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      moved += Math.abs(dx);
      rot += dx * 0.006;
      vel = dx * 0.24;
      if (!autoActive) renderFrame(0);
    } else if (e.pointerType === 'mouse') {
      const nextHover = pick(e);
      if (nextHover !== hovered) {
        hovered = nextHover;
        stage.classList.toggle('over', Boolean(hovered));
        if (!autoActive) renderFrame(0);
      }
    }
  };

  const openPanelLightbox = (cardEl) => {
    if (!cardEl) return;
    window.dispatchEvent(
      new CustomEvent('openlightbox', {
        detail: { card: cardEl, opener: stage },
      })
    );
    const lb = document.getElementById('lb');
    if (lb && lb.hidden) {
      cardEl.click();
    }
  };

  const onPointerUp = (e) => {
    if (!drag) return;
    drag = false;
    stage.classList.remove('drag');
    if (moved < 6) {
      const m = pick(e);
      if (m && m.userData.el) openPanelLightbox(m.userData.el);
    }
    if (!autoActive) renderFrame(0);
  };

  const onPointerCancel = () => {
    drag = false;
    stage.classList.remove('drag');
  };

  const onPointerLeave = () => {
    if (!drag) {
      hovered = null;
      tx = 0;
      ty = 0;
      stage.classList.remove('over');
      if (!autoActive) renderFrame(0);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (autoActive) vel = -3.4;
      else {
        rot -= Math.PI / 4;
        renderFrame(0);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (autoActive) vel = 3.4;
      else {
        rot += Math.PI / 4;
        renderFrame(0);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      const m = frontMesh();
      if (m && m.userData.el) {
        e.preventDefault();
        openPanelLightbox(m.userData.el);
      }
    }
  };

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerCancel);
  stage.addEventListener('pointerleave', onPointerLeave);
  stage.addEventListener('keydown', onKeyDown);

  const resize = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 1.25 ? (10.9 * 1.25) / (w / h) : 10.9;
    camera.updateProjectionMatrix();
    positionPrism();
    renderFrame(0);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  const io = new IntersectionObserver(([entry]) => {
    inView = Boolean(entry && entry.isIntersecting);
    syncPlayback();
  });
  io.observe(stage);

  const onVisibility = () => syncPlayback();
  document.addEventListener('visibilitychange', onVisibility);

  const offModal = bus.on(EVENTS.MODAL_CHANGE, (detail) => {
    modalOpen = Boolean(detail && detail.open);
    syncPlayback();
  });

  // Render first frame immediately and wait briefly for first texture so stage[data-state=ready] is reliable
  renderFrame(0);
  await Promise.race([
    firstTextureReady,
    new Promise((r) => window.setTimeout(r, 700)),
  ]);
  markReady();
  renderFrame(0);
  syncPlayback();

  return {
    pause() {
      clockHandle.pause();
    },
    resume() {
      syncPlayback();
    },
    setDprCap(cap) {
      setDprCap(cap);
      resize();
    },
    setTier(nextTier, nextCfg) {
      activeTier = nextTier;
      autoActive = Boolean(nextCfg && nextCfg.heroAuto && !flags.freeze);
      autoSpeed = autoActive ? 0.16 : 0;
      if (nextCfg && nextCfg.heroDpr) setDprCap(nextCfg.heroDpr);
      syncPlayback();
      if (!autoActive) renderFrame(0);
    },
    getStats() {
      return {
        drawCalls: renderer.info.render.calls,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
        tier: activeTier,
      };
    },
    dispose() {
      clockHandle.remove();
      ro.disconnect();
      io.disconnect();
      offModal();
      document.removeEventListener('visibilitychange', onVisibility);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointercancel', onPointerCancel);
      stage.removeEventListener('pointerleave', onPointerLeave);
      stage.removeEventListener('keydown', onKeyDown);
      cleanupListener();
      disposeObject3D(scene);
      renderer.dispose();
    },
  };
}
