import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { routeForAction, runRaystraCommand } from "@/lib/raystra-ai/intent-router";
import { recordEpisodicEvent, searchSemanticMemory } from "@/lib/raystra-ai/memory/store";
import { runDeliberativeReasoning, type ReasoningDomain } from "@/lib/raystra-ai/reasoner/deliberative";
import { buildBlenderWorkflowPlan, type BlenderWorkflowType } from "@/lib/raystra-ai/blender-workflows";
import {
  verifyDbGrounding,
  verifyMathExpression,
  verifyVerilogSnippet,
  type VerificationOutcome
} from "@/lib/raystra-ai/verifier/core";

const RAYSTRA_GEMINI_CHATGPT_STYLE = [
  "You are RAYSTRA AI. Answer EVERY user question directly, thoroughly, and accurately.",
  "Style: Combine ChatGPT's direct answer-first clarity and clean headings/bullets/steps with Gemini's structured depth, practical examples, and helpful context.",
  "Never deflect a real question with a generic 'what I can do' or 'luxury assets / compute listings' intro.",
  "For broad or educational topics (such as Tally Prime, accounting, GST, coding, or science), give a complete, well-organized step-by-step guide with clear sections, practical examples, shortcuts, and next steps."
].join(" ");

function isDetailedTutorialPrompt(raw: string): boolean {
  const q = raw.toLowerCase().trim();
  return /\b(teach|tutorial|guide|explain|detailed|detail|everything|complete|course|learn|step by step|step-by-step|tally|gst|ledger|voucher|balance sheet)\b/.test(q);
}

