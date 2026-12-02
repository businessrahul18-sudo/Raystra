import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { EngineProject } from "@/lib/raystra-engine/types";

function getClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !secret || !pub) throw new Error("Supabase configuration missing.");
  return {
    authClient: createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false } }),
    adminClient: createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  };
}

export async function GET(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ projects: [], authenticated: false });
    }

    const { authClient, adminClient } = getClients();
    const { data: authData, error: authErr } = await authClient.auth.getUser(token);
    if (authErr || !authData.user) {
      return NextResponse.json({ projects: [], authenticated: false });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId")?.trim();

    if (projectId) {
      const { data: ownerCheck } = await adminClient
        .from("raystra_game_projects")
        .select("id")
        .eq("id", projectId)
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (!ownerCheck) {
        return NextResponse.json({ error: "Project not found." }, { status: 404 });
      }

      const { data: versions, error: vErr } = await adminClient
        .from("raystra_game_versions")
        .select("id, version_number, memory_summary, blueprint_json, project_json, created_at")
        .eq("project_id", projectId)
        .order("version_number", { ascending: false })
        .limit(25);

      if (vErr) {
        return NextResponse.json({ error: "Could not load version history." }, { status: 500 });
      }
      return NextResponse.json({ versions: versions ?? [], authenticated: true });
    }

    const { data: projects, error } = await adminClient
      .from("raystra_game_projects")
      .select("id, title, genre, dimension, status, active_version, updated_at, blueprint_json, project_json")
      .eq("user_id", authData.user.id)
      .order("updated_at", { ascending: false })
      .limit(25);

    if (error) {
      if (error.code === "42P01" || error.message?.includes("raystra_game_projects")) {
        return NextResponse.json({ projects: [], setupRequired: true, authenticated: true });
      }
      return NextResponse.json({ error: "Could not load saved projects." }, { status: 500 });
    }

    return NextResponse.json({ projects: projects ?? [], authenticated: true });
  } catch (error) {
    if (error && typeof error === "object" && (error as { digest?: string }).digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    return NextResponse.json({ projects: [], error: "Unable to query projects." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Sign in to save projects to cloud." }, { status: 401 });
    }

    const { authClient, adminClient } = getClients();
    const { data: authData, error: authErr } = await authClient.auth.getUser(token);
    if (authErr || !authData.user) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const body = await request.json();
    const project = body?.project as EngineProject | undefined;
    const blueprint = body?.blueprint ?? null;
    const projectId = typeof body?.projectId === "string" ? body.projectId : null;
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 200) : "";

    if (!project || project.format !== "raystra-project") {
      return NextResponse.json({ error: "Valid RAYSTRA project required." }, { status: 400 });
    }

    const cleanProject: EngineProject = {
      ...project,
      assets: [],
      entities: project.entities.map((e) => ({
        ...e,
        assetUrl: e.assetUrl && e.assetUrl.startsWith("https://") ? e.assetUrl : null
      }))
    };

    const nowIso = new Date().toISOString();

    if (projectId) {
      const { data: existing } = await adminClient
        .from("raystra_game_projects")
        .select("id, active_version")
        .eq("id", projectId)
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (existing) {
        const nextVersion = Number(existing.active_version || 1) + 1;
        await adminClient.from("raystra_game_versions").insert({
          project_id: existing.id,
          version_number: nextVersion,
          blueprint_json: blueprint,
          project_json: cleanProject,
          memory_summary: note || cleanProject.milestones.slice(-3).join(" | ") || `Version ${nextVersion}`
        });

        const { data: updated, error: updErr } = await adminClient
          .from("raystra_game_projects")
          .update({
            title: cleanProject.title,
            genre: cleanProject.genre,
            dimension: cleanProject.dimension,
            active_version: nextVersion,
            blueprint_json: blueprint,
            project_json: cleanProject,
            updated_at: nowIso
          })
          .eq("id", existing.id)
          .select("id, title, active_version, updated_at")
          .single();

        if (updErr) return NextResponse.json({ error: "Could not save project version." }, { status: 500 });
        return NextResponse.json({ saved: true, project: updated });
      }
    }

    const { data: created, error: insErr } = await adminClient
      .from("raystra_game_projects")
      .insert({
        user_id: authData.user.id,
        title: cleanProject.title,
        genre: cleanProject.genre,
        dimension: cleanProject.dimension,
        status: "draft",
        active_version: 1,
        blueprint_json: blueprint,
        project_json: cleanProject,
        updated_at: nowIso
      })
      .select("id, title, active_version, updated_at")
      .single();

    if (insErr) {
      if (insErr.code === "42P01" || insErr.message?.includes("raystra_game_projects")) {
        return NextResponse.json({ saved: false, setupRequired: true }, { status: 200 });
      }
      return NextResponse.json({ error: "Could not create cloud project." }, { status: 500 });
    }

    await adminClient.from("raystra_game_versions").insert({
      project_id: created.id,
      version_number: 1,
      blueprint_json: blueprint,
      project_json: cleanProject,
      memory_summary: note || "Initial v1 build"
    });

    return NextResponse.json({ saved: true, project: created }, { status: 201 });
  } catch (error) {
    console.error("Games projects POST error:", error);
    return NextResponse.json({ error: "Could not sync project." }, { status: 500 });
  }
}