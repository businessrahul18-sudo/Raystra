import { NextResponse } from "next/server";
import { buildBlenderWorkflowPlan, type BlenderWorkflowType } from "@/lib/raystra-ai/blender-workflows";
import { getBlenderMcpConfig } from "@/lib/raystra-ai/registry";

const VALID_WORKFLOWS = new Set<BlenderWorkflowType>([
  "game-character",
  "motion-graphics",
  "marketplace-360",
  "real-estate-pov",
  "listing-ad-video",
]);

export async function GET() {
  const cfg = getBlenderMcpConfig();
  return NextResponse.json({
    ok: true,
    repo: "https://github.com/ahujasid/mcp-for-blender.git",
    bridgeConfigured: cfg.enabled,
    host: cfg.host,
    port: cfg.port,
    workflows: Array.from(VALID_WORKFLOWS),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawWorkflow = String(body?.workflow || "game-character") as BlenderWorkflowType;
    const workflow: BlenderWorkflowType = VALID_WORKFLOWS.has(rawWorkflow) ? rawWorkflow : "game-character";
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";

    if (!prompt && !title) {
      return NextResponse.json({ error: "Provide a prompt or title for the Blender MCP workflow." }, { status: 400 });
    }

    const plan = buildBlenderWorkflowPlan({
      workflow,
      prompt: prompt || title,
      title: title || prompt,
      category: typeof body?.category === "string" ? body.category : undefined,
      location: typeof body?.location === "string" ? body.location : undefined,
      price: body?.price,
      currency: typeof body?.currency === "string" ? body.currency : undefined,
      imageUrls: Array.isArray(body?.imageUrls) ? body.imageUrls.map(String) : [],
      frameCount: body?.frameCount,
      fps: body?.fps,
    });

    const cfg = getBlenderMcpConfig();
    if (!cfg.bridgeUrl) {
      return NextResponse.json({
        dispatched: false,
        mode: "blueprint-and-bpy-ready",
        message: "BLENDER_MCP_BRIDGE_URL is not set; generated ready-to-run Blender Python (bpy) plan and shot list.",
        plan,
      });
    }

    try {
      const res = await fetch(`${cfg.bridgeUrl.replace(/\/$/, "")}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan),
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      return NextResponse.json({
        dispatched: res.ok,
        mode: res.ok ? "blender-mcp-bridge" : "blueprint-fallback",
        bridgeStatus: res.status,
        bridgeResponse: data,
        plan,
      });
    } catch (err) {
      return NextResponse.json({
        dispatched: false,
        mode: "blueprint-fallback",
        warning: err instanceof Error ? err.message : "Blender MCP bridge unreachable",
        plan,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to build Blender MCP workflow." },
      { status: 500 }
    );
  }
}