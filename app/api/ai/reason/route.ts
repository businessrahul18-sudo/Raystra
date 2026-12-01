import { NextResponse } from "next/server";
import { runDeliberativeReasoning, type ReasoningDomain } from "@/lib/raystra-ai/reasoner/deliberative";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 4000) {
      return NextResponse.json({ error: "Provide a reasoning prompt under 4,000 characters." }, { status: 400 });
    }
    const domain: ReasoningDomain | undefined =
      body?.domain === "math" || body?.domain === "verilog" || body?.domain === "general" ? body.domain : undefined;
    const candidateCount = Number.isFinite(Number(body?.candidateCount)) ? Number(body.candidateCount) : 2;
    const result = await runDeliberativeReasoning({ prompt, domain, candidateCount });
    return NextResponse.json(result);
  } catch (error) {
    console.error("RAYSTRA deliberative reasoner error:", error);
    return NextResponse.json({ error: "Deliberative reasoning failed." }, { status: 500 });
  }
}