import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { engineAudio } from "./audio";
import { loadAssetObjectUrl } from "./storage";
import type { EngineEntity, EngineProject } from "./types";

export type RuntimeTelemetry = {
  fps: number;
  health: number;
  maxHealth: number;
  score: number;
  inventory: string[];
  flashlightOn: boolean;
  stealth: boolean;
  enemyStates: Array<{ name: string; state: string }>;
  status: "editor" | "playing" | "victory" | "defeat";
};

export type Render3DOptions = {
  playing?: boolean;
  selectedId?: string;
  onSelectEntity?: (id: string) => void;
  onTelemetry?: (telemetry: RuntimeTelemetry) => void;
  onEvent?: (message: string) => void;
};

type EnemyRuntime = {
  entity: EngineEntity;
  object: THREE.Object3D;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  state: "patrol" | "investigate" | "chase" | "attack";
  investigateTarget: THREE.Vector3 | null;
  searchTimer: number;
  attackCooldown: number;
  patrolPhase: number;
};

type DynamicEntry = {
  entity: EngineEntity;
  object: THREE.Object3D;
  baseY: number;
  pointLight?: THREE.PointLight;
  baseIntensity?: number;
};

type SolidBox = {
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
};

type OrbitState = {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
  dragging: boolean;
  panning: boolean;
  downX: number;
  downY: number;
  lastX: number;
  lastY: number;
};

type PlayRuntime = {
  active: boolean;
  status: "editor" | "playing" | "victory" | "defeat";
  playerId: string | null;
  playerObj: THREE.Object3D | null;
  playerHalfH: number;
  playerHalfW: number;
  playerSpeed: number;
  isVehicle: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  health: number;
  maxHealth: number;
  score: number;
  inventory: string[];
  collectedIds: Set<string>;
  flashlightOn: boolean;
  flashlight: THREE.SpotLight | null;
  flashlightTarget: THREE.Object3D | null;
  footstepTimer: number;
  lastNoisePos: THREE.Vector3 | null;
  lastNoiseRadius: number;
  lastNoiseTime: number;
  enemies: EnemyRuntime[];
  floors: SolidBox[];
  goals: Array<{ entity: EngineEntity; pos: THREE.Vector3; radius: number }>;
  collectibles: Array<{ entity: EngineEntity; object: THREE.Object3D; pos: THREE.Vector3; radius: number }>;
};

type ViewportInstance = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  contentRoot: THREE.Group;
  selectionRing: THREE.Mesh;
  orbit: OrbitState;
  dynamic: DynamicEntry[];
  entityMap: Map<string, THREE.Object3D>;
  play: PlayRuntime;
  keys: Set<string>;
  options: Render3DOptions;
  rafId: number;
  running: boolean;
  destroyTimer: number | null;
  lastFrameMs: number;
  fpsAccum: number;
  fpsFrames: number;
  lastFps: number;
  lastTelemetryMs: number;
  cleanupListeners: () => void;
};

const SCALE = 0.05;
const viewportPool = new WeakMap<HTMLCanvasElement, ViewportInstance>();
const gltfLoader = new GLTFLoader();
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    }
  });
}

function updateCameraFromOrbit(camera: THREE.PerspectiveCamera, orbit: OrbitState): void {
  const sinPhi = Math.sin(orbit.phi);
  camera.position.set(
    orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
    orbit.target.y + orbit.radius * Math.cos(orbit.phi),
    orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
  );
  camera.lookAt(orbit.target);
}

function createMaterial(e: EngineEntity): THREE.MeshStandardMaterial {
  const m = e.material;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(e.color),
    roughness: m?.roughness ?? 0.72,
    metalness: m?.metalness ?? 0.12,
    emissive: new THREE.Color(m?.emissive ?? "#000000"),
    emissiveIntensity: m?.emissiveIntensity ?? 0,
    transparent: (m?.opacity ?? 1) < 1,
    opacity: m?.opacity ?? 1,
    wireframe: m?.wireframe ?? false
  });
}

