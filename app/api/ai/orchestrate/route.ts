import { NextResponse } from "next/server";
import { runResearchOrchestrator } from "@/lib/raystra-ai/agents/orchestrator";
import type { ReasoningDomain } from "@/lib/raystra-ai/reasoner/deliberative";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const goal = typeof body?.goal === "string" ? body.goal.trim() : "";
    if (!goal || goal.length > 2000) {
      return NextResponse.json({ error: "Provide a research goal under 2,000 characters." }, { status: 400 });
    }
    const domain: ReasoningDomain | undefined =
      body?.domain === "math" || body?.domain === "verilog" || body?.domain === "general" ? body.domain : undefined;

    const report = await runResearchOrchestrator({
      goal,
      domain,
      includeArxiv: body?.includeArxiv !== false,
      saveToMemory: Boolean(body?.saveToMemory),
      sessionId: typeof body?.sessionId === "string" ? body.sessionId : "orchestrator"
    });
    return NextResponse.json(report);
  } catch (error) {
    console.error("RAYSTRA orchestrator error:", error);
    return NextResponse.json({ error: "Multi-agent research orchestration failed." }, { status: 500 });
  }
}