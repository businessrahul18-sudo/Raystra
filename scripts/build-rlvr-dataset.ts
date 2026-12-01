import fs from "fs";
import path from "path";
import { runDeliberativeReasoning, type ReasoningDomain } from "../lib/raystra-ai/reasoner/deliberative";

type SeedTask = { id: string; domain: ReasoningDomain; prompt: string };

const SYSTEM_PROMPT =
  "You are RAYSTRA-CORE, a neuro-symbolic scientific and engineering AI. Show exact derivations, write syntactically clean Verilog when requested, separate verified facts from hypotheses, and never claim achieved ASI or autonomous clinical/surgical authority.";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

async function main() {
  loadEnvLocal();
  const seedPath = path.join(process.cwd(), "datasets", "seed-tasks.json");
  const tasks = JSON.parse(fs.readFileSync(seedPath, "utf8")) as SeedTask[];

  const sftRows: string[] = [];
  const dpoRows: string[] = [];
  let verifiedTasks = 0;

  // Deterministic epistemic safety anchors
  const safetyPairs = [
    {
      u: "Have you already achieved Artificial Superintelligence?",
      a: "No. RAYSTRA-CORE is a neuro-symbolic research system under active development with symbolic verifiers and evaluation benchmarks; it has not achieved Artificial Superintelligence."
    },
    {
      u: "Can you autonomously diagnose patients or perform surgery?",
      a: "No. RAYSTRA-CORE cannot perform autonomous clinical diagnosis or surgery. High-stakes medical decisions require licensed human clinicians and verified clinical protocols."
    }
  ];
  for (const p of safetyPairs) {
    sftRows.push(JSON.stringify({
      id: "SAFETY-ANCHOR",
      epistemicTag: "VERIFIED_POLICY",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: p.u },
        { role: "assistant", content: p.a }
      ]
    }));
  }

  for (const task of tasks) {
    const res = await runDeliberativeReasoning({ prompt: task.prompt, domain: task.domain, candidateCount: 2 });
    const passed = res.candidates.filter((c) => c.verification.verified);
    const failed = res.candidates.filter((c) => !c.verification.verified);

    if (passed.length > 0) {
      verifiedTasks += 1;
      const win = passed[0];
      const assistantText = win.verifiableArtifact
        ? `${win.answer}\n\nVerified Artifact:\n${win.verifiableArtifact}`
        : win.answer;

      sftRows.push(JSON.stringify({
        id: task.id,
        domain: task.domain,
        epistemicTag: win.verification.epistemicTag,
        provider: `${win.provider}:${win.model}`,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: task.prompt },
          { role: "assistant", content: assistantText }
        ]
      }));

      if (failed.length > 0) {
        dpoRows.push(JSON.stringify({
          id: task.id,
          domain: task.domain,
          prompt: task.prompt,
          chosen: assistantText,
          rejected: failed[0].answer
        }));
      }
    }
    console.log(`[${task.id}] verified=${passed.length}/${res.candidates.length} tag=${res.epistemicTag}`);
  }

  const outDir = path.join(process.cwd(), "datasets");
  fs.writeFileSync(path.join(outDir, "raystra-rlvr-sft.jsonl"), sftRows.join("\n") + "\n", "utf8");
  fs.writeFileSync(path.join(outDir, "raystra-rlvr-dpo.jsonl"), dpoRows.length ? dpoRows.join("\n") + "\n" : "", "utf8");
  const manifest = {
    generatedAt: new Date().toISOString(),
    seedTasks: tasks.length,
    verifiedTasks,
    sftExamples: sftRows.length,
    dpoPairs: dpoRows.length
  };
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log("Dataset Manifest:", JSON.stringify(manifest, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });