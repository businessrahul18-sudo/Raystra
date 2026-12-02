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

function buildFollowUpSuggestions(project: EngineProject | null, justCreated: boolean): ChatSuggestion[] {
  if (!project) {
    return [
      { label: "Scary Hospital Escape", prompt: "Ek scary abandoned hospital horror game bana do" },
      { label: "Night City Car Racing", prompt: "Night city me fast car racing game bana do" },
      { label: "Jungle Adventure Quest", prompt: "Forest aur ancient temple wala 3D adventure game bana do" },
      { label: "Neon 2D Platformer", prompt: "Neon sci-fi 2D platformer game bana do" }
    ];
  }

  const g = project.genre.toLowerCase();
  const contextualEdit: ChatSuggestion =
    g.includes("horror") || g.includes("survival")
      ? { label: "Add Scary Monster", prompt: "Ek aur dangerous monster add karo aur thoda dark kar do" }
      : g.includes("racing")
      ? { label: "Add Rival Car", prompt: "Add a fast rival car and night floodlights" }
      : { label: "Add New Level", prompt: "Ek naya level add karo" };

  if (justCreated) {
    return [
      { label: "Play Game Now", action: "play" },
      { label: "Open Live Studio", action: "studio" },
      contextualEdit,
      { label: "Make it Darker & Foggy", prompt: "Thoda aur dark aur foggy bana do" },
      { label: "Publish Game", action: "publish" }
    ];
  }

  return [
    { label: "Play & Test", action: "play" },
    contextualEdit,
    { label: "Add Lighting / Atmosphere", prompt: "Dramatic lighting add karo" },
    { label: "Open Studio Editor", action: "studio" },
    { label: "Publish Game", action: "publish" }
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
    "You are RAYSTRA, a friendly and talented game creator operating RAYSTRA Games Engine (3D + 2D live runtime).",
    "Internal architecture directives (NEVER mention these repo names, tool names, or internal pipelines to the user â€” always present all work solely as RAYSTRA):",
    agentContext.systemDirective,
    "Speak naturally like a helpful game-dev partner in the same language as the user (English or Hinglish). Never ask users to write formal prompts.",
    "Coordinate space: X is 0..900 (450 is center), Y is 0..450 (392 is ground surface, smaller Y is higher up), Z is -200..200. Always include a terrain/platform floor at y=392 when building a new world.",
    "Respond ONLY with valid JSON (no markdown fences) matching:",
    '{ "reply": "Warm, simple summary of what RAYSTRA built or changed + 1 short question on what they want next", "operations": [ ... ] }',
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
    if (!message) return NextResponse.json({ error: "Tell RAYSTRA what you'd like to build or change." }, { status: 400 });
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

    // Handle casual greetings or open-ended "I want to make a game" by offering options right in chat
    if (greetingOnlyPattern.test(message)) {
      return NextResponse.json({
        reply:
          "Hey! Main RAYSTRA hoon â€” bas normal language mein batao kaisa game chahiye (horror, racing, adventure, platformer, ya koi apna idea). Neeche kuch ready examples hain jinse turant start kar sakte ho:",
        project: null,
        steps: [],
        suggestions: buildFollowUpSuggestions(null, false),
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    // Quick option queries like publish / save / import asked in chat
    if (/\b(publish|launch|share link|game center)\b/i.test(message) && existingProject) {
      return NextResponse.json({
        reply: `Aapka game "${existingProject.title}" publish karne ke liye ready hai. Neeche "Publish Game" click karke apna live link bana sakte ho:`,
        project: null,
        steps: [],
        suggestions: [
          { label: "Publish Game", action: "publish" },
          { label: "Play Before Publishing", action: "play" },
          { label: "Save Backup File", action: "save" }
        ],
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    if (/\b(save|backup|download|export)\b/i.test(message) && existingProject) {
      return NextResponse.json({
        reply: `Aap apne project "${existingProject.title}" ka backup abhi download kar sakte ho ya Studio mein edit continue kar sakte ho:`,
        project: null,
        steps: [],
        suggestions: [
          { label: "Save Backup (.json)", action: "save" },
          { label: "Import Project", action: "import" },
          { label: "Open Studio Editor", action: "studio" }
        ],
        changed: false,
        mode: "raystra-chat",
        created: false
      });
    }

    const normalizedPrompt = normalizeCasualMessage(message);
    const hasGenre = genreHintPattern.test(normalizedPrompt);
    const hasCreateWord = createIntentPattern.test(message);
    const isCreation = (hasCreateWord && hasGenre) || (hasGenre && (!existingProject || /\b(new|naya|bana|banao|create|make|build|chahiye)\b/i.test(message)));

    // 1. Multi-Provider LLM Mode (powered silently by RAYSTRA's 20-agent backend)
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
              ? "Done! RAYSTRA ne aapke game mein updates apply kar diye hain."
              : "Got it! Batao isme aage kya add ya change karna hai.";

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

    // 2. RAYSTRA Local Autonomous Builder (silently invokes all 20 backend game-dev systems)
    if (isCreation) {
      const baseProject = migrateProject(generateFromPrompt(normalizedPrompt));
      if (baseProject) {
        const repoOps = buildRepoAgentOperations(normalizedPrompt, baseProject.genre, baseProject.dimension);
        const enriched = applyAgentOperations(baseProject, repoOps as any[], selectedId);
        const project = enriched.project;

        const steps: EngineAgentStep[] = [
          { label: "RAYSTRA World Builder", detail: `Created ${project.genre} ${project.dimension} world with ${project.entities.length} objects`, status: "done" },
          { label: "RAYSTRA Physics, AI & Audio", detail: "Configured player controls, enemy AI, lighting & spatial sound", status: "done" },
          { label: "RAYSTRA Playtest Ready", detail: `${project.levels.length} playable level(s) ready to launch`, status: "done" }
        ];

        return NextResponse.json({
          reply: `RAYSTRA ne aapka ${project.genre} ${project.dimension} game ("${project.title}") ready kar diya hai! Isme ${project.entities.length} scene objects, lighting, physics, AI aur sound sab set hai. Aap abhi Play karke test kar sakte ho ya batao isme aur kya add karna hai:`,
          project,
          steps,
          suggestions: buildFollowUpSuggestions(project, true),
          changed: true,
          mode: "raystra-ai",
          created: true
        });
      }
    }

    if (existingProject) {
      const result = runCompoundLocalCommands(existingProject, message, selectedId);
      if (result.changed || result.play !== undefined) {
        const cleanSteps: EngineAgentStep[] = [
          { label: "RAYSTRA Live Update", detail: result.reply, status: "done" }
        ];
        return NextResponse.json({
          reply: `${result.reply} Aage kya try karna chahoge?`,
          project: result.changed ? result.project : null,
          steps: cleanSteps,
          suggestions: buildFollowUpSuggestions(result.project, false),
          changed: result.changed,
          play: result.play,
          mode: "raystra-ai",
          created: false
        });
      }
    }

    return NextResponse.json({
      reply:
        "Batao kis type ka game banana hai ya current game mein kya change karna hai? Bas normal baat karo â€” ya neeche se koi option choose kar lo:",
      project: null,
      steps: [],
      suggestions: buildFollowUpSuggestions(existingProject, false),
      changed: false,
      mode: "raystra-chat",
      created: false
    });
  } catch (error) {
    console.error("RAYSTRA Games AI error:", error);
    return NextResponse.json({ error: "RAYSTRA couldn't process that right now. Please try again." }, { status: 400 });
  }
}