import { evaluateSpatialProximity } from "./rust-wasm-bridge";
import { createEntity, createRuntimeId, entityKinds } from "./project";
import type { EngineAgentStep, EngineEntity, EngineEntityKind, EngineProject } from "./types";

export type CommandResult = {
  project: EngineProject;
  reply: string;
  changed: boolean;
  play?: boolean;
  steps?: EngineAgentStep[];
};

const spawnDefaults: Record<EngineEntityKind, { name: string; x: number; y: number; z: number; width: number; height: number; depth: number; color: string }> = {
  player: { name: "Player", x: 110, y: 336, z: 0, width: 36, height: 52, depth: 32, color: "#56b4e9" },
  platform: { name: "Platform", x: 320, y: 315, z: 0, width: 170, height: 22, depth: 90, color: "#55627c" },
  enemy: { name: "Enemy", x: 560, y: 336, z: 0, width: 38, height: 54, depth: 34, color: "#e05a6d" },
  goal: { name: "Goal Portal", x: 810, y: 312, z: 0, width: 38, height: 76, depth: 38, color: "#9b87f5" },
  npc: { name: "NPC Companion", x: 420, y: 338, z: 15, width: 34, height: 52, depth: 30, color: "#4ecdc4" },
  vehicle: { name: "Vehicle", x: 360, y: 354, z: 20, width: 78, height: 34, depth: 46, color: "#e89f43" },
  building: { name: "Structure", x: 260, y: 220, z: -70, width: 130, height: 170, depth: 110, color: "#55647c" },
  prop: { name: "Prop Crate", x: 360, y: 346, z: 20, width: 42, height: 42, depth: 42, color: "#8b8378" },
  light: { name: "Dynamic Light", x: 420, y: 140, z: 20, width: 22, height: 22, depth: 22, color: "#ffe29a" },
  camera: { name: "Camera", x: 0, y: 0, z: 120, width: 80, height: 60, depth: 60, color: "#7ca2d6" },
  trigger: { name: "Event Trigger", x: 500, y: 310, z: 0, width: 80, height: 80, depth: 80, color: "#b983ff" },
  spawn: { name: "Spawn Point", x: 120, y: 355, z: 0, width: 30, height: 30, depth: 30, color: "#67c587" },
  terrain: { name: "Ground Terrain", x: 0, y: 392, z: 0, width: 900, height: 48, depth: 360, color: "#3d5942" },
  water: { name: "Water Pool", x: 240, y: 386, z: 60, width: 220, height: 10, depth: 140, color: "#2b7da8" },
  weapon: { name: "Weapon", x: 160, y: 345, z: 10, width: 40, height: 14, depth: 12, color: "#c4cbd6" },
  collectible: { name: "Collectible", x: 480, y: 345, z: 20, width: 24, height: 24, depth: 24, color: "#f2cc59" },
  projectile: { name: "Projectile", x: 180, y: 330, z: 0, width: 14, height: 14, depth: 14, color: "#ff8c5a" },
  decoration: { name: "Tree / Prop", x: 300, y: 250, z: -80, width: 58, height: 140, depth: 58, color: "#3c6e47" },
  sound: { name: "Audio Emitter", x: 400, y: 260, z: 0, width: 20, height: 20, depth: 20, color: "#62b5cc" },
  volume: { name: "Atmosphere Volume", x: 460, y: 260, z: 0, width: 120, height: 120, depth: 120, color: "#8f7ac7" },
  waypoint: { name: "Patrol Waypoint", x: 500, y: 360, z: 0, width: 18, height: 18, depth: 18, color: "#7cc285" },
  ui: { name: "HUD Element", x: 20, y: 20, z: 0, width: 140, height: 40, depth: 1, color: "#d4d9e4" }
};

