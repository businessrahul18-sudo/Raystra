import type {
  EngineAsset,
  EngineDimension,
  EngineEntity,
  EngineEntityKind,
  EngineGenre,
  EngineLevel,
  EngineMaterial,
  EngineMeshShape,
  EngineProject,
  EngineScript
} from "./types";

export const genres: EngineGenre[] = [
  "Horror", "Racing", "RPG", "Action", "Adventure", "Strategy",
  "Simulation", "Sports", "Platformer", "Puzzle", "Shooter",
  "Survival", "Sandbox", "Multiplayer", "Fighting", "Stealth",
  "Open World", "Tower Defense", "Rhythm", "Educational"
];

export const entityKinds: EngineEntityKind[] = [
  "player", "platform", "enemy", "goal", "npc", "vehicle",
  "building", "prop", "light", "camera", "trigger", "spawn",
  "terrain", "water", "weapon", "collectible", "projectile",
  "decoration", "sound", "volume", "waypoint", "ui"
];

const STABLE_TIME = "2026-11-29T00:00:00.000Z";

const colors: Record<EngineEntityKind, string> = {
  player: "#56b4e9", platform: "#4c566a", enemy: "#e05a6d", goal: "#9b87f5",
  npc: "#4ecdc4", vehicle: "#e89f43", building: "#55647c", prop: "#8b8378",
  light: "#ffe29a", camera: "#7ca2d6", trigger: "#b983ff", spawn: "#67c587",
  terrain: "#485e46", water: "#2b7da8", weapon: "#c4cbd6", collectible: "#f2cc59",
  projectile: "#ff8c5a", decoration: "#5c7a62", sound: "#62b5cc", volume: "#8f7ac7",
  waypoint: "#7cc285", ui: "#d4d9e4"
};

let generatedIdCounter = 0;

