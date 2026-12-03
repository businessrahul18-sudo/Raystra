import fs from "node:fs";
import path from "node:path";

export type GDevelopGenre = "platformer-2d" | "topdown-shooter" | "arcade-runner" | "arena-brawler";

export type GDevelopBlueprint = {
  engine: "GDevelop (4ian/GDevelop)";
  repoPath: string;
  repoDetected: boolean;
  gameTitle: string;
  genre: GDevelopGenre;
  sceneName: string;
  layers: string[];
  objects: {
    name: string;
    type: "Sprite" | "TiledSprite" | "Text" | "ParticleEmitter";
    behaviors: string[];
  }[];
  events: {
    id: string;
    trigger: string;
    actions: string[];
  }[];
  exportTargets: string[];
};

export function getGDevelopRepoStatus(): { repoPath: string; repoDetected: boolean; modulesFound: string[] } {
  const configured = process.env.GDEVELOP_REPO_PATH?.trim();
  const repoPath = configured && configured.length > 0 ? configured : "C:\\Users\\Pc\\gdevelop-ref";
  const repoDetected = fs.existsSync(repoPath);
  const candidates = ["GDJS", "GDevelop.js", "Core", "Extensions", "newIDE"];
  const modulesFound = repoDetected
    ? candidates.filter((dir) => fs.existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ repoPath, dir)))
    : [];
  return { repoPath, repoDetected, modulesFound };
}

export function inferGDevelopGenre(prompt: string): GDevelopGenre {
  const q = prompt.toLowerCase();
  if (/shoot|gun|combat|aim|tactical|arena|fps|top-down|shooter/i.test(q)) {
    return "topdown-shooter";
  }
  if (/runner|endless|sprint|dash|dodge|folklore|temple/i.test(q)) {
    return "arcade-runner";
  }
  if (/brawl|melee|fighter|boss|wave/i.test(q)) {
    return "arena-brawler";
  }
  return "platformer-2d";
}

export function buildGDevelopBlueprint(input: {
  title?: string;
  prompt?: string;
  genre?: string;
}): GDevelopBlueprint {
  const status = getGDevelopRepoStatus();
  const rawPrompt = (input.prompt || input.title || "Action Arcade Game").trim();
  const gameTitle = (input.title || rawPrompt.slice(0, 48) || "Raystra GDevelop World").trim();
  const genre: GDevelopGenre =
    input.genre === "platformer-2d" ||
    input.genre === "topdown-shooter" ||
    input.genre === "arcade-runner" ||
    input.genre === "arena-brawler"
      ? input.genre
      : inferGDevelopGenre(rawPrompt);

  const sceneName = "MainGameplayScene";

  const baseObjects: GDevelopBlueprint["objects"] = [
    {
      name: "PlayerHero",
      type: "Sprite",
      behaviors:
        genre === "platformer-2d" || genre === "arcade-runner"
          ? ["PlatformerObject", "Tween", "Health"]
          : ["TopDownMovement", "AngleRotate", "Health"],
    },
    {
      name: "ArenaGround",
      type: "TiledSprite",
      behaviors: genre === "platformer-2d" ? ["Platform"] : [],
    },
    {
      name: "ScoreHud",
      type: "Text",
      behaviors: [],
    },
    {
      name: "ImpactSparks",
      type: "ParticleEmitter",
      behaviors: [],
    },
  ];

  if (genre === "topdown-shooter" || genre === "arena-brawler") {
    baseObjects.push({
      name: "EnemyUnit",
      type: "Sprite",
      behaviors: ["Pathfinding", "Health", "FlashOnHit"],
    });
  } else {
    baseObjects.push({
      name: "CollectibleOrb",
      type: "Sprite",
      behaviors: ["Tween", "PickupPulse"],
    });
  }

  const events: GDevelopBlueprint["events"] = [
    {
      id: "ev_init",
      trigger: "At the beginning of the scene",
      actions: [
        "Set Score = 0 and Health = 100",
        "Center camera smoothly on PlayerHero",
        "Spawn initial entities with minimum clearance spacing",
      ],
    },
    {
      id: "ev_loop",
      trigger: "Every frame",
      actions: [
        "Update ScoreHud text with current Score and wave/level",
        "Clamp PlayerHero inside playfield bounds",
        "Trigger ImpactSparks on collisions and state changes",
      ],
    },
    {
      id: "ev_gameover",
      trigger: "PlayerHero Health <= 0",
      actions: [
        "Pause gameplay timers and show restart prompt",
        "Save best score to scene storage",
      ],
    },
  ];

  return {
    engine: "GDevelop (4ian/GDevelop)",
    repoPath: status.repoPath,
    repoDetected: status.repoDetected,
    gameTitle,
    genre,
    sceneName,
    layers: ["Background", "Playfield", "FX", "HUD"],
    objects: baseObjects,
    events,
    exportTargets: ["HTML5 / Web Playable", "Desktop Bundle", "Raystra Games Studio Blueprint"],
  };
}