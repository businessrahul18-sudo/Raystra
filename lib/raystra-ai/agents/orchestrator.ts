import { callRaystraLLM, hasConfiguredLlmProvider } from "../provider-router";
import { recordEpisodicEvent, searchSemanticMemory, storeSemanticFact } from "../memory/store";
import { runDeliberativeReasoning, type ReasoningDomain } from "../reasoner/deliberative";
import { searchArxivPapers, type ResearchPaper } from "../research/arxiv";
import type { EpistemicTag } from "../verifier/core";

export type AgentTraceStep = {
  agent: "literature-scout" | "deliberative-synthesizer" | "adversarial-critic" | "memory-archivist";
  status: "ok" | "skipped" | "degraded";
  summary: string;
  durationMs: number;
};

export type OrchestratorReport = {
  goal: string;
  domain: ReasoningDomain;
  epistemicTag: EpistemicTag;
  finalBrief: string;
  verifiableArtifact: string | null;
  criticFlags: string[];
  papers: ResearchPaper[];
  recalledMemories: number;
  savedToMemory: boolean;
  trace: AgentTraceStep[];
  totalDurationMs: number;
};

function inferDomain(goal: string, explicit?: ReasoningDomain): ReasoningDomain {
  if (explicit) return explicit;
  if (/\b(verilog|rtl|systolic|fpga|asic|mac_unit|alu|chip|npu)\b/i.test(goal)) return "verilog";
  if (/\b(expand|simplify|factor|equation|identity|theorem|proof|algebra)\b/i.test(goal) || /[a-z0-9]\s*(\*\*|\^)\s*\d/i.test(goal)) return "math";
  return "general";
}

export async function runResearchOrchestrator(options: {
  goal: string;
  domain?: ReasoningDomain;
  includeArxiv?: boolean;
  saveToMemory?: boolean;
  sessionId?: string;
}): Promise<OrchestratorReport> {
  const tStart = Date.now();
  const goal = options.goal.trim();
  const domain = inferDomain(goal, options.domain);
  const trace: AgentTraceStep[] = [];

  // Agent 1: Literature & Semantic Memory Scout
  const t1 = Date.now();
  let papers: ResearchPaper[] = [];
  const memLookup = await searchSemanticMemory(goal.slice(0, 80), 5).catch(() => ({ backend: "ephemeral" as const, items: [] }));
  if (options.includeArxiv !== false) {
    try {
      papers = await searchArxivPapers(goal.slice(0, 140), 3);
    } catch {
      papers = [];
    }
  }
  trace.push({
    agent: "literature-scout",
    status: papers.length > 0 || memLookup.items.length > 0 ? "ok" : "degraded",
    summary: `Retrieved ${papers.length} arXiv papers and ${memLookup.items.length} semantic memory records.`,
    durationMs: Date.now() - t1
  });

  // Agent 2: Deliberative Synthesizer
  const t2 = Date.now();
  const delib = await runDeliberativeReasoning({ prompt: goal, domain, candidateCount: 2 });
  let finalBrief = delib.winner.answer;
  const verifiableArtifact = delib.winner.verifiableArtifact;
  let epistemicTag: EpistemicTag = delib.epistemicTag;
  trace.push({
    agent: "deliberative-synthesizer",
    status: delib.verifiedCount > 0 ? "ok" : "degraded",
    summary: `Winner ${delib.winner.provider}:${delib.winner.model} (${delib.verifiedCount}/${delib.candidates.length} verified, tag=${epistemicTag}).`,
    durationMs: Date.now() - t2
  });

  // Agent 3: Adversarial Critic & Epistemic Auditor
  const t3 = Date.now();
  const criticFlags: string[] = [];
  if (/\b(achieved\s+asi|achieved\s+artificial\s+superintelligence|perform\s+autonomous\s+surgery)\b/i.test(finalBrief)) {
    criticFlags.push("Blocked overclaim: downgraded epistemic status and appended boundary notice.");
    finalBrief += "\n\n[Epistemic Audit]: RAYSTRA-CORE has not achieved Artificial Superintelligence and does not perform autonomous clinical or surgical procedures.";
    epistemicTag = "UNCERTAIN";
  }

  if (hasConfiguredLlmProvider() && domain === "general" && papers.length > 0) {
    const paperContext = papers.map((p, i) => `[${i + 1}] ${p.title} (${p.published.slice(0, 10)}): ${p.summary.slice(0, 260)}`).join("\n");
    const critique = await callRaystraLLM({
      temperature: 0.2,
      maxTokens: 700,
      timeoutMs: 16000,
      messages: [
        {
          role: "system",
          content: "You are RAYSTRA Adversarial Critic. Synthesize a concise, rigorous research brief grounded ONLY in the supplied draft and arXiv abstracts. Explicitly separate Verified/Established Points from Open Hypotheses. Never fabricate citations."
        },
        {
          role: "user",
          content: `Research Goal: ${goal}\n\nInitial Draft:\n${finalBrief}\n\narXiv Context:\n${paperContext}`
        }
      ]
    });
    if (critique?.text) finalBrief = critique.text.trim();
  }
  if (epistemicTag === "UNVERIFIED_NEURAL") {
    criticFlags.push("No symbolic SymPy/RTL proof attached; output remains tagged UNVERIFIED_NEURAL.");
  }
  trace.push({
    agent: "adversarial-critic",
    status: "ok",
    summary: criticFlags.length ? `Raised ${criticFlags.length} epistemic audit note(s).` : "Passed adversarial epistemic audit.",
    durationMs: Date.now() - t3
  });

  // Agent 4: Memory Archivist
  const t4 = Date.now();
  let savedToMemory = false;
  void recordEpisodicEvent({
    session_id: options.sessionId || "orchestrator",
    role: "assistant",
    content: `[Orchestrator:${domain}] ${goal.slice(0, 180)} -> ${finalBrief.slice(0, 900)}`,
    provider: delib.winner.provider,
    model: delib.winner.model,
    epistemic_tag: epistemicTag
  }).catch(() => {});

  if (options.saveToMemory) {
    await storeSemanticFact({
      topic: goal.slice(0, 120),
      claim: finalBrief.slice(0, 1200),
      epistemic_status: epistemicTag === "VERIFIED_SYMBOLIC" ? "verified_symbolic" : "hypothesis",
      source_url: papers[0]?.url ?? null,
      confidence: epistemicTag === "VERIFIED_SYMBOLIC" || epistemicTag === "STRUCTURALLY_VERIFIED_RTL" ? 0.95 : 0.65,
      tags: ["orchestrator", domain]
    });
    savedToMemory = true;
  }
  trace.push({
    agent: "memory-archivist",
    status: savedToMemory ? "ok" : "skipped",
    summary: savedToMemory ? "Stored orchestrated brief into Semantic + Episodic memory." : "Logged to Episodic memory only.",
    durationMs: Date.now() - t4
  });

  return {
    goal,
    domain,
    epistemicTag,
    finalBrief,
    verifiableArtifact,
    criticFlags,
    papers,
    recalledMemories: memLookup.items.length,
    savedToMemory,
    trace,
    totalDurationMs: Date.now() - tStart
  };
}