import { NextResponse } from "next/server";
import { buildGDevelopBlueprint, getGDevelopRepoStatus } from "@/lib/raystra-games/gdevelop-bridge";

export async function GET() {
  const status = getGDevelopRepoStatus();
  const sample = buildGDevelopBlueprint({
    title: "Raystra 2D & Arcade GDevelop Starter",
    prompt: "Create a fast 2D action game with smooth controls, score HUD, and obstacle spacing",
  });
  return NextResponse.json({
    ok: true,
    status,
    sampleBlueprint: sample,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const title = typeof body?.title === "string" ? body.title : undefined;
    const prompt = typeof body?.prompt === "string" ? body.prompt : undefined;
    const genre = typeof body?.genre === "string" ? body.genre : undefined;

    if (!title && !prompt) {
      return NextResponse.json(
        { error: "Provide 'prompt' or 'title' to build a GDevelop blueprint." },
        { status: 400 }
      );
    }

    const blueprint = buildGDevelopBlueprint({ title, prompt, genre });
    return NextResponse.json({ ok: true, blueprint }, { status: 201 });
  } catch (error) {
    console.error("RAYSTRA GDevelop bridge error:", error);
    return NextResponse.json({ error: "Failed to build GDevelop blueprint." }, { status: 500 });
  }
}