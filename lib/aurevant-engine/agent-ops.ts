import { createEntity, createRuntimeId, entityKinds, genres } from "./project";
import type {
  EngineAgentStep,
  EngineBehaviorRole,
  EngineDimension,
  EngineEntity,
  EngineEntityKind,
  EngineGenre,
  EngineProject
} from "./types";

export type AgentOperation =
  | {
      op: "set_project_meta";
      title?: string;
      genre?: EngineGenre;
      dimension?: EngineDimension;
      description?: string;
      clearEntities?: boolean;
    }
  | {
      op: "set_atmosphere";
      background?: string;
      fogColor?: string;
      fogDensity?: number;
      ambientLight?: number;
      gravity?: number;
      shadows?: boolean;
    }
  | {
      op: "add_entity";
      kind: EngineEntityKind;
      name: string;
      x?: number;
      y?: number;
      z?: number;
      width?: number;
      height?: number;
      depth?: number;
      rotationY?: number;
      color?: string;
      tags?: string[];
      lightFlicker?: boolean;
      lightIntensity?: number;
      lightDistance?: number;
      role?: EngineBehaviorRole;
      speed?: number;
      patrolDistance?: number;
      detectionRadius?: number;
      hearingRadius?: number;
      attackRange?: number;
      damage?: number;
      health?: number;
    }
  | {
      op: "update_entity";
      targetNameOrId: string;
      name?: string;
      x?: number;
      y?: number;
      z?: number;
      width?: number;
      height?: number;
      depth?: number;
      rotationX?: number;
      rotationY?: number;
      rotationZ?: number;
      color?: string;
      visible?: boolean;
      role?: EngineBehaviorRole;
      speed?: number;
      detectionRadius?: number;
      hearingRadius?: number;
      attackRange?: number;
      damage?: number;
      lightFlicker?: boolean;
    }
  | {
      op: "remove_entity";
      targetNameOrId: string;
    }
  | {
      op: "add_level";
      name: string;
      description?: string;
      background?: string;
      fogColor?: string;
      fogDensity?: number;
      switchTo?: boolean;
    }
  | {
      op: "switch_level";
      levelNameOrId: string;
    }
  | {
      op: "upsert_script";
      name: string;
      source: string;
      attachToEntity?: string;
    }
  | {
      op: "set_system";
      system: keyof EngineProject["systems"];
      enabled: boolean;
    }
  | {
      op: "control_preview";
      state: "play" | "stop";
    };

export type AgentExecutionResult = {
  project: EngineProject;
  changed: boolean;
  steps: EngineAgentStep[];
  play?: boolean;
};

const VALID_HEX = /^#[0-9a-f]{6}$/i;
const VALID_ROLES: EngineBehaviorRole[] = ["none", "player", "patrol", "chase", "guard", "collect", "finish"];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function numOr(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}

function cloneProject(p: EngineProject): EngineProject {
  return {
    ...p,
    settings: { ...p.settings },
    systems: { ...p.systems },
    entities: p.entities.map((e) => ({
      ...e,
      tags: [...e.tags],
      physics: { ...e.physics },
      behavior: { ...e.behavior },
      material: e.material ? { ...e.material } : undefined,
      light: e.light ? { ...e.light } : undefined
    })),
    levels: p.levels.map((l) => ({ ...l, entityIds: [...l.entityIds] })),
    assets: [...p.assets],
    scripts: p.scripts.map((s) => ({ ...s })),
    milestones: [...p.milestones]
  };
}

