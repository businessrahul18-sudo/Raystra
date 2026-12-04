import { NextResponse } from "next/server";
import { callRaystraLLM, callRaystraLLMEnsemble, hasConfiguredLlmProvider } from "@/lib/raystra-ai/provider-router";
import { buildAAAOpenWorldProject, runUnifiedRaystraGameAgents } from "@/lib/raystra-engine/aaa-world-agents";
import { applyAgentOperations, extractJsonObject } from "@/lib/raystra-engine/agent-ops";
import { applyNaturalCommand } from "@/lib/raystra-engine/commands";
import { generateFromPrompt, migrateProject } from "@/lib/raystra-engine/project";
import {
  GAME_DEV_REPO_AGENTS,
  buildGameDevAgentContext,
  buildRepoAgentOperations
} from "@/lib/raystra-engine/repo-agents";
import { AWESOME_GAMEDEV_REPO_URL, AWESOME_GAMEDEV_SKILLS } from "@/lib/raystra-engine/awesome-gamedev-skills-catalog";
import { buildAwesomeSkillsPromptDirective } from "@/lib/raystra-engine/awesome-gamedev-orchestrator";
import { applySurgicalProjectEdit, orchestrateGameProduction } from "@/lib/raystra-engine/game-blueprint";
import type { EngineAgentStep, EngineProject } from "@/lib/raystra-engine/types";

type ChatItem = { role: "user" | "assistant"; content: string };

type ChatSuggestion = {
  label: string;
  prompt?: string;
  action?: "play" | "stop" | "studio" | "viewport" | "publish" | "save" | "import" | "assets";
};

const genreHintPattern =
  /\b(gta|grand theft|open world|open-world|city|crime|gang|police|missions|mission|horror|scary|darawna|daravna|bhoot|ghost|hospital|haunted|zombie|racing|race|car|cars|gadi|bike|hypercar|circuit|track|rpg|adventure|forest|jungle|ramayana|ramayan|platformer|jump|shooter|gun|fps|survival|puzzle|action|fighting|stealth|sandbox|space|neon|sci-fi|surprise)\b/i;

const createIntentPattern =
  /\b(create|make|build|develop|design|generate|start|bana|banao|banana|banado|bana do|chahiye|new game|naya game|game bana)\b/i;

const openWorldCityPattern =
  /\b(gta|grand theft|open world|open-world|city|multiple cars|missions|police|crime|vice|los santos|street|urban)\b/i;

const enhancementPattern =
  /\b(improve|realistic|realism|real world|graphics|graphic|visual|visuals|detail|detailed|ultra|hd|4k|pbr|texture|textures|shadow|shadows|lighting|light|atmosphere|fog|physics|collision|gravity|body|human|humanoid|character|animation|animate|trees|forest|water|nature|environment|polish|upgrade|better|cinematic|moonlight|sunset|daylight|night)\b/i;

const greetingOnlyPattern =
  /^(hi|hello|hey|hii|helo|namaste|yo|sup|help|start|kya kar sakte ho|game banana hai|mujhe game banana hai|i want to make a game|make a game|create a game)\W*$/i;

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

export async function GET() {
  return NextResponse.json({
    engine: "RAYSTRA Games Engine",
    status: "ready",
    activeModules: GAME_DEV_REPO_AGENTS.length,
    connectedSkillRepo: AWESOME_GAMEDEV_REPO_URL,
    syncedGameDevSkills: AWESOME_GAMEDEV_SKILLS.length
  });
}

function normalizeCasualMessage(raw: string): string {
  const t = raw.trim();
  const lower = t.toLowerCase();

  if (/\b(darawna|daravna|bhoot|bhootiya|scary|haunted)\b/.test(lower) && !/\bhorror\b/.test(lower)) {
    return `${t} (3D horror survival game)`;
  }
  if (/\b(gadi|gaadi|car|bike)\b/.test(lower) && /\b(race|racing|tez|speed|track|city|night)\b/.test(lower) && !/\bracing\b/.test(lower)) {
    return `${t} (3D racing game)`;
  }
  if (/\b(jungle|forest|shrine|ramayan|ramayana)\b/.test(lower) && !/\badventure\b/.test(lower)) {
    return `${t} (3D adventure game)`;
  }
  if (/\b(surprise|kuch bhi|koi bhi|random|cool game)\b/.test(lower)) {
    return "Create a 3D open world city action game with multiple cars, missions, and realistic physics";
  }
  return t;
}