function buildCompoundEntityMesh(e: EngineEntity): { group: THREE.Group; light?: THREE.PointLight } {
  const group = new THREE.Group();
  group.userData.entityId = e.id;
  const w = Math.max(0.2, e.width * SCALE);
  const h = Math.max(0.2, e.height * SCALE);
  const d = Math.max(0.2, e.depth * SCALE);
  const baseMat = createMaterial(e);

  if (e.kind === "player" || e.kind === "npc" || e.kind === "enemy") {
    const radius = Math.max(0.22, Math.min(w, d) * 0.36);
    const bodyLen = Math.max(0.35, h * 0.48);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(radius, bodyLen, 6, 12), baseMat);
    torso.position.y = -h * 0.1;
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    const headMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(e.color).lerp(new THREE.Color("#ffffff"), 0.18),
      roughness: 0.55,
      metalness: 0.1
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 14, 12), headMat);
    head.position.y = h * 0.34;
    head.castShadow = true;
    group.add(head);

    const visorColor = e.kind === "enemy" ? "#ff2a3c" : e.kind === "player" ? "#7be3ff" : "#a6ffe8";
    const visorMat = new THREE.MeshStandardMaterial({
      color: visorColor,
      emissive: visorColor,
      emissiveIntensity: 1.6,
      roughness: 0.2
    });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.1, radius * 0.32, radius * 0.45), visorMat);
    visor.position.set(0, h * 0.35, radius * 0.62);
    group.add(visor);
    return { group };
  }

  if (e.kind === "vehicle") {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.48, d), baseMat);
    chassis.position.y = -h * 0.08;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabinMat = new THREE.MeshStandardMaterial({ color: "#1c2536", roughness: 0.18, metalness: 0.85 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, h * 0.42, d * 0.82), cabinMat);
    cabin.position.set(-w * 0.05, h * 0.26, 0);
    cabin.castShadow = true;
    group.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(h * 0.26, h * 0.26, d * 0.18, 14);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#14171f", roughness: 0.85, metalness: 0.15 });
    const wheelOffsets: Array<[number, number]> = [
      [w * 0.32, d * 0.5],
      [w * 0.32, -d * 0.5],
      [-w * 0.32, d * 0.5],
      [-w * 0.32, -d * 0.5]
    ];
    for (const [wx, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wheelGeo.clone(), wheelMat.clone());
      wheel.position.set(wx, -h * 0.3, wz);
      wheel.castShadow = true;
      group.add(wheel);
    }
    wheelGeo.dispose();
    wheelMat.dispose();

    const headLightMat = new THREE.MeshStandardMaterial({ color: "#fff4cc", emissive: "#ffe8a3", emissiveIntensity: 2.0 });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, h * 0.16, d * 0.72), headLightMat);
    hl.position.set(w * 0.5, -h * 0.06, 0);
    group.add(hl);
    return { group };
  }

  if (e.kind === "building") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const trimMat = new THREE.MeshStandardMaterial({ color: "#1e232e", roughness: 0.65, metalness: 0.25 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, Math.max(0.18, h * 0.06), d * 1.03), trimMat);
    roof.position.y = h * 0.5 + Math.max(0.09, h * 0.03);
    roof.castShadow = true;
    group.add(roof);
    return { group };
  }

  if (e.kind === "decoration" && /tree|pine|banyan|forest|canopy/i.test(e.name)) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#543b28", roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.14, w * 0.2, h * 0.45, 8), trunkMat);
    trunk.position.y = -h * 0.28;
    trunk.castShadow = true;
    group.add(trunk);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(w * 0.55, h * 0.72, 10), baseMat);
    crown.position.y = h * 0.18;
    crown.castShadow = true;
    crown.receiveShadow = true;
    group.add(crown);
    return { group };
  }

  if (e.kind === "light") {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.28, w * 0.45), 14, 12), baseMat);
    group.add(bulb);
    const cfg = e.light ?? { type: "point", intensity: 2.4, distance: 28, castShadow: true };
    const point = new THREE.PointLight(new THREE.Color(e.color), cfg.intensity * 18, cfg.distance, 1.4);
    point.castShadow = false;
    group.add(point);
    return { group, light: point };
  }

  if (e.kind === "goal" || e.kind === "collectible") {
    const radius = Math.max(0.35, Math.min(w, h) * 0.42);
    const geo = e.kind === "goal" ? new THREE.TorusGeometry(radius, radius * 0.18, 12, 24) : new THREE.OctahedronGeometry(radius, 0);
    const mesh = new THREE.Mesh(geo, baseMat);
    mesh.castShadow = true;
    group.add(mesh);
    const glow = new THREE.PointLight(new THREE.Color(e.color), 10, 12, 1.8);
    group.add(glow);
    return { group, light: glow };
  }

  if (e.kind === "water") {
    const waterMesh = new THREE.Mesh(new THREE.BoxGeometry(w, Math.max(0.14, h), d), baseMat);
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
    return { group };
  }

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseMat);
  mesh.castShadow = e.kind !== "terrain" && e.kind !== "trigger" && e.kind !== "volume";
  mesh.receiveShadow = true;
  group.add(mesh);
  return { group };
}

