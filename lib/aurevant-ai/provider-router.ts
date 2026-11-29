export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ProviderAdapter = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
};

export type LlmCallResult = {
  text: string;
  provider: string;
  model: string;
};

function getConfiguredProviders(): ProviderAdapter[] {
  const list: ProviderAdapter[] = [];

  // 1. Primary custom OpenAI-compatible adapter (if configured)
  const customUrl = process.env.AUREVANT_AI_BASE_URL?.trim();
  const customKey = process.env.AUREVANT_AI_API_KEY?.trim();
  const customModel = process.env.AUREVANT_AI_MODEL?.trim();
  if (customUrl && customKey && customModel) {
    list.push({ name: "custom-adapter", baseUrl: customUrl, apiKey: customKey, model: customModel });
  }

  // 2. Groq (Permanent free tier, ultra-fast)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    list.push({
      name: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
    });
  }

  // 3. Google Gemini OpenAI-compatible endpoint (Permanent free tier, 1M context)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    list.push({
      name: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash"
    });
  }

  // 4. OpenRouter Free Models (No credit card required)
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    list.push({
      name: "openrouter",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: openRouterKey,
      model: process.env.OPENROUTER_MODEL?.trim() || "meta-llama/llama-3.3-70b-instruct:free",
      extraHeaders: {
        "HTTP-Referer": "https://aurevant.local",
        "X-Title": "AUREVANT AI Core"
      }
    });
  }

  // 5. NVIDIA NIM Free Tier
  const nimKey = process.env.NVIDIA_NIM_API_KEY?.trim();
  if (nimKey) {
    list.push({
      name: "nvidia-nim",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      apiKey: nimKey,
      model: process.env.NVIDIA_NIM_MODEL?.trim() || "meta/llama-3.3-70b-instruct"
    });
  }

  // 6. FreeModel Adapter (Backup free tier)
  const freeModelUrl = process.env.FREEMODEL_BASE_URL?.trim();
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

  // 7. Local or Remote Ollama (100% Free)
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (ollamaUrl) {
    list.push({
      name: "ollama",
      baseUrl: ollamaUrl,
      apiKey: process.env.OLLAMA_API_KEY?.trim() || "ollama",
      model: process.env.OLLAMA_MODEL?.trim() || "qwen2.5-coder:3b"
    });
  }

  return list;
}

export function hasConfiguredLlmProvider(): boolean {
  return getConfiguredProviders().length > 0;
}

function extractText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices;
  const content = choices?.[0]?.message?.content;
  return typeof content === "string" && content.trim() ? content : null;
}

/**
 * Calls configured OpenAI-compatible LLM adapters in priority order with automatic failover.
 * Secrets remain strictly server-side.
 */
export async function callAurevantLLM(options: {
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<LlmCallResult | null> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) return null;

  for (const adapter of providers) {
    try {
      const response = await fetch(`${adapter.baseUrl.replace(/\/$/, "")}/chat/completions`, {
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
        signal: AbortSignal.timeout(options.timeoutMs ?? 20000),
        cache: "no-store"
      });

      if (!response.ok) {
        console.warn(`AUREVANT LLM failover: ${adapter.name} returned HTTP ${response.status}`);
        continue;
      }

      const text = extractText(await response.json());
      if (text) {
        return { text, provider: adapter.name, model: adapter.model };
      }
    } catch (error) {
      console.warn(
        `AUREVANT LLM failover: ${adapter.name} failed (${error instanceof Error ? error.message : "unavailable"})`
      );
    }
  }

  return null;
}