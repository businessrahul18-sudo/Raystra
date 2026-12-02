import { getColibriConfig, getConnectedRepos } from "./registry";
export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ProviderAdapter = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  isLocal?: boolean;
  isAdvancedLocal?: boolean;
  extraHeaders?: Record<string, string>;
};

export type LlmCallResult = {
  text: string;
  provider: string;
  model: string;
};

let localOllamaCooldownUntil = 0;

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\/[^/]+:\d+$/i.test(trimmed) || /^https?:\/\/(localhost|127\.0\.0\.1)$/i.test(trimmed)) {
    return `${trimmed}/v1`;
  }
  return trimmed;
}

function isLoopbackUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(url);
}

export function getConfiguredProviders(): ProviderAdapter[] {
  const list: ProviderAdapter[] = [];

  // 1. Groq (Primary Ultra-Fast Cloud LPU Provider)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    list.push({
      name: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
    });
  }

  // 2. Google Gemini (High-Context Structured Blueprint & Reasoning Failover)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    list.push({
      name: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash"
    });
  }

  // 3. Optional Custom OpenAI-Compatible Adapter
  const customUrl = normalizeBaseUrl(process.env.RAYSTRA_AI_BASE_URL || "");
  const customKey = process.env.RAYSTRA_AI_API_KEY?.trim();
  const customModel = process.env.RAYSTRA_AI_MODEL?.trim();
  if (customUrl && customKey && customModel) {
    list.push({ name: "custom-adapter", baseUrl: customUrl, apiKey: customKey, model: customModel });
  }

  // 4. OpenRouter Free Tier
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    list.push({
      name: "openrouter",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: openRouterKey,
      model: process.env.OPENROUTER_MODEL?.trim() || "meta-llama/llama-3.3-70b-instruct:free",
      extraHeaders: {
        "HTTP-Referer": "https://raystra.vercel.app",
        "X-Title": "RAYSTRA AI Core"
      }
    });
  }

  // 5. NVIDIA NIM
  const nimKey = process.env.NVIDIA_NIM_API_KEY?.trim();
  if (nimKey) {
    list.push({
      name: "nvidia-nim",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      apiKey: nimKey,
      model: process.env.NVIDIA_NIM_MODEL?.trim() || "meta/llama-3.3-70b-instruct"
    });
  }

  // 6. FreeModel Adapter
  const freeModelUrl = normalizeBaseUrl(process.env.FREEMODEL_BASE_URL || "");
  const freeModelKey = process.env.FREEMODEL_API_KEY?.trim();
  const freeModelId = process.env.FREEMODEL_MODEL?.trim();
  if (freeModelUrl && freeModelKey && freeModelId) {
    list.push({
      name: "freemodel",
      baseUrl: freeModelUrl,
      apiKey: freeModelKey,
      model: freeModelId
    });
  }

  // 7. Local Ollama (Offline / Self-Hosted Fallback)
  const rawOllamaUrl = normalizeBaseUrl(process.env.OLLAMA_BASE_URL || "");
  const skipLocalOnCloud = Boolean(process.env.VERCEL) && isLoopbackUrl(rawOllamaUrl);
  const ollamaUrl = skipLocalOnCloud ? "" : rawOllamaUrl;
  const ollamaApiKey = process.env.OLLAMA_API_KEY?.trim() || "ollama";

  const advOllamaModel = process.env.OLLAMA_ADVANCED_MODEL?.trim();
  if (ollamaUrl && advOllamaModel) {
    list.push({
      name: "ollama-advanced",
      baseUrl: ollamaUrl,
      apiKey: ollamaApiKey,
      model: advOllamaModel,
      isLocal: true,
      isAdvancedLocal: true
    });
  }

  if (ollamaUrl) {
    list.push({
      name: "ollama-local",
      baseUrl: ollamaUrl,
      apiKey: ollamaApiKey,
      model: process.env.OLLAMA_MODEL?.trim() || "qwen2.5:3b",
      isLocal: true,
      isAdvancedLocal: false
    });
  }

  // Colibri Hierarchical MoE Inference Engine (OpenAI-compatible /v1 endpoint)
  const colibri = getColibriConfig();
  if (colibri.enabled) {
    list.push({
      name: "colibri",
      baseUrl: colibri.baseUrl,
      apiKey: colibri.apiKey,
      model: colibri.model,
      isLocal: isLoopbackUrl(colibri.baseUrl),
      isAdvancedLocal: true,
    });
  }
  return list;
}

export function hasConfiguredLlmProvider(): boolean {
  return getConfiguredProviders().length > 0;
}

function isHeavyTask(messages: LlmMessage[]): boolean {
  const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content.toLowerCase() || "";
  const heavyKeywords =
    /\b(architect|architecture|blueprint|full code|entire project|verilog|rtl|systolic|multiplayer|3d engine|compare all|strategy|business plan|deep analysis)\b/i.test(
      lastUser
    );
  return totalChars > 4500 || heavyKeywords;
}

function extractText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices;
  const content = choices?.[0]?.message?.content;
  return typeof content === "string" && content.trim() ? content : null;
}