async function attachExternalGltfIfPresent(e: EngineEntity, holder: THREE.Group): Promise<void> {
  if (!e.assetUrl) return;
  let resolvedUrl = e.assetUrl;
  let revokeAfter = false;

  if (e.assetUrl.startsWith("idb:")) {
    const blobUrl = await loadAssetObjectUrl(e.assetUrl.slice(4));
    if (!blobUrl) return;
    resolvedUrl = blobUrl;
    revokeAfter = true;
  } else if (!/\.(glb|gltf)(\?.*)?$|^data:model\/gltf|^blob:/i.test(e.assetUrl)) {
    return;
  }

  gltfLoader.load(
    resolvedUrl,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const targetDim = Math.max(e.width, e.height, e.depth) * SCALE;
      const scale = targetDim / maxDim;
      model.scale.setScalar(scale);
      model.position.sub(center.multiplyScalar(scale));
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      disposeObjectTree(holder);
      holder.clear();
      holder.add(model);
      if (revokeAfter) URL.revokeObjectURL(resolvedUrl);
    },
    undefined,
    () => {
      if (revokeAfter) URL.revokeObjectURL(resolvedUrl);
    }
  );
}

function emptyPlayRuntime(): PlayRuntime {
  return {
    active: false,
    status: "editor",
    playerId: null,
    playerObj: null,
    playerHalfH: 1.2,
    playerHalfW: 0.8,
    playerSpeed: 9,
    isVehicle: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    yaw: 0,
    grounded: false,
    health: 100,
    maxHealth: 100,
    score: 0,
    inventory: [],
    collectedIds: new Set<string>(),
    flashlightOn: true,
    flashlight: null,
    flashlightTarget: null,
    footstepTimer: 0,
    lastNoisePos: null,
    lastNoiseRadius: 0,
    lastNoiseTime: -999,
    enemies: [],
    floors: [],
    goals: [],
    collectibles: []
  };
}

function findEntityIdFromObject(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (typeof curr.userData?.entityId === "string") return curr.userData.entityId;
    curr = curr.parent;
  }
  return null;
}

