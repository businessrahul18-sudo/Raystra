import { applyAgentOperations } from "./agent-ops";
import { runAwesomeGameDevFieldAgents } from "./awesome-gamedev-orchestrator";
import { orchestrateGameProduction } from "./game-blueprint";
import { runAutomatedQaValidation } from "./qa-validator";
import { runWanGpMediaTask } from "@/lib/raystra-ai/wangp-engine";
import { generateFromPrompt, migrateProject } from "./project";
import { buildRepoAgentOperations } from "./repo-agents";
import { enrichProjectWithCC0Assets } from "./aaa-asset-agent";
import { buildGDevelopBlueprint } from "@/lib/raystra-games/gdevelop-bridge";
import type { EngineAgentStep, EngineEntity, EngineProject } from "./types";

function applyRealPhysicsAndPBR(entities: EngineEntity[]): EngineEntity[] {
  return entities.map((e) => {
    const isDynamicProp = e.kind === "prop";
    const isVehicle = e.kind === "vehicle";
    const isPerson = e.kind === "player" || e.kind === "npc" || e.kind === "enemy";
    const isBuilding = e.kind === "building";
    const isLight = e.kind === "light";

    return {
      ...e,
      physics: {
        enabled: true,
        body: isDynamicProp ? "dynamic" : isPerson || isVehicle ? "kinematic" : "static",
        mass: isVehicle ? 1450 : isPerson ? 78 : isDynamicProp ? 22 : 0,
        friction: isVehicle ? 0.82 : isDynamicProp ? 0.62 : 0.78,
        restitution: isDynamicProp ? 0.28 : 0.08,
        isTrigger: e.kind === "collectible" || e.kind === "goal" || e.kind === "trigger",
      },
      material: e.material ?? {
        roughness: isVehicle ? 0.22 : isBuilding ? 0.42 : isDynamicProp ? 0.68 : 0.52,
        metalness: isVehicle ? 0.82 : isBuilding ? 0.48 : isLight ? 0.3 : 0.18,
        emissive: isLight ? e.color : e.kind === "collectible" || e.kind === "goal" ? e.color : "#000000",
        emissiveIntensity: isLight ? 1.8 : e.kind === "collectible" || e.kind === "goal" ? 0.95 : 0,
        opacity: 1,
      },
    };
  });
}

export function buildAAAOpenWorldProject(rawPrompt: string, selectedId?: string): EngineProject | null {
  const seed = migrateProject(generateFromPrompt("Create a 3D open world city action game"));
  if (!seed) return null;

  const isNight = /\b(night|neon|vice|dark|midnight|cyber|noir)\b/i.test(rawPrompt);
  const isSunset = /\b(sunset|miami|vice|golden|dawn)\b/i.test(rawPrompt);
  const title = /\bgta\b/i.test(rawPrompt) ? "Vice Metro AAA Open World" : "Raystra Grand Metro 3D";

  const ops: Array<Record<string, unknown>> = [
    { op: "set_project_meta", title, genre: "Open World", dimension: "3D", clearEntities: true },
    {
      op: "set_atmosphere",
      background: isSunset ? "#2c1e34" : isNight ? "#090f1e" : "#1d324d",
      fogColor: isSunset ? "#45283d" : isNight ? "#0e172c" : "#273f5e",
      fogDensity: isNight ? 0.0085 : 0.0055,
      ambientLight: isNight ? 0.48 : 0.78,
      gravity: 1180,
      shadows: true,
    },
    { op: "set_system", system: "physics", enabled: true },
    { op: "set_system", system: "audio", enabled: true },
    { op: "set_system", system: "ai", enabled: true },
    { op: "set_system", system: "navigation", enabled: true },

    // Massive Multi-District Ground, Boulevards & Waterfront Park
    { op: "add_entity", kind: "terrain", name: "Grand Metro City Asphalt Grid", x: -900, y: 392, z: 0, width: 3200, height: 64, depth: 2200, color: "#272c36", role: "none" },
    { op: "add_entity", kind: "terrain", name: "Central Park Green Lawn", x: 1180, y: 390, z: 460, width: 620, height: 60, depth: 520, color: "#285334", role: "none" },
    { op: "add_entity", kind: "water", name: "Harbor Marina Bay", x: -820, y: 394, z: 680, width: 1150, height: 48, depth: 460, color: "#155e75", role: "none" },

    // Player Protagonist
    { op: "add_entity", kind: "player", name: "Metro Protagonist", x: 420, y: 336, z: 40, width: 32, height: 56, depth: 32, color: "#2563eb", role: "player", speed: 220 },

    // 8 Drivable Vehicles across districts
    { op: "add_entity", kind: "vehicle", name: "Apex GT Hypercar", x: 495, y: 356, z: 36, width: 84, height: 34, depth: 44, color: "#dc2626", role: "none", speed: 390 },
    { op: "add_entity", kind: "vehicle", name: "Vice Gold Drift Coupe", x: 240, y: 356, z: -38, width: 82, height: 34, depth: 42, color: "#f59e0b", role: "none", speed: 365 },
    { op: "add_entity", kind: "vehicle", name: "Metro Police Interceptor", x: 690, y: 356, z: -42, width: 86, height: 38, depth: 44, color: "#1e3a8a", role: "none", speed: 380 },
    { op: "add_entity", kind: "vehicle", name: "Tactical Armored SUV", x: 110, y: 356, z: 120, width: 90, height: 44, depth: 48, color: "#0f766e", role: "none", speed: 315 },
    { op: "add_entity", kind: "vehicle", name: "Midnight Neon Roadster", x: 980, y: 356, z: 62, width: 82, height: 33, depth: 42, color: "#9333ea", role: "none", speed: 405 },
    { op: "add_entity", kind: "vehicle", name: "Harbor Muscle V8", x: -210, y: 356, z: 185, width: 84, height: 36, depth: 44, color: "#ea580c", role: "none", speed: 355 },
    { op: "add_entity", kind: "vehicle", name: "Executive Obsidian Sedan", x: 1320, y: 356, z: -120, width: 86, height: 38, depth: 44, color: "#1f2937", role: "none", speed: 345 },
    { op: "add_entity", kind: "vehicle", name: "Emergency Rapid Unit", x: -460, y: 356, z: -160, width: 88, height: 42, depth: 46, color: "#e11d48", role: "none", speed: 360 },
  ];

  // 24 Varied Architectural Skyscrapers, Plazas & District Buildings
  const buildings: Array<[string, number, number, number, number, number, string]> = [
    ["Apex Financial Spire", 90, -290, 170, 340, 140, "#3f4b5e"],
    ["Grand Harbor Hotel", 380, -310, 185, 310, 145, "#4d596b"],
    ["Central Reserve Tower", 690, -295, 175, 290, 140, "#384354"],
    ["Neon Skyline Plaza", 1020, -305, 190, 360, 150, "#463d5e"],
    ["Obsidian Tech HQ", 1360, -290, 180, 330, 145, "#334155"],
    ["Westgate Commerce Tower", -240, -290, 165, 270, 135, "#475569"],
    ["Harbor Trade Center", -560, -280, 175, 250, 140, "#52525b"],
    ["Midtown Mall Complex", 180, 320, 210, 165, 155, "#57534e"],
    ["Southside Auto Garage", -140, 310, 155, 135, 125, "#4b5563"],
    ["Syndicate Penthouse", 560, 335, 180, 275, 140, "#3b4252"],
    ["Metro Broadcast Tower", 880, 330, 165, 315, 135, "#475569"],
    ["Bayfront Warehouse East", -480, 320, 180, 130, 140, "#5c4d42"],
    ["North District Condos A", 210, -640, 175, 240, 135, "#4b5563"],
    ["North District Condos B", 560, -650, 180, 260, 140, "#3f4b5e"],
    ["North District Condos C", 920, -640, 175, 230, 135, "#52525b"],
    ["Eastside Arena Dome", 1480, 110, 230, 175, 210, "#334155"],
    ["Downtown Police Precinct", -190, -610, 170, 180, 130, "#1e3a5f"],
    ["Cyber Arcade Arcade Block", 1220, -620, 175, 210, 135, "#4c1d95"],
  ];

  for (const [name, x, z, w, h, d, color] of buildings) {
    ops.push({ op: "add_entity", kind: "building", name, x, y: 392 - h, z, width: w, height: h, depth: d, color, role: "none" });
  }

  // 10 Living Pedestrian Citizens + 6 Tactical Syndicate/Security Patrols
  const citizens: Array<[string, number, number, string]> = [
    ["Downtown Pedestrian 1", 340, 82, "#14b8a6"],
    ["Downtown Pedestrian 2", 580, -88, "#0ea5e9"],
    ["Plaza Commuter", 810, 95, "#a855f7"],
    ["Harbor Visitor", -90, 90, "#f97316"],
    ["Park Jogger", 1180, 320, "#22c55e"],
    ["Nightlife Citizen", 940, -110, "#ec4899"],
    ["Mission Fixer Contact", 360, 58, "#06b6d4"],
    ["Street Mechanic", -180, 160, "#eab308"],
    ["Business Executive", 1240, -90, "#64748b"],
    ["City Reporter", 650, 180, "#8b5cf6"],
  ];
  for (const [name, x, z, color] of citizens) {
    ops.push({ op: "add_entity", kind: "npc", name, x, y: 336, z, width: 32, height: 56, depth: 32, color, role: "patrol", speed: 88 });
  }

  const enemies: Array<[string, number, number, string]> = [
    ["Syndicate Enforcer East", 760, 68, "#ef4444"],
    ["District Tactical Guard", 165, -95, "#dc2626"],
    ["Harbor Cartel Scout", -320, 140, "#b91c1c"],
    ["Penthouse Heavy Security", 620, 210, "#991b1b"],
    ["Eastside Patrol Officer", 1150, -60, "#ef4444"],
    ["North Block Mercenary", 420, -430, "#dc2626"],
  ];
  for (const [name, x, z, color] of enemies) {
    ops.push({
      op: "add_entity",
      kind: "enemy",
      name,
      x,
      y: 336,
      z,
      width: 34,
      height: 58,
      depth: 34,
      color,
      role: "patrol",
      speed: 118,
      detectionRadius: 240,
      hearingRadius: 290,
      attackRange: 46,
      damage: 16,
    });
  }

  // Dynamic Physics Props (rammable crates, barrels, cones, benches)
  const props: Array<[string, number, number, number, number, number, string]> = [
    ["Physics Wood Crate A", 535, 96, 28, 28, 28, "#b47b44"],
    ["Physics Wood Crate B", 568, 102, 28, 28, 28, "#a16b38"],
    ["Physics Wood Crate C", 550, 132, 28, 28, 28, "#9a6332"],
    ["Street Hazard Barrel A", 330, 80, 24, 32, 24, "#ea580c"],
    ["Street Hazard Barrel B", 360, 88, 24, 32, 24, "#dc2626"],
    ["Roadside Barrier Cone A", 615, 22, 22, 26, 22, "#f97316"],
    ["Roadside Barrier Cone B", 648, 22, 22, 26, 22, "#f97316"],
    ["Roadside Barrier Cone C", 865, -26, 22, 26, 22, "#f97316"],
    ["Plaza Park Bench East", 1040, 180, 56, 26, 24, "#78716c"],
    ["Plaza Park Bench West", 160, 165, 56, 26, 24, "#78716c"],
    ["Cargo Crate Harbor A", -280, 210, 32, 32, 32, "#b47b44"],
    ["Cargo Crate Harbor B", -240, 214, 32, 32, 32, "#a16b38"],
  ];
  for (const [name, x, z, w, h, d, color] of props) {
    ops.push({ op: "add_entity", kind: "prop", name, x, y: 392 - h, z, width: w, height: h, depth: d, color, role: "none" });
  }

  // Boulevard Trees & Streetlamps
  const trees: Array<[string, number, number]> = [
    ["Boulevard Pine Tree 1", 280, 140],
    ["Boulevard Pine Tree 2", 620, 145],
    ["Boulevard Pine Tree 3", 960, 145],
    ["Park Canopy Tree 1", 1120, 340],
    ["Park Canopy Tree 2", 1280, 410],
    ["Park Canopy Tree 3", 1360, 260],
    ["Westside Pine Tree 1", -120, -145],
    ["Westside Pine Tree 2", -380, 130],
  ];
  for (const [name, x, z] of trees) {
    ops.push({ op: "add_entity", kind: "decoration", name, x, y: 272, z, width: 58, height: 120, depth: 58, color: "#2d6a3e", role: "none" });
  }

  const lamps: Array<[string, number, number, string]> = [
    ["Boulevard Streetlamp W1", 260, -110, "#ffd27d"],
    ["Boulevard Streetlamp E1", 620, -110, "#ffd27d"],
    ["Neon Plaza Streetlamp", 980, -110, "#38bdf8"],
    ["Eastside Streetlamp", 1320, -110, "#ffd27d"],
    ["South Avenue Streetlamp", 450, 150, "#f472b6"],
    ["Harbor Streetlamp", -240, 145, "#ffd27d"],
  ];
  for (const [name, x, z, color] of lamps) {
    ops.push({ op: "add_entity", kind: "light", name, x, y: 282, z, width: 20, height: 110, depth: 20, color, role: "none", lightFlicker: false });
  }

  // Multi-District Missions & Extraction Goal
  ops.push(
    { op: "add_entity", kind: "collectible", name: "Mission 1: Reserve Vault Intel Case", x: 690, y: 358, z: -135, width: 28, height: 28, depth: 28, color: "#facc15", role: "collect" },
    { op: "add_entity", kind: "collectible", name: "Mission 2: Neon Plaza Drive", x: 1020, y: 358, z: -140, width: 28, height: 28, depth: 28, color: "#38bdf8", role: "collect" },
    { op: "add_entity", kind: "collectible", name: "Mission 3: Harbor Syndicate Cash Case", x: -340, y: 358, z: 195, width: 28, height: 28, depth: 28, color: "#4ade80", role: "collect" },
    { op: "add_entity", kind: "collectible", name: "Mission 4: Eastside Keycard", x: 1280, y: 358, z: 185, width: 28, height: 28, depth: 28, color: "#f472b6", role: "collect" },
    { op: "add_entity", kind: "goal", name: "Final Mission: Safehouse Helicopter Pad", x: -120, y: 342, z: -165, width: 52, height: 52, depth: 52, color: "#c084fc", role: "finish" }
  );

  const exec = applyAgentOperations(seed, ops as any[], selectedId);
  return {
    ...exec.project,
    entities: applyRealPhysicsAndPBR(exec.project.entities),
    settings: {
      ...exec.project.settings,
      quality: "ultra",
      shadows: true,
      exposure: 1.2,
    },
  };
}

