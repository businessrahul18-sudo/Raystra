export type ConnectedRepo = {
  id: string;
  name: string;
  url: string;
  role: string;
  capabilities: string[];
};

const DEFAULT_REPOS: ConnectedRepo[] = [
  {
    id: "wangp",
    name: "deepbeepmeep/WanGP",
    url: "https://github.com/deepbeepmeep/WanGP.git",
    role: "Wan2GP primary backend engine for free user image & video generation, listing 360 views, 4K POV ad videos, game characters & story cutscenes",
    capabilities: [
      "image-generation",
      "video-generation",
      "360-view",
      "4k-pov-ad",
      "game-characters",
      "story-cutscenes",
      "higgsfield-motion",
    ],
  },
  {
    id: "colibri",
    name: "JustVugg/colibri",
    url: "https://github.com/JustVugg/colibri.git",
    role: "Hierarchical MoE inference engine (VRAM/RAM/NVMe streaming, OpenAI-compatible API, MCP)",
    capabilities: ["moe-inference", "reasoning", "coding", "game-blueprint", "silicon-rtl"],
  },
  {
    id: "blender-mcp",
    name: "ahujasid/mcp-for-blender",
    url: "https://github.com/ahujasid/mcp-for-blender.git",
    role: "Blender MCP addon & server for 3D modeling, character/motion graphics, 360 views, real estate POV & ad video scenes",
    capabilities: ["blender-3d", "character-modeling", "motion-graphics", "360-view", "real-estate-pov", "ad-video"],
  },
  {
    id: "rust-lang",
    name: "rust-lang/rust",
    url: "https://github.com/rust-lang/rust.git",
    role: "Rust systems & WebAssembly reference toolchain for high-throughput simulation and tooling",
    capabilities: ["wasm-acceleration", "systems-safety", "silicon-tooling"],
  },
  {
    id: "raystra",
    name: "businessrahul18-sudo/Raystra",
    url: "https://github.com/businessrahul18-sudo/Raystra.git",
    role: "Raystra platform (Marketplace, RAYSTRA GAMES 3D/2D Engine, Silicon Lab, AI Core)",
    capabilities: ["nextjs-app", "3d-engine", "commerce", "ai-orchestration"],
  },
];

export function getConnectedRepos(): ConnectedRepo[] {
  const raw = process.env.RAYSTRA_CONNECTED_REPOS?.trim();
  const baseWithWanGp = DEFAULT_REPOS;
  if (!raw) return baseWithWanGp;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return baseWithWanGp;
    const extra: ConnectedRepo[] = parsed
      .filter((item) => item && typeof item.url === "string" && item.url.trim())
      .map((item, idx) => ({
        id: String(item.id || `repo-${idx + 1}`),
        name: String(item.name || item.url.split("/").slice(-2).join("/").replace(/\.git$/i, "")),
        url: String(item.url).trim(),
        role: String(item.role || "Connected repository integration"),
        capabilities: Array.isArray(item.capabilities) ? item.capabilities.map(String) : ["general"],
      }))
      .filter((r) => r.id !== "wangp" && !/wangp/i.test(r.url));
    return [...baseWithWanGp, ...extra];
  } catch {
    return baseWithWanGp;
  }
}

export function getWanGpConfig() {
  const directUrl = process.env.WANGP_BASE_URL?.trim() || "";
  const fallbackWorker = process.env.MODAL_WORKER_URL?.trim() || "";
  const baseUrl = (directUrl || fallbackWorker).replace(/\/$/, "");
  const apiKey =
    process.env.WANGP_API_KEY?.trim() ||
    process.env.RAYSTRA_WORKER_SECRET?.trim() ||
    process.env.RAYSTRA_AI_API_KEY?.trim() ||
    "free-tier";
  return {
    repo: "https://github.com/deepbeepmeep/WanGP.git",
    enabled: true,
    workerConfigured: Boolean(baseUrl),
    baseUrl,
    apiKey,
    model: process.env.WANGP_MODEL?.trim() || "wan2gp-14b-gguf",
    defaultResolution: process.env.WANGP_RESOLUTION?.trim() || "3840x2160",
    defaultFps: Number(process.env.WANGP_FPS || 30) || 30,
    freeForAllUsers: true,
  };
}

export function getColibriConfig() {
  const baseUrlRaw = process.env.COLIBRI_BASE_URL?.trim() || "";
  const normalizedUrl = baseUrlRaw.replace(/\/$/, "");
  const baseUrl = normalizedUrl
    ? (/\/v1$/i.test(normalizedUrl) ? normalizedUrl : `${normalizedUrl}/v1`)
    : "";
  return {
    enabled: Boolean(baseUrl),
    baseUrl,
    apiKey: process.env.COLIBRI_API_KEY?.trim() || "local",
    model: process.env.COLIBRI_MODEL?.trim() || "glm-5.2-colibri",
    ensembleEnabled: process.env.RAYSTRA_LLM_ENSEMBLE === "true",
  };
}

export function getBlenderMcpConfig() {
  const bridgeUrl = process.env.BLENDER_MCP_BRIDGE_URL?.trim() || "";
  return {
    enabled: Boolean(bridgeUrl),
    bridgeUrl,
    host: process.env.BLENDER_MCP_HOST?.trim() || "127.0.0.1",
    port: Number(process.env.BLENDER_MCP_PORT || 9876) || 9876,
    workflows: ["game-characters", "motion-graphics", "marketplace-360", "real-estate-pov", "listing-ad-video"],
  };
}