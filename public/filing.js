/**
 * Port view — snakegmf File Folders (product-style framing).
 * Edit FILE_NAMES: Folder_Left, Folder_Right, Folder_Top.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { sfx } from "./sfx.js?v=7";
import { openBio } from "./bio.js?v=13";
import { openProjects } from "./projects.js?v=22";

const FOLDERS_URL = "/models/filing/folders.glb";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const FILE_NAMES = [
  { id: "resume", name: "resume", doc: "/docs/resume.pdf?v=3" },
  { id: "projects", name: "projects" },
  { id: "bio", name: "bio" },
];

const FOLDER_MESH_NAMES = ["Folder_Left", "Folder_Right", "Folder_Top"];

const TINT_DEFAULT = new THREE.Color(0.92, 0.88, 0.82); // natural manila
const TINT_BOTTOM = new THREE.Color(0.62, 0.52, 0.40); // only the front/bottom folder

const mount = document.querySelector("[data-filing-mount]");
const labelEl = document.querySelector("[data-filing-label]");
const rootEl = document.querySelector("[data-filing]");
if (!mount || !rootEl) throw new Error("Missing filing mount");

const canvas = document.createElement("canvas");
canvas.className = "filing-canvas";
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", "File folders");
mount.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
  logarithmicDepthBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.1).texture;
pmrem.dispose();

// Soft studio lighting closer to the product render
scene.add(new THREE.HemisphereLight(0xf5efe6, 0x2a2218, 0.65));
scene.add(new THREE.AmbientLight(0xfff8f0, 0.35));
const key = new THREE.DirectionalLight(0xfff2e6, 1.25);
key.position.set(2.5, 5.5, 4.5);
scene.add(key);
const fill = new THREE.DirectionalLight(0xc5ccd6, 0.55);
fill.position.set(-3.5, 2.2, 2);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xe8dcc8, 0.4);
rim.position.set(-0.5, 3, -3.5);
scene.add(rim);

const root = new THREE.Group();
scene.add(root);

const foldersRoot = new THREE.Group();
root.add(foldersRoot);

/** @type {{ group: THREE.Object3D, baseWorld: THREE.Vector3, targetLift: number, lift: number, name: string, id: string }[]} */
const folders = [];
/** @type {string | null} */
let hoverId = null;
let ready = false;
/** @type {THREE.Object3D | null} */
let packRef = null;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const clock = new THREE.Clock();
const _world = new THREE.Vector3();
const _local = new THREE.Vector3();
const LIFT_WORLD = reduceMotion ? 0.12 : 0.32;