function findEntity(p: EngineProject, query: string, selectedId?: string): EngineEntity | undefined {
  const q = query.trim().toLowerCase();
  if (q === "selected" || q === "current") {
    return p.entities.find((e) => e.id === selectedId);
  }
  return (
    p.entities.find((e) => e.id.toLowerCase() === q) ??
    p.entities.find((e) => e.name.toLowerCase() === q) ??
    p.entities.find((e) => e.name.toLowerCase().includes(q) || e.kind.toLowerCase() === q)
  );
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const sliced = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
        if (sliced && typeof sliced === "object" && !Array.isArray(sliced)) {
          return sliced as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function applyAgentOperations(
  current: EngineProject,
  rawOps: unknown[],
  selectedId?: string
): AgentExecutionResult {
  const p = cloneProject(current);
  const steps: EngineAgentStep[] = [];
  let changed = false;
  let play: boolean | undefined;

  const ops = rawOps.slice(0, 35) as AgentOperation[];

  for (const item of ops) {
    if (!item || typeof item !== "object" || typeof item.op !== "string") continue;

    switch (item.op) {
      case "set_project_meta": {
        if (typeof item.title === "string" && item.title.trim()) p.title = item.title.trim().slice(0, 120);
        if (item.genre && genres.includes(item.genre)) p.genre = item.genre;
        if (item.dimension === "2D" || item.dimension === "3D") {
          p.dimension = item.dimension;
          p.settings.cameraMode = item.dimension;
        }
        if (typeof item.description === "string" && item.description.trim()) {
          p.description = item.description.trim().slice(0, 12000);
        }
        if (item.clearEntities === true) {
          p.entities = [];
          p.levels = p.levels.map((l) => (l.id === p.activeLevelId ? { ...l, entityIds: [] } : l));
        }
        changed = true;
        steps.push({ label: "Configured Project", detail: `${p.title} (${p.genre} · ${p.dimension})`, status: "done" });
        break;
      }

      case "set_atmosphere": {
        const active = p.levels.find((l) => l.id === p.activeLevelId);
        if (typeof item.background === "string" && VALID_HEX.test(item.background)) {
          p.settings.background = item.background;
          if (active) active.background = item.background;
        }
        if (typeof item.fogColor === "string" && VALID_HEX.test(item.fogColor)) {
          p.settings.fogColor = item.fogColor;
          if (active) active.fogColor = item.fogColor;
        }
        if (item.fogDensity !== undefined) {
          const fd = numOr(item.fogDensity, p.settings.fogDensity ?? 0.015, 0, 0.08);
          p.settings.fogDensity = fd;
          if (active) active.fogDensity = fd;
        }
        if (item.ambientLight !== undefined) {
          const al = numOr(item.ambientLight, p.settings.ambientLight, 0.05, 1.8);
          p.settings.ambientLight = al;
          if (active) active.ambientIntensity = al;
        }
        if (item.gravity !== undefined) {
          p.settings.gravity = numOr(item.gravity, p.settings.gravity, 0, 5000);
        }
        if (typeof item.shadows === "boolean") {
          p.settings.shadows = item.shadows;
        }
        changed = true;
        steps.push({
          label: "Updated Atmosphere",
          detail: `Ambient ${p.settings.ambientLight.toFixed(2)} · Fog ${(p.settings.fogDensity ?? 0).toFixed(3)}`,
          status: "done"
        });
        break;
      }

      case "add_entity": {
        const kind = entityKinds.includes(item.kind) ? item.kind : "prop";
        const name = typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : `New ${kind}`;
        const width = numOr(item.width, kind === "terrain" || kind === "platform" ? 260 : 40, 8, 2400);
        const height = numOr(item.height, kind === "building" ? 160 : kind === "platform" || kind === "terrain" ? 44 : 52, 6, 1200);
        const depth = numOr(item.depth, kind === "terrain" ? 360 : Math.max(24, Math.round(width * 0.6)), 6, 1600);
        const x = numOr(item.x, 320, -2000, 2000);
        const y = numOr(item.y, kind === "terrain" ? 392 : 335, -1000, 1200);
        const z = numOr(item.z, 0, -1500, 1500);
        const id = createRuntimeId(kind);

        const entity = createEntity(kind, name, x, y, width, height, z, id, {
          depth,
          rotationY: numOr(item.rotationY, 0, -360, 360),
          color: typeof item.color === "string" && VALID_HEX.test(item.color) ? item.color : undefined,
          tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === "string").slice(0, 16) : [],
          light:
            kind === "light"
              ? {
                  type: "point",
                  intensity: numOr(item.lightIntensity, 2.4, 0.2, 8),
                  distance: numOr(item.lightDistance, 26, 4, 80),
                  castShadow: true,
                  flicker: item.lightFlicker === true
                }
              : undefined,
          behavior: {
            role: item.role && VALID_ROLES.includes(item.role) ? item.role : kind === "player" ? "player" : kind === "enemy" ? "chase" : kind === "goal" ? "finish" : kind === "collectible" ? "collect" : "none",
            speed: numOr(item.speed, kind === "enemy" ? 110 : kind === "vehicle" ? 280 : 190, 10, 800),
            patrolDistance: numOr(item.patrolDistance, 160, 20, 900),
            detectionRadius: item.detectionRadius !== undefined ? numOr(item.detectionRadius, 210, 40, 900) : undefined,
            hearingRadius: item.hearingRadius !== undefined ? numOr(item.hearingRadius, 260, 40, 900) : undefined,
            attackRange: item.attackRange !== undefined ? numOr(item.attackRange, 48, 16, 250) : undefined,
            damage: item.damage !== undefined ? numOr(item.damage, 25, 1, 200) : undefined,
            health: item.health !== undefined ? numOr(item.health, 100, 1, 2000) : undefined,
            maxHealth: item.health !== undefined ? numOr(item.health, 100, 1, 2000) : undefined
          }
        });

        p.entities.push(entity);
        const active = p.levels.find((l) => l.id === p.activeLevelId);
        if (active && !active.entityIds.includes(id)) active.entityIds.push(id);
        changed = true;
        steps.push({ label: `Added ${entity.name}`, detail: `${entity.kind} at (${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)})`, status: "done" });
        break;
      }

      case "update_entity": {
        const target = typeof item.targetNameOrId === "string" ? findEntity(p, item.targetNameOrId, selectedId) : undefined;
        if (!target) {
          steps.push({ label: "Update Skipped", detail: `Could not find object “${String(item.targetNameOrId ?? "")}”`, status: "skipped" });
          break;
        }
        if (typeof item.name === "string" && item.name.trim()) target.name = item.name.trim().slice(0, 80);
        if (item.x !== undefined) target.x = numOr(item.x, target.x, -2000, 2000);
        if (item.y !== undefined) target.y = numOr(item.y, target.y, -1000, 1200);
        if (item.z !== undefined) target.z = numOr(item.z, target.z, -1500, 1500);
        if (item.width !== undefined) target.width = numOr(item.width, target.width, 6, 2400);
        if (item.height !== undefined) target.height = numOr(item.height, target.height, 6, 1200);
        if (item.depth !== undefined) target.depth = numOr(item.depth, target.depth, 6, 1600);
        if (item.rotationX !== undefined) target.rotationX = numOr(item.rotationX, target.rotationX, -360, 360);
        if (item.rotationY !== undefined) target.rotationY = numOr(item.rotationY, target.rotationY, -360, 360);
        if (item.rotationZ !== undefined) target.rotationZ = numOr(item.rotationZ, target.rotationZ, -360, 360);
        if (typeof item.color === "string" && VALID_HEX.test(item.color)) target.color = item.color;
        if (typeof item.visible === "boolean") target.visible = item.visible;
        if (item.role && VALID_ROLES.includes(item.role)) target.behavior.role = item.role;
        if (item.speed !== undefined) target.behavior.speed = numOr(item.speed, target.behavior.speed, 10, 800);
        if (item.detectionRadius !== undefined) target.behavior.detectionRadius = numOr(item.detectionRadius, 210, 40, 900);
        if (item.hearingRadius !== undefined) target.behavior.hearingRadius = numOr(item.hearingRadius, 260, 40, 900);
        if (item.attackRange !== undefined) target.behavior.attackRange = numOr(item.attackRange, 48, 16, 250);
        if (item.damage !== undefined) target.behavior.damage = numOr(item.damage, 25, 1, 200);
        if (typeof item.lightFlicker === "boolean" && target.light) target.light.flicker = item.lightFlicker;
        changed = true;
        steps.push({ label: `Updated ${target.name}`, detail: `Modified ${target.kind} properties`, status: "done" });
        break;
      }

      case "remove_entity": {
        const target = typeof item.targetNameOrId === "string" ? findEntity(p, item.targetNameOrId, selectedId) : undefined;
        if (!target) {
          steps.push({ label: "Delete Skipped", detail: `Object “${String(item.targetNameOrId ?? "")}” not found`, status: "skipped" });
          break;
        }
        p.entities = p.entities.filter((e) => e.id !== target.id);
        p.levels = p.levels.map((l) => ({ ...l, entityIds: l.entityIds.filter((id) => id !== target.id) }));
        changed = true;
        steps.push({ label: `Removed ${target.name}`, detail: "Deleted from scene and levels", status: "done" });
        break;
      }

      case "add_level": {
        const id = createRuntimeId("level");
        const bg = typeof item.background === "string" && VALID_HEX.test(item.background) ? item.background : p.settings.background;
        const level = {
          id,
          name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : `Level ${p.levels.length + 1}`,
          description: typeof item.description === "string" ? item.description.slice(0, 400) : "",
          entityIds: p.entities.filter((e) => ["player", "terrain", "platform", "camera", "light"].includes(e.kind)).map((e) => e.id),
          background: bg,
          fogColor: typeof item.fogColor === "string" && VALID_HEX.test(item.fogColor) ? item.fogColor : bg,
          fogDensity: numOr(item.fogDensity, p.settings.fogDensity ?? 0.016, 0, 0.08),
          ambientIntensity: p.settings.ambientLight
        };
        p.levels.push(level);
        if (item.switchTo !== false) {
          p.activeLevelId = id;
          p.settings.background = level.background;
          p.settings.fogColor = level.fogColor;
          p.settings.fogDensity = level.fogDensity;
        }
        changed = true;
        steps.push({ label: `Created ${level.name}`, detail: level.description || "Added playable level", status: "done" });
        break;
      }

      case "switch_level": {
        const q = String(item.levelNameOrId ?? "").toLowerCase();
        const found = p.levels.find((l) => l.id.toLowerCase() === q || l.name.toLowerCase().includes(q));
        if (found) {
          p.activeLevelId = found.id;
          p.settings.background = found.background;
          p.settings.fogColor = found.fogColor ?? found.background;
          p.settings.fogDensity = found.fogDensity ?? p.settings.fogDensity;
          changed = true;
          steps.push({ label: "Switched Level", detail: `Active level is now ${found.name}`, status: "done" });
        }
        break;
      }

      case "upsert_script": {
        const name = typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : `System${p.scripts.length + 1}.js`;
        const source = typeof item.source === "string" ? item.source.slice(0, 12000) : "// Script";
        const existing = p.scripts.find((s) => s.name.toLowerCase() === name.toLowerCase());
        if (existing) existing.source = source;
        else p.scripts.push({ id: createRuntimeId("script"), name, language: "javascript", source, enabled: true });

        if (typeof item.attachToEntity === "string" && item.attachToEntity.trim()) {
          const ent = findEntity(p, item.attachToEntity, selectedId);
          if (ent) ent.script = name;
        }
        p.systems.scripting = true;
        changed = true;
        steps.push({ label: `Wrote Script ${name}`, detail: "Saved in Code workspace", status: "done" });
        break;
      }

      case "set_system": {
        if (item.system in p.systems && typeof item.enabled === "boolean") {
          p.systems[item.system] = item.enabled;
          changed = true;
          steps.push({ label: `${item.enabled ? "Enabled" : "Disabled"} ${item.system}`, detail: "Updated engine system config", status: "done" });
        }
        break;
      }

      case "control_preview": {
        play = item.state === "play";
        steps.push({ label: play ? "Started Play Mode" : "Stopped Play Mode", detail: "Runtime state updated", status: "done" });
        break;
      }
    }
  }

  return { project: p, changed, steps, play };
}