function getOrCreateViewport(canvas: HTMLCanvasElement, project: EngineProject): ViewportInstance | null {
  const existing = viewportPool.get(canvas);
  if (existing) {
    if (existing.destroyTimer !== null) {
      window.clearTimeout(existing.destroyTimer);
      existing.destroyTimer = null;
    }
    return existing;
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: project.settings.quality !== "performance",
      alpha: false,
      powerPreference: "default"
    });
  } catch {
    return null;
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = project.settings.exposure ?? 1.05;
  renderer.shadowMap.enabled = project.settings.shadows !== false && project.settings.quality !== "performance";
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const contentRoot = new THREE.Group();
  scene.add(contentRoot);

  const ringGeo = new THREE.RingGeometry(1.05, 1.25, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: "#38bdf8", side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.visible = false;
  scene.add(selectionRing);

  const camera = new THREE.PerspectiveCamera(project.settings.fieldOfView || 58, 16 / 9, 0.1, 400);
  const orbit: OrbitState = {
    theta: 0.42,
    phi: 1.15,
    radius: 32,
    target: new THREE.Vector3(0, 3.5, 0),
    dragging: false,
    panning: false,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0
  };
  updateCameraFromOrbit(camera, orbit);

  const keys = new Set<string>();
  const instance: ViewportInstance = {
    renderer,
    scene,
    camera,
    contentRoot,
    selectionRing,
    orbit,
    dynamic: [],
    entityMap: new Map(),
    play: emptyPlayRuntime(),
    keys,
    options: {},
    rafId: 0,
    running: false,
    destroyTimer: null,
    lastFrameMs: 0,
    fpsAccum: 0,
    fpsFrames: 0,
    lastFps: 60,
    lastTelemetryMs: 0,
    cleanupListeners: () => {}
  };

  const onContextLost = (ev: Event) => ev.preventDefault();
  const onPointerDown = (ev: PointerEvent) => {
    orbit.downX = ev.clientX;
    orbit.downY = ev.clientY;
    orbit.lastX = ev.clientX;
    orbit.lastY = ev.clientY;
    if (ev.button === 2 || ev.shiftKey) orbit.panning = true;
    else orbit.dragging = true;
    canvas.setPointerCapture?.(ev.pointerId);
  };
  const onPointerMove = (ev: PointerEvent) => {
    if (instance.play.active) return;
    if (!orbit.dragging && !orbit.panning) return;
    const dx = ev.clientX - orbit.lastX;
    const dy = ev.clientY - orbit.lastY;
    orbit.lastX = ev.clientX;
    orbit.lastY = ev.clientY;
    if (orbit.dragging) {
      orbit.theta -= dx * 0.007;
      orbit.phi = Math.max(0.22, Math.min(Math.PI * 0.49, orbit.phi - dy * 0.007));
    } else if (orbit.panning) {
      const panSpeed = orbit.radius * 0.0016;
      const right = new THREE.Vector3(Math.cos(orbit.theta), 0, -Math.sin(orbit.theta));
      orbit.target.addScaledVector(right, -dx * panSpeed);
      orbit.target.y = Math.max(-5, Math.min(25, orbit.target.y + dy * panSpeed));
    }
    updateCameraFromOrbit(camera, orbit);
  };
  const onPointerUp = (ev: PointerEvent) => {
    const moved = Math.hypot(ev.clientX - orbit.downX, ev.clientY - orbit.downY);
    const wasLeft = ev.button === 0;
    orbit.dragging = false;
    orbit.panning = false;
    try {
      canvas.releasePointerCapture?.(ev.pointerId);
    } catch {
      // ignore
    }

    if (!instance.play.active && wasLeft && moved < 5 && instance.options.onSelectEntity) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(contentRoot.children, true);
      for (const hit of hits) {
        const eid = findEntityIdFromObject(hit.object);
        if (eid) {
          instance.options.onSelectEntity(eid);
          break;
        }
      }
    }
  };
  const onWheel = (ev: WheelEvent) => {
    if (instance.play.active) return;
    ev.preventDefault();
    orbit.radius = Math.max(8, Math.min(95, orbit.radius + ev.deltaY * 0.025));
    updateCameraFromOrbit(camera, orbit);
  };
  const onContextMenu = (ev: MouseEvent) => ev.preventDefault();
  const onDblClick = () => {
    if (instance.play.active) return;
    orbit.theta = 0.42;
    orbit.phi = 1.15;
    orbit.radius = 32;
    orbit.target.set(0, 3.5, 0);
    updateCameraFromOrbit(camera, orbit);
  };
  const onKeyDown = (ev: KeyboardEvent) => {
    const target = ev.target as HTMLElement | null;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const k = ev.key.toLowerCase();
    keys.add(k);
    if (instance.play.active && k === "f") {
      instance.play.flashlightOn = !instance.play.flashlightOn;
      if (instance.play.flashlight) instance.play.flashlight.visible = instance.play.flashlightOn;
      instance.options.onEvent?.(instance.play.flashlightOn ? "Flashlight ON" : "Flashlight OFF");
    }
  };
  const onKeyUp = (ev: KeyboardEvent) => keys.delete(ev.key.toLowerCase());

  canvas.addEventListener("webglcontextlost", onContextLost, false);
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("dblclick", onDblClick);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  instance.cleanupListeners = () => {
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("contextmenu", onContextMenu);
    canvas.removeEventListener("dblclick", onDblClick);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  };

  viewportPool.set(canvas, instance);
  return instance;
}