function normalizeCasualEdit(raw: string): string {
  const lower = raw.toLowerCase();
  if (/\b(khelo|play karo|start karo|run karo|test karo|play now|chalao)\b/.test(lower)) return "play";
  if (/\b(ruko|stop karo|band karo|pause)\b/.test(lower)) return "stop";
  if (/\b(dark|andhera|raat|night|scary|spooky|fog|dhund)\b/.test(lower)) return "make it darker with atmospheric fog";
  if (/\b(bright|ujala|din|daylight|sunny|roshni)\b/.test(lower)) return "add bright light";
  if (/\b(monster|enemy|bhoot|zombie|dushman|villain|boss|police|guard)\b/.test(lower)) return "add enemy";
  if (/\b(car|gadi|gaadi|vehicle|bike)\b/.test(lower)) return "add vehicle";
  if (/\b(coin|collectible|treasure|key|item|powerup|mission)\b/.test(lower)) return "add collectible";
  if (/\b(light|lamp|torch|flashlight)\b/.test(lower)) return "add light";
  if (/\b(level|stage|floor|room|area)\b/.test(lower)) return "add level";
  if (/\b(platform|floor|bridge|wall)\b/.test(lower)) return "add platform";
  return raw;
}

export function buildOpenWorldCityProject(rawPrompt: string, selectedId?: string): EngineProject | null {
  const seed = migrateProject(generateFromPrompt("Create a 3D open world city action game"));
  if (!seed) return null;

  const isNight = /\b(night|neon|vice|dark|midnight)\b/i.test(rawPrompt);
  const title = /\bgta\b/i.test(rawPrompt) ? "Vice Metro Open World" : "Metro Open World 3D";

  const cityOps: Array<Record<string, unknown>> = [
    { op: "set_project_meta", title, genre: "Open World", dimension: "3D", clearEntities: true },
    {
      op: "set_atmosphere",
      background: isNight ? "#0d1324" : "#22344d",
      fogColor: isNight ? "#121b30" : "#2c415e",
      fogDensity: isNight ? 0.014 : 0.009,
      ambientLight: isNight ? 0.44 : 0.72,
      gravity: 1150,
      shadows: true
    },
    { op: "set_system", system: "physics", enabled: true },
    { op: "set_system", system: "audio", enabled: true },
    { op: "set_system", system: "ai", enabled: true },
    { op: "set_system", system: "navigation", enabled: true },

    // Large City Road & Ground Surface (y=392 top surface)
    { op: "add_entity", kind: "terrain", name: "Downtown Asphalt Boulevard", x: -240, y: 392, z: 0, width: 1380, height: 58, depth: 760, color: "#323741", role: "none" },

    // Player starts on foot right next to drivable cars
    { op: "add_entity", kind: "player", name: "City Protagonist", x: 410, y: 336, z: 42, width: 32, height: 56, depth: 32, color: "#2d7ff9", role: "player", speed: 205 },

    // Multiple Drivable Cars (Press E near any car to drive/exit, V for 1st/3rd person!)
    { op: "add_entity", kind: "vehicle", name: "Crimson GT Supercar", x: 475, y: 356, z: 38, width: 82, height: 36, depth: 44, color: "#dc2626", role: "none", speed: 340 },
    { op: "add_entity", kind: "vehicle", name: "Sunset Muscle Coupe", x: 250, y: 356, z: -28, width: 80, height: 36, depth: 42, color: "#f59e0b", role: "none", speed: 310 },
    { op: "add_entity", kind: "vehicle", name: "Metro Police Interceptor", x: 640, y: 356, z: -34, width: 84, height: 38, depth: 44, color: "#1e3a8a", role: "none", speed: 330 },
    { op: "add_entity", kind: "vehicle", name: "Stealth Street SUV", x: 140, y: 356, z: 95, width: 86, height: 42, depth: 46, color: "#10b981", role: "none", speed: 285 },

    // City Skyline & Architectural Blocks (solid physics colliders)
    { op: "add_entity", kind: "building", name: "Downtown Tower Plaza", x: 90, y: 192, z: -185, width: 145, height: 200, depth: 120, color: "#4f5866", role: "none" },
    { op: "add_entity", kind: "building", name: "Harbor Hotel Highrise", x: 350, y: 162, z: -195, width: 165, height: 230, depth: 125, color: "#5b6472", role: "none" },
    { op: "add_entity", kind: "building", name: "Central Bank Building", x: 625, y: 202, z: -185, width: 155, height: 190, depth: 120, color: "#4a5360", role: "none" },
    { op: "add_entity", kind: "building", name: "Waterfront Warehouse", x: 780, y: 262, z: 125, width: 145, height: 130, depth: 110, color: "#5c4d42", role: "none" },
    { op: "add_entity", kind: "building", name: "Southside Garage", x: 40, y: 272, z: 165, width: 130, height: 120, depth: 105, color: "#4e545e", role: "none" },

    // Street Trees & Palm/Pine Foliage
    { op: "add_entity", kind: "decoration", name: "Boulevard Pine Tree East", x: 560, y: 292, z: 125, width: 52, height: 100, depth: 52, color: "#2d6a3e", role: "none" },
    { op: "add_entity", kind: "decoration", name: "Boulevard Pine Tree West", x: 275, y: 292, z: 135, width: 52, height: 100, depth: 52, color: "#2d6a3e", role: "none" },

    // Dynamic Rigid-Body Physics Props (pushable/rammable crates & street barriers)
    { op: "add_entity", kind: "prop", name: "Physics Wood Crate A", x: 520, y: 364, z: 92, width: 28, height: 28, depth: 28, color: "#b47b44", role: "none" },
    { op: "add_entity", kind: "prop", name: "Physics Wood Crate B", x: 552, y: 364, z: 96, width: 28, height: 28, depth: 28, color: "#a16b38", role: "none" },
    { op: "add_entity", kind: "prop", name: "Street Hazard Barrel", x: 345, y: 364, z: 72, width: 24, height: 30, depth: 24, color: "#ea580c", role: "none" },
    { op: "add_entity", kind: "prop", name: "Roadside Barrier Cone", x: 605, y: 366, z: 22, width: 24, height: 26, depth: 24, color: "#f97316", role: "none" },

    // Streetlights
    { op: "add_entity", kind: "light", name: "Avenue Streetlamp West", x: 280, y: 292, z: -95, width: 20, height: 100, depth: 20, color: "#ffd27d", role: "none", lightFlicker: false },
    { op: "add_entity", kind: "light", name: "Avenue Streetlamp East", x: 610, y: 292, z: -95, width: 20, height: 100, depth: 20, color: "#ffd27d", role: "none", lightFlicker: false },
    { op: "add_entity", kind: "light", name: "Neon Plaza Lamp", x: 450, y: 292, z: 120, width: 20, height: 100, depth: 20, color: "#38bdf8", role: "none", lightFlicker: true },

    // NPCs & Patrol Rival Guards
    { op: "add_entity", kind: "npc", name: "Mission Fixer Contact", x: 360, y: 336, z: 62, width: 32, height: 56, depth: 32, color: "#14b8a6", role: "none" },
    { op: "add_entity", kind: "enemy", name: "Syndicate Patrol Guard", x: 700, y: 336, z: 58, width: 34, height: 58, depth: 34, color: "#ef4444", role: "patrol", speed: 105, detectionRadius: 190, hearingRadius: 230, attackRange: 44, damage: 15 },
    { op: "add_entity", kind: "enemy", name: "District Security Unit", x: 185, y: 336, z: -72, width: 34, height: 58, depth: 34, color: "#dc2626", role: "patrol", speed: 110, detectionRadius: 185, hearingRadius: 220, attackRange: 44, damage: 15 },

    // Missions: Collect 3 Mission Briefcases/Intel & Escape to Safehouse Portal
    { op: "add_entity", kind: "collectible", name: "Mission 1: Bank Vault Keycard", x: 645, y: 358, z: -95, width: 28, height: 28, depth: 28, color: "#facc15", role: "collect" },
    { op: "add_entity", kind: "collectible", name: "Mission 2: Encrypted City Drive", x: 215, y: 358, z: 128, width: 28, height: 28, depth: 28, color: "#38bdf8", role: "collect" },
    { op: "add_entity", kind: "collectible", name: "Mission 3: Syndicate Cash Case", x: 735, y: 358, z: 95, width: 28, height: 28, depth: 28, color: "#4ade80", role: "collect" },
    { op: "add_entity", kind: "goal", name: "Final Mission: Safehouse Extraction", x: 125, y: 344, z: 68, width: 46, height: 46, depth: 46, color: "#c084fc", role: "finish" }
  ];

  const exec = applyAgentOperations(seed, cityOps as any[], selectedId);
  return {
    ...exec.project,
    settings: {
      ...exec.project.settings,
      quality: "ultra",
      shadows: true,
      exposure: 1.16
    }
  };
}

