/**
 * Case.zip locker — real hinged door (same mesh/textures closed & open).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { sfx } from "./sfx.js?v=7";
import { syncUrl, pathToRoute } from "./router.js?v=1";

const MODEL_URL = "/models/case/locker.glb?v=3";
// Slight yaw so the hinge/right edge reads in 3D (not a flat billboard)
const VIEW_Y = 0.28;
// Match Case.zip open pose (~142°); keep shy of flat so the door stays readable
const OPEN_ANGLE = THREE.MathUtils.degToRad(118);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const mount = document.querySelector(".stage__model");
if (!mount) throw new Error("Missing .stage__model");

const canvas = document.createElement("canvas");
canvas.className = "locker-canvas";
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", "Metal locker. Click to open or close.");
mount.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xffffff, 0x1c1c22, 0.95));
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const key = new THREE.DirectionalLight(0xfff2e6, 1.95);
key.position.set(2.5, 4.0, 2.8);
scene.add(key);
const fill = new THREE.DirectionalLight(0xa8bdd4, 0.85);
fill.position.set(-2.4, 1.5, 1.6);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.6);
rim.position.set(0.3, 2.2, -3.0);
scene.add(rim);

const root = new THREE.Group();
scene.add(root);

/** @type {THREE.Object3D | null} */
let door = null;
let isOpen = false;
let doorAngle = 0;
let doorTarget = 0;
let ready = false;
let portRevealed = false;

const camHome = new THREE.Vector3();
const camClose = new THREE.Vector3();
const lookAt = new THREE.Vector3(0, 0.5, 0);
const HOME_FOV = 30;
const CLOSE_FOV = 18;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovering = false;

// Sporadic "something inside" thrash — different every time
const basePos = new THREE.Vector3();
const BASE_SCALE = 0.52;
const shake = {
  active: false,
  t: 0,
  dur: 0,
  kind: 0,
  amp: 1,
  nextAt: 1.2,
  ox: 0,
  oy: 0,
  oz: 0,
  rx: 0,
  ry: 0,
  rz: 0,
};

/** Entrance gate — blocks interaction until the fall finishes. */
const drop = {
  active: false,
};

/** Wait for click-to-enter (audio unlock) + model load, then fall. */
let siteEntered = document.body.classList.contains("is-entered");
let modelReadyForFall = false;
let fallStarted = false;

function tryStartFall() {
  if (fallStarted || !siteEntered || !modelReadyForFall || !ready) return;
  fallStarted = true;
  playEntranceFall();
}

window.addEventListener("site:entered", () => {
  siteEntered = true;
  tryStartFall();
});

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function startShake(now) {
  shake.active = true;
  shake.t = 0;
  shake.kind = (Math.random() * 5) | 0;
  shake.amp = rand(1.0, 1.4) * (isOpen ? 0.55 : 1);
  // Anticipation + strike + settle — short enough to feel snappy
  shake.dur = rand(0.48, 0.72);
  shake.nextAt = now + rand(2.8, 5.0);
  sfx.thrash();
}

/** Decaying bounce: sharp hits early, soft overshoots after. */
function impactSettle(u, hits = 2.2) {
  // anticipation dip in first ~18%, then strike+settle
  if (u < 0.18) {
    const a = u / 0.18;
    return -0.35 * Math.sin(a * Math.PI); // pull back
  }
  const v = (u - 0.18) / 0.82; // 0→1 after anticipation
  const decay = Math.exp(-3.2 * v);
  return Math.sin(v * Math.PI * hits) * decay;
}

function sampleShake(u) {
  const a = shake.amp;
  const k = impactSettle(u, shake.kind === 3 ? 3.1 : 2.15);
  const k2 = impactSettle(Math.min(1, u + 0.04), 2.4); // slight offset = follow-through lag
  let x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0;

  switch (shake.kind) {
    case 0: // hop — wind up down, pop up, settle
      y = k * 0.15 * a;
      rz = k2 * 0.08 * a;
      break;
    case 1: // side slam
      x = k * 0.12 * a;
      rz = k * 0.15 * a;
      ry = k2 * 0.07 * a;
      break;
    case 2: // forward body-check
      z = k * 0.11 * a;
      rx = k * 0.13 * a;
      y = Math.max(0, k2) * 0.05 * a;
      break;
    case 3: // double thrash (more hits, still decaying)
      x = k * 0.1 * a;
      y = Math.abs(k) * 0.09 * a;
      rz = k2 * 0.12 * a;
      ry = k * 0.08 * a;
      break;
    default: // twist-knock then hop settle
      ry = k * 0.11 * a;
      rz = k2 * 0.1 * a;
      y = Math.max(0, impactSettle(u, 1.6)) * 0.12 * a;
      x = k * 0.05 * a;
      break;
  }

  return { x, y, z, rx, ry, rz };
}

