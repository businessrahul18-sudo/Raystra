import crypto from "crypto";
import { NextResponse } from "next/server";
import { getConfiguredProviders } from "@/lib/raystra-ai/provider-router";
import { getCloudStorageStatus } from "@/lib/raystra-engine/storage-cloud";

export async function GET() {
  const providers = getConfiguredProviders().map((p) => ({
    name: p.name,
    model: p.model,
    tier: p.isLocal ? "local-fallback" : "cloud-primary"
  }));
  const storage = getCloudStorageStatus();
  const gpuWorkerUrl = process.env.MODAL_WORKER_URL?.trim() || process.env.RUNPOD_WORKER_URL?.trim() || "";

  return NextResponse.json({
    llmFailoverChain: providers,
    storage,
    gpuWorker: {
      configured: Boolean(gpuWorkerUrl),
      provider: process.env.MODAL_WORKER_URL ? "modal-serverless" : process.env.RUNPOD_WORKER_URL ? "runpod-serverless" : "not-connected",
      supportedPipelines: ["TripoSR / Hunyuan3D-2 GLB", "Headless Blender Rigging & LOD", "Godot 4.3 Headless Multi-Platform Export"]
    }
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const jobType = typeof body?.jobType === "string" ? body.jobType : "asset-3d";
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 1000) : "";
    const projectId = typeof body?.projectId === "string" ? body.projectId : "local-session";

    if (!prompt && jobType === "asset-3d") {
      return NextResponse.json({ error: "Asset description is required." }, { status: 400 });
    }

    const workerUrl = process.env.MODAL_WORKER_URL?.trim() || process.env.RUNPOD_WORKER_URL?.trim();
    if (!workerUrl) {
      return NextResponse.json({
        dispatched: false,
        mode: "instant-browser-fallback",
        message: "External GPU worker URL (MODAL_WORKER_URL or RUNPOD_WORKER_URL) is not configured yet. Using instant procedural 3D PBR runtime."
      });
    }

    const payload = JSON.stringify({
      jobId: crypto.randomUUID(),
      projectId,
      jobType,
      prompt,
      project: body?.project ?? null,
      requestedAt: new Date().toISOString()
    });

    const secret = process.env.RAYSTRA_WORKER_SECRET?.trim() || "raystra-dev-worker";
    const signature = crypto.createHmac("sha256", secret).update(payload).digest("hex");

    const res = await fetch(workerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Raystra-Signature": signature
      },
      body: payload,
      signal: AbortSignal.timeout(15000)
    });

    if (!res.ok) {
      return NextResponse.json({ error: `GPU worker returned HTTP ${res.status}` }, { status: 502 });
    }

    const data = await res.json();
    return NextResponse.json({ dispatched: true, workerResponse: data });
  } catch (error) {
    console.error("GPU worker dispatch error:", error);
    return NextResponse.json({ error: "Could not reach external GPU worker." }, { status: 502 });
  }
}