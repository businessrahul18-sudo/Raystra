import { NextResponse } from "next/server";
import { createZipArchive } from "@/lib/raystra-engine/zip-builder";
import { runAutomatedQaValidation } from "@/lib/raystra-engine/qa-validator";
import { migrateProject } from "@/lib/raystra-engine/project";
import { buildGDevelopBlueprint } from "@/lib/raystra-games/gdevelop-bridge";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const project = body?.project ? migrateProject(body.project) : null;
    if (!project) {
      return NextResponse.json({ error: "Provide a valid RAYSTRA project to export." }, { status: 400 });
    }

    const gdevelopBlueprint = buildGDevelopBlueprint({
      title: project.title,
      prompt: `${project.genre} ${project.dimension} game: ${project.title}`,
    });
    const qaReport = runAutomatedQaValidation(project);

    const readme = [
      `# ${project.title} — RAYSTRA Multi-Engine Bundle`,
      `Genre: ${project.genre} | Dimension: ${project.dimension}`,
      `Entities: ${project.entities.length} | Assets: ${project.assets.length}`,
      "",
      "Included Files:",
      "- raystra-project.json : Native RAYSTRA Studio project backup",
      "- gdevelop-blueprint.json : GDevelop scene, layers, objects & event sheet",
      "- qa-report.json : Automated physics, spawn & layout QA validation report",
      "",
      "Play Controls: WASD Move | E Drive/Exit Vehicles | Q Fire Weapon | T Talk NPCs | V 1st/3rd Camera",
    ].join("\n");

    const zipBytes = createZipArchive([
      { path: "raystra-project.json", content: JSON.stringify(project, null, 2) },
      { path: "gdevelop-blueprint.json", content: JSON.stringify(gdevelopBlueprint, null, 2) },
      { path: "qa-report.json", content: JSON.stringify(qaReport, null, 2) },
      { path: "README.txt", content: readme },
    ]);

    const safeName = project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "raystra-game";
    return new NextResponse(Buffer.from(zipBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${safeName}-bundle.zip"`,
      },
    });
  } catch (error) {
    console.error("RAYSTRA bundle export error:", error);
    return NextResponse.json({ error: "Failed to build export bundle." }, { status: 500 });
  }
}