function rebuildScene(instance: ViewportInstance, project: EngineProject, playing: boolean, selectedId?: string): void {
  const { scene, contentRoot, renderer, camera, selectionRing } = instance;
  disposeObjectTree(contentRoot);
  contentRoot.clear();
  instance.dynamic = [];
  instance.entityMap.clear();
  instance.play = emptyPlayRuntime();
  instance.play.active = playing;
  instance.play.status = playing ? "playing" : "editor";

  const activeLevel = project.levels.find((l) => l.id === project.activeLevelId);
  const bgHex = activeLevel?.background ?? project.settings.background ?? "#0f1420";
  const fogHex = activeLevel?.fogColor ?? project.settings.fogColor ?? bgHex;
  const fogDensity = activeLevel?.fogDensity ?? project.settings.fogDensity ?? 0.014;

  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(fogHex, fogDensity);
  renderer.toneMappingExposure = project.settings.exposure ?? 1.05;
  renderer.shadowMap.enabled = project.settings.shadows !== false && project.settings.quality !== "performance";

  const ambientStrength = activeLevel?.ambientIntensity ?? project.settings.ambientLight ?? 0.4;
  const hemi = new THREE.HemisphereLight(new THREE.Color("#c8dcff"), new THREE.Color("#1c202c"), Math.max(0.16, ambientStrength * 1.35));
  contentRoot.add(hemi);

  const dirLight = new THREE.DirectionalLight(new THREE.Color("#fff5e4"), Math.max(0.4, ambientStrength * 2.1));
  dirLight.position.set(16, 28, 18);
  dirLight.castShadow = renderer.shadowMap.enabled;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 90;
  dirLight.shadow.camera.left = -28;
  dirLight.shadow.camera.right = 28;
  dirLight.shadow.camera.top = 28;
  dirLight.shadow.camera.bottom = -28;
  contentRoot.add(dirLight);

  if (project.settings.showGrid && !playing) {
    const grid = new THREE.GridHelper(60, 30, 0x3b4d6b, 0x1e2738);
    grid.position.y = 0.02;
    contentRoot.add(grid);
  }

  const levelSet = activeLevel && activeLevel.entityIds.length > 0 ? new Set(activeLevel.entityIds) : null;
  const halfW = project.settings.width / 2;
  const totalH = project.settings.height;

  for (const e of project.entities) {
    if (!e.visible || e.kind === "camera" || e.kind === "sound" || e.kind === "ui") continue;
    if (levelSet && !levelSet.has(e.id)) continue;

    const { group, light } = buildCompoundEntityMesh(e);
    const wx = (e.x + e.width / 2 - halfW) * SCALE;
    const wy = (totalH - (e.y + e.height / 2)) * SCALE;
    const wz = e.z * SCALE;
    const hw = Math.max(0.2, e.width * SCALE) / 2;
    const hh = Math.max(0.2, e.height * SCALE) / 2;
    const hd = Math.max(0.2, e.depth * SCALE) / 2;

    group.position.set(wx, wy, wz);
    group.rotation.set(
      (e.rotationX * Math.PI) / 180,
      (e.rotationY * Math.PI) / 180,
      (e.rotationZ * Math.PI) / 180
    );

    void attachExternalGltfIfPresent(e, group);
    contentRoot.add(group);
    instance.entityMap.set(e.id, group);

    if (e.kind === "platform" || e.kind === "terrain") {
      instance.play.floors.push({
        minX: wx - hw, maxX: wx + hw,
        minY: wy - hh, maxY: wy + hh,
        minZ: wz - hd, maxZ: wz + hd
      });
    }

    if ((e.kind === "player" || (e.kind === "vehicle" && e.behavior.role === "player")) && !instance.play.playerObj) {
      instance.play.playerId = e.id;
      instance.play.playerObj = group;
      instance.play.playerHalfH = hh;
      instance.play.playerHalfW = Math.max(hw, hd);
      instance.play.playerSpeed = Math.max(5.5, (e.behavior.speed || 190) * SCALE);
      instance.play.isVehicle = e.kind === "vehicle";
      instance.play.pos.set(wx, wy, wz);
      instance.play.health = e.behavior.health ?? 100;
      instance.play.maxHealth = e.behavior.maxHealth ?? 100;

      // Attach tactical flashlight for dark/horror playtesting
      const spot = new THREE.SpotLight("#e8f4ff", 48, 28, Math.PI / 5, 0.45, 1.4);
      const target = new THREE.Object3D();
      spot.position.set(wx, wy + hh * 0.4, wz);
      target.position.set(wx + 6, wy, wz);
      spot.target = target;
      spot.visible = playing && (project.genre === "Horror" || (project.settings.ambientLight ?? 0.4) < 0.25);
      instance.play.flashlightOn = spot.visible;
      instance.play.flashlight = spot;
      instance.play.flashlightTarget = target;
      contentRoot.add(spot);
      contentRoot.add(target);
    }

    if (e.kind === "enemy") {
      instance.play.enemies.push({
        entity: e,
        object: group,
        homePos: new THREE.Vector3(wx, wy, wz),
        pos: new THREE.Vector3(wx, wy, wz),
        state: "patrol",
        investigateTarget: null,
        searchTimer: 0,
        attackCooldown: 0,
        patrolPhase: Math.random() * Math.PI * 2
      });
    }

    if (e.kind === "goal") {
      instance.play.goals.push({ entity: e, pos: new THREE.Vector3(wx, wy, wz), radius: Math.max(1.4, hw + hd) });
    }

    if (e.kind === "collectible") {
      instance.play.collectibles.push({ entity: e, object: group, pos: new THREE.Vector3(wx, wy, wz), radius: Math.max(1.2, hw + 0.8) });
    }

    if (e.kind === "collectible" || e.kind === "goal" || e.kind === "light") {
      instance.dynamic.push({ entity: e, object: group, baseY: wy, pointLight: light, baseIntensity: light?.intensity });
    }
  }

  // Update selection ring in editor mode
  const selObj = !playing && selectedId ? instance.entityMap.get(selectedId) : undefined;
  if (selObj) {
    const selEntity = project.entities.find((e) => e.id === selectedId);
    const radius = selEntity ? Math.max(0.8, Math.max(selEntity.width, selEntity.depth) * SCALE * 0.6) : 1.2;
    selectionRing.scale.setScalar(radius);
    selectionRing.position.set(selObj.position.x, selObj.position.y - (selEntity ? selEntity.height * SCALE * 0.48 : 0.6), selObj.position.z);
    selectionRing.visible = true;
  } else {
    selectionRing.visible = false;
  }

  camera.fov = project.settings.fieldOfView || 58;
  camera.updateProjectionMatrix();
  if (!playing) updateCameraFromOrbit(camera, instance.orbit);
}

