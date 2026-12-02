export type ConnectedRepo = {
  id: string;
  name: string;
  url: string;
  role: string;
  capabilities: string[];
};

const DEFAULT_REPOS: ConnectedRepo[] = [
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
  },  {
    id: "raystra",
    name: "businessrahul18-sudo/Raystra",
    url: "https://github.com/businessrahul18-sudo/Raystra.git",
    role: "Raystra platform (Marketplace, RAYSTRA GAMES 3D/2D Engine, Silicon Lab, AI Core)",
    capabilities: ["nextjs-app", "3d-engine", "commerce", "ai-orchestration"],
  },
];

export function getConnectedRepos(): ConnectedRepo[] {
  const raw = process.env.RAYSTRA_CONNECTED_REPOS?.trim();
  if (!raw) return DEFAULT_REPOS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_REPOS;
    const extra: ConnectedRepo[] = parsed
      .filter((item) => item && typeof item.url === "string" && item.url.trim())
      .map((item, idx) => ({
        id: String(item.id || `repo-${idx + 1}`),
        name: String(item.name || item.url.split("/").slice(-2).join("/").replace(/\.git$/i, "")),
        url: String(item.url).trim(),
        role: String(item.role || "Connected repository integration"),
        capabilities: Array.isArray(item.capabilities) ? item.capabilities.map(String) : ["general"],
      }));
    return [...DEFAULT_REPOS, ...extra];
  } catch {
    return DEFAULT_REPOS;
  }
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