import { NextResponse } from "next/server";
import { getAvatarProfile, RAYSTRA_AVATARS, type AvatarId, type AvatarMood } from "@/lib/raystra-ai/avatars";
import { callRaystraLLM, callRaystraLLMEnsemble, hasConfiguredLlmProvider } from "@/lib/raystra-ai/provider-router";

function detectMood(text: string): AvatarMood {
  const p = text.toLowerCase();
  if (/\b(explain|teach|study|formula|law|theorem|code|why|how)\b/.test(p)) return "teaching";
  if (/\b(awesome|great|yay|win|done|launch|build|game|create)\b/.test(p)) return "excited";
  if (/\b(finance|tax|tally|excel|crm|budget|profit|gst|audit)\b/.test(p)) return "focused";
  if (/\b(what|check|find|search|look|screen)\b/.test(p)) return "curious";
  return "happy";
}

function buildLocalMultiAgentReply(prompt: string, activeIds: AvatarId[], selectedLine?: string) {
  const clean = prompt.trim();
  const responses = activeIds.map((id) => {
    const av = getAvatarProfile(id);
    let reply = "";
    if (selectedLine) {
      reply = `${av.name}: "${selectedLine.slice(0, 120)}" ka simple matlab yeh hai ki har step ko chhote visual blocks mein tod kar dekho. Neeche animated steps ready hain!`;
    } else if (/\b(tally|excel|ppt|powerpoint|word|crm|business|gst|invoice)\b/i.test(clean)) {
      reply = `${av.name}: Business & Office workflow ready! Main sheet structure, ledger/GST summary, aur action checklist prepare kar raha hoon taaki aap turant execute kar sakein.`;
    } else if (/\b(finance|money|invest|budget|saving|tax|profit|loss)\b/i.test(clean)) {
      reply = `${av.name}: Personal & Business Finance breakdown ready — cashflow split, tax-saving bucket, aur monthly growth target set kar diya hai.`;
    } else if (/\b(game|3d|video|image|chip|silicon)\b/i.test(clean)) {
      reply = `${av.name}: RAYSTRA AI creative studio pipeline ready — aap seedha Games Studio, Silicon Lab, ya Media Creator mein ise launch kar sakte hain.`;
    } else {
      reply = `${av.name}: Main samajh gaya — "${clean}". Isse step-by-step solve karte hain aur aapke workspace memory mein save rakhte hain.`;
    }
    return {
      avatarId: av.id,
      name: av.name,
      mood: detectMood(clean),
      reply,
      voiceStyle: av.voiceStyle,
    };
  });

  return {
    engine: "RAYSTRA AI",
    mode: activeIds.length > 1 ? "trio-multitask" : "solo-companion",
    responses,
    suggestedActions: [
      { label: "Open Visual Animation Board", action: "animate_explain" },
      { label: "Save Insight to Long-Term Memory", action: "save_memory" },
      { label: "Export Business / Study Sheet", action: "export_sheet" },
    ],
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return NextResponse.json({ error: "Please say or type a command for your RAYSTRA avatar." }, { status: 400 });
    }

    const rawIds: unknown[] = Array.isArray(body?.activeAvatars) ? body.activeAvatars : [body?.avatarId || "cuba"];
    const activeIds: AvatarId[] = Array.from(
      new Set(
        rawIds
          .map((x) => String(x || "").toLowerCase())
          .filter((x): x is AvatarId => x === "cuba" || x === "maruti" || x === "chiku")
      )
    );
    const chosenIds: AvatarId[] = activeIds.length > 0 ? activeIds : ["cuba"];
    const selectedLine = typeof body?.selectedLine === "string" ? body.selectedLine.trim() : "";
    const memorySummary = typeof body?.memorySummary === "string" ? body.memorySummary.trim().slice(0, 800) : "";

    if (hasConfiguredLlmProvider()) {
      const personas = chosenIds
        .map((id) => `- ${RAYSTRA_AVATARS[id].name} (${id}): ${RAYSTRA_AVATARS[id].systemPersona}`)
        .join("\n");

      const systemPrompt = [
        "You are RAYSTRA AI powering the RAYSTRA cross-platform desktop & mobile companion app.",
        "Never mention any third-party model, repo, or plugin name — always identify strictly as RAYSTRA AI and the selected avatars.",
        "Active Avatars:\n" + personas,
        memorySummary ? `User Long-Term Memory Context: ${memorySummary}` : "",
        selectedLine ? `User Highlighted Screen Line: "${selectedLine}"` : "",
        'Respond ONLY with valid JSON: { "responses": [{ "avatarId": "cuba"|"maruti"|"chiku", "mood": "happy"|"curious"|"teaching"|"focused"|"excited"|"calm", "reply": string }], "suggestedActions": [{ "label": string, "action": string }] }.',
        "If multiple avatars are active, divide the task naturally among them so they collaborate like a smart team (e.g. Cuba handles deep logic/study/tech, Maruti handles fast execution/Excel/Tally/CRM ops, Chiku handles finance/strategy/visual examples). Keep each avatar reply concise, natural, and actionable.",
      ]
        .filter(Boolean)
        .join("\n");

      const opts = {
        temperature: 0.3,
        maxTokens: 1100,
        timeoutMs: 18000,
        maxModels: 2,
        messages: [
          { role: "system" as const, content: systemPrompt },
          { role: "user" as const, content: prompt },
        ],
      };

      const llm = (await callRaystraLLMEnsemble(opts)) ?? (await callRaystraLLM(opts));
      if (llm?.text) {
        const cleaned = llm.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
        try {
          const parsed = JSON.parse(cleaned) as {
            responses?: Array<{ avatarId?: string; mood?: AvatarMood; reply?: string }>;
            suggestedActions?: Array<{ label: string; action: string }>;
          };
          if (Array.isArray(parsed.responses) && parsed.responses.length > 0) {
            const normalized = chosenIds.map((id) => {
              const found = parsed.responses?.find((r) => String(r.avatarId || "").toLowerCase() === id);
              const av = getAvatarProfile(id);
              return {
                avatarId: av.id,
                name: av.name,
                mood: found?.mood || detectMood(prompt),
                reply: typeof found?.reply === "string" && found.reply.trim() ? found.reply.trim() : `${av.name}: Ready to help with ${prompt}!`,
                voiceStyle: av.voiceStyle,
              };
            });
            return NextResponse.json({
              ok: true,
              engine: "RAYSTRA AI",
              mode: chosenIds.length > 1 ? "trio-multitask" : "solo-companion",
              responses: normalized,
              suggestedActions: Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions.slice(0, 4) : [],
            });
          }
        } catch {
          // Fall through to deterministic multi-agent reply
        }
      }
    }

    return NextResponse.json({
      ok: true,
      ...buildLocalMultiAgentReply(prompt, chosenIds, selectedLine),
    });
  } catch (error) {
    console.error("RAYSTRA desktop copilot error:", error);
    return NextResponse.json({ error: "RAYSTRA AI companion is momentarily busy. Please try again." }, { status: 500 });
  }
}