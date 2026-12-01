import { callRaystraLLM, hasConfiguredLlmProvider } from "../provider-router";
import { verifyMathExpression, verifyVerilogSnippet, type EpistemicTag, type VerificationOutcome } from "../verifier/core";

export type ReasoningDomain = "math" | "verilog" | "general";

export type DeliberativeCandidate = {
  id: string;
  strategy: string;
  provider: string;
  model: string;
  answer: string;
  reasoningSteps: string[];
  verifiableArtifact: string | null;
  assumptions: string[];
  uncertainty: string;
  verification: VerificationOutcome;
  score: number;
  durationMs: number;
};

export type DeliberativeResult = {
  domain: ReasoningDomain;
  prompt: string;
  winner: DeliberativeCandidate;
  epistemicTag: EpistemicTag;
  claimCheck?: VerificationOutcome | null;
  candidates: DeliberativeCandidate[];
  verifiedCount: number;
  totalDurationMs: number;
};

const STRATEGIES = [
  { id: "cand-1", name: "first-principles", temperature: 0.15, instruction: "Solve from first principles with exact rigor." },
  { id: "cand-2", name: "stepwise-decomposition", temperature: 0.35, instruction: "Decompose into atomic steps and verify each step." },
  { id: "cand-3", name: "adversarial-check", temperature: 0.5, instruction: "Check edge cases and counterexamples first." }
];

function detectDomain(prompt: string, explicit?: ReasoningDomain): ReasoningDomain {
  if (explicit) return explicit;
  const p = prompt.toLowerCase();
  if (/\b(verilog|rtl|systemverilog|endmodule|posedge|systolic|fpga|asic|mac_unit|alu)\b/.test(p)) return "verilog";
  if (/\b(simplify|expand|factor|derivative|integral|equation|identity|algebra|polynomial|solve|theorem|proof)\b/.test(p) || /[a-z0-9]\s*(\*\*|\^)\s*\d/i.test(p)) return "math";
  return "general";
}

function extractJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try { return JSON.parse(cleaned) as Record<string, unknown>; } catch {}
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s >= 0 && e > s) {
    try { return JSON.parse(cleaned.slice(s, e + 1)) as Record<string, unknown>; } catch {}
  }
  return null;
}

function extractVerilog(text: string): string | null {
  const cleaned = text.replace(/```(?:verilog|systemverilog|sv)?/gi, "").replace(/```/g, "");
  const m = cleaned.match(/\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*[\s\S]*?\bendmodule\b/);
  return m ? m[0].trim() : null;
}

function extractIdentity(prompt: string): string | null {
  const m = prompt.match(/([a-zA-Z0-9+\-*/^() ]+=[a-zA-Z0-9+\-*/^() ]+)/);
  if (!m) return null;
  const parts = m[1].split("="); const lhs = parts[0].replace(/^.*?\b(?:whether|that|if|verify|check|prove|determine)\b\s*/i, "").trim(); const rhs = parts[1].replace(/\s+\b(?:is|are|holds|valid|true|false|an|a)\b.*$/i, "").replace(/[?.!,]+$/, "").trim(); const c = `${lhs} = ${rhs}`;
  return c.includes("=") && c.length >= 5 ? c : null;
}

function extractSourceExpr(prompt: string): string | null {
  const m = prompt.match(/(?:expand|simplify|factor|evaluate)\s+([a-zA-Z0-9\s+\-*/^()]+)/i);
  if (!m) return null;
  const c = m[1].trim().replace(/[?.!,]+$/, "").trim();
  return /[+\-*/^()]/.test(c) ? c : null;
}

function extractRequiredModule(prompt: string): string | undefined {
  const m = prompt.match(/\bmodule\s+(?:named\s+)?([a-zA-Z_][a-zA-Z0-9_]*)/i);
  return m?.[1];
}

