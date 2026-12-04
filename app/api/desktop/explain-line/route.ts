import { NextResponse } from "next/server";
import { getAvatarProfile } from "@/lib/raystra-ai/avatars";
import { callRaystraLLM, hasConfiguredLlmProvider } from "@/lib/raystra-ai/provider-router";

export type AnimatedTeachingFrame = {
  step: number;
  title: string;
  visualDiagram: string;
  simpleExplanation: string;
  voiceNarration: string;
  highlightColor: string;
};

function buildFallbackFrames(line: string, avatarName: string): AnimatedTeachingFrame[] {
  const shortLine = line.slice(0, 140);
  return [
    {
      step: 1,
      title: "Core Idea in Simple Words",
      visualDiagram: `[Selected Line] ---> [Core Concept] ---> [Real-Life Meaning]`,
      simpleExplanation: `Yeh line "${shortLine}" ek simple rule ya process batati hai jise hum 3 chhote hisson mein samajh sakte hain.`,
      voiceNarration: `${avatarName} yahan point kar raha hai — pehle is line ka main idea bilkul aasaan bhasha mein dekho.`,
      highlightColor: "#38bdf8",
    },
    {
      step: 2,
      title: "How It Works Step-by-Step",
      visualDiagram: `Input / Cause  ===>  Transformation Engine  ===>  Final Output`,
      simpleExplanation: "Pehle input data ya condition aati hai, phir beech ka rule us par kaam karta hai, aur end mein clear result milta hai.",
      voiceNarration: "Ab dekho animation mein kaise left se right flow chalta hai — har arrow ek step dikhata hai.",
      highlightColor: "#fb923c",
    },
    {
      step: 3,
      title: "Quick Exam & Real-World Example",
      visualDiagram: `Concept + Practical Example  ===>  100% Memory Lock`,
      simpleExplanation: "Jab bhi exam ya real project mein yeh line aaye, bas is 3-step flow ko yaad rakho — kabhi confusion nahi hoga.",
      voiceNarration: "Bas itna hi simple tha! Ab tum ise kisi ko bhi samjha sakte ho.",
      highlightColor: "#34d399",
    },
  ];
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const line = typeof body?.line === "string" ? body.line.trim() : "";
    if (!line) {
      return NextResponse.json({ error: "Please highlight or paste a line to explain with animations." }, { status: 400 });
    }
    const avatar = getAvatarProfile(body?.avatarId);
    const level = typeof body?.level === "string" ? body.level.trim() : "easy visual";

    if (hasConfiguredLlmProvider()) {
      const llm = await callRaystraLLM({
        temperature: 0.25,
        maxTokens: 900,
        timeoutMs: 16000,
        messages: [
          {
            role: "system",
            content: [
              `You are ${avatar.name}, a cute visual teacher avatar inside RAYSTRA AI.`,
              "Never mention any external model or repo name.",
              "The user highlighted a line from their screen and asked for an easy animated visual explanation.",
              'Respond ONLY with valid JSON: { "summary": string, "frames": [{ "step": 1, "title": string, "visualDiagram": string, "simpleExplanation": string, "voiceNarration": string, "highlightColor": "#38bdf8"|"#fb923c"|"#34d399"|"#c084fc" }] } (3 to 4 progressive animation frames).',
            ].join(" "),
          },
          {
            role: "user",
            content: `Teaching style: ${level}\nHighlighted line: "${line.slice(0, 1500)}"`,
          },
        ],
      });

      if (llm?.text) {
        const cleaned = llm.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
        try {
          const parsed = JSON.parse(cleaned) as { summary?: string; frames?: AnimatedTeachingFrame[] };
          if (Array.isArray(parsed.frames) && parsed.frames.length > 0) {
            return NextResponse.json({
              ok: true,
              engine: "RAYSTRA AI",
              avatarId: avatar.id,
              avatarName: avatar.name,
              summary: typeof parsed.summary === "string" ? parsed.summary : `Animated breakdown by ${avatar.name}`,
              frames: parsed.frames.slice(0, 5),
            });
          }
        } catch {
          // Use fallback frames
        }
      }
    }

    return NextResponse.json({
      ok: true,
      engine: "RAYSTRA AI",
      avatarId: avatar.id,
      avatarName: avatar.name,
      summary: `${avatar.name}'s 3-Step Animated Visual Breakdown`,
      frames: buildFallbackFrames(line, avatar.name),
    });
  } catch (error) {
    console.error("RAYSTRA explain-line error:", error);
    return NextResponse.json({ error: "Could not generate animated explanation right now." }, { status: 500 });
  }
}