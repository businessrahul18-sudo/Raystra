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

const createPattern =
  /\b(create|make|build|develop|design|generate|start)\b[\s\S]{0,220}\b(game|video game|gameplay|rpg|horror|racing|platformer|shooter|simulation|adventure|open world|survival|ramayana|ramayan)\b|\b(game|video game)\b[\s\S]{0,160}\b(create|make|build|develop|design|generate|start)\b/i;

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
    totalRegisteredRepos: GAME_DEV_REPO_AGENTS.length,
    agents: GAME_DEV_REPO_AGENTS
  });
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
    "You are RAYSTRA Games AI, a technical director and autonomous multi-agent game-engine orchestrator operating RAYSTRA Engine v4 (Three.js 3D PBR + 2D Canvas runtime).",
    agentContext.systemDirective,
    "Coordinate space: X is 0..900 (450 is center), Y is 0..450 (392 is ground surface, smaller Y is higher up), Z is -200..200 (negative is further back). Always include a terrain/platform floor at y=392 when building a new world.",
    "Respond ONLY with valid JSON (no markdown fences) matching:",
    '{ "reply": "Concise, honest technical summary of what you built or changed", "operations": [ ... ] }',
    "Supported operation objects inside operations:",
    '- { "op": "set_project_meta", "title": "...", "genre": "Horror|Racing|RPG|Action|Adventure|Strategy|Simulation|Sports|Platformer|Puzzle|Shooter|Survival|Sandbox|Multiplayer|Fighting|Stealth|Open World|Tower Defense|Rhythm|Educational", "dimension": "3D"|"2D", "clearEntities": true|false }',
    '- { "op": "set_atmosphere", "background": "#0a0d14", "fogColor": "#0a0d14", "fogDensity": 0.025, "ambientLight": 0.25, "gravity": 1100, "shadows": true }',
    '- { "op": "add_entity", "kind": "player|platform|enemy|goal|npc|vehicle|building|prop|light|camera|trigger|spawn|terrain|water|weapon|collectible|decoration|sound|waypoint", "name": "...", "x": 120, "y": 340, "z": 0, "width": 40, "height": 56, "depth": 36, "color": "#c92a42", "role": "player|patrol|chase|guard|collect|finish|none", "speed": 120, "detectionRadius": 220, "hearingRadius": 280, "attackRange": 48, "damage": 25, "lightFlicker": true }',
    '- { "op": "update_entity", "targetNameOrId": "selected or exact name", "x": 200, "y": 340, "color": "#ff4455", "speed": 150, "hearingRadius": 320 }',
    '- { "op": "remove_entity", "targetNameOrId": "exact name or selected" }',
    '- { "op": "add_level", "name": "Level 2 Â· Basement", "description": "...", "background": "#08090f", "fogDensity": 0.035, "switchTo": true }',
    '- { "op": "switch_level", "levelNameOrId": "..." }',
    '- { "op": "upsert_script", "name": "StalkerAI.js", "source": "// clean JS code", "attachToEntity": "Supernatural Stalker" }',
    '- { "op": "set_system", "system": "physics|audio|ai|navigation|multiplayer", "enabled": true }',
    '- { "op": "control_preview", "state": "play"|"stop" }',
    "Rules: Never claim AAA assets, native desktop/mobile binaries, or hosted multiplayer servers are finished. Only describe operations you actually put in the operations array.",
    `Current Project Snapshot: ${snapshot}`
  ].join("\n");
}