export async function runDeliberativeReasoning(options: {
  prompt: string;
  domain?: ReasoningDomain;
  candidateCount?: number;
}): Promise<DeliberativeResult> {
  const startedAll = Date.now();
  const prompt = options.prompt.trim();
  const domain = detectDomain(prompt, options.domain);
  const count = Math.max(1, Math.min(3, options.candidateCount ?? 2));
  const selectedStrategies = STRATEGIES.slice(0, count);

  const promptIdentity = domain === "math" ? extractIdentity(prompt) : null;
  const sourceExpr = domain === "math" && !promptIdentity ? extractSourceExpr(prompt) : null;
  const requiredModule = domain === "verilog" ? extractRequiredModule(prompt) : undefined;
  const claimCheck = promptIdentity ? await verifyMathExpression(promptIdentity) : null;

  const runOne = async (strat: (typeof STRATEGIES)[number]): Promise<DeliberativeCandidate> => {
    const t0 = Date.now();
    let provider = "none";
    let model = "none";
    let answer = "";
    let reasoningSteps: string[] = [];
    let verifiableArtifact: string | null = null;
    let assumptions: string[] = [];
    let uncertainty = "Unverified neural proposal.";

    if (hasConfiguredLlmProvider()) {
      const llm = await callRaystraLLM({
        temperature: strat.temperature,
        maxTokens: 900,
        timeoutMs: 18000,
        messages: [
          {
            role: "system",
            content: [
              "You are RAYSTRA Deliberative Core.",
              `Strategy (${strat.name}): ${strat.instruction}`,
              'Respond ONLY with valid JSON: { "answer": string, "reasoningSteps": string[], "verifiableArtifact": string | null, "assumptions": string[], "uncertainty": string }.',
              domain === "math"
                ? "For math: put the final simplified/expanded expression (or 'FALSE' if refuting a false identity) in verifiableArtifact using Python/SymPy syntax (** for powers)."
                : domain === "verilog"
                  ? "For Verilog: put the complete synthesizable module ... endmodule code in verifiableArtifact."
                  : "State uncertainty honestly. Never claim unproven capabilities."
            ].join(" ")
          },
          { role: "user", content: prompt }
        ]
      });

      if (llm) {
        provider = llm.provider;
        model = llm.model;
        const parsed = extractJson(llm.text);
        if (parsed) {
          answer = typeof parsed.answer === "string" ? parsed.answer.trim() : llm.text.trim();
          reasoningSteps = Array.isArray(parsed.reasoningSteps) ? parsed.reasoningSteps.filter((x): x is string => typeof x === "string").slice(0, 6) : [];
          verifiableArtifact = typeof parsed.verifiableArtifact === "string" && parsed.verifiableArtifact.trim() ? parsed.verifiableArtifact.trim() : null;
          assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.filter((x): x is string => typeof x === "string").slice(0, 4) : [];
          uncertainty = typeof parsed.uncertainty === "string" && parsed.uncertainty.trim() ? parsed.uncertainty.trim() : uncertainty;
        } else {
          answer = llm.text.trim();
        }
      }
    }

    let verification: VerificationOutcome = { verified: false, epistemicTag: "UNVERIFIED_NEURAL", method: "none", details: {} };

    if (domain === "math") {
      if (claimCheck && claimCheck.method === "sympy") {
        const isTrueIdentity = claimCheck.verified && claimCheck.details.verifiedIdentity === true;
        const saysFalse = /\b(false|no|not\s+(?:a\s+valid|an?\s+)?(?:algebraic\s+)?identity|not\s+valid|incorrect|invalid|does\s+not\s+equal|not\s+equal|fails|counterexample)\b|!=/i.test(`${answer} ${verifiableArtifact ?? ""}`);
        const saysTrue = /\b(true|valid\s+identity|holds|equal)\b/i.test(`${answer} ${verifiableArtifact ?? ""}`);
        const matchesSympy = isTrueIdentity ? saysTrue && !saysFalse : saysFalse;
        verification = { verified: matchesSympy, epistemicTag: matchesSympy ? "VERIFIED_SYMBOLIC" : "UNCERTAIN", method: "sympy", details: { claimCheck: claimCheck.details, matchesSympy } };
      } else if (sourceExpr && verifiableArtifact) {
        const rhs = verifiableArtifact.includes("=") ? verifiableArtifact.split("=").pop()!.trim() : verifiableArtifact;
        const nonTrivial = rhs.replace(/\s+/g, "") !== sourceExpr.replace(/\s+/g, "");
        const check = await verifyMathExpression(`${sourceExpr} = ${rhs}`);
        verification = nonTrivial && check.verified ? check : { verified: false, epistemicTag: "UNCERTAIN", method: check.method, details: { ...check.details, nonTrivial } };
      }
    } else if (domain === "verilog") {
      const code = extractVerilog(verifiableArtifact || answer);
      if (code) {
        verifiableArtifact = code;
        verification = await verifyVerilogSnippet(code, requiredModule);
      }
    }

    const score = (verification.verified ? 100 : 0) + (reasoningSteps.length > 0 ? 10 : 0) + (answer ? 5 : 0);
    return { id: strat.id, strategy: strat.name, provider, model, answer: answer || "No candidate response generated.", reasoningSteps, verifiableArtifact, assumptions, uncertainty, verification, score, durationMs: Date.now() - t0 };
  };

  const first = await runOne(selectedStrategies[0]);
  const rest = selectedStrategies.length > 1 ? await Promise.all(selectedStrategies.slice(1).map((s) => runOne(s))) : [];
  const candidates = [first, ...rest].sort((a, b) => b.score - a.score || a.durationMs - b.durationMs);
  const winner = candidates[0];

  return { domain, prompt, winner, epistemicTag: winner.verification.epistemicTag, claimCheck, candidates, verifiedCount: candidates.filter((c) => c.verification.verified).length, totalDurationMs: Date.now() - startedAll };
}