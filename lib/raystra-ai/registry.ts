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