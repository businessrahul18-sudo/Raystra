export type EngineGenre =
  | "Horror" | "Racing" | "RPG" | "Action" | "Adventure" | "Strategy"
  | "Simulation" | "Sports" | "Platformer" | "Puzzle" | "Shooter"
  | "Survival" | "Sandbox" | "Multiplayer" | "Fighting" | "Stealth"
  | "Open World" | "Tower Defense" | "Rhythm" | "Educational";

export type EngineDimension = "2D" | "3D";
export type EngineTarget = "web" | "desktop" | "mobile";
export type EngineQuality = "performance" | "balanced" | "high" | "ultra";
export type EngineEntityKind =
  | "player" | "platform" | "enemy" | "goal" | "npc" | "vehicle"
  | "building" | "prop" | "light" | "camera" | "trigger" | "spawn"
  | "terrain" | "water" | "weapon" | "collectible" | "projectile"
  | "decoration" | "sound" | "volume" | "waypoint" | "ui";

export type EngineMeshShape =
  | "box" | "sphere" | "capsule" | "cylinder" | "plane" | "cone" | "torus" | "gltf";

export type EngineMaterial = {
  roughness: number;
  metalness: number;
  emissive: string;
  emissiveIntensity: number;
  opacity: number;
  wireframe?: boolean;
};

export type EngineLightConfig = {
  type: "point" | "spot" | "directional" | "hemisphere";
  intensity: number;
  distance: number;
  castShadow: boolean;
  flicker?: boolean;
};

export type EngineBehaviorRole =
  | "none" | "player" | "patrol" | "chase" | "guard" | "collect" | "finish";

export type EngineEntity = {
  id: string;
  name: string;
  kind: EngineEntityKind;
  x: number; y: number; z: number;
  width: number; height: number; depth: number;
  rotationX: number; rotationY: number; rotationZ: number;
  color: string;
  visible: boolean;
  locked: boolean;
  layer: number;
  tags: string[];
  parentId: string | null;
  mesh?: EngineMeshShape;
  material?: EngineMaterial;
  light?: EngineLightConfig;
  physics: {
    enabled: boolean;
    body: "static" | "dynamic" | "kinematic";
    mass: number;
    friction: number;
    restitution: number;
    isTrigger: boolean;
  };
  behavior: {
    role: EngineBehaviorRole;
    speed: number;
    patrolDistance: number;
    detectionRadius?: number;
    hearingRadius?: number;
    attackRange?: number;
    damage?: number;
    health?: number;
    maxHealth?: number;
    searchDuration?: number;
    aiState?: "idle" | "patrol" | "investigate" | "chase" | "attack";
  };
  script: string;
  assetUrl: string | null;
};

export type EngineLevel = {
  id: string;
  name: string;
  description: string;
  entityIds: string[];
  background: string;
  fogColor?: string;
  fogDensity?: number;
  ambientIntensity?: number;
  mood?: string;
};

export type EngineAsset = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl?: string;
  category: "image" | "audio" | "model" | "video" | "other";
};

export type EngineScript = {
  id: string;
  name: string;
  language: "aurevant" | "javascript";
  source: string;
  enabled: boolean;
};

export type EngineAgentStep = {
  label: string;
  detail: string;
  status: "done" | "skipped" | "error";
};

export type EngineProject = {
  format: "aurevant-project";
  formatVersion: 3 | 4;
  engine: "AUREVANT Engine";
  title: string;
  genre: EngineGenre;
  dimension: EngineDimension;
  target: EngineTarget;
  createdAt: string;
  updatedAt: string;
  description: string;
  settings: {
    width: number; height: number; background: string; gravity: number;
    cameraMode: EngineDimension; quality: EngineQuality; pixelRatio: number;
    fixedTimeStep: number; maxFrameRate: number; showGrid: boolean;
    ambientLight: number; fieldOfView: number;
    fogColor?: string; fogDensity?: number; exposure?: number; shadows?: boolean;
  };
  systems: {
    physics: boolean; audio: boolean; animation: boolean; ai: boolean;
    multiplayer: boolean; saveSystem: boolean; particles: boolean;
    ui: boolean; input: boolean; navigation: boolean; scripting: boolean;
  };
  entities: EngineEntity[];
  levels: EngineLevel[];
  activeLevelId: string;
  assets: EngineAsset[];
  scripts: EngineScript[];
  inputMap: Record<string, string[]>;
  milestones: string[];
};

export type EngineChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  status?: "done" | "error";
  steps?: EngineAgentStep[];
};