import { getBlenderMcpConfig, getColibriConfig, getConnectedRepos } from "./registry";

export type BlenderWorkflowType =
  | "game-character"
  | "motion-graphics"
  | "marketplace-360"
  | "real-estate-pov"
  | "listing-ad-video";

export type BlenderWorkflowRequest = {
  workflow: BlenderWorkflowType;
  prompt: string;
  title?: string;
  category?: string;
  location?: string;
  price?: number | string;
  currency?: string;
  imageUrls?: string[];
  frameCount?: number;
  fps?: number;
};

export function buildBlenderWorkflowPlan(req: BlenderWorkflowRequest) {
  const mcp = getBlenderMcpConfig();
  const colibri = getColibriConfig();
  const repos = getConnectedRepos().map((r) => r.name);
  const fps = Math.max(12, Math.min(60, Number(req.fps) || 30));
  const frames =
    Number(req.frameCount) && Number(req.frameCount) >= 24
      ? Math.min(1800, Number(req.frameCount))
      : req.workflow === "marketplace-360"
        ? 120
        : req.workflow === "real-estate-pov"
          ? 360
          : req.workflow === "listing-ad-video"
            ? 300
            : 180;

  const safeTitle = (req.title || req.prompt || "Raystra Scene").replace(/"/g, '\\"').slice(0, 120);
  const images = Array.isArray(req.imageUrls) ? req.imageUrls.slice(0, 8) : [];

  const bpyScript = [
    "import bpy, math",
    "bpy.ops.wm.read_factory_settings(use_empty=True)",
    `scene = bpy.context.scene`,
    `scene.render.fps = ${fps}`,
    `scene.frame_start = 1`,
    `scene.frame_end = ${frames}`,
    `# Raystra Workflow: ${req.workflow} | Title: ${safeTitle}`,
    `# Reference images count: ${images.length}`,
    "bpy.ops.object.camera_add(location=(0.0, -6.0, 2.2))",
    "cam = bpy.context.active_object",
    "scene.camera = cam",
    "bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0.0, 0.0, 1.0))",
    "target = bpy.context.active_object",
    "constraint = cam.constraints.new(type='TRACK_TO')",
    "constraint.target = target",
    "constraint.track_axis = 'TRACK_NEGATIVE_Z'",
    "constraint.up_axis = 'UP_Y'",
    ...(req.workflow === "marketplace-360"
      ? [
          "cam.keyframe_insert(data_path='location', frame=1)",
          `scene.frame_current = ${frames}`,
          "angle = 2.0 * math.pi",
          "radius = 5.5",
          "cam.location = (math.sin(angle) * radius, -math.cos(angle) * radius, 2.0)",
          "cam.keyframe_insert(data_path='location', frame=" + frames + ")",
        ]
      : [
          "cam.keyframe_insert(data_path='location', frame=1)",
          `target.location = (0.0, 2.5, 1.2)`,
          `target.keyframe_insert(data_path='location', frame=${frames})`,
          `cam.location = (0.0, 1.5, 2.4)`,
          `cam.keyframe_insert(data_path='location', frame=${frames})`,
        ]),
    "bpy.ops.object.light_add(type='SUN', location=(4.0, -4.0, 8.0))",
    "bpy.context.active_object.data.energy = 3.5",
  ].join("\n");

  const shots =
    req.workflow === "marketplace-360"
      ? [
          "Shot 1 (0-25%): Hero front-three-quarter studio turntable entrance",
          "Shot 2 (25-50%): Detail & material sheen pass around right profile",
          "Shot 3 (50-75%): Rear silhouette & structural angle orbit",
          "Shot 4 (75-100%): Seamless return to hero three-quarter framing",
        ]
      : req.workflow === "real-estate-pov"
        ? [
            "Shot 1 (Exterior Approach): Wide establishing view & front elevation arrival",
            "Shot 2 (Entry & Main Living): Smooth eye-level walkthrough into primary living space",
            "Shot 3 (Signature Feature / View): Pan across key architectural or scenic focal point",
            "Shot 4 (Suite & Outdoor Flow): Closing POV sweep highlighting spatial continuity",
          ]
        : req.workflow === "listing-ad-video"
          ? [
              "Hook (0-3s): Bold visual reveal with high-contrast lighting & focal subject",
              "Showcase (3-10s): Dynamic camera orbit / POV push highlighting key specs & location",
              "Proof & Value (10-15s): Clean callout beats for price/valuation, condition & highlights",
              "CTA (15-20s): Raystra brand outro & inspection/booking prompt",
            ]
          : [
              "Blocking & Silhouette: Primary character/asset proportions and rig anchor setup",
              "Lookdev & Motion: PBR shading, lighting rig, and keyframed motion/action cycle",
              "Polish & Export: Viewport inspection and game/engine/video asset handoff",
            ];

  return {
    workflow: req.workflow,
    title: safeTitle,
    blenderMcp: {
      repo: "https://github.com/ahujasid/mcp-for-blender.git",
      bridgeConfigured: mcp.enabled,
      targetHost: mcp.host,
      targetPort: mcp.port,
    },
    orchestration: {
      connectedRepos: repos,
      colibriModel: colibri.enabled ? colibri.model : null,
      ensembleEnabled: colibri.ensembleEnabled,
    },
    renderSpec: {
      fps,
      frameCount: frames,
      durationSeconds: Number((frames / fps).toFixed(2)),
      referenceImagesUsed: images.length,
    },
    shots,
    bpyScript,
  };
}