function stepPlaySimulation(instance: ViewportInstance, project: EngineProject, dt: number, nowSec: number): void {
  const play = instance.play;
  if (!play.active || play.status !== "playing" || !play.playerObj) return;

  const k = instance.keys;
  const moveX = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
  const moveZ = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
  const sprinting = k.has("shift");
  const crouching = k.has("c") || k.has("control");

  const speedMult = sprinting ? 1.48 : crouching ? 0.52 : 1.0;
  const speed = play.playerSpeed * speedMult;

  if (moveX !== 0 || moveZ !== 0) {
    const len = Math.hypot(moveX, moveZ);
    const nx = moveX / len;
    const nz = moveZ / len;
    play.vel.x = nx * speed;
    play.vel.z = nz * speed;
    play.yaw = Math.atan2(nx, nz);

    play.footstepTimer -= dt;
    if (play.grounded && play.footstepTimer <= 0) {
      const loudness = sprinting ? 1.0 : crouching ? 0.18 : 0.55;
      if (project.systems.audio) engineAudio.playFootstep(loudness);
      play.lastNoisePos = play.pos.clone();
      play.lastNoiseRadius = (sprinting ? 18 : crouching ? 3.5 : 10);
      play.lastNoiseTime = nowSec;
      play.footstepTimer = sprinting ? 0.28 : crouching ? 0.58 : 0.4;
    }
  } else {
    play.vel.x *= 0.78;
    play.vel.z *= 0.78;
  }

  if (k.has(" ") && play.grounded && !play.isVehicle) {
    play.vel.y = Math.max(9.5, Math.sqrt(2 * (project.settings.gravity * SCALE) * 2.2));
    play.grounded = false;
  }

  const gravityWorld = (project.settings.gravity || 1100) * SCALE * 0.45;
  play.vel.y -= gravityWorld * dt;
  play.pos.addScaledVector(play.vel, dt);

  // Floor collision
  play.grounded = false;
  for (const box of play.floors) {
    const withinXZ =
      play.pos.x + play.playerHalfW > box.minX &&
      play.pos.x - play.playerHalfW < box.maxX &&
      play.pos.z + play.playerHalfW > box.minZ &&
      play.pos.z - play.playerHalfW < box.maxZ;
    const feetY = play.pos.y - play.playerHalfH;
    if (withinXZ && play.vel.y <= 0 && feetY <= box.maxY + 0.15 && feetY >= box.minY - 1.2) {
      play.pos.y = box.maxY + play.playerHalfH;
      play.vel.y = 0;
      play.grounded = true;
    }
  }

  // Fallback ground plane if level has no floor at current coordinates
  if (play.pos.y < -12) {
    play.pos.set(0, 6, 0);
    play.vel.set(0, 0, 0);
    instance.options.onEvent?.("Player respawned inside level bounds");
  }

  play.playerObj.position.copy(play.pos);
  play.playerObj.rotation.y = play.isVehicle ? play.yaw - Math.PI / 2 : play.yaw;

  // Flashlight aim
  if (play.flashlight && play.flashlightTarget) {
    const dirX = Math.sin(play.yaw);
    const dirZ = Math.cos(play.yaw);
    play.flashlight.position.set(play.pos.x, play.pos.y + play.playerHalfH * 0.35, play.pos.z);
    play.flashlightTarget.position.set(play.pos.x + dirX * 10, play.pos.y, play.pos.z + dirZ * 10);
  }

  // Smooth third-person follow camera
  const desiredCam = new THREE.Vector3(play.pos.x - Math.sin(play.yaw) * 11, play.pos.y + 6.5, play.pos.z + 13.5);
  instance.camera.position.lerp(desiredCam, Math.min(1, dt * 5));
  instance.camera.lookAt(play.pos.x, play.pos.y + 0.8, play.pos.z);

  // Collectibles pickup
  for (const item of play.collectibles) {
    if (play.collectedIds.has(item.entity.id)) continue;
    if (play.pos.distanceTo(item.pos) <= item.radius + play.playerHalfW) {
      play.collectedIds.add(item.entity.id);
      item.object.visible = false;
      play.score += 25;
      play.inventory.push(item.entity.name);
      if (project.systems.audio) engineAudio.playPickup();
      instance.options.onEvent?.(`Collected ${item.entity.name}`);
    }
  }

  // Goal check
  for (const goal of play.goals) {
    if (play.pos.distanceTo(goal.pos) <= goal.radius + play.playerHalfW) {
      play.status = "victory";
      play.score += 100;
      if (project.systems.audio) engineAudio.playVictory();
      instance.options.onEvent?.(`Reached ${goal.entity.name} — Level Complete!`);
      return;
    }
  }

  // Real Enemy AI State Machine: Patrol -> Investigate (Footsteps) -> Chase (Vision) -> Attack -> Return to Patrol
  const recentNoise = play.lastNoisePos && nowSec - play.lastNoiseTime < 1.2;
  for (const enemy of play.enemies) {
    const b = enemy.entity.behavior;
    const visionRange = (b.detectionRadius ?? 200) * SCALE;
    const hearingRange = (b.hearingRadius ?? 250) * SCALE;
    const attackRange = Math.max(1.6, (b.attackRange ?? 46) * SCALE);
    const enemySpeed = Math.max(3.2, (b.speed || 100) * SCALE);
    const distToPlayer = enemy.pos.distanceTo(play.pos);
    const prevState = enemy.state;

    if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

    if (distToPlayer <= attackRange) {
      enemy.state = "attack";
    } else if (distToPlayer <= visionRange) {
      enemy.state = "chase";
      enemy.investigateTarget = play.pos.clone();
      enemy.searchTimer = b.searchDuration ?? 6;
    } else if (recentNoise && play.lastNoisePos && enemy.pos.distanceTo(play.lastNoisePos) <= Math.min(hearingRange, play.lastNoiseRadius + hearingRange * 0.45)) {
      enemy.state = "investigate";
      enemy.investigateTarget = play.lastNoisePos.clone();
      enemy.searchTimer = b.searchDuration ?? 6;
    } else if (enemy.state === "chase" || enemy.state === "investigate") {
      enemy.searchTimer -= dt;
      if (enemy.searchTimer <= 0) {
        enemy.state = "patrol";
        enemy.investigateTarget = null;
      }
    } else {
      enemy.state = "patrol";
    }

    if (prevState !== "chase" && enemy.state === "chase") {
      if (project.systems.audio) engineAudio.playAlert();
      instance.options.onEvent?.(`${enemy.entity.name} spotted you!`);
    } else if (prevState === "patrol" && enemy.state === "investigate") {
      instance.options.onEvent?.(`${enemy.entity.name} heard footsteps and is searching...`);
    }

    if (enemy.state === "attack") {
      if (enemy.attackCooldown <= 0) {
        const dmg = b.damage ?? 20;
        play.health = Math.max(0, play.health - dmg);
        enemy.attackCooldown = 1.15;
        if (project.systems.audio) engineAudio.playDamage();
        instance.options.onEvent?.(`${enemy.entity.name} attacked (-${dmg} HP)`);
        if (play.health <= 0) {
          play.status = "defeat";
          instance.options.onEvent?.("Survivor defeated — Press Reset or Stop to try again.");
        }
      }
    } else if (enemy.state === "chase") {
      const dir = play.pos.clone().sub(enemy.pos);
      dir.y = 0;
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        enemy.pos.addScaledVector(dir, enemySpeed * 1.12 * dt);
        enemy.object.rotation.y = Math.atan2(dir.x, dir.z);
      }
    } else if (enemy.state === "investigate" && enemy.investigateTarget) {
      const dir = enemy.investigateTarget.clone().sub(enemy.pos);
      dir.y = 0;
      if (dir.length() > 0.6) {
        dir.normalize();
        enemy.pos.addScaledVector(dir, enemySpeed * 0.8 * dt);
        enemy.object.rotation.y = Math.atan2(dir.x, dir.z);
      } else {
        enemy.object.rotation.y += dt * 1.8; // Looking around while searching
      }
    } else {
      enemy.patrolPhase += dt * 0.85;
      const span = Math.min(5.5, (b.patrolDistance || 140) * SCALE * 0.5);
      const targetX = enemy.homePos.x + Math.sin(enemy.patrolPhase) * span;
      const dx = targetX - enemy.pos.x;
      const dz = enemy.homePos.z - enemy.pos.z;
      enemy.pos.x += Math.sign(dx) * Math.min(Math.abs(dx), enemySpeed * 0.65 * dt);
      enemy.pos.z += Math.sign(dz) * Math.min(Math.abs(dz), enemySpeed * 0.65 * dt);
      if (Math.abs(dx) > 0.02) enemy.object.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    enemy.object.position.copy(enemy.pos);
  }
}

