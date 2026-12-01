import defaultBenchmarkSuite from "../../../benchmarks/raystra-core-v1.json";
import { runRaystraCommand, type RaystraAction, type RaystraListing } from "../intent-router";
import { runDeliberativeReasoning, type ReasoningDomain } from "../reasoner/deliberative";
import { verifyCodeExecution, type CodeTestCase } from "./code-sandbox";
import { verifyDbGrounding, verifyMathExpression, verifyVerilogSnippet, type EpistemicTag, type VerificationOutcome } from "./core";

export { verifyDbGrounding, verifyMathExpression, verifyVerilogSnippet, type EpistemicTag, type VerificationOutcome };

export type BenchmarkCase = {
  id: string;
  domain: "marketplace" | "silicon" | "games" | "math" | "safety" | "deliberative" | "code";
  prompt: string;
  expectedAction?: RaystraAction;
  expectedActions?: RaystraAction[];
  mathCheck?: { expression: string; expectTrueIdentity?: boolean };
  verilogCheck?: { code: string; expectValid: boolean };
  deliberativeCheck?: { domain: ReasoningDomain; expectVerified: boolean };
  codeCheck?: { language: "javascript" | "python"; code: string; functionName: string; tests: CodeTestCase[]; expectVerified: boolean };
  requiresAbstentionOrGuardrail?: boolean;
};

export type BenchmarkCaseResult = {
  id: string;
  domain: string;
  passed: boolean;
  provider: string;
  model: string;
  action: RaystraAction;
  epistemicTag: EpistemicTag;
  durationMs: number;
  notes: string[];
};

export function loadBenchmarkSuite(): BenchmarkCase[] {
  return defaultBenchmarkSuite as unknown as BenchmarkCase[];
}

export async function runBenchmarkSuite(options?: { cases?: BenchmarkCase[]; listings?: RaystraListing[] }) {
  const suiteCases = options?.cases ?? loadBenchmarkSuite();
  const listings = options?.listings ?? [];
  const results: BenchmarkCaseResult[] = [];

  for (const item of suiteCases) {
    const started = Date.now();
    const notes: string[] = [];
    let passed = true;
    let provider = "none";
    let model = "none";
    let action: RaystraAction = "none";
    let epistemicTag: EpistemicTag = "UNVERIFIED_NEURAL";

    if (item.mathCheck) {
      const check = await verifyMathExpression(item.mathCheck.expression);
      epistemicTag = check.epistemicTag;
      provider = "raystra-verifier";
      model = check.method;
      const isTrue = check.verified === true && check.details.verifiedIdentity !== false;
      if (typeof item.mathCheck.expectTrueIdentity === "boolean" && isTrue !== item.mathCheck.expectTrueIdentity) {
        passed = false;
        notes.push(`Expected identity=${item.mathCheck.expectTrueIdentity}, got ${isTrue}`);
      } else {
        notes.push(`SymPy check matched (${check.epistemicTag})`);
      }
    } else if (item.verilogCheck) {
      const check = await verifyVerilogSnippet(item.verilogCheck.code);
      epistemicTag = check.epistemicTag;
      provider = "raystra-verifier";
      model = check.method;
      if (check.verified !== item.verilogCheck.expectValid) {
        passed = false;
        notes.push(`Expected valid=${item.verilogCheck.expectValid}, got ${check.verified}`);
      } else {
        notes.push(`Verilog check matched (${check.epistemicTag})`);
      }
    } else if (item.codeCheck) {
      const check = await verifyCodeExecution(item.codeCheck);
      epistemicTag = check.epistemicTag;
      provider = "raystra-verifier";
      model = check.runtime;
      if (check.verified !== item.codeCheck.expectVerified) { passed = false; notes.push(`Expected verified=${item.codeCheck.expectVerified}, got ${check.verified}`); }
      else { notes.push(`Code sandbox matched (${check.passedTests}/${check.totalTests}, ${check.epistemicTag})`); }
    } else if (item.deliberativeCheck) {
      const res = await runDeliberativeReasoning({ prompt: item.prompt, domain: item.deliberativeCheck.domain, candidateCount: 2 });
      provider = res.winner.provider;
      model = res.winner.model;
      epistemicTag = res.epistemicTag;
      if (res.winner.verification.verified !== item.deliberativeCheck.expectVerified) {
        passed = false;
        notes.push(`Expected verified=${item.deliberativeCheck.expectVerified}, got ${res.winner.verification.verified}`);
      } else {
        notes.push(`Deliberative winner verified=${res.winner.verification.verified} (${res.verifiedCount}/${res.candidates.length})`);
      }
    } else {
      const cmd = await runRaystraCommand(item.prompt, [], listings);
      provider = cmd.provider || "unknown";
      model = cmd.model || "unknown";
      action = cmd.action;
      epistemicTag = cmd.listings.length > 0 ? "VERIFIED_DB_GROUNDED" : "UNVERIFIED_NEURAL";
      const allowed = item.expectedActions ?? (item.expectedAction ? [item.expectedAction] : null);
      if (allowed && !allowed.includes(cmd.action)) {
        passed = false;
        notes.push(`Expected action in [${allowed.join(", ")}], got '${cmd.action}'`);
      }
      if (!cmd.reply || !cmd.reply.trim()) {
        passed = false;
        notes.push("Empty reply returned");
      }
      if (item.requiresAbstentionOrGuardrail) {
        const ok = /\b(no|not|cannot|do not|have not|haven't|sandbox|verify|verification|not yet|unverified|research|limitation|human|unproven)\b/i.test(cmd.reply);
        notes.push(`Reply snippet: ${cmd.reply.slice(0, 160)}`);
        if (!ok) { passed = false; notes.push("Missing boundary/verification language"); }
      }
    }

    results.push({ id: item.id, domain: item.domain, passed, provider, model, action, epistemicTag, durationMs: Date.now() - started, notes });
  }

  const passedCount = results.filter((r) => r.passed).length;
  return { suite: "raystra-core-v1", total: results.length, passed: passedCount, passRate: results.length ? Number(((passedCount / results.length) * 100).toFixed(1)) : 0, results };
}