/** World-space size after first fit (before recentering again on resize). */
const fittedSize = new THREE.Vector3();
let cameraFitted = false;

function resize() {
  const w = mount.clientWidth || 1;
  const h = mount.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (cameraFitted) frameCamera();
}

/**
 * Place the locker once so its feet sit on y=0 and XZ is centered.
 * Safe to call only once after load.
 */
function fitCamera(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.y -= box.min.y;
  object.position.z -= center.z;
  fittedSize.copy(size);
  cameraFitted = true;
  frameCamera();
}

/**
 * Distance/FOV framing from current mount aspect — keeps headroom so the
 * model never climbs into the title on short Chromebook viewports.
 */
function frameCamera() {
  if (!cameraFitted) return;
  const height = Math.max(fittedSize.y, 0.5);
  const width = Math.max(fittedSize.x, 0.5);
  const aspect = Math.max(camera.aspect || 1, 0.2);
  const vFov = THREE.MathUtils.degToRad(HOME_FOV);
  const halfH = height * 0.5;
  const halfW = width * 0.5;
  // Fit height + width into the frustum with padding
  const distH = halfH / Math.tan(vFov / 2);
  const distW = halfW / (Math.tan(vFov / 2) * aspect);
  // Extra pull-back on short/wide frames so the top stays clear of the masthead
  const shortPad = aspect > 1.35 ? 1.28 : aspect > 1.1 ? 1.2 : 1.14;
  const dist = Math.max(distH, distW, 2.3) * shortPad;

  lookAt.set(0, height * 0.48, 0);
  camHome.set(0, height * 0.46, dist);
  camClose.set(0, height * 0.5, dist * 0.62);
  camera.position.copy(camHome);
  camera.fov = HOME_FOV;
  camera.updateProjectionMatrix();
  camera.lookAt(lookAt);
}

function hitLocker(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(root.children, true).length > 0;
}

/**
 * Heavy locker drop — continuous motion only (no pose teleports).
 * Tip → gravity arc → thud squash → one soft bounce → settle to rest.
 */