function extractVerifiableMath(message: string): string | null {
  const trimmed = message.trim();
  if (/https?:\/\//i.test(trimmed) || trimmed.length > 300) return null;

  const explicit = trimmed.match(
    /(?:verify|check|prove|simplify|evaluate|calculate)\s*(?:that|this|equation|identity|math)?\s*[:\-]?\s*([a-zA-Z0-9\s+\-*/^()=.]+)$/i
  );
  if (explicit?.[1]) {
    const candidate = explicit[1].trim();
    if (/[+\-*/^=]/.test(candidate) && candidate.length >= 3) return candidate;
  }

  if (/^[a-zA-Z0-9\s+\-*/^()=.]+$/.test(trimmed) && /[=+\-*/^]/.test(trimmed) && (/\d/.test(trimmed) || trimmed.includes("="))) {
    return trimmed;
  }

  return null;
}

function extractVerilogBlock(text: string): string | null {
  const match = text.match(/\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*[\s\S]*?\bendmodule\b/);
  return match ? match[0] : null;
}

function detectDeliberativeDomain(message: string): ReasoningDomain | null {
  const m = message.trim();
  if (m.length > 1500) return null;
  if (/\b(write|generate|design|build)\b[\s\S]{0,80}\b(verilog|rtl|systemverilog)\b/i.test(m) && /\bmodule\b/i.test(m)) {
    return "verilog";
  }
  if (/\b(expand|simplify|factor|prove|determine\s+whether|verify\s+whether)\b[\s\S]{0,120}([+\-*/^=])/i.test(m)) {
    return "math";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const sessionId = typeof body?.sessionId === "string" && body.sessionId.trim() ? body.sessionId.trim().slice(0, 120) : "web-default";
    const history = Array.isArray(body?.history)
      ? body.history
          .filter(
            (item: any) =>
              item &&
              (item.role === "assistant" || item.role === "user") &&
              typeof item.content === "string"
          )
          .slice(-8)
          .map((item: any) => ({ role: item.role, content: item.content.slice(0, 1200) }))
      : [];

    if (!message) {
      return NextResponse.json({ error: "Please enter a message." }, { status: 400 });
    }
    if (message.length > 18000) {
      return NextResponse.json({ error: "Please keep your message under 18,000 characters." }, { status: 413 });
    }

    const attachments = Array.isArray(body?.attachments)
      ? body.attachments
          .slice(0, 5)
          .filter(
            (item: any) =>
              item &&
              typeof item.name === "string" &&
              typeof item.mimeType === "string" &&
              item.mimeType.startsWith("image/") &&
              typeof item.dataUrl === "string" &&
              item.dataUrl.startsWith(`data:${item.mimeType};base64,`) &&
              item.dataUrl.length <= 7_000_000
          )
          .map((item: any) => ({ name: item.name.slice(0, 160), mimeType: item.mimeType, dataUrl: item.dataUrl }))
      : [];

    // 1. Recall relevant semantic memory (non-blocking if empty)
    const memoryLookup = await searchSemanticMemory(message.slice(0, 80), 4).catch(() => ({ backend: "ephemeral" as const, items: [] }));

    // 1b. Raystra Media & Marketplace Visuals (360 view, real estate POV, ad video, character/motion graphics)
    const lowerMsg = message.toLowerCase();
    let mediaWorkflow: BlenderWorkflowType | null = null;
    if (/\b(360|turntable|rotate view|all angles)\b/i.test(lowerMsg)) {
      mediaWorkflow = "marketplace-360";
    } else if (/\b(pov|walkthrough|home tour|house tour|property tour|real estate|ghar ka tour|room tour)\b/i.test(lowerMsg)) {
      mediaWorkflow = "real-estate-pov";
    } else if (/\b(ad video|promo video|advertisement|commercial|ad bana|ad banado)\b/i.test(lowerMsg)) {
      mediaWorkflow = "listing-ad-video";
    } else if (/\b(motion graphics|kinetic|logo animation|title animation)\b/i.test(lowerMsg)) {
      mediaWorkflow = "motion-graphics";
    } else if (/\b(character|avatar|3d model|rig|sculpt)\b/i.test(lowerMsg) && /\b(game|3d|render|animate|character)\b/i.test(lowerMsg)) {
      mediaWorkflow = "game-character";
    }

    if (mediaWorkflow) {
      const plan = buildBlenderWorkflowPlan({
        workflow: mediaWorkflow,
        prompt: message,
        title: message.slice(0, 90),
        imageUrls: attachments.map((a: { name: string }) => a.name),
      });
      const replyText = [
        `Raystra Studio has prepared your **${mediaWorkflow}** production plan for **"${plan.title}"** (${plan.renderSpec.durationSeconds}s @ ${plan.renderSpec.fps} FPS, ${plan.renderSpec.frameCount} frames).`,
        "",
        "**Shot & Scene Flow:**",
        ...plan.shots.map((s) => `- ${s}`),
        "",
        "You can preview and refine this in **Games Studio** or browse listings in **Marketplace**.",
      ].join("\n");

      return NextResponse.json({
        reply: replyText,
        listings: [],
        destination: mediaWorkflow === "marketplace-360" || mediaWorkflow === "real-estate-pov" || mediaWorkflow === "listing-ad-video" ? "/marketplace" : "/games-studio",
        actionLabel: mediaWorkflow === "marketplace-360" || mediaWorkflow === "real-estate-pov" || mediaWorkflow === "listing-ad-video" ? "Open Marketplace" : "Open Games Studio",
        provider: "raystra-studio-engine",
        model: plan.orchestration.colibriModel || "raystra-core",
        subCategory: "RAYSTRA Media & 3D Studio",
        mediaPlan: plan,
      });
    }

    // 2. Deliberative Multi-Path Route for formal math / Verilog module requests
    const deliberativeDomain = detectDeliberativeDomain(message);
    if (deliberativeDomain) {
      const delib = await runDeliberativeReasoning({
        prompt: message,
        domain: deliberativeDomain,
        candidateCount: 2
      });

      void recordEpisodicEvent({
        session_id: sessionId,
        role: "assistant",
        content: `[${deliberativeDomain}] ${delib.winner.answer.slice(0, 1200)}`,
        provider: delib.winner.provider,
        model: delib.winner.model,
        epistemic_tag: delib.epistemicTag
      }).catch(() => {});

      return NextResponse.json({
        reply: delib.winner.answer,
        listings: [],
        destination: deliberativeDomain === "verilog" ? "/silicon" : null,
        actionLabel: deliberativeDomain === "verilog" ? "Open Silicon R&D Lab" : null,
        provider: delib.winner.provider,
        model: delib.winner.model,
        subCategory: deliberativeDomain === "verilog" ? "RAYSTRA Deliberative RTL Core" : "RAYSTRA Deliberative Math Core",
        epistemicTag: delib.epistemicTag,
        verification: delib.winner.verification,
        deliberative: {
          verifiedCount: delib.verifiedCount,
          candidateCount: delib.candidates.length,
          strategy: delib.winner.strategy,
          verifiableArtifact: delib.winner.verifiableArtifact
        },
        memoryRecallCount: memoryLookup.items.length,
        attachmentCount: attachments.length,
        mode: `deliberative:${delib.winner.provider}:${delib.winner.model}`
      });
    }

    // 3. Standard Marketplace / Platform Concierge Route
    let approvedListings: any[] = [];
    const url = process.env.SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (url && secretKey) {
      const adminClient = createClient(url, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const { data, error } = await adminClient
        .from("listings")
        .select(
          "id, title, category, description, price, currency, condition, city, country, image_urls, listing_type, created_at, seller_id"
        )
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        console.error("RAYSTRA AI listing lookup failed:", error.message);
      } else {
        const rows = data ?? [];
        const sellerIds = [...new Set(rows.map((row) => row.seller_id).filter(Boolean))];
        let verifiedIds = new Set<string>();
        if (sellerIds.length) {
          const { data: profiles, error: profileError } = await adminClient
            .from("profiles")
            .select("id, verification_status")
            .in("id", sellerIds);
          if (!profileError) {
            verifiedIds = new Set(
              (profiles ?? [])
                .filter((profile) => profile.verification_status === "verified")
                .map((profile) => profile.id)
            );
          }
        }
        approvedListings = rows.map(({ seller_id, ...listing }) => ({
          ...listing,
          seller_verification_status: verifiedIds.has(seller_id) ? "verified" : "unverified"
        }));
      }
    }

    const result = await runRaystraCommand(message, history, approvedListings);

    const mathExpr = extractVerifiableMath(message);
    const rtlBlock = extractVerilogBlock(result.reply) ?? extractVerilogBlock(message);
    let verification: VerificationOutcome;

    if (mathExpr) {
      verification = await verifyMathExpression(mathExpr);
    } else if (rtlBlock) {
      verification = await verifyVerilogSnippet(rtlBlock);
    } else {
      verification = verifyDbGrounding(result.listings);
    }

    void recordEpisodicEvent({
      session_id: sessionId,
      role: "assistant",
      content: result.reply.slice(0, 1200),
      provider: result.provider || "grounded-fallback",
      model: result.model || "deterministic-v1",
      epistemic_tag: verification.epistemicTag
    }).catch(() => {});

    const gameCreationRequest =
      /\b(make|create|build|develop|design|start|generate)\b[\s\S]{0,120}\b(game|video game|gameplay|rpg|horror game|racing game|platformer|shooter)\b|\b(game|video game)\b[\s\S]{0,100}\b(make|create|build|develop|design|start)\b/i.test(
        message
      );
    const destination = gameCreationRequest
      ? `/games-studio/engine?create=${encodeURIComponent(message.slice(0, 1800))}`
      : routeForAction(result.action);

    return NextResponse.json({
      reply: result.reply,
      listings: result.listings,
      destination,
      actionLabel: destination
        ? gameCreationRequest
          ? "Start creating this game"
          : result.action === "sell"
            ? "Open listing form"
            : result.action === "orders"
              ? "Open my orders"
              : result.action === "login"
                ? "Open sign in"
                : result.action === "buyer_dashboard"
                  ? "Open buyer dashboard"
                  : result.action === "seller_dashboard"
                    ? "Open seller dashboard"
                    : result.action === "games_studio"
                      ? "Explore Games Studio"
                      : result.action === "silicon"
                        ? "Open Silicon R&D Lab"
                        : "Explore Marketplace"
        : null,
      provider: result.provider || "grounded-fallback",
      model: result.model || "deterministic-v1",
      subCategory: result.subCategory || "RAYSTRA Concierge",
      epistemicTag: verification.epistemicTag,
      verification,
      memoryRecallCount: memoryLookup.items.length,
      attachmentCount: attachments.length,
      mode:
        result.provider && !result.provider.startsWith("grounded")
          ? `${result.provider}:${result.model}`
          : "grounded-fallback"
    });
  } catch (error) {
    console.error("RAYSTRA AI command error:", error);
    return NextResponse.json({ error: "RAYSTRA AI could not process that message. Please try again." }, { status: 400 });
  }
}