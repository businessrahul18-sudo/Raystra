"use client";

import Link from "next/link";
import { RAYSTRA_SOFTWARE_BILL_OF_MATERIALS } from "@/lib/raystra-engine/license-sbom";
import { runAutomatedQaValidation, type QaValidationReport } from "@/lib/raystra-engine/qa-validator";
import RaystraLogo from "@/components/RaystraLogo";
import "@/app/raystra-redesign.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  EyeOff,
  Flashlight,
  FolderOpen,
  Heart,
  Layers,
  LayoutPanelLeft,
  Maximize2,
  MessageSquare,
  Play,
  Plus,
  Redo2,
  Rocket,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX
} from "lucide-react";
import { engineAudio } from "../lib/raystra-engine/audio";
import { generateGameBlueprint, type DepartmentTask, type GameBlueprint } from "../lib/raystra-engine/game-blueprint";
import { exportGodot4ZipArchive } from "../lib/raystra-engine/godot-exporter";
import { getSupabaseClient } from "../lib/supabase";
import { applyNaturalCommand } from "../lib/raystra-engine/commands";
import { exportStandaloneWebBuild } from "../lib/raystra-engine/exporter";
import {
  createRuntimeId,
  createStarterProject,
  downloadProject,
  entityKinds,
  generateFromPrompt,
  genres,
  migrateProject,
  validateProject
} from "../lib/raystra-engine/project";
import { renderScene3D, type RuntimeTelemetry } from "../lib/raystra-engine/renderer3d";
import { deleteAssetBlob, saveAssetBlob } from "../lib/raystra-engine/storage";
import type {
  EngineAgentStep,
  EngineAsset,
  EngineChatMessage,
  EngineEntity,
  EngineEntityKind,
  EngineProject
} from "../lib/raystra-engine/types";
import GamePublishModal from "./GamePublishModal";
import "../app/games-studio/engine/engine.css";

const AUTOSAVE_KEY = "raystra-engine-autosave-v4";

const kindLabels: Record<EngineEntityKind, string> = {
  player: "Player", platform: "Platform", enemy: "Enemy", goal: "Goal", npc: "NPC",
  vehicle: "Vehicle", building: "Building", prop: "Prop", light: "Light", camera: "Camera",
  trigger: "Trigger", spawn: "Spawn", terrain: "Terrain", water: "Water", weapon: "Weapon",
  collectible: "Collectible", projectile: "Projectile", decoration: "Decoration",
  sound: "Audio", volume: "Volume", waypoint: "Waypoint", ui: "UI"
};

type ChatSuggestion = {
  label: string;
  prompt?: string;
  action?: "play" | "stop" | "studio" | "viewport" | "publish" | "save" | "import" | "assets";
};

type WorkbenchMessage = EngineChatMessage & {
  suggestions?: ChatSuggestion[];
};

const STARTER_PROMPTS = [
  {
    title: "Open World City (GTA Style)",
    tag: "3D Open World",
    prompt: "Create a 3D GTA style open world city game with multiple cars, missions, 1st and 3rd person views, and realistic physics."
  },
  {
    title: "Scary Hospital Escape",
    tag: "3D Horror",
    prompt: "Create a 3D abandoned hospital horror game with a stalking creature and dark corridors."
  },
  {
    title: "Night City Car Racing",
    tag: "3D Racing",
    prompt: "Create a 3D night highway racing game with a rival car and glowing floodlights."
  },
  {
    title: "Mythic Forest Quest",
    tag: "3D Adventure",
    prompt: "Create a 3D ancient forest shrine adventure game under moonlight."
  },
  {
    title: "Neon 2D Platformer",
    tag: "2D Action",
    prompt: "Create a 2D neon sci-fi platformer with elevated jumps, coins, and a portal exit."
  }
];
const freshProject = () => createStarterProject();

function makeMessage(
  role: EngineChatMessage["role"],
  content: string,
  status: EngineChatMessage["status"] = "done",
  steps?: EngineAgentStep[],
  suggestions?: ChatSuggestion[]
): WorkbenchMessage {
  return { id: createRuntimeId("chat"), role, content, createdAt: Date.now(), status, steps, suggestions };
}
type StudioMode = "chat" | "studio" | "viewport";
type DrawerTab = "scene" | "inspector" | "assets" | "systems" | "code" | "build";