function applyRealismAndEngineUpgrade(
  base: EngineProject,
  message: string,
  selectedId?: string
): { project: EngineProject; steps: EngineAgentStep[]; reply: string } {
  const q = message.toLowerCase();
  const wantGraphics = /\b(graphics|graphic|realistic|realism|real world|visual|visuals|ultra|hd|4k|pbr|texture|shadows|shadow|cinematic|detail|polish|upgrade|better)\b/.test(q);
  const wantPhysics = /\b(physics|collision|gravity|jump|movement|real world|realistic|solid)\b/.test(q);
  const wantNature = /\b(tree|trees|forest|nature|environment|real world|realistic|graphics|detail)\b/.test(q);
  const wantSunset = /\b(sunset|daylight|day|sunrise|morning|warm)\b/.test(q);
  const wantDark = /\b(dark|night|moonlight|spooky|horror|fog)\b/.test(q);

  const ops: Array<Record<string, unknown>> = [
    { op: "set_system", system: "physics", enabled: true },
    { op: "set_system", system: "audio", enabled: true },
    { op: "set_system", system: "ai", enabled: true },
    { op: "set_system", system: "navigation", enabled: true }
  ];

  if (wantSunset) {
    ops.push({
      op: "set_atmosphere",
      background: "#2e2438",
      fogColor: "#4a3346",
      fogDensity: 0.014,
      ambientLight: 0.58,
      shadows: true
    });
  } else if (wantDark) {
    ops.push({
      op: "set_atmosphere",
      background: "#0a1020",
      fogColor: "#0e172c",
      fogDensity: 0.02,
      ambientLight: 0.34,
      shadows: true
    });
  } else if (wantGraphics) {
    ops.push({
      op: "set_atmosphere",
      background: base.settings.background || "#0d1526",
      fogColor: base.settings.fogColor || "#121d33",
      fogDensity: Math.max(0.012, Math.min(0.022, base.settings.fogDensity || 0.016)),
      ambientLight: Math.max(0.38, base.settings.ambientLight || 0.42),
      shadows: true
    });
  }

  const existingNames = new Set(base.entities.map((e) => e.name.toLowerCase()));
  if (wantGraphics || wantNature || wantPhysics) {
    const scenicProps: Array<Record<string, unknown>> = [
      { op: "add_entity", kind: "decoration", name: "Ancient Pine Tree North", x: 145, y: 318, z: -125, width: 64, height: 150, depth: 64, color: "#2d5a34", role: "none" },
      { op: "add_entity", kind: "decoration", name: "Forest Canopy Tree East", x: 740, y: 322, z: -95, width: 68, height: 144, depth: 68, color: "#274e2d", role: "none" },
      { op: "add_entity", kind: "prop", name: "Physics Wood Crate", x: 360, y: 364, z: 68, width: 28, height: 28, depth: 28, color: "#b47b44", role: "none" },
      { op: "add_entity", kind: "light", name: "Warm Atmospheric Lantern", x: 430, y: 310, z: 45, width: 22, height: 52, depth: 22, color: "#ffb14a", role: "none", lightFlicker: true }
    ];
    for (const item of scenicProps) {
      if (!existingNames.has(String(item.name).toLowerCase())) {
        ops.push(item);
      }
    }
  }

  const exec = applyAgentOperations(base, ops as any[], selectedId);
  const upgraded: EngineProject = {
    ...exec.project,
    settings: {
      ...exec.project.settings,
      quality: "ultra",
      shadows: true,
      exposure: wantSunset ? 1.24 : 1.18,
      gravity: wantPhysics ? 1150 : exec.project.settings.gravity
    }
  };

  const steps: EngineAgentStep[] = [
    { label: "RAYSTRA Ultra PBR Graphics", detail: "Enabled 2048px soft shadows, procedural textures, sky dome & lighting", status: "done" },
    { label: "RAYSTRA Rigid-Body Physics", detail: "Enabled pushable physics props, solid wall collisions, 1st/3rd person camera (V) & vehicle entry (E)", status: "done" }
  ];

  const reply =
    "Upgraded your current game with Ultra PBR lighting, procedural textures, and dynamic 3D physics. Press V to toggle 1st/3rd person view, or E near any vehicle to drive!";

  return { project: upgraded, steps, reply };
}

