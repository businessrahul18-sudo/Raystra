export interface SbomEntry {
  component: string;
  repositoryOrPackage: string;
  license: string;
  commercialUse: "Allowed" | "Worker-Output-Allowed" | "Rejected";
  integrationBoundary: string;
  attributionNote: string;
}

export const RAYSTRA_SOFTWARE_BILL_OF_MATERIALS: SbomEntry[] = [
  {
    component: "Three.js WebGL PBR & Post-Processing Runtime",
    repositoryOrPackage: "mrdoob/three.js (three@0.187.0)",
    license: "MIT License",
    commercialUse: "Allowed",
    integrationBoundary: "Browser WebGL runtime (renderer3d.ts)",
    attributionNote: "MIT copyright notice preserved in bundle."
  },
  {
    component: "Awesome GameDev Agent Skills Router",
    repositoryOrPackage: "gamedev-skills/awesome-gamedev-agent-skills",
    license: "MIT License",
    commercialUse: "Allowed",
    integrationBoundary: "Server-side multi-agent skill catalog (80 indexed skills)",
    attributionNote: "Used for backend task routing and gameplay script templates."
  },
  {
    component: "Godot Engine 4.3+ Multi-Platform Target",
    repositoryOrPackage: "godotengine/godot",
    license: "MIT License",
    commercialUse: "Allowed",
    integrationBoundary: "Project synthesizer (.godot / .tscn / .gd ZIP) & headless build worker",
    attributionNote: "Exported games carry zero royalties; include Godot MIT notice when distributing binaries."
  },
  {
    component: "Jolt Physics & Recast Navigation Adapters",
    repositoryOrPackage: "jrouwe/JoltPhysics & recastnavigation/recastnavigation",
    license: "MIT / Zlib License",
    commercialUse: "Allowed",
    integrationBoundary: "Rigid-body collision, vehicle dynamics & AI perception/navigation solvers",
    attributionNote: "Permissive commercial-friendly licenses."
  },
  {
    component: "Material Maker Procedural PBR Definitions",
    repositoryOrPackage: "RodZill4/material-maker",
    license: "MIT License",
    commercialUse: "Allowed",
    integrationBoundary: "Procedural albedo/bump/roughness texture synthesis",
    attributionNote: "Generated textures are royalty-free."
  },
  {
    component: "Headless Blender Asset Optimization Worker",
    repositoryOrPackage: "blender/blender",
    license: "GPL-3.0 (CLI Worker Only)",
    commercialUse: "Worker-Output-Allowed",
    integrationBoundary: "Isolated subprocess CLI in workers/gpu_worker.py (never linked into Next.js)",
    attributionNote: "Blender GPL applies only to Blender binary; exported .glb assets remain user-owned."
  },
  {
    component: "TripoSR / Hunyuan3D-2 GPU Synthesis Adapters",
    repositoryOrPackage: "VAST-AI-Research/TripoSR & Tencent-Hunyuan/Hunyuan3D-2",
    license: "MIT / Tencent Hunyuan Community License",
    commercialUse: "Worker-Output-Allowed",
    integrationBoundary: "Optional external Modal/RunPod L4 GPU worker",
    attributionNote: "TripoSR is MIT; Hunyuan3D-2 subject to Tencent Community License terms."
  },
  {
    component: "Rejected / Deferred Repositories",
    repositoryOrPackage: "nerfstudio, armorpaint, o3de, filament, bgfx, openal-soft",
    license: "Various (Apache-2.0 / Zlib / LGPL)",
    commercialUse: "Rejected",
    integrationBoundary: "Excluded to avoid C++ binary bloat, duplicate renderers, or non-generative workflows",
    attributionNote: "Documented during Stage 1 architecture audit."
  }
];