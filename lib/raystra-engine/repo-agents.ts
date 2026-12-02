export interface GameDevRepoAgent {
  id: string;
  repo: string;
  agentName: string;
  stage: "planning" | "world-assets" | "simulation-ai" | "rendering-vfx" | "engine-qa";
  job: string;
  keywords: string[];
}

export const GAME_DEV_REPO_AGENTS: GameDevRepoAgent[] = [
  {
    id: "awesome-gamedev-skills",
    repo: "gamedev-skills/awesome-gamedev-agent-skills",
    agentName: "Multi-Engine Skill Router Agent",
    stage: "planning",
    job: "Routes tasks across 79 game-dev skills for Godot, Unity, Unreal, Roblox, Three.js, Phaser, and Raystra Engine.",
    keywords: ["game", "level", "quest", "puzzle", "story", "mode", "gameplay", "three.js", "phaser", "roblox"]
  },
  {
    id: "scenario-skills",
    repo: "Scenario Skills",
    agentName: "Scenario & Mission Design Agent",
    stage: "planning",
    job: "Structures gameplay loops, win/loss states, horror/combat pacing, and interactive objective sequences.",
    keywords: ["scenario", "mission", "objective", "escape", "survival", "puzzle", "quest", "story"]
  },
  {
    id: "gamefactory-3a",
    repo: "OpenDCAI/GameFactory-3A",
    agentName: "3A Asset & World Synthesis Agent",
    stage: "world-assets",
    job: "Synthesizes 3D characters, monsters, props, environments, motion clips, and UI/gameplay assets.",
    keywords: ["character", "monster", "creature", "hospital", "horror", "hero", "prop", "world", "3d"]
  },
  {
    id: "fastnoise2",
    repo: "Auburn/FastNoise2",
    agentName: "Procedural Noise & Biome Agent",
    stage: "world-assets",
    job: "Generates SIMD modular noise graphs for procedural heightmaps, caves, biomes, and world scatter.",
    keywords: ["procedural", "biome", "cave", "map", "terrain", "open world", "forest", "random"]
  },
  {
    id: "terrain3d",
    repo: "Terrain3D",
    agentName: "Landscape & Terrain Sculpt Agent",
    stage: "world-assets",
    job: "Builds editable outdoor terrains, elevation zones, racing circuits, and landmarks.",
    keywords: ["terrain", "circuit", "racing", "track", "forest", "mountain", "landscape", "outdoor"]
  },
  {
    id: "unity-voxel-tools",
    repo: "UnityVoxelTools",
    agentName: "Voxel & Destructible World Agent",
    stage: "world-assets",
    job: "Builds marching-cubes voxel terrain, destructible cover, and modular block chunks.",
    keywords: ["voxel", "destructible", "block", "cubes", "build", "sandbox", "dig"]
  },
  {
    id: "material-maker",
    repo: "Material Maker",
    agentName: "Procedural PBR & Material Agent",
    stage: "world-assets",
    job: "Creates procedural PBR textures (albedo, normal, roughness, AO) and material graphs.",
    keywords: ["material", "texture", "pbr", "asphalt", "metal", "stone", "shader", "neon", "lighting"]
  },
  {
    id: "assimp-gltf",
    repo: "assimp/assimp (glTF Interchange)",
    agentName: "3D Model & glTF Interchange Agent",
    stage: "world-assets",
    job: "Normalizes imported 3D meshes, rigs, transforms, and materials into clean runtime assets.",
    keywords: ["model", "import", "gltf", "mesh", "asset", "3d"]
  },
  {
    id: "jolt-physics",
    repo: "jrouwe/JoltPhysics",
    agentName: "Multi-Threaded 3D Physics Agent",
    stage: "simulation-ai",
    job: "Configures rigid bodies, collisions, vehicle handling, ragdolls, and responsive jump/gravity physics.",
    keywords: ["physics", "car", "vehicle", "racing", "jump", "platformer", "collision", "gravity", "ragdoll"]
  },
  {
    id: "recast-nav",
    repo: "recastnavigation/recastnavigation",
    agentName: "AI Pathfinding & NavMesh Agent",
    stage: "simulation-ai",
    job: "Generates NavMesh surfaces, obstacle avoidance, patrol routes, and smart enemy chase/hearing AI.",
    keywords: ["ai", "enemy", "patrol", "chase", "monster", "creature", "navigation", "pathfinding", "hearing"]
  },
  {
    id: "ozz-animation",
    repo: "Ozz-Animation",
    agentName: "Skeletal Animation Runtime Agent",
    stage: "rendering-vfx",
    job: "Optimizes lightweight skeletal animation evaluation, locomotion blending, and character poses.",
    keywords: ["animation", "character", "hero", "enemy", "run", "walk", "pose", "combat", "skeleton"]
  },
  {
    id: "effekseer",
    repo: "Effekseer",
    agentName: "Real-Time Particle VFX Agent",
    stage: "rendering-vfx",
    job: "Designs explosions, sparks, portals, neon trails, fog, and real-time particle effects.",
    keywords: ["vfx", "particle", "effect", "lighting", "portal", "neon", "glow", "explosion", "horror", "fire"]
  },
  {
    id: "meshoptimizer",
    repo: "zeux/meshoptimizer",
    agentName: "GPU Mesh & LOD Optimization Agent",
    stage: "rendering-vfx",
    job: "Optimizes GPU vertex cache, overdraw reduction, and LOD decimation for smooth high-FPS scenes.",
    keywords: ["fps", "optimize", "lod", "mesh", "performance", "3d", "objects", "gpu"]
  },
  {
    id: "the-forge",
    repo: "The-Forge",
    agentName: "Cross-Platform Render Pipeline Agent",
    stage: "rendering-vfx",
    job: "Manages DX12/Vulkan/Metal/WebGL rendering architecture, shadows, lighting passes, and post-processing.",
    keywords: ["render", "lighting", "shadows", "graphics", "vulkan", "dx12", "metal", "3d", "dark", "moonlight"]
  },
  {
    id: "miniaudio",
    repo: "mackron/miniaudio",
    agentName: "Spatial Audio & SFX Agent",
    stage: "rendering-vfx",
    job: "Designs ambient soundscapes, spatial footsteps, horror cues, engine roars, and adaptive music layers.",
    keywords: ["sound", "audio", "music", "horror", "footsteps", "racing", "portal", "hearing"]
  },
  {
    id: "godot-engine",
    repo: "godotengine/godot + Godot AI (Godot-MCP)",
    agentName: "Godot 2D/3D & GDScript/C# Agent",
    stage: "engine-qa",
    job: "Builds cross-platform 2D/3D node trees, scenes, platformer mechanics, and GDScript/C# scripts.",
    keywords: ["godot", "2d", "3d", "platformer", "node", "gdscript"]
  },
  {
    id: "unity-mcp",
    repo: "IvanMurzak/Unity-MCP",
    agentName: "Unity Editor & C# Gameplay Agent",
    stage: "engine-qa",
    job: "Authors Unity C# scripts, prefabs, scene hierarchies, and EditMode/PlayMode test setups.",
    keywords: ["unity", "c#", "prefab", "scene", "script"]
  },
  {
    id: "unreal-mcp",
    repo: "IvanMurzak/Unreal-MCP",
    agentName: "Unreal C++ & Blueprint Agent",
    stage: "engine-qa",
    job: "Creates Unreal Engine C++ gameplay classes, Blueprints, and high-fidelity cinematic actor setups.",
    keywords: ["unreal", "ue5", "blueprint", "c++", "cinematic", "realistic"]
  },
  {
    id: "tracy-profiler",
    repo: "wolfpld/tracy",
    agentName: "Frame & Bottleneck Profiler Agent",
    stage: "engine-qa",
    job: "Audits entity counts, physics/AI tick budgets, and frame pacing to eliminate runtime stutters.",
    keywords: ["performance", "lag", "fps", "memory", "profiler", "debug", "optimize"]
  },
  {
    id: "playwright-qa",
    repo: "Playwright Headless Runtime QA",
    agentName: "Playable Runtime Smoke & QA Agent",
    stage: "engine-qa",
    job: "Validates player controls, spawn positions, camera framing, win conditions, and interactive loops.",
    keywords: ["test", "play", "build", "fix", "bug", "check", "verify"]
  }
];

