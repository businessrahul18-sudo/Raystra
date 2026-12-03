import { NextResponse } from "next/server";
import { getWanGpConfig } from "@/lib/raystra-ai/registry";
import {
  runWanGpMediaTask,
  type HiggsfieldPreset,
  type RaystraModality,
  type WanGpTaskMode,
} from "@/lib/raystra-ai/wangp-engine";

const VALID_MODES: WanGpTaskMode[] = [
  "image_gen",
  "video_gen",
  "audio_gen",
  "3d_gen",
  "interactive_world",
  "chip_hologram_4k",
  "listing_360",
  "listing_pov_4k",
  "game_character",
  "game_story_video",
  "higgsfield_motion",
];

const VALID_MODALITIES: RaystraModality[] = [
  "video",
  "image",
  "audio",
  "3d",
  "interactive_world",
  "hologram_4k",
];

const VALID_PRESETS: HiggsfieldPreset[] = [
  "360_orbit",
  "pov_4k_walkthrough",
  "character_turnaround",
  "story_cutscene",
  "bullet_time_zoom",
  "cinematic_pan",
  "commercial_ad",
  "chip_hologram_4k",
  "interactive_world_journey",
  "voice_audio_score",
];

export async function GET() {
  const cfg = getWanGpConfig();
  return NextResponse.json({
    engine: "RAYSTRA AI",
    enabled: cfg.enabled,
    freeForAllUsers: cfg.freeForAllUsers,
    workerConfigured: cfg.workerConfigured,
    defaultResolution: cfg.defaultResolution,
    defaultFps: cfg.defaultFps,
    modalities: VALID_MODALITIES,
    modes: VALID_MODES,
    presets: VALID_PRESETS,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return NextResponse.json({ error: "Please provide a prompt for RAYSTRA AI generation." }, { status: 400 });
    }
    if (prompt.length > 4000) {
      return NextResponse.json({ error: "Prompt must be under 4,000 characters." }, { status: 413 });
    }

    const mode: WanGpTaskMode = VALID_MODES.includes(body?.mode)
      ? body.mode
      : body?.kind === "video"
      ? "video_gen"
      : body?.kind === "audio"
      ? "audio_gen"
      : body?.kind === "3d"
      ? "3d_gen"
      : "image_gen";

    const modality: RaystraModality | undefined = VALID_MODALITIES.includes(body?.modality)
      ? body.modality
      : undefined;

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

    const chipSpec =
      body?.chipSpec && typeof body.chipSpec === "object"
        ? {
            coreName: typeof body.chipSpec.coreName === "string" ? body.chipSpec.coreName : undefined,
            processNode: typeof body.chipSpec.processNode === "string" ? body.chipSpec.processNode : undefined,
            precision: typeof body.chipSpec.precision === "string" ? body.chipSpec.precision : undefined,
            arraySize: typeof body.chipSpec.arraySize === "number" ? body.chipSpec.arraySize : undefined,
            clockMhz: typeof body.chipSpec.clockMhz === "number" ? body.chipSpec.clockMhz : undefined,
            sramKb: typeof body.chipSpec.sramKb === "number" ? body.chipSpec.sramKb : undefined,
          }
        : undefined;

    const result = await runWanGpMediaTask({
      mode,
      modality,
      prompt,
      preset,
      aspectRatio,
      durationSec,
      sourceImages,
      listingTitle: typeof body?.listingTitle === "string" ? body.listingTitle : undefined,
      gameTitle: typeof body?.gameTitle === "string" ? body.gameTitle : undefined,
      characterName: typeof body?.characterName === "string" ? body.characterName : undefined,
      chipSpec,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("RAYSTRA AI media route error:", error);
    return NextResponse.json({ error: "Unable to process RAYSTRA AI media request right now." }, { status: 500 });
  }
}