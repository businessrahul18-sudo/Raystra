import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { engineAudio } from "./audio";
import { detectWeatherTag } from "./game-blueprint";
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

type HumanoidRig = {
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  baseTorsoY: number;
};

type EnemyRuntime = {
  health: number;
  maxHealth: number;
  entity: EngineEntity;
  object: THREE.Object3D;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  halfW: number;
  state: "patrol" | "investigate" | "chase" | "attack";
  investigateTarget: THREE.Vector3 | null;
  searchTimer: number;
  attackCooldown: number;
  patrolPhase: number;
  moveSpeed: number;
  attackSwing: number;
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

type VehicleRuntime = {
  id: string;
  entity: EngineEntity;
  object: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  speed: number;
  maxSpeed: number;
  halfW: number;
  halfH: number;
};

type DynamicPropRuntime = {
  id: string;
  object: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  halfSize: number;
  mass: number;
};

type PlayRuntime = {
  active: boolean;
  status: "editor" | "playing" | "victory" | "defeat";
  cameraMode: "third" | "first";
  playerId: string | null;
  playerObj: THREE.Object3D | null;
  playerHalfH: number;
  playerHalfW: number;
  playerSpeed: number;
  isVehicle: boolean;
  activeVehicle: VehicleRuntime | null;
  vehicles: VehicleRuntime[];
  dynamicProps: DynamicPropRuntime[];
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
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
  npcs: Array<{ entity: EngineEntity; object: THREE.Object3D; pos: THREE.Vector3; talkedCount: number }>;
  projectiles: Array<{ mesh: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; life: number }>;
  spawnGraceTimer: number;
  attackCooldown: number;
  floors: SolidBox[];
  obstacles: SolidBox[];
  goals: Array<{ entity: EngineEntity; pos: THREE.Vector3; radius: number }>;
  collectibles: Array<{ entity: EngineEntity; object: THREE.Object3D; pos: THREE.Vector3; radius: number }>;
};

let lastVoiceTime = 0;
function speakGameLine(text: string, audioEnabled: boolean): void {
  if (!audioEnabled || typeof window === "undefined") return;
  const now = performance.now();
  if (now - lastVoiceTime < 2200) return;
  lastVoiceTime = now;

  void fetch("/api/games/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text })
  })
    .then(async (res) => {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("audio/mpeg")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = 0.72;
        audio.onended = () => URL.revokeObjectURL(url);
        void audio.play().catch(() => URL.revokeObjectURL(url));
        return;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.05;
        utter.volume = 0.65;
        window.speechSynthesis.speak(utter);
      }
    })
    .catch(() => {
      // silent fallback
    });
}

type ViewportInstance = {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer | null;
  bloomPass: UnrealBloomPass | null;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  contentRoot: THREE.Group;
  selectionRing: THREE.Mesh;
  orbit: OrbitState;
  dynamic: DynamicEntry[];
  trees: Array<{ obj: THREE.Object3D; phase: number }>;
  waterMats: THREE.MeshStandardMaterial[];
  ambientParticles: THREE.Points | null;
  weatherParticles: THREE.Points | null;
  weatherKind: "clear" | "rain" | "storm" | "snow";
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

type TextureSet = {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
};

const textureCache = new Map<string, TextureSet>();

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getProceduralTexture(kind: "grass" | "stone" | "bark" | "asphalt" | "water" | "fabric", repeatX = 4, repeatY = 4): TextureSet | null {
  if (typeof document === "undefined") return null;
  const key = `${kind}-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d");

  if (!ctx || !bctx) return null;
  const rand = seededRand(kind.charCodeAt(0) * 997 + kind.length * 31);

  if (kind === "grass") {
    ctx.fillStyle = "#3f5732";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#787878";
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? "rgba(42, 62, 30, 0.35)" : "rgba(76, 98, 52, 0.28)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 2200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 3 + rand() * 7;
      const shade = Math.floor(65 + rand() * 55);
      ctx.strokeStyle = `rgb(${Math.floor(shade * 0.65)}, ${shade + 25}, ${Math.floor(shade * 0.45)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y - len);
      ctx.stroke();

      const bv = Math.floor(110 + rand() * 110);
      bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + (rand() - 0.5) * 3, y - len);
      bctx.stroke();
    }
  } else if (kind === "stone") {
    ctx.fillStyle = "#5b5e63";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#404040";
    bctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const rowH = size / rows;
    const colW = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset;
        const by = r * rowH;
        const tone = Math.floor(82 + rand() * 44);
        ctx.fillStyle = `rgb(${tone}, ${tone + 2}, ${tone + 5})`;
        ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
        const bt = Math.floor(155 + rand() * 70);
        bctx.fillStyle = `rgb(${bt},${bt},${bt})`;
        bctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

        for (let g = 0; g < 18; g++) {
          const gx = bx + 3 + rand() * (colW - 6);
          const gy = by + 3 + rand() * (rowH - 6);
          ctx.fillStyle = rand() > 0.5 ? "rgba(25,30,24,0.22)" : "rgba(210,210,200,0.12)";
          ctx.fillRect(gx, gy, 2 + rand() * 5, 2 + rand() * 3);
        }
      }
    }
  } else if (kind === "bark") {
    ctx.fillStyle = "#4b3626";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#666666";
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const w = 2 + rand() * 6;
      const v = Math.floor(42 + rand() * 48);
      ctx.fillStyle = `rgb(${v + 24}, ${v + 8}, ${Math.max(12, v - 6)})`;
      ctx.fillRect(x, 0, w, size);
      const bv = Math.floor(70 + rand() * 140);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, 0, w, size);
    }
  } else if (kind === "asphalt") {
    ctx.fillStyle = "#2b2f38";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(32 + rand() * 46);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(80 + rand() * 130);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === "water") {
    ctx.fillStyle = "#195c78";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 18 + rand() * 44;
      const h = 3 + rand() * 7;
      ctx.fillStyle = rand() > 0.5 ? "rgba(120, 215, 245, 0.22)" : "rgba(12, 48, 68, 0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = rand() > 0.5 ? "rgba(220,220,220,0.45)" : "rgba(50,50,50,0.45)";
      bctx.beginPath();
      bctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      bctx.fill();
    }
  } else {
    ctx.fillStyle = "#d0d4dc";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#888888";
    bctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)";
      ctx.fillRect(0, y, size, 2);
      bctx.fillStyle = y % 8 === 0 ? "#707070" : "#a8a8a8";
      bctx.fillRect(0, y, size, 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  const set: TextureSet = { map, bumpMap };
  textureCache.set(key, set);
  return set;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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

function createMaterial(e: EngineEntity, texKind?: "grass" | "stone" | "bark" | "asphalt" | "water" | "fabric", repeatX = 3, repeatY = 3): THREE.MeshStandardMaterial {
  const m = e.material;
  const tex = texKind ? getProceduralTexture(texKind, repeatX, repeatY) : null;
  const baseColor = new THREE.Color(e.color);
  if (texKind === "grass" || texKind === "stone" || texKind === "asphalt" || texKind === "bark") {
    baseColor.lerp(new THREE.Color("#ffffff"), 0.35);
  }
  return new THREE.MeshStandardMaterial({
    color: baseColor,
    map: tex?.map ?? null,
    bumpMap: tex?.bumpMap ?? null,
    bumpScale: tex ? (texKind === "stone" || texKind === "bark" ? 0.14 : 0.06) : 0,
    roughness: m?.roughness ?? (texKind === "water" ? 0.12 : texKind === "asphalt" ? 0.84 : 0.78),
    metalness: m?.metalness ?? (texKind === "water" ? 0.35 : 0.08),
    emissive: new THREE.Color(m?.emissive ?? "#000000"),
    emissiveIntensity: m?.emissiveIntensity ?? 0,
    transparent: (m?.opacity ?? 1) < 1 || texKind === "water",
    opacity: texKind === "water" ? Math.min(0.86, m?.opacity ?? 0.84) : (m?.opacity ?? 1),
    wireframe: m?.wireframe ?? false
  });
}

function buildHumanoidCharacter(e: EngineEntity, w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.entityId = e.id;

  const isEnemy = e.kind === "enemy";
  const isPlayer = e.kind === "player";
  const unit = Math.max(1.75, h);
  const scale = unit / 1.85;

  const fabricTex = getProceduralTexture("fabric", 2, 2);
  const primaryColor = new THREE.Color(e.color);
  const outfitMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    map: fabricTex?.map ?? null,
    bumpMap: fabricTex?.bumpMap ?? null,
    bumpScale: 0.02,
    roughness: 0.72,
    metalness: isEnemy ? 0.28 : 0.12
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: primaryColor.clone().multiplyScalar(0.42),
    roughness: 0.85,
    metalness: 0.05
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: "#1b1918",
    roughness: 0.65,
    metalness: 0.18
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? "#6e5a5c" : "#d8a482",
    roughness: 0.62,
    metalness: 0.04
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? "#151218" : isPlayer ? "#241b16" : "#3a2c22",
    roughness: 0.82
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? "#991b1b" : isPlayer ? "#d4b26a" : "#64748b",
    roughness: 0.35,
    metalness: 0.65
  });

  // Feet sit at -h/2, total height ~ h
  const rigRoot = new THREE.Group();
  rigRoot.position.y = -h * 0.5;
  rigRoot.scale.setScalar(scale);
  group.add(rigRoot);

  // Pelvis / Hips
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.24), pantsMat);
  hips.position.y = 0.88;
  hips.castShadow = true;
  hips.receiveShadow = true;
  rigRoot.add(hips);

  // Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.26), accentMat);
  belt.position.y = 0.96;
  belt.castShadow = true;
  rigRoot.add(belt);

  // Torso Pivot
  const torso = new THREE.Group();
  torso.position.y = 0.96;
  rigRoot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.27), outfitMat);
  chest.position.y = 0.26;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Shoulder pads / mantle
  const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), accentMat);
  leftShoulder.position.set(-0.29, 0.46, 0);
  leftShoulder.scale.set(1.0, 0.78, 1.0);
  leftShoulder.castShadow = true;
  torso.add(leftShoulder);

  const rightShoulder = leftShoulder.clone();
  rightShoulder.position.x = 0.29;
  torso.add(rightShoulder);

  // Cloak / Backpack
  if (isPlayer || isEnemy) {
    const capeMat = new THREE.MeshStandardMaterial({
      color: isEnemy ? "#2b0d14" : "#223042",
      roughness: 0.85,
      side: THREE.DoubleSide
    });
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.05), capeMat);
    cape.position.set(0, 0.16, -0.17);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    torso.add(cape);
  }

  // Neck + Head Pivot
  const head = new THREE.Group();
  head.position.y = 0.54;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.11, 10), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  cranium.position.y = 0.21;
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Hair / Hood
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.174, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.23, -0.015);
  hair.scale.set(0.94, 1.05, 0.99);
  hair.castShadow = true;
  head.add(hair);

  // Eyes (glowing crimson for enemies, natural bright for allies/player)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? "#ff2a3c" : "#1b2430",
    emissive: isEnemy ? "#ff2233" : "#000000",
    emissiveIntensity: isEnemy ? 2.2 : 0
  });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
  leftEye.position.set(-0.055, 0.22, 0.145);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.055;
  head.add(leftEye, rightEye);

  // Helper to create articulated limb
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 0.45, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.22, 6, 10), outfitMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    pivot.add(upper);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 6, 10), skinMat);
    lower.position.y = -0.38;
    lower.castShadow = true;
    pivot.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    hand.position.y = -0.51;
    pivot.add(hand);

    // Give player a glowing adventure blade/lantern hilt & enemy a dark weapon on right hand
    if (side === 1 && (isPlayer || isEnemy)) {
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8), accentMat);
      hilt.position.set(0, -0.52, 0.1);
      hilt.rotation.x = Math.PI / 2;
      pivot.add(hilt);

      const bladeMat = new THREE.MeshStandardMaterial({
        color: isEnemy ? "#4c1d24" : "#cfd8e3",
        emissive: isEnemy ? "#991b1b" : "#38bdf8",
        emissiveIntensity: isEnemy ? 0.55 : 0.2,
        roughness: 0.22,
        metalness: 0.85
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.62), bladeMat);
      blade.position.set(0, -0.52, 0.44);
      blade.castShadow = true;
      pivot.add(blade);
    }
    return pivot;
  };

  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.28, 6, 10), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    pivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 6, 10), pantsMat);
    shin.position.y = -0.52;
    shin.castShadow = true;
    pivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.26), bootMat);
    boot.position.set(0, -0.76, 0.045);
    boot.castShadow = true;
    pivot.add(boot);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  rigRoot.add(leftLeg, rightLeg);

  const rig: HumanoidRig = {
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    baseTorsoY: 0.96
  };
  group.userData.rig = rig;
  group.userData.charWidth = Math.max(w, d);

  return group;
}

