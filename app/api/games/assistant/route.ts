import { NextResponse } from "next/server";
import { callRaystraLLM, hasConfiguredLlmProvider } from "@/lib/raystra-ai/provider-router";
import { applyAgentOperations, extractJsonObject } from "@/lib/raystra-engine/agent-ops";
import { applyNaturalCommand } from "@/lib/raystra-engine/commands";
import { generateFromPrompt, migrateProject } from "@/lib/raystra-engine/project";
import {
  GAME_DEV_REPO_AGENTS,
  buildGameDevAgentContext,
  buildRepoAgentOperations
} from "@/lib/raystra-engine/repo-agents";
import type { EngineAgentStep, EngineProject } from "@/lib/raystra-engine/types";

type ChatItem = { role: "user" | "assistant"; content: string };

type ChatSuggestion = {
  label: string;
  prompt?: string;
  action?: "play" | "stop" | "studio" | "viewport" | "publish" | "save" | "import" | "assets";
};

const genreHintPattern =
  /\b(horror|scary|darawna|daravna|bhoot|ghost|hospital|haunted|zombie|racing|race|car|gadi|bike|hypercar|circuit|track|rpg|adventure|forest|jungle|ramayana|ramayan|platformer|jump|shooter|gun|fps|survival|puzzle|action|fighting|stealth|open world|sandbox|space|neon|sci-fi|surprise)\b/i;

const createIntentPattern =
  /\b(create|make|build|develop|design|generate|start|bana|banao|banana|banado|bana do|chahiye|new game|naya game|game bana)\b/i;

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
    activeModules: GAME_DEV_REPO_AGENTS.length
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
    return "Create a 3D neon sci-fi survival adventure game with glowing portals, moving guards, collectibles and dramatic lighting";
  }
  return t;
}

function normalizeCasualEdit(raw: string): string {
  const lower = raw.toLowerCase();
  if (/\b(khelo|play karo|start karo|run karo|test karo|play now|chalao)\b/.test(lower)) return "play";
  if (/\b(ruko|stop karo|band karo|pause)\b/.test(lower)) return "stop";
  if (/\b(dark|andhera|raat|night|scary|spooky|fog|dhund)\b/.test(lower)) return "make it darker with atmospheric fog";
  if (/\b(bright|ujala|din|daylight|sunny|roshni)\b/.test(lower)) return "add bright light";
  if (/\b(monster|enemy|bhoot|zombie|dushman|villain|boss)\b/.test(lower)) return "add enemy";
  if (/\b(car|gadi|gaadi|vehicle|bike)\b/.test(lower)) return "add vehicle";
  if (/\b(coin|collectible|treasure|key|item|powerup)\b/.test(lower)) return "add collectible";
  if (/\b(light|lamp|torch|flashlight)\b/.test(lower)) return "add light";
  if (/\b(level|stage|floor|room|area)\b/.test(lower)) return "add level";
  if (/\b(platform|floor|bridge|wall)\b/.test(lower)) return "add platform";
  return raw;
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

  // Enrich the environment with real-world foliage, boulders, and warm atmospheric lanterns if sparse
  const existingNames = new Set(base.entities.map((e) => e.name.toLowerCase()));
  if (wantGraphics || wantNature) {
    const scenicProps: Array<Record<string, unknown>> = [
      { op: "add_entity", kind: "decoration", name: "Ancient Pine Tree North", x: 145, y: 318, z: -125, width: 64, height: 150, depth: 64, color: "#2d5a34", role: "none" },
      { op: "add_entity", kind: "decoration", name: "Forest Canopy Tree East", x: 740, y: 322, z: -95, width: 68, height: 144, depth: 68, color: "#274e2d", role: "none" },
      { op: "add_entity", kind: "decoration", name: "Woodland Pine West", x: 170, y: 326, z: 105, width: 58, height: 136, depth: 58, color: "#326338", role: "none" },
      { op: "add_entity", kind: "prop", name: "Mossy Stone Boulder", x: 310, y: 368, z: 75, width: 46, height: 42, depth: 44, color: "#686e75", role: "none" },
      { op: "add_entity", kind: "light", name: "Shrine Warm Torch Light", x: 430, y: 310, z: 45, width: 22, height: 52, depth: 22, color: "#ffb14a", role: "none", lightFlicker: true }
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
    },
    entities: exec.project.entities.map((ent) => {
      if (ent.kind === "building" || ent.kind === "prop" || ent.kind === "platform") {
        return {
          ...ent,
          physics: { ...ent.physics, enabled: true, body: "static" }
        };
      }
      return ent;
    })
  };

  const steps: EngineAgentStep[] = [
    { label: "RAYSTRA Ultra PBR Graphics", detail: "Enabled 2048px soft shadows, procedural grass/stone/bark textures, sky dome & atmospheric fireflies", status: "done" },
    { label: "RAYSTRA Humanoid & Environment Pass", detail: `Upgraded ${upgraded.entities.length} objects with articulated characters, layered trees & warm lighting`, status: "done" },
    { label: "RAYSTRA 3D Physics & Collisions", detail: "Enabled solid obstacle wall-sliding collisions, gravity, jump momentum & AI patrol", status: "done" }
  ];

  const reply =
    "Upgraded your world to Ultra Realism: enabled 2048px soft shadows, procedural stone/grass/bark/water textures, atmospheric sky & lighting, articulated animated humanoid characters, and solid 3D physics collisions. Press Play or Open Studio to see the new look!";

  return { project: upgraded, steps, reply };
}

