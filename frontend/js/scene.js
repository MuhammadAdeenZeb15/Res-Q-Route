// 3D model of the demo road network (three.js). A stylised model: not to scale, not GPS.
window.createScene = function (el, areas, roads) {
  if (!window.THREE) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias: true}); } catch { return null; }
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const labels = el.appendChild(Object.assign(document.createElement('div'), {className: 'labels'}));

  const scene = new T.Scene();
  scene.background = new T.Color(0xdff1fb);
  scene.fog = new T.Fog(0xdff1fb, 100, 220);
  const camera = new T.PerspectiveCamera(42, 1, 1, 400);
  scene.add(new T.HemisphereLight(0xffffff, 0x9fb38a, 0.75));
  const sun = new T.DirectionalLight(0xfff1d0, 0.7);
  sun.position.set(-35, 50, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -60, right: 60, top: 60, bottom: -60});
  scene.add(sun);

  const mat = (color, extra) => new T.MeshStandardMaterial({color, roughness: 0.85, ...extra});
  function mesh(geo, material, x, y, z, parent = scene) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  const box = (w, h, d, material, x, y, z, parent) => mesh(new T.BoxGeometry(w, h, d), material, x, y, z, parent);

  // Area positions come from their latitude and longitude.
  const mid = k => (Math.max(...areas.map(a => a[k])) + Math.min(...areas.map(a => a[k]))) / 2;
  const at = Object.fromEntries(areas.map(a => [a.name, V((a.lng - mid('lng')) * 1150, 0, -(a.lat - mid('lat')) * 1000)]));

  box(130, 1, 110, mat(0xcfe5b8), 0, -0.55, 0);

  roads.forEach(r => {
    const a = at[r.from], b = at[r.to], d = b.clone().sub(a), c = a.clone().add(b).multiplyScalar(0.5);
    const g = new T.Group(); g.position.copy(c); g.rotation.y = Math.atan2(d.x, d.z); scene.add(g);
    box(2.4, 0.1, d.length(), mat(0x6b7686), 0, 0.02, 0, g).castShadow = false;
    for (let z = -d.length() / 2 + 3; z < d.length() / 2 - 2; z += 2.4) box(0.14, 0.02, 1, mat(0xe0c36a), 0, 0.09, z, g).castShadow = false;
  });

  // Decorative buildings, placed the same way every time, kept off the roads.
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function windows() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
    for (let i = 6; i < 60; i += 14) for (let j = 8; j < 120; j += 16) if (rand() > 0.45) { x.fillStyle = '#ffd58a'; x.fillRect(i, j, 7, 8); }
    return new T.CanvasTexture(c);
  }
  const skins = [0xf6b77a, 0x8fd6cc, 0xf3aecb, 0xb4bdf7].map(color => mat(color, {emissive: 0xffffff, emissiveMap: windows(), emissiveIntensity: 0.12}));
  const roof = mat(0xfff4e0);
  const lines = roads.map(r => new T.Line3(at[r.from], at[r.to]));
  const spot = V(0, 0, 0);
  for (let i = 0, n = 0; i < 2500 && n < 170; i++) {
    const p = V(rand() * 90 - 45, 0, rand() * 74 - 37);
    if (lines.some(l => l.closestPointToPoint(p, true, spot).distanceTo(p) < 3.4)) continue;
    if (Object.values(at).some(a => a.distanceTo(p) < 5.5)) continue;
    const w = 1.4 + rand() * 1.6, h = 0.8 + rand() * (rand() > 0.9 ? 8 : 3.2), s = skins[Math.floor(rand() * 4)];
    mesh(new T.BoxGeometry(w, h, w), [s, s, roof, roof, s, s], p.x, h / 2, p.z); n++;
  }
  for (let i = 0; i < 260; i++) {
    const p = V(rand() * 100 - 50, 0, rand() * 84 - 42);
    if (lines.some(l => l.closestPointToPoint(p, true, spot).distanceTo(p) < 2.2)) continue;
    mesh(new T.ConeGeometry(0.55, 1.5, 7), mat(0x2f7a62), p.x, 0.75, p.z);
  }

  const tags = [];
  function tag(text, pos, cls) {
    const d = labels.appendChild(Object.assign(document.createElement('span'), {className: 'tag3d ' + (cls || ''), textContent: text}));
    const t = {d, pos}; tags.push(t); return t;
  }
  const rings = {}, beacons = {}, names = {};
  areas.forEach(a => {
    const p = at[a.name];
    rings[a.name] = mesh(new T.TorusGeometry(3.1, 0.18, 8, 48), mat(AREA_COLORS[a.name], {emissive: AREA_COLORS[a.name], emissiveIntensity: 0.45}), p.x, 0.25, p.z);
    rings[a.name].rotation.x = Math.PI / 2;
    names[a.name] = tag(a.name, V(p.x, 0.4, p.z + 4.2), 'place');
    names[a.name].d.style.background = AREA_COLORS[a.name];
    const zone = mesh(new T.CircleGeometry(8, 48), new T.MeshBasicMaterial({color: AREA_COLORS[a.name], transparent: true, opacity: 0.2, depthWrite: false}), p.x, 0.12, p.z);
    zone.rotation.x = -Math.PI / 2; zone.castShadow = false;
  });

  function warehouse(area, name) {
    const p = at[area], g = new T.Group(); g.position.set(p.x - 3.6, 0, p.z - 2.2); scene.add(g);
    box(4, 2.2, 3, mat(0xe8e4f4), 0, 1.1, 0, g);
    const r = mesh(new T.CylinderGeometry(1.55, 1.55, 4.1, 3), mat(0xa3262a), 0, 2.9, 0, g);
    r.rotation.z = Math.PI / 2; r.scale.x = 0.65;
    box(1.1, 1.4, 0.1, mat(0x182452), 0, 0.7, 1.52, g);
    [[2.6, 0.45], [2.6, 1.25], [3.4, 0.45]].forEach(([x, y]) => box(0.75, 0.75, 0.75, mat(0xc99a4e), x, y, 0.6, g));
    tag(name, V(p.x - 8, 3.5, p.z - 3), 'store');
  }

  function truck() {
    const g = new T.Group(); scene.add(g);
    box(1.3, 1.2, 2.1, mat(0xf4f1ff), 0, 1.15, -0.45, g);
    box(1.32, 0.25, 2.12, mat(0xa3262a), 0, 1.1, -0.45, g);
    box(1.3, 0.95, 0.9, mat(0xe0a526), 0, 0.97, 1.08, g);
    box(1.15, 0.4, 0.05, mat(0x1d2a55, {metalness: 0.6, roughness: 0.2}), 0, 1.17, 1.54, g);
    [[-0.68, 1], [0.68, 1], [-0.68, -1], [0.68, -1]].forEach(([x, z]) => {
      mesh(new T.CylinderGeometry(0.36, 0.36, 0.26, 14), mat(0x0b0d18), x, 0.42, z, g).rotation.z = Math.PI / 2;
    });
    [-0.4, 0.4].forEach(x => box(0.22, 0.18, 0.05, mat(0xffffff, {emissive: 0xfff2b0}), x, 0.75, 1.55, g));
    g.scale.setScalar(1.25); return g;
  }
  const trucks = new Map();
  const curveOf = path => {
    const pts = path.map(n => at[n].clone());
    const c = new T.CurvePath();
    for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(pts[i - 1], pts[i]));
    return c;
  };

  let routeMeshes = [], timers = [];
  function clearRoute() {
    routeMeshes.forEach(m => { scene.remove(m); m.geometry.dispose(); }); routeMeshes = [];
    timers.forEach(clearTimeout); timers = [];
    Object.entries(rings).forEach(([n, r]) => { r.material.color.set(AREA_COLORS[n]); r.material.emissive.set(AREA_COLORS[n]); });
  }
  const light = (name, color) => { rings[name].material.color.set(color); rings[name].material.emissive.set(color); };

  // Camera: drag to turn, wheel or pinch to zoom. It drifts slowly when left alone.
  let yaw = 0.35, pitch = 0.78, dist = 78, idle = 0;
  const pointers = new Map();
  const cv = renderer.domElement;
  const zoom = f => { dist = Math.min(130, Math.max(30, dist * f)); idle = 0; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, e); });
  ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => pointers.delete(e.pointerId)));
  cv.addEventListener('pointermove', e => {
    const old = pointers.get(e.pointerId); if (!old) return;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p.pointerId !== e.pointerId);
      const gap = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      zoom(gap(old) / Math.max(1, gap(e)));
    } else {
      yaw -= (e.clientX - old.clientX) * 0.006;
      pitch = Math.min(1.35, Math.max(0.35, pitch + (e.clientY - old.clientY) * 0.004));
    }
    pointers.set(e.pointerId, e); idle = 0;
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 0.92); }, {passive: false});

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now(), W = 0, H = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!el.clientWidth) return;
    if (W !== el.clientWidth || H !== el.clientHeight) {
      W = el.clientWidth; H = el.clientHeight;
      renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    }
    idle += dt;
    if (!still && !paused && idle > 4 && !pointers.size) yaw += dt * 0.04;
    const d = dist * Math.max(1, 1.25 / camera.aspect);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(0, 0, 0);
    trucks.forEach(t => {
      if (!paused) t.u = Math.min(1, t.u + dt * 9 / t.length);
      const u = still ? 1 : t.u;
      const p = t.curve.getPointAt(u), dir = t.curve.getTangentAt(u);
      // Keep to the left side of the road; stop just short of the destination ring.
      t.body.position.set(p.x + dir.z * 0.55, 0, p.z - dir.x * 0.55);
      t.body.rotation.y = Math.atan2(dir.x, dir.z);
    });
    Object.values(beacons).forEach(b => { b.gem.rotation.y += dt * 1.5; b.gem.position.y = 5 + (still ? 0 : Math.sin(now / 350) * 0.35); });
    renderer.render(scene, camera);
    tags.forEach(t => {
      const p = t.pos.clone().project(camera);
      t.d.style.display = p.z < 1 ? '' : 'none';
      t.d.style.transform = `translate(-50%,-50%) translate(${(p.x + 1) / 2 * W}px,${(1 - p.y) / 2 * H}px)`;
    });
  }
  requestAnimationFrame(frame);

  let built = false, paused = false;
  return {
    sync(centres, waiting, deliveries) {
      if (!built && centres.length) { centres.forEach(c => warehouse(c.area, c.name)); built = true; }
      areas.forEach(a => {
        const list = waiting.filter(r => r.area === a.name);
        let b = beacons[a.name];
        if (b) { scene.remove(b.gem, b.beam); tags.splice(tags.indexOf(b.tag), 1); b.tag.d.remove(); delete beacons[a.name]; }
        if (!list.length) return;
        const color = list.some(r => r.priority === 'HIGH') ? 0xff4d4f : list.some(r => r.priority === 'MEDIUM') ? 0xffb52e : 0x3ddc97;
        const p = at[a.name];
        const gem = mesh(new T.OctahedronGeometry(1.1), mat(color, {emissive: color, emissiveIntensity: 0.6}), p.x, 5, p.z);
        const beam = mesh(new T.CylinderGeometry(0.5, 1.4, 5, 20, 1, true), new T.MeshBasicMaterial({color, transparent: true, opacity: 0.2, depthWrite: false}), p.x, 2.5, p.z);
        beam.castShadow = false;
        beacons[a.name] = {gem, beam, tag: tag(`${list.length} waiting`, V(p.x, 8.4, p.z), 'need')};
      });
      const active = new Set(deliveries.filter(d => d.status === 'ASSIGNED').map(d => d.id));
      trucks.forEach((t, id) => { if (!active.has(id)) { scene.remove(t.body); trucks.delete(id); } });
      deliveries.filter(d => active.has(d.id) && !trucks.has(d.id)).forEach(d => {
        const path = d.routeSummary.split(' > ');
        const body = truck();
        if (path.length < 2) { const p = at[path[0]]; body.position.set(p.x + 2.5, 0, p.z + 1); return trucks.set(d.id, {body, curve: new T.LineCurve3(p.clone().add(V(-1, 0, 0)), p.clone().add(V(2, 0, 0))), length: 3, u: 0}); }
        const curve = curveOf(path);
        trucks.set(d.id, {body, curve, length: curve.getLength(), u: 0});
      });
    },
    route(path) {
      clearRoute();
      for (let i = 1; i < path.length; i++) {
        const curve = new T.LineCurve3(at[path[i - 1]].clone().setY(0.55), at[path[i]].clone().setY(0.55));
        const m = mesh(new T.TubeGeometry(curve, 1, 0.38, 8), mat(0x0a6ed1, {emissive: 0x06498c}), 0, 0, 0);
        m.castShadow = false; routeMeshes.push(m);
      }
      path.forEach(n => light(n, 0x0a6ed1));
    },
    // Light areas one by one, in the order Dijkstra settles them.
    explore(order, done) {
      clearRoute();
      order.forEach((s, i) => timers.push(setTimeout(() => light(s.node, 0xffd34d), i * 800)));
      timers.push(setTimeout(done, order.length * 800 + 300));
    },
    pause(v) { paused = v; },
    reset() { yaw = 0.35; pitch = 0.78; dist = 78; idle = 0; }
  };
};