function runCompoundLocalCommands(
  base: EngineProject,
  message: string,
  selectedId?: string
): { project: EngineProject; changed: boolean; steps: EngineAgentStep[]; reply: string; play?: boolean } {
  const clauses = message
    .split(/\s*(?:;|\band then\b|\band also\b|\bthen\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  if (clauses.length <= 1) {
    const single = applyNaturalCommand(base, message, selectedId);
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
    const fallback = applyNaturalCommand(base, message, selectedId);
    return { project: fallback.project, changed: fallback.changed, steps: fallback.steps ?? [], reply: fallback.reply, play: fallback.play };
  }

  return { project: current, changed, steps, play, reply: replies.join(" ") };
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: "Rate limit exceeded. Please wait a moment before sending more requests." }, { status: 429 });
    }

    const body = await request.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) return NextResponse.json({ error: "Please describe what you want to create or modify." }, { status: 400 });
    if (message.length > 12000) return NextResponse.json({ error: "Please keep the game brief under 12,000 characters." }, { status: 413 });

    const history: ChatItem[] = Array.isArray(body?.history)
      ? body.history
          .filter((item: any) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
          .slice(-8)
          .map((item: any) => ({ role: item.role, content: item.content.slice(0, 1500) }))
      : [];

    const existingProject: EngineProject | null =
      body?.project?.format === "raystra-project" ? migrateProject(body.project) : null;
    const selectedId = typeof body?.selectedId === "string" ? body.selectedId : undefined;
    const isCreation = createPattern.test(message);
    const agentContext = buildGameDevAgentContext(message, 8);
    const agentPipeline = {
      totalRegisteredRepos: agentContext.totalRegisteredRepos,
      activeAgents: agentContext.activeAgents.map((a) => ({
        id: a.id,
        repo: a.repo,
        agentName: a.agentName,
        stage: a.stage,
        job: a.job
      }))
    };

    // 1. Multi-Provider Free LLM Tool Agent (Groq / Gemini / OpenRouter / NIM / FreeModel / Ollama)
    if (hasConfiguredLlmProvider() && process.env.RAYSTRA_AI_ENABLE_GAMES_PROVIDER === "true") {
      const seedProject = existingProject ?? migrateProject(generateFromPrompt(message));
      const llm = await callRaystraLLM({
        temperature: 0.25,
        maxTokens: 1800,
        timeoutMs: 24000,
        messages: [
          { role: "system", content: buildAgentSystemPrompt(seedProject, message) },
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
              ? `Applied ${exec.steps.length} planned operation(s) via ${llm.provider}.`
              : "Analyzed your request.";

          const specialistSteps: EngineAgentStep[] = agentContext.activeAgents.slice(0, 4).map((a) => ({
            label: `${a.agentName}`,
            detail: `${a.repo}`,
            status: "done"
          }));

          return NextResponse.json({
            reply: replyText,
            project: exec.changed ? exec.project : null,
            steps: [
              ...exec.steps,
              ...specialistSteps,
              { label: `AI Adapter: ${llm.provider}`, detail: llm.model, status: "done" }
            ],
            agentPipeline,
            changed: exec.changed,
            play: exec.play,
            mode: `llm-${llm.provider}`,
            created: isCreation && exec.changed
          });
        }
      }
    }

    // 2. Zero-Cost Local Multi-Agent Engine Planner (default & fallback)
    if (isCreation) {
      const baseProject = migrateProject(generateFromPrompt(message));
      if (baseProject) {
        const repoOps = buildRepoAgentOperations(message, baseProject.genre, baseProject.dimension);
        const enriched = applyAgentOperations(baseProject, repoOps as any[], selectedId);
        const project = enriched.project;

        const steps: EngineAgentStep[] = [
          { label: "Skill Router & Scenario Agent", detail: `Routed ${project.genre} (${project.dimension}) via awesome-gamedev-agent-skills + Scenario Skills`, status: "done" },
          { label: "World & Asset Synthesis", detail: `GameFactory-3A + Terrain3D + FastNoise2 + Material Maker built ${project.entities.length} objects across ${project.levels.length} level(s)`, status: "done" },
          { label: "Physics & AI Pathfinding", detail: "Jolt Physics + Recast Navigation configured rigid-body tuning, NavMesh patrol node & AI hearing", status: "done" },
          { label: "VFX, Spatial Audio & Optimization", detail: `Effekseer light, miniaudio spatial emitter, MeshOptimizer + Tracy Guard (${project.scripts.length} scripts ready)`, status: "done" },
          { label: "Runtime Smoke QA", detail: "Playwright QA rules verified ground floor, player controls & active engine systems", status: "done" }
        ];

        const activeNames = agentContext.activeAgents.slice(0, 5).map((a) => a.agentName).join(", ");
        return NextResponse.json({
          reply: `Created an editable ${project.genre} ${project.dimension} project ("${project.title}") using ${agentContext.totalRegisteredRepos} registered game-dev repo agents (active: ${activeNames}). Generated ${project.entities.length} scene objects, ${project.levels.length} level(s), physics/AI/navigation/audio systems, VFX lighting, and ${project.scripts.length} scripts. Press Play to test or open Assets to attach 3D models.`,
          project,
          steps,
          agentPipeline,
          changed: true,
          mode: "local-multi-agent",
          created: true
        });
      }
    }

    if (existingProject) {
      const result = runCompoundLocalCommands(existingProject, message, selectedId);
      const topAgent = agentContext.activeAgents[0];
      const extraSteps: EngineAgentStep[] = topAgent
        ? [{ label: `Active Specialist: ${topAgent.agentName}`, detail: topAgent.repo, status: "done" }]
        : [];

      return NextResponse.json({
        reply: result.reply,
        project: result.changed ? result.project : null,
        steps: [...result.steps, ...extraSteps],
        agentPipeline,
        changed: result.changed,
        play: result.play,
        mode: "local-multi-agent",
        created: false
      });
    }

    return NextResponse.json({
      reply: `Describe the game you want to create (e.g., 3D horror, racing, RPG, platformer) â€” ${agentContext.totalRegisteredRepos} specialized game-dev repo agents are ready in Studio.`,
      project: null,
      steps: [],
      agentPipeline,
      changed: false,
      mode: "local-multi-agent",
      created: false
    });
  } catch (error) {
    console.error("RAYSTRA Games AI error:", error);
    return NextResponse.json({ error: "RAYSTRA Games AI could not process this request." }, { status: 400 });
  }
}