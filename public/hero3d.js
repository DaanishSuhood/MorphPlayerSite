// The hero: a laptop, a TV and a phone, drawn with three.js, each showing a real screenshot of its app. Plain,
// unbranded shapes. The page shows /img/hero-still.webp (a render of this same scene) until this is ready, and keeps
// it if WebGL isn't available. With reduced motion, the scene is drawn once and never moves.
import * as THREE from "./vendor/three.min.js";

const stage = document.querySelector(".hero-stage");
const canvas = document.getElementById("hero-canvas");
// tools/hero-still.html sets this to draw one frame at a fixed size and hand back the picture.
const still = window.MORPH_HERO_STILL || null;
const calm = !!still || matchMedia("(prefers-reduced-motion: reduce)").matches;
// The opening is skipped when calm, except when tools/make_hero_still.py asks for a moment in it (still.t).
const skipIntro = calm && !(still && still.t != null);

if (stage && canvas) {
  try {
    start();
  } catch (e) {
    stage.classList.add("no-gl"); // no WebGL, or it failed: show the still picture
  }
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!still });
  renderer.setPixelRatio(still ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(-6, 14, 10);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(26, 16 / 9, 1, 200);

  // ---------- Materials ----------
  const body = new THREE.MeshPhysicalMaterial({ color: 0x35383d, metalness: 0.9, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const darkBody = new THREE.MeshPhysicalMaterial({ color: 0x141518, metalness: 0.6, roughness: 0.42, clearcoat: 0.25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x030304, metalness: 0, roughness: 0.06, clearcoat: 1 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x1c1d21, metalness: 0.55, roughness: 0.55 });
  const keycap = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, metalness: 0.1, roughness: 0.72 });
  const pad = new THREE.MeshPhysicalMaterial({ color: 0x3b3e44, metalness: 0.6, roughness: 0.24, clearcoat: 0.7 });
  const black = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.5 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x0b1020, metalness: 0.3, roughness: 0.05, clearcoat: 1 });
  const led = new THREE.MeshBasicMaterial({ color: 0x6a6f76 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xa8bcdc }); // light caught on a lens
  // Speaker grilles: rows of small holes, drawn once.
  const holes = document.createElement("canvas");
  holes.width = 40;
  holes.height = 400;
  const hc = holes.getContext("2d");
  hc.fillStyle = "#000";
  hc.fillRect(0, 0, 40, 400);
  hc.fillStyle = "#fff";
  for (let y = 5; y < 400; y += 9) {
    for (let x = (y % 18 === 5 ? 6 : 10); x < 38; x += 9) { hc.beginPath(); hc.arc(x, y, 2.2, 0, 7); hc.fill(); }
  }
  const grille = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.6, alphaMap: new THREE.CanvasTexture(holes), transparent: true });
  grille.userData.see = true; // always see-through, whatever fade() does

  // Rounded rectangles: flat ones whose texture spans them exactly (screens and glass), and solid slabs.
  function roundedShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function roundedRect(w, h, r) {
    const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 10);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    return g;
  }
  // A slab with big rounded corners and softly rounded edges, centred on its depth (the phone's body).
  function slab(w, h, d, r, bevel) {
    const g = new THREE.ExtrudeGeometry(roundedShape(w - 2 * bevel, h - 2 * bevel, r - bevel), {
      depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 14,
    });
    g.translate(0, 0, -(d - 2 * bevel) / 2);
    return g;
  }
  const box = (w, h, d, r) => new THREE.RoundedBoxGeometry(w, h, d, 4, r);
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
  const dot = (r, m, x, y, z) => mesh(new THREE.CircleGeometry(r, 24), m, x, y, z);
  const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; }; // lay a flat shape on the desk
  function screen(w, h, r, z) {
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const o = mesh(roundedRect(w, h, r), m, 0, 0, z);
    o.userData.material = m;
    return o;
  }

  // ---------- Laptop ----------
  // A thin aluminium slab: keys in a shallow well with speaker grilles either side, a wide trackpad, two ports on the
  // side, a hinge, and a lid whose screen runs nearly to its edges, with a webcam above it.
  const laptop = new THREE.Group();
  const BASE_H = 0.24, DECK = BASE_H + 0.001;
  const laptopBase = mesh(box(9, BASE_H, 6.2, 0.11), body, 0, BASE_H / 2, 0);
  laptop.add(laptopBase);
  laptop.add(flat(mesh(roundedRect(8.1, 3.28, 0.12), deck, 0, DECK, -1.0)));
  // Keys: each row's depth and widths in key units, from the half-height top row to the row with the space bar.
  const ROWS = [
    [0.5, Array(14).fill(1)],
    [1, Array(14).fill(1)],
    [1, [1.5, ...Array(11).fill(1), 1.5]],
    [1, [1.75, ...Array(10).fill(1), 2.25]],
    [1, [2.25, ...Array(9).fill(1), 2.75]],
    [1, [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1.5]],
  ];
  const KB_W = 7.9, U = KB_W / 14, GAP = 0.075;
  const keys = new THREE.InstancedMesh(box(1, 0.06, 1, 0.02), keycap, ROWS.reduce((n, r) => n + r[1].length, 0));
  const dummy = new THREE.Object3D();
  let nk = 0, kz = -1.0 - (5.5 * U) / 2;
  for (const [depth, widths] of ROWS) {
    let kx = -KB_W / 2;
    for (const w of widths) {
      dummy.position.set(kx + (w * U) / 2, DECK + 0.03, kz + (depth * U) / 2);
      dummy.scale.set(w * U - GAP, 1, depth * U - GAP);
      dummy.updateMatrix();
      keys.setMatrixAt(nk++, dummy.matrix);
      kx += w * U;
    }
    kz += depth * U;
  }
  laptop.add(keys);
  for (const side of [-1, 1]) laptop.add(flat(mesh(new THREE.PlaneGeometry(0.26, 3.1), grille, side * 4.24, DECK + 0.001, -1.0)));
  laptop.add(flat(mesh(roundedRect(3.9, 2.2, 0.14), pad, 0, DECK, 1.85)));
  laptop.add(mesh(roundedRect(1.3, 0.06, 0.03), black, 0, BASE_H - 0.04, 3.101)); // the thumb scoop at the front
  for (const pz of [-1.6, -1.0]) {
    const port = mesh(roundedRect(0.34, 0.09, 0.045), black, -4.501, BASE_H / 2, pz);
    port.rotation.y = -Math.PI / 2;
    laptop.add(port);
  }
  const hinge = mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.4, 24), darkBody, 0, BASE_H, -3.0);
  hinge.rotation.z = Math.PI / 2;
  laptop.add(hinge);
  const lid = new THREE.Group(); // turns about the hinge at the back edge
  lid.position.set(0, BASE_H, -3.0);
  const LID_H = 5.95;
  const lidBody = mesh(box(9, LID_H, 0.14, 0.065), body, 0, LID_H / 2, 0);
  lid.add(lidBody);
  lid.add(mesh(roundedRect(8.9, 5.85, 0.07), glass, 0, LID_H / 2, 0.071));
  const laptopScreen = screen(8.64, 5.4, 0.03, 0.073); // 16:10, like the screenshot
  laptopScreen.position.y = LID_H / 2 + 0.07;
  lid.add(laptopScreen);
  // The webcam, centred in the top bezel: a matte ring, a deep blue lens and a glint of light on it.
  const CAM_Y = LID_H / 2 + 2.85;
  lid.add(dot(0.065, black, 0, CAM_Y, 0.074));
  lid.add(dot(0.038, lens, 0, CAM_Y, 0.075));
  lid.add(dot(0.011, glint, 0.013, CAM_Y + 0.013, 0.076));
  laptop.add(lid);
  // Where the laptop and phone stand; fit() moves them in toward the TV on narrow screens.
  let LAPTOP_X = -7.5, PHONE_X = 7.7;
  const TV_Z = -4.8;
  laptop.position.set(LAPTOP_X, 0, 2.6);
  laptop.rotation.y = 0.46;
  const LID_OPEN = -0.27, LID_SHUT = Math.PI / 2 - 0.02;

  // ---------- TV ----------
  // A thin panel with almost no bezel and a slight chin with a status light, its electronics in a box behind,
  // standing low on two slim metal feet near its ends.
  const tv = new THREE.Group();
  const TV_LIFT = 0.95; // the gap under the panel
  const TVY = TV_LIFT + 3.95;
  const tvBody = mesh(box(13.6, 7.9, 0.16, 0.06), darkBody, 0, TVY, 0);
  tv.add(tvBody);
  tv.add(mesh(box(9, 5, 0.42, 0.2), darkBody, 0, TVY - 0.6, -0.29));
  tv.add(mesh(roundedRect(13.56, 7.86, 0.05), glass, 0, TVY, 0.081));
  const tvScreen = screen(13.44, 7.56, 0.02, 0.083); // 16:9
  tvScreen.position.y = TVY + 0.08;
  tv.add(tvScreen);
  tv.add(dot(0.035, led, 0, TVY - 3.82, 0.083));
  // Each foot is two blades meeting inside the panel's lower edge, one reaching forward and one back: an upside-down V
  // from the side, a slim line from the front. A dark pad sits under each blade's end.
  const tvFeet = [];
  const FOOT_TOP = TV_LIFT + 0.2, REACH = { front: 1.1, back: 0.8 };
  for (const fx of [-5.3, 5.3]) {
    for (const [dir, reach] of [[1, REACH.front], [-1, REACH.back]]) {
      const blade = mesh(box(0.18, Math.hypot(FOOT_TOP, reach), 0.08, 0.035), body, fx, FOOT_TOP / 2, (dir * reach) / 2);
      blade.rotation.x = -dir * Math.atan2(reach, FOOT_TOP);
      tv.add(blade);
      tvFeet.push(blade);
      tv.add(mesh(box(0.22, 0.03, 0.22, 0.012), black, fx, 0.015, dir * reach));
    }
  }
  tv.position.set(0.5, 0, TV_Z);

  // ---------- Phone ----------
  // A slab with a thin metal rim, an edge-to-edge screen with a punch-hole camera, and buttons on the right side.
  const phone = new THREE.Group();
  const phoneBody = mesh(slab(3.66, 7.94, 0.32, 0.5, 0.08), body, 0, 0, 0);
  phone.add(phoneBody);
  phone.add(mesh(roundedRect(3.5, 7.78, 0.42), glass, 0, 0, 0.161));
  const phoneScreen = screen(3.42, 7.6, 0.37, 0.163); // 9:20, like the screenshot
  phone.add(phoneScreen);
  phone.add(dot(0.07, black, 0, 3.6, 0.165));
  phone.add(mesh(roundedRect(0.5, 0.03, 0.015), black, 0, 3.86, 0.162)); // earpiece
  phone.add(mesh(box(0.08, 0.95, 0.13, 0.035), body, 1.84, 1.7, 0));
  phone.add(mesh(box(0.08, 0.55, 0.13, 0.035), body, 1.84, 0.45, 0));
  phone.position.set(PHONE_X, 3.98, 2.3);
  phone.rotation.set(-0.1, -0.5, 0);

  // ---------- A soft shadow under everything ----------
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const sc = shade.getContext("2d");
  const grad = sc.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.38)");
  grad.addColorStop(0.45, "rgba(0,0,0,0.16)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  sc.fillStyle = grad;
  sc.fillRect(0, 0, 128, 128);
  const shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, depthWrite: false });
  const shadow = mesh(new THREE.PlaneGeometry(27, 9.5), shadowMat, 0.2, 0.01, -0.4);
  shadow.rotation.x = -Math.PI / 2;

  const rig = new THREE.Group(); // what the pointer and scrolling turn
  rig.add(laptop, tv, phone, shadow);
  scene.add(rig);
  const outline = [laptopBase, lidBody, tvBody, ...tvFeet, phoneBody]; // the outer shapes, for fit()

  // ---------- Which app each device is ----------
  // Clicking a device turns it to face you, brings the camera square in front of its screen and opens a summary
  // beside it (see "Focus" below). `parts` are its outer shapes, for framing it; `top` is where its name goes when the
  // mouse is over it. The summaries repeat what the page's own sections say, so they stay as true as those.
  const anchor = (parent, y) => { const o = new THREE.Group(); o.position.y = y; parent.add(o); return o; };
  const devices = [
    { group: laptop, screen: laptopScreen, parts: [laptopBase, lidBody], top: anchor(lidBody, LID_H / 2 + 0.4), repo: "MorphPlayer", section: "windows",
      platform: "Windows", name: "MorphPlayer", needs: "Windows 10 or 11, 64-bit",
      summary: "A quiet window that plays your files and gets out of the way. Paste a YouTube link to stream it, see " +
        "thumbnails in the playlist, and preview any frame from the seek bar." },
    { group: tv, screen: tvScreen, parts: [tvBody, ...tvFeet], top: anchor(tvBody, 4.35), repo: "MorphPlayerTV", section: "tv",
      platform: "Android TV", name: "MorphPlayerTV", needs: "Android TV 7.0 or later",
      summary: "Made for the remote. Plug in a USB drive, pick a film, and its folder becomes the playlist. Send a " +
        "stream link from your phone with a QR code." },
    { group: phone, screen: phoneScreen, parts: [phoneBody], top: anchor(phoneBody, 4.37), repo: "MorphPlayerMobile", section: "phone",
      platform: "Android phones and tablets", name: "MorphPlayerMobile", needs: "Android 8.0 or later",
      summary: "The same player with a touch interface. Gestures for skipping, brightness and volume, music in the " +
        "background, and picture-in-picture." },
  ];
  devices.forEach((d, i) => {
    d.rest = d.group.rotation.y;
    // Each device gets its own copies of the shared materials, so the others can fade without it.
    const copies = new Map();
    d.materials = [];
    d.group.traverse((o) => {
      o.userData.device = i;
      if (!o.isMesh) return;
      if (!copies.has(o.material)) {
        const copy = o.material.clone();
        // Its own reference to the room it reflects, so pose() can turn the reflection down (envMapIntensity only
        // applies to a material's own envMap, not one taken from scene.environment).
        if (copy.isMeshStandardMaterial) copy.envMap = scene.environment;
        copies.set(o.material, copy);
        d.materials.push(copy);
      }
      o.material = copies.get(o.material);
      if (o.userData.material) o.userData.material = o.material; // a screen: its picture goes on the copy
    });
  });
  function fade(d, o) {
    d.group.visible = o > 0.01;
    for (const m of d.materials) {
      const see = o < 0.999 || !!m.userData.see;
      if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
      m.opacity = o;
    }
  }

  // ---------- How far things move ----------
  const MAX_YAW = 0.11, MAX_PITCH = 0.03, MAX_SPREAD = 0.8; // tools/make_hero_still.py --check uses the same
  const moves = !calm || !!still; // the still is framed like the moving scene, so the two look alike
  const turns = moves && (!!still || matchMedia("(pointer: fine)").matches);
  // Clicking or tapping a device opens it; a mouse also gets the device's name on hover. Not in the still.
  const pointable = !still;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // ---------- Camera: fit the devices to whatever shape the stage is ----------
  // The camera backs off along one line until the devices' outer shapes stay inside the picture in every position
  // the motion can reach (the pointer's turn, the scroll's spread, the opening), then centres them. Nothing is ever
  // cut off at the edges, whatever the stage's shape.
  const look = { x: 0, y: 3.7, z: 0 };
  const LIFT = 0.2; // look slightly down on the desk
  const MARGIN = 0.94; // how much of the picture's half-width and half-height they may use
  const v = new THREE.Vector3();

  function reachablePoints() {
    const saved = Object.assign({}, now);
    const poses = [];
    const rest = { f0: 0, f1: 0, f2: 0 };
    for (const yaw of turns ? [-MAX_YAW, 0, MAX_YAW] : [0])
      for (const pitch of turns ? [-MAX_PITCH, MAX_PITCH] : [0])
        for (const spread of moves ? [0, MAX_SPREAD] : [0]) poses.push({ ...rest, yaw, pitch, spread, t: 1 });
    if (moves) for (const t of [0, 0.3, 0.6]) poses.push({ ...rest, yaw: 0, pitch: 0, spread: 0, t });
    const pts = [];
    for (const p of poses) {
      Object.assign(now, p);
      pose(p.t, p.t < 1);
      rig.updateMatrixWorld(true);
      for (const m of outline) {
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          pts.push(v.x, v.y, v.z);
        }
      }
    }
    Object.assign(now, saved);
    return pts;
  }

  function place(dist, at = look) {
    camera.position.set(at.x, at.y + dist * LIFT, at.z + dist);
    camera.lookAt(at.x, at.y, at.z);
    camera.updateMatrixWorld();
  }
  // The picture's extent of the points from this distance, in -1..1 units: [left, right, bottom, top].
  function extent(pts, dist, at = look) {
    place(dist, at);
    const e = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < pts.length; i += 3) {
      v.set(pts[i], pts[i + 1], pts[i + 2]).project(camera);
      if (v.x < e[0]) e[0] = v.x;
      if (v.x > e[1]) e[1] = v.x;
      if (v.y < e[2]) e[2] = v.y;
      if (v.y > e[3]) e[3] = v.y;
    }
    return e;
  }
  function nearestFit(pts) {
    let lo = 5, hi = 400;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2, e = extent(pts, mid);
      if (Math.max(-e[0], e[1], -e[2], e[3]) <= MARGIN) hi = mid; else lo = mid;
    }
    return hi;
  }

  function fit() {
    const w = still ? still.width : stage.clientWidth;
    const h = still ? still.height : stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const close = Math.min(1, Math.max(0, (1.8 - camera.aspect) / 0.6)); // 0 on wide screens, 1 on narrow ones
    LAPTOP_X = -7.5 + 3.0 * close;
    PHONE_X = 7.7 - 2.5 * close;
    const pts = reachablePoints();
    look.x = 0;
    look.y = 3.7;
    let dist = nearestFit(pts);
    // Centre what can be reached, then fit again from there.
    const e = extent(pts, dist);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    look.x += ((e[0] + e[1]) / 2) * tanV * camera.aspect * dist;
    look.y += ((e[2] + e[3]) / 2) * tanV * dist;
    dist = nearestFit(pts);
    place(dist);
    over = { x: look.x, y: look.y, z: look.z, dist };
    if (pointable) fitFocus();
  }

  // ---------- Focus: where the camera goes for each device ----------
  // The camera faces the device's screen square on, along the line straight out from its middle, and backs off until
  // the device fits the space the summary leaves (beside it on wide stages, above it on narrow ones). To put it in
  // that space without turning the camera, which would show the screen at an angle, the picture itself is shifted
  // (a lens shift, like a tilt-shift lens). Measured with the device turned to face forward; while it's in focus the
  // camera follows its screen, so scrolling the scene apart doesn't lose it.
  let over = null;
  const narrow = matchMedia("(max-width: 780px)"); // styles.css moves the summary below the device at the same width
  const centre = new THREE.Vector3(), normal = new THREE.Vector3();
  function facing(d, dist) {
    d.screen.getWorldPosition(centre);
    d.screen.getWorldDirection(normal);
    camera.position.copy(normal).multiplyScalar(dist).add(centre);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
  }
  function measure(pts) {
    const e = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < pts.length; i += 3) {
      v.set(pts[i], pts[i + 1], pts[i + 2]).project(camera);
      e[0] = Math.min(e[0], v.x); e[1] = Math.max(e[1], v.x); e[2] = Math.min(e[2], v.y); e[3] = Math.max(e[3], v.y);
    }
    return e;
  }
  function fitFocus() {
    const saved = Object.assign({}, now);
    // On narrow stages the summary sits under the device: measure it with each device's own text, and keep the
    // device above it.
    const panelTop = (i) => { fill(i); return -1 + (2 * (info.box.offsetHeight + 0.03 * stage.clientHeight)) / stage.clientHeight; };
    devices.forEach((d, i) => {
      const [l, r, b, t] = narrow.matches ? [-0.88, 0.88, panelTop(i), 0.88] : [-0.88, 0.14, -0.78, 0.78];
      Object.assign(now, { yaw: 0, pitch: 0, spread: 0, f0: 0, f1: 0, f2: 0, ["f" + i]: 1 });
      pose(1, false);
      rig.updateMatrixWorld(true);
      const pts = [];
      for (const m of d.parts) {
        const pos = m.geometry.attributes.position;
        for (let k = 0; k < pos.count; k++) {
          v.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld);
          pts.push(v.x, v.y, v.z);
        }
      }
      const size = (dist) => { facing(d, dist); const e = measure(pts); return e[1] - e[0] <= r - l && e[3] - e[2] <= t - b; };
      let near = 3, far = 400;
      for (let k = 0; k < 24; k++) { const mid = (near + far) / 2; if (size(mid)) far = mid; else near = mid; }
      facing(d, far);
      const e = measure(pts);
      d.aim = { dist: far, sx: (l + r) / 2 - (e[0] + e[1]) / 2, sy: (b + t) / 2 - (e[2] + e[3]) / 2 };
    });
    Object.assign(now, saved);
    if (focused >= 0) fill(focused);
  }

  // Put the camera between the whole scene and the device in focus, by how far it's in focus, eased at both ends.
  const smooth = (f) => f * f * (3 - 2 * f);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  function aim() {
    if (!over) return;
    to.set(over.x, over.y, over.z);
    from.set(over.x, over.y + over.dist * LIFT, over.z + over.dist);
    let sx = 0, sy = 0;
    devices.forEach((d, i) => {
      const f = smooth(now["f" + i]);
      if (!f || !d.aim) return;
      d.screen.getWorldPosition(centre);
      d.screen.getWorldDirection(normal);
      from.lerp(normal.multiplyScalar(d.aim.dist).add(centre), f);
      to.lerp(centre, f);
      sx += d.aim.sx * f;
      sy += d.aim.sy * f;
    });
    camera.position.copy(from);
    camera.lookAt(to);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -sx; // the lens shift: moves the picture without turning the camera
    camera.projectionMatrix.elements[9] = -sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function draw(t) {
    pose(t);
    rig.updateMatrixWorld(true);
    aim();
    renderer.render(scene, camera);
  }

  // ---------- Motion ----------
  // f0, f1, f2: how far each device is in focus; h0, h1, h2: how far the mouse is over it (0 to 1).
  const now = { yaw: 0, pitch: 0, spread: 0, f0: 0, f1: 0, f2: 0, h0: 0, h1: 0, h2: 0 };
  const want = { ...now };
  const RATE = { yaw: 0.08, pitch: 0.08, spread: 0.08, f0: 0.06, f1: 0.06, f2: 0.06, h0: 0.2, h1: 0.2, h2: 0.2 };
  let introStart = -1;
  const INTRO_MS = 1800;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - clamp01(t), 3);

  // t runs 0 to 1 over the opening: everything rises into place and the laptop opens.
  function pose(t, intro = !skipIntro) {
    const e = intro ? ease(t) : 1;
    lid.rotation.x = LID_SHUT + (LID_OPEN - LID_SHUT) * (intro ? ease((t - 0.15) / 0.85) : 1);
    rig.position.y = (1 - e) * -0.7;
    rig.rotation.y = now.yaw + (1 - e) * -0.2;
    rig.rotation.x = now.pitch;
    laptop.position.x = LAPTOP_X - now.spread * 1.4;
    phone.position.x = PHONE_X + now.spread * 1.4;
    tv.position.z = TV_Z - now.spread * 1.5;
    // The device in focus turns to face forward; the others shrink back and fade away. With the mouse over a device,
    // the other screens dim a little.
    const FOCUS_DIM = 0.5;
    const most = (key, i) => Math.max(...devices.map((_, j) => (j === i ? 0 : now[key + j])));
    devices.forEach((d, i) => {
      const others = most("f", i);
      d.group.rotation.y = d.rest * (1 - now["f" + i]);
      d.group.scale.setScalar(1 - 0.1 * others);
      fade(d, 1 - others);
      // Seen square on, the metal and glass mirror the bright panels of the room they reflect (RoomEnvironment) and
      // flare white, so the device in focus reflects less of it.
      for (const mat of d.materials) if (mat.envMap) mat.envMapIntensity = 1 - FOCUS_DIM * now["f" + i];
      const m = d.screen.material;
      if (m.map) m.color.setScalar(1 - 0.45 * most("h", i));
    });
    shadowMat.opacity = 1 - 0.6 * Math.max(now.f0, now.f1, now.f2);
  }

  let running = false, visible = true;
  function frame(time) {
    if (introStart < 0) introStart = time;
    const t = calm ? 1 : (time - introStart) / INTRO_MS;
    let moving = t < 1;
    for (const k in RATE) {
      const d = want[k] - now[k];
      // With reduced motion nothing glides: a device in focus is simply shown that way.
      if (Math.abs(d) > 0.0002 && !calm) { now[k] += d * RATE[k]; moving = true; } else now[k] = want[k];
    }
    draw(t);
    settle();
    placeTag();
    if (moving && visible && !calm) requestAnimationFrame(frame);
    else running = false;
  }
  function kick() {
    if (running || !visible) return;
    running = true;
    requestAnimationFrame(frame);
  }

  if (!calm) {
    if (matchMedia("(pointer: fine)").matches) {
      window.addEventListener("pointermove", (e) => {
        const steady = focused >= 0; // hold the scene still while a device is in focus
        want.yaw = steady ? 0 : (e.clientX / window.innerWidth - 0.5) * 2 * MAX_YAW;
        want.pitch = steady ? 0 : (e.clientY / window.innerHeight - 0.5) * 2 * MAX_PITCH;
        kick();
      }, { passive: true });
    }
    window.addEventListener("scroll", () => {
      const r = stage.getBoundingClientRect();
      want.spread = Math.min(1, Math.max(0, -r.top / (r.height || 1))) * MAX_SPREAD;
      kick();
    }, { passive: true });
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (!visible && focused >= 0) { // scrolled away: back to the whole scene at once, as nobody is watching
        focus(-1);
        devices.forEach((_, j) => { now["f" + j] = 0; });
        settle();
      }
      kick();
    }).observe(stage);
  }

  // ---------- Pointing at a device ----------
  // Clicking or tapping a device brings it into focus; doing it again goes to its section. Clicking or tapping
  // anywhere else in the scene, "All devices" or Esc brings back the whole scene, as does scrolling it out of view.
  // With a mouse over a device, the other screens dim and its name shows above it.
  let focused = -1, hovered = -1, info = null, tag = null, hint = null;
  if (pointable) {
    info = summaryPanel();
    if (mouse) {
      tag = document.createElement("div");
      tag.className = "hero-tag";
      tag.setAttribute("aria-hidden", "true"); // the canvas is hidden from screen readers, so its label is too
      tag.append(document.createElement("span"), document.createElement("b")); // like a section: platform, then name
      stage.appendChild(tag);
    }
    // A line under the scene saying the devices open; shown once the opening is over, hidden while one is open.
    hint = document.createElement("p");
    hint.className = "hero-hint";
    hint.textContent = (mouse ? "Click" : "Tap") + " a device to see more";
    stage.appendChild(hint);
    const ray = new THREE.Raycaster(), at = new THREE.Vector2();
    const groups = devices.map((d) => d.group);
    const under = (e) => {
      const r = canvas.getBoundingClientRect();
      at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(at, camera);
      const hit = ray.intersectObjects(groups, true).find((h) => groups[h.object.userData.device].visible);
      return hit ? hit.object.userData.device : -1;
    };
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !stage.classList.contains("ready")) return;
      const i = under(e);
      stage.classList.toggle("pointing", i >= 0); // cursor.js grows its ring over a device
      hover(focused < 0 ? i : -1);
    }, { passive: true });
    canvas.addEventListener("pointerleave", () => { stage.classList.remove("pointing"); hover(-1); });
    canvas.addEventListener("click", (e) => {
      if (!stage.classList.contains("ready")) return;
      const i = under(e);
      if (i >= 0 && i === focused) {
        const to = document.getElementById(devices[i].section);
        if (to) to.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
      } else focus(i);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") focus(-1); });
  }

  // The version comes from what app.js saved when it filled in the download buttons, so it costs no request.
  function version(repo) {
    try { return JSON.parse(sessionStorage.getItem("release:" + repo)).release.version || ""; } catch (e) { return ""; }
  }

  // Laid out like the apps' own sections further down: eyebrow, title, tagline, buttons, then what it runs on.
  function summaryPanel() {
    const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; };
    const box = el("aside", "hero-info", stage);
    box.setAttribute("aria-live", "polite");
    const parts = { platform: el("p", "eyebrow", box), name: el("h3", "", box), summary: el("p", "hero-info-text", box) };
    const links = el("p", "ctas", box);
    parts.get = el("a", "button", links);
    parts.get.href = "#get";
    parts.get.textContent = "Download";
    parts.more = el("a", "more", links);
    parts.more.textContent = "See more";
    parts.needs = el("p", "small dim", box);
    const back = el("button", "hero-info-back", box);
    back.type = "button";
    back.textContent = "All devices";
    back.addEventListener("click", () => focus(-1));
    return { box, parts };
  }

  function hover(i) {
    if (i === hovered || !tag) return;
    hovered = i;
    devices.forEach((_, j) => { want["h" + j] = j === i ? 1 : 0; });
    if (i >= 0) { tag.firstChild.textContent = devices[i].platform; tag.lastChild.textContent = devices[i].name; }
    tag.classList.toggle("show", i >= 0);
    placeTag();
    kick();
  }

  // Keep the name just above the device, and inside the stage.
  function placeTag() {
    if (!tag || hovered < 0) return;
    devices[hovered].top.getWorldPosition(v).project(camera);
    const w = stage.clientWidth, h = stage.clientHeight;
    const x = Math.min(w - tag.offsetWidth / 2 - 8, Math.max(tag.offsetWidth / 2 + 8, ((v.x + 1) / 2) * w));
    const y = Math.max(tag.offsetHeight + 8, ((1 - v.y) / 2) * h);
    tag.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-100%)";
  }

  function focus(i) {
    if (i === focused) return;
    focused = i;
    hover(-1);
    devices.forEach((_, j) => { want["f" + j] = j === i ? 1 : 0; });
    if (i >= 0) { want.yaw = 0; want.pitch = 0; }
    if (info) {
      if (i >= 0) fill(i);
      info.box.classList.toggle("show", i >= 0);
    }
    stage.classList.toggle("focused", i >= 0);
    if (i >= 0) stage.classList.add("open"); // on phones the stage grows to fit the summary (styles.css)
    kick();
  }

  // The stage shrinks back only once the camera has glided all the way back to the whole scene: shrinking it at the
  // start would refit the camera mid-glide and make the scene jump.
  function settle() {
    if (focused < 0 && stage.classList.contains("open") && Math.max(now.f0, now.f1, now.f2) < 0.005) stage.classList.remove("open");
  }

  function fill(i) {
    const d = devices[i], p = info.parts, ver = version(d.repo);
    p.platform.textContent = d.platform;
    p.name.textContent = d.name;
    p.summary.textContent = d.summary;
    p.needs.textContent = d.needs + (ver ? " · Version " + ver : "");
    p.more.href = "#" + d.section;
  }

  // ---------- Pictures, then the first frame ----------
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const img = (name) => new URL("img/" + name, import.meta.url).href;
  const pictures = [[laptopScreen, img("laptop-screen.webp")], [tvScreen, img("tv-player.webp")], [phoneScreen, img("phone-music.webp")]];
  Promise.all(pictures.map(([, src]) => loader.loadAsync(src))).then((textures) => {
    textures.forEach((tex, i) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const m = pictures[i][0].userData.material;
      m.map = tex;
      m.color.set(0xffffff);
      m.needsUpdate = true;
    });
    fit();
    if (still) {
      if (still.pose) Object.assign(now, still.pose); // tools/make_hero_still.py --check: the far ends of the motion
      pose(still.t != null ? still.t : 1);
      renderer.render(scene, camera);
      window.__heroStill = canvas.toDataURL("image/png");
      return;
    }
    new ResizeObserver(() => { fit(); if (!running) draw(calm ? 1 : 2); }).observe(stage);
    draw(calm ? 1 : 0);
    stage.classList.add("ready");
    if (hint) setTimeout(() => hint.classList.add("show"), calm ? 0 : INTRO_MS);
    kick();
  }).catch(() => stage.classList.add("no-gl")); // a picture didn't load: show the still instead
}