export async function callRaystraLLM(options: {
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<LlmCallResult | null> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) return null;

  const heavy = isHeavyTask(options.messages);
  const localHealthy = Date.now() >= localOllamaCooldownUntil;
  const advLocal = localHealthy ? providers.filter((p) => p.isAdvancedLocal) : [];
  const stdLocal = localHealthy ? providers.filter((p) => p.isLocal && !p.isAdvancedLocal) : [];
  const cloud = providers.filter((p) => !p.isLocal);

  // For heavy blueprint tasks, prefer Gemini first if configured, else Groq -> remaining cloud -> local Ollama
  const orderedCloud = heavy
    ? [...cloud.filter((p) => p.name === "gemini"), ...cloud.filter((p) => p.name !== "gemini")]
    : cloud;

  const primaryLocal = heavy ? (advLocal[0] ? [advLocal[0]] : stdLocal.slice(0, 1)) : stdLocal.slice(0, 1);
  const ordered = [...orderedCloud, ...primaryLocal];

  const envLocalTimeout = Number(process.env.OLLAMA_TIMEOUT_MS);
  const defaultLocalTimeout = Number.isFinite(envLocalTimeout) && envLocalTimeout >= 3000 ? envLocalTimeout : 8000;

  for (const adapter of ordered) {
    const effectiveTimeout = adapter.isLocal
      ? Math.min(options.timeoutMs ?? defaultLocalTimeout, defaultLocalTimeout)
      : (options.timeoutMs ?? 18000);

    try {
      const response = await fetch(`${adapter.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adapter.apiKey}`,
          "Content-Type": "application/json",
          ...(adapter.extraHeaders ?? {})
        },
        body: JSON.stringify({
          model: adapter.model,
          temperature: options.temperature ?? 0.25,
          max_tokens: options.maxTokens ?? 1600,
          stream: false,
          messages: options.messages
        }),
        signal: AbortSignal.timeout(effectiveTimeout),
        cache: "no-store"
      });

      if (!response.ok) {
        console.warn(`RAYSTRA LLM failover: ${adapter.name} (${adapter.model}) returned HTTP ${response.status}`);
        if (adapter.isLocal) localOllamaCooldownUntil = Date.now() + 60_000;
        continue;
      }

      const text = extractText(await response.json());
      if (text) {
        if (adapter.isLocal) localOllamaCooldownUntil = 0;
        return { text, provider: adapter.name, model: adapter.model };
      }
    } catch (error) {
      console.warn(
        `RAYSTRA LLM failover: ${adapter.name} (${adapter.model}) failed (${error instanceof Error ? error.message : "unavailable"})`
      );
      if (adapter.isLocal) {
        localOllamaCooldownUntil = Date.now() + 60_000;
      }
    }
  }

  return null;
}
export async function callRaystraLLMEnsemble(options: {
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  maxModels?: number;
}): Promise<LlmCallResult | null> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) return null;

  const colibriCfg = getColibriConfig();
  const reposSummary = getConnectedRepos()
    .map((r) => `${r.name} (${r.capabilities.join(", ")})`)
    .join("; ");

  const limit = Math.max(1, Math.min(4, options.maxModels ?? 2));
  const cloud = providers.filter((p) => !p.isLocal);
  const advLocal = providers.filter((p) => p.isAdvancedLocal);
  const candidates = [...cloud.slice(0, limit), ...advLocal.slice(0, 1)].slice(0, limit);
  if (candidates.length === 0) {
    return callRaystraLLM(options);
  }

  const perModelTimeout = Math.min(options.timeoutMs ?? 12000, 12000);
  const settled = await Promise.allSettled(
    candidates.map(async (adapter) => {
      const response = await fetch(`${adapter.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adapter.apiKey}`,
          "Content-Type": "application/json",
          ...(adapter.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model: adapter.model,
          temperature: options.temperature ?? 0.25,
          max_tokens: options.maxTokens ?? 1600,
          stream: false,
          messages: options.messages,
        }),
        signal: AbortSignal.timeout(perModelTimeout),
        cache: "no-store",
      });
      if (!response.ok) return null;
      const text = extractText(await response.json());
      if (!text) return null;
      return { text, provider: adapter.name, model: adapter.model };
    })
  );

  const successes = settled
    .filter((s): s is PromiseFulfilledResult<LlmCallResult | null> => s.status === "fulfilled" && Boolean(s.value))
    .map((s) => s.value as LlmCallResult);

  if (successes.length === 0) {
    return callRaystraLLM(options);
  }
  if (successes.length === 1 || !colibriCfg.ensembleEnabled) {
    return successes[0];
  }

  const combined = successes
    .map((item, idx) => `### Perspective ${idx + 1} (${item.provider} / ${item.model})\n${item.text}`)
    .join("\n\n---\n\n");

  return {
    text: `${combined}\n\n_Connected ecosystem: ${reposSummary}_`,
    provider: `ensemble(${successes.map((s) => s.provider).join("+")})`,
    model: successes.map((s) => s.model).join(" + "),
  };
}