"use client";
import { RaystraFooter } from "@/components/RaystraShell";

import { useState } from "react";
import Link from "next/link";
import RaystraVisualShowcase from "@/components/RaystraVisualShowcase";

type TabId = "orchestrate" | "reason" | "code" | "arxiv" | "memory" | "dataset" | "eval";

export default function RaystraResearchWorkbench() {
  const [tab, setTab] = useState<TabId>("orchestrate");

  // 1. Orchestrator
  const [goal, setGoal] = useState("Design and verify a minimal Verilog module named mac_unit with clk, a, b, and acc");
  const [orchSave, setOrchSave] = useState(true);
  const [orchRes, setOrchRes] = useState<any>(null);
  const [orchLoading, setOrchLoading] = useState(false);

  // 2. Deliberative Reasoner
  const [prompt, setPrompt] = useState("Expand (2*x + 3)**2");
  const [domain, setDomain] = useState<"math" | "verilog" | "general">("math");
  const [reasonRes, setReasonRes] = useState<any>(null);
  const [reasonLoading, setReasonLoading] = useState(false);

  // 3. Code Sandbox
  const [codeLang, setCodeLang] = useState<"javascript" | "python">("javascript");
  const [fnName, setFnName] = useState("fib");
  const [codeSnippet, setCodeSnippet] = useState("function fib(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) { [a, b] = [b, a + b]; }\n  return a;\n}");
  const [testsJson, setTestsJson] = useState('[{"args":[0],"expected":0},{"args":[7],"expected":13}]');
  const [codeRes, setCodeRes] = useState<any>(null);
  const [codeLoading, setCodeLoading] = useState(false);

  // 4. arXiv
  const [arxivQuery, setArxivQuery] = useState("neuro-symbolic theorem proving");
  const [saveArxiv, setSaveArxiv] = useState(true);
  const [arxivRes, setArxivRes] = useState<any>(null);
  const [arxivLoading, setArxivLoading] = useState(false);

  // 5. Memory
  const [memQuery, setMemQuery] = useState("");
  const [memRes, setMemRes] = useState<any>(null);
  const [newTopic, setNewTopic] = useState("");
  const [newClaim, setNewClaim] = useState("");
  const [newStatus, setNewStatus] = useState("hypothesis");
  const [memLoading, setMemLoading] = useState(false);

  // 6. Dataset & 7. Eval
  const [datasetRes, setDatasetRes] = useState<any>(null);
  const [evalRes, setEvalRes] = useState<any>(null);
  const [evalLoading, setEvalLoading] = useState(false);

  async function runOrchestrator() {
    setOrchLoading(true); setOrchRes(null);
    try {
      const r = await fetch("/api/ai/orchestrate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ goal, saveToMemory: orchSave }) });
      setOrchRes(await r.json());
    } finally { setOrchLoading(false); }
  }

  async function runReasoner() {
    setReasonLoading(true); setReasonRes(null);
    try {
      const r = await fetch("/api/ai/reason", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, domain, candidateCount: 2 }) });
      setReasonRes(await r.json());
    } finally { setReasonLoading(false); }
  }

  async function runCodeSandbox() {
    setCodeLoading(true); setCodeRes(null);
    try {
      const tests = JSON.parse(testsJson);
      const r = await fetch("/api/ai/verify-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: codeLang, code: codeSnippet, functionName: fnName, tests }) });
      setCodeRes(await r.json());
    } catch (e: any) {
      setCodeRes({ error: e?.message || "Invalid JSON test array" });
    } finally { setCodeLoading(false); }
  }

  async function runArxiv() {
    setArxivLoading(true); setArxivRes(null);
    try {
      const r = await fetch("/api/ai/research", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: arxivQuery, maxResults: 5, saveToMemory: saveArxiv }) });
      setArxivRes(await r.json());
    } finally { setArxivLoading(false); }
  }

  async function loadMemory() {
    setMemLoading(true);
    try {
      const r = await fetch(`/api/ai/memory?q=${encodeURIComponent(memQuery)}`);
      setMemRes(await r.json());
    } finally { setMemLoading(false); }
  }

  async function addSemanticMemory() {
    if (!newTopic.trim() || !newClaim.trim()) return;
    setMemLoading(true);
    try {
      await fetch("/api/ai/memory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tier: "semantic", topic: newTopic, claim: newClaim, epistemic_status: newStatus, confidence: newStatus === "established_fact" ? 0.95 : 0.65 }) });
      setNewTopic(""); setNewClaim("");
      await loadMemory();
    } finally { setMemLoading(false); }
  }

  async function loadDataset() {
    const r = await fetch("/api/ai/dataset");
    setDatasetRes(await r.json());
  }

  async function runEval() {
    setEvalLoading(true); setEvalRes(null);
    try {
      const r = await fetch("/api/ai/evaluate");
      setEvalRes(await r.json());
    } finally { setEvalLoading(false); }
  }

  const btnStyle = (active: boolean) => ({
    padding: "9px 14px", borderRadius: 8, fontSize: 13,
    border: active ? "1px solid #ef4444" : "1px solid #1e293b",
    background: active ? "linear-gradient(135deg, #1d4ed8, #dc2626)" : "#0f172a",
    color: "#f8fafc", fontWeight: 600, cursor: "pointer"
  });
  const card = { background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, padding: 20 };
  const inp = { background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px" };

  return (
    <main style={{ minHeight: "100vh", background: "#05070d", color: "#e2e8f0", padding: "28px 20px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 22, borderBottom: "1px solid #1e293b", paddingBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: "#f8fafc" }}>RAYSTRA-CORE Research Workbench</h1>
            <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 13 }}>
              Multi-Agent Orchestrator · SymPy & RTL Verifier · Sandboxed Code Execution · 4-Tier Memory · RLVR Training · 15-Case Eval Lab
            </p>
          </div>
          <Link href="/" style={{ color: "#60a5fa", textDecoration: "none", fontSize: 14, fontWeight: 600 }}>← Back to Home</Link>
        </header>

        <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 22 }}>
          <button style={btnStyle(tab === "orchestrate")} onClick={() => setTab("orchestrate")}>1. Multi-Agent Orchestrator</button>
          <button style={btnStyle(tab === "reason")} onClick={() => setTab("reason")}>2. Deliberative Reasoner</button>
          <button style={btnStyle(tab === "code")} onClick={() => setTab("code")}>3. Code Sandbox</button>
          <button style={btnStyle(tab === "arxiv")} onClick={() => setTab("arxiv")}>4. arXiv Literature</button>
          <button style={btnStyle(tab === "memory")} onClick={() => { setTab("memory"); void loadMemory(); }}>5. 4-Tier Memory</button>
          <button style={btnStyle(tab === "dataset")} onClick={() => { setTab("dataset"); void loadDataset(); }}>6. RLVR & Training</button>
          <button style={btnStyle(tab === "eval")} onClick={() => setTab("eval")}>7. Evaluation Lab</button>
        </nav>

        {tab === "orchestrate" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Autonomous Multi-Agent Research Orchestrator</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
              <input value={goal} onChange={(e) => setGoal(e.target.value)} style={{ ...inp, flex: 1, minWidth: 260 }} />
              <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={orchSave} onChange={(e) => setOrchSave(e.target.checked)} /> Archive to Memory
              </label>
              <button onClick={runOrchestrator} disabled={orchLoading} style={btnStyle(true)}>{orchLoading ? "Orchestrating..." : "Run 4-Agent Pipeline"}</button>
            </div>
            {orchRes && (
              <div style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: 8, padding: 14 }}>
                <div style={{ fontSize: 13, color: "#38bdf8", fontWeight: 700, marginBottom: 8 }}>
                  Epistemic Tag: {orchRes.epistemicTag} · Domain: {orchRes.domain} · {orchRes.totalDurationMs}ms
                </div>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{orchRes.finalBrief}</p>
                {orchRes.verifiableArtifact && <pre style={{ background: "#0f172a", padding: 12, borderRadius: 6, overflowX: "auto", fontSize: 13 }}>{orchRes.verifiableArtifact}</pre>}
                <pre style={{ background: "#0f172a", padding: 10, borderRadius: 6, overflowX: "auto", fontSize: 12, color: "#94a3b8" }}>{JSON.stringify({ trace: orchRes.trace, criticFlags: orchRes.criticFlags }, null, 2)}</pre>
              </div>
            )}
          </section>
        )}

        {tab === "reason" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Deliberative Multi-Path Reasoner (SymPy + RTL)</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
              <select value={domain} onChange={(e) => setDomain(e.target.value as any)} style={inp}>
                <option value="math">Math (SymPy)</option>
                <option value="verilog">Verilog RTL</option>
                <option value="general">General</option>
              </select>
              <input value={prompt} onChange={(e) => setPrompt(e.target.value)} style={{ ...inp, flex: 1, minWidth: 240 }} />
              <button onClick={runReasoner} disabled={reasonLoading} style={btnStyle(true)}>{reasonLoading ? "Verifying..." : "Run Core"}</button>
            </div>
            {reasonRes && (
              <div style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: 8, padding: 14 }}>
                <div style={{ fontSize: 13, color: "#38bdf8", fontWeight: 700, marginBottom: 8 }}>
                  Tag: {reasonRes.epistemicTag} · Verified: {reasonRes.verifiedCount}/{reasonRes.candidates?.length ?? 0} · {reasonRes.winner?.provider}:{reasonRes.winner?.model}
                </div>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{reasonRes.winner?.answer}</p>
                {reasonRes.winner?.verifiableArtifact && <pre style={{ background: "#0f172a", padding: 12, borderRadius: 6, overflowX: "auto", fontSize: 13 }}>{reasonRes.winner.verifiableArtifact}</pre>}
              </div>
            )}
          </section>
        )}

        {tab === "code" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Sandboxed Code & Unit-Test Verifier</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
              <select value={codeLang} onChange={(e) => setCodeLang(e.target.value as any)} style={inp}>
                <option value="javascript">JavaScript (Node VM)</option>
                <option value="python">Python (AST Sandbox)</option>
              </select>
              <input placeholder="Function name" value={fnName} onChange={(e) => setFnName(e.target.value)} style={{ ...inp, width: 180 }} />
              <input placeholder='Tests JSON e.g. [{"args":[7],"expected":13}]' value={testsJson} onChange={(e) => setTestsJson(e.target.value)} style={{ ...inp, flex: 1, minWidth: 240 }} />
              <button onClick={runCodeSandbox} disabled={codeLoading} style={btnStyle(true)}>{codeLoading ? "Executing..." : "Verify Code"}</button>
            </div>
            <textarea rows={6} value={codeSnippet} onChange={(e) => setCodeSnippet(e.target.value)} style={{ ...inp, width: "100%", fontFamily: "monospace", fontSize: 13 }} />
            {codeRes && <pre style={{ marginTop: 12, background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", fontSize: 12 }}>{JSON.stringify(codeRes, null, 2)}</pre>}
          </section>
        )}

        {tab === "arxiv" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Scientific Literature Engine (arXiv)</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
              <input value={arxivQuery} onChange={(e) => setArxivQuery(e.target.value)} style={{ ...inp, flex: 1, minWidth: 240 }} />
              <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={saveArxiv} onChange={(e) => setSaveArxiv(e.target.checked)} /> Save to Memory</label>
              <button onClick={runArxiv} disabled={arxivLoading} style={btnStyle(true)}>{arxivLoading ? "Searching..." : "Search arXiv"}</button>
            </div>
            {arxivRes?.papers && (
              <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                <div style={{ fontSize: 13, color: "#94a3b8" }}>{arxivRes.epistemicNote} (Saved: {arxivRes.savedToMemoryCount})</div>
                {arxivRes.papers.map((p: any) => (
                  <article key={p.id} style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: 8, padding: 14 }}>
                    <a href={p.url} target="_blank" rel="noreferrer" style={{ color: "#60a5fa", fontWeight: 700, textDecoration: "none" }}>{p.title}</a>
                    <div style={{ fontSize: 12, color: "#94a3b8", margin: "4px 0 8px" }}>{p.published?.slice(0, 10)} · {(p.authors || []).join(", ")}</div>
                    <p style={{ margin: 0, fontSize: 13, color: "#cbd5e1", lineHeight: 1.45 }}>{p.summary}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "memory" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>4-Tier Memory Inspector</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
              <input placeholder="Search semantic memory..." value={memQuery} onChange={(e) => setMemQuery(e.target.value)} style={{ ...inp, flex: 1, minWidth: 220 }} />
              <button onClick={loadMemory} disabled={memLoading} style={btnStyle(true)}>{memLoading ? "Loading..." : "Refresh"}</button>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
              <input placeholder="Topic" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} style={{ ...inp, width: 160 }} />
              <input placeholder="Claim or finding" value={newClaim} onChange={(e) => setNewClaim(e.target.value)} style={{ ...inp, flex: 1, minWidth: 200 }} />
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={inp}>
                <option value="established_fact">established_fact</option>
                <option value="verified_symbolic">verified_symbolic</option>
                <option value="hypothesis">hypothesis</option>
                <option value="open_question">open_question</option>
              </select>
              <button onClick={addSemanticMemory} style={btnStyle(false)}>Store</button>
            </div>
            {memRes && <pre style={{ background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", maxHeight: 360, fontSize: 12 }}>{JSON.stringify(memRes, null, 2)}</pre>}
          </section>
        )}

        {tab === "dataset" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>RLVR Verified Dataset & Model Training Kit</h2>
            <p style={{ fontSize: 13, color: "#94a3b8" }}>CLI: <code>npm run dataset:rlvr</code> → <code>python training/train_raystra_lora.py</code> → <code>python training/train_raystra_dpo.py</code> → <code>ollama create raystra-core:v1 -f training/Modelfile.raystra</code></p>
            {datasetRes && <pre style={{ background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", maxHeight: 380, fontSize: 12 }}>{JSON.stringify(datasetRes, null, 2)}</pre>}
          </section>
        )}

        {tab === "eval" && (
          <section style={card}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Independent Evaluation Lab (raystra-core-v1 — 15 Cases)</h2>
            <button onClick={runEval} disabled={evalLoading} style={btnStyle(true)}>{evalLoading ? "Running 15-case suite..." : "Run Live Benchmark"}</button>
            {evalRes && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#4ade80", marginBottom: 10 }}>Score: {evalRes.passed}/{evalRes.total} ({evalRes.passRate}%)</div>
                <pre style={{ background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", maxHeight: 400, fontSize: 12 }}>{JSON.stringify(evalRes.results, null, 2)}</pre>
              </div>
            )}
          </section>
        )}
      </div>
          <RaystraVisualShowcase compact />
      <RaystraFooter />
    </main>
  );
}