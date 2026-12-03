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
  const body = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.85, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const darkBody = new THREE.MeshPhysicalMaterial({ color: 0x141518, metalness: 0.6, roughness: 0.45, clearcoat: 0.2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0, roughness: 0.08, clearcoat: 1 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.5, roughness: 0.6 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x34363b, metalness: 0.7, roughness: 0.38 });

  // A flat rounded rectangle whose texture spans it exactly, for screens and glass.
  function roundedRect(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ShapeGeometry(s, 10);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
    return g;
  }
  const box = (w, h, d, r) => new THREE.RoundedBoxGeometry(w, h, d, 4, r);
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
  function screen(w, h, r, z) {
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const o = mesh(roundedRect(w, h, r), m, 0, 0, z);
    o.userData.material = m;
    return o;
  }

  // ---------- Laptop ----------
  const laptop = new THREE.Group();
  const laptopBase = mesh(box(9, 0.3, 6.2, 0.13), body, 0, 0.15, 0);
  laptop.add(laptopBase);
  const keys = mesh(new THREE.PlaneGeometry(8.1, 3.1), deck, 0, 0.302, -1.05);
  keys.rotation.x = -Math.PI / 2;
  laptop.add(keys);
  const trackpad = mesh(roundedRect(3, 1.75, 0.12), pad, 0, 0.302, 1.75);
  trackpad.rotation.x = -Math.PI / 2;
  laptop.add(trackpad);
  const lid = new THREE.Group(); // turns about the hinge at the back edge
  lid.position.set(0, 0.3, -3.0);
  const lidBody = mesh(box(9, 5.95, 0.2, 0.09), body, 0, 2.975, 0);
  lid.add(lidBody);
  lid.add(mesh(roundedRect(8.86, 5.82, 0.08), glass, 0, 2.975, 0.101));
  const laptopScreen = screen(8.4, 5.25, 0.03, 0.103);
  laptopScreen.position.y = 3.06;
  lid.add(laptopScreen);
  laptop.add(lid);
  // Where the laptop and phone stand; fit() moves them in toward the TV on narrow screens.
  let LAPTOP_X = -7.5, PHONE_X = 7.7;
  const TV_Z = -4.8;
  laptop.position.set(LAPTOP_X, 0, 2.6);
  laptop.rotation.y = 0.46;
  const LID_OPEN = -0.27, LID_SHUT = Math.PI / 2 - 0.02;

  // ---------- TV ----------
  const tv = new THREE.Group();
  const TVY = 5.75;
  const tvBody = mesh(box(13.6, 7.9, 0.34, 0.08), darkBody, 0, TVY, 0);
  tv.add(tvBody);
  tv.add(mesh(box(8, 4.6, 0.5, 0.2), darkBody, 0, TVY, -0.3));
  tv.add(mesh(roundedRect(13.48, 7.78, 0.06), glass, 0, TVY, 0.171));
  const tvScreen = screen(13.2, 7.425, 0.02, 0.173);
  tvScreen.position.y = TVY + 0.05;
  tv.add(tvScreen);
  tv.add(mesh(box(0.9, 2.2, 0.28, 0.1), body, 0, 1.2, -0.3));
  const tvFoot = mesh(box(5, 0.18, 2.4, 0.08), body, 0, 0.09, -0.3);
  tv.add(tvFoot);
  tv.position.set(0.5, 0, TV_Z);

  // ---------- Phone ----------
  const phone = new THREE.Group();
  const phoneBody = mesh(box(3.72, 7.94, 0.36, 0.42), body, 0, 0, 0);
  phone.add(phoneBody);
  phone.add(mesh(roundedRect(3.64, 7.86, 0.4), glass, 0, 0, 0.181));
  const phoneScreen = screen(3.44, 7.64, 0.3, 0.183);
  phone.add(phoneScreen);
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
  const outline = [laptopBase, lidBody, tvBody, tvFoot, phoneBody]; // the outer shapes, for fit()

  // ---------- How far things move ----------
  const MAX_YAW = 0.11, MAX_PITCH = 0.03, MAX_SPREAD = 0.8; // tools/make_hero_still.py --check uses the same
  const moves = !calm || !!still; // the still is framed like the moving scene, so the two look alike
  const turns = moves && (!!still || matchMedia("(pointer: fine)").matches);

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
    for (const yaw of turns ? [-MAX_YAW, 0, MAX_YAW] : [0])
      for (const pitch of turns ? [-MAX_PITCH, MAX_PITCH] : [0])
        for (const spread of moves ? [0, MAX_SPREAD] : [0]) poses.push({ yaw, pitch, spread, t: 1 });
    if (moves) for (const t of [0, 0.3, 0.6]) poses.push({ yaw: 0, pitch: 0, spread: 0, t });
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

  function place(dist) {
    camera.position.set(look.x, look.y + dist * LIFT, look.z + dist);
    camera.lookAt(look.x, look.y, look.z);
    camera.updateMatrixWorld();
  }
  // The picture's extent of the points from this distance, in -1..1 units: [left, right, bottom, top].
  function extent(pts, dist) {
    place(dist);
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
  }

  // ---------- Motion ----------
  const now = { yaw: 0, pitch: 0, spread: 0 };
  const want = { yaw: 0, pitch: 0, spread: 0 };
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
  }

  let running = false, visible = true;
  function frame(time) {
    if (introStart < 0) introStart = time;
    const t = calm ? 1 : (time - introStart) / INTRO_MS;
    let moving = t < 1;
    for (const k of ["yaw", "pitch", "spread"]) {
      const d = want[k] - now[k];
      if (Math.abs(d) > 0.0002) { now[k] += d * 0.08; moving = true; } else now[k] = want[k];
    }
    pose(t);
    renderer.render(scene, camera);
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
        want.yaw = (e.clientX / window.innerWidth - 0.5) * 2 * MAX_YAW;
        want.pitch = (e.clientY / window.innerHeight - 0.5) * 2 * MAX_PITCH;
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
      kick();
    }).observe(stage);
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
    new ResizeObserver(() => { fit(); if (!running) { pose(calm ? 1 : 2); renderer.render(scene, camera); } }).observe(stage);
    pose(calm ? 1 : 0);
    renderer.render(scene, camera);
    stage.classList.add("ready");
    kick();
  }).catch(() => stage.classList.add("no-gl")); // a picture didn't load: show the still instead
}
