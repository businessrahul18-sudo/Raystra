import { getWanGpConfig } from "./registry";

export type RaystraModality =
  | "video"
  | "image"
  | "audio"
  | "3d"
  | "interactive_world"
  | "hologram_4k";

export type WanGpTaskMode =
  | "image_gen"
  | "video_gen"
  | "audio_gen"
  | "3d_gen"
  | "interactive_world"
  | "chip_hologram_4k"
  | "listing_360"
  | "listing_pov_4k"
  | "game_character"
  | "game_story_video"
  | "higgsfield_motion";

export type HiggsfieldPreset =
  | "360_orbit"
  | "pov_4k_walkthrough"
  | "character_turnaround"
  | "story_cutscene"
  | "bullet_time_zoom"
  | "cinematic_pan"
  | "commercial_ad"
  | "chip_hologram_4k"
  | "interactive_world_journey"
  | "voice_audio_score";

export type WanGpRequest = {
  mode: WanGpTaskMode;
  modality?: RaystraModality;
  prompt: string;
  preset?: HiggsfieldPreset;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  durationSec?: number;
  sourceImages?: string[];
  listingTitle?: string;
  gameTitle?: string;
  characterName?: string;
  chipSpec?: {
    coreName?: string;
    processNode?: string;
    precision?: string;
    arraySize?: number;
    clockMhz?: number;
    sramKb?: number;
  };
};

export type WanGpJobResult = {
  engine: "RAYSTRA AI";
  modality: RaystraModality;
  mode: WanGpTaskMode;
  preset: HiggsfieldPreset;
  freeTier: true;
  status: "completed" | "queued_worker" | "ready_plan";
  resolution: string;
  fps: number;
  durationSec: number;
  aspectRatio: string;
  mediaUrl: string | null;
  previewPrompt: string;
  motionSpec: {
    cameraPath: string;
    lensStyle: string;
    motionIntensity: "smooth" | "dynamic" | "cinematic";
    audioCue: string;
  };
  interactiveWorldSpec?: {
    mode: "text-to-world" | "image-to-world";
    canWalk: true;
    canLookAround: true;
    canInjectEvents: true;
    canSaveJourney: true;
  };
  hologramSpec?: {
    mouseRotatable360: true;
    inspectableParts: string[];
    renderFormat: "4K-Hologram-Video-And-3D";
  };
  capabilities: string[];
};

const PRESET_SPECS: Record<
  HiggsfieldPreset,
  { cameraPath: string; lensStyle: string; motionIntensity: "smooth" | "dynamic" | "cinematic"; audioCue: string; suffix: string }
> = {
  "360_orbit": {
    cameraPath: "Full 360-degree smooth orbital turntable sweep around subject at eye level",
    lensStyle: "35mm studio depth, balanced rim lighting",
    motionIntensity: "smooth",
    audioCue: "Subtle ambient studio room bed",
    suffix: "360 degree seamless turntable view, full geometry visible from every angle, clean studio lighting",
  },
  "pov_4k_walkthrough": {
    cameraPath: "First-person POV glide entering and exploring the space or product smoothly",
    lensStyle: "24mm wide architectural lens, crisp 4K detail",
    motionIntensity: "cinematic",
    audioCue: "Spatial footsteps and atmospheric room ambience",
    suffix: "4K Ultra HD first-person POV walkthrough ad video, photorealistic lighting, smooth stabilized camera motion",
  },
  "character_turnaround": {
    cameraPath: "Hero character framing with subtle breathing, stance shift, and arc pan",
    lensStyle: "50mm character portrait lens, dramatic rim and key light",
    motionIntensity: "cinematic",
    audioCue: "Character theme pulse and motion foley",
    suffix: "RAYSTRA AI game character art, expressive silhouette, detailed outfit and gear, crisp lighting",
  },
  "story_cutscene": {
    cameraPath: "Narrative dolly-in with dramatic crane reveal and tension framing",
    lensStyle: "32mm cinema lens, volumetric light rays and atmospheric depth",
    motionIntensity: "dynamic",
    audioCue: "Cinematic score riser and environmental effects",
    suffix: "RAYSTRA AI game story cutscene shot, dramatic storytelling composition, rich atmosphere, high visual clarity",
  },
  "bullet_time_zoom": {
    cameraPath: "Rapid speed-ramp push-in with high-frame-rate motion hold",
    lensStyle: "28mm high-speed lens, crisp micro-detail",
    motionIntensity: "dynamic",
    audioCue: "Whoosh riser with crisp impact transient",
    suffix: "High-energy RAYSTRA AI speed-ramp motion shot, dynamic camera push-in, sharp detail",
  },
  "cinematic_pan": {
    cameraPath: "Slow horizontal pan across focal environment and key details",
    lensStyle: "40mm cinema lens, natural contrast and soft highlights",
    motionIntensity: "smooth",
    audioCue: "Calm atmospheric underscore",
    suffix: "Smooth RAYSTRA AI cinematic horizontal pan, rich textures, balanced composition",
  },
  "commercial_ad": {
    cameraPath: "Hero product reveal arc with punchy editorial cuts and highlight sweep",
    lensStyle: "35mm commercial lens, high-contrast studio reflections",
    motionIntensity: "dynamic",
    audioCue: "Modern commercial beat and crisp reveal accents",
    suffix: "High-impact RAYSTRA AI 4K commercial ad showcase, hero lighting, clean presentation",
  },
  "chip_hologram_4k": {
    cameraPath: "360-degree holographic orbital inspection around semiconductor silicon die, pins, interconnects & heat spreader",
    lensStyle: "4K macro-hologram optical projection with cyan-gold telemetry scanlines",
    motionIntensity: "cinematic",
    audioCue: "Precision harmonic synth and clean lab pulse",
    suffix: "4K Ultra HD hologram simulation video of a high-performance semiconductor chip with exploded silicon die, systolic array blocks, pins, thermal cap, and interactive inspection view",
  },
  "interactive_world_journey": {
    cameraPath: "Free-roam explorable world camera with event injection and journey checkpoint capture",
    lensStyle: "26mm open-world cinema lens, dynamic spatial lighting",
    motionIntensity: "dynamic",
    audioCue: "Adaptive world ambience and event cues",
    suffix: "RAYSTRA AI interactive world scene ready to explore, look around, trigger dynamic events, and save journey state",
  },
  "voice_audio_score": {
    cameraPath: "Synchronized visual waveform & scene beat framing",
    lensStyle: "Studio acoustic broadcast master",
    motionIntensity: "smooth",
    audioCue: "Expressive neural voice, dialogue, or multi-track soundtrack",
    suffix: "RAYSTRA AI studio voice, narration, and soundtrack generation",
  },
};

export function resolveModality(mode: WanGpTaskMode, requested?: RaystraModality): RaystraModality {
  if (requested) return requested;
  if (mode === "image_gen" || mode === "game_character") return "image";
  if (mode === "audio_gen") return "audio";
  if (mode === "3d_gen") return "3d";
  if (mode === "chip_hologram_4k") return "hologram_4k";
  if (mode === "interactive_world") return "interactive_world";
  return "video";
}

export function resolvePresetForMode(mode: WanGpTaskMode, requested?: HiggsfieldPreset): HiggsfieldPreset {
  if (requested && PRESET_SPECS[requested]) return requested;
  switch (mode) {
    case "listing_360":
      return "360_orbit";
    case "listing_pov_4k":
      return "pov_4k_walkthrough";
    case "game_character":
      return "character_turnaround";
    case "game_story_video":
      return "story_cutscene";
    case "higgsfield_motion":
      return "bullet_time_zoom";
    case "chip_hologram_4k":
      return "chip_hologram_4k";
    case "interactive_world":
      return "interactive_world_journey";
    case "audio_gen":
      return "voice_audio_score";
    case "video_gen":
      return "cinematic_pan";
    default:
      return "commercial_ad";
  }
}