export function selectGameDevAgents(prompt: string, maxAgents = 8): GameDevRepoAgent[] {
  const q = (prompt || "").toLowerCase();
  const scored = GAME_DEV_REPO_AGENTS.map((agent) => {
    let score = agent.stage === "planning" ? 2 : agent.stage === "engine-qa" ? 1 : 0;
    for (const kw of agent.keywords) {
      if (q.includes(kw)) score += 3;
    }
    return { agent, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxAgents).map((item) => item.agent);
}

export function buildGameDevAgentContext(prompt: string, maxAgents = 8) {
  const activeAgents = selectGameDevAgents(prompt, maxAgents);
  const systemDirective = [
    `ACTIVE RAYSTRA GAME-DEV AGENT PIPELINE (${activeAgents.length}/${GAME_DEV_REPO_AGENTS.length} repo specialists):`,
    ...activeAgents.map(
      (a, idx) => `${idx + 1}. [${a.stage.toUpperCase()}] ${a.agentName} (${a.repo}) -> ${a.job}`
    ),
    "Apply each active agent's specialty to produce concrete, playable scene objects, lighting, physics, AI pathfinding, spatial audio cues, and level polish."
  ].join("\n");

  return {
    totalRegisteredRepos: GAME_DEV_REPO_AGENTS.length,
    activeAgents,
    systemDirective
  };
}

export function buildRepoAgentOperations(
  prompt: string,
  genre: string,
  dimension: string
): Array<Record<string, unknown>> {
  const q = `${prompt} ${genre}`.toLowerCase();
  const isHorror = /horror|hospital|dark|stalker|survival|monster|ghost/.test(q);
  const isRacing = /racing|car|circuit|hypercar|vehicle|track/.test(q);
  const isNeon = /neon|sci-fi|cyber|portal|space|platformer/.test(q);

  const vfxColor = isHorror ? "#c92a42" : isRacing ? "#f59e0b" : isNeon ? "#38bdf8" : "#d8b467";
  const gravity = isRacing ? 1400 : isNeon ? 980 : 1100;

  return [
    { op: "set_system", system: "physics", enabled: true },
    { op: "set_system", system: "audio", enabled: true },
    { op: "set_system", system: "ai", enabled: true },
    { op: "set_system", system: "navigation", enabled: true },
    {
      op: "add_entity",
      kind: "light",
      name: "Effekseer VFX Key Light",
      x: 450,
      y: 120,
      z: 0,
      width: 24,
      height: 24,
      depth: 24,
      color: vfxColor,
      role: "none",
      lightFlicker: isHorror || isNeon
    },
    {
      op: "add_entity",
      kind: "sound",
      name: "Miniaudio Spatial Bed",
      x: 450,
      y: 356,
      z: -24,
      width: 20,
      height: 20,
      depth: 20,
      color: "#d4b26a",
      role: "none"
    },
    {
      op: "add_entity",
      kind: "waypoint",
      name: "Recast Nav Patrol Node",
      x: 640,
      y: 356,
      z: 10,
      width: 22,
      height: 22,
      depth: 22,
      color: "#34d399",
      role: "none"
    },
    {
      op: "upsert_script",
      name: "JoltPhysicsRig.js",
      source: [
        `// Assigned Agent: Multi-Threaded 3D Physics Agent (jrouwe/JoltPhysics)`,
        `export const joltConfig = {`,
        `  genre: ${JSON.stringify(genre)},`,
        `  dimension: ${JSON.stringify(dimension)},`,
        `  gravity: ${gravity},`,
        `  substeps: 2,`,
        `  linearDamping: ${isRacing ? 0.08 : 0.14},`,
        `  friction: ${isRacing ? 0.92 : 0.78}`,
        `};`
      ].join("\n")
    },
    {
      op: "upsert_script",
      name: "RecastNavMeshAI.js",
      source: [
        `// Assigned Agent: AI Pathfinding & NavMesh Agent (recastnavigation/recastnavigation)`,
        `export const recastNavConfig = {`,
        `  agentRadius: 22,`,
        `  maxSlopeDeg: 42,`,
        `  hearingRadius: ${isHorror ? 320 : 210},`,
        `  detectionRadius: ${isHorror ? 260 : 220},`,
        `  patrolWaypoints: ["Recast Nav Patrol Node"]`,
        `};`
      ].join("\n")
    },
    {
      op: "upsert_script",
      name: "MeshOptTracyGuard.js",
      source: [
        `// Assigned Agents: MeshOptimizer (zeux/meshoptimizer) + Tracy Profiler (wolfpld/tracy)`,
        `export const frameBudgetGuard = {`,
        `  targetFps: 60,`,
        `  lodBias: "balanced",`,
        `  maxDynamicLights: 6,`,
        `  overdrawCulling: true`,
        `};`
      ].join("\n")
    },
    {
      op: "upsert_script",
      name: "EffekseerVfxAudioHook.js",
      source: [
        `// Assigned Agents: Effekseer VFX + miniaudio Spatial SFX (mackron/miniaudio)`,
        `export const vfxAudioHooks = {`,
        `  accentColor: ${JSON.stringify(vfxColor)},`,
        `  flickerEnabled: ${isHorror || isNeon ? "true" : "false"},`,
        `  spatialFootsteps: true,`,
        `  ambientEmitter: "Miniaudio Spatial Bed"`,
        `};`
      ].join("\n")
    }
  ];
}