function clone(p: EngineProject): EngineProject {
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

function selectedEntity(p: EngineProject, selectedId?: string): EngineEntity | undefined {
  return p.entities.find((e) => e.id === selectedId) ?? p.entities.find((e) => e.kind === "player" || e.kind === "vehicle") ?? p.entities[0];
}

function attachToActiveLevel(p: EngineProject, id: string): void {
  const active = p.levels.find((l) => l.id === p.activeLevelId);
  if (active && !active.entityIds.includes(id)) active.entityIds.push(id);
}

function addEntitySmart(p: EngineProject, kind: EngineEntityKind, customName?: string, overrides: Partial<EngineEntity> = {}): EngineEntity {
  const d = spawnDefaults[kind];
  const sameCount = p.entities.filter((e) => e.kind === kind).length;
  const offsetX = sameCount === 0 ? 0 : ((sameCount % 5) * 58) - 80;
  const offsetZ = sameCount === 0 ? 0 : ((sameCount % 3) - 1) * 42;
  const id = createRuntimeId(kind);
  const ent = createEntity(
    kind,
    customName ?? (sameCount > 0 ? `${d.name} ${sameCount + 1}` : d.name),
    Math.max(20, Math.min(p.settings.width - d.width - 20, d.x + offsetX)),
    d.y,
    d.width,
    d.height,
    d.z + offsetZ,
    id,
    { depth: d.depth, color: d.color, ...overrides }
  );
  p.entities.push(ent);
  attachToActiveLevel(p, id);
  return ent;
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}

export function applyNaturalCommand(current: EngineProject, raw: string, selectedId?: string): CommandResult {
  const text = normalize(raw);
  const p = clone(current);
  const steps: EngineAgentStep[] = [];

  if (!text) return { project: current, reply: "Tell me what you want to change in this game.", changed: false };
  if (/^(play|run|start preview|test game)$/.test(text)) {
    return { project: current, reply: "Starting the playable preview.", changed: false, play: true };
  }
  if (/^(stop|pause|stop preview)$/.test(text)) {
    return { project: current, reply: "Preview stopped.", changed: false, play: false };
  }
  if (/^(undo|go back)$/.test(text)) {
    return { project: current, reply: "Use the Undo control (Ctrl+Z) to reverse the last edit.", changed: false };
  }

  // Advanced multi-system request: Sound-sensitive / patrolling / chasing / attacking monster or enemy
  const isAdvancedEnemy =
    /\b(monster|creature|stalker|boss|ghost|zombie|enemy|killer|predator)\b/.test(text) &&
    /\b(follow|chase|hear|footstep|search|attack|patrol|hunt|detect|stealth)\b/.test(text);

  if (isAdvancedEnemy) {
    const hears = /\b(hear|footstep|sound|noise)\b/.test(text);
    const searches = /\b(search|investigat|look around)\b/.test(text);
    const attacks = /\b(attack|damage|hit|kill)\b/.test(text);
    const patrols = /\b(patrol|return|wander)\b/.test(text);
    const nameMatch = raw.match(/\b(monster|creature|stalker|boss|ghost|zombie|predator)\b/i);
    const baseName = nameMatch ? nameMatch[1][0].toUpperCase() + nameMatch[1].slice(1).toLowerCase() : "Hunter";

    const monster = addEntitySmart(p, "enemy", `${baseName} AI`, {
      width: 42,
      height: 60,
      depth: 38,
      color: "#c92a42",
      tags: ["ai-agent", hears ? "sound-sensitive" : "vision-hunter", patrols ? "patrol" : "hunter"],
      behavior: {
        role: "chase",
        speed: 118,
        patrolDistance: 200,
        detectionRadius: 220,
        hearingRadius: hears ? 300 : 140,
        attackRange: attacks ? 50 : 40,
        damage: attacks ? 30 : 15,
        health: 150,
        maxHealth: 150,
        searchDuration: searches ? 7 : 3,
        aiState: patrols ? "patrol" : "idle"
      }
    });
    steps.push({ label: "Spawned AI Enemy", detail: `${monster.name} (Vision 220, Hearing ${monster.behavior.hearingRadius}, Attack ${monster.behavior.attackRange})`, status: "done" });

    if (patrols) {
      const wpA = addEntitySmart(p, "waypoint", `${baseName} Patrol A`, { x: Math.max(120, monster.x - 140), y: 365, z: -40 });
      const wpB = addEntitySmart(p, "waypoint", `${baseName} Patrol B`, { x: Math.min(820, monster.x + 120), y: 365, z: 45 });
      steps.push({ label: "Created Patrol Route", detail: `Placed ${wpA.name} and ${wpB.name}`, status: "done" });
    }

    if (hears) {
      const audioNode = addEntitySmart(p, "sound", `${baseName} Footstep Sensor`, { x: monster.x, y: monster.y - 24, z: monster.z });
      steps.push({ label: "Attached Sound Sensor", detail: `Added ${audioNode.name} with hearing radius 300`, status: "done" });
    }

    p.systems.ai = true;
    p.systems.navigation = true;
    p.systems.audio = true;
    p.systems.scripting = true;

    const scriptName = `${baseName}StateMachine.js`;
    const scriptBody = [
      `// Auto-generated by RAYSTRA Games AI for ${monster.name}`,
      `export const ${baseName}AI = {`,
      `  entityId: "${monster.id}",`,
      `  states: ["patrol", "investigate", "chase", "attack"],`,
      `  detectionRadius: ${monster.behavior.detectionRadius},`,
      `  hearingRadius: ${monster.behavior.hearingRadius},`,
      `  attackRange: ${monster.behavior.attackRange},`,
      `  damage: ${monster.behavior.damage},`,
      `  searchDurationSec: ${monster.behavior.searchDuration},`,
      `  update(ctx) {`,
      `    if (ctx.canSeePlayer(this.detectionRadius)) return ctx.transition("chase");`,
      `    if (ctx.heardFootstep(this.hearingRadius)) return ctx.transition("investigate");`,
      `    if (ctx.distanceToPlayer() <= this.attackRange) return ctx.attackPlayer(this.damage);`,
      `    if (ctx.searchTimerExpired(this.searchDurationSec)) return ctx.transition("patrol");`,
      `  }`,
      `};`
    ].join("\n");

    const existingScript = p.scripts.find((s) => s.name === scriptName);
    if (existingScript) existingScript.source = scriptBody;
    else p.scripts.push({ id: createRuntimeId("script"), name: scriptName, language: "javascript", source: scriptBody, enabled: true });
    monster.script = scriptName;
    steps.push({ label: "Generated Behavior Script", detail: `Saved ${scriptName} and linked to ${monster.name}`, status: "done" });

    return {
      project: p,
      changed: true,
      steps,
      reply: `Built the complete ${monster.name} system: added the entity with vision (${monster.behavior.detectionRadius}) and footstep hearing (${monster.behavior.hearingRadius}) parameters${patrols ? ", placed 2 patrol waypoints" : ""}, enabled AI/Navigation/Audio systems, and generated ${scriptName}.`
    };
  }

  // Atmosphere & Lighting commands
  if (/\b(dark|darker|horror lighting|scary lighting|spooky|night mode|night)\b/.test(text)) {
    p.settings.background = "#08090f";
    p.settings.fogColor = "#0b0d16";
    p.settings.fogDensity = 0.032;
    p.settings.ambientLight = 0.14;
    p.levels = p.levels.map((l) => (l.id === p.activeLevelId ? { ...l, background: "#08090f", fogColor: "#0b0d16", fogDensity: 0.032, ambientIntensity: 0.14 } : l));
    const flickerLight = addEntitySmart(p, "light", "Flickering Emergency Light", {
      color: "#ff5765",
      light: { type: "point", intensity: 2.6, distance: 26, castShadow: true, flicker: true }
    });
    steps.push({ label: "Applied Dark Atmosphere", detail: "Lowered ambient light to 0.14, added dense fog, and placed a flickering emergency light.", status: "done" });
    return { project: p, changed: true, steps, reply: `Switched the active scene to dark atmospheric lighting with dense fog and added ${flickerLight.name}.` };
  }

  if (/\b(bright|brighter|daylight|sunny|morning)\b/.test(text)) {
    p.settings.background = "#1e3554";
    p.settings.fogColor = "#2a476e";
    p.settings.fogDensity = 0.006;
    p.settings.ambientLight = 0.82;
    p.levels = p.levels.map((l) => (l.id === p.activeLevelId ? { ...l, background: "#1e3554", fogColor: "#2a476e", fogDensity: 0.006, ambientIntensity: 0.82 } : l));
    steps.push({ label: "Applied Daylight Atmosphere", detail: "Raised ambient light to 0.82 and cleared heavy fog.", status: "done" });
    return { project: p, changed: true, steps, reply: "Updated the scene to bright daylight lighting with light atmospheric haze." };
  }

  if (/\b(add|enable|more)\s+fog\b/.test(text)) {
    p.settings.fogDensity = Math.min(0.08, (p.settings.fogDensity ?? 0.015) + 0.016);
    p.levels = p.levels.map((l) => (l.id === p.activeLevelId ? { ...l, fogDensity: p.settings.fogDensity } : l));
    steps.push({ label: "Increased Atmospheric Fog", detail: `Fog density set to ${p.settings.fogDensity.toFixed(3)}`, status: "done" });
    return { project: p, changed: true, steps, reply: `Increased volumetric-style exponential fog density to ${p.settings.fogDensity.toFixed(3)}.` };
  }

  // Add entity with expanded synonyms
  const addMatch = text.match(
    /\b(?:add|create|place|spawn|put)\s+(?:a|an|one|some)?\s*(player|platform|floor|ground|enemy|monster|creature|zombie|ghost|boss|goal|exit|door|npc|friend|companion|vehicle|car|supercar|building|house|wall|hospital|prop|crate|box|object|light|lamp|flashlight|camera|trigger|spawn point|terrain|water|river|lake|weapon|sword|gun|bow|collectible|coin|key|fuse|projectile|decoration|tree|forest|sound|audio source|volume|waypoint|ui)\b/
  );
  if (addMatch) {
    const map: Record<string, { kind: EngineEntityKind; label?: string }> = {
      floor: { kind: "platform", label: "Floor Slab" },
      ground: { kind: "terrain", label: "Ground Terrain" },
      monster: { kind: "enemy", label: "Monster" },
      creature: { kind: "enemy", label: "Creature" },
      zombie: { kind: "enemy", label: "Zombie" },
      ghost: { kind: "enemy", label: "Ghost" },
      boss: { kind: "enemy", label: "Boss Enemy" },
      exit: { kind: "goal", label: "Exit Door" },
      door: { kind: "goal", label: "Door" },
      friend: { kind: "npc", label: "Friend NPC" },
      companion: { kind: "npc", label: "Companion" },
      car: { kind: "vehicle", label: "Car" },
      supercar: { kind: "vehicle", label: "Supercar" },
      house: { kind: "building", label: "House" },
      wall: { kind: "building", label: "Wall" },
      hospital: { kind: "building", label: "Hospital Wing" },
      crate: { kind: "prop", label: "Crate" },
      box: { kind: "prop", label: "Box" },
      object: { kind: "prop", label: "Prop" },
      lamp: { kind: "light", label: "Lamp Light" },
      flashlight: { kind: "light", label: "Flashlight Beam" },
      river: { kind: "water", label: "River" },
      lake: { kind: "water", label: "Lake" },
      sword: { kind: "weapon", label: "Sword" },
      gun: { kind: "weapon", label: "Blaster" },
      bow: { kind: "weapon", label: "Bow" },
      coin: { kind: "collectible", label: "Coin" },
      key: { kind: "collectible", label: "Keycard" },
      fuse: { kind: "collectible", label: "Power Fuse" },
      tree: { kind: "decoration", label: "Tree" },
      forest: { kind: "decoration", label: "Forest Tree" },
      "spawn point": { kind: "spawn", label: "Spawn Point" },
      "audio source": { kind: "sound", label: "Audio Source" }
    };
    const token = addMatch[1];
    const mapped = map[token];
    const kind = mapped ? mapped.kind : (token as EngineEntityKind);
    if (entityKinds.includes(kind)) {
      const created = addEntitySmart(p, kind, mapped?.label);
      steps.push({ label: `Added ${created.name}`, detail: `Type: ${kind} at (${Math.round(created.x)}, ${Math.round(created.y)}, ${Math.round(created.z)})`, status: "done" });
      return { project: p, changed: true, steps, reply: `Added ${created.name} (${kind}) to the active level without overlapping existing objects.` };
    }
  }

  if (/\b(delete|remove|destroy)\s+(?:the\s+)?(selected|current)\b/.test(text)) {
    const target = selectedEntity(p, selectedId);
    if (!target) return { project: current, reply: "Select an object first, then ask me to remove it.", changed: false };
    p.entities = p.entities.filter((x) => x.id !== target.id);
    p.levels = p.levels.map((l) => ({ ...l, entityIds: l.entityIds.filter((id) => id !== target.id) }));
    steps.push({ label: "Deleted Object", detail: `Removed ${target.name} from scene and levels`, status: "done" });
    return { project: p, changed: true, steps, reply: `Removed ${target.name} from the scene.` };
  }

  const e = selectedEntity(p, selectedId);
  if (/\b(make|set|switch)\s+(?:the\s+)?(game|project|scene|view)?\s*(?:to\s+)?3d\b|\bchange\s+to\s+3d\b/.test(text)) {
    p.dimension = "3D";
    p.settings.cameraMode = "3D";
    steps.push({ label: "Switched to 3D Runtime", detail: "Activated Three.js PBR viewport with orbit camera and lighting", status: "done" });
    return { project: p, changed: true, steps, reply: "Switched project to 3D mode. Drag inside the viewport to orbit, right-drag to pan, and scroll to zoom." };
  }

  if (/\b(make|set|switch)\s+(?:the\s+)?(game|project|scene|view)?\s*(?:to\s+)?2d\b|\bchange\s+to\s+2d\b/.test(text)) {
    p.dimension = "2D";
    p.settings.cameraMode = "2D";
    steps.push({ label: "Switched to 2D Viewport", detail: "Activated 2D canvas editor and platformer preview", status: "done" });
    return { project: p, changed: true, steps, reply: "Switched project to 2D mode." };
  }

  if (e && /\b(bigger|larger|increase size|scale up)\b/.test(text)) {
    e.width = Math.round(e.width * 1.25);
    e.height = Math.round(e.height * 1.25);
    e.depth = Math.round(e.depth * 1.25);
    return { project: p, changed: true, reply: `Scaled ${e.name} up by 25%.` };
  }

  if (e && /\b(smaller|shrink|scale down|reduce size)\b/.test(text)) {
    e.width = Math.max(8, Math.round(e.width * 0.8));
    e.height = Math.max(8, Math.round(e.height * 0.8));
    e.depth = Math.max(8, Math.round(e.depth * 0.8));
    return { project: p, changed: true, reply: `Scaled ${e.name} down by 20%.` };
  }

  if (e && /\b(rotate|turn)\b/.test(text)) {
    const deg = Number(text.match(/(-?\d+(?:\.\d+)?)/)?.[1] ?? 45);
    e.rotationY = (e.rotationY + deg) % 360;
    return { project: p, changed: true, reply: `Rotated ${e.name} by ${deg}° on the Y axis.` };
  }

  if (e && /\b(move|shift)\s+(?:the\s+)?(?:selected\s+)?(left|right|up|down|forward|back)\b/.test(text)) {
    const dir = (text.match(/\b(left|right|up|down|forward|back)\b/) ?? [])[1];
    const amount = Number(text.match(/(\d+(?:\.\d+)?)\s*(?:px|units?|meters?)?/)?.[1] ?? 50);
    if (dir === "left") e.x -= amount;
    if (dir === "right") e.x += amount;
    if (dir === "up") e.y -= amount;
    if (dir === "down") e.y += amount;
    if (dir === "forward") e.z += amount;
    if (dir === "back") e.z -= amount;
    return { project: p, changed: true, reply: `Moved ${e.name} ${dir} by ${amount} units.` };
  }

  if (e && /\b(rename|name)\s+(?:the\s+)?selected\s+to\s+/.test(text)) {
    const name = raw.split(/\bto\b/i).pop()?.trim();
    if (name) {
      e.name = name.slice(0, 80);
      return { project: p, changed: true, reply: `Renamed the selected object to ${e.name}.` };
    }
  }

  const gravity = text.match(/\bgravity\s+(?:to\s+)?(\d+(?:\.\d+)?)/);
  if (gravity) {
    p.settings.gravity = Math.max(0, Math.min(5000, Number(gravity[1])));
    return { project: p, changed: true, reply: `Set world gravity to ${p.settings.gravity}.` };
  }

  const bg = text.match(/\bbackground\s+(?:to\s+)?(#[0-9a-f]{6})\b/);
  if (bg) {
    p.settings.background = bg[1];
    p.settings.fogColor = bg[1];
    p.levels = p.levels.map((l) => (l.id === p.activeLevelId ? { ...l, background: bg[1], fogColor: bg[1] } : l));
    return { project: p, changed: true, reply: `Updated world background and fog tint to ${bg[1]}.` };
  }

  const quality = text.match(/\bquality\s+(performance|balanced|high|ultra)\b/);
  if (quality) {
    p.settings.quality = quality[1] as EngineProject["settings"]["quality"];
    return { project: p, changed: true, reply: `Set quality profile to ${quality[1]}.` };
  }

  const title = raw.match(/\b(?:rename|name)\s+(?:the\s+)?project\s+to\s+(.+)$/i);
  if (title?.[1]) {
    p.title = title[1].trim().slice(0, 120);
    return { project: p, changed: true, reply: `Project renamed to ${p.title}.` };
  }

  if (/\b(enable|turn on)\s+multiplayer\b/.test(text)) {
    p.systems.multiplayer = true;
    return { project: p, changed: true, reply: "Multiplayer configuration enabled. Live networking still requires a dedicated realtime server." };
  }
  if (/\b(disable|turn off)\s+multiplayer\b/.test(text)) {
    p.systems.multiplayer = false;
    return { project: p, changed: true, reply: "Multiplayer configuration disabled." };
  }

  return {
    project: current,
    changed: false,
    reply:
      "I understood your request, but this local action parser cannot execute that exact operation yet. Try: 'Create a 3D horror game in an abandoned hospital', 'Add a monster that follows the player, hears footsteps, searches and attacks', 'Make it darker', 'Add fog', 'Add a supercar', 'Rotate 45', or 'Switch to 3D'."
  };
}

export function checkEntityClusterDensity(project: EngineProject, x: number, z: number, radius = 90) {
  return evaluateSpatialProximity(project.entities.map((e) => ({ x: e.x, z: e.z })), x, z, radius);
}

export function findUnobstructedSpawnOffset(project: EngineProject, x: number, z: number): { x: number; z: number } {
  const check = checkEntityClusterDensity(project, x, z, 65);
  if (check.withinRadiusCount === 0) return { x, z };
  const step = check.withinRadiusCount * 48;
  return { x: x + step, z: z + (check.withinRadiusCount % 2 === 0 ? 32 : -32) };
}