export async function runWanGpMediaTask(input: WanGpRequest): Promise<WanGpJobResult> {
  const cfg = getWanGpConfig();
  const modality = resolveModality(input.mode, input.modality);
  const preset = resolvePresetForMode(input.mode, input.preset);
  const spec = PRESET_SPECS[preset];
  const isVideo =
    modality === "video" ||
    modality === "hologram_4k" ||
    input.mode === "listing_360" ||
    input.mode === "listing_pov_4k" ||
    input.mode === "game_story_video" ||
    input.mode === "higgsfield_motion" ||
    input.mode === "chip_hologram_4k";

  const resolution =
    input.mode === "listing_pov_4k" || modality === "hologram_4k"
      ? "3840x2160"
      : input.aspectRatio === "9:16"
      ? "1080x1920"
      : isVideo
      ? "1920x1080"
      : "2048x2048";

  const durationSec = isVideo
    ? Math.max(3, Math.min(24, input.durationSec ?? (modality === "hologram_4k" ? 10 : input.mode === "listing_360" ? 6 : 8)))
    : modality === "audio"
    ? Math.max(5, Math.min(60, input.durationSec ?? 12))
    : 0;

  const aspectRatio = input.aspectRatio || "16:9";
  const chipDetails = input.chipSpec
    ? ` [Chip: ${input.chipSpec.coreName || "raystra_core"}, Node: ${input.chipSpec.processNode || "n28"}, Precision: ${input.chipSpec.precision || "INT8"}, Array: ${input.chipSpec.arraySize || 16}x${input.chipSpec.arraySize || 16}, Clock: ${input.chipSpec.clockMhz || 750}MHz, SRAM: ${input.chipSpec.sramKb || 1024}KB]`
    : "";
  const previewPrompt = `${input.prompt.trim()}${chipDetails}. ${spec.suffix}`.trim();

  const capabilities = [
    "RAYSTRA AI unified image, video, audio/voice, 3D & interactive world creation",
    "Automatic 360-degree view & 4K Ultra HD POV ad video for seller listings",
    "4K hologram-style semiconductor chip simulation & video showcase for Silicon Lab",
    "Game character art, 3D assets, story cutscenes & interactive worlds compiled into RAYSTRA games",
  ];

  const interactiveWorldSpec =
    modality === "interactive_world" || input.mode === "interactive_world"
      ? {
          mode: (Array.isArray(input.sourceImages) && input.sourceImages.length > 0 ? "image-to-world" : "text-to-world") as
            | "text-to-world"
            | "image-to-world",
          canWalk: true as const,
          canLookAround: true as const,
          canInjectEvents: true as const,
          canSaveJourney: true as const,
        }
      : undefined;

  const hologramSpec =
    modality === "hologram_4k" || modality === "3d" || input.mode === "chip_hologram_4k"
      ? {
          mouseRotatable360: true as const,
          inspectableParts: [
            "Silicon Substrate & Package Carrier",
            "Systolic MAC Compute Die",
            "On-Chip SRAM Banks & Bus Fabric",
            "High-Speed I/O Pins & BGA Array",
            "Holographic Thermal Spreader & Telemetry Ring",
          ],
          renderFormat: "4K-Hologram-Video-And-3D" as const,
        }
      : undefined;

  if (cfg.workerConfigured && cfg.baseUrl) {
    try {
      const endpoint = `${cfg.baseUrl}/wangp/generate`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}`, "X-Raystra-Secret": cfg.apiKey } : {}),
        },
        body: JSON.stringify({
          backend: "wangp",
          repo: cfg.repo,
          modality,
          kind: isVideo ? "video" : modality,
          mode: input.mode,
          preset,
          prompt: previewPrompt,
          sourceImages: Array.isArray(input.sourceImages) ? input.sourceImages.slice(0, 8) : [],
          chipSpec: input.chipSpec,
          resolution,
          fps: cfg.defaultFps,
          durationSec,
          aspectRatio,
          model: cfg.model,
        }),
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        const mediaUrl =
          typeof data.url === "string"
            ? data.url
            : typeof data.outputUrl === "string"
            ? data.outputUrl
            : typeof data.imageUrl === "string"
            ? data.imageUrl
            : typeof data.videoUrl === "string"
            ? data.videoUrl
            : typeof data.audioUrl === "string"
            ? data.audioUrl
            : null;
        return {
          engine: "RAYSTRA AI",
          modality,
          mode: input.mode,
          preset,
          freeTier: true,
          status: mediaUrl ? "completed" : "queued_worker",
          resolution,
          fps: cfg.defaultFps,
          durationSec,
          aspectRatio,
          mediaUrl,
          previewPrompt,
          motionSpec: {
            cameraPath: spec.cameraPath,
            lensStyle: spec.lensStyle,
            motionIntensity: spec.motionIntensity,
            audioCue: spec.audioCue,
          },
          interactiveWorldSpec,
          hologramSpec,
          capabilities,
        };
      }
    } catch {
      // Graceful fallback
    }
  }

  return {
    engine: "RAYSTRA AI",
    modality,
    mode: input.mode,
    preset,
    freeTier: true,
    status: cfg.workerConfigured ? "queued_worker" : "ready_plan",
    resolution,
    fps: cfg.defaultFps,
    durationSec,
    aspectRatio,
    mediaUrl: null,
    previewPrompt,
    motionSpec: {
      cameraPath: spec.cameraPath,
      lensStyle: spec.lensStyle,
      motionIntensity: spec.motionIntensity,
      audioCue: spec.audioCue,
    },
    interactiveWorldSpec,
    hologramSpec,
    capabilities,
  };
}