import { NextResponse } from "next/server";

// Safe, zero-secret health & integration diagnostics for AUREVANT's 4 divisions.
export async function GET(request: Request) {
  // Reading host ensures runtime evaluation in Next.js 16 without incompatible dynamic exports.
  const host = request.headers.get("host") || "localhost";

  const activeLlmProviders: string[] = [];
  if (process.env.AUREVANT_AI_BASE_URL?.trim() && process.env.AUREVANT_AI_API_KEY?.trim() && process.env.AUREVANT_AI_MODEL?.trim()) {
    activeLlmProviders.push("custom-adapter");
  }
  if (process.env.GROQ_API_KEY?.trim()) activeLlmProviders.push("groq");
  if (process.env.GEMINI_API_KEY?.trim()) activeLlmProviders.push("gemini");
  if (process.env.OPENROUTER_API_KEY?.trim()) activeLlmProviders.push("openrouter");
  if (process.env.NVIDIA_NIM_API_KEY?.trim()) activeLlmProviders.push("nvidia-nim");
  if (process.env.FREEMODEL_BASE_URL?.trim() && process.env.FREEMODEL_API_KEY?.trim() && process.env.FREEMODEL_MODEL?.trim()) {
    activeLlmProviders.push("freemodel");
  }
  if (process.env.OLLAMA_BASE_URL?.trim()) activeLlmProviders.push("ollama");

  return NextResponse.json(
    {
      ecosystem: "AUREVANT",
      host,
      divisions: {
        aiCore: {
          mode: activeLlmProviders.length > 0 ? "multi-provider-llm" : "local-deterministic",
          configuredProviders: activeLlmProviders,
          gamesLlmEnabled: process.env.AUREVANT_AI_ENABLE_GAMES_PROVIDER === "true" && activeLlmProviders.length > 0,
        },
        marketplace: {
          supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
          fxProviders: ["open.er-api.com", "api.frankfurter.dev"],
          checkoutMode: "sandbox",
        },
        gamesStudio: {
          engineVersion: "v4 (Three.js PBR + 2D Canvas)",
          cc0AssetApi: "api.polyhaven.com (no key required)",
          localAssetStorage: "IndexedDB",
        },
        siliconLab: {
          simulator: "4x4 Weight-Stationary Systolic Array",
          rtlExport: "Verilog-2001 (.v + testbench)",
          recommendedWindowsSim: "Icarus Verilog (iverilog -g2012) + GTKWave",
        },
      },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}