function animateHumanoidRig(obj: THREE.Object3D, moveSpeed: number, timeSec: number, crouching = false, attackSwing = 0): void {
  const rig = obj.userData?.rig as HumanoidRig | undefined;
  if (!rig) return;

  const moving = moveSpeed > 0.35;
  const freq = Math.min(13, 5.5 + moveSpeed * 0.65);
  const amp = moving ? Math.min(0.85, 0.25 + moveSpeed * 0.06) : 0;
  const stride = Math.sin(timeSec * freq) * amp;

  rig.leftLeg.rotation.x = stride;
  rig.rightLeg.rotation.x = -stride;
  rig.leftArm.rotation.x = -stride * 0.85;
  rig.rightArm.rotation.x = attackSwing > 0 ? -1.4 * Math.sin(attackSwing * Math.PI) : stride * 0.85;

  const breathe = Math.sin(timeSec * 2.4) * 0.015;
  const bob = moving ? Math.abs(Math.cos(timeSec * freq)) * 0.045 : 0;
  rig.torso.position.y = rig.baseTorsoY + breathe + bob - (crouching ? 0.14 : 0);
  rig.torso.rotation.x = crouching ? 0.22 : moving ? 0.07 : 0;
  rig.head.rotation.y = moving ? 0 : Math.sin(timeSec * 1.1) * 0.12;
}

