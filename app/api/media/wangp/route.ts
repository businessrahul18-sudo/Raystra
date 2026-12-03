import { NextResponse } from "next/server";
import { getWanGpConfig } from "@/lib/raystra-ai/registry";
import {
  runWanGpMediaTask,
  type HiggsfieldPreset,
  type WanGpTaskMode,
} from "@/lib/raystra-ai/wangp-engine";

const VALID_MODES: WanGpTaskMode[] = [
  "image_gen",
  "video_gen",
  "listing_360",
  "listing_pov_4k",
  "game_character",
  "game_story_video",
  "higgsfield_motion",
];

const VALID_PRESETS: HiggsfieldPreset[] = [
  "360_orbit",
  "pov_4k_walkthrough",
  "character_turnaround",
  "story_cutscene",
  "bullet_time_zoom",
  "cinematic_pan",
  "commercial_ad",
];

export async function GET() {
  const cfg = getWanGpConfig();
  return NextResponse.json({
    engine: "WanGP",
    repo: cfg.repo,
    enabled: cfg.enabled,
    freeForAllUsers: cfg.freeForAllUsers,
    workerConfigured: cfg.workerConfigured,
    model: cfg.model,
    defaultResolution: cfg.defaultResolution,
    defaultFps: cfg.defaultFps,
    modes: VALID_MODES,
    presets: VALID_PRESETS,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return NextResponse.json({ error: "Please provide a prompt for WanGP generation." }, { status: 400 });
    }
    if (prompt.length > 4000) {
      return NextResponse.json({ error: "Prompt must be under 4,000 characters." }, { status: 413 });
    }

    const mode: WanGpTaskMode = VALID_MODES.includes(body?.mode)
      ? body.mode
      : body?.kind === "video"
      ? "video_gen"
      : "image_gen";

    const preset: HiggsfieldPreset | undefined = VALID_PRESETS.includes(body?.preset)
      ? body.preset
      : undefined;

    const aspectRatio =
      body?.aspectRatio === "9:16" || body?.aspectRatio === "1:1" || body?.aspectRatio === "16:9"
        ? body.aspectRatio
        : undefined;

    const durationSec = typeof body?.durationSec === "number" ? body.durationSec : undefined;
    const sourceImages = Array.isArray(body?.sourceImages)
      ? body.sourceImages.filter((u: unknown): u is string => typeof u === "string" && u.trim().length > 0).slice(0, 8)
      : undefined;

    const result = await runWanGpMediaTask({
      mode,
      prompt,
      preset,
      aspectRatio,
      durationSec,
      sourceImages,
      listingTitle: typeof body?.listingTitle === "string" ? body.listingTitle : undefined,
      gameTitle: typeof body?.gameTitle === "string" ? body.gameTitle : undefined,
      characterName: typeof body?.characterName === "string" ? body.characterName : undefined,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("WanGP media route error:", error);
    return NextResponse.json({ error: "Unable to process WanGP media request right now." }, { status: 500 });
  }
}