function playEntranceFall() {
  drop.active = true;
  shake.nextAt = 1e9;

  const h = Math.max(mount.clientHeight || window.innerHeight, 320);
  const G = h * 8.5;
  const REST = 0.2;
  const GROUND = 0;
  const ROT_MAX = 14;

  let x = -h * 0.02;
  let y = -(h * 1.15);
  let vx = h * 0.03;
  let vy = 0;
  let rot = -4;
  let vr = 0;
  let sx = 1;
  let sy = 1;
  // Scale driven toward targets so impacts don't pop
  let tx = 1;
  let ty = 1;

  let phase = "anticipate";
  let phaseT = 0;
  let impacts = 0;
  let last = performance.now();
  let airPlayed = false;

  canvas.style.transformOrigin = "50% 100%";
  sfx.unlock();

  const apply = () => {
    rot = THREE.MathUtils.clamp(rot, -ROT_MAX, ROT_MAX);
    canvas.style.transform =
      `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) ` +
      `rotate(${rot.toFixed(3)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  };

  const done = () => {
    canvas.style.transform = "";
    canvas.style.transformOrigin = "";
    drop.active = false;
    shake.nextAt = -1;
    signalLockerReady();
  };

  // Smoothly chase scale targets (keeps squash/stretch continuous)
  const chaseScale = (dt, rate) => {
    const k = 1 - Math.exp(-rate * dt);
    sx += (tx - sx) * k;
    sy += (ty - sy) * k;
  };

  apply();

  const tick = (now) => {
    let dt = (now - last) / 1000;
    last = now;
    // Avoid huge first-frame jumps if the tab hiccups
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0) {
      requestAnimationFrame(tick);
      return;
    }
    phaseT += dt;

    if (phase === "anticipate") {
      const u = Math.min(1, phaseT / 0.18);
      const ease = u * u * (3 - 2 * u);
      rot = -4 - 2.5 * ease;
      ty = 1 - 0.03 * Math.sin(u * Math.PI);
      tx = 1 + 0.02 * Math.sin(u * Math.PI);
      chaseScale(dt, 18);
      apply();
      if (u >= 1) {
        phase = "fall";
        phaseT = 0;
        vr = -10;
        vy = h * 0.15;
        tx = 1;
        ty = 1;
        if (!airPlayed) {
          airPlayed = true;
          sfx.fallAir();
        }
      }
      requestAnimationFrame(tick);
      return;
    }

    if (phase === "fall") {
      vy += G * dt;
      y += vy * dt;
      x += vx * dt;
      rot += vr * dt;
      vr *= Math.exp(-0.55 * dt);

      if (y < GROUND - 2 && vy > 0) {
        // Stretch from speed — chased, not assigned
        const stretch = Math.min(0.09, Math.abs(vy) / (h * 14));
        ty = 1 + stretch;
        tx = 1 - stretch * 0.45;
      } else if (y < GROUND - 2) {
        tx = 1;
        ty = 1;
      }
      chaseScale(dt, y < GROUND - 2 ? 14 : 20);

      if (y >= GROUND && vy > 0) {
        // Continuous contact: don't teleport y past ground more than the step
        y = GROUND;
        impacts += 1;
        if (impacts === 1) sfx.land();
        const impact = vy;

        const lean = impacts === 1 ? 1 : -0.5;
        // Add impulses — never replace state (avoids snaps)
        vx += lean * h * 0.045;
        vr += lean * 38;
        vy = -impact * REST;

        const smash = Math.min(0.18, impact / (h * 8));
        ty = 1 - smash;
        tx = 1 + smash * 0.8;

        if (impacts >= 2 || Math.abs(vy) < h * 0.5) {
          // Blend into settle — keep remaining vy as a soft plant, don't zero-pop
          phase = "settle";
          phaseT = 0;
        }
      }

      apply();
      requestAnimationFrame(tick);
      return;
    }

    // SETTLE — still integrate lightly so nothing freezes mid-pose
    if (y > GROUND) {
      vy += G * dt;
      y += vy * dt;
      if (y >= GROUND) {
        y = GROUND;
        vy *= -0.08;
        if (Math.abs(vy) < h * 0.2) vy = 0;
      }
    } else {
      y = GROUND;
      vy = 0;
    }

    x += vx * dt;
    vx += -x * 10 * dt; // spring home
    vx *= Math.exp(-4 * dt);

    vr += -rot * 16 * dt;
    vr *= Math.exp(-5 * dt);
    rot += vr * dt;

    tx = 1;
    ty = 1;
    chaseScale(dt, 12);

    apply();

    const quiet =
      Math.abs(rot) < 0.15 &&
      Math.abs(vr) < 1 &&
      Math.abs(x) < 0.4 &&
      Math.abs(vx) < 2 &&
      Math.abs(y - GROUND) < 0.4 &&
      Math.abs(sx - 1) < 0.008 &&
      Math.abs(sy - 1) < 0.008;

    if (quiet) {
      done();
      return;
    }

    // Soft finish: ease whatever remains to rest instead of snapping clear
    if (phaseT > 1.25) {
      const k = 1 - Math.exp(-10 * dt);
      x += (0 - x) * k;
      y += (GROUND - y) * k;
      rot += (0 - rot) * k;
      sx += (1 - sx) * k;
      sy += (1 - sy) * k;
      vx = vr = 0;
      apply();
      if (
        Math.abs(x) < 0.15 &&
        Math.abs(rot) < 0.1 &&
        Math.abs(sx - 1) < 0.005 &&
        Math.abs(sy - 1) < 0.005
      ) {
        done();
        return;
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function signalLockerReady() {
  if (window.__lockerReady) return;
  window.__lockerReady = true;
  window.dispatchEvent(new CustomEvent("locker:ready"));
}

function revealPort() {
  portRevealed = true;
  document.body.classList.add("port-open");
  document.body.style.setProperty("--open-t", "1");
}

function setOpen(next, { force = false, instant = false, silent = false } = {}) {
  if (!ready) return;
  if (drop.active && !force) return;
  const wasOpen = isOpen;
  isOpen = !!next;
  doorTarget = isOpen ? OPEN_ANGLE : 0;
  if (instant) {
    doorAngle = doorTarget;
    if (door) {
      door.rotation.x = 0;
      door.rotation.y = doorAngle;
      door.rotation.z = 0;
    }
  }
  // Black portfolio reveal only when the door finishes opening (see animate)
  if (!isOpen) {
    if (portRevealed && !silent) sfx.whooshOut();
    portRevealed = false;
    document.body.classList.remove("port-open");
    document.body.style.setProperty("--open-t", "0");
  }
  if (isOpen && !wasOpen) {
    if (!silent) {
      sfx.unlock();
      sfx.doorOpen();
      syncUrl("locker");
    }
  }
  if (!isOpen && wasOpen) {
    if (!silent) {
      sfx.unlock();
      sfx.doorClose();
      syncUrl("home");
    }
  }
  if (instant && isOpen) revealPort();
  window.dispatchEvent(
    new CustomEvent("locker:openchange", { detail: { open: isOpen } })
  );
}

window.addEventListener("route:apply", (e) => {
  const route = e.detail?.route || "home";
  const wantOpen = route !== "home";
  // Inside the locker, play the door. Every other page restores in place.
  const instant = route !== "locker";
  if (wantOpen === isOpen) {
    if (instant && wantOpen) revealPort();
    return;
  }
  const opts = { force: true, instant, silent: instant };
  if (drop.active) {
    // Fall still running — open/close as soon as it settles
    const once = () => {
      window.removeEventListener("locker:ready", once);
      setOpen(wantOpen, opts);
    };
    window.addEventListener("locker:ready", once);
    return;
  }
  setOpen(wantOpen, opts);
});

function toggleDoor() {
  setOpen(!isOpen);
}

function smoothstep(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

canvas.addEventListener("pointermove", (e) => {
  if (!ready || drop.active) return;
  const next = hitLocker(e.clientX, e.clientY);
  if (next !== hovering) {
    hovering = next;
    canvas.classList.toggle("is-hover", hovering);
  }
});
canvas.addEventListener("pointerleave", () => {
  hovering = false;
  canvas.classList.remove("is-hover");
});
canvas.addEventListener("click", async (e) => {
  if (drop.active) return;
  if (!hitLocker(e.clientX, e.clientY)) return;
  await sfx.unlock();
  toggleDoor();
});

// Click the black veil to close and return to the locker
const veil = document.querySelector(".port-veil");
if (veil) {
  veil.addEventListener("click", () => {
    if (isOpen) setOpen(false);
  });
}

window.addEventListener("locker:requestclose", () => {
  if (isOpen) setOpen(false);
});

new GLTFLoader().load(
  MODEL_URL,
  (gltf) => {
    const model = gltf.scene;
    root.add(model);

    /** @type {THREE.Object3D | null} */
    let doorMesh = null;
    /** @type {THREE.Object3D | null} */
    let bodyMesh = null;
    model.traverse((c) => {
      if (c.name === "locker_door") doorMesh = c;
      if (c.name === "locker_body") bodyMesh = c;
      if (!c.isMesh || !c.material) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        m.side = THREE.DoubleSide;
        m.envMapIntensity = 1.15;
        m.needsUpdate = true;
      }
      c.frustumCulled = false;
    });

    /*
     * locker.glb places locker_door's origin on the right-hand hinge already.
     * Rotate ONLY that node — never root/model/locker — so the shell stays put.
     */
    if (doorMesh) {
      doorMesh.rotation.set(0, 0, 0);
      door = doorMesh;
    } else {
      console.error("locker_door missing from GLB — door will not swing");
      door = null;
    }

    if (!bodyMesh) {
      console.warn("locker_body missing — open may look like a whole-model turn");
    }

    root.scale.setScalar(BASE_SCALE);
    fitCamera(root);
    root.rotation.set(0, VIEW_Y, 0);
    basePos.copy(root.position);

    // Debug: __locker.door.rotation.y should change; __locker.root.rotation.y stays VIEW_Y
    window.__locker = {
      root,
      door,
      body: bodyMesh,
      model,
      setOpen,
      forceOpen() {
        drop.active = false;
        canvas.style.transform = "";
        setOpen(true);
      },
      get dropActive() {
        return drop.active;
      },
      get open() {
        return isOpen;
      },
      get angle() {
        return doorAngle;
      },
    };

    ready = true;
    resize();
    if (pathToRoute() === "locker") {
      const hh = Math.max(mount.clientHeight || window.innerHeight, 320);
      canvas.style.transformOrigin = "50% 100%";
      // Park above the frame until enter gate dismisses, then fall with audio
      canvas.style.transform = `translate(${(-hh * 0.02).toFixed(1)}px, ${(-(hh * 1.15)).toFixed(1)}px) rotate(-4deg)`;
      canvas.classList.add("is-ready");
      modelReadyForFall = true;
      tryStartFall();
    } else {
      canvas.style.transform = "";
      signalLockerReady();
      canvas.classList.add("is-ready");
    }
  },
  undefined,
  (err) => {
    console.error(err);
    mount.classList.add("locker-failed");
  }
);

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (ready) {
    const openT = smoothstep(doorAngle / Math.max(OPEN_ANGLE, 1e-6));
    // CSS stage zoom lags so the hinged swing reads before the dive
    const zoomT = reduceMotion
      ? openT
      : smoothstep(Math.max(0, (openT - 0.32) / 0.68));
    document.body.style.setProperty("--open-t", zoomT.toFixed(4));

    if (shake.nextAt < 0) shake.nextAt = t + rand(1.4, 2.6);

    // Thrash only when mostly closed (after entrance)
    if (!drop.active && openT < 0.2) {
      if (!shake.active && t >= shake.nextAt) startShake(t);
    }
    if (shake.active) {
      shake.t += dt;
      const u = shake.t / Math.max(shake.dur, 0.001);
      if (u >= 1 || openT >= 0.35) {
        shake.active = false;
        shake.ox = shake.oy = shake.oz = 0;
        shake.rx = shake.ry = shake.rz = 0;
      } else {
        const s = sampleShake(u);
        const damp = (reduceMotion ? 0.55 : 1) * (1 - openT);
        shake.ox = s.x * damp;
        shake.oy = s.y * damp;
        shake.oz = s.z * damp;
        shake.rx = s.rx * damp;
        shake.ry = s.ry * damp;
        shake.rz = s.rz * damp;
      }
    }

    // Thrash is translation-only — never yaw/pitch the whole locker (that read as "turning")
    const shakeAmt = openT < 0.12 ? 1 : 0;
    root.position.set(
      basePos.x + shake.ox * shakeAmt,
      basePos.y + shake.oy * shakeAmt,
      basePos.z + shake.oz * shakeAmt
    );
    root.rotation.set(0, VIEW_Y, 0);
    root.scale.setScalar(BASE_SCALE);

    // Door swings first; zoom waits so the hinge is obvious
    const speed = 2.15;
    if (doorAngle < doorTarget) doorAngle = Math.min(doorTarget, doorAngle + dt * speed);
    if (doorAngle > doorTarget) doorAngle = Math.max(doorTarget, doorAngle - dt * speed);
    if (door) {
      door.rotation.x = 0;
      door.rotation.y = doorAngle;
      door.rotation.z = 0;
    }

    camera.position.lerpVectors(camHome, camClose, zoomT);
    camera.fov = HOME_FOV + (CLOSE_FOV - HOME_FOV) * zoomT;
    camera.updateProjectionMatrix();
    camera.lookAt(lookAt);

    // Iris after the door has swung aside
    if (isOpen && openT >= 0.72) {
      if (!portRevealed) {
        portRevealed = true;
        document.body.classList.add("port-open");
        sfx.whooshIn();
      }
    } else if (!isOpen && portRevealed && openT < 0.6) {
      portRevealed = false;
      document.body.classList.remove("port-open");
    }
  }

  renderer.render(scene, camera);
}

resize();
window.addEventListener("resize", resize);
animate();
