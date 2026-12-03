import { NextResponse } from "next/server";
import { callRaystraLLM, callRaystraLLMEnsemble, hasConfiguredLlmProvider } from "@/lib/raystra-ai/provider-router";
import { verifySiliconArchitecture } from "@/lib/raystra-silicon/ppa-verifier";
import {
  getNodeSpecs,
  sanitizeModuleName,
  type SiliconConfig,
  type SiliconPrecision,
  type SiliconProcessNode
} from "@/lib/raystra-silicon/verilog-gen";

const VALID_PRECISIONS: SiliconPrecision[] = ["INT4", "INT8", "FP8", "FP16"];
const VALID_NODES: SiliconProcessNode[] = ["sky130", "gf180", "n28", "n4"];
const VALID_ARRAYS: Array<SiliconConfig["arraySize"]> = [2, 4, 8, 16, 32, 64];
const VALID_SRAMS = [16, 128, 1024, 8192, 16384];

function nearest<T extends number>(value: number, allowed: T[], fallback: T): T {
  if (!Number.isFinite(value)) return fallback;
  return allowed.reduce((best, cur) => (Math.abs(cur - value) < Math.abs(best - value) ? cur : best), allowed[0]);
}

function sanitizeConfig(raw: Partial<SiliconConfig>, fallback: SiliconConfig): SiliconConfig {
  const processNode = VALID_NODES.includes(raw.processNode as SiliconProcessNode)
    ? (raw.processNode as SiliconProcessNode)
    : fallback.processNode;
  const maxClk = getNodeSpecs(processNode).maxClockMhz;
  const rawClk = Number(raw.clockMhz);
  const clampedClk = Number.isFinite(rawClk)
    ? Math.max(25, Math.min(maxClk, Math.round(rawClk / 25) * 25))
    : Math.min(fallback.clockMhz, maxClk);

  return {
    coreName: sanitizeModuleName(typeof raw.coreName === "string" && raw.coreName.trim() ? raw.coreName : fallback.coreName),
    precision: VALID_PRECISIONS.includes(raw.precision as SiliconPrecision)
      ? (raw.precision as SiliconPrecision)
      : fallback.precision,
    arraySize: nearest(Number(raw.arraySize), VALID_ARRAYS, fallback.arraySize),
    clockMhz: clampedClk,
    sramKb: nearest(Number(raw.sramKb), VALID_SRAMS, fallback.sramKb),
    processNode,
    enableRelu: typeof raw.enableRelu === "boolean" ? raw.enableRelu : fallback.enableRelu
  };
}

function heuristicArchitect(prompt: string): { config: SiliconConfig; rationale: string; tradeOffs: string[] } {
  const p = prompt.toLowerCase();
  if (/\b(tiny tapeout|shuttle|300|500|student|sky130|open source|prototype|130nm)\b/.test(p)) {
    return {
      config: { coreName: "raystra_tt_proto", precision: "INT8", arraySize: 4, clockMhz: 50, sramKb: 16, processNode: "sky130", enableRelu: true },
      rationale: "Sized for a real SkyWater 130nm Tiny Tapeout shuttle with a compact 4x4 INT8 systolic core and 50 MHz timing margin.",
      tradeOffs: ["Fits low-cost shared MPW shuttle budget", "Modest throughput vs. 28nm/4nm commercial nodes", "100% open-source OpenLane RTL-to-GDSII ready"]
    };
  }
  if (/\b(drone|iot|camera|vision|wearable|battery|low power|edge|sensor|180nm)\b/.test(p)) {
    return {
      config: { coreName: "raystra_drone_npu", precision: "INT8", arraySize: 8, clockMhz: 400, sramKb: 128, processNode: "n28", enableRelu: true },
      rationale: "Balanced 8x8 INT8 vision NPU on 28nm to maximize TOPS/W under tight battery and thermal budgets.",
      tradeOffs: ["Sub-1W switching power envelope for UAV/edge cameras", "128 KB SRAM holds quantized CNN tile weights on-chip", "INT8 keeps detection accuracy high without FP16 area penalty"]
    };
  }
  if (/\b(llm|transformer|datacenter|server|h100|h200|blackwell|4nm|gpu|inference|cluster)\b/.test(p)) {
    return {
      config: { coreName: "raystra_llm_tile", precision: "INT4", arraySize: 64, clockMhz: 1650, sramKb: 16384, processNode: "n4", enableRelu: true },
      rationale: "High-density 64x64 INT4 systolic inference tile targeting 4nm EUV with 16 MB on-chip SRAM to cut external memory bottlenecks.",
      tradeOffs: ["Extreme INT4 token throughput per watt", "High NRE mask cost (~$40M+) suited for funded tapeout or IP licensing", "Requires quantized weights (INT4/AWQ/GPTQ)"]
    };
  }
  if (/\b(training|fp16|scientific|robotics|graphics|workstation)\b/.test(p)) {
    return {
      config: { coreName: "raystra_fp16_core", precision: "FP16", arraySize: 32, clockMhz: 1500, sramKb: 8192, processNode: "n4", enableRelu: true },
      rationale: "32x32 FP16 tensor array with 8 MB SRAM for higher numeric dynamic range in robotics control and mixed-precision workloads.",
      tradeOffs: ["Wider dynamic range than INT4/INT8", "~2.5x power and area vs. INT8 per MAC", "Requires active cooling and high internal bandwidth"]
    };
  }
  return {
    config: { coreName: "raystra_edge_x1", precision: "INT8", arraySize: 16, clockMhz: 700, sramKb: 1024, processNode: "n28", enableRelu: true },
    rationale: "Versatile 16x16 INT8 28nm accelerator balancing cost, power efficiency, and real-time edge inference performance.",
    tradeOffs: ["Commercial 28nm MPW avoids bleeding-edge 4nm mask costs", "1 MB on-chip SRAM reduces DDR power overhead", "ReLU fusion trims post-processing latency"]
  };
}

function extractJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 2000) {
      return NextResponse.json({ error: "Please describe your target AI chip workload (under 2,000 characters)." }, { status: 400 });
    }

    const fallback = heuristicArchitect(prompt);

    if (hasConfiguredLlmProvider()) {
      const llm = (await callRaystraLLMEnsemble({ maxModels: 2,
        temperature: 0.2,
        maxTokens: 700,
        timeoutMs: 18000,
        messages: [
          {
            role: "system",
            content: [
              "You are RAYSTRA Silicon Architect, a principal fabless ASIC hardware engineer.",
              "Given a user's target AI chip use-case, choose the best systolic array parameters.",
              'Respond ONLY with valid JSON (no markdown fences): { "config": { "coreName": string, "precision": "INT4"|"INT8"|"FP8"|"FP16", "arraySize": 2|4|8|16|32|64, "clockMhz": number, "sramKb": 16|128|1024|8192|16384, "processNode": "sky130"|"gf180"|"n28"|"n4", "enableRelu": boolean }, "rationale": string, "tradeOffs": [string, string, string] }.',
              "Respect realistic process node clocks: sky130<=150MHz, gf180<=100MHz, n28<=950MHz, n4<=2200MHz. Be honest and concise."
            ].join(" ")
          },
          { role: "user", content: prompt }
        ]
      })) ?? (await callRaystraLLM({ temperature: 0.2, maxTokens: 700, timeoutMs: 18000, messages: [{ role: "system", content: "You are RAYSTRA Silicon Architect. Return ONLY valid JSON with config, rationale, and tradeOffs." }, { role: "user", content: prompt }] }));

      if (llm) {
        const parsed = extractJson(llm.text);
        if (parsed && parsed.config && typeof parsed.config === "object") {
          const config = sanitizeConfig(parsed.config as Partial<SiliconConfig>, fallback.config);
          const rationale =
            typeof parsed.rationale === "string" && parsed.rationale.trim()
              ? parsed.rationale.trim().slice(0, 500)
              : fallback.rationale;
          const tradeOffs = Array.isArray(parsed.tradeOffs)
            ? parsed.tradeOffs.filter((t): t is string => typeof t === "string" && t.trim().length > 0).slice(0, 4)
            : fallback.tradeOffs;

          const verification = await verifySiliconArchitecture(config);
          return NextResponse.json({
            config,
            rationale,
            tradeOffs: tradeOffs.length ? tradeOffs : fallback.tradeOffs,
            verification,
            provider: llm.provider,
            model: llm.model
          });
        }
      }
    }

    const verification = await verifySiliconArchitecture(fallback.config);
    return NextResponse.json({
      ...fallback,
      verification,
      provider: "local-architect",
      model: "deterministic-ppa-v1"
    });
  } catch (error) {
    console.error("Silicon architect API error:", error);
    return NextResponse.json({ error: "Could not synthesize chip architecture right now." }, { status: 500 });
  }
}