export default function RaystraEngineWorkbench({ initialMode = "chat" }: { initialMode?: StudioMode }) {
  const [project, setProject] = useState<EngineProject>(freshProject);
  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("scene");
  const [selected, setSelected] = useState("starter-player");
  const [playing, setPlaying] = useState(false);
  const [playSession, setPlaySession] = useState(0);
  const [muted, setMuted] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [blueprint, setBlueprint] = useState<GameBlueprint | null>(null);
  const [deptTasks, setDeptTasks] = useState<DepartmentTask[]>([]);
  const [workerHealth, setWorkerHealth] = useState<Record<string, any> | null>(null);
  const [cloudProjectId, setCloudProjectId] = useState<string | null>(null);
  const [cloudProjects, setCloudProjects] = useState<Array<any>>([]);
  const [cloudVersions, setCloudVersions] = useState<Array<any>>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  const getAuthToken = async (): Promise<string | null> => {
    try {
      const { data } = await getSupabaseClient().auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  };

  const refreshCloudProjects = async (activeId?: string | null) => {
    const token = await getAuthToken();
    if (!token) return;
    try {
      const res = await fetch("/api/games/projects", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (Array.isArray(data.projects)) setCloudProjects(data.projects);

      const targetId = activeId ?? cloudProjectId;
      if (targetId) {
        const vRes = await fetch(`/api/games/projects?projectId=${encodeURIComponent(targetId)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const vData = await vRes.json();
        if (Array.isArray(vData.versions)) setCloudVersions(vData.versions);
      }
    } catch {
      // ignore offline
    }
  };

  const syncProjectToCloud = async (proj: EngineProject, bp: GameBlueprint | null, note = "Manual save") => {
    const token = await getAuthToken();
    if (!token) {
      setNotice("Sign in to save & version projects in Supabase Cloud");
      return;
    }
    setCloudSyncing(true);
    try {
      const res = await fetch("/api/games/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          projectId: cloudProjectId,
          project: proj,
          blueprint: bp ?? generateGameBlueprint(proj, proj.description),
          note
        })
      });
      const data = await res.json();
      if (data?.saved && data?.project?.id) {
        setCloudProjectId(data.project.id);
        setNotice(`Saved "${data.project.title}" (v${data.project.active_version}) to Cloud`);
        await refreshCloudProjects(data.project.id);
      } else if (data?.error) {
        setNotice(data.error);
      }
    } catch {
      setNotice("Could not sync project to cloud");
    } finally {
      setCloudSyncing(false);
    }
  };
  const [busy, setBusy] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<WorkbenchMessage[]>([]);
  const [notice, setNotice] = useState("Ready");
  const [runtimeError, setRuntimeError] = useState("");
  const [entitySearch, setEntitySearch] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [polyQuery, setPolyQuery] = useState("lantern");
  const [polyResults, setPolyResults] = useState<Array<{ slug: string; name: string; categories: string[]; thumb: string }>>([]);
  const [polyLoading, setPolyLoading] = useState(false);
  const [polyApplying, setPolyApplying] = useState("");

  const searchPolyHaven = async (term = polyQuery) => {
    setPolyLoading(true);
    try {
      const res = await fetch(`/api/games/assets?q=${encodeURIComponent(term.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Asset search failed");
      setPolyResults(Array.isArray(data.items) ? data.items : []);
      setNotice(`Found ${data.total ?? 0} free CC0 3D model(s) on Poly Haven`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not load Poly Haven 3D catalog");
    } finally {
      setPolyLoading(false);
    }
  };

  const applyPolyHavenModel = async (item: { slug: string; name: string }, spawnNew: boolean) => {
    setPolyApplying(item.slug);
    try {
      const res = await fetch(`/api/games/assets?slug=${encodeURIComponent(item.slug)}`);
      const data = await res.json();
      if (!res.ok || !data.gltfUrl) throw new Error(data.error || "Could not resolve glTF URL");

      if (!spawnNew && chosen) {
        patchEntity(chosen.id, { assetUrl: data.gltfUrl, mesh: "gltf" });
        setNotice(`Applied CC0 3D model “${item.name}” to ${chosen.name}`);
      } else {
        const addedRes = applyNaturalCommand(projectRef.current, "add prop", selected);
        const nextProj = addedRes.project;
        const newest = nextProj.entities[nextProj.entities.length - 1];
        if (newest) {
          newest.name = item.name;
          newest.assetUrl = data.gltfUrl;
          newest.mesh = "gltf";
          newest.width = 54;
          newest.height = 54;
          newest.depth = 54;
          commit(nextProj, `Spawned CC0 3D model “${item.name}” in scene`);
          setSelected(newest.id);
        }
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to load 3D model");
    } finally {
      setPolyApplying("");
    }
  };
  const [addKind, setAddKind] = useState<EngineEntityKind>("enemy");
  const [history, setHistory] = useState<EngineProject[]>([]);
  const [future, setFuture] = useState<EngineProject[]>([]);
  const [telemetry, setTelemetry] = useState<RuntimeTelemetry>({
    fps: 60,
    health: 100,
    maxHealth: 100,
    score: 0,
    inventory: [],
    flashlightOn: false,
    stealth: false,
    enemyStates: [],
    status: "editor"
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projectRef = useRef(project);
  const playingRef = useRef(playing);
  const keysRef = useRef(new Set<string>());
  const rt2DRef = useRef({ x: 90, y: 290, vx: 0, vy: 0, grounded: false, last: 0, health: 100, enemies: new Map<string, { x: number; dir: number; state: string }>() });
  const collected2DRef = useRef(new Set<string>());
  const chatEndRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const assetRef = useRef<HTMLInputElement>(null);

  useEffect(() => { projectRef.current = project; }, [project]);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { engineAudio.setMuted(muted); }, [muted]);
  useEffect(() => {
    if (!project.entities.some((e) => e.id === selected)) {
      setSelected(project.entities[0]?.id ?? "");
    }
  }, [project.entities, selected]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  // Recover project or URL ?create= brief on mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const brief = params.get("create");
      if (brief) {
        const next = generateFromPrompt(brief);
        setProject(next);
        setSelected(next.entities[0]?.id ?? "");
        setMode("studio");
        setMessages([
          makeMessage("user", brief),
          makeMessage(
            "assistant",
            `Created an editable ${next.genre} ${next.dimension} project (“${next.title}”) with ${next.entities.length} scene objects, ${next.levels.length} level(s), and ${next.scripts.length} script(s). Press Play to test or describe what to add next.`,
            "done",
            [
              { label: "Parsed Game Brief", detail: `${next.genre} · ${next.dimension} architecture`, status: "done" },
              { label: "Built Interactive World", detail: `${next.entities.length} objects across ${next.levels.length} level(s)`, status: "done" }
            ]
          )
        ]);
        setNotice("Project generated from brief");
        window.history.replaceState({}, "", window.location.pathname);
        return;
      }

      const saved = localStorage.getItem(AUTOSAVE_KEY) ?? localStorage.getItem("raystra-engine-autosave-v3");
      if (saved) {
        const restored = migrateProject(JSON.parse(saved));
        if (restored && validateProject(restored)) {
          setProject(restored);
          setSelected(restored.entities[0]?.id ?? "");
          setNotice("Restored autosaved project");
        }
      }
    } catch {
      setNotice("Ready · Start a new project or describe your game");
    }
  }, []);

  // Debounced autosave (heavy binaries stay in IndexedDB so localStorage remains tiny)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(project));
      } catch {
        setNotice("Browser storage full · Save a .raystra.json backup");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [project]);

  const [qaReport, setQaReport] = useState<QaValidationReport | null>(null);

  const commit = useCallback((next: EngineProject, msg?: string) => {
    setHistory((old) => [...old.slice(-39), projectRef.current]);
    setFuture([]);
    const updated = { ...next, updatedAt: new Date().toISOString() };
    setProject(updated);
    projectRef.current = updated;
    if (msg) setNotice(msg);
  }, []);

  const undo = useCallback(() => {
    setHistory((old) => {
      if (!old.length) return old;
      const previous = old[old.length - 1];
      setFuture((f) => [projectRef.current, ...f].slice(0, 40));
      setProject(previous);
      projectRef.current = previous;
      setNotice("Undid last change");
      return old.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((old) => {
      if (!old.length) return old;
      const next = old[0];
      setHistory((h) => [...h, projectRef.current].slice(-40));
      setProject(next);
      projectRef.current = next;
      setNotice("Redid change");
      return old.slice(1);
    });
  }, []);

  const chosen = useMemo(() => project.entities.find((e) => e.id === selected), [project.entities, selected]);
  const activeLevel = useMemo(
    () => project.levels.find((l) => l.id === project.activeLevelId) ?? project.levels[0],
    [project.levels, project.activeLevelId]
  );

  const visibleLevelEntities = useMemo(() => {
    const ids = activeLevel?.entityIds?.length ? new Set(activeLevel.entityIds) : null;
    return project.entities.filter((e) => {
      if (ids && !ids.has(e.id)) return false;
      if (!entitySearch.trim()) return true;
      return `${e.name} ${e.kind} ${e.tags.join(" ")}`.toLowerCase().includes(entitySearch.toLowerCase());
    });
  }, [project.entities, activeLevel, entitySearch]);

  const filteredAssets = useMemo(
    () => project.assets.filter((a) => `${a.name} ${a.category} ${a.mimeType}`.toLowerCase().includes(assetSearch.toLowerCase())),
    [project.assets, assetSearch]
  );

  const modelAssets = useMemo(() => project.assets.filter((a) => a.category === "model"), [project.assets]);

  const patchEntity = useCallback((id: string, patch: Partial<EngineEntity>) => {
    commit({
      ...projectRef.current,
      entities: projectRef.current.entities.map((e) => (e.id === id ? { ...e, ...patch } : e))
    });
  }, [commit]);

  const addEntity = (kind: EngineEntityKind) => {
    const res = applyNaturalCommand(project, `add ${kind}`, selected);
    if (!res.changed) return;
    const added = res.project.entities[res.project.entities.length - 1];
    commit(res.project, `Added ${kindLabels[kind]}`);
    if (added) {
      setSelected(added.id);
      setDrawerTab("inspector");
    }
  };

  const deleteSelected = () => {
    if (!chosen) return;
    commit(
      {
        ...project,
        entities: project.entities.filter((e) => e.id !== chosen.id),
        levels: project.levels.map((l) => ({ ...l, entityIds: l.entityIds.filter((id) => id !== chosen.id) }))
      },
      `Deleted ${chosen.name}`
    );
    setSelected("");
  };

  const startPlay = useCallback(() => {
    const p = projectRef.current;
    const controlled = p.entities.find((e) => e.kind === "player" || (e.kind === "vehicle" && e.behavior.role === "player")) ?? p.entities.find((e) => e.kind === "vehicle");
    rt2DRef.current = {
      x: controlled?.x ?? 90,
      y: controlled?.y ?? 290,
      vx: 0,
      vy: 0,
      grounded: false,
      last: 0,
      health: controlled?.behavior.health ?? 100,
      enemies: new Map(p.entities.filter((e) => e.kind === "enemy").map((e) => [e.id, { x: e.x, dir: 1, state: "patrol" }]))
    };
    collected2DRef.current.clear();
    setTelemetry({
      fps: 60,
      health: controlled?.behavior.health ?? 100,
      maxHealth: controlled?.behavior.maxHealth ?? 100,
      score: 0,
      inventory: [],
      flashlightOn: p.genre === "Horror",
      stealth: false,
      enemyStates: p.entities.filter((e) => e.kind === "enemy").map((e) => ({ name: e.name, state: "patrol" })),
      status: "playing"
    });
    if (mode === "chat") setMode("studio");
    setPlaying(true);
    setPlaySession((s) => s + 1);
    setNotice("Play Mode active");
  }, [mode]);

  const stopPlay = useCallback(() => {
    setPlaying(false);
    setTelemetry((t) => ({ ...t, status: "editor" }));
    setNotice("Returned to Editor Mode");
  }, []);

  const startNewGameSession = () => {
    setPlaying(false);
    setOptionsOpen(false);
    setCloudProjectId(null);
    setCloudVersions([]);
    const blank = freshProject();
    setProject(blank);
    projectRef.current = blank;
    setSelected(blank.entities[0]?.id ?? "");
    setMessages([]);
    setMode("chat");
    setNotice("Started new game chat");
  };

  const handleSuggestion = (item: ChatSuggestion) => {
    setOptionsOpen(false);
    if (item.action === "play") { startPlay(); return; }
    if (item.action === "stop") { stopPlay(); return; }
    if (item.action === "studio") { setMode("studio"); return; }
    if (item.action === "viewport") { setMode("viewport"); return; }
    if (item.action === "publish") { setPublishOpen(true); return; }
    if (item.action === "save") { downloadProject(projectRef.current); return; }
    if (item.action === "import") { importRef.current?.click(); return; }
    if (item.action === "assets") { setMode("studio"); setDrawerOpen(true); setDrawerTab("assets"); return; }
    if (item.prompt) void sendPrompt(item.prompt);
  };

  const sendPrompt = async (customText?: string) => {
    const raw = (customText ?? chatInput).trim();
    if (!raw || busy) return;
    setChatInput("");
    setBusy(true);

    const prior = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
    setMessages((old) => [...old, makeMessage("user", raw)]);

    try {
      const response = await fetch("/api/games/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: raw,
          history: prior,
          project: projectRef.current,
          selectedId: selected
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "RAYSTRA request failed");

      const steps: EngineAgentStep[] | undefined = Array.isArray(payload.steps) ? payload.steps : undefined;
      const suggestions: ChatSuggestion[] | undefined = Array.isArray(payload.suggestions) ? payload.suggestions : undefined;
      if (payload.blueprint) setBlueprint(payload.blueprint as GameBlueprint);
      if (Array.isArray(payload.departmentTasks)) setDeptTasks(payload.departmentTasks as DepartmentTask[]);

      if (payload.project && (payload.created || payload.changed)) {
        const next = migrateProject(payload.project);
        if (next && validateProject(next)) {
          commit(next, payload.created ? `Created "${next.title}"` : "Updated by RAYSTRA");
          if (payload.created) {
            setSelected(next.entities.find((e) => e.kind === "player" || e.kind === "vehicle")?.id ?? next.entities[0]?.id ?? "");
          }
        }
      }

      if (payload.play === true) startPlay();
      if (payload.play === false) stopPlay();

      setMessages((old) => [...old, makeMessage("assistant", payload.reply || "Done!", "done", steps, suggestions)]);
    } catch {
      const isCreate = /\b(create|make|build|develop|design|generate|start|bana|banao|banana|chahiye)\b[\s\S]{0,180}\b(game|horror|scary|racing|car|rpg|platformer|adventure|ramayana|jungle|forest|hospital)\b/i.test(raw);
      if (isCreate) {
        const next = generateFromPrompt(raw);
        commit(next, `Created "${next.title}"`);
        setSelected(next.entities[0]?.id ?? "");
        setMessages((old) => [
          ...old,
          makeMessage(
            "assistant",
            `Your ${next.genre} ${next.dimension} game ("${next.title}") is ready. Want to playtest it now?`,
            "done",
            [{ label: "RAYSTRA World Builder", detail: `${next.entities.length} objects ready`, status: "done" }],
            [
              { label: "Play Game", action: "play" },
              { label: "Open Studio", action: "studio" },
              { label: "Darker & Foggy", prompt: "Make it darker with atmospheric fog" }
            ]
          )
        ]);
      } else {
        const res = applyNaturalCommand(projectRef.current, raw, selected);
        if (res.changed) commit(res.project, "Updated by RAYSTRA");
        if (res.play === true) startPlay();
        if (res.play === false) stopPlay();
        setMessages((old) => [
          ...old,
          makeMessage(
            "assistant",
            res.reply,
            res.changed || res.play !== undefined ? "done" : "error",
            res.steps,
            [
              { label: "Play & Test", action: "play" },
              { label: "Open Studio", action: "studio" }
            ]
          )
        ]);
      }
    } finally {
      setBusy(false);
    }
  };
  const importProjectFile = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const next = migrateProject(parsed);
      if (!next || !validateProject(next)) throw new Error("Invalid RAYSTRA project file");
      commit(next, `Imported “${next.title}”`);
      setSelected(next.entities[0]?.id ?? "");
      if (mode === "chat") setMode("studio");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not import project");
    }
    if (importRef.current) importRef.current.value = "";
  };

  const importAssetFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const added: EngineAsset[] = [];
    for (const file of Array.from(files).slice(0, 20)) {
      if (file.size > 25 * 1024 * 1024) {
        setNotice(`${file.name} skipped (25 MB limit)`);
        continue;
      }
      const id = createRuntimeId("asset");
      const category: EngineAsset["category"] = file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("audio/")
        ? "audio"
        : file.type.startsWith("video/")
        ? "video"
        : /\.(glb|gltf|fbx|obj)$/i.test(file.name) || /model|gltf/i.test(file.type)
        ? "model"
        : "other";
      try {
        await saveAssetBlob(id, file);
        added.push({
          id,
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          category,
          dataUrl: `idb:${id}`
        });
      } catch {
        setNotice(`Could not store ${file.name} in local asset DB`);
      }
    }
    if (added.length) {
      commit({ ...project, assets: [...project.assets, ...added] }, `Imported ${added.length} asset(s) into IndexedDB`);
    }
    if (assetRef.current) assetRef.current.value = "";
  };

  const removeAsset = async (asset: EngineAsset) => {
    await deleteAssetBlob(asset.id);
    commit(
      {
        ...project,
        assets: project.assets.filter((a) => a.id !== asset.id),
        entities: project.entities.map((e) => (e.assetUrl === `idb:${asset.id}` ? { ...e, assetUrl: null } : e))
      },
      `Removed ${asset.name}`
    );
  };

  const selectLevel = (id: string) => {
    const lvl = project.levels.find((l) => l.id === id);
    if (!lvl) return;
    commit(
      {
        ...project,
        activeLevelId: id,
        settings: {
          ...project.settings,
          background: lvl.background,
          fogColor: lvl.fogColor ?? lvl.background,
          fogDensity: lvl.fogDensity ?? project.settings.fogDensity,
          ambientLight: lvl.ambientIntensity ?? project.settings.ambientLight
        }
      },
      `Switched to ${lvl.name}`
    );
  };

  const addLevel = () => {
    const id = createRuntimeId("level");
    const lvl = {
      id,
      name: `Level ${project.levels.length + 1}`,
      description: "New playable level",
      entityIds: project.entities.filter((e) => e.kind === "player" || e.kind === "terrain" || e.kind === "platform" || e.kind === "light" || e.kind === "camera").map((e) => e.id),
      background: project.settings.background,
      fogColor: project.settings.fogColor ?? project.settings.background,
      fogDensity: project.settings.fogDensity ?? 0.015,
      ambientIntensity: project.settings.ambientLight
    };
    commit({ ...project, levels: [...project.levels, lvl], activeLevelId: id }, `Created ${lvl.name}`);
  };

  // Global keyboard shortcuts (Undo/Redo + 2D input)
  useEffect(() => {
    const onDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (playingRef.current && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(ev.key)) {
        ev.preventDefault();
      }
      keysRef.current.add(ev.key.toLowerCase());
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); undo(); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") { ev.preventDefault(); redo(); }
    };
    const onUp = (ev: KeyboardEvent) => keysRef.current.delete(ev.key.toLowerCase());
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [undo, redo]);

  // 3D Three.js Runtime Effect (only rebuilds when scene/play/editor-selection changes)
  const selectedFor3D = playing ? "" : selected;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === "chat" || project.dimension !== "3D") return;

    const cleanup = renderScene3D(canvas, project, {
      playing,
      selectedId: selectedFor3D,
      onSelectEntity: (id) => {
        setSelected(id);
        setDrawerOpen(true);
        setDrawerTab("inspector");
      },
      onTelemetry: (t) => setTelemetry(t),
      onEvent: (msg) => setNotice(msg)
    });

    if (!cleanup) {
      setRuntimeError("WebGL could not initialize on this browser. Enable hardware acceleration or switch to 2D.");
    } else {
      setRuntimeError("");
    }
    return () => cleanup?.();
  }, [project, playing, playSession, selectedFor3D, mode]);

  // 2D Canvas Runtime Effect (supports players, vehicles, patrolling/chasing enemies & active level filtering)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === "chat" || project.dimension !== "2D") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setRuntimeError("2D canvas is unavailable in this browser.");
      return;
    }
    setRuntimeError("");

    let raf = 0;
    let mounted = true;
    const draw = (time: number) => {
      if (!mounted) return;
      const p = projectRef.current;
      const rt = rt2DRef.current;
      const active = playingRef.current;
      const dt = Math.min((time - (rt.last || time)) / 1000, 0.033);
      rt.last = time;

      const width = p.settings.width;
      const height = p.settings.height;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      const lvl = p.levels.find((l) => l.id === p.activeLevelId);
      const levelSet = lvl?.entityIds?.length ? new Set(lvl.entityIds) : null;
      const levelEntities = p.entities.filter((e) => e.visible && (!levelSet || levelSet.has(e.id)));

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = lvl?.background ?? p.settings.background;
      ctx.fillRect(0, 0, width, height);

      if (p.settings.showGrid && !active) {
        ctx.strokeStyle = "rgba(148,163,184,0.09)";
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
        for (let y = 0; y < height; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
      }

      const player = levelEntities.find((e) => e.kind === "player" || (e.kind === "vehicle" && e.behavior.role === "player")) ?? levelEntities.find((e) => e.kind === "vehicle");

      if (active && player) {
        const k = keysRef.current;
        const speed = (player.behavior.speed || 220) * (k.has("shift") ? 1.4 : 1);
        rt.vx = (k.has("d") || k.has("arrowright") ? speed : 0) - (k.has("a") || k.has("arrowleft") ? speed : 0);
        if ((k.has(" ") || k.has("w") || k.has("arrowup")) && rt.grounded && player.kind !== "vehicle") {
          rt.vy = -Math.max(320, speed * 1.75);
          rt.grounded = false;
        }
        rt.vy += p.settings.gravity * dt;
        rt.x = Math.max(0, Math.min(width - player.width, rt.x + rt.vx * dt));
        rt.y += rt.vy * dt;
        rt.grounded = false;

        for (const floor of levelEntities.filter((e) => (e.kind === "platform" || e.kind === "terrain") && e.physics.enabled)) {
          if (rt.vy >= 0 && rt.x + player.width > floor.x && rt.x < floor.x + floor.width && rt.y + player.height >= floor.y && rt.y + player.height - rt.vy * dt <= floor.y + 14) {
            rt.y = floor.y - player.height;
            rt.vy = 0;
            rt.grounded = true;
          }
        }
        if (rt.y > height + 90) {
          rt.x = player.x;
          rt.y = player.y;
          rt.vy = 0;
          setNotice("Respawned at start");
        }

        // Update 2D enemies
        for (const enemy of levelEntities.filter((e) => e.kind === "enemy")) {
          const st = rt.enemies.get(enemy.id) ?? { x: enemy.x, dir: 1, state: "patrol" };
          const dist = Math.hypot(rt.x - st.x, rt.y - enemy.y);
          const detect = enemy.behavior.detectionRadius ?? 200;
          if (dist < detect) {
            st.state = "chase";
            st.x += Math.sign(rt.x - st.x) * (enemy.behavior.speed || 95) * dt;
          } else {
            st.state = "patrol";
            st.x += st.dir * (enemy.behavior.speed || 80) * 0.7 * dt;
            if (Math.abs(st.x - enemy.x) > (enemy.behavior.patrolDistance || 120)) st.dir *= -1;
          }
          rt.enemies.set(enemy.id, st);
        }

        // Collectibles & goal
        for (const item of levelEntities.filter((e) => e.kind === "collectible" && !collected2DRef.current.has(e.id))) {
          if (rt.x < item.x + item.width && rt.x + player.width > item.x && rt.y < item.y + item.height && rt.y + player.height > item.y) {
            collected2DRef.current.add(item.id);
            if (p.systems.audio) engineAudio.playPickup();
            setTelemetry((t) => ({ ...t, score: t.score + 25, inventory: [...t.inventory, item.name] }));
            setNotice(`Collected ${item.name}`);
          }
        }
        const goal = levelEntities.find((e) => e.kind === "goal" && rt.x < e.x + e.width && rt.x + player.width > e.x && rt.y < e.y + e.height && rt.y + player.height > e.y);
        if (goal) {
          playingRef.current = false;
          setPlaying(false);
          if (p.systems.audio) engineAudio.playVictory();
          setTelemetry((t) => ({ ...t, score: t.score + 100, status: "victory" }));
          setNotice(`Reached ${goal.name}!`);
        }
      }

      for (const e of levelEntities) {
        if (e.kind === "camera" || e.kind === "sound" || e.kind === "ui") continue;
        if (e.kind === "collectible" && active && collected2DRef.current.has(e.id)) continue;
        const enemyRt = active && e.kind === "enemy" ? rt.enemies.get(e.id) : undefined;
        const x = active && player && e.id === player.id ? rt.x : enemyRt ? enemyRt.x : e.x;
        const y = active && player && e.id === player.id ? rt.y : e.y;

        ctx.save();
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = ["light", "goal", "collectible"].includes(e.kind) ? 16 : 3;
        if (["light", "goal", "collectible", "spawn", "waypoint"].includes(e.kind)) {
          ctx.beginPath();
          ctx.ellipse(x + e.width / 2, y + e.height / 2, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.kind === "trigger" || e.kind === "volume") {
          ctx.globalAlpha = 0.22;
          ctx.fillRect(x, y, e.width, e.height);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = e.color;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x, y, e.width, e.height);
        } else {
          ctx.beginPath();
          ctx.roundRect(x, y, e.width, e.height, e.kind === "platform" || e.kind === "terrain" ? 3 : 7);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "11px system-ui";
        ctx.fillText(e.name, x, y - 6);
        if (!active && e.id === selected) {
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(x - 4, y - 4, e.width + 8, e.height + 8);
        }
        ctx.restore();
      }

      if (active) raf = requestAnimationFrame(draw);
    };

    draw(0);
    return () => { mounted = false; cancelAnimationFrame(raf); };
  }, [project, playing, selected, mode]);

  const buildIssues = useMemo(() => {
    const list: string[] = [];
    if (!project.title.trim()) list.push("Project title is empty.");
    if (!project.entities.some((e) => e.kind === "player" || e.kind === "vehicle")) list.push("No controllable player or vehicle entity.");
    if (!project.entities.some((e) => e.kind === "platform" || e.kind === "terrain")) list.push("No ground floor or terrain entity.");
    if (project.dimension === "3D" && !project.entities.some((e) => e.kind === "light")) list.push("No dynamic light entity placed in 3D scene.");
    return list;
  }, [project]);

  const renderMessages = () => (
    <>
      {messages.map((m) => (
        <div key={m.id} className={`av-msg ${m.role} ${m.status === "error" ? "error" : ""}`}>
          <div className="av-msg-bubble">{m.content}</div>
          {m.steps && m.steps.length > 0 && (
            <div className="av-step-list">
              {m.steps.map((s, idx) => (
                <div key={`${m.id}-step-${idx}`} className="av-step-item">
                  <CheckCircle2 size={13} />
                  <div>
                    <strong>{s.label}</strong>
                    <span>{s.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {m.role === "assistant" && m.suggestions && m.suggestions.length > 0 && (
            <div className="av-chat-suggestions">
              {m.suggestions.map((item, idx) => (
                <button
                  key={`${m.id}-sug-${idx}`}
                  type="button"
                  className={`av-suggestion-chip ${item.action === "play" ? "highlight" : ""}`}
                  onClick={() => handleSuggestion(item)}
                  disabled={busy}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {busy && (
        <div className="av-msg assistant">
          <div className="av-msg-bubble" style={{ color: "var(--text-secondary)" }}>
            RAYSTRA is building your game...
          </div>
        </div>
      )}
      <div ref={chatEndRef} />
    </>
  );

  const renderComposer = (placeholder: string) => (
    <div className="av-composer-box">
      <textarea
        value={chatInput}
        onChange={(e) => setChatInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void sendPrompt();
          }
        }}
        placeholder={placeholder}
        rows={2}
      />
      <div className="av-composer-bar">
        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
          RAYSTRA &middot; {project.title || "Untitled Game"}
        </span>
        <button className="av-btn primary" onClick={() => void sendPrompt()} disabled={!chatInput.trim() || busy}>
          <Send size={13} /> {busy ? "Building..." : "Send"}
        </button>
      </div>
    </div>
  );

  return (
    <main className="av-studio">
      <header className="av-topbar">
        <div className="av-topbar-left">
          <Link href="/" className="av-brand-link rs-logo-wrap" aria-label="RAYSTRA home">
            <RaystraLogo size={32} subtitle="GAMES" />
          </Link>
          <div className="av-project-pill">
            <input
              aria-label="Project title"
              value={project.title}
              onChange={(e) => commit({ ...project, title: e.target.value })}
            />
            <span className="av-badge">{project.dimension}</span>
          </div>
        </div>

        <div className="av-topbar-right">
          <input ref={importRef} hidden type="file" accept=".json,.raystra.json,application/json" onChange={(e) => void importProjectFile(e.target.files?.[0])} />
          {playing ? (
            <button className="av-btn stop" onClick={stopPlay}>
              <Square size={13} /> Stop
            </button>
          ) : (
            <button className="av-btn play" onClick={startPlay}>
              <Play size={13} /> Play
            </button>
          )}
          <button type="button" className="av-btn" onClick={startNewGameSession} title="Start a brand new game">
            + New Game
          </button>
          <div className="av-options-wrap">
            <button
              type="button"
              className="av-btn"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
            >
              Options
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {optionsOpen && (
              <div className="av-options-menu" role="menu">
                <button type="button" className={mode === "chat" ? "active" : ""} onClick={() => { setMode("chat"); setOptionsOpen(false); }}>
                  <MessageSquare size={13} /> Chat Mode
                </button>
                <button type="button" className={mode === "studio" ? "active" : ""} onClick={() => { setMode("studio"); setOptionsOpen(false); }}>
                  <LayoutPanelLeft size={13} /> Studio Editor
                </button>
                <button type="button" className={mode === "viewport" ? "active" : ""} onClick={() => { setMode("viewport"); setOptionsOpen(false); }}>
                  <Maximize2 size={13} /> Focus Viewport
                </button>
                <div className="av-options-divider" />
                <button type="button" onClick={() => { undo(); setOptionsOpen(false); }} disabled={!history.length}>
                  <Undo2 size={13} /> Undo
                </button>
                <button type="button" onClick={() => { redo(); setOptionsOpen(false); }} disabled={!future.length}>
                  <Redo2 size={13} /> Redo
                </button>
                <button type="button" onClick={() => { downloadProject(project); setOptionsOpen(false); }}>
                  <Download size={13} /> Save Backup
                </button>
                <button type="button" onClick={() => { importRef.current?.click(); setOptionsOpen(false); }}>
                  <Upload size={13} /> Import Project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!blueprint) setBlueprint(generateGameBlueprint(project, project.description));
                    setPipelineOpen(true);
                    setOptionsOpen(false);
                    void fetch("/api/games/workers").then((r) => r.json()).then((d) => setWorkerHealth(d)).catch(() => {});
                    void refreshCloudProjects();
                  }}
                >
                  <Sparkles size={13} /> Blueprint &amp; Versions
                </button>
                <button type="button" onClick={() => { setOptionsOpen(false); void syncProjectToCloud(project, blueprint, "Saved from Options"); }}>
                  <Upload size={13} /> Save to Cloud
                </button>
                <button type="button" onClick={() => { exportGodot4ZipArchive(project); setOptionsOpen(false); setNotice("Exported Godot 4.3 project (.zip)"); }}>
                  <Download size={13} /> Export Godot 4 (.zip)
                </button>
                <button type="button" onClick={() => { setPublishOpen(true); setOptionsOpen(false); }}>
                  <Rocket size={13} /> Publish Game
                </button>
                <div className="av-options-divider" />
                <Link href="/" onClick={() => setOptionsOpen(false)}>Home</Link>
                <Link href="/play" onClick={() => setOptionsOpen(false)}>Arcade</Link>
                <Link href="/marketplace" onClick={() => setOptionsOpen(false)}>Marketplace</Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="av-body">
        {mode === "chat" ? (
          <section className="av-focus-chat">
            <div className="av-focus-scroll">
              <div className="av-focus-inner">
                {messages.length === 0 ? (
                  <>
                    <div className="av-hero-greeting">
                      <span className="av-hero-kicker"><Sparkles size={12} /> RAYSTRA Game Creator</span>
                      <h1>What will you build today?</h1>
                      <p>&ldquo;Every great world starts with a single idea.&rdquo;</p>
                    </div>
                    <div className="av-prompt-grid">
                      {STARTER_PROMPTS.map((item) => (
                        <button key={item.title} className="av-prompt-card" onClick={() => void sendPrompt(item.prompt)}>
                          <strong>
                            {item.title}
                            <span className="av-badge">{item.tag}</span>
                          </strong>
                          <span>{item.prompt}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  renderMessages()
                )}
              </div>
            </div>
            <div className="av-focus-composer-wrap">
              {renderComposer("Tell RAYSTRA what you want to build...")}
            </div>
          </section>
        ) : (
          <>
            {/* Left Conversational AI Pane (shown in Studio mode) */}
            {mode === "studio" && (
              <aside className="av-chat-pane">
                <div className="av-chat-pane-head">
                  <div className="av-chat-pane-title">
                    <Sparkles size={14} color="#38bdf8" />
                    <span>RAYSTRA Games AI</span>
                  </div>
                  <span className="av-badge">{project.genre}</span>
                </div>

                <div className="av-chat-stream">
                  {messages.length === 0 ? (
                    <div className="av-card">
                      <strong style={{ fontSize: 13 }}>One central creation conversation</strong>
                      <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                        Describe a new game world, add sound-sensitive enemies, adjust fog & lighting, or click any object in the 3D scene to inspect it.
                      </p>
                    </div>
                  ) : (
                    renderMessages()
                  )}
                </div>

                <div className="av-quick-chips">
                  <button className="av-chip" onClick={() => void sendPrompt("Create a 3D horror game in an abandoned hospital with 3 friends, puzzles, inventory and a supernatural creature")}>Hospital Horror 3D</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Add a monster that follows the player, hears footsteps, searches the area, attacks and returns to patrol")}>+ Sound Monster AI</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Dark + Fog")}>Dark + Fog</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Add a supercar")}>+ Supercar</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Add weapons and shooting combat")}>+ Weapons &amp; Combat</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Expand the city map with a new district, roads, buildings, vehicles and guards")}>Expand City Map</button>
                  <button className="av-chip" onClick={() => void sendPrompt("Add a new level")}>+ New Level</button>
                </div>

                <div className="av-chat-footer">
                  {renderComposer("Ask AI to build levels, add enemies, change lighting, or edit objects…")}
                </div>
              </aside>
            )}

            {/* Center Live 3D / 2D Viewport */}
            <section className="av-viewport-pane">
              <div className="av-viewport-bar">
                <div className="av-viewport-group">
                  <select
                    className="av-select-mini"
                    aria-label="Dimension"
                    value={project.dimension}
                    onChange={(e) => {
                      const dim = e.target.value as EngineProject["dimension"];
                      setPlaying(false);
                      commit({ ...project, dimension: dim, settings: { ...project.settings, cameraMode: dim } }, `Switched to ${dim}`);
                    }}
                  >
                    <option value="3D">3D Runtime</option>
                    <option value="2D">2D Canvas</option>
                  </select>

                  <select
                    className="av-select-mini"
                    aria-label="Active Level"
                    value={project.activeLevelId}
                    onChange={(e) => selectLevel(e.target.value)}
                  >
                    {project.levels.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>

                  <select
                    className="av-select-mini"
                    aria-label="Genre"
                    value={project.genre}
                    onChange={(e) => commit({ ...project, genre: e.target.value as EngineProject["genre"] })}
                  >
                    {genres.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>

                <div className="av-viewport-group">
                  <button className="av-btn icon-only" onClick={() => setMuted((m) => !m)} title={muted ? "Unmute Audio" : "Mute Audio"}>
                    {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  {playing && (
                    <button className="av-btn icon-only" onClick={startPlay} title="Restart Playtest">
                      <RotateCcw size={14} />
                    </button>
                  )}
                  <button className="av-btn" onClick={() => setDrawerOpen((v) => !v)}>
                    <Sliders size={13} /> {drawerOpen ? "Hide Inspector" : "Inspector"}
                  </button>
                </div>
              </div>

              <div className={`av-canvas-stage ${project.dimension === "2D" ? "mode-2d" : ""}`}>
                <canvas key={project.dimension} ref={canvasRef} aria-label={`${project.dimension} game viewport`} />

                {/* Floating HUD Overlay */}
                <div className="av-hud-top">
                  <div className="av-hud-cluster">
                    <span className="av-hud-pill">
                      <span style={{ width: 7, height: 7, borderRadius: 99, background: playing ? "#34d399" : "#38bdf8" }} />
                      {playing ? "PLAY MODE" : "EDITOR"} · {telemetry.fps} FPS
                    </span>
                    {playing && (
                      <>
                        <span className="av-hud-pill">
                          <Heart size={12} color="#fb7185" />
                          <span className="av-hp-bar"><span className="av-hp-fill" style={{ width: `${Math.max(0, (telemetry.health / Math.max(1, telemetry.maxHealth)) * 100)}%` }} /></span>
                          {telemetry.health}
                        </span>
                        <span className="av-hud-pill">Score {telemetry.score}</span>
                        {project.dimension === "3D" && (
                          <span className="av-hud-pill">
                            <Flashlight size={12} color={telemetry.flashlightOn ? "#fde047" : "#64748b"} />
                            {telemetry.flashlightOn ? "Light ON (F)" : "Light OFF (F)"}
                          </span>
                        )}
                        {telemetry.stealth && <span className="av-hud-pill" style={{ color: "#38bdf8" }}>STEALTH</span>}
                        {telemetry.inventory.length > 0 && (
                          <span className="av-hud-pill">Items: {telemetry.inventory.join(", ")}</span>
                        )}
                      </>
                    )}
                  </div>

                  {playing && telemetry.enemyStates.length > 0 && (
                    <div className="av-hud-cluster">
                      {telemetry.enemyStates.slice(0, 3).map((en, i) => (
                        <span
                          key={`${en.name}-${i}`}
                          className="av-hud-pill"
                          style={{
                            borderColor: en.state === "chase" || en.state === "attack" ? "rgba(251,113,133,0.6)" : en.state === "investigate" ? "rgba(251,191,36,0.5)" : undefined,
                            color: en.state === "chase" || en.state === "attack" ? "#fb7185" : en.state === "investigate" ? "#fbbf24" : "#94a3b8"
                          }}
                        >
                          <ShieldAlert size={12} /> {en.name}: {en.state.toUpperCase()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Victory / Defeat Overlay */}
                {playing && (telemetry.status === "victory" || telemetry.status === "defeat") && (
                  <div className="av-status-overlay">
                    <div className="av-status-card">
                      <strong style={{ fontSize: 18, color: telemetry.status === "victory" ? "#34d399" : "#fb7185" }}>
                        {telemetry.status === "victory" ? "Objective Complete" : "Survivor Defeated"}
                      </strong>
                      <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                        Score: {telemetry.score} · Collected {telemetry.inventory.length} item(s)
                      </span>
                      <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                        <button className="av-btn primary" onClick={startPlay}><RotateCcw size={13} /> Play Again</button>
                        <button className="av-btn" onClick={stopPlay}>Back to Editor</button>
                      </div>
                    </div>
                  </div>
                )}

                {runtimeError && (
                  <div className="av-runtime-alert">
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AlertTriangle size={15} /> {runtimeError}
                    </span>
                    <button
                      className="av-btn"
                      onClick={() => commit({ ...project, dimension: "2D", settings: { ...project.settings, cameraMode: "2D" } }, "Switched to 2D Canvas")}
                    >
                      Switch to 2D
                    </button>
                  </div>
                )}

                <div className="av-hud-bottom">
                  <span className="av-hud-pill" style={{ color: "var(--text-secondary)" }}>
                    {playing
                      ? project.dimension === "3D"
                        ? "WASD: Move · Space: Jump · Shift: Sprint · C: Stealth · F: Flashlight"
                        : "A/D or Arrows: Move · Space/W: Jump · Shift: Sprint"
                      : project.dimension === "3D"
                      ? "Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Click: Select · Double-Click: Reset"
                      : "2D Editor · Select objects in Scene tab or press Play"}
                  </span>
                </div>
              </div>
            </section>

            {/* Right Collapsible Pro Drawer */}
            {drawerOpen && (
              <aside className="av-drawer">
                <nav className="av-drawer-tabs" aria-label="Inspector tabs">
                  <button className={drawerTab === "scene" ? "active" : ""} onClick={() => setDrawerTab("scene")}><Layers size={14} />Scene</button>
                  <button className={drawerTab === "inspector" ? "active" : ""} onClick={() => setDrawerTab("inspector")}><Sliders size={14} />Inspect</button>
                  <button className={drawerTab === "assets" ? "active" : ""} onClick={() => setDrawerTab("assets")}><FolderOpen size={14} />Assets</button>
                  <button className={drawerTab === "systems" ? "active" : ""} onClick={() => setDrawerTab("systems")}><Box size={14} />World</button>
                  <button className={drawerTab === "code" ? "active" : ""} onClick={() => setDrawerTab("code")}><Code2 size={14} />Code</button>
                  <button className={drawerTab === "build" ? "active" : ""} onClick={() => setDrawerTab("build")}><Rocket size={14} />Build</button>
                </nav>

                <div className="av-drawer-body">
                  {/* SCENE TAB */}
                  {drawerTab === "scene" && (
                    <>
                      <div className="av-section-head">
                        <span>Hierarchy ({visibleLevelEntities.length})</span>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <select className="av-select" value={addKind} onChange={(e) => setAddKind(e.target.value as EngineEntityKind)}>
                          {entityKinds.map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
                        </select>
                        <button className="av-btn primary" onClick={() => addEntity(addKind)}>
                          <Plus size={14} /> Add
                        </button>
                      </div>
                      <div style={{ position: "relative" }}>
                        <Search size={13} style={{ position: "absolute", left: 9, top: 10, color: "var(--text-muted)" }} />
                        <input
                          className="av-input"
                          style={{ paddingLeft: 28 }}
                          value={entitySearch}
                          onChange={(e) => setEntitySearch(e.target.value)}
                          placeholder="Filter scene objects…"
                        />
                      </div>
                      <div className="av-entity-list">
                        {visibleLevelEntities.map((e) => (
                          <div
                            key={e.id}
                            className={`av-entity-row ${selected === e.id ? "selected" : ""}`}
                            onClick={() => setSelected(e.id)}
                          >
                            <div className="av-entity-info">
                              <span className="av-color-dot" style={{ background: e.color }} />
                              <div className="av-entity-name">
                                <strong>{e.name}</strong>
                                <small>{e.kind}</small>
                              </div>
                            </div>
                            <button
                              className="av-btn icon-only"
                              style={{ height: 26, width: 26 }}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                patchEntity(e.id, { visible: !e.visible });
                              }}
                              title={e.visible ? "Hide" : "Show"}
                            >
                              {e.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* INSPECTOR TAB */}
                  {drawerTab === "inspector" && (
                    chosen ? (
                      <>
                        <div className="av-section-head">
                          <span>Selected · {chosen.kind}</span>
                          <button className="av-btn danger" style={{ height: 26, padding: "0 8px" }} onClick={deleteSelected}>
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>

                        <label className="av-field">
                          <span>Object Name</span>
                          <input className="av-input" value={chosen.name} onChange={(e) => patchEntity(chosen.id, { name: e.target.value })} />
                        </label>

                        <div className="av-card">
                          <div className="av-section-head"><span>Transform & Rotation</span></div>
                          <div className="av-grid-3">
                            {(["x", "y", "z", "width", "height", "depth", "rotationX", "rotationY", "rotationZ"] as const).map((field) => (
                              <label key={field} className="av-field">
                                <span>{field.replace("rotation", "rot ")}</span>
                                <input
                                  className="av-input"
                                  type="number"
                                  value={Math.round(chosen[field])}
                                  onChange={(e) => patchEntity(chosen.id, { [field]: Number(e.target.value) })}
                                />
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="av-card">
                          <div className="av-section-head"><span>Appearance & 3D Asset</span></div>
                          <div className="av-grid-2">
                            <label className="av-field">
                              <span>Base Color</span>
                              <input className="av-input" style={{ height: 34, padding: 3 }} type="color" value={chosen.color} onChange={(e) => patchEntity(chosen.id, { color: e.target.value })} />
                            </label>
                            <label className="av-field">
                              <span>Roughness ({(chosen.material?.roughness ?? 0.7).toFixed(2)})</span>
                              <input
                                type="range" min={0} max={1} step={0.05}
                                value={chosen.material?.roughness ?? 0.72}
                                onChange={(e) => patchEntity(chosen.id, { material: { roughness: Number(e.target.value), metalness: chosen.material?.metalness ?? 0.12, emissive: chosen.material?.emissive ?? "#000000", emissiveIntensity: chosen.material?.emissiveIntensity ?? 0, opacity: chosen.material?.opacity ?? 1 } })}
                              />
                            </label>
                          </div>

                          <label className="av-field">
                            <span>Attached 3D Model (.glb / .gltf)</span>
                            <select
                              className="av-select"
                              value={chosen.assetUrl ?? ""}
                              onChange={(e) => patchEntity(chosen.id, { assetUrl: e.target.value || null })}
                            >
                              <option value="">Procedural Engine Mesh</option>
                              {modelAssets.map((a) => (
                                <option key={a.id} value={`idb:${a.id}`}>{a.name}</option>
                              ))}
                            </select>
                          </label>
                        </div>

                        {chosen.kind === "light" && (
                          <div className="av-card">
                            <div className="av-section-head"><span>Light Source</span></div>
                            <div className="av-grid-2">
                              <label className="av-field">
                                <span>Intensity</span>
                                <input
                                  className="av-input" type="number" step={0.2}
                                  value={chosen.light?.intensity ?? 2.2}
                                  onChange={(e) => patchEntity(chosen.id, { light: { type: chosen.light?.type ?? "point", intensity: Number(e.target.value), distance: chosen.light?.distance ?? 26, castShadow: true, flicker: chosen.light?.flicker ?? false } })}
                                />
                              </label>
                              <label className="av-field">
                                <span>Range</span>
                                <input
                                  className="av-input" type="number"
                                  value={chosen.light?.distance ?? 26}
                                  onChange={(e) => patchEntity(chosen.id, { light: { type: chosen.light?.type ?? "point", intensity: chosen.light?.intensity ?? 2.2, distance: Number(e.target.value), castShadow: true, flicker: chosen.light?.flicker ?? false } })}
                                />
                              </label>
                            </div>
                            <label className="av-check-row">
                              <span>Horror Flicker Effect</span>
                              <input
                                type="checkbox"
                                checked={chosen.light?.flicker === true}
                                onChange={(e) => patchEntity(chosen.id, { light: { type: chosen.light?.type ?? "point", intensity: chosen.light?.intensity ?? 2.2, distance: chosen.light?.distance ?? 26, castShadow: true, flicker: e.target.checked } })}
                              />
                            </label>
                          </div>
                        )}

                        <div className="av-card">
                          <div className="av-section-head"><span>Gameplay & AI Behavior</span></div>
                          <div className="av-grid-2">
                            <label className="av-field">
                              <span>Role</span>
                              <select
                                className="av-select"
                                value={chosen.behavior.role}
                                onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, role: e.target.value as EngineEntity["behavior"]["role"] } })}
                              >
                                <option value="none">None</option>
                                <option value="player">Player</option>
                                <option value="patrol">Patrol</option>
                                <option value="chase">Chase</option>
                                <option value="guard">Guard</option>
                                <option value="collect">Collect</option>
                                <option value="finish">Finish</option>
                              </select>
                            </label>
                            <label className="av-field">
                              <span>Speed</span>
                              <input
                                className="av-input" type="number"
                                value={chosen.behavior.speed}
                                onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, speed: Number(e.target.value) } })}
                              />
                            </label>
                          </div>

                          {chosen.kind === "enemy" && (
                            <div className="av-grid-2">
                              <label className="av-field">
                                <span>Vision Radius</span>
                                <input className="av-input" type="number" value={chosen.behavior.detectionRadius ?? 200} onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, detectionRadius: Number(e.target.value) } })} />
                              </label>
                              <label className="av-field">
                                <span>Hearing Radius</span>
                                <input className="av-input" type="number" value={chosen.behavior.hearingRadius ?? 250} onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, hearingRadius: Number(e.target.value) } })} />
                              </label>
                              <label className="av-field">
                                <span>Attack Range</span>
                                <input className="av-input" type="number" value={chosen.behavior.attackRange ?? 48} onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, attackRange: Number(e.target.value) } })} />
                              </label>
                              <label className="av-field">
                                <span>Attack Damage</span>
                                <input className="av-input" type="number" value={chosen.behavior.damage ?? 25} onChange={(e) => patchEntity(chosen.id, { behavior: { ...chosen.behavior, damage: Number(e.target.value) } })} />
                              </label>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="av-card">
                        <span style={{ color: "var(--text-secondary)" }}>Click any object in the 3D scene or Scene list to inspect its properties.</span>
                      </div>
                    )
                  )}

                  {/* ASSETS TAB */}
                  {drawerTab === "assets" && (
                    <>
                      <div className="av-section-head">
                        <span>Assets ({project.assets.length})</span>
                        <button className="av-btn primary" style={{ height: 28 }} onClick={() => assetRef.current?.click()}>
                          <Upload size={12} /> Import
                        </button>
                      </div>
                      <input ref={assetRef} hidden type="file" multiple accept=".glb,.gltf,image/*,audio/*" onChange={(e) => void importAssetFiles(e.target.files)} />
                      <div className="av-card">
                        <div className="av-section-head"><span>Free CC0 3D Models (Poly Haven)</span></div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input
                            className="av-input"
                            value={polyQuery}
                            onChange={(e) => setPolyQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") void searchPolyHaven(); }}
                            placeholder="Search lantern, barrel, chair, crate…"
                          />
                          <button className="av-btn primary" onClick={() => void searchPolyHaven()} disabled={polyLoading}>
                            {polyLoading ? "…" : "Search"}
                          </button>
                        </div>
                        {polyResults.length > 0 && (
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 240, overflowY: "auto" }}>
                            {polyResults.slice(0, 8).map((item) => (
                              <div key={item.slug} style={{ border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 6, background: "var(--bg-root)", display: "flex", flexDirection: "column", gap: 5 }}>
                                <img src={item.thumb} alt={item.name} style={{ width: "100%", height: 68, objectFit: "cover", borderRadius: 6 }} />
                                <strong style={{ fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</strong>
                                <div style={{ display: "flex", gap: 4 }}>
                                  <button className="av-btn primary" style={{ height: 24, fontSize: 10.5, flex: 1, padding: "0 6px" }} disabled={polyApplying === item.slug} onClick={() => void applyPolyHavenModel(item, true)}>
                                    {polyApplying === item.slug ? "…" : "+ Spawn"}
                                  </button>
                                  {chosen && (
                                    <button className="av-btn" style={{ height: 24, fontSize: 10.5, padding: "0 6px" }} disabled={polyApplying === item.slug} onClick={() => void applyPolyHavenModel(item, false)} title={`Replace ${chosen.name} mesh`}>
                                      Apply
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)" }}>
                        Stored locally in browser IndexedDB (up to 25 MB/file). Import <strong>.glb / .gltf</strong> 3D models and attach them to any scene object in one click.
                      </p>
                      <input className="av-input" value={assetSearch} onChange={(e) => setAssetSearch(e.target.value)} placeholder="Search assets…" />
                      {filteredAssets.length === 0 ? (
                        <div className="av-card" style={{ color: "var(--text-muted)" }}>No assets imported yet.</div>
                      ) : (
                        filteredAssets.map((a) => (
                          <div key={a.id} className="av-card">
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                              <strong style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis" }}>{a.name}</strong>
                              <span className="av-badge">{a.category}</span>
                            </div>
                            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{(a.size / 1024).toFixed(1)} KB</span>
                            <div style={{ display: "flex", gap: 6 }}>
                              {a.category === "model" && chosen && (
                                <button
                                  className="av-btn primary"
                                  style={{ height: 26, fontSize: 11.5 }}
                                  onClick={() => patchEntity(chosen.id, { assetUrl: `idb:${a.id}` })}
                                >
                                  Apply to {chosen.name}
                                </button>
                              )}
                              <button className="av-btn danger" style={{ height: 26, fontSize: 11.5 }} onClick={() => void removeAsset(a)}>
                                Remove
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </>
                  )}

                  {/* WORLD & SYSTEMS TAB */}
                  {drawerTab === "systems" && (
                    <>
                      <div className="av-section-head"><span>Atmosphere & World</span></div>
                      <div className="av-card">
                        <div className="av-grid-2">
                          <label className="av-field">
                            <span>Sky / Background</span>
                            <input
                              className="av-input" style={{ height: 34, padding: 3 }} type="color"
                              value={project.settings.background}
                              onChange={(e) => commit({
                                ...project,
                                settings: { ...project.settings, background: e.target.value, fogColor: e.target.value },
                                levels: project.levels.map((l) => (l.id === project.activeLevelId ? { ...l, background: e.target.value, fogColor: e.target.value } : l))
                              })}
                            />
                          </label>
                          <label className="av-field">
                            <span>Quality Profile</span>
                            <select
                              className="av-select"
                              value={project.settings.quality}
                              onChange={(e) => commit({ ...project, settings: { ...project.settings, quality: e.target.value as EngineProject["settings"]["quality"] } })}
                            >
                              <option value="performance">Performance (iGPU)</option>
                              <option value="balanced">Balanced</option>
                              <option value="high">High</option>
                              <option value="ultra">Ultra Target</option>
                            </select>
                          </label>
                        </div>

                        <label className="av-field">
                          <span>Ambient Light ({project.settings.ambientLight.toFixed(2)})</span>
                          <input
                            type="range" min={0.05} max={1.4} step={0.05}
                            value={project.settings.ambientLight}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              commit({
                                ...project,
                                settings: { ...project.settings, ambientLight: val },
                                levels: project.levels.map((l) => (l.id === project.activeLevelId ? { ...l, ambientIntensity: val } : l))
                              });
                            }}
                          />
                        </label>

                        <label className="av-field">
                          <span>Fog Density ({(project.settings.fogDensity ?? 0.014).toFixed(3)})</span>
                          <input
                            type="range" min={0} max={0.07} step={0.002}
                            value={project.settings.fogDensity ?? 0.014}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              commit({
                                ...project,
                                settings: { ...project.settings, fogDensity: val },
                                levels: project.levels.map((l) => (l.id === project.activeLevelId ? { ...l, fogDensity: val } : l))
                              });
                            }}
                          />
                        </label>

                        <label className="av-check-row">
                          <span>Show Editor Grid</span>
                          <input type="checkbox" checked={project.settings.showGrid} onChange={(e) => commit({ ...project, settings: { ...project.settings, showGrid: e.target.checked } })} />
                        </label>
                        <label className="av-check-row">
                          <span>Dynamic Shadows</span>
                          <input type="checkbox" checked={project.settings.shadows !== false} onChange={(e) => commit({ ...project, settings: { ...project.settings, shadows: e.target.checked } })} />
                        </label>
                      </div>

                      <div className="av-section-head">
                        <span>Levels ({project.levels.length})</span>
                        <button className="av-btn" style={{ height: 26 }} onClick={addLevel}><Plus size={12} /> Level</button>
                      </div>
                      <div className="av-entity-list">
                        {project.levels.map((l) => (
                          <div key={l.id} className={`av-entity-row ${l.id === project.activeLevelId ? "selected" : ""}`} onClick={() => selectLevel(l.id)}>
                            <div className="av-entity-name">
                              <strong>{l.name}</strong>
                              <small>{l.entityIds.length} entities</small>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="av-section-head"><span>Engine Systems</span></div>
                      {(
                        [
                          ["physics", "Physics & Collisions"],
                          ["audio", "Procedural Audio"],
                          ["ai", "Enemy AI State Machine"],
                          ["navigation", "Patrol & Navigation"],
                          ["multiplayer", "Multiplayer Config"]
                        ] as const
                      ).map(([k, label]) => (
                        <label key={k} className="av-check-row">
                          <span>{label}</span>
                          <input type="checkbox" checked={project.systems[k]} onChange={(e) => commit({ ...project, systems: { ...project.systems, [k]: e.target.checked } })} />
                        </label>
                      ))}
                    </>
                  )}

                  {/* CODE TAB */}
                  {drawerTab === "code" && (
                    <>
                      <div className="av-section-head">
                        <span>Scripts ({project.scripts.length})</span>
                        <button
                          className="av-btn primary"
                          style={{ height: 26 }}
                          onClick={() =>
                            commit(
                              {
                                ...project,
                                scripts: [
                                  ...project.scripts,
                                  { id: createRuntimeId("script"), name: `System${project.scripts.length + 1}.js`, language: "javascript", source: "// RAYSTRA Gameplay Script\n", enabled: true }
                                ]
                              },
                              "Created new script"
                            )
                          }
                        >
                          <Plus size={12} /> Script
                        </button>
                      </div>
                      {project.scripts.length === 0 ? (
                        <div className="av-card" style={{ color: "var(--text-muted)" }}>
                          Ask the AI to create a horror game or sound-sensitive monster to automatically generate gameplay scripts here.
                        </div>
                      ) : (
                        project.scripts.map((s) => (
                          <div key={s.id} className="av-card">
                            <div style={{ display: "flex", gap: 6 }}>
                              <input
                                className="av-input"
                                value={s.name}
                                onChange={(e) => commit({ ...project, scripts: project.scripts.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)) })}
                              />
                              <button
                                className="av-btn danger icon-only"
                                onClick={() => commit({ ...project, scripts: project.scripts.filter((x) => x.id !== s.id) }, `Removed ${s.name}`)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                            <textarea
                              className="av-code-block"
                              spellCheck={false}
                              value={s.source}
                              onChange={(e) => commit({ ...project, scripts: project.scripts.map((x) => (x.id === s.id ? { ...x, source: e.target.value } : x)) })}
                            />
                          </div>
                        ))
                      )}
                    </>
                  )}
                  {/* BUILD & EXPORT TAB */}
                  {drawerTab === "build" && (
                    <>
                      <div className="av-section-head"><span>Commercial Launch &amp; Export</span></div>
                      <div className="av-card" style={{ borderColor: "rgba(213,181,116,0.4)" }}>
                        <strong style={{ color: "#f0d99a" }}>Publish to RAYSTRA Game Center</strong>
                        <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)" }}>
                          Creation is 100% free. Launch commercially with a shareable link at 5% Indie or 2% Studio Pro revenue share.
                        </p>
                        <button className="av-btn primary" onClick={() => setPublishOpen(true)}>
                          <Rocket size={13} /> Launch &amp; Publish Game
                        </button>
                      </div>

                      <div className="av-card">
                        <strong>Standalone Web Build ({project.dimension})</strong>
                        <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)" }}>
                          Exports a single playable HTML5 file for {project.dimension} browser testing.
                        </p>
                        <button
                          className="av-btn primary"
                          onClick={() => {
                            exportStandaloneWebBuild(project);
                            setNotice(`Exported standalone ${project.dimension} HTML5 build`);
                          }}
                        >
                          <Rocket size={13} /> Export {project.dimension} Web Build (.html)
                        </button>
                      </div>

                      <div className="av-card">
                        <strong>Project Backup (.raystra.json)</strong>
                        <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)" }}>
                          Full Format v4 schema with levels, lighting, AI parameters, and scripts.
                        </p>
                        <button className="av-btn" onClick={() => downloadProject(project)}>
                          <Download size={13} /> Download Project JSON
                        </button>
                      </div>

                      <div className="av-card">
                        <strong>Readiness Diagnostics</strong>
                        {buildIssues.length === 0 ? (
                          <span style={{ color: "var(--emerald)", fontSize: 12 }}>All structural runtime checks passed.</span>
                        ) : (
                          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "var(--amber)" }}>
                            {buildIssues.map((issue) => <li key={issue}>{issue}</li>)}
                          </ul>
                        )}
                      </div>

                      <div className="av-card" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        <strong style={{ color: "var(--text-primary)" }}>Platform Status</strong>
                        <span>• Browser 3D PBR &amp; 2D Play Runtime: <b style={{ color: "var(--emerald)" }}>Live</b></span>
                        <span>• Enemy Vision/Hearing AI &amp; Audio: <b style={{ color: "var(--emerald)" }}>Live</b></span>
                        <span>• Commercial Game Center Publishing (2–5% Share): <b style={{ color: "var(--emerald)" }}>Live</b></span>
                        <span>• Standalone 2D/3D Web HTML Export: <b style={{ color: "var(--emerald)" }}>Live</b></span>
                        <span>• Windows/Android/iOS Native Builds: <b style={{ color: "var(--amber)" }}>Planned</b></span>
                      </div>
                    </>
                  )}
                </div>
              </aside>
            )}
          </>
        )}
      </div>

      {publishOpen && <GamePublishModal project={project} onClose={() => setPublishOpen(false)} />}

      {pipelineOpen && (() => {
        const bp = blueprint ?? generateGameBlueprint(project, project.description);
        const qa = qaReport ?? runAutomatedQaValidation(project);
        return (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 80,
              background: "rgba(6, 9, 16, 0.78)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16
            }}
            onClick={() => setPipelineOpen(false)}
          >
            <div
              style={{
                width: "min(920px, 100%)",
                maxHeight: "86vh",
                overflowY: "auto",
                borderRadius: 16,
                border: "1px solid rgba(213, 181, 116, 0.32)",
                background: "#0e131f",
                padding: 20,
                display: "grid",
                gap: 16,
                color: "#eef2f8"
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <span className="av-badge">Blueprint &middot; 12-Department DAG &middot; QA Gate &middot; SBOM</span>
                  <h2 style={{ margin: "6px 0 0", fontSize: 19 }}>{bp.title} ({bp.genre})</h2>
                </div>
                <button type="button" className="av-btn" onClick={() => setPipelineOpen(false)}>Close</button>
              </div>

              <div className="av-card" style={{ borderColor: qa.passed ? "rgba(52,211,153,0.35)" : "rgba(251,113,133,0.45)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong>
                    Automated QA Gate: <span style={{ color: qa.passed ? "#34d399" : "#fb7185" }}>{qa.passed ? `PASSED (${qa.score}%)` : `ACTION NEEDED (${qa.score}%)`}</span>
                  </strong>
                  <button type="button" className="av-btn" onClick={() => setQaReport(runAutomatedQaValidation(project))}>
                    Re-Run QA Checks
                  </button>
                </div>
                <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 6, fontSize: 12 }}>
                  {qa.checks.map((c) => (
                    <div key={c.id} style={{ padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.03)" }}>
                      <span style={{ color: c.passed ? "#34d399" : "#fb7185", fontWeight: 700 }}>
                        {c.passed ? "[PASS]" : "[FAIL]"}
                      </span>{" "}
                      <b>{c.label}</b>
                      <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>{c.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="av-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong>Cloud Save, Version Rollback &amp; Godot 4.3 Export</strong>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="av-btn primary"
                      disabled={cloudSyncing}
                      onClick={() => void syncProjectToCloud(project, bp, `Snapshot (${project.entities.length} objects)`)}
                    >
                      {cloudSyncing ? "Saving..." : cloudProjectId ? "Save New Version" : "Save Project to Cloud"}
                    </button>
                    <button
                      type="button"
                      className="av-btn"
                      onClick={() => {
                        exportGodot4ZipArchive(project);
                        setNotice("Exported Godot 4.3 project (.zip)");
                      }}
                    >
                      Export Godot 4 (.zip)
                    </button>
                  </div>
                </div>

                {cloudVersions.length > 0 && (
                  <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                    <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Saved Versions (Click to Rollback):</span>
                    {cloudVersions.map((ver: any) => (
                      <div
                        key={ver.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: "rgba(255,255,255,0.04)",
                          fontSize: 12
                        }}
                      >
                        <span><b>v{ver.version_number}</b> &middot; {ver.memory_summary || "Snapshot"}</span>
                        <button
                          type="button"
                          className="av-btn"
                          onClick={() => {
                            const restored = migrateProject(ver.project_json);
                            if (restored && validateProject(restored)) {
                              commit(restored, `Restored v${ver.version_number}`);
                              if (ver.blueprint_json) setBlueprint(ver.blueprint_json);
                              setPipelineOpen(false);
                            }
                          }}
                        >
                          Restore v{ver.version_number}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {cloudProjects.length > 0 && (
                  <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                    <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Saved Cloud Games (Click to Resume):</span>
                    {cloudProjects.map((cp: any) => (
                      <div
                        key={cp.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: cp.id === cloudProjectId ? "rgba(213,181,116,0.14)" : "rgba(255,255,255,0.03)",
                          fontSize: 12
                        }}
                      >
                        <span><b>{cp.title}</b> ({cp.genre} &middot; v{cp.active_version})</span>
                        <button
                          type="button"
                          className="av-btn"
                          onClick={() => {
                            const loaded = migrateProject(cp.project_json);
                            if (loaded && validateProject(loaded)) {
                              setCloudProjectId(cp.id);
                              commit(loaded, `Loaded "${cp.title}" (v${cp.active_version})`);
                              if (cp.blueprint_json) setBlueprint(cp.blueprint_json);
                              void refreshCloudProjects(cp.id);
                            }
                          }}
                        >
                          Resume
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                <div className="av-card">
                  <strong>Story &amp; World</strong>
                  <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>{bp.storyOutline}</p>
                  <p style={{ margin: "6px 0 0", fontSize: 12, color: "#93c5fd" }}>
                    Environment: {bp.environmentDesign.biome} &middot; {bp.environmentDesign.weather} &middot; {bp.environmentDesign.timeOfDay}
                  </p>
                </div>

                <div className="av-card">
                  <strong>Characters &amp; Missions</strong>
                  <div style={{ marginTop: 6, display: "grid", gap: 4, fontSize: 12 }}>
                    {bp.mainCharacters.map((c, idx) => (
                      <div key={idx}><b>{c.name}</b> ({c.role})</div>
                    ))}
                    {bp.missionStructure.map((m) => (
                      <div key={m.id} style={{ color: "#34d399" }}>&bull; {m.title}</div>
                    ))}
                  </div>
                </div>

                <div className="av-card">
                  <strong>Hybrid Cloud &amp; Engine Stack</strong>
                  <div style={{ marginTop: 6, display: "grid", gap: 4, fontSize: 12, color: "var(--text-secondary)" }}>
                    <div>Runtime: {bp.technicalArchitecture.instantRuntime}</div>
                    <div>Compiler: {bp.technicalArchitecture.externalCompiler}</div>
                    {workerHealth?.storage && (
                      <div>Storage: <b style={{ color: "#34d399" }}>{workerHealth.storage.primaryBackend}</b> ({workerHealth.storage.freeStorageQuota})</div>
                    )}
                    {Array.isArray(workerHealth?.llmFailoverChain) && workerHealth.llmFailoverChain.length > 0 && (
                      <div>LLM Chain: {workerHealth.llmFailoverChain.map((p: any) => p.name).join(" -> ")}</div>
                    )}
                  </div>
                </div>
              </div>

              {deptTasks.length > 0 && (
                <div className="av-card">
                  <strong>12 AI Production Departments (Dependency DAG)</strong>
                  <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 8 }}>
                    {deptTasks.map((t) => (
                      <div
                        key={t.id}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 10,
                          border: "1px solid rgba(255,255,255,0.08)",
                          background: "rgba(255,255,255,0.03)",
                          fontSize: 12
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <b>{t.title}</b>
                          <span style={{ color: "#34d399", fontSize: 11 }}>{t.status.toUpperCase()}</span>
                        </div>
                        <div style={{ marginTop: 4, color: "var(--text-secondary)" }}>{t.outputSummary}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="av-card">
                <strong>Software Bill of Materials (SBOM) &amp; License Compliance</strong>
                <div style={{ marginTop: 8, display: "grid", gap: 6, fontSize: 12 }}>
                  {RAYSTRA_SOFTWARE_BILL_OF_MATERIALS.map((item) => (
                    <div
                      key={item.component}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "rgba(255,255,255,0.03)",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        flexWrap: "wrap"
                      }}
                    >
                      <div>
                        <b>{item.component}</b> ({item.repositoryOrPackage})
                        <div style={{ color: "var(--text-secondary)" }}>{item.integrationBoundary}</div>
                      </div>
                      <span style={{ color: item.commercialUse === "Rejected" ? "#94a3b8" : "#34d399", fontWeight: 600 }}>
                        {item.license} &middot; {item.commercialUse}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Slim Bottom Status Bar */}
      <footer className="av-status-bar">
        <span>{notice}</span>
        <span>RAYSTRA Engine v4 · {project.entities.length} objects · {project.levels.length} levels · {project.assets.length} assets</span>
      </footer>
    </main>
  );
}