import { NextResponse } from "next/server";
import { getBlenderMcpConfig, getColibriConfig, getConnectedRepos, getWanGpConfig } from "@/lib/raystra-ai/registry";

// Safe, zero-secret health & integration diagnostics for RAYSTRA's 4 divisions.
export async function GET(request: Request) {
  const host = request.headers.get("host") || "localhost";
  const colibri = getColibriConfig();
  const connectedRepos = getConnectedRepos();
  const blenderMcp = getBlenderMcpConfig();
  const wangp = getWanGpConfig();

  const activeLlmProviders: string[] = [];
  if (process.env.RAYSTRA_AI_BASE_URL?.trim() && process.env.RAYSTRA_AI_API_KEY?.trim() && process.env.RAYSTRA_AI_MODEL?.trim()) {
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
  if (colibri.enabled) activeLlmProviders.push("colibri");

  return NextResponse.json(
    {
      ecosystem: "RAYSTRA",
      host,
      connectedRepos,
      wangp: {
        enabled: wangp.enabled,
        repo: wangp.repo,
        freeForAllUsers: wangp.freeForAllUsers,
        workerConfigured: wangp.workerConfigured,
        model: wangp.model,
        defaultResolution: wangp.defaultResolution,
      },
      blenderMcp: {
        enabled: blenderMcp.enabled,
        host: blenderMcp.host,
        port: blenderMcp.port,
        workflows: blenderMcp.workflows,
      },
      colibri: {
        enabled: colibri.enabled,
        model: colibri.model,
        ensembleEnabled: colibri.ensembleEnabled,
      },
      divisions: {
        aiCore: {
          mode: activeLlmProviders.length > 0 ? "multi-provider-llm" : "local-deterministic",
          configuredProviders: activeLlmProviders,
          ensembleEnabled: colibri.ensembleEnabled,
          gamesLlmEnabled: process.env.RAYSTRA_AI_ENABLE_GAMES_PROVIDER !== "false" && activeLlmProviders.length > 0,
        },
        marketplace: {
          supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
          fxProviders: ["open.er-api.com", "api.frankfurter.dev"],
          checkoutMode: "sandbox",
        },
        gamesStudio: {
          engineVersion: "v5 AAA Multi-Agent (Three.js PBR + Crowd/Vehicle Physics + GDevelop + ZIP Export)",
          cc0AssetApi: "api.polyhaven.com (no key required)",
          localAssetStorage: "IndexedDB",
        },
        siliconLab: {
          simulator: "4x4 Weight-Stationary Systolic Array",
          rtlExport: "Verilog-2001 (.v + testbench + PPA Verifier)",
          recommendedWindowsSim: "Icarus Verilog (iverilog -g2012) + GTKWave",
        },
      },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}