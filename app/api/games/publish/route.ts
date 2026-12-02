import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runAutomatedQaValidation } from "@/lib/raystra-engine/qa-validator";
import type { EngineProject } from "@/lib/raystra-engine/types";

function getClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !secret || !pub) throw new Error("Supabase configuration is missing.");
  return {
    authClient: createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false } }),
    adminClient: createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42) || "raystra-game";
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base}-${rand}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug")?.trim();
    const { adminClient } = getClients();

    if (slug) {
      const { data: game, error } = await adminClient
        .from("raystra_published_games")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (error) {
        if (error.code === "42P01" || error.message?.includes("raystra_published_games")) {
          return NextResponse.json({ error: "Published games table is not initialized yet." }, { status: 404 });
        }
        return NextResponse.json({ error: "Could not load published game." }, { status: 500 });
      }
      if (!game) {
        return NextResponse.json({ error: "Game not found." }, { status: 404 });
      }

      await adminClient
        .from("raystra_published_games")
        .update({ plays_count: Number(game.plays_count || 0) + 1 })
        .eq("id", game.id);

      return NextResponse.json({ game: { ...game, plays_count: Number(game.plays_count || 0) + 1 } });
    }

    const { data: games, error } = await adminClient
      .from("raystra_published_games")
      .select("id, slug, creator_name, title, description, genre, dimension, publishing_tier, royalty_percent, plays_count, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(36);

    if (error) {
      if (error.code === "42P01" || error.message?.includes("raystra_published_games")) {
        return NextResponse.json({ games: [], setupRequired: true });
      }
      return NextResponse.json({ error: "Could not load Game Center catalog." }, { status: 500 });
    }

    return NextResponse.json({ games: games ?? [] });
  } catch (error) {
    if (error && typeof error === "object" && (error as { digest?: string }).digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    console.error("Games publish GET error:", error);
    return NextResponse.json({ error: "Unable to load published games." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Please sign in before publishing a game." }, { status: 401 });
    }

    const { authClient, adminClient } = getClients();
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your session is invalid. Please log in again." }, { status: 401 });
    }

    const body = await request.json();
    const project = body?.project as EngineProject | undefined;
    const description = typeof body?.description === "string" ? body.description.trim().slice(0, 600) : "";
    const tier = body?.publishing_tier === "studio_pro" ? "studio_pro" : "indie_launch";
    const agreementAccepted = body?.agreement_accepted === true;

    if (!project || project.format !== "raystra-project" || !Array.isArray(project.entities)) {
      return NextResponse.json({ error: "A valid RAYSTRA game project is required." }, { status: 400 });
    }
    if (!agreementAccepted) {
      return NextResponse.json(
        { error: "You must accept the RAYSTRA commercial revenue-share agreement before publishing." },
        { status: 400 }
      );
    }

    const qaReport = runAutomatedQaValidation(project);
    if (!qaReport.passed) {
      return NextResponse.json(
        {
          error: `Automated QA Gate blocked publish: ${qaReport.blockers.join(" ")}`,
          qaReport
        },
        { status: 422 }
      );
    }

    const royaltyPercent = tier === "studio_pro" ? 2 : 5;
    const title = (typeof body?.title === "string" && body.title.trim() ? body.title.trim() : project.title || "Untitled Game").slice(0, 90);
    const creatorName =
      authData.user.user_metadata?.display_name ||
      authData.user.user_metadata?.full_name ||
      authData.user.email?.split("@")[0] ||
      "RAYSTRA Creator";

    const cleanProject: EngineProject = {
      ...project,
      title,
      assets: [],
      entities: project.entities.map((e) => ({
        ...e,
        assetUrl: e.assetUrl && e.assetUrl.startsWith("https://") ? e.assetUrl : null,
      })),
    };

    const slug = makeSlug(title);
    const nowIso = new Date().toISOString();

    const { data: inserted, error: insertError } = await adminClient
      .from("raystra_published_games")
      .insert({
        slug,
        creator_id: authData.user.id,
        creator_name: creatorName,
        title,
        description: description || `${cleanProject.genre} ${cleanProject.dimension} game built on RAYSTRA Engine.`,
        genre: cleanProject.genre || "Action",
        dimension: cleanProject.dimension || "3D",
        publishing_tier: tier,
        royalty_percent: royaltyPercent,
        agreement_accepted: true,
        agreement_accepted_at: nowIso,
        status: "published",
        project_json: cleanProject,
      })
      .select("id, slug, title, genre, dimension, publishing_tier, royalty_percent, created_at")
      .single();

    if (insertError) {
      console.error("Games publish insert error:", insertError.message);
      if (insertError.code === "42P01" || insertError.message?.includes("raystra_published_games")) {
        return NextResponse.json(
          { error: "Run the raystra_published_games SQL setup in Supabase first." },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: "Could not publish game right now." }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        game: inserted,
        qaReport,
        playUrl: `/play?game=${encodeURIComponent(inserted.slug)}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Games publish POST error:", error);
    return NextResponse.json({ error: "Unable to publish game." }, { status: 500 });
  }
}