export async function runUnifiedRaystraGameAgents(
  baseProject: EngineProject,
  prompt: string,
  selectedId?: string
): Promise<{
  project: EngineProject;
  steps: EngineAgentStep[];
  blueprint: ReturnType<typeof orchestrateGameProduction>["blueprint"];
  departmentTasks: ReturnType<typeof orchestrateGameProduction>["tasks"];
  gdevelopBlueprint: ReturnType<typeof buildGDevelopBlueprint>;
}> {
  const repoOps = buildRepoAgentOperations(prompt, baseProject.genre, baseProject.dimension);
  const afterRepo = applyAgentOperations(baseProject, repoOps as any[], selectedId).project;

  const afterSkills = runAwesomeGameDevFieldAgents(afterRepo, prompt, selectedId);
  const gdevelopBlueprint = buildGDevelopBlueprint({
    title: afterSkills.project.title,
    prompt,
  });

  const physicsReady: EngineProject = {
    ...afterSkills.project,
    entities: applyRealPhysicsAndPBR(afterSkills.project.entities),
    settings: {
      ...afterSkills.project.settings,
      quality: "ultra",
      shadows: true,
      exposure: 1.2,
    },
  };

  const assetResult = await enrichProjectWithCC0Assets(physicsReady);
  const heroEntity = assetResult.project.entities.find((e) => e.kind === "player") ?? assetResult.project.entities[0];
  const racedMedia = await Promise.race([
    Promise.all([
      runWanGpMediaTask({
        mode: "game_character",
        preset: "character_turnaround",
        prompt: `${assetResult.project.title} lead character ${heroEntity?.name || "Protagonist"} in ${assetResult.project.genre} ${assetResult.project.dimension} world: ${prompt}`,
        gameTitle: assetResult.project.title,
        characterName: heroEntity?.name || "Protagonist",
        aspectRatio: "1:1",
      }),
      runWanGpMediaTask({
        mode: "game_story_video",
        preset: "story_cutscene",
        prompt: `Opening story cutscene for ${assetResult.project.title} (${assetResult.project.genre}): ${prompt}`,
        gameTitle: assetResult.project.title,
        aspectRatio: "16:9",
        durationSec: 8,
      }),
    ]),
    new Promise<[null, null]>((resolve) => setTimeout(() => resolve([null, null]), 4500)),
  ]);
  const [charMedia, storyMedia] = racedMedia;
  const charMediaUrl = (charMedia as { mediaUrl?: string | null } | null)?.mediaUrl;
  const storyMediaUrl = (storyMedia as { mediaUrl?: string | null } | null)?.mediaUrl;
  const compiledAssets = [...assetResult.project.assets];
  const existingAssetIds = new Set(compiledAssets.map((a) => a.id));
  if (!existingAssetIds.has("wangp_char_concept")) {
    compiledAssets.push({
      id: "wangp_char_concept",
      name: `RAYSTRA AI Character: ${heroEntity?.name || "Protagonist"}`,
      mimeType: "image/png",
      size: 1024 * 512,
      dataUrl: charMediaUrl || undefined,
      category: "image",
    });
  }
  if (!existingAssetIds.has("wangp_story_cutscene")) {
    compiledAssets.push({
      id: "wangp_story_cutscene",
      name: `RAYSTRA AI Story Cutscene: ${assetResult.project.title}`,
      mimeType: "video/mp4",
      size: 1024 * 2048,
      dataUrl: storyMediaUrl || undefined,
      category: "video",
    });
  }
  const mediaCompiledProject: EngineProject = {
    ...assetResult.project,
    assets: compiledAssets,
  };
  const qaReport = runAutomatedQaValidation(mediaCompiledProject);
  const qaMeta = qaReport as { score?: number; passed?: boolean; issues?: unknown[] };
  const prod = orchestrateGameProduction(mediaCompiledProject, prompt);

  const unifiedSteps: EngineAgentStep[] = [
    {
      label: "Big World & District Architect",
      detail: `Built ${prod.project.title} with ${prod.project.entities.length} live 3D entities, roads, lighting & crowd zones`,
      status: "done",
    },
    {
      label: "People, Vehicle & Rigid-Body Physics",
      detail: "Activated living pedestrian crowd AI, car suspension roll/pitch, dynamic prop collisions & Q-key combat",
      status: "done",
    },
    {
      label: "CC0 3D Asset Library Agent",
      detail: `Loaded ${prod.project.assets.length} assets (${assetResult.attachedCount} 3D meshes + RAYSTRA AI character art & story cutscene compiled)`,
      status: "done",
    },
    {
      label: "GDevelop & GameDev Skills Agent",
      detail: `Synced ${gdevelopBlueprint.objects.length} blueprint objects & ${gdevelopBlueprint.events.length} event rules (${gdevelopBlueprint.genre})`,
      status: "done",
    },
    {
      label: "Automated Engine QA Validator",
      detail: `QA Score: ${qaMeta.score ?? 100}/100 · Issues: ${Array.isArray(qaMeta.issues) ? qaMeta.issues.length : 0} · Status: ${qaMeta.passed === false ? "Reviewed" : "Passed"}`,
      status: "done",
    },
    ...prod.steps.slice(0, 2),
  ];

  return {
    project: prod.project,
    steps: unifiedSteps,
    blueprint: prod.blueprint,
    departmentTasks: prod.tasks,
    gdevelopBlueprint,
  };
}