function resize() {
  const w = mount.clientWidth || 1;
  const h = mount.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function addShadowDisc() {
  // Soft contact shadow like the product shot (on black port)
  const canvas2 = document.createElement("canvas");
  canvas2.width = 256;
  canvas2.height = 256;
  const ctx = canvas2.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, "rgba(0,0,0,0.55)");
  g.addColorStop(0.45, "rgba(0,0,0,0.22)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.6), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.002;
  disc.renderOrder = -1;
  root.add(disc);
}

/**
 * Product framing: elevated, pulled back, looking at the CLOSED faces
 * (not into the open pocket). Pick the thin-axis side with fewer paper hits.
 */
function fitCamera() {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(foldersRoot);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const axes = [
    { axis: "x", len: size.x, dir: new THREE.Vector3(1, 0, 0) },
    { axis: "y", len: size.y, dir: new THREE.Vector3(0, 1, 0) },
    { axis: "z", len: size.z, dir: new THREE.Vector3(0, 0, 1) },
  ].sort((a, b) => a.len - b.len);

  const thin = axes[0];
  const faceSpan = Math.max(axes[1].len, axes[2].len);
  // Product framing — enlarge by moving camera in, not over-scaling the mesh
  const dist = faceSpan * 1.22;

  camera.up.set(0, 1, 0);
  camera.fov = 40;
  camera.updateProjectionMatrix();

  const candidates = [thin.dir.clone(), thin.dir.clone().negate()];
  let best = candidates[0];
  let bestScore = -Infinity;

  for (const dir of candidates) {
    const from = center.clone().addScaledVector(dir, dist);
    from.y = center.y + faceSpan * 0.28;
    const score = scoreProductView(from, center);
    if (score > bestScore) {
      bestScore = score;
      best = dir;
    }
  }

  camera.position.copy(center).addScaledVector(best, dist);
  camera.position.y = center.y + faceSpan * 0.28;
  camera.lookAt(center.x, center.y + faceSpan * 0.05, center.z);
}

/** Prefer the product side: folder faces + visible papers/labels. */
function scoreProductView(from, center) {
  const dir = center.clone().sub(from).normalize();
  raycaster.set(from, dir);
  const meshes = [];
  foldersRoot.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return 0;
  let score = 0;
  for (let i = 0; i < Math.min(hits.length, 12); i++) {
    const n = (hits[i].object.name || "").toLowerCase();
    if (n.startsWith("folder_name")) score += 4;
    else if (n.startsWith("paper")) score += 3;
    else if (n.startsWith("folder_")) score += 2;
  }
  return score;
}

function setLabel(name, clientX, clientY) {
  if (!labelEl) return;
  if (!name) {
    labelEl.hidden = true;
    labelEl.textContent = "";
    return;
  }
  labelEl.hidden = false;
  labelEl.textContent = name;
  labelEl.style.left = `${clientX}px`;
  labelEl.style.top = `${clientY}px`;
}

function onPointerMove(e) {
  if (!document.body.classList.contains("port-open") || !ready) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const meshes = [];
  foldersRoot.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  const hits = raycaster.intersectObjects(meshes, false);
  let nextId = null;
  if (hits.length) {
    let obj = hits[0].object;
    while (obj && !obj.userData?.filingId) obj = obj.parent;
    nextId = obj?.userData?.filingId || null;
  }

  if (nextId !== hoverId) {
    if (hoverId) {
      const prev = folders.find((f) => f.id === hoverId);
      if (prev) prev.targetLift = 0;
    }
    hoverId = nextId;
    if (hoverId) {
      const cur = folders.find((f) => f.id === hoverId);
      if (cur) {
        cur.targetLift = LIFT_WORLD;
        sfx.paper();
      }
      canvas.classList.add("is-hover");
    } else {
      canvas.classList.remove("is-hover");
      setLabel("", 0, 0);
    }
  }

  if (hoverId) {
    const cur = folders.find((f) => f.id === hoverId);
    setLabel(cur?.name || "", e.clientX, e.clientY);
  }
}

function onPointerLeave() {
  if (hoverId) {
    const prev = folders.find((f) => f.id === hoverId);
    if (prev) prev.targetLift = 0;
  }
  hoverId = null;
  canvas.classList.remove("is-hover");
  setLabel("", 0, 0);
}

function hitFolderId(clientX, clientY) {
  if (!ready) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const meshes = [];
  foldersRoot.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return null;
  let obj = hits[0].object;
  while (obj && !obj.userData?.filingId) obj = obj.parent;
  return obj?.userData?.filingId || null;
}

canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerleave", onPointerLeave);
canvas.addEventListener("click", (e) => {
  if (!document.body.classList.contains("port-open")) return;
  if (document.body.classList.contains("bio-open")) return;
  const id = hitFolderId(e.clientX, e.clientY);
  if (!id) return;
  const file = FILE_NAMES.find((f) => f.id === id);
  if (id === "bio") {
    openBio();
    return;
  }
  if (id === "projects") {
    openProjects();
    return;
  }
  if (!file?.doc) return;
  sfx.paper();
  window.open(file.doc, "_blank", "noopener,noreferrer");
});
rootEl.addEventListener("click", (e) => e.stopPropagation());

function prepMaterials(obj) {
  obj.traverse((c) => {
    if (!c.isMesh || !c.material) return;
    const name = (c.name || "").toLowerCase();
    const isLabel = name.startsWith("folder_name");
    const isPaper = name.startsWith("paper");
    const isFolder = name.startsWith("folder_") && !isLabel;

    const mats = Array.isArray(c.material) ? c.material : [c.material];
    for (const m of mats) {
      m.envMapIntensity = isFolder ? 0.2 : 0.25;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        if (m.map.offset) m.map.offset.set(0, 0);
        if (m.map.repeat) m.map.repeat.set(1, 1);
      }
      if ("metalness" in m) m.metalness = 0;
      if ("roughness" in m) m.roughness = isFolder ? 0.85 : 0.7;

      if (isPaper && m.color) m.color.setRGB(1, 1, 1);
      if (isLabel && m.color) m.color.setRGB(1, 1, 1);
      // Folder body tint applied per-folder after load (see tintFolder)

      if (isLabel) {
        m.polygonOffset = true;
        m.polygonOffsetFactor = -8;
        m.polygonOffsetUnits = -8;
        m.depthTest = true;
        m.depthWrite = true;
        c.renderOrder = 3;
      } else if (isPaper) {
        // Papers must stay visible from both sides of the open folder
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
        m.polygonOffset = false;
        c.renderOrder = 0;
        c.visible = true;
      }

      m.side = isPaper || isFolder ? THREE.DoubleSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
    c.visible = true;
    c.frustumCulled = false;
  });
}

function liftLabelsTowardCamera(pack) {
  const worldPos = new THREE.Vector3();
  const localTarget = new THREE.Vector3();
  pack.updateMatrixWorld(true);
  pack.traverse((c) => {
    if (!c.isMesh || !(c.name || "").toLowerCase().startsWith("folder_name")) return;
    if (!c.parent) return;
    c.getWorldPosition(worldPos);
    const toward = camera.position.clone().sub(worldPos).normalize();
    worldPos.addScaledVector(toward, 0.035);
    localTarget.copy(worldPos);
    c.parent.worldToLocal(localTarget);
    c.position.copy(localTarget);
  });
}

function findByName(rootObj, name) {
  let hit = null;
  rootObj.traverse((o) => {
    if (!hit && o.name === name) hit = o;
  });
  return hit;
}

function tintFolder(folderObj, tint) {
  // Cardstock mesh only (papers/labels stay as-is; they're children)
  const targets = [folderObj];
  folderObj.traverse((c) => {
    if (c.isMesh && /^folder_(left|right|top)$/i.test(c.name)) targets.push(c);
  });
  for (const c of targets) {
    if (!c.isMesh || !c.material) continue;
    if (Array.isArray(c.material)) {
      c.material = c.material.map((m) => {
        const mat = m.clone();
        mat.color.copy(tint);
        mat.needsUpdate = true;
        return mat;
      });
    } else {
      c.material = c.material.clone();
      c.material.color.copy(tint);
      c.material.needsUpdate = true;
    }
  }
}

/** Apply world-Y lift while keeping XZ; works under rotated/scaled FBX parents. */
function applyWorldLift(f) {
  if (!f.group.parent) return;
  _world.copy(f.baseWorld);
  _world.y += f.lift;
  _local.copy(_world);
  f.group.parent.worldToLocal(_local);
  f.group.position.copy(_local);
}

const loader = new GLTFLoader();

new Promise((res, rej) => loader.load(FOLDERS_URL, res, undefined, rej))
  .then((gltf) => {
    const pack = gltf.scene;
    packRef = pack;
    prepMaterials(pack);
    pack.updateMatrixWorld(true);

    let bounds = new THREE.Box3().setFromObject(pack);
    let size = bounds.getSize(new THREE.Vector3());

    // Uniform scale only — keep proportions from the FBX
    const tall = Math.max(size.x, size.y, size.z);
    const s = 4.6 / Math.max(tall, 0.01);
    pack.scale.setScalar(s);
    pack.updateMatrixWorld(true);
    bounds = new THREE.Box3().setFromObject(pack);
    const c = bounds.getCenter(new THREE.Vector3());
    pack.position.x -= c.x;
    pack.position.y -= bounds.min.y;
    pack.position.z -= c.z;

    foldersRoot.add(pack);
    addShadowDisc();

    FOLDER_MESH_NAMES.forEach((meshName, i) => {
      const file = FILE_NAMES[i];
      if (!file) return;
      const folderObj = findByName(pack, meshName);
      if (!folderObj) {
        console.warn("Missing folder", meshName);
        return;
      }
      folderObj.userData.filingId = file.id;
      folderObj.userData.filingName = file.name;
      folderObj.traverse((n) => {
        n.userData.filingId = file.id;
        n.userData.filingName = file.name;
      });
      // Papers/labels are children — lifting this node lifts the whole file
      folders.push({
        group: folderObj,
        baseWorld: new THREE.Vector3(),
        targetLift: 0,
        lift: 0,
        name: file.name,
        id: file.id,
      });
    });

    fitCamera();
    liftLabelsTowardCamera(pack);
    pack.updateMatrixWorld(true);
    for (const f of folders) {
      f.group.getWorldPosition(f.baseWorld);
    }

    // Resume + bio share the darker manila; projects stays default.
    // Only the visually lowest folder is nudged down.
    const _box = new THREE.Box3();
    let lowest = null;
    let lowestY = Infinity;
    for (const f of folders) {
      const tint =
        f.id === "resume" || f.id === "bio" ? TINT_BOTTOM : TINT_DEFAULT;
      tintFolder(f.group, tint);
      _box.setFromObject(f.group);
      if (_box.min.y < lowestY) {
        lowestY = _box.min.y;
        lowest = f;
      }
    }
    if (lowest) {
      lowest.baseWorld.y -= 0.22;
      applyWorldLift(lowest);
    }

    resize();
    ready = true;
  })
  .catch((err) => {
    console.error(err);
    mount.classList.add("filing-failed");
  });

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!document.body.classList.contains("port-open")) return;

  for (const f of folders) {
    const k = reduceMotion ? 18 : 14;
    f.lift += (f.targetLift - f.lift) * (1 - Math.exp(-k * dt));
    applyWorldLift(f);
  }
  renderer.render(scene, camera);
}

resize();
window.addEventListener("resize", resize);
animate();

window.__filingFiles = FILE_NAMES;