export function createRuntimeId(prefix = "entity"): string {
  generatedIdCounter += 1;
  const uuid =
    typeof globalThis.crypto !== "undefined" && "randomUUID" in globalThis.crypto
      ? globalThis.crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}-${generatedIdCounter.toString(36)}`;
  return `${prefix}-${uuid}`;
}

export function defaultMeshForKind(kind: EngineEntityKind): EngineMeshShape {
  if (kind === "player" || kind === "enemy" || kind === "npc") return "capsule";
  if (kind === "light" || kind === "spawn" || kind === "waypoint" || kind === "projectile") return "sphere";
  if (kind === "goal" || kind === "collectible") return "torus";
  if (kind === "water") return "plane";
  if (kind === "decoration") return "cone";
  return "box";
}

export function defaultMaterialForKind(kind: EngineEntityKind, color: string): EngineMaterial {
  if (kind === "light" || kind === "goal" || kind === "collectible" || kind === "projectile") {
    return { roughness: 0.25, metalness: 0.1, emissive: color, emissiveIntensity: 1.4, opacity: 1 };
  }
  if (kind === "water") {
    return { roughness: 0.12, metalness: 0.35, emissive: "#0c2e42", emissiveIntensity: 0.2, opacity: 0.78 };
  }
  if (kind === "vehicle" || kind === "weapon") {
    return { roughness: 0.3, metalness: 0.72, emissive: "#000000", emissiveIntensity: 0, opacity: 1 };
  }
  if (kind === "trigger" || kind === "volume") {
    return { roughness: 0.6, metalness: 0, emissive: color, emissiveIntensity: 0.3, opacity: 0.22, wireframe: true };
  }
  return { roughness: 0.78, metalness: 0.08, emissive: "#000000", emissiveIntensity: 0, opacity: 1 };
}

export function createEntity(
  kind: EngineEntityKind,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  z = 0,
  id = `${kind}-starter`,
  overrides: Partial<EngineEntity> = {}
): EngineEntity {
  const color = overrides.color ?? colors[kind];
  const depth = overrides.depth ?? (kind === "platform" || kind === "terrain" ? 260 : Math.max(24, Math.round(width * 0.6)));
  const base: EngineEntity = {
    id,
    kind,
    name,
    x,
    y,
    z,
    width,
    height,
    depth,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    color,
    visible: true,
    locked: false,
    layer: 0,
    tags: [],
    parentId: null,
    mesh: overrides.mesh ?? defaultMeshForKind(kind),
    material: overrides.material ?? defaultMaterialForKind(kind, color),
    light:
      overrides.light ??
      (kind === "light"
        ? { type: "point", intensity: 2.2, distance: 26, castShadow: true, flicker: false }
        : undefined),
    physics: {
      enabled: ["player", "enemy", "platform", "vehicle", "terrain", "building"].includes(kind),
      body: kind === "player" || kind === "enemy" || kind === "vehicle" ? "dynamic" : "static",
      mass: kind === "vehicle" ? 12 : 1,
      friction: 0.7,
      restitution: 0,
      isTrigger: kind === "trigger" || kind === "goal" || kind === "collectible"
    },
    behavior: {
      role: kind === "player" ? "player" : kind === "enemy" ? "patrol" : kind === "goal" ? "finish" : kind === "collectible" ? "collect" : "none",
      speed: kind === "enemy" ? 95 : kind === "vehicle" ? 260 : 190,
      patrolDistance: 140,
      detectionRadius: kind === "enemy" ? 200 : undefined,
      hearingRadius: kind === "enemy" ? 240 : undefined,
      attackRange: kind === "enemy" ? 46 : undefined,
      damage: kind === "enemy" ? 20 : undefined,
      health: kind === "player" || kind === "enemy" ? 100 : undefined,
      maxHealth: kind === "player" || kind === "enemy" ? 100 : undefined,
      searchDuration: kind === "enemy" ? 6 : undefined,
      aiState: kind === "enemy" ? "patrol" : undefined
    },
    script: "",
    assetUrl: null
  };

  return {
    ...base,
    ...overrides,
    physics: { ...base.physics, ...(overrides.physics ?? {}) },
    behavior: { ...base.behavior, ...(overrides.behavior ?? {}) },
    material: { ...(base.material as EngineMaterial), ...(overrides.material ?? {}) }
  };
}

function baseEntities(): EngineEntity[] {
  return [
    createEntity("player", "Player", 90, 290, 36, 52, 0, "starter-player"),
    createEntity("platform", "Ground Floor", 0, 390, 900, 50, 0, "starter-ground", { depth: 320, color: "#3d4659" }),
    createEntity("platform", "Elevated Deck", 310, 310, 170, 22, -20, "starter-ledge", { depth: 110, color: "#55627c" }),
    createEntity("enemy", "Patrol Sentinel", 560, 342, 36, 48, 0, "starter-enemy"),
    createEntity("collectible", "Energy Core", 380, 265, 24, 24, -20, "starter-core"),
    createEntity("light", "Key Light", 420, 120, 22, 22, 40, "starter-light"),
    createEntity("goal", "Portal Exit", 815, 316, 40, 72, 0, "starter-goal"),
    createEntity("camera", "Main Camera", 0, 0, 80, 60, 120, "starter-camera")
  ];
}

export function createStarterProject(
  title = "Untitled RAYSTRA Project",
  genre: EngineGenre = "Platformer",
  dimension: EngineDimension = "3D"
): EngineProject {
  const entities = baseEntities();
  const level: EngineLevel = {
    id: "level-1",
    name: "Level 1",
    description: "Main playable level",
    entityIds: entities.map((e) => e.id),
    background: "#0f1420",
    fogColor: "#0f1420",
    fogDensity: 0.012,
    ambientIntensity: 0.45,
    mood: "clean-studio"
  };

  return {
    format: "raystra-project",
    formatVersion: 4,
    engine: "RAYSTRA Engine",
    title,
    genre,
    dimension,
    target: "web",
    createdAt: STABLE_TIME,
    updatedAt: STABLE_TIME,
    description: `${genre} ${dimension} game project. Describe the world, mechanics, enemies, lighting, or levels in chat to evolve this project.`,
    settings: {
      width: 900,
      height: 450,
      background: "#0f1420",
      gravity: 1100,
      cameraMode: dimension,
      quality: "balanced",
      pixelRatio: 1,
      fixedTimeStep: 1 / 60,
      maxFrameRate: 60,
      showGrid: true,
      ambientLight: 0.42,
      fieldOfView: 58,
      fogColor: "#0f1420",
      fogDensity: 0.012,
      exposure: 1.05,
      shadows: true
    },
    systems: {
      physics: true, audio: true, animation: true, ai: true,
      multiplayer: genre === "Multiplayer", saveSystem: true, particles: true,
      ui: true, input: true, navigation: true, scripting: true
    },
    entities,
    levels: [level],
    activeLevelId: level.id,
    assets: [],
    scripts: [],
    inputMap: {
      move_left: ["A", "ArrowLeft"],
      move_right: ["D", "ArrowRight"],
      move_forward: ["W", "ArrowUp"],
      move_back: ["S", "ArrowDown"],
      jump: ["Space"],
      interact: ["E"],
      attack: ["J", "Mouse0"],
      flashlight: ["F"],
      pause: ["Escape"]
    },
    milestones: [
      "Core gameplay loop & controls",
      "3D/2D environment & lighting",
      "Enemy AI & interactive systems",
      "Custom assets, animation & spatial audio",
      "Playtesting, profiling & export"
    ]
  };
}

export function inferGenre(prompt: string): EngineGenre {
  const s = prompt.toLowerCase();
  const patterns: Array<[RegExp, EngineGenre]> = [
    [/horror|haunted|scary|zombie|ghost|supernatural|hospital|monster|survival horror|stalker/, "Horror"],
    [/racing|race car|driving|drift|kart|supercar|track/, "Racing"],
    [/rpg|role.?play|quest|fantasy|level up|dungeon/, "RPG"],
    [/strategy|city.?builder|tactics|war game/, "Strategy"],
    [/football|soccer|cricket|basketball|sports/, "Sports"],
    [/shooter|fps|first.?person shooter|gun game|sniper/, "Shooter"],
    [/survival|crafting|hunger|resources/, "Survival"],
    [/multiplayer|online|co.?op|coop/, "Multiplayer"],
    [/puzzle|logic|escape room|riddle/, "Puzzle"],
    [/platformer|jump.?and.?run/, "Platformer"],
    [/stealth|sneak|infiltrat/, "Stealth"],
    [/fighting|fighter|combat arena/, "Fighting"],
    [/tower defense|tower.?defence/, "Tower Defense"],
    [/open.?world|sandbox/, "Open World"],
    [/simulation|simulator|tycoon|management/, "Simulation"]
  ];
  return patterns.find(([re]) => re.test(s))?.[1] ?? "Adventure";
}

export function inferDimension(prompt: string): EngineDimension {
  if (/\b2d\b|side.?scroller|pixel.?art|top.?down 2d/i.test(prompt)) return "2D";
  if (/\b3d\b|three.?dimensional|third.?person|first.?person|realistic|cinematic|open.?world|hospital|horror|racing/i.test(prompt)) {
    return "3D";
  }
  return "2D";
}

function buildHorrorScripts(hasInventory: boolean, hasPuzzles: boolean): EngineScript[] {
  const scripts: EngineScript[] = [
    {
      id: "script-stalker-ai",
      name: "SupernaturalStalkerAI.js",
      language: "javascript",
      enabled: true,
      source: [
        "// RAYSTRA Engine v4 â€” Hearing + Vision Enemy State Machine",
        "export const StalkerStateMachine = {",
        "  states: ['patrol', 'investigate', 'chase', 'attack'],",
        "  detectionRadius: 210,",
        "  hearingRadius: 280,",
        "  attackRange: 48,",
        "  searchDurationSec: 6.5,",
        "  onFootstepNoise(monster, noisePos, loudness) {",
        "    if (loudness * 100 >= monster.distanceTo(noisePos)) {",
        "      monster.state = 'investigate';",
        "      monster.lastKnownTarget = noisePos;",
        "    }",
        "  },",
        "  onPlayerSpotted(monster, player) {",
        "    monster.state = 'chase';",
        "    monster.targetId = player.id;",
        "  }",
        "};"
      ].join("\n")
    }
  ];

  if (hasInventory) {
    scripts.push({
      id: "script-inventory",
      name: "SurvivalInventorySystem.js",
      language: "javascript",
      enabled: true,
      source: [
        "// RAYSTRA Engine v4 â€” Survival Inventory & Keycard System",
        "export class SurvivalInventory {",
        "  constructor(maxSlots = 8) { this.maxSlots = maxSlots; this.items = []; }",
        "  add(itemId, label) { if (this.items.length < this.maxSlots) this.items.push({ itemId, label }); }",
        "  has(itemId) { return this.items.some((i) => i.itemId === itemId); }",
        "}"
      ].join("\n")
    });
  }

  if (hasPuzzles) {
    scripts.push({
      id: "script-puzzles",
      name: "FuseBoxEscapePuzzle.js",
      language: "javascript",
      enabled: true,
      source: [
        "// RAYSTRA Engine v4 â€” Multi-Fuse Power Restoration Puzzle",
        "export const PowerPuzzle = {",
        "  requiredFuses: 2,",
        "  installedFuses: 0,",
        "  installFuse() { this.installedFuses += 1; return this.installedFuses >= this.requiredFuses; }",
        "};"
      ].join("\n")
    });
  }

  return scripts;
}

export function generateFromPrompt(
  prompt: string,
  genre = inferGenre(prompt),
  dimension = inferDimension(prompt)
): EngineProject {
  const cleanTitle = prompt.trim().replace(/\s+/g, " ").slice(0, 64) || `New ${genre} Game`;
  const p = createStarterProject(cleanTitle, genre, dimension);
  p.description = prompt.trim();
  const low = prompt.toLowerCase();

  const mythicRescue =
    /ramayana|ramayan/.test(low) ||
    (/jungle|forest/.test(low) && /kidnap|abduct|taken away/.test(low) && /demon|rakshas|rakshasa/.test(low));

  if (mythicRescue) {
    p.title = /ramayana|ramayan/.test(low) ? "Ramayana Â· The Forest Rescue" : "The Forest Rescue";
    p.genre = "Adventure";
    p.settings.background = "#0d1c15";
    p.settings.fogColor = "#0d1c15";
    p.settings.fogDensity = 0.018;
    p.settings.ambientLight = 0.34;
    p.entities = [
      createEntity("terrain", "Forest Floor", 0, 390, 900, 60, 0, "story-ground", { depth: 420, color: "#2d4732" }),
      createEntity("player", "First Hero", 95, 338, 36, 52, 20, "story-hero-one", { color: "#e8b962" }),
      createEntity("npc", "Second Hero", 160, 338, 34, 50, -25, "story-hero-two", { color: "#5cb8a8", behavior: { role: "guard", speed: 150, patrolDistance: 80 } }),
      createEntity("npc", "Kidnapped Companion", 680, 338, 34, 50, 0, "story-companion", { color: "#f0a6ca" }),
      createEntity("enemy", "Demon Antagonist", 765, 326, 48, 64, -10, "story-demon", { color: "#c93b4b", behavior: { role: "chase", speed: 120, patrolDistance: 160, detectionRadius: 240, hearingRadius: 260, attackRange: 54, damage: 30, health: 200, maxHealth: 200, aiState: "patrol" } }),
      createEntity("building", "Ancient Forest Shrine", 410, 240, 110, 150, -90, "story-shrine", { depth: 110, color: "#6c6358" }),
      createEntity("decoration", "Banyan Tree West", 230, 230, 64, 160, -110, "story-tree-1", { color: "#2f6b43" }),
      createEntity("decoration", "Banyan Tree East", 590, 220, 72, 170, -120, "story-tree-2", { color: "#295c3a" }),
      createEntity("water", "Forest Stream", 240, 386, 175, 10, 50, "story-stream", { depth: 180 }),
      createEntity("light", "Moonlight Shaft", 460, 95, 26, 26, 20, "story-moonlight", { color: "#c6dcff", light: { type: "point", intensity: 2.6, distance: 34, castShadow: true } }),
      createEntity("trigger", "Kidnapping Story Trigger", 600, 300, 80, 90, 0, "story-kidnap-trigger"),
      createEntity("weapon", "Sacred Bow", 130, 345, 32, 12, 20, "story-weapon"),
      createEntity("goal", "Rescue Objective", 830, 318, 36, 72, 0, "story-rescue-goal"),
      createEntity("camera", "Cinematic Follow Camera", 0, 0, 80, 60, 120, "story-camera")
    ];
    p.levels = [
      { id: "story-level-1", name: "Act 1 Â· Forest Sanctuary", description: "Explore the forest shrine with your companions.", entityIds: ["story-ground", "story-hero-one", "story-hero-two", "story-companion", "story-shrine", "story-tree-1", "story-tree-2", "story-stream", "story-moonlight", "story-camera"], background: "#0d1c15", fogColor: "#0d1c15", fogDensity: 0.018 },
      { id: "story-level-2", name: "Act 2 Â· The Ambush", description: "The demon intercepts the group and triggers the pursuit.", entityIds: ["story-ground", "story-hero-one", "story-hero-two", "story-companion", "story-demon", "story-kidnap-trigger", "story-tree-1", "story-moonlight", "story-camera"], background: "#161221", fogColor: "#161221", fogDensity: 0.022 },
      { id: "story-level-3", name: "Act 3 Â· Demon Stronghold", description: "Defeat the antagonist and complete the rescue.", entityIds: ["story-ground", "story-hero-one", "story-hero-two", "story-demon", "story-weapon", "story-rescue-goal", "story-shrine", "story-camera"], background: "#211015", fogColor: "#211015", fogDensity: 0.024 }
    ];
    p.activeLevelId = "story-level-1";
    p.scripts = [
      {
        id: "script-story-progression",
        name: "StoryQuestManager.js",
        language: "javascript",
        enabled: true,
        source: "// Tracks Act 1 -> Act 2 Kidnapping Trigger -> Act 3 Rescue Objective\nexport const StoryState = { act: 1, companionRescued: false };\n"
      }
    ];
  } else if (genre === "Horror") {
    const isHospital = /hospital|asylum|ward|clinic/.test(low);
    const hasFriends = /friend|friends|three|3|coop|co-op|group/.test(low);
    const hasInventory = /inventory|item|key|flashlight|battery|fuse/.test(low);
    const hasPuzzles = /puzzle|key|fuse|generator|unlock|escape/.test(low);

    p.title = isHospital ? "Ward Zero Â· Abandoned Hospital" : cleanTitle;
    p.settings.background = "#090a10";
    p.settings.fogColor = "#0b0d14";
    p.settings.fogDensity = 0.032;
    p.settings.ambientLight = 0.16;
    p.settings.exposure = 0.95;

    const ents: EngineEntity[] = [
      createEntity("terrain", isHospital ? "Hospital Corridor Floor" : "Damp Ground Floor", 0, 392, 900, 48, 0, "horror-floor", { depth: 360, color: "#262a33" }),
      createEntity("building", isHospital ? "North Ward Wall" : "Ruined North Wall", 40, 150, 820, 242, -155, "horror-wall-north", { depth: 24, color: "#323842" }),
      createEntity("building", isHospital ? "West Examination Wing" : "West Pillar Structure", 170, 210, 95, 182, -55, "horror-wing-w", { depth: 90, color: "#3a404d" }),
      createEntity("building", isHospital ? "East Surgery Wing" : "East Ruin Wall", 520, 210, 95, 182, -55, "horror-wing-e", { depth: 90, color: "#3a404d" }),
      createEntity("player", "Lead Survivor", 90, 340, 34, 52, 20, "horror-player", { color: "#68b5e8", tags: ["survivor", "flashlight"] }),
      createEntity("light", "Flickering Emergency Beacon", 310, 150, 22, 22, 0, "horror-light-red", {
        color: "#ff4d5a",
        light: { type: "point", intensity: 2.8, distance: 24, castShadow: true, flicker: true }
      }),
      createEntity("light", "Cold Hallway Fluorescent", 640, 150, 22, 22, 10, "horror-light-cold", {
        color: "#a8d4ff",
        light: { type: "point", intensity: 2.1, distance: 22, castShadow: true, flicker: true }
      }),
      createEntity("enemy", "Supernatural Stalker", 665, 334, 40, 58, 0, "horror-stalker", {
        color: "#b8293d",
        tags: ["monster", "sound-sensitive", "stalker"],
        behavior: {
          role: "chase",
          speed: 112,
          patrolDistance: 210,
          detectionRadius: 210,
          hearingRadius: 280,
          attackRange: 48,
          damage: 35,
          health: 150,
          maxHealth: 150,
          searchDuration: 6.5,
          aiState: "patrol"
        }
      }),
      createEntity("waypoint", "Patrol Node A", 450, 360, 18, 18, 25, "horror-wp-a"),
      createEntity("waypoint", "Patrol Node B", 720, 360, 18, 18, -35, "horror-wp-b"),
      createEntity("trigger", "Scare & Disappearance Trigger", 390, 312, 70, 80, 10, "horror-trigger"),
      createEntity("sound", "Distant Heartbeat & Echoes", 460, 220, 20, 20, 0, "horror-audio"),
      createEntity("collectible", hasPuzzles ? "Generator Fuse" : "Master Keycard", 340, 355, 24, 24, 30, "horror-item-1", { color: "#f5c451", tags: ["inventory", "puzzle"] }),
      createEntity("collectible", "Tactical Flashlight Battery", 575, 355, 24, 24, 45, "horror-item-2", { color: "#6ef0c8", tags: ["inventory"] }),
      createEntity("goal", "Emergency Escape Door", 830, 314, 38, 78, 10, "horror-exit", { color: "#5ef2a5" }),
      createEntity("camera", "First-Person Horror Camera", 0, 0, 80, 60, 120, "horror-camera")
    ];

    if (hasFriends) {
      ents.splice(
        5,
        0,
        createEntity("npc", "Companion Â· Alex", 150, 340, 34, 52, 48, "horror-friend-1", { color: "#6fd6c4", behavior: { role: "guard", speed: 145, patrolDistance: 60 } }),
        createEntity("npc", "Missing Friend Â· Maya", 480, 340, 34, 52, -20, "horror-friend-2", { color: "#d49cff", tags: ["missing-story-npc"] })
      );
    }

    p.entities = ents;
    const allIds = ents.map((e) => e.id);
    p.levels = [
      { id: "horror-lvl-1", name: "Level 1 Â· Reception & Corridor", description: "Three friends enter, power fails, and one vanishes into the east wing.", entityIds: allIds, background: "#090a10", fogColor: "#0b0d14", fogDensity: 0.032, ambientIntensity: 0.16, mood: "horror-dark" },
      { id: "horror-lvl-2", name: "Level 2 Â· Basement Morgue Puzzle", description: "Restore generator fuses silently while evading the sound-sensitive creature.", entityIds: allIds.filter((id) => id !== "horror-friend-2"), background: "#07080d", fogColor: "#0a0c12", fogDensity: 0.038, ambientIntensity: 0.12, mood: "horror-basement" },
      { id: "horror-lvl-3", name: "Level 3 Â· Final Escape", description: "Sprint through flickering corridors to unlock the emergency exit.", entityIds: allIds.filter((id) => id !== "horror-friend-2"), background: "#12090d", fogColor: "#160a0f", fogDensity: 0.035, ambientIntensity: 0.18, mood: "horror-escape" }
    ];
    p.activeLevelId = "horror-lvl-1";
    p.scripts = buildHorrorScripts(hasInventory || true, hasPuzzles || true);
    p.milestones = [
      "Hospital 3D corridor, fog & flickering emergency lighting",
      "Survivor movement, flashlight & footsteps noise emitter",
      "Sound-sensitive Stalker AI (Patrol â†’ Investigate â†’ Chase â†’ Attack)",
      "Inventory, fuse puzzles & multi-level escape sequence",
      "Spatial horror audio & performance optimization"
    ];
  } else if (genre === "Racing") {
    p.settings.background = "#101726";
    p.settings.fogColor = "#131c30";
    p.settings.fogDensity = 0.009;
    p.settings.ambientLight = 0.55;
    p.entities = [
      createEntity("terrain", "Asphalt Circuit", 0, 392, 900, 48, 0, "race-track", { depth: 360, color: "#2d333d" }),
      createEntity("platform", "North Guard Barrier", 0, 360, 900, 32, -160, "race-barrier-n", { depth: 20, color: "#c9404b" }),
      createEntity("platform", "South Guard Barrier", 0, 360, 900, 32, 160, "race-barrier-s", { depth: 20, color: "#d8dee9" }),
      createEntity("vehicle", "Player Hypercar", 110, 354, 78, 34, 35, "race-player", { color: "#f0a43a", behavior: { role: "player", speed: 320, patrolDistance: 0 } }),
      createEntity("vehicle", "AI Rival GT", 470, 354, 78, 34, -35, "race-rival-1", { color: "#4aa8f0", behavior: { role: "patrol", speed: 240, patrolDistance: 260 } }),
      createEntity("building", "Grandstand", 340, 240, 260, 152, -230, "race-grandstand", { depth: 80, color: "#46556e" }),
      createEntity("light", "Track Floodlight W", 240, 130, 24, 24, -120, "race-light-1", { color: "#fff2cc", light: { type: "point", intensity: 3.0, distance: 36, castShadow: true } }),
      createEntity("light", "Track Floodlight E", 660, 130, 24, 24, -120, "race-light-2", { color: "#fff2cc", light: { type: "point", intensity: 3.0, distance: 36, castShadow: true } }),
      createEntity("goal", "Finish Arch", 830, 290, 26, 102, 0, "race-finish", { depth: 260, color: "#72f5a8" }),
      createEntity("camera", "Chase Camera", 0, 0, 80, 60, 140, "race-camera")
    ];
    p.levels[0].entityIds = p.entities.map((e) => e.id);
    p.levels[0].background = p.settings.background;
    p.scripts = [
      {
        id: "script-vehicle-physics",
        name: "ArcadeVehicleController.js",
        language: "javascript",
        enabled: true,
        source: "// Acceleration, drift traction & checkpoint lap timer\nexport const VehicleConfig = { topSpeed: 320, acceleration: 210, driftGrip: 0.86 };\n"
      }
    ];
  } else if (["RPG", "Adventure", "Open World", "Sandbox", "Survival"].includes(genre)) {
    p.settings.background = "#111b29";
    p.settings.fogColor = "#142030";
    p.settings.fogDensity = 0.011;
    p.entities = [
      createEntity("terrain", "Valley Terrain", 0, 392, 900, 52, 0, "adv-ground", { depth: 420, color: "#3d5942" }),
      createEntity("player", "Adventurer", 95, 340, 36, 52, 15, "adv-hero"),
      createEntity("building", "Citadel Outpost", 250, 232, 140, 160, -90, "adv-hall", { depth: 120, color: "#5e6c82" }),
      createEntity("npc", "Quest Keeper", 430, 340, 34, 52, 10, "adv-npc"),
      createEntity("enemy", "Shadow Guardian", 630, 336, 40, 56, -15, "adv-enemy", { behavior: { role: "patrol", speed: 105, patrolDistance: 150, detectionRadius: 190, hearingRadius: 200, attackRange: 48, damage: 22, health: 120, maxHealth: 120, aiState: "patrol" } }),
      createEntity("collectible", "Relic Chest", 735, 360, 28, 28, 30, "adv-chest"),
      createEntity("decoration", "Pine Grove", 150, 250, 56, 142, -130, "adv-tree-1", { color: "#2d6340" }),
      createEntity("water", "Crystal Pond", 520, 386, 150, 10, 95, "adv-water", { depth: 120 }),
      createEntity("light", "Sun / Lantern Light", 420, 100, 26, 26, 50, "adv-light", { color: "#ffe5a8", light: { type: "point", intensity: 2.8, distance: 38, castShadow: true } }),
      createEntity("goal", "Dungeon Portal", 830, 312, 38, 80, 0, "adv-goal"),
      createEntity("camera", "Third-Person Camera", 0, 0, 80, 60, 130, "adv-camera")
    ];
    p.levels[0].entityIds = p.entities.map((e) => e.id);
    p.levels[0].background = p.settings.background;
  } else if (["Strategy", "Simulation", "Sports", "Tower Defense"].includes(genre)) {
    p.entities = [
      createEntity("terrain", "Arena / Sector Ground", 0, 392, 900, 48, 0, "strat-ground", { depth: 420, color: "#3b5245" }),
      createEntity("building", "Command HQ", 160, 240, 150, 152, -40, "strat-base", { depth: 120, color: "#506580" }),
      createEntity("spawn", "Unit Spawn Pad", 390, 360, 42, 32, 20, "strat-spawn"),
      createEntity("npc", "Squad Unit", 510, 342, 34, 50, 10, "strat-unit"),
      createEntity("enemy", "Raider Wave", 710, 342, 36, 50, 0, "strat-enemy"),
      createEntity("light", "Overhead Stadium Light", 450, 100, 24, 24, 40, "strat-light"),
      createEntity("trigger", "Capture Zone", 600, 310, 90, 82, 0, "strat-objective"),
      createEntity("camera", "Tactical Camera", 0, 0, 80, 60, 160, "strat-camera")
    ];
    p.levels[0].entityIds = p.entities.map((e) => e.id);
    p.levels[0].background = p.settings.background;
  }

  if (/multiplayer|online|co.?op|coop/.test(low)) p.systems.multiplayer = true;
  p.settings.cameraMode = dimension;
  return p;
}

export function migrateProject(value: unknown): EngineProject | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, any>;
  if (raw.format !== "raystra-project" || raw.engine !== "RAYSTRA Engine" || !Array.isArray(raw.entities)) return null;
  if (![1, 2, 3, 4].includes(Number(raw.formatVersion))) return null;

  const base = createStarterProject(typeof raw.title === "string" ? raw.title : "Imported RAYSTRA Project");
  const entities: EngineEntity[] = raw.entities
    .map((e: any, i: number) => {
      if (!e || typeof e !== "object") return null;
      const kind = entityKinds.includes(e.kind) ? (e.kind as EngineEntityKind) : "prop";
      const fallback = createEntity(
        kind,
        String(e.name ?? `Object ${i + 1}`),
        Number(e.x) || 0,
        Number(e.y) || 0,
        Math.max(1, Number(e.width) || 40),
        Math.max(1, Number(e.height) || 40),
        Number(e.z) || 0,
        typeof e.id === "string" ? e.id : `migrated-${i}`
      );
      const color = /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : fallback.color;
      return {
        ...fallback,
        ...e,
        id: String(e.id ?? fallback.id),
        kind,
        name: String(e.name ?? fallback.name),
        x: Number.isFinite(e.x) ? e.x : 0,
        y: Number.isFinite(e.y) ? e.y : 0,
        z: Number.isFinite(e.z) ? e.z : 0,
        width: Math.max(1, Number(e.width) || 40),
        height: Math.max(1, Number(e.height) || 40),
        depth: Math.max(1, Number(e.depth) || fallback.depth),
        rotationX: Number(e.rotationX) || 0,
        rotationY: Number(e.rotationY) || 0,
        rotationZ: Number(e.rotationZ) || 0,
        color,
        mesh: e.mesh ?? fallback.mesh,
        material: { ...(fallback.material as EngineMaterial), ...(e.material && typeof e.material === "object" ? e.material : {}) },
        light: e.light && typeof e.light === "object" ? { ...(fallback.light ?? { type: "point", intensity: 2, distance: 25, castShadow: true }), ...e.light } : fallback.light,
        visible: e.visible !== false,
        locked: e.locked === true,
        layer: Number(e.layer) || 0,
        tags: Array.isArray(e.tags) ? e.tags.filter((x: unknown) => typeof x === "string").slice(0, 32) : [],
        parentId: typeof e.parentId === "string" ? e.parentId : null,
        physics: { ...fallback.physics, ...(e.physics && typeof e.physics === "object" ? e.physics : {}) },
        behavior: { ...fallback.behavior, ...(e.behavior && typeof e.behavior === "object" ? e.behavior : {}) },
        script: typeof e.script === "string" ? e.script.slice(0, 100000) : "",
        assetUrl: typeof e.assetUrl === "string" ? e.assetUrl : null
      };
    })
    .filter(Boolean) as EngineEntity[];

  const settings = { ...base.settings, ...(raw.settings && typeof raw.settings === "object" ? raw.settings : {}) };
  const levels: EngineLevel[] =
    Array.isArray(raw.levels) && raw.levels.length
      ? raw.levels.map((l: any, i: number) => ({
          id: String(l.id ?? `level-${i + 1}`),
          name: String(l.name ?? `Level ${i + 1}`),
          description: String(l.description ?? ""),
          entityIds: Array.isArray(l.entityIds) ? l.entityIds.filter((id: unknown) => entities.some((e) => e.id === id)) : entities.map((e) => e.id),
          background: /^#[0-9a-f]{6}$/i.test(l.background) ? l.background : settings.background,
          fogColor: /^#[0-9a-f]{6}$/i.test(l.fogColor) ? l.fogColor : settings.fogColor ?? settings.background,
          fogDensity: Number.isFinite(l.fogDensity) ? clamp(Number(l.fogDensity), 0, 0.12) : settings.fogDensity ?? 0.014,
          ambientIntensity: Number.isFinite(l.ambientIntensity) ? clamp(Number(l.ambientIntensity), 0, 2) : settings.ambientLight,
          mood: typeof l.mood === "string" ? l.mood : undefined
        }))
      : base.levels.map((l) => ({ ...l, entityIds: entities.map((e) => e.id) }));

  return {
    ...base,
    ...raw,
    formatVersion: 4,
    title: String(raw.title ?? base.title).slice(0, 120),
    genre: genres.includes(raw.genre) ? raw.genre : base.genre,
    dimension: raw.dimension === "3D" ? "3D" : "2D",
    target: ["web", "desktop", "mobile"].includes(raw.target) ? raw.target : "web",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : base.createdAt,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : base.updatedAt,
    description: typeof raw.description === "string" ? raw.description.slice(0, 50000) : base.description,
    settings: {
      ...settings,
      width: clamp(Number(settings.width) || 900, 160, 8192),
      height: clamp(Number(settings.height) || 450, 120, 8192),
      gravity: clamp(Number(settings.gravity) || 1100, 0, 5000),
      background: /^#[0-9a-f]{6}$/i.test(settings.background) ? settings.background : "#0f1420",
      cameraMode: raw.dimension === "3D" ? "3D" : "2D",
      quality: ["performance", "balanced", "high", "ultra"].includes(settings.quality) ? settings.quality : "balanced",
      pixelRatio: clamp(Number(settings.pixelRatio) || 1, 0.5, 2),
      fixedTimeStep: clamp(Number(settings.fixedTimeStep) || 1 / 60, 1 / 240, 1 / 15),
      maxFrameRate: clamp(Number(settings.maxFrameRate) || 60, 15, 240),
      showGrid: settings.showGrid !== false,
      ambientLight: clamp(Number(settings.ambientLight) || 0.35, 0, 2),
      fieldOfView: clamp(Number(settings.fieldOfView) || 58, 20, 120),
      fogColor: /^#[0-9a-f]{6}$/i.test(settings.fogColor) ? settings.fogColor : settings.background,
      fogDensity: clamp(Number(settings.fogDensity ?? 0.014), 0, 0.12),
      exposure: clamp(Number(settings.exposure ?? 1.05), 0.3, 2.5),
      shadows: settings.shadows !== false
    },
    systems: { ...base.systems, ...(raw.systems && typeof raw.systems === "object" ? raw.systems : {}) },
    entities,
    levels,
    activeLevelId: levels.some((l) => l.id === raw.activeLevelId) ? raw.activeLevelId : levels[0]?.id ?? "level-1",
    assets: Array.isArray(raw.assets) ? (raw.assets.filter((a: any) => a && typeof a.name === "string").slice(0, 500) as EngineAsset[]) : [],
    scripts: Array.isArray(raw.scripts) ? raw.scripts.filter((s: any) => s && typeof s.name === "string" && typeof s.source === "string").slice(0, 500) : [],
    inputMap: raw.inputMap && typeof raw.inputMap === "object" ? raw.inputMap : base.inputMap,
    milestones: Array.isArray(raw.milestones) ? raw.milestones.filter((m: unknown) => typeof m === "string").slice(0, 100) : base.milestones
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function validateProject(value: unknown): value is EngineProject {
  const p = migrateProject(value);
  return (
    !!p &&
    p.entities.length <= 10000 &&
    p.entities.every(
      (e) =>
        Number.isFinite(e.x) &&
        Number.isFinite(e.y) &&
        Number.isFinite(e.z) &&
        Number.isFinite(e.width) &&
        Number.isFinite(e.height) &&
        Number.isFinite(e.depth)
    )
  );
}

export function downloadProject(project: EngineProject): void {
  const payload = { ...project, updatedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFileName(project.title)}.raystra.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function safeFileName(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 64) || "raystra-game";
}