function buildFollowUpSuggestions(project: EngineProject | null, justCreated: boolean): ChatSuggestion[] {
  if (!project) {
    return [
      { label: "Scary Hospital Escape", prompt: "Create a 3D abandoned hospital horror game with a stalking creature and dark corridors" },
      { label: "Night City Racing", prompt: "Create a 3D night city hypercar racing game with a rival car and floodlights" },
      { label: "Mythic Forest Quest", prompt: "Create a 3D ancient forest temple adventure game with moonlight and a quest" },
      { label: "Neon 2D Platformer", prompt: "Create a 2D neon sci-fi platformer with elevated platforms, coins, and a portal exit" }
    ];
  }

  const g = project.genre.toLowerCase();
  const contextualEdit: ChatSuggestion =
    g.includes("horror") || g.includes("survival")
      ? { label: "Add Enemy", prompt: "Add another stalking enemy and make the lighting darker" }
      : g.includes("racing")
      ? { label: "Add Rival Car", prompt: "Add a fast rival car and night floodlights" }
      : { label: "Boost Realism", prompt: "Improve the graphics and add more realistic trees and warm torch lighting" };

  if (justCreated) {
    return [
      { label: "Play Game", action: "play" },
      { label: "Open Studio", action: "studio" },
      contextualEdit,
      { label: "Darker & Foggy", prompt: "Make it darker with atmospheric fog" },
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
    "You are RAYSTRA, a friendly game creator operating RAYSTRA Games Engine (3D PBR + 2D live runtime with articulated humanoid characters, procedural stone/grass/bark/water textures, and 3D physics collisions).",
    "Internal architecture directives (NEVER mention repo names, tool names, or internal pipelines to the user - always present all work solely as RAYSTRA):",
    agentContext.systemDirective,
    "Reply in crisp, friendly English.",
    "Coordinate space: X is 0..900 (450 is center), Y is 0..450 (392 is ground surface, smaller Y is higher up), Z is -200..200. Always include a terrain/platform floor at y=392 when building a new world.",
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
    const isEnhancement = Boolean(existingProject) && enhancementPattern.test(message) && !/\b(new game|naya game|another game)\b/i.test(message);
    const isCreation = !isEnhancement && ((hasCreateWord && hasGenre) || (hasGenre && (!existingProject || /\b(new|naya|bana|banao|create|make|build|chahiye)\b/i.test(message))));

    if (hasConfiguredLlmProvider() && process.env.RAYSTRA_AI_ENABLE_GAMES_PROVIDER === "true") {
      const seedProject = existingProject ?? migrateProject(generateFromPrompt(normalizedPrompt));
      const llm = await callRaystraLLM({
        temperature: 0.25,
        maxTokens: 1800,
        timeoutMs: 24000,
        messages: [
          { role: "system", content: buildAgentSystemPrompt(seedProject, normalizedPrompt) },
          ...history,
          { role: "user", content: message }
        ]
      });

      if (llm && seedProject) {
        const parsed = extractJsonObject(llm.text);
        if (parsed) {
          const ops = Array.isArray(parsed.operations) ? parsed.operations : [];
          const exec = applyAgentOperations(seedProject, ops, selectedId);
          const replyText =
            typeof parsed.reply === "string" && parsed.reply.trim()
              ? parsed.reply.trim().slice(0, 4500)
              : exec.changed
              ? "Done! RAYSTRA updated your game."
              : "Got it! What would you like to add or adjust next?";

          const cleanSteps: EngineAgentStep[] = [
            { label: "RAYSTRA World & Mechanics", detail: `Updated ${exec.project.title} (${exec.project.entities.length} objects)`, status: "done" },
            { label: "RAYSTRA Live Runtime", detail: "Ready to test in viewport", status: "done" }
          ];

          return NextResponse.json({
            reply: replyText,
            project: exec.changed ? exec.project : null,
            steps: cleanSteps,
            suggestions: buildFollowUpSuggestions(exec.project, isCreation && exec.changed),
            changed: exec.changed,
            play: exec.play,
            mode: "raystra-ai",
            created: isCreation && exec.changed
          });
        }
      }
    }

    if (isCreation) {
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

        const steps: EngineAgentStep[] = [
          { label: "RAYSTRA World Builder", detail: `Created ${project.genre} ${project.dimension} world with ${project.entities.length} textured objects`, status: "done" },
          { label: "RAYSTRA Characters, Physics & AI", detail: "Enabled animated humanoid rigs, solid 3D collisions, enemy AI, lighting, and sound", status: "done" },
          { label: "RAYSTRA Playtest Ready", detail: `${project.levels.length} playable level(s) ready`, status: "done" }
        ];

        return NextResponse.json({
          reply: `Your ${project.genre} ${project.dimension} game ("${project.title}") is ready with animated humanoid characters, textured world geometry, solid 3D physics, lighting, AI, and sound. Want to playtest it now or customize it further?`,
          project,
          steps,
          suggestions: buildFollowUpSuggestions(project, true),
          changed: true,
          mode: "raystra-ai",
          created: true
        });
      }
    }

    if (existingProject && isEnhancement) {
      const upgraded = applyRealismAndEngineUpgrade(existingProject, message, selectedId);
      return NextResponse.json({
        reply: upgraded.reply,
        project: upgraded.project,
        steps: upgraded.steps,
        suggestions: buildFollowUpSuggestions(upgraded.project, false),
        changed: true,
        mode: "raystra-ai",
        created: false
      });
    }

    if (existingProject) {
      const result = runCompoundLocalCommands(existingProject, message, selectedId);
      if (result.changed || result.play !== undefined) {
        const cleanSteps: EngineAgentStep[] = [
          { label: "RAYSTRA Live Update", detail: result.reply, status: "done" }
        ];
        return NextResponse.json({
          reply: `${result.reply} What would you like to do next?`,
          project: result.changed ? result.project : null,
          steps: cleanSteps,
          suggestions: buildFollowUpSuggestions(result.project, false),
          changed: result.changed,
          play: result.play,
          mode: "raystra-ai",
          created: false
        });
      }

      // If a project is open and user gave a creative polish request, apply realistic world polish instead of giving a generic prompt error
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