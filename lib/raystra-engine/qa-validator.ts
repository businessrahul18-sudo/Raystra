import type { EngineProject } from "./types";

export interface QaCheckItem {
  id: string;
  label: string;
  severity: "blocker" | "warning" | "info";
  passed: boolean;
  detail: string;
}

export interface QaValidationReport {
  passed: boolean;
  score: number;
  checks: QaCheckItem[];
  blockers: string[];
  warnings: string[];
  checkedAt: string;
}

export function runAutomatedQaValidation(project: EngineProject): QaValidationReport {
  const checks: QaCheckItem[] = [];

  const player = project.entities.find(
    (e) => e.visible && (e.kind === "player" || (e.kind === "vehicle" && e.behavior.role === "player"))
  );
  checks.push({
    id: "qa-player-spawn",
    label: "Playable Character / Vehicle Spawn",
    severity: "blocker",
    passed: Boolean(player),
    detail: player
      ? `Active controller "${player.name}" placed at (${Math.round(player.x)}, ${Math.round(player.y)}, ${Math.round(player.z)})`
      : "No visible player or player-controlled vehicle found in scene."
  });

  const floors = project.entities.filter((e) => e.visible && (e.kind === "terrain" || e.kind === "platform"));
  checks.push({
    id: "qa-floor-colliders",
    label: "Ground & Platform Collider Coverage",
    severity: "blocker",
    passed: floors.length > 0,
    detail:
      floors.length > 0
        ? `${floors.length} solid floor/terrain surface(s) verified.`
        : "No terrain or platform floor found; player will fall out of bounds."
  });

  let trappedInSolid = false;
  if (player) {
    const solids = project.entities.filter((e) => e.visible && (e.kind === "building" || e.kind === "prop"));
    for (const s of solids) {
      const overlapX = Math.abs(player.x + player.width / 2 - (s.x + s.width / 2)) < (player.width + s.width) * 0.42;
      const overlapY = Math.abs(player.y + player.height / 2 - (s.y + s.height / 2)) < (player.height + s.height) * 0.42;
      const overlapZ = Math.abs(player.z - s.z) < (player.depth + s.depth) * 0.42;
      if (overlapX && overlapY && overlapZ) {
        trappedInSolid = true;
        break;
      }
    }
  }
  checks.push({
    id: "qa-spawn-clearance",
    label: "Spawn Clearance & Obstacle Non-Intersection",
    severity: "blocker",
    passed: !trappedInSolid,
    detail: !trappedInSolid
      ? "Player spawn is clear of solid building/prop bounding volumes."
      : "Player spawn intersects a solid building or prop collider."
  });

  const objectives = project.entities.filter((e) => e.visible && (e.kind === "goal" || e.kind === "collectible"));
  const outOfBoundsObj = objectives.find((o) => o.x < -600 || o.x > 1600 || o.z < -700 || o.z > 700);
  checks.push({
    id: "qa-objectives",
    label: "Mission & Objective Reachability",
    severity: "warning",
    passed: objectives.length > 0 && !outOfBoundsObj,
    detail:
      objectives.length === 0
        ? "No goal or collectible objectives placed (sandbox exploration mode)."
        : outOfBoundsObj
        ? `Objective "${outOfBoundsObj.name}" is outside playable world bounds.`
        : `${objectives.length} reachable mission objective(s) verified.`
  });

  const lights = project.entities.filter((e) => e.visible && e.kind === "light");
  const hasLight = (project.settings.ambientLight ?? 0) >= 0.15 || lights.length > 0;
  checks.push({
    id: "qa-lighting",
    label: "Scene Illumination & Contrast",
    severity: "warning",
    passed: hasLight,
    detail: hasLight
      ? `Ambient intensity ${(project.settings.ambientLight ?? 0.4).toFixed(2)} + ${lights.length} dynamic light(s).`
      : "Scene ambient light is very low with zero dynamic lights."
  });

  const withinBudget = project.entities.length <= 220;
  checks.push({
    id: "qa-perf-budget",
    label: "60 FPS WebGL Entity Budget",
    severity: "warning",
    passed: withinBudget,
    detail: `${project.entities.length} active scene entities (target <= 220 for 60 FPS WebGL).`
  });

  const blockers = checks.filter((c) => !c.passed && c.severity === "blocker").map((c) => c.detail);
  const warnings = checks.filter((c) => !c.passed && c.severity === "warning").map((c) => c.detail);
  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    passed: blockers.length === 0,
    score,
    checks,
    blockers,
    warnings,
    checkedAt: new Date().toISOString()
  };
}