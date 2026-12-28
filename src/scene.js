import * as THREE from 'three';
import { drawCard } from './cards.js';

// Helix geometry: how far apart cards sit around the axis and how fast the spiral climbs.
const RADIUS = 3.3;
const STEP = 0.62;      // radians between neighbouring cards
const PITCH = 0.58;     // vertical rise per card
const CARD_W = 1.6;
const CARD_H = 1.0;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createScene(canvas, items, { onSelect, onProgress }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x05070d, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05070d, 9, 20);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const camRest = new THREE.Vector3(0, 0.2, 8.2);
  const camFocus = new THREE.Vector3(1.35, 0.1, 6.6);
  const camTarget = camRest.clone();
  camera.position.copy(camRest);
  const lookAt = new THREE.Vector3(0, 0, 0);

  const helix = new THREE.Group();
  scene.add(helix);

  // Cards
  const geometry = new THREE.PlaneGeometry(CARD_W, CARD_H);
  const loader = new THREE.TextureLoader();
  const cards = items.map((item, i) => {
    const fallback = new THREE.CanvasTexture(drawCard(item, i));
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const material = new THREE.MeshBasicMaterial({ map: fallback, transparent: true, side: THREE.FrontSide });
    if (item.image) {
      loader.load(item.image, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = fallback.anisotropy;
        material.map = tex;
        material.needsUpdate = true;
      });
    }
    const mesh = new THREE.Mesh(geometry, material);
    const angle = i * STEP;
    mesh.position.set(Math.sin(angle) * RADIUS, i * PITCH, Math.cos(angle) * RADIUS);
    mesh.rotation.y = angle;
    mesh.userData.index = i;
    helix.add(mesh);
    return mesh;
  });

  // Helix rail: a smooth line through the card centres.
  const railPoints = [];
  const n = items.length;
  for (let t = -0.6; t <= n - 0.4; t += 0.05) {
    const a = t * STEP;
    railPoints.push(new THREE.Vector3(Math.sin(a) * RADIUS, t * PITCH, Math.cos(a) * RADIUS));
  }
  const rail = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(railPoints),
    new THREE.LineBasicMaterial({ color: 0x6fd3ff, transparent: true, opacity: 0.22 })
  );
  helix.add(rail);

  // Network links between related entries.
  const idIndex = new Map(items.map((it, i) => [it.id, i]));
  const seen = new Set();
  const linkVerts = [];
  items.forEach((item, i) => {
    (item.links || []).forEach((id) => {
      const j = idIndex.get(id);
      if (j === undefined || j === i) return;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) return;
      seen.add(key);
      linkVerts.push(cards[i].position.clone(), cards[j].position.clone());
    });
  });
  const links = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(linkVerts),
    new THREE.LineBasicMaterial({ color: 0x6fd3ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  helix.add(links);

  // Node markers at each card centre.
  const nodeGeo = new THREE.SphereGeometry(0.035, 10, 10);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xffe81f });
  cards.forEach((c) => {
    const node = new THREE.Mesh(nodeGeo, nodeMat);
    node.position.copy(c.position);
    node.position.y -= CARD_H / 2 + 0.08;
    helix.add(node);
  });

  // Central axis.
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, n * PITCH + 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x8c93a3, transparent: true, opacity: 0.35 })
  );
  axis.position.y = (n - 1) * PITCH / 2;
  helix.add(axis);

  // Starfield.
  const starCount = 2400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 18 + Math.random() * 40;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    starPos[i * 3 + 2] = r * Math.cos(ph);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xe6e9f2, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false })
  );
  scene.add(stars);

  // State
  let progress = 0;          // current position along the helix, in card units
  let target = 0;
  let focused = false;
  let lastInput = 0;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0, lastY = 0;
  let lastIndex = -1;
  const max = n - 1;
  const clamp = (v) => Math.min(max, Math.max(0, v));

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(cards, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    target = clamp(target + d * 0.0028);
    lastInput = performance.now();
  }, { passive: false });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; dragMoved = 0;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      target = clamp(target - dx * 0.0045 - dy * 0.0045);
      lastInput = performance.now();
    } else {
      canvas.classList.toggle('hover', pick(e) >= 0);
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    canvas.classList.remove('dragging');
    if (!dragging) return;
    dragging = false;
    if (dragMoved < 6) {
      const i = pick(e);
      if (i >= 0) { target = i; onSelect?.(i); }
    }
    lastInput = performance.now();
  });
  canvas.addEventListener('pointercancel', () => { dragging = false; canvas.classList.remove('dragging'); });

  const smooth = reduceMotion ? 1 : 0.085;
  const clock = new THREE.Clock();

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);

    // Snap to the nearest card once the user stops pushing.
    if (!dragging && performance.now() - lastInput > 160) {
      target = clamp(Math.round(target));
    }
    progress += (target - progress) * smooth;
    if (Math.abs(target - progress) < 0.0005) progress = target;

    helix.rotation.y = -progress * STEP;
    helix.position.y = -progress * PITCH;

    // Dim and shrink cards by how far around the helix they are from the front.
    for (let i = 0; i < n; i++) {
      let d = ((i - progress) * STEP) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      const near = 1 - Math.min(1, Math.abs(d) / Math.PI);
      const vert = Math.min(1, Math.abs(i - progress) / 6);
      const mat = cards[i].material;
      mat.opacity = 0.18 + 0.82 * Math.pow(near, 1.6) * (1 - vert * 0.6);
      const s = 1 + 0.14 * Math.pow(near, 3);
      cards[i].scale.set(s, s, 1);
    }

    const wantCam = focused && canvas.clientWidth > 640 ? camFocus : camRest;
    camTarget.lerp(wantCam, reduceMotion ? 1 : 0.06);
    camera.position.copy(camTarget);
    camera.lookAt(lookAt);

    if (!reduceMotion) stars.rotation.y += dt * 0.012;

    const idx = Math.round(progress);
    if (idx !== lastIndex) { lastIndex = idx; onProgress?.(idx); }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();

  return {
    goTo(i) { target = clamp(i); lastInput = performance.now(); },
    get index() { return Math.round(target); },
    setFocus(v) { focused = v; },
    step(dir) { target = clamp(Math.round(target) + dir); lastInput = performance.now(); },
  };
}
