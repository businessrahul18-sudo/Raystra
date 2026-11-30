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
  extraHeaders?: Record<string, string>;
};

export type LlmCallResult = {
  text: string;
  provider: string;
  model: string;
};

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return "";
  // Support bare Ollama host like http://127.0.0.1:11434 or http://localhost:11434
  if (/^https?:\/\/[^/]+:\d+$/i.test(trimmed) || /^https?:\/\/(localhost|127\.0\.0\.1)$/i.test(trimmed)) {
    return `${trimmed}/v1`;
  }
  return trimmed;
}

function getConfiguredProviders(): ProviderAdapter[] {
  const list: ProviderAdapter[] = [];

  // 1. Primary Local / Self-Hosted Ollama LLM (largely powers RAYSTRA AI when available)
  const ollamaUrl = normalizeBaseUrl(process.env.OLLAMA_BASE_URL || "");
  if (ollamaUrl) {
    list.push({
      name: "ollama-local",
      baseUrl: ollamaUrl,
      apiKey: process.env.OLLAMA_API_KEY?.trim() || "ollama",
      model: process.env.OLLAMA_MODEL?.trim() || "qwen2.5:3b",
      isLocal: true
    });
  }

  // 2. Optional custom OpenAI-compatible adapter
  const customUrl = normalizeBaseUrl(process.env.RAYSTRA_AI_BASE_URL || "");
  const customKey = process.env.RAYSTRA_AI_API_KEY?.trim();
  const customModel = process.env.RAYSTRA_AI_MODEL?.trim();
  if (customUrl && customKey && customModel) {
    list.push({
      name: "custom-adapter",
      baseUrl: customUrl,
      apiKey: customKey,
      model: customModel
    });
  }

  // 3. Groq (Fast API fallback when device is busy or prompt is heavy)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    list.push({
      name: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
    });
  }

  // 4. Google Gemini OpenAI-compatible endpoint
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    list.push({
      name: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash"
    });
  }

  // 5. OpenRouter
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

  // 6. NVIDIA NIM
  const nimKey = process.env.NVIDIA_NIM_API_KEY?.trim();
  if (nimKey) {
    list.push({
      name: "nvidia-nim",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      apiKey: nimKey,
      model: process.env.NVIDIA_NIM_MODEL?.trim() || "meta/llama-3.3-70b-instruct"
    });
  }

  // 7. FreeModel Adapter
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

  return list;
}

export function hasConfiguredLlmProvider(): boolean {
  return getConfiguredProviders().length > 0;
}

function isHeavyTask(messages: LlmMessage[]): boolean {
  const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content.toLowerCase() || "";
  const heavyKeywords =
    /\b(architect|architecture|full code|entire project|verilog|rtl|systolic|multiplayer|3d engine|compare all|strategy|business plan|deep analysis)\b/i.test(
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

  // If task is heavy and cloud APIs exist, prefer cloud APIs first so local device isn't overloaded,
  // while still falling back to local Ollama if cloud APIs fail.
  const heavy = isHeavyTask(options.messages);
  const cloudFirst = providers.filter((p) => !p.isLocal);
  const localOnly = providers.filter((p) => p.isLocal);
  const ordered = heavy && cloudFirst.length > 0 ? [...cloudFirst, ...localOnly] : providers;

  for (const adapter of ordered) {
    // Keep local timeout tight so if PC/Ollama is busy or offline, cloud fallback takes over quickly
    const effectiveTimeout = adapter.isLocal
      ? Math.min(options.timeoutMs ?? 8000, 8000)
      : (options.timeoutMs ?? 20000);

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
          max_tokens: options.maxTokens ?? 1200,
          stream: false,
          messages: options.messages
        }),
        signal: AbortSignal.timeout(effectiveTimeout),
        cache: "no-store"
      });

      if (!response.ok) {
        console.warn(`RAYSTRA LLM failover: ${adapter.name} returned HTTP ${response.status}`);
        continue;
      }

      const text = extractText(await response.json());
      if (text) {
        return { text, provider: adapter.name, model: adapter.model };
      }
    } catch (error) {
      console.warn(
        `RAYSTRA LLM failover: ${adapter.name} failed (${error instanceof Error ? error.message : "unavailable"})`
      );
    }
  }

  return null;
}