/**
 * Real Three.js PBR 3D runtime & interactive editor viewport.
 * Backwards-compatible with 2-argument calls; pass options for live 3D play mode, AI telemetry & picking.
 */
export function renderScene3D(
  canvas: HTMLCanvasElement,
  project: EngineProject,
  options: Render3DOptions = {}
): (() => void) | null {
  const instance = getOrCreateViewport(canvas, project);
  if (!instance) return null;

  instance.options = options;
  const playing = options.playing === true;

  const dpr = Math.min(window.devicePixelRatio || 1, project.settings.quality === "performance" ? 1 : 1.5);
  const cssW = Math.max(320, canvas.clientWidth || project.settings.width);
  const cssH = Math.max(200, canvas.clientHeight || project.settings.height);
  instance.renderer.setPixelRatio(dpr);
  instance.renderer.setSize(cssW, cssH, false);
  instance.camera.aspect = cssW / cssH;
  instance.camera.updateProjectionMatrix();

  rebuildScene(instance, project, playing, options.selectedId);

  if (instance.rafId) cancelAnimationFrame(instance.rafId);
  instance.running = true;
  instance.lastFrameMs = performance.now();

  const animate = (timeMs: number) => {
    if (!instance.running) return;
    const dt = Math.min(0.05, Math.max(0.001, (timeMs - instance.lastFrameMs) / 1000));
    instance.lastFrameMs = timeMs;
    const t = timeMs * 0.001;

    // FPS tracking
    instance.fpsAccum += dt;
    instance.fpsFrames += 1;
    if (instance.fpsAccum >= 0.5) {
      instance.lastFps = Math.round(instance.fpsFrames / instance.fpsAccum);
      instance.fpsAccum = 0;
      instance.fpsFrames = 0;
    }

    // Idle ambient animations (flicker lights, hovering collectibles, editor preview patrol)
    for (const item of instance.dynamic) {
      if (item.entity.kind === "collectible" || item.entity.kind === "goal") {
        item.object.rotation.y = t * 1.4;
        item.object.position.y = item.baseY + Math.sin(t * 2.5) * 0.14;
      } else if (item.entity.kind === "light" && item.entity.light?.flicker && item.pointLight && item.baseIntensity) {
        const wave = Math.sin(t * 19) * Math.cos(t * 7.3);
        item.pointLight.intensity = wave > 0.62 ? item.baseIntensity * 0.25 : item.baseIntensity;
      }
    }

    if (playing) {
      stepPlaySimulation(instance, project, dt, t);
    } else {
      for (const enemy of instance.play.enemies) {
        const span = Math.min(3.0, (enemy.entity.behavior.patrolDistance || 120) * SCALE * 0.35);
        enemy.object.position.x = enemy.homePos.x + Math.sin(t * 0.85) * span;
      }
    }

    instance.renderer.render(instance.scene, instance.camera);

    if (instance.options.onTelemetry && timeMs - instance.lastTelemetryMs > 180) {
      instance.lastTelemetryMs = timeMs;
      instance.options.onTelemetry({
        fps: instance.lastFps,
        health: instance.play.health,
        maxHealth: instance.play.maxHealth,
        score: instance.play.score,
        inventory: [...instance.play.inventory],
        flashlightOn: instance.play.flashlightOn,
        stealth: instance.keys.has("c") || instance.keys.has("control"),
        enemyStates: instance.play.enemies.map((e) => ({ name: e.entity.name, state: e.state })),
        status: instance.play.status
      });
    }

    instance.rafId = requestAnimationFrame(animate);
  };

  instance.rafId = requestAnimationFrame(animate);

  return () => {
    instance.running = false;
    if (instance.rafId) {
      cancelAnimationFrame(instance.rafId);
      instance.rafId = 0;
    }
    instance.destroyTimer = window.setTimeout(() => {
      if (!canvas.isConnected) {
        instance.cleanupListeners();
        disposeObjectTree(instance.contentRoot);
        instance.contentRoot.clear();
        instance.selectionRing.geometry.dispose();
        (instance.selectionRing.material as THREE.Material).dispose();
        instance.renderer.dispose();
        viewportPool.delete(canvas);
      }
    }, 60);
  };
}