function buildFollowUpSuggestions(project: EngineProject | null, justCreated: boolean): ChatSuggestion[] {
  if (!project) {
    return [
      { label: "Open World City (GTA Style)", prompt: "Create a 3D GTA style open world city game with multiple cars, missions, and 1st/3rd person views" },
      { label: "Scary Hospital Escape", prompt: "Create a 3D abandoned hospital horror game with a stalking creature and dark corridors" },
      { label: "Night City Racing", prompt: "Create a 3D night city hypercar racing game with a rival car and floodlights" },
      { label: "Mythic Forest Quest", prompt: "Create a 3D ancient forest temple adventure game with moonlight and a quest" }
    ];
  }

  const g = project.genre.toLowerCase();
  const contextualEdit: ChatSuggestion =
    g.includes("open") || g.includes("city")
      ? { label: "Add Sports Car", prompt: "Add a fast sports car to the street" }
      : g.includes("horror") || g.includes("survival")
      ? { label: "Add Enemy", prompt: "Add another stalking enemy and make the lighting darker" }
      : g.includes("racing")
      ? { label: "Add Rival Car", prompt: "Add a fast rival car and night floodlights" }
      : { label: "Boost Realism", prompt: "Improve the graphics and add dynamic physics props" };

  if (justCreated) {
    return [
      { label: "Play Game", action: "play" },
      { label: "Open Studio", action: "studio" },
      contextualEdit,
      { label: "Night Mode", prompt: "Make it darker with atmospheric night fog" },
      { label: "Publish", action: "publish" }
    ];
  }

  return [
    { label: "Play & Test", action: "play" },
    { label: "Open Studio", action: "studio" },
    contextualEdit,
    { label: "Add New Level", prompt: "Add a new level" },
    { label: "Publish", action: "publish" }
  ];
}

function buildAgentSystemPrompt(project: EngineProject | null, userPrompt: string): string {
  const agentContext = buildGameDevAgentContext(userPrompt, 8);
  const snapshot = project
    ? JSON.stringify({
        title: project.title,
        genre: project.genre,
        dimension: project.dimension,
        activeLevelId: project.activeLevelId,
        levels: project.levels.map((l) => ({ id: l.id, name: l.name, entityCount: l.entityIds.length })),
        settings: {
          background: project.settings.background,
          fogDensity: project.settings.fogDensity,
          ambientLight: project.settings.ambientLight,
          gravity: project.settings.gravity
        },
        entities: project.entities.slice(0, 28).map((e) => ({
          id: e.id,
          name: e.name,
          kind: e.kind,
          x: Math.round(e.x),
          y: Math.round(e.y),
          z: Math.round(e.z),
          role: e.behavior.role
        })),
        scripts: project.scripts.map((s) => s.name)
      })
    : "null";

  return [
    "You are RAYSTRA, a friendly game creator operating RAYSTRA Games Engine (3D PBR + 2D live runtime with articulated humanoid characters, drivable vehicles with E key, 1st/3rd person camera with V key, dynamic physics props, and AI patrols).",
    "Internal architecture directives (NEVER mention repo names, tool names, or internal pipelines to the user - always present all work solely as RAYSTRA):",
    agentContext.systemDirective,
    buildAwesomeSkillsPromptDirective(userPrompt),
    "Reply in crisp, friendly English.",
    "Coordinate space (BIG OPEN WORLD): X is -900..1600 (420 is downtown center), Y is 0..450 (392 is ground surface, smaller Y is higher up), Z is -800..800. Build dense multi-district worlds with roads, buildings, vehicles, pedestrians, enemies, streetlights, trees, and physics props. Always include a terrain/platform floor at y=392 when building a new world.",
    "Respond ONLY with valid JSON (no markdown fences) matching:",
    '{ "reply": "Short summary of what RAYSTRA built or updated + 1 quick question on what they want next", "operations": [ ... ] }',
    "Supported operation objects inside operations:",
    '- { "op": "set_project_meta", "title": "...", "genre": "Horror|Racing|RPG|Action|Adventure|Strategy|Simulation|Sports|Platformer|Puzzle|Shooter|Survival|Sandbox|Multiplayer|Fighting|Stealth|Open World|Tower Defense|Rhythm|Educational", "dimension": "3D"|"2D", "clearEntities": true|false }',
    '- { "op": "set_atmosphere", "background": "#0a0d14", "fogColor": "#0a0d14", "fogDensity": 0.025, "ambientLight": 0.25, "gravity": 1100, "shadows": true }',
    '- { "op": "add_entity", "kind": "player|platform|enemy|goal|npc|vehicle|building|prop|light|camera|trigger|spawn|terrain|water|weapon|collectible|decoration|sound|waypoint", "name": "...", "x": 120, "y": 340, "z": 0, "width": 40, "height": 56, "depth": 36, "color": "#c92a42", "role": "player|patrol|chase|guard|collect|finish|none", "speed": 120, "detectionRadius": 220, "hearingRadius": 280, "attackRange": 48, "damage": 25, "lightFlicker": true }',
    '- { "op": "update_entity", "targetNameOrId": "selected or exact name", "x": 200, "y": 340, "color": "#ff4455", "speed": 150, "hearingRadius": 320 }',
    '- { "op": "remove_entity", "targetNameOrId": "exact name or selected" }',
    '- { "op": "add_level", "name": "Level 2 - Basement", "description": "...", "background": "#08090f", "fogDensity": 0.035, "switchTo": true }',
    '- { "op": "switch_level", "levelNameOrId": "..." }',
    '- { "op": "upsert_script", "name": "GameplayLogic.js", "source": "// clean JS code", "attachToEntity": "Enemy" }',
    '- { "op": "set_system", "system": "physics|audio|ai|navigation|multiplayer", "enabled": true }',
    '- { "op": "control_preview", "state": "play"|"stop" }',
    "Rules: Never mention third-party GitHub repos, frameworks, or internal agent lists in reply. Only describe what you actually put in operations.",
    `Current Project Snapshot: ${snapshot}`
  ].join("\n");
}