function buildCompoundEntityMesh(e: EngineEntity): { group: THREE.Group; light?: THREE.PointLight; waterMat?: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.userData.entityId = e.id;
  const w = Math.max(0.2, e.width * SCALE);
  const h = Math.max(0.2, e.height * SCALE);
  const d = Math.max(0.2, e.depth * SCALE);

  if (e.kind === "player" || e.kind === "npc" || e.kind === "enemy") {
    return { group: buildHumanoidCharacter(e, w, h, d) };
  }

  if (e.kind === "vehicle") {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(e.color),
      roughness: 0.24,
      metalness: 0.78
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.42, d), bodyMat);
    chassis.position.y = -h * 0.1;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h * 0.18, d * 0.92), bodyMat);
    hood.position.set(w * 0.28, h * 0.14, 0);
    hood.rotation.z = -0.14;
    hood.castShadow = true;
    group.add(hood);

    const cabinMat = new THREE.MeshStandardMaterial({ color: "#141d2b", roughness: 0.12, metalness: 0.92 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, h * 0.4, d * 0.8), cabinMat);
    cabin.position.set(-w * 0.06, h * 0.28, 0);
    cabin.castShadow = true;
    group.add(cabin);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.12, h * 0.06, d * 0.96), cabinMat);
    spoiler.position.set(-w * 0.45, h * 0.24, 0);
    group.add(spoiler);

    const wheelGeo = new THREE.CylinderGeometry(h * 0.28, h * 0.28, d * 0.18, 16);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#121418", roughness: 0.88, metalness: 0.15 });
    const rimMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.9 });
    const rimGeo = new THREE.CylinderGeometry(h * 0.15, h * 0.15, d * 0.19, 10);
    rimGeo.rotateX(Math.PI / 2);

    const wheelOffsets: Array<[number, number]> = [
      [w * 0.32, d * 0.48],
      [w * 0.32, -d * 0.48],
      [-w * 0.32, d * 0.48],
      [-w * 0.32, -d * 0.48]
    ];
    for (const [wx, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wheelGeo.clone(), wheelMat.clone());
      wheel.position.set(wx, -h * 0.3, wz);
      wheel.castShadow = true;
      group.add(wheel);

      const rim = new THREE.Mesh(rimGeo.clone(), rimMat.clone());
      rim.position.set(wx, -h * 0.3, wz);
      group.add(rim);
    }
    wheelGeo.dispose();
    wheelMat.dispose();
    rimGeo.dispose();
    rimMat.dispose();

    const headLightMat = new THREE.MeshStandardMaterial({ color: "#fff7db", emissive: "#ffe49e", emissiveIntensity: 2.6 });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, h * 0.14, d * 0.72), headLightMat);
    hl.position.set(w * 0.5, -h * 0.05, 0);
    group.add(hl);

    const tailLightMat = new THREE.MeshStandardMaterial({ color: "#ff2a3c", emissive: "#ff1e32", emissiveIntensity: 2.4 });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, h * 0.12, d * 0.74), tailLightMat);
    tl.position.set(-w * 0.5, -h * 0.02, 0);
    group.add(tl);
    return { group };
  }

  if (e.kind === "building") {
    const isShrine = /shrine|temple|ruin|ancient|castle|tower|fort/i.test(e.name);
    const stoneMat = createMaterial(e, "stone", Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2)));
    const trimMat = new THREE.MeshStandardMaterial({ color: isShrine ? "#3d3328" : "#222834", roughness: 0.72, metalness: 0.22 });

    // Stepped stone foundation
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, Math.max(0.35, h * 0.12), d * 1.12), trimMat);
    plinth.position.y = -h * 0.44;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Main architecture body
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.88, d), stoneMat);
    body.position.y = h * 0.04;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Four sculpted corner pillars
    const pillarR = Math.max(0.18, Math.min(w, d) * 0.075);
    const pillarGeo = new THREE.CylinderGeometry(pillarR * 0.88, pillarR, h * 0.92, 10);
    const corners: Array<[number, number]> = [
      [-w * 0.48, -d * 0.48],
      [w * 0.48, -d * 0.48],
      [-w * 0.48, d * 0.48],
      [w * 0.48, d * 0.48]
    ];
    for (const [cx, cz] of corners) {
      const pillar = new THREE.Mesh(pillarGeo.clone(), trimMat);
      pillar.position.set(cx, h * 0.04, cz);
      pillar.castShadow = true;
      group.add(pillar);
    }
    pillarGeo.dispose();

    // Ornate roof / shrine spire or cornice
    if (isShrine) {
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.34, 4), trimMat);
      tier1.rotation.y = Math.PI / 4;
      tier1.position.y = h * 0.64;
      tier1.castShadow = true;
      group.add(tier1);

      const spireMat = new THREE.MeshStandardMaterial({ color: "#d4b26a", emissive: "#b4822c", emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.85 });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(pillarR * 0.8, h * 0.22, 8), spireMat);
      spire.position.y = h * 0.88;
      group.add(spire);
    } else {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, Math.max(0.28, h * 0.08), d * 1.08), trimMat);
      roof.position.y = h * 0.5;
      roof.castShadow = true;
      group.add(roof);
    }

    // Glowing entrance doorway & warm windows
    const glowMat = new THREE.MeshStandardMaterial({
      color: "#ffd89b",
      emissive: "#ff9f43",
      emissiveIntensity: 1.5,
      roughness: 0.2
    });
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.36, 0.16), trimMat);
    doorFrame.position.set(0, -h * 0.26, d * 0.502);
    group.add(doorFrame);

    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, h * 0.3, 0.18), glowMat);
    doorGlow.position.set(0, -h * 0.28, d * 0.506);
    group.add(doorGlow);

    const winY = h * 0.16;
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 0.14, 0.14), glowMat);
      win.position.set(side * w * 0.26, winY, d * 0.505);
      group.add(win);
    }

    const sconceLight = new THREE.PointLight("#ffb35c", 14, 14, 1.6);
    sconceLight.position.set(0, -h * 0.15, d * 0.65);
    group.add(sconceLight);
    return { group, light: sconceLight };
  }

  if (e.kind === "decoration" && /tree|pine|banyan|forest|canopy|bush/i.test(e.name)) {
    const barkTex = getProceduralTexture("bark", 2, 4);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: "#5c402c",
      map: barkTex?.map ?? null,
      bumpMap: barkTex?.bumpMap ?? null,
      bumpScale: 0.15,
      roughness: 0.92
    });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.1, w * 0.18, h * 0.52, 10), trunkMat);
    trunk.position.y = -h * 0.24;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const baseGreen = new THREE.Color(e.color);
    const foliageLayers = [
      { y: h * 0.02, r: w * 0.56, lh: h * 0.38, shade: 0.85 },
      { y: h * 0.22, r: w * 0.44, lh: h * 0.36, shade: 1.0 },
      { y: h * 0.4, r: w * 0.3, lh: h * 0.32, shade: 1.15 }
    ];
    for (const layer of foliageLayers) {
      const leafMat = new THREE.MeshStandardMaterial({
        color: baseGreen.clone().multiplyScalar(layer.shade),
        roughness: 0.86,
        metalness: 0.02
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(layer.r, layer.lh, 9), leafMat);
      cone.position.y = layer.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
    }
    group.userData.isTree = true;
    return { group };
  }

  if (e.kind === "light") {
    const postMat = new THREE.MeshStandardMaterial({ color: "#2b2f38", roughness: 0.5, metalness: 0.7 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, Math.max(0.8, h * 0.8), 8), postMat);
    post.position.y = -h * 0.25;
    group.add(post);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(e.color),
      emissive: new THREE.Color(e.color),
      emissiveIntensity: 2.6,
      roughness: 0.2
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.24, w * 0.38), 14, 12), bulbMat);
    bulb.position.y = h * 0.18;
    group.add(bulb);

    const cfg = e.light ?? { type: "point", intensity: 2.4, distance: 32, castShadow: true };
    const point = new THREE.PointLight(new THREE.Color(e.color), cfg.intensity * 22, cfg.distance, 1.35);
    point.position.y = h * 0.18;
    group.add(point);
    return { group, light: point };
  }

  if (e.kind === "goal" || e.kind === "collectible") {
    const radius = Math.max(0.35, Math.min(w, h) * 0.42);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(e.color),
      emissive: new THREE.Color(e.color),
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.75
    });
    const geo = e.kind === "goal" ? new THREE.TorusGeometry(radius, radius * 0.16, 16, 32) : new THREE.OctahedronGeometry(radius * 0.85, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);

    if (e.kind === "goal") {
      const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color), transparent: true, opacity: 0.28, side: THREE.DoubleSide });
      const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.86, 24), coreMat);
      group.add(portalDisc);
    }

    const glow = new THREE.PointLight(new THREE.Color(e.color), 14, 15, 1.6);
    group.add(glow);
    return { group, light: glow };
  }

  if (e.kind === "water") {
    const waterMat = createMaterial(e, "water", Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(d / 2)));
    const waterMesh = new THREE.Mesh(new THREE.BoxGeometry(w, Math.max(0.14, h), d), waterMat);
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
    return { group, waterMat };
  }

  if (e.kind === "terrain" || e.kind === "platform") {
    const isRoad = /road|asphalt|track|circuit|street|floor|corridor|hospital/i.test(e.name);
    const isStone = /stone|brick|temple|shrine|wall|dungeon|platform/i.test(e.name);
    const texKind = isRoad ? "asphalt" : isStone ? "stone" : "grass";
    const repX = Math.max(2, Math.round(w / 3));
    const repZ = Math.max(2, Math.round(d / 3));
    const mat = createMaterial(e, texKind, repX, repZ);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.castShadow = e.kind !== "terrain";
    mesh.receiveShadow = true;
    group.add(mesh);
    return { group };
  }

  const propTex = /rock|boulder|pillar|statue|wall/i.test(e.name) ? "stone" : /crate|barrel|wood|table|bench/i.test(e.name) ? "bark" : undefined;
  const baseMat = createMaterial(e, propTex, 2, 2);
  const mesh = new THREE.Mesh(
    /rock|boulder/i.test(e.name) ? new THREE.DodecahedronGeometry(Math.max(w, h, d) * 0.48, 1) : new THREE.BoxGeometry(w, h, d),
    baseMat
  );
  mesh.castShadow = e.kind !== "trigger" && e.kind !== "volume";
  mesh.receiveShadow = true;
  group.add(mesh);
  return { group };
}

let cachedSoftSpriteTex: THREE.CanvasTexture | null = null;
function getSoftParticleTexture(): THREE.CanvasTexture | null {
  if (cachedSoftSpriteTex) return cachedSoftSpriteTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.65)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  cachedSoftSpriteTex = tex;
  return tex;
}

function buildSkyAndAtmosphere(contentRoot: THREE.Group, bgHex: string, ambientStrength: number): THREE.Points {
  const skyGeo = new THREE.SphereGeometry(150, 24, 16);
  const topColor = new THREE.Color(bgHex).multiplyScalar(0.55);
  const horizonColor = new THREE.Color(bgHex).lerp(new THREE.Color(ambientStrength > 0.45 ? "#9ec5e8" : "#1f3252"), 0.48);

  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 4;
  skyCanvas.height = 128;
  const sctx = skyCanvas.getContext("2d");
  let skyTex: THREE.CanvasTexture | null = null;
  if (sctx) {
    const grad = sctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, `#${topColor.getHexString()}`);
    grad.addColorStop(0.58, `#${horizonColor.getHexString()}`);
    grad.addColorStop(1, `#${new THREE.Color(bgHex).getHexString()}`);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, 128);
    skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
  }

  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    color: skyTex ? "#ffffff" : bgHex,
    side: THREE.BackSide,
    fog: false
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  contentRoot.add(skyDome);

  // Moon or Sun celestial orb
  const isNight = ambientStrength < 0.48;
  const orbMat = new THREE.MeshBasicMaterial({
    color: isNight ? "#e6f0ff" : "#fff1c2",
    fog: false
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 16), orbMat);
  orb.position.set(42, 54, -68);
  contentRoot.add(orb);

  // Floating ambient fireflies / atmospheric dust particles
  const count = 160;
  const positions = new Float32Array(count * 3);
  const rand = seededRand(4242);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 48;
    positions[i * 3 + 1] = 0.8 + rand() * 14;
    positions[i * 3 + 2] = (rand() - 0.5) * 34;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: isNight ? "#d8f3ff" : "#fff5cc",
    map: getSoftParticleTexture(),
    size: 0.18,
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  const particles = new THREE.Points(pGeo, pMat);
  contentRoot.add(particles);
  return particles;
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
    cameraMode: "third",
    playerId: null,
    playerObj: null,
    playerHalfH: 1.2,
    playerHalfW: 0.75,
    playerSpeed: 9,
    isVehicle: false,
    activeVehicle: null,
    vehicles: [],
    dynamicProps: [],
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    yaw: 0,
    grounded: false,
    coyoteTimer: 0,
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
    npcs: [],
    projectiles: [],
    spawnGraceTimer: 3.0,
    attackCooldown: 0,
    floors: [],
    obstacles: [],
    goals: [],
    collectibles: []
  };
}

function overlapsObstacle(x: number, y: number, z: number, halfW: number, halfH: number, box: SolidBox): boolean {
  const verticalOverlap = y + halfH > box.minY + 0.25 && y - halfH < box.maxY - 0.15;
  if (!verticalOverlap) return false;
  return (
    x + halfW > box.minX &&
    x - halfW < box.maxX &&
    z + halfW > box.minZ &&
    z - halfW < box.maxZ
  );
}

function resolveHorizontalMove(
  pos: THREE.Vector3,
  dx: number,
  dz: number,
  halfW: number,
  halfH: number,
  obstacles: SolidBox[]
): void {
  const tryX = pos.x + dx;
  let blockedX = false;
  for (const box of obstacles) {
    if (overlapsObstacle(tryX, pos.y, pos.z, halfW, halfH, box)) {
      blockedX = true;
      break;
    }
  }
  if (!blockedX) pos.x = tryX;

  const tryZ = pos.z + dz;
  let blockedZ = false;
  for (const box of obstacles) {
    if (overlapsObstacle(pos.x, pos.y, tryZ, halfW, halfH, box)) {
      blockedZ = true;
      break;
    }
  }
  if (!blockedZ) pos.z = tryZ;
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
      powerPreference: "high-performance"
    });
  } catch {
    return null;
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Math.min(1.08, project.settings.exposure ?? 1.04);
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

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 450), 0.16, 0.55, 0.91);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
    bloomPass = null;
  }
  const orbit: OrbitState = {
    theta: 0.42,
    phi: 1.15,
    radius: 30,
    target: new THREE.Vector3(0, 3.2, 0),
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
    composer,
    bloomPass,
    scene,
    camera,
    contentRoot,
    selectionRing,
    orbit,
    dynamic: [],
    trees: [],
    waterMats: [],
    ambientParticles: null,
    weatherParticles: null,
    weatherKind: "clear",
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
    orbit.radius = 30;
    orbit.target.set(0, 3.2, 0);
    updateCameraFromOrbit(camera, orbit);
  };
  const onKeyDown = (ev: KeyboardEvent) => {
    const target = ev.target as HTMLElement | null;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const k = ev.key.toLowerCase();
    keys.add(k);
    if (instance.play.active && k === "q" && !ev.repeat) {
      const p = instance.play;
      if (p.attackCooldown <= 0) {
        p.attackCooldown = 0.28;
        const forward = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)).normalize();
        const origin = p.pos.clone().add(new THREE.Vector3(0, 1.0, 0)).addScaledVector(forward, 0.9);
        const boltGeo = new THREE.SphereGeometry(0.18, 10, 10);
        const boltMat = new THREE.MeshBasicMaterial({ color: "#38bdf8" });
        const boltMesh = new THREE.Mesh(boltGeo, boltMat);
        boltMesh.position.copy(origin);
        instance.contentRoot.add(boltMesh);
        p.projectiles.push({ mesh: boltMesh, pos: origin, vel: forward.multiplyScalar(28), life: 1.4 });
        p.lastNoisePos = p.pos.clone();
        p.lastNoiseRadius = 14;
        p.lastNoiseTime = performance.now();
        engineAudio.playPickup();
      }
    }

    if (instance.play.active && k === "f") {
      instance.play.flashlightOn = !instance.play.flashlightOn;
      if (instance.play.flashlight) instance.play.flashlight.visible = instance.play.flashlightOn;
      instance.options.onEvent?.(instance.play.flashlightOn ? "Flashlight ON" : "Flashlight OFF");
    }
    if (instance.play.active && k === "t" && !ev.repeat) {
      const p = instance.play;
      let closestNpc: (typeof p.npcs)[number] | null = null;
      let bestDist = 5.4;
      for (const npc of p.npcs) {
        const d = p.pos.distanceTo(npc.pos);
        if (d < bestDist) {
          bestDist = d;
          closestNpc = npc;
        }
      }
      if (closestNpc) {
        closestNpc.talkedCount += 1;
        const dir = p.pos.clone().sub(closestNpc.pos);
        if (dir.lengthSq() > 0.001) closestNpc.object.rotation.y = Math.atan2(dir.x, dir.z);
        const lines = [
          `${closestNpc.entity.name}: Watch out for patrols ahead and secure every objective before heading to extraction.`,
          `${closestNpc.entity.name}: Stay crouched with C if enemies get close, or grab a vehicle with E to cover ground fast.`
        ];
        const line = lines[(closestNpc.talkedCount - 1) % lines.length];
        if (closestNpc.talkedCount === 1) p.score += 15;
        instance.options.onEvent?.(line);
        speakGameLine(line, true);
      }
    }
    if (instance.play.active && k === "v" && !ev.repeat) {
      instance.play.cameraMode = instance.play.cameraMode === "third" ? "first" : "third";
      if (instance.play.playerObj && !instance.play.activeVehicle) {
        instance.play.playerObj.visible = instance.play.cameraMode === "third";
      }
      instance.options.onEvent?.(instance.play.cameraMode === "first" ? "First-Person Camera" : "Third-Person Camera");
    }
    if (instance.play.active && k === "e" && !ev.repeat && !instance.play.isVehicle) {
      const p = instance.play;
      if (p.activeVehicle) {
        const v = p.activeVehicle;
        p.pos.set(v.pos.x - Math.cos(v.yaw) * (v.halfW + 1.15), v.pos.y + 0.4, v.pos.z + Math.sin(v.yaw) * (v.halfW + 1.15));
        p.vel.set(0, 0, 0);
        p.activeVehicle = null;
        if (p.playerObj) {
          p.playerObj.position.copy(p.pos);
          p.playerObj.visible = p.cameraMode === "third";
        }
        instance.options.onEvent?.(`Exited ${v.entity.name}`);
      } else if (p.vehicles.length > 0) {
        let nearest: VehicleRuntime | null = null;
        let bestDist = 5.2;
        for (const v of p.vehicles) {
          const dist = p.pos.distanceTo(v.pos);
          if (dist < bestDist) {
            bestDist = dist;
            nearest = v;
          }
        }
        if (nearest) {
          p.activeVehicle = nearest;
          p.pos.copy(nearest.pos);
          p.yaw = nearest.yaw;
          if (p.playerObj) p.playerObj.visible = false;
          instance.options.onEvent?.(`Driving ${nearest.entity.name} (WASD drive, Space drift, V cam, E exit)`);
        }
      }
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
  instance.trees = [];
  instance.waterMats = [];
  instance.ambientParticles = null;
  instance.entityMap.clear();
  instance.play = emptyPlayRuntime();
  instance.play.active = playing;
  instance.play.status = playing ? "playing" : "editor";

  const activeLevel = project.levels.find((l) => l.id === project.activeLevelId);
  const bgHex = activeLevel?.background ?? project.settings.background ?? "#0f1420";
  const fogHex = activeLevel?.fogColor ?? project.settings.fogColor ?? bgHex;
  const fogDensity = activeLevel?.fogDensity ?? project.settings.fogDensity ?? 0.015;
  const isUltra = project.settings.quality === "ultra" || project.settings.quality === "high";

  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(fogHex, fogDensity);
  renderer.toneMappingExposure = project.settings.exposure ?? (isUltra ? 1.18 : 1.08);
  renderer.shadowMap.enabled = project.settings.shadows !== false && project.settings.quality !== "performance";

  const ambientStrength = activeLevel?.ambientIntensity ?? project.settings.ambientLight ?? 0.4;
  instance.ambientParticles = buildSkyAndAtmosphere(contentRoot, bgHex, ambientStrength);
  instance.weatherKind = detectWeatherTag(project);
  instance.weatherParticles = null;

  if (instance.weatherKind !== "clear") {
    const wCount = instance.weatherKind === "storm" ? 900 : 520;
    const wPos = new Float32Array(wCount * 3);
    const randW = seededRand(8811);
    for (let i = 0; i < wCount; i++) {
      wPos[i * 3] = (randW() - 0.5) * 68;
      wPos[i * 3 + 1] = randW() * 24;
      wPos[i * 3 + 2] = (randW() - 0.5) * 52;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute("position", new THREE.BufferAttribute(wPos, 3));
    const wMat = new THREE.PointsMaterial({
      color: instance.weatherKind === "snow" ? "#f8fafc" : "#93c5fd",
      map: getSoftParticleTexture(),
      size: instance.weatherKind === "snow" ? 0.24 : 0.15,
      transparent: true,
      opacity: instance.weatherKind === "snow" ? 0.82 : 0.58,
      depthWrite: false
    });
    const wPoints = new THREE.Points(wGeo, wMat);
    contentRoot.add(wPoints);
    instance.weatherParticles = wPoints;
  }

  const hemi = new THREE.HemisphereLight(new THREE.Color("#bfd8ff"), new THREE.Color("#253024"), Math.max(0.24, ambientStrength * 1.45));
  contentRoot.add(hemi);

  const dirLight = new THREE.DirectionalLight(new THREE.Color(ambientStrength < 0.45 ? "#cfe2ff" : "#fff2d6"), Math.max(0.65, ambientStrength * 2.4));
  dirLight.position.set(22, 34, 20);
  dirLight.castShadow = renderer.shadowMap.enabled;
  const shadowRes = isUltra ? 2048 : 1024;
  dirLight.shadow.mapSize.set(shadowRes, shadowRes);
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.03;
  dirLight.shadow.radius = 3;
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 110;
  dirLight.shadow.camera.left = -32;
  dirLight.shadow.camera.right = 32;
  dirLight.shadow.camera.top = 32;
  dirLight.shadow.camera.bottom = -32;
  contentRoot.add(dirLight);

  // Cool moonlight / bounce rim fill so silhouettes & humanoid faces stay sculpted
  const rimLight = new THREE.DirectionalLight(new THREE.Color("#7aa7ff"), 0.45);
  rimLight.position.set(-20, 14, -22);
  contentRoot.add(rimLight);

  if (project.settings.showGrid && !playing) {
    const grid = new THREE.GridHelper(60, 30, 0x3b4d6b, 0x1e2738);
    grid.position.y = 0.02;
    contentRoot.add(grid);
  }

  const levelSet = activeLevel && activeLevel.entityIds.length > 0 ? new Set(activeLevel.entityIds) : null;
  const halfW = project.settings.width / 2;
  const totalH = project.settings.height;
  const rawObstacles: Array<{ id: string; box: SolidBox }> = [];

  for (const e of project.entities) {
    if (!e.visible || e.kind === "camera" || e.kind === "sound" || e.kind === "ui") continue;
    if (levelSet && !levelSet.has(e.id)) continue;

    const { group, light, waterMat } = buildCompoundEntityMesh(e);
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

    if (group.userData.isTree) {
      instance.trees.push({ obj: group, phase: wx * 0.4 + wz * 0.3 });
    }
    if (waterMat) {
      instance.waterMats.push(waterMat);
    }

    if (e.kind === "platform" || e.kind === "terrain") {
      instance.play.floors.push({
        minX: wx - hw, maxX: wx + hw,
        minY: wy - hh, maxY: wy + hh,
        minZ: wz - hd, maxZ: wz + hd
      });
    }

    const isDynamicPhysicsProp = e.kind === "prop" && (/crate|barrel|box|cone|barrier|physics|ball/i.test(e.name) || Math.max(e.width, e.depth) <= 36);
    if (isDynamicPhysicsProp) {
      instance.play.dynamicProps.push({
        id: e.id,
        object: group,
        pos: new THREE.Vector3(wx, wy, wz),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        halfSize: Math.max(hw, hh, hd),
        mass: Math.max(0.8, (e.width * e.height * e.depth) / 18000)
      });
    } else if (e.kind === "building" || e.kind === "prop" || (e.kind === "decoration" && group.userData.isTree)) {
      const shrink = group.userData.isTree ? 0.32 : 0.96;
      rawObstacles.push({
        id: e.id,
        box: {
          minX: wx - hw * shrink, maxX: wx + hw * shrink,
          minY: wy - hh, maxY: wy + hh,
          minZ: wz - hd * shrink, maxZ: wz + hd * shrink
        }
      });
    }

    if (e.kind === "vehicle") {
      instance.play.vehicles.push({
        id: e.id,
        entity: e,
        object: group,
        pos: new THREE.Vector3(wx, wy, wz),
        vel: new THREE.Vector3(),
        yaw: (e.rotationY * Math.PI) / 180,
        speed: 0,
        maxSpeed: Math.max(15, (e.behavior.speed || 300) * SCALE),
        halfW: Math.max(hw, hd) * 0.78,
        halfH: hh
      });
    }

    if ((e.kind === "player" || (e.kind === "vehicle" && e.behavior.role === "player")) && !instance.play.playerObj) {
      instance.play.playerId = e.id;
      instance.play.playerObj = group;
      instance.play.playerHalfH = hh;
      instance.play.playerHalfW = Math.min(0.85, Math.max(0.45, Math.max(hw, hd) * 0.72));
      instance.play.playerSpeed = Math.max(6.2, (e.behavior.speed || 195) * SCALE);
      instance.play.isVehicle = e.kind === "vehicle";
      instance.play.pos.set(wx, wy, wz);
      instance.play.health = e.behavior.health ?? 100;
      instance.play.maxHealth = e.behavior.maxHealth ?? 100;

      const spot = new THREE.SpotLight("#e8f4ff", 54, 32, Math.PI / 5, 0.45, 1.35);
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

    if (e.kind === "npc") {
      instance.play.npcs.push({
        entity: e,
        object: group,
        pos: new THREE.Vector3(wx, wy, wz),
        talkedCount: 0
      });
    }

    if (e.kind === "enemy") {
      instance.play.enemies.push({
        entity: e,
        object: group,
        homePos: new THREE.Vector3(wx, wy, wz),
        pos: new THREE.Vector3(wx, wy, wz),
        halfW: Math.min(0.85, Math.max(0.45, Math.max(hw, hd) * 0.72)),
        health: e.behavior.health ?? 100,
        maxHealth: e.behavior.maxHealth ?? 100,
        state: "patrol",
        investigateTarget: null,
        searchTimer: 0,
        attackCooldown: 0,
        patrolPhase: Math.random() * Math.PI * 2,
        moveSpeed: 0,
        attackSwing: 0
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

  // Register solid obstacle colliders while ensuring player doesn't start trapped inside one
  for (const obs of rawObstacles) {
    if (
      instance.play.playerObj &&
      overlapsObstacle(
        instance.play.pos.x,
        instance.play.pos.y,
        instance.play.pos.z,
        instance.play.playerHalfW,
        instance.play.playerHalfH,
        obs.box
      )
    ) {
      continue;
    }
    instance.play.obstacles.push(obs.box);
  }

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
  const gravityWorld = (project.settings.gravity || 1100) * SCALE * 0.45;

  // Living Pedestrian Crowd AI & People Physics (sidewalk stroll, obstacle avoidance & flee from fast vehicles)
  for (let i = 0; i < play.npcs.length; i++) {
    const npc = play.npcs[i];
    const threatPos = play.activeVehicle ? play.activeVehicle.pos : play.pos;
    const threatSpeed = play.activeVehicle ? Math.abs(play.activeVehicle.speed) : Math.hypot(play.vel.x, play.vel.z);
    const dxT = npc.pos.x - threatPos.x;
    const dzT = npc.pos.z - threatPos.z;
    const distT = Math.hypot(dxT, dzT);

    let dirX = Math.cos(nowSec * 0.42 + i * 1.9);
    let dirZ = Math.sin(nowSec * 0.36 + i * 2.3);
    let walkSpeed = 1.65 + (i % 3) * 0.35;

    if (distT < 7.8 && distT > 0.05 && threatSpeed > 2.0) {
      dirX = dxT / distT;
      dirZ = dzT / distT;
      walkSpeed = 5.4;
    } else if (distT < 2.2) {
      walkSpeed = 0;
    }

    if (walkSpeed > 0.1) {
      resolveHorizontalMove(npc.pos, dirX * walkSpeed * dt, dirZ * walkSpeed * dt, 0.42, 0.85, play.obstacles);
      npc.object.position.set(npc.pos.x, npc.pos.y, npc.pos.z);
      npc.object.rotation.y = Math.atan2(dirX, dirZ);
    }
    animateHumanoidRig(npc.object, walkSpeed, nowSec + i * 0.7, false, 0);
  }

  if (play.activeVehicle) {
    const v = play.activeVehicle;
    const throttle = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
    const steer = (k.has("a") || k.has("arrowleft") ? 1 : 0) - (k.has("d") || k.has("arrowright") ? 1 : 0);
    const handbrake = k.has(" ");

    if (throttle !== 0) {
      v.speed += throttle * (throttle > 0 ? 22 : 16) * dt;
    } else {
      v.speed *= Math.max(0, 1 - dt * 2.4);
    }
    if (handbrake) v.speed *= Math.max(0, 1 - dt * 4.5);
    v.speed = Math.max(-v.maxSpeed * 0.45, Math.min(v.maxSpeed, v.speed));

    if (Math.abs(v.speed) > 0.25) {
      const turnRate = (handbrake ? 3.1 : 2.15) * Math.min(1, Math.abs(v.speed) / 5);
      v.yaw += steer * turnRate * dt * (v.speed >= 0 ? 1 : -1);
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const grip = handbrake ? 2.2 : 6.5;
    v.vel.x += (fwdX * v.speed - v.vel.x) * Math.min(1, dt * grip);
    v.vel.z += (fwdZ * v.speed - v.vel.z) * Math.min(1, dt * grip);

    const prevX = v.pos.x;
    const prevZ = v.pos.z;
    resolveHorizontalMove(v.pos, v.vel.x * dt, v.vel.z * dt, v.halfW, v.halfH, play.obstacles);
    if (Math.abs(v.pos.x - prevX) < Math.abs(v.vel.x * dt) * 0.35 || Math.abs(v.pos.z - prevZ) < Math.abs(v.vel.z * dt) * 0.35) {
      v.speed *= -0.22;
    }

    v.object.position.copy(v.pos);
    v.object.rotation.y = v.yaw - Math.PI / 2;
    // Realistic suspension pitch (accel/brake squat) & body roll (cornering G-force)
    v.object.rotation.z = THREE.MathUtils.lerp(v.object.rotation.z, -throttle * 0.048, Math.min(1, dt * 8));
    v.object.rotation.x = THREE.MathUtils.lerp(
      v.object.rotation.x,
      steer * Math.min(1, Math.abs(v.speed) / 14) * 0.08,
      Math.min(1, dt * 8)
    );

    // Rigid-body vehicle-to-prop collision & launch physics
    if (Math.abs(v.speed) > 1.2) {
      for (const prop of play.dynamicProps) {
        const pdx = prop.pos.x - v.pos.x;
        const pdz = prop.pos.z - v.pos.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < v.halfW + prop.halfSize + 0.55) {
          prop.vel.x += v.vel.x * 1.45;
          prop.vel.z += v.vel.z * 1.45;
          prop.vel.y = Math.max(prop.vel.y, Math.min(9.5, Math.abs(v.speed) * 0.42));
          prop.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
        }
      }
      // High-speed vehicle impact physics against rival enemies
      for (const enemy of play.enemies) {
        if (enemy.health <= 0) continue;
        const edx = enemy.pos.x - v.pos.x;
        const edz = enemy.pos.z - v.pos.z;
        const edist = Math.hypot(edx, edz);
        if (edist < v.halfW + enemy.halfW + 0.45 && Math.abs(v.speed) > 4.0) {
          resolveHorizontalMove(enemy.pos, v.vel.x * dt * 2.4, v.vel.z * dt * 2.4, enemy.halfW, 0.9, play.obstacles);
          enemy.object.position.copy(enemy.pos);
          enemy.health = Math.max(0, enemy.health - Math.abs(v.speed) * 3.2 * dt);
          if (enemy.health <= 0) {
            enemy.object.visible = false;
            play.score += 50;
          }
        }
      }
    }

    play.pos.copy(v.pos);
    play.vel.copy(v.vel);
    play.yaw = v.yaw;
    play.grounded = true;
  } else {
    const speedMult = sprinting ? 1.52 : crouching ? 0.52 : 1.0;
    const targetSpeed = play.playerSpeed * speedMult;

    if (play.cameraMode === "first") {
      const turn = (k.has("a") || k.has("arrowleft") ? 1 : 0) - (k.has("d") || k.has("arrowright") ? 1 : 0);
      play.yaw += turn * 2.4 * dt;
      const fwd = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
      if (fwd !== 0) {
        const accel = Math.min(1, dt * 11);
        play.vel.x += (Math.sin(play.yaw) * fwd * targetSpeed - play.vel.x) * accel;
        play.vel.z += (Math.cos(play.yaw) * fwd * targetSpeed - play.vel.z) * accel;
      } else {
        const damping = Math.max(0, 1 - dt * 10);
        play.vel.x *= damping;
        play.vel.z *= damping;
      }
    } else if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      const nx = moveX / len;
      const nz = moveZ / len;
      const accel = Math.min(1, dt * 11);
      play.vel.x += (nx * targetSpeed - play.vel.x) * accel;
      play.vel.z += (nz * targetSpeed - play.vel.z) * accel;

      const desiredYaw = Math.atan2(nx, nz);
      let diff = desiredYaw - play.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      play.yaw += diff * Math.min(1, dt * 12);
    } else {
      const damping = Math.max(0, 1 - dt * 10);
      play.vel.x *= damping;
      play.vel.z *= damping;
    }

    const movingOnFoot = Math.hypot(play.vel.x, play.vel.z) > 0.6;
    if (movingOnFoot) {
      play.footstepTimer -= dt;
      if (play.grounded && play.footstepTimer <= 0) {
        const loudness = sprinting ? 1.0 : crouching ? 0.18 : 0.55;
        if (project.systems.audio) engineAudio.playFootstep(loudness);
        play.lastNoisePos = play.pos.clone();
        play.lastNoiseRadius = sprinting ? 18 : crouching ? 3.5 : 10;
        play.lastNoiseTime = nowSec;
        play.footstepTimer = sprinting ? 0.27 : crouching ? 0.56 : 0.38;
      }
    }

    if (play.grounded) play.coyoteTimer = 0.12;
    else play.coyoteTimer = Math.max(0, play.coyoteTimer - dt);

    if (k.has(" ") && play.coyoteTimer > 0 && !play.isVehicle) {
      play.vel.y = Math.max(9.8, Math.sqrt(2 * (project.settings.gravity * SCALE) * 2.2));
      play.grounded = false;
      play.coyoteTimer = 0;
    }

    play.vel.y -= gravityWorld * dt;
    resolveHorizontalMove(play.pos, play.vel.x * dt, play.vel.z * dt, play.playerHalfW, play.playerHalfH, play.obstacles);
    play.pos.y += play.vel.y * dt;

    play.grounded = false;
    for (const box of play.floors) {
      const withinXZ =
        play.pos.x + play.playerHalfW > box.minX &&
        play.pos.x - play.playerHalfW < box.maxX &&
        play.pos.z + play.playerHalfW > box.minZ &&
        play.pos.z - play.playerHalfW < box.maxZ;
      const feetY = play.pos.y - play.playerHalfH;
      if (withinXZ && play.vel.y <= 0 && feetY <= box.maxY + 0.18 && feetY >= box.minY - 1.2) {
        play.pos.y = box.maxY + play.playerHalfH;
        play.vel.y = 0;
        play.grounded = true;
      }
    }

    if (play.pos.y < -12) {
      play.pos.set(0, 6, 0);
      play.vel.set(0, 0, 0);
      instance.options.onEvent?.("Player respawned inside level bounds");
    }

    play.playerObj.position.copy(play.pos);
    play.playerObj.rotation.y = play.isVehicle ? play.yaw - Math.PI / 2 : play.yaw;
    play.playerObj.visible = play.cameraMode === "third";

    const horizSpeed = Math.hypot(play.vel.x, play.vel.z);
    animateHumanoidRig(play.playerObj, horizSpeed, nowSec, crouching, 0);
  }

  // Simulate dynamic rigid-body physics props (crates, barrels, cones)
  const actorRadius = play.activeVehicle ? play.activeVehicle.halfW + 0.6 : play.playerHalfW + 0.3;
  for (const prop of play.dynamicProps) {
    const dx = prop.pos.x - play.pos.x;
    const dz = prop.pos.z - play.pos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = actorRadius + prop.halfSize;
    if (dist > 0.001 && dist < minDist && Math.abs(prop.pos.y - play.pos.y) < 2.2) {
      const nx = dx / dist;
      const nz = dz / dist;
      const impact = Math.max(4.5, Math.hypot(play.vel.x, play.vel.z) * (play.activeVehicle ? 1.45 : 0.95));
      prop.vel.x += (nx * impact) / prop.mass;
      prop.vel.z += (nz * impact) / prop.mass;
      prop.vel.y = Math.max(prop.vel.y, (play.activeVehicle ? 4.8 : 2.2) / prop.mass);
      prop.rotVel.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      prop.pos.x += nx * (minDist - dist);
      prop.pos.z += nz * (minDist - dist);
    }

    prop.vel.y -= gravityWorld * dt;
    resolveHorizontalMove(prop.pos, prop.vel.x * dt, prop.vel.z * dt, prop.halfSize, prop.halfSize, play.obstacles);
    prop.pos.y += prop.vel.y * dt;

    for (const box of play.floors) {
      const feetY = prop.pos.y - prop.halfSize;
      if (prop.pos.x > box.minX && prop.pos.x < box.maxX && prop.pos.z > box.minZ && prop.pos.z < box.maxZ && feetY <= box.maxY && prop.vel.y < 0) {
        prop.pos.y = box.maxY + prop.halfSize;
        prop.vel.y = Math.abs(prop.vel.y) > 2.2 ? -prop.vel.y * 0.32 : 0;
        prop.vel.x *= Math.max(0, 1 - dt * 3.8);
        prop.vel.z *= Math.max(0, 1 - dt * 3.8);
        prop.rotVel.multiplyScalar(Math.max(0, 1 - dt * 4.5));
      }
    }

    prop.object.position.copy(prop.pos);
    prop.object.rotation.x += prop.rotVel.x * dt;
    prop.object.rotation.y += prop.rotVel.y * dt;
    prop.object.rotation.z += prop.rotVel.z * dt;
  }

  if (play.flashlight && play.flashlightTarget) {
    const dirX = Math.sin(play.yaw);
    const dirZ = Math.cos(play.yaw);
    play.flashlight.position.set(play.pos.x, play.pos.y + play.playerHalfH * 0.35, play.pos.z);
    play.flashlightTarget.position.set(play.pos.x + dirX * 11, play.pos.y, play.pos.z + dirZ * 11);
  }

  // First-Person vs Third-Person Camera
  const fwdX = Math.sin(play.yaw);
  const fwdZ = Math.cos(play.yaw);
  if (play.cameraMode === "first") {
    const eyeY = play.activeVehicle ? play.pos.y + 1.05 : play.pos.y + play.playerHalfH * 0.68;
    const eyeX = play.pos.x + fwdX * (play.activeVehicle ? 0.45 : 0.2);
    const eyeZ = play.pos.z + fwdZ * (play.activeVehicle ? 0.45 : 0.2);
    instance.camera.position.set(eyeX, eyeY, eyeZ);
    instance.camera.lookAt(eyeX + fwdX * 14, eyeY - 0.18, eyeZ + fwdZ * 14);
  } else {
    const backDist = play.activeVehicle ? 11.5 : 9.5;
    const camHeight = play.activeVehicle ? 4.8 : 5.4;
    const desiredCam = new THREE.Vector3(play.pos.x - fwdX * backDist, play.pos.y + camHeight, play.pos.z - fwdZ * backDist);
    instance.camera.position.lerp(desiredCam, Math.min(1, dt * 6));
    instance.camera.lookAt(play.pos.x + fwdX * 2.5, play.pos.y + 0.9, play.pos.z + fwdZ * 2.5);
  }

  for (const item of play.collectibles) {
    if (play.collectedIds.has(item.entity.id)) continue;
    if (play.pos.distanceTo(item.pos) <= item.radius + play.playerHalfW) {
      play.collectedIds.add(item.entity.id);
      item.object.visible = false;
      play.score += 25;
      play.inventory.push(item.entity.name);
      if (project.systems.audio) engineAudio.playPickup();
      instance.options.onEvent?.(`Completed ${item.entity.name}`); speakGameLine(`Objective completed: ${item.entity.name}`, project.systems.audio);
    }
  }

  for (const goal of play.goals) {
    if (play.pos.distanceTo(goal.pos) <= goal.radius + play.playerHalfW) {
      play.status = "victory";
      play.score += 100;
      if (project.systems.audio) engineAudio.playVictory();
      instance.options.onEvent?.(`Reached ${goal.entity.name} - Mission Complete!`); speakGameLine("Mission complete. Excellent work.", project.systems.audio);
      return;
    }
  }

  const recentNoise = play.lastNoisePos && nowSec - play.lastNoiseTime < 1.2;
  for (const enemy of play.enemies) {
    const b = enemy.entity.behavior;
    const visionRange = (b.detectionRadius ?? 200) * SCALE;
    const hearingRange = (b.hearingRadius ?? 250) * SCALE;
    const attackRange = Math.max(1.7, (b.attackRange ?? 46) * SCALE);
    const enemySpeed = Math.max(3.4, (b.speed || 100) * SCALE);
    const distToPlayer = enemy.pos.distanceTo(play.pos);
    const prevState = enemy.state;
    enemy.moveSpeed = 0;

    if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;
    if (enemy.attackSwing > 0) enemy.attackSwing = Math.max(0, enemy.attackSwing - dt * 2.5);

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
        enemy.attackSwing = 1.0;
        if (project.systems.audio) engineAudio.playDamage();
        instance.options.onEvent?.(`${enemy.entity.name} attacked (-${dmg} HP)`);
        if (play.health <= 0) {
          play.status = "defeat";
          instance.options.onEvent?.("Survivor defeated - Press Stop to retry.");
        }
      }
    } else if (enemy.state === "chase") {
      const dir = play.pos.clone().sub(enemy.pos);
      dir.y = 0;
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        const step = enemySpeed * 1.12;
        resolveHorizontalMove(enemy.pos, dir.x * step * dt, dir.z * step * dt, enemy.halfW, 1.0, play.obstacles);
        enemy.object.rotation.y = Math.atan2(dir.x, dir.z);
        enemy.moveSpeed = step;
      }
    } else if (enemy.state === "investigate" && enemy.investigateTarget) {
      const dir = enemy.investigateTarget.clone().sub(enemy.pos);
      dir.y = 0;
      if (dir.length() > 0.6) {
        dir.normalize();
        const step = enemySpeed * 0.82;
        resolveHorizontalMove(enemy.pos, dir.x * step * dt, dir.z * step * dt, enemy.halfW, 1.0, play.obstacles);
        enemy.object.rotation.y = Math.atan2(dir.x, dir.z);
        enemy.moveSpeed = step;
      } else {
        enemy.object.rotation.y += dt * 1.8;
      }
    } else {
      enemy.patrolPhase += dt * 0.85;
      const span = Math.min(5.5, (b.patrolDistance || 140) * SCALE * 0.5);
      const targetX = enemy.homePos.x + Math.sin(enemy.patrolPhase) * span;
      const dx = targetX - enemy.pos.x;
      const dz = enemy.homePos.z - enemy.pos.z;
      const stepX = Math.sign(dx) * Math.min(Math.abs(dx), enemySpeed * 0.65 * dt);
      const stepZ = Math.sign(dz) * Math.min(Math.abs(dz), enemySpeed * 0.65 * dt);
      resolveHorizontalMove(enemy.pos, stepX, stepZ, enemy.halfW, 1.0, play.obstacles);
      if (Math.abs(dx) > 0.02) {
        enemy.object.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
        enemy.moveSpeed = enemySpeed * 0.65;
      }
    }

    enemy.object.position.copy(enemy.pos);
    animateHumanoidRig(enemy.object, enemy.moveSpeed, nowSec, false, enemy.attackSwing);
  }
}

export function renderScene3D(
  canvas: HTMLCanvasElement,
  project: EngineProject,
  options: Render3DOptions = {}
): (() => void) | null {
  const instance = getOrCreateViewport(canvas, project);
  if (!instance) return null;

  instance.options = options;
  const playing = options.playing === true;

  const dpr = Math.min(window.devicePixelRatio || 1, project.settings.quality === "performance" ? 1 : 2);
  const cssW = Math.max(320, canvas.clientWidth || project.settings.width);
  const cssH = Math.max(200, canvas.clientHeight || project.settings.height);
  instance.renderer.setPixelRatio(dpr);
  instance.renderer.setSize(cssW, cssH, false);
  if (instance.composer) {
    instance.composer.setPixelRatio(dpr);
    instance.composer.setSize(cssW, cssH);
  }
  if (instance.bloomPass) {
    instance.bloomPass.strength = project.settings.quality === "performance" ? 0 : 0.16;
  }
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

    instance.fpsAccum += dt;
    instance.fpsFrames += 1;
    if (instance.fpsAccum >= 0.5) {
      instance.lastFps = Math.round(instance.fpsFrames / instance.fpsAccum);
      instance.fpsAccum = 0;
      instance.fpsFrames = 0;
    }

    // Animate water ripples, wind tree sway, fireflies & dynamic lights
    for (const mat of instance.waterMats) {
      if (mat.map) {
        mat.map.offset.x = (t * 0.06) % 1;
        mat.map.offset.y = (t * 0.04) % 1;
      }
      if (mat.bumpMap) {
        mat.bumpMap.offset.x = (t * 0.08) % 1;
      }
    }

    for (const tree of instance.trees) {
      tree.obj.rotation.z = Math.sin(t * 1.15 + tree.phase) * 0.022;
    }

    if (instance.ambientParticles) {
      instance.ambientParticles.rotation.y = t * 0.025;
      instance.ambientParticles.position.y = Math.sin(t * 0.7) * 0.25;
    }

    for (const item of instance.dynamic) {
      if (item.entity.kind === "collectible" || item.entity.kind === "goal") {
        item.object.rotation.y = t * 1.4;
        item.object.position.y = item.baseY + Math.sin(t * 2.5) * 0.14;
      } else if (item.entity.kind === "light" && item.entity.light?.flicker && item.pointLight && item.baseIntensity) {
        const wave = Math.sin(t * 19) * Math.cos(t * 7.3);
        item.pointLight.intensity = wave > 0.62 ? item.baseIntensity * 0.3 : item.baseIntensity;
      }
    }

    if (playing) {
      stepPlaySimulation(instance, project, dt, t);
    } else {
      for (const enemy of instance.play.enemies) {
        const span = Math.min(3.0, (enemy.entity.behavior.patrolDistance || 120) * SCALE * 0.35);
        const nextX = enemy.homePos.x + Math.sin(t * 0.85) * span;
        const speed = Math.abs(nextX - enemy.object.position.x) / Math.max(0.001, dt);
        enemy.object.position.x = nextX;
        animateHumanoidRig(enemy.object, speed, t, false, 0);
      }
      if (instance.play.playerObj) {
        animateHumanoidRig(instance.play.playerObj, 0, t, false, 0);
      }
    }

    if (instance.weatherParticles) {
      const attr = instance.weatherParticles.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fallSpeed = instance.weatherKind === "snow" ? 3.2 : instance.weatherKind === "storm" ? 24 : 16;
      const driftX = instance.weatherKind === "snow" ? Math.sin(t * 1.4) * 0.9 : instance.weatherKind === "storm" ? 3.2 : 0.8;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += driftX * dt;
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < 0) arr[i + 1] = 24;
        if (arr[i] > 34) arr[i] = -34;
        if (arr[i] < -34) arr[i] = 34;
      }
      attr.needsUpdate = true;
    }

    if (instance.play.active) {
      if (instance.play.spawnGraceTimer > 0) instance.play.spawnGraceTimer = Math.max(0, instance.play.spawnGraceTimer - dt);
      if (instance.play.attackCooldown > 0) instance.play.attackCooldown = Math.max(0, instance.play.attackCooldown - dt);

      for (let pi = instance.play.projectiles.length - 1; pi >= 0; pi--) {
        const proj = instance.play.projectiles[pi];
        proj.life -= dt;
        proj.pos.addScaledVector(proj.vel, dt);
        proj.mesh.position.copy(proj.pos);

        let hit = false;
        for (let ei = instance.play.enemies.length - 1; ei >= 0; ei--) {
          const en = instance.play.enemies[ei];
          if (en.pos.distanceTo(proj.pos) < 1.35) {
            hit = true;
            en.health -= 40;
            en.state = "chase";
            if (en.health <= 0) {
              en.object.visible = false;
              instance.play.enemies.splice(ei, 1);
              instance.play.score += 50;
              instance.options.onEvent?.(`Neutralized ${en.entity.name} (+50 Score)`);
            } else {
              instance.options.onEvent?.(`Hit ${en.entity.name} (${en.health} HP left)`);
            }
            break;
          }
        }

        if (hit || proj.life <= 0) {
          instance.contentRoot.remove(proj.mesh);
          proj.mesh.geometry.dispose();
          (proj.mesh.material as THREE.Material).dispose();
          instance.play.projectiles.splice(pi, 1);
        }
      }
    }

    for (const npc of instance.play.npcs) {
      animateHumanoidRig(npc.object, 0, t, false, 0);
    }

    if (instance.composer && project.settings.quality !== "performance") {
      instance.composer.render();
    } else {
      instance.renderer.render(instance.scene, instance.camera);
    }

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
        instance.composer?.dispose();
        instance.renderer.dispose();
        viewportPool.delete(canvas);
      }
    }, 60);
  };
}