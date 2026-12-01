import { NextResponse } from "next/server";
import {
  recallEpisodicMemory,
  recordEpisodicEvent,
  saveProceduralSkill,
  searchSemanticMemory,
  storeSemanticFact,
  type SemanticStatus
} from "@/lib/raystra-ai/memory/store";

const VALID_STATUS: SemanticStatus[] = ["established_fact", "verified_symbolic", "hypothesis", "open_question"];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const sessionId = searchParams.get("sessionId") || "default";
    const [semantic, episodic] = await Promise.all([
      searchSemanticMemory(q, 10),
      recallEpisodicMemory(sessionId, 10)
    ]);
    return NextResponse.json({
      backend: semantic.backend === "supabase" && episodic.backend === "supabase" ? "supabase" : "ephemeral-fallback",
      semantic: semantic.items,
      episodic: episodic.items
    });
  } catch (error) {
    console.error("RAYSTRA memory GET error:", error);
    return NextResponse.json({ error: "Failed to read RAYSTRA memory." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tier = body?.tier;

    if (tier === "semantic") {
      const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
      const claim = typeof body?.claim === "string" ? body.claim.trim() : "";
      const status = VALID_STATUS.includes(body?.epistemic_status) ? (body.epistemic_status as SemanticStatus) : "hypothesis";
      if (!topic || !claim) return NextResponse.json({ error: "topic and claim are required." }, { status: 400 });
      const res = await storeSemanticFact({
        topic,
        claim,
        epistemic_status: status,
        source_url: typeof body?.source_url === "string" ? body.source_url : null,
        confidence: Number(body?.confidence ?? 0.5),
        tags: Array.isArray(body?.tags) ? body.tags : []
      });
      return NextResponse.json(res, { status: 201 });
    }

    if (tier === "episodic") {
      const content = typeof body?.content === "string" ? body.content.trim() : "";
      if (!content) return NextResponse.json({ error: "content is required." }, { status: 400 });
      const res = await recordEpisodicEvent({
        session_id: typeof body?.session_id === "string" ? body.session_id : "default",
        role: body?.role === "assistant" || body?.role === "system" || body?.role === "tool" ? body.role : "user",
        content,
        provider: typeof body?.provider === "string" ? body.provider : "manual",
        model: typeof body?.model === "string" ? body.model : "memory-api",
        epistemic_tag: typeof body?.epistemic_tag === "string" ? body.epistemic_tag : "UNVERIFIED_NEURAL"
      });
      return NextResponse.json(res, { status: 201 });
    }

    if (tier === "procedural") {
      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const domain = typeof body?.domain === "string" ? body.domain.trim() : "general";
      if (!name || !body?.procedure_json || typeof body.procedure_json !== "object") {
        return NextResponse.json({ error: "name and procedure_json object are required." }, { status: 400 });
      }
      const res = await saveProceduralSkill({
        name,
        domain,
        procedure_json: body.procedure_json,
        verified: Boolean(body?.verified),
        version: Number(body?.version ?? 1)
      });
      return NextResponse.json(res, { status: 201 });
    }

    return NextResponse.json({ error: "Specify tier: 'semantic' | 'episodic' | 'procedural'." }, { status: 400 });
  } catch (error) {
    console.error("RAYSTRA memory POST error:", error);
    return NextResponse.json({ error: "Failed to write RAYSTRA memory." }, { status: 400 });
  }
}