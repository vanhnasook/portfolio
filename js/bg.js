/**
 * Spatial Background Journey (Patuxay -> Pha That Luang -> Sky Lanterns).
 * Dependency-injected ES module (no static bare 'three' import).
 *
 * Optimizations & Redesign features:
 * - Merged landmark EdgesGeometry per material (~50 draw calls -> 4; total BG <= 6 draw calls)
 * - Pull-based section journey from core/scroll.js (immune to filter/page/lang height shifts)
 * - Section-aware readability dimming in #work + dark-scene fog/clear lerp in #video/#experience
 * - Tier-scaled dot grid, lanterns, DPR, FPS cap, and deterministic seeded RNG
 * - Pauses automatically on visibilitychange, modal open (#lb/#vm), reduced mode, or user toggle
 */
import { EVENTS } from 'app/core/bus.js';
import { createRenderer, mergeLineGeometries, disposeObject3D } from 'app/core/gpu.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function addBoxEdges(THREE, list, w, h, d, x, y, z) {
  const box = new THREE.BoxGeometry(w, h, d);
  const edge = new THREE.EdgesGeometry(box, 1);
  box.dispose();
  edge.translate(x, y, z);
  list.push(edge);
}

function addLatheEdges(THREE, list, pts, seg, phi, x, y, z) {
  const lathe = new THREE.LatheGeometry(
    pts.map(([r, py]) => new THREE.Vector2(r, py)),
    seg,
    phi
  );
  const edge = new THREE.EdgesGeometry(lathe, 1);
  lathe.dispose();
  edge.translate(x, y, z);
  list.push(edge);
}

export function init({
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
  const canvas = document.getElementById('bg');
  const toggle = document.getElementById('bgToggle');
  const hint = document.getElementById('bgHint');
  if (!canvas) return null;

  const gpuCtx = createRenderer(THREE, canvas, {
    antialias: config.bgAA,
    alpha: false,
    dprCap: config.bgDpr,
    onContextLost,
  });
  if (!gpuCtx) return null;

  const { renderer, setDprCap, cleanupListener } = gpuCtx;
  document.documentElement.classList.add('bg3d');

  const lightFogColor = new THREE.Color(0xf5f1ea);
  const darkFogColor = new THREE.Color(0x211d1a);
  const currentFogColor = lightFogColor.clone();

  renderer.setClearColor(currentFogColor);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(currentFogColor.getHex(), 22, 86);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);

  // 1. Dot Landscape (tier-scaled grid)
  const [CX, CZ] = config.bgGrid;
  const small = window.innerWidth < 760;
  const SX = small ? 46 : 72;
  const Z0 = 16;
  const SZ = 120;
  const totalDots = CX * CZ;
  const pos = new Float32Array(totalDots * 3);
  const rnd = new Float32Array(totalDots);

  for (let j = 0, k = 0; j < CZ; j += 1) {
    for (let i = 0; i < CX; i += 1, k += 1) {
      pos[k * 3] = (i / Math.max(1, CX - 1) - 0.5) * SX;
      pos[k * 3 + 2] = Z0 - (j / Math.max(1, CZ - 1)) * SZ;
      rnd[k] = rng();
    }
  }

  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dotGeo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));

  const shocks = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0));
  const U = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, -6) },
    uHover: { value: 0 },
    uShock: { value: shocks },
    uPx: { value: renderer.getPixelRatio() },
    uAmp: { value: 1 },
    uCalm: { value: 1 },
  };

  const dotMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float uTime,uHover,uPx,uAmp;uniform vec2 uMouse;uniform vec4 uShock[4];
attribute float aRand;varying float vH;varying float vFog;varying float vR;
void main(){vec3 p=position;float t=uTime;
float h=(sin(p.x*.28+t*.55)*.55+cos(p.z*.36+t*.42)*.45+sin((p.x-p.z)*.16+t*.3)*.7)*uAmp;
float md=distance(p.xz,uMouse);
h+=uHover*(1.8*exp(-md*md*.05)+.35*sin(md*1.6-t*4.)*exp(-md*.16));
for(int i=0;i<4;i++){float age=t-uShock[i].z;if(age>0.&&age<4.){float d=distance(p.xz,uShock[i].xy);h+=uShock[i].w*2.2*exp(-pow(d-age*10.,2.)*.3)*exp(-age*1.1);}}
p.y=h-2.2;vH=h;vR=aRand;
vec4 mv=modelViewMatrix*vec4(p,1.);
gl_PointSize=min((1.4+aRand*1.6+max(h,0.)*.6)*uPx*(24./-mv.z),4.*uPx);
vFog=smoothstep(80.,5.,-mv.z);
gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uCalm;varying float vH;varying float vFog;varying float vR;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
vec3 col=mix(vec3(.62,.58,.54),vec3(.76,.25,.05),smoothstep(-.4,2.4,vH));
gl_FragColor=vec4(col,smoothstep(.5,.12,d)*vFog*(.3+vR*.28)*(1.+max(vH-1.,0.)*.35)*uCalm);}`,
  });
  scene.add(new THREE.Points(dotGeo, dotMat));

  // 2. Merged Patuxay Landmarks (2 draw calls total: pInk + pAcc)
  const makeLineMat = (color, baseOpacity) => {
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: baseOpacity });
    m.userData.base = baseOpacity;
    return m;
  };

  const pInk = makeLineMat(0x1c1917, 0.48);
  const pAcc = makeLineMat(0xc2410c, 0.62);
  const pInkGeos = [];
  const pAccGeos = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBoxEdges(THREE, pInkGeos, 4, 9, 4, sx * 5, 4.5, sz * 5);
    }
  }
  addBoxEdges(THREE, pInkGeos, 14, 3, 14, 0, 10.5, 0);
  addBoxEdges(THREE, pInkGeos, 14.8, 0.4, 14.8, 0, 12.2, 0);
  addBoxEdges(THREE, pInkGeos, 11, 1.6, 11, 0, 13.2, 0);

  const archArr = [];
  const addArchCurve = (w, rise, face, segN = 14) => {
    for (const side of [-1, 1]) {
      for (let i = 0; i < segN; i += 1) {
        for (const t of [i / segN, (i + 1) / segN]) {
          const x = side * (w - w * t);
          const y = 6.6 + rise * Math.sin((t * Math.PI) / 2);
          const c = Math.cos(face);
          const s = Math.sin(face);
          archArr.push(x * c + 7.02 * s, y, -x * s + 7.02 * c);
        }
      }
    }
  };
  for (let f = 0; f < 4; f += 1) {
    const a = (f * Math.PI) / 2;
    addArchCurve(3, 2.3, a);
    addArchCurve(2.2, 1.5, a);
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const x of [-3, 3]) {
      archArr.push(x * c + 7.02 * s, 0, -x * s + 7.02 * c, x * c + 7.02 * s, 6.6, -x * s + 7.02 * c);
    }
  }
  const archGeo = new THREE.BufferGeometry();
  archGeo.setAttribute('position', new THREE.Float32BufferAttribute(archArr, 3));
  pAccGeos.push(archGeo);

  const spireTier = [
    [2.6, 0], [2.6, 1.1], [2, 1.3], [2.1, 2.3], [1.6, 2.5], [1.7, 3.4],
    [1.2, 3.6], [1.3, 4.4], [0.8, 4.6], [0.6, 5.8], [0.3, 7], [0.08, 8], [0, 8.4],
  ];
  addLatheEdges(THREE, pAccGeos, spireTier, 4, Math.PI / 4, 0, 14, 0);
  const cornerSpire = spireTier.map(([r, y]) => [r * 0.5, y * 0.58]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLatheEdges(THREE, pInkGeos, cornerSpire, 4, Math.PI / 4, sx * 4.2, 14, sz * 4.2);
    }
  }

  const patuxay = new THREE.Group();
  patuxay.add(
    new THREE.LineSegments(mergeLineGeometries(THREE, pInkGeos), pInk),
    new THREE.LineSegments(mergeLineGeometries(THREE, pAccGeos), pAcc)
  );
  patuxay.scale.setScalar(0.85);
  patuxay.position.set(0, -2.6, -28);
  scene.add(patuxay);

  // 3. Merged Pha That Luang Landmarks (2 draw calls total: gMain + gSoft)
  const gMain = makeLineMat(0xb7791f, 0.68);
  const gSoft = makeLineMat(0xb7791f, 0.42);
  const gMainGeos = [];
  const gSoftGeos = [];

  addBoxEdges(THREE, gSoftGeos, 18, 1.2, 18, 0, 0.6, 0);
  addBoxEdges(THREE, gSoftGeos, 14, 1.2, 14, 0, 1.8, 0);
  addBoxEdges(THREE, gMainGeos, 10.5, 1, 10.5, 0, 2.9, 0);

  const miniStupa = [[0.45, 0], [0.45, 0.35], [0.55, 0.5], [0.35, 0.9], [0.25, 1.3], [0.12, 1.9], [0, 2.3]];
  for (let k = 0; k < 28; k += 1) {
    const side = Math.floor(k / 7);
    const a = -6.3 + (k % 7) * 1.8;
    const H = 6.3;
    const p = [[a, -H], [H, a], [-a, H], [-H, -a]][side];
    addLatheEdges(THREE, gSoftGeos, miniStupa, 6, 0, p[0], 2.4, p[1]);
  }

  const mainStupa = [
    [4.6, 0], [4.6, 0.5], [4, 0.7], [4, 1.3], [4.4, 1.5], [3.6, 2.4],
    [2.6, 3], [2.2, 3.2], [2.2, 3.8], [1.7, 4.2], [1.4, 5.5], [1, 7],
    [0.7, 8.5], [0.45, 10], [0.25, 11.2], [0.08, 12.2], [0, 12.6],
  ];
  addLatheEdges(THREE, gMainGeos, mainStupa, 12, 0, 0, 3.4, 0);
  const cornerStupa = miniStupa.map(([r, y]) => [r * 1.6, y * 1.7]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLatheEdges(THREE, gMainGeos, cornerStupa, 8, 0, sx * 4.6, 3.4, sz * 4.6);
    }
  }

  const thatLuang = new THREE.Group();
  thatLuang.add(
    new THREE.LineSegments(mergeLineGeometries(THREE, gMainGeos), gMain),
    new THREE.LineSegments(mergeLineGeometries(THREE, gSoftGeos), gSoft)
  );
  thatLuang.scale.setScalar(0.9);
  thatLuang.position.set(0, -2.6, -92);
  scene.add(thatLuang);

  const landmarks = [
    {
      g: patuxay,
      mats: [pInk, pAcc],
      center: new THREE.Vector3(0, 6, -28),
      top: new THREE.Vector3(0, 16.8, -28),
      el: document.getElementById('lmPatuxay'),
      glow: 0,
    },
    {
      g: thatLuang,
      mats: [gMain, gSoft],
      center: new THREE.Vector3(0, 4, -92),
      top: new THREE.Vector3(0, 12.4, -92),
      el: document.getElementById('lmThatLuang'),
      glow: 0,
    },
  ];

  // 4. Sky Lanterns (khom loy — tier scaled; 0 on reduced tier)
  const LN = config.lanterns;
  let lanternPoints = null;
  let lp = null;
  let lv = null;
  let lph = null;
  let lgeo = null;
  let camZ = 15;
  let li = 0;

  const spawnLantern = (i, x, y, z, v) => {
    if (!lp) return;
    lp[i * 3] = x;
    lp[i * 3 + 1] = y;
    lp[i * 3 + 2] = z;
    lv[i] = v ?? 0.45 + rng() * 0.6;
  };

  if (LN > 0) {
    lp = new Float32Array(LN * 3);
    lv = new Float32Array(LN);
    lph = new Float32Array(LN);
    const lsz = new Float32Array(LN);
    for (let i = 0; i < LN; i += 1) {
      spawnLantern(i, (rng() - 0.5) * 50, -3 + rng() * 22, camZ - 8 - rng() * 60);
      lph[i] = rng() * 6.28;
      lsz[i] = 0.7 + rng() * 0.6;
    }
    lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    lgeo.setAttribute('aPh', new THREE.BufferAttribute(lph, 1));
    lgeo.setAttribute('aSz', new THREE.BufferAttribute(lsz, 1));

    lanternPoints = new THREE.Points(
      lgeo,
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float uTime,uPx;attribute float aPh,aSz;varying float vF;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float z=-mv.z;
gl_PointSize=min(aSz*uPx*90./z,24.*uPx);
vF=(.78+.22*sin(uTime*6.+aPh*3.)*sin(uTime*2.7+aPh))*smoothstep(85.,12.,z)*smoothstep(1.5,5.,z);
gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `varying float vF;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
float core=smoothstep(.2,0.,d),halo=smoothstep(.5,0.,d)*.4;
gl_FragColor=vec4(mix(vec3(.84,.3,.05),vec3(1.,.8,.45),core),(core+halo)*vF);}`,
      })
    );
    scene.add(lanternPoints);
  }

  // Interaction & animation state
  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 2.2);
  const hit = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const m2 = new THREE.Vector2();

  let activeTier = tier;
  let userPaused = tier === 'reduced' || flags.freeze;
  let modalOpen = false;
  let hoverT = 0;
  let mx = 0;
  let my = 0;
  let tmx = 0;
  let tmy = 0;
  let lastMove = -9;
  let si = 0;
  let t = 0;
  let sp = scroll.journey;
  let darkMix = scroll.darkScene ? 1 : 0;
  let hasHit = false;
  let nextAmbient = 3;

  const isRunning = () => !userPaused && !modalOpen && !document.hidden && !flags.freeze && activeTier !== 'reduced';

  const projectPointer = (x, y) => {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(plane, hit) || hit.distanceTo(camera.position) > 70) {
      ray.ray.at(30, hit);
    }
    hasHit = true;
    return hit;
  };

  const triggerShock = (x, z, strength = 1) => {
    shocks[si].set(x, z, t, strength);
    si = (si + 1) % 4;
  };

  function renderFrame(dt) {
    const runningNow = isRunning();
    const stepDt = runningNow ? Math.min(Math.max(dt, 0), 0.05) : 0;

    if (runningNow) {
      t += stepDt;
      const damp = 1 - Math.exp(-stepDt * 4.8);
      sp += (scroll.journey - sp) * damp;
    } else {
      sp = scroll.journey;
    }

    U.uTime.value = t;
    if (t - lastMove > 2.5) hoverT = 0;
    const hBlend = runningNow ? 1 - Math.exp(-stepDt * 3.2) : 1;
    U.uHover.value += (hoverT - U.uHover.value) * hBlend;
    if (hasHit) U.uMouse.value.lerp(m2.set(hit.x, hit.z), runningNow ? 0.12 : 1);
    mx += (tmx - mx) * hBlend;
    my += (tmy - my) * hBlend;

    // Dark-scene atmospheric fog & clear-color lerp (#video & #experience)
    const targetDark = scroll.darkScene ? 1 : 0;
    darkMix += (targetDark - darkMix) * (runningNow ? Math.min(1, stepDt * 3.5) : 1);
    currentFogColor.copy(lightFogColor).lerp(darkFogColor, darkMix * 0.78);
    renderer.setClearColor(currentFogColor);
    scene.fog.color.copy(currentFogColor);

    // Readability calm dimming during #work (0.18..0.44)
    const workBand = sstep(0.14, 0.22, sp) * (1 - sstep(0.42, 0.5, sp));
    const calmFactor = 1 - workBand * 0.35;
    U.uCalm.value = calmFactor;

    // Scroll journey: approach Patuxay -> fly through the arch -> arrive at That Luang
    const p = sp;
    const arch = Math.exp(-(((p - 0.56) / 0.17) ** 2));
    camZ = 15 - 77 * p;
    const cy = 4.5 - 2.7 * arch + 1.2 * sstep(0.6, 1, p);
    camera.position.set(mx * 2.2 * (1 - arch), cy - my * (1 - arch), camZ);
    camera.lookAt(mx * 0.8 * (1 - arch), cy - 1.6 + 0.9 * sstep(0.7, 1, p), camZ - 25);
    U.uAmp.value = (1.1 - Math.sin(p * Math.PI) * 0.3) * calmFactor;

    if (runningNow && t > nextAmbient) {
      triggerShock((rng() - 0.5) * 28, camZ - 10 - rng() * 30, 0.5);
      nextAmbient = t + 5 + rng() * 4;
    }

    // Lanterns rise and drift
    if (LN > 0 && lp && lgeo) {
      for (let i = 0; i < LN; i += 1) {
        if (runningNow) {
          lp[i * 3 + 1] += lv[i] * stepDt;
          lp[i * 3] += Math.sin(t * 0.6 + lph[i]) * stepDt * 0.3;
        }
        if (lp[i * 3 + 1] > 20 || lp[i * 3 + 2] > camZ + 1) {
          spawnLantern(i, (rng() - 0.5) * 50, -3, camZ - 8 - rng() * 55);
        }
      }
      lgeo.attributes.position.needsUpdate = true;
    }

    // Landmarks glow & desktop-only labels (hidden when modal open, <1024px, or scrollY < 40)
    const allowLabels = window.innerWidth >= 1024 && !modalOpen && scroll.y >= 40;
    for (let i = 0; i < landmarks.length; i += 1) {
      const L = landmarks[i];
      const dist = camera.position.distanceTo(L.center);
      tmp.copy(L.center).project(camera);
      const md = Math.hypot(tmp.x - tmx * 2, tmp.y + tmy * 2);
      const target = hoverT && tmp.z < 1 && md < 0.4 ? 1 : 0;
      L.glow += (target - L.glow) * (runningNow ? 0.08 : 1);
      const near = clamp((dist - 5) / 12, 0.12, 1);

      for (let mIdx = 0; mIdx < L.mats.length; mIdx += 1) {
        const mat = L.mats[mIdx];
        mat.opacity = Math.min(1, mat.userData.base * (1 + L.glow * 0.65) * near * calmFactor);
      }

      if (runningNow) {
        L.g.rotation.y = Math.sin(t * 0.12) * 0.055 + mx * 0.075;
      }

      if (L.el) {
        tmp.copy(L.top).project(camera);
        const vis =
          allowLabels &&
          tmp.z < 1 &&
          Math.abs(tmp.x) < 1.05 &&
          tmp.y < 0.68 &&
          dist > 12 &&
          dist < 80;
        L.el.style.opacity = vis
          ? String(clamp((80 - dist) / 30, 0, 1) * (0.55 + L.glow * 0.45) * calmFactor)
          : '0';
        if (vis) {
          L.el.style.setProperty('--lmx', ((tmp.x + 1) / 2) * window.innerWidth + 'px');
          L.el.style.setProperty('--lmy', ((1 - tmp.y) / 2) * window.innerHeight + 'px');
        }
        L.el.classList.toggle('on', L.glow > 0.5);
      }
    }

    renderer.render(scene, camera);
  }

  const clockHandle = clock.onFrame(({ dt }) => renderFrame(dt), {
    priority: 30,
    fps: config.bgFps || 60,
    paused: !isRunning(),
    id: 'bg',
  });

  const syncLabel = () => {
    if (!toggle) return;
    const active = !userPaused && activeTier !== 'reduced';
    const textKey = active ? 'Pause motion' : 'Play motion';
    const span = toggle.querySelector('span');
    if (span) span.textContent = window.__t ? window.__t(textKey) : textKey;
    toggle.setAttribute('aria-pressed', String(!active));
  };

  const syncPlayback = () => {
    if (isRunning()) {
      clockHandle.resume();
    } else {
      clockHandle.pause();
    }
    syncLabel();
  };

  const onPointerMove = (e) => {
    if (modalOpen) return;
    tmx = e.clientX / window.innerWidth - 0.5;
    tmy = e.clientY / window.innerHeight - 0.5;
    projectPointer(e.clientX, e.clientY);
    hoverT = 1;
    lastMove = t;
  };

  const onPointerLeave = () => {
    hoverT = 0;
  };

  const onPointerDown = (e) => {
    if (modalOpen) return;
    if (e.target.closest('a,button,input,select,textarea,label,#stage,.lb,.vm')) return;
    const h = projectPointer(e.clientX, e.clientY);
    triggerShock(h.x, h.z, 1);
    if (LN > 0) {
      for (let k = 0; k < 6; k += 1) {
        const idx = li % LN;
        li += 1;
        spawnLantern(
          idx,
          h.x + (rng() - 0.5) * 2.5,
          Math.min(h.y, 0) - 1 + rng(),
          h.z + (rng() - 0.5) * 2.5,
          0.9 + rng() * 0.7
        );
      }
    }
    if (!isRunning()) renderFrame(0);
  };

  const onNativeScroll = () => {
    if (modalOpen || flags.freeze || document.hidden) return;
    if (!isRunning()) {
      renderFrame(0);
    }
  };

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    U.uPx.value = renderer.getPixelRatio();
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.fov = camera.aspect < 1 ? 72 : 55;
    camera.updateProjectionMatrix();
    if (!isRunning()) renderFrame(0);
  };

  const onVisibility = () => syncPlayback();

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('scroll', onNativeScroll, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  const offLang = bus.on(EVENTS.LANG_CHANGE, () => {
    syncLabel();
    if (!isRunning() && !modalOpen && !flags.freeze && !document.hidden) {
      renderFrame(0);
    }
  });

  const offModal = bus.on(EVENTS.MODAL_CHANGE, (detail) => {
    modalOpen = Boolean(detail && detail.open);
    if (modalOpen) {
      landmarks.forEach((L) => {
        if (L.el) L.el.style.opacity = '0';
      });
    }
    syncPlayback();
  });

  if (toggle) {
    toggle.hidden = false;
    toggle.onclick = () => {
      if (activeTier === 'reduced') return;
      userPaused = !userPaused;
      syncPlayback();
      if (!isRunning()) renderFrame(0);
    };
  }

  let hintTimer = 0;
  const hideHint = () => {
    if (hint) hint.classList.add('gone');
    window.removeEventListener('scroll', hideHint);
  };
  if (hint && activeTier !== 'reduced') {
    hint.hidden = false;
    window.addEventListener('scroll', hideHint, { passive: true });
    hintTimer = window.setTimeout(hideHint, 9000);
  }

  resize();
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
      U.uPx.value = renderer.getPixelRatio();
      resize();
    },
    setTier(nextTier, nextCfg) {
      activeTier = nextTier;
      if (nextCfg && nextCfg.bgDpr) {
        setDprCap(nextCfg.bgDpr);
        U.uPx.value = renderer.getPixelRatio();
      }
      if (nextCfg && typeof nextCfg.bgFps === 'number') {
        clockHandle.setFps(nextCfg.bgFps);
      }
      if (nextTier === 'reduced') {
        userPaused = true;
        if (lanternPoints) lanternPoints.visible = false;
      }
      syncPlayback();
      if (!isRunning()) renderFrame(0);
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
      window.clearTimeout(hintTimer);
      clockHandle.remove();
      offLang();
      offModal();
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', hideHint);
      document.removeEventListener('visibilitychange', onVisibility);
      if (toggle) toggle.onclick = null;
      landmarks.forEach((L) => {
        if (L.el) L.el.style.opacity = '0';
      });
      cleanupListener();
      disposeObject3D(scene);
      renderer.dispose();
    },
  };
}