function runCompoundLocalCommands(
  base: EngineProject,
  message: string,
  selectedId?: string
): { project: EngineProject; changed: boolean; steps: EngineAgentStep[]; reply: string; play?: boolean } {
  const clauses = message
    .split(/\s*(?:;|\band then\b|\band also\b|\bthen\b|\baur\b)\s*/i)
    .map((c) => normalizeCasualEdit(c.trim()))
    .filter(Boolean);

  if (clauses.length <= 1) {
    const single = applyNaturalCommand(base, normalizeCasualEdit(message), selectedId);
    return { project: single.project, changed: single.changed, steps: single.steps ?? [], reply: single.reply, play: single.play };
  }

  let current = base;
  let changed = false;
  let play: boolean | undefined;
  const steps: EngineAgentStep[] = [];
  const replies: string[] = [];

  for (const clause of clauses.slice(0, 6)) {
    const res = applyNaturalCommand(current, clause, selectedId);
    if (res.changed) {
      current = res.project;
      changed = true;
    }
    if (res.play !== undefined) play = res.play;
    if (res.steps?.length) steps.push(...res.steps);
    if (res.changed || res.play !== undefined) replies.push(res.reply);
  }

  if (!changed && play === undefined) {
    const fallback = applyNaturalCommand(base, normalizeCasualEdit(message), selectedId);
    return { project: fallback.project, changed: fallback.changed, steps: fallback.steps ?? [], reply: fallback.reply, play: fallback.play };
  }

  return { project: current, changed, steps, play, reply: replies.join(" ") };
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: "Please wait a few seconds before sending another message." }, { status: 429 });
    }

    const body = await request.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) return NextResponse.json({ error: "Tell RAYSTRA what you would like to build or change." }, { status: 400 });
    if (message.length > 12000) return NextResponse.json({ error: "Please keep your message under 12,000 characters." }, { status: 413 });

    const history: ChatItem[] = Array.isArray(body?.history)
      ? body.history
          .filter((item: any) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
          .slice(-8)
          .map((item: any) => ({ role: item.role, content: item.content.slice(0, 1500) }))
      : [];

    const existingProject: EngineProject | null =
      body?.project?.format === "raystra-project" ? migrateProject(body.project) : null;
    const selectedId = typeof body?.selectedId === "string" ? body.selectedId : undefined;

    if (greetingOnlyPattern.test(message)) {
      return NextResponse.json({
        reply: "Hey! Tell me the kind of game you want to create, or pick an idea below to start right away.",
        project: null,
        steps: [],
        suggestions: buildFollowUpSuggestions(null, false),
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    if (/\b(publish|launch|share link|game center)\b/i.test(message) && existingProject) {
      return NextResponse.json({
        reply: `"${existingProject.title}" is ready to publish. Choose an option below:`,
        project: null,
        steps: [],
        suggestions: [
          { label: "Publish Game", action: "publish" },
          { label: "Play First", action: "play" },
          { label: "Save Backup", action: "save" }
        ],
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    if (/\b(save|backup|download|export)\b/i.test(message) && existingProject) {
      return NextResponse.json({
        reply: `You can save a backup of "${existingProject.title}" or open it in Studio:`,
        project: null,
        steps: [],
        suggestions: [
          { label: "Save Backup (.json)", action: "save" },
          { label: "Import Project", action: "import" },
          { label: "Open Studio", action: "studio" }
        ],
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    const normalizedPrompt = normalizeCasualMessage(message);
    const hasGenre = genreHintPattern.test(normalizedPrompt);
    const hasCreateWord = createIntentPattern.test(message);
    const explicitNewGame = /\b(create|make|build|develop|design|generate|start|bana|banao|banana|banado|bana do)\b[\s\S]{0,60}\b(a|an|new|naya|similar|like|3d|2d|open world|gta)?[\s\S]{0,40}\b(game|world|city|simulator)\b/i.test(message);

    // CRITICAL FIX: Explicit new game creation ALWAYS takes priority over editing the old game!
    const isCreation = explicitNewGame || (hasCreateWord && hasGenre) || (hasGenre && !existingProject);
    const isEnhancement = !isCreation && Boolean(existingProject) && enhancementPattern.test(message);

    if (hasConfiguredLlmProvider() && process.env.RAYSTRA_AI_ENABLE_GAMES_PROVIDER !== "false") {
      const seedProject = isCreation
        ? (openWorldCityPattern.test(normalizedPrompt)
            ? buildAAAOpenWorldProject(normalizedPrompt, selectedId)
            : migrateProject(generateFromPrompt(normalizedPrompt)))
        : (existingProject ?? migrateProject(generateFromPrompt(normalizedPrompt)));

      const llmOpts = {
        temperature: 0.25,
        maxTokens: 2800,
        timeoutMs: 24000,
        maxModels: 3,
        messages: [
          { role: "system" as const, content: buildAgentSystemPrompt(seedProject, normalizedPrompt) },
          ...history,
          { role: "user" as const, content: message }
        ]
      };
      const llm = (await callRaystraLLMEnsemble(llmOpts)) ?? (await callRaystraLLM(llmOpts));

      if (llm && seedProject) {
        const parsed = extractJsonObject(llm.text);
        if (parsed) {
          const ops = Array.isArray(parsed.operations) ? parsed.operations : [];
          const exec = applyAgentOperations(seedProject, ops, selectedId);
          const replyText =
            typeof parsed.reply === "string" && parsed.reply.trim()
              ? parsed.reply.trim().slice(0, 4500)
              : exec.changed
              ? "Done! RAYSTRA built your update."
              : "Got it! What would you like to customize next?";

          const finalStage = isCreation
            ? await runUnifiedRaystraGameAgents(exec.project, normalizedPrompt, selectedId)
            : null;
          const finalProject = finalStage ? finalStage.project : exec.project;

          return NextResponse.json({
            reply: replyText,
            project: exec.changed || isCreation ? finalProject : null,
            steps: finalStage
              ? finalStage.steps
              : [
                  { label: "RAYSTRA World & Physics", detail: `${finalProject.title} (${finalProject.entities.length} objects)`, status: "done" },
                  { label: "RAYSTRA Live Runtime", detail: "Press Play: WASD move, E enter/exit cars, V 1st/3rd person view", status: "done" }
                ],
            suggestions: buildFollowUpSuggestions(finalProject, isCreation),
            changed: exec.changed || isCreation,
            play: exec.play,
            mode: "raystra-ai",
            created: isCreation
          });
        }
      }
    }

    if (isCreation) {
      // Dedicated GTA / Open World City builder
      if (openWorldCityPattern.test(normalizedPrompt)) {
        const stage1City = buildAAAOpenWorldProject(normalizedPrompt, selectedId);
        if (stage1City) {
          const unified = await runUnifiedRaystraGameAgents(stage1City, normalizedPrompt, selectedId);
          return NextResponse.json({
            reply: `Created your massive AAA Open World 3D game ("${unified.project.title}") with ${unified.project.entities.length} live 3D objects, ${unified.project.assets.length} CC0 assets, 8 drivable vehicles, living pedestrian crowds, dynamic physics props, and 4 district missions! Press Play: WASD move, E drive cars, Q shoot, T talk, V 1st/3rd camera.`,
            project: unified.project,
            blueprint: unified.blueprint,
            departmentTasks: unified.departmentTasks,
            gdevelopBlueprint: unified.gdevelopBlueprint,
            steps: unified.steps,
            suggestions: buildFollowUpSuggestions(unified.project, true),
            changed: true,
            mode: "raystra-ai",
            created: true
          });
        }
      }

      const baseProject = migrateProject(generateFromPrompt(normalizedPrompt));
      if (baseProject) {
        const repoOps = buildRepoAgentOperations(normalizedPrompt, baseProject.genre, baseProject.dimension);
        const enriched = applyAgentOperations(baseProject, repoOps as any[], selectedId);
        const project: EngineProject = {
          ...enriched.project,
          settings: {
            ...enriched.project.settings,
            quality: "ultra",
            shadows: true,
            exposure: 1.16
          }
        };

        const unified = await runUnifiedRaystraGameAgents(project, normalizedPrompt, selectedId);
        return NextResponse.json({
          reply: `Created your new ${unified.project.genre} ${unified.project.dimension} game ("${unified.project.title}") with ${unified.project.entities.length} live entities, ${unified.project.assets.length} CC0 3D assets, living crowd & vehicle physics, lighting, AI, and sound. Press Play to test (Q: shoot, V: 1st/3rd cam, E: cars, T: talk).`,
          project: unified.project,
          blueprint: unified.blueprint,
          departmentTasks: unified.departmentTasks,
          gdevelopBlueprint: unified.gdevelopBlueprint,
          steps: unified.steps,
          suggestions: buildFollowUpSuggestions(unified.project, true),
          changed: true,
          mode: "raystra-ai",
          created: true
        });
      }
    }

    if (existingProject && /\b(weapon|weapons|gun|guns|shoot|shooting|combat|blaster|rifle|sword|attack)\b/i.test(message) && !createIntentPattern.test(message)) {
      const weaponOps: Array<Record<string, unknown>> = [
        { op: "set_system", system: "physics", enabled: true },
        { op: "set_system", system: "ai", enabled: true },
        {
          op: "upsert_script",
          name: "PlayerCombatSystem.js",
          source: `// Active Ranged & Melee Combat System (Press Q in Play Mode to Fire)\nexport const combatConfig = { fireKey: "KeyQ", damage: 40, cooldownSec: 0.28, projectileSpeed: 28 };`
        }
      ];
      const hasEnemy = existingProject.entities.some((e) => e.kind === "enemy");
      if (!hasEnemy) {
        weaponOps.push({
          op: "add_entity",
          kind: "enemy",
          name: "Armed Rival Sentinel",
          x: 620,
          y: 336,
          z: 48,
          width: 34,
          height: 58,
          depth: 34,
          color: "#ef4444",
          role: "patrol",
          speed: 110,
          detectionRadius: 190,
          hearingRadius: 220,
          attackRange: 44,
          damage: 14
        });
      }
      const appliedCombat = applyAgentOperations(existingProject, weaponOps as any[], selectedId);
      const prod = orchestrateGameProduction(appliedCombat.project, message);
      return NextResponse.json({
        reply: `Equipped active combat loadout! Press Play and press Q to fire energy bolts at enemies (+50 Score per takedown).`,
        project: prod.project,
        blueprint: prod.blueprint,
        departmentTasks: prod.tasks,
        steps: [
          { label: "Weapon & Combat Loadout", detail: "Activated Q-key projectile combat, hit detection & enemy HP system", status: "done" }
        ],
        suggestions: buildFollowUpSuggestions(prod.project, false),
        changed: true,
        mode: "raystra-ai",
        created: false
      });
    }

    if (existingProject) {
      const surgical = applySurgicalProjectEdit(existingProject, message);
      if (surgical.applied) {
        const prod = orchestrateGameProduction(surgical.project, message);
        return NextResponse.json({
          reply: `${surgical.reply} What would you like to refine next?`,
          project: prod.project,
          blueprint: prod.blueprint,
          departmentTasks: prod.tasks,
          steps: [{ label: "RAYSTRA Surgical Project Update", detail: surgical.reply, status: "done" }],
          suggestions: buildFollowUpSuggestions(prod.project, false),
          changed: true,
          mode: "raystra-ai",
          created: false
        });
      }
    }

    if (existingProject && isEnhancement) {
      const upgraded = applyRealismAndEngineUpgrade(existingProject, message, selectedId);
      const prod = orchestrateGameProduction(upgraded.project, message);
      return NextResponse.json({
        reply: upgraded.reply,
        project: prod.project,
        blueprint: prod.blueprint,
        departmentTasks: prod.tasks,
        steps: upgraded.steps,
        suggestions: buildFollowUpSuggestions(prod.project, false),
        changed: true,
        mode: "raystra-ai",
        created: false
      });
    }

    if (existingProject) {
      const result = runCompoundLocalCommands(existingProject, message, selectedId);
      if (result.changed || result.play !== undefined) {
        return NextResponse.json({
          reply: `${result.reply} What would you like to do next?`,
          project: result.changed ? result.project : null,
          steps: [{ label: "RAYSTRA Live Update", detail: result.reply, status: "done" }],
          suggestions: buildFollowUpSuggestions(result.project, false),
          changed: result.changed,
          play: result.play,
          mode: "raystra-ai",
          created: false
        });
      }

      const polished = applyRealismAndEngineUpgrade(existingProject, message, selectedId);
      return NextResponse.json({
        reply: polished.reply,
        project: polished.project,
        steps: polished.steps,
        suggestions: buildFollowUpSuggestions(polished.project, false),
        changed: true,
        mode: "raystra-ai",
        created: false
      });
    }

    return NextResponse.json({
      reply: "Tell me what kind of game you want to create, or pick an option below:",
      project: null,
      steps: [],
      suggestions: buildFollowUpSuggestions(existingProject, false),
      changed: false,
      mode: "raystra-chat",
      created: false
    });
  } catch (error) {
    console.error("RAYSTRA Games AI error:", error);
    return NextResponse.json({ error: "RAYSTRA could not process that right now. Please try again." }, { status: 400 });
  }
}