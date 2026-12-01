"use client";

import { useState } from "react";
import Link from "next/link";

export default function RaystraResearchWorkbench() {
  const [tab, setTab] = useState<"reason" | "arxiv" | "memory" | "eval">("reason");
  const [prompt, setPrompt] = useState("Expand (2*x + 3)**2");
  const [domain, setDomain] = useState<"math" | "verilog" | "general">("math");
  const [reasonRes, setReasonRes] = useState<any>(null);
  const [reasonLoading, setReasonLoading] = useState(false);

  const [arxivQuery, setArxivQuery] = useState("neuro-symbolic theorem proving");
  const [saveArxiv, setSaveArxiv] = useState(true);
  const [arxivRes, setArxivRes] = useState<any>(null);
  const [arxivLoading, setArxivLoading] = useState(false);

  const [memQuery, setMemQuery] = useState("");
  const [memRes, setMemRes] = useState<any>(null);
  const [newTopic, setNewTopic] = useState("");
  const [newClaim, setNewClaim] = useState("");
  const [newStatus, setNewStatus] = useState("hypothesis");
  const [memLoading, setMemLoading] = useState(false);

  const [evalRes, setEvalRes] = useState<any>(null);
  const [evalLoading, setEvalLoading] = useState(false);

  async function runReasoner() {
    setReasonLoading(true);
    setReasonRes(null);
    try {
      const r = await fetch("/api/ai/reason", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, domain, candidateCount: 2 })
      });
      setReasonRes(await r.json());
    } finally { setReasonLoading(false); }
  }

  async function runArxiv() {
    setArxivLoading(true);
    setArxivRes(null);
    try {
      const r = await fetch("/api/ai/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: arxivQuery, maxResults: 5, saveToMemory: saveArxiv })
      });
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
      await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: "semantic", topic: newTopic, claim: newClaim,
          epistemic_status: newStatus, confidence: newStatus === "established_fact" ? 0.95 : 0.65
        })
      });
      setNewTopic(""); setNewClaim("");
      await loadMemory();
    } finally { setMemLoading(false); }
  }

  async function runEval() {
    setEvalLoading(true);
    setEvalRes(null);
    try {
      const r = await fetch("/api/ai/evaluate");
      setEvalRes(await r.json());
    } finally { setEvalLoading(false); }
  }

  const btnStyle = (active: boolean) => ({
    padding: "10px 16px", borderRadius: 8,
    border: active ? "1px solid #ef4444" : "1px solid #1e293b",
    background: active ? "linear-gradient(135deg, #1d4ed8, #dc2626)" : "#0f172a",
    color: "#f8fafc", fontWeight: 600, cursor: "pointer"
  });
  return (
    <main style={{ minHeight: "100vh", background: "#05070d", color: "#e2e8f0", padding: "28px 20px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 24, borderBottom: "1px solid #1e293b", paddingBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: "#f8fafc" }}>RAYSTRA-CORE Research Workbench</h1>
            <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 14 }}>
              Neuro-Symbolic Verification · Deliberative Reasoner · 4-Tier Memory · Evaluation Lab
            </p>
          </div>
          <Link href="/" style={{ color: "#60a5fa", textDecoration: "none", fontSize: 14, fontWeight: 600 }}>← Back to RAYSTRA Home</Link>
        </header>

        <nav style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 24 }}>
          <button style={btnStyle(tab === "reason")} onClick={() => setTab("reason")}>1. Deliberative Reasoner</button>
          <button style={btnStyle(tab === "arxiv")} onClick={() => setTab("arxiv")}>2. arXiv Literature</button>
          <button style={btnStyle(tab === "memory")} onClick={() => { setTab("memory"); void loadMemory(); }}>3. 4-Tier Memory</button>
          <button style={btnStyle(tab === "eval")} onClick={() => setTab("eval")}>4. Evaluation Lab</button>
        </nav>

        {tab === "reason" && (
          <section style={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Deliberative Multi-Path Reasoner (SymPy + RTL)</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
              <select value={domain} onChange={(e) => setDomain(e.target.value as any)} style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px" }}>
                <option value="math">Math (SymPy)</option>
                <option value="verilog">Verilog RTL</option>
                <option value="general">General</option>
              </select>
              <input value={prompt} onChange={(e) => setPrompt(e.target.value)} style={{ flex: 1, minWidth: 240, background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px" }} />
              <button onClick={runReasoner} disabled={reasonLoading} style={btnStyle(true)}>{reasonLoading ? "Verifying..." : "Run Core"}</button>
            </div>
            {reasonRes && (
              <div style={{ marginTop: 14, background: "#020617", border: "1px solid #1e293b", borderRadius: 8, padding: 14 }}>
                <div style={{ fontSize: 13, color: "#38bdf8", fontWeight: 700, marginBottom: 8 }}>
                  Tag: {reasonRes.epistemicTag} · Verified: {reasonRes.verifiedCount}/{reasonRes.candidates?.length ?? 0} · {reasonRes.winner?.provider}:{reasonRes.winner?.model}
                </div>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{reasonRes.winner?.answer}</p>
                {reasonRes.winner?.verifiableArtifact && (
                  <pre style={{ background: "#0f172a", padding: 12, borderRadius: 6, overflowX: "auto", fontSize: 13 }}>{reasonRes.winner.verifiableArtifact}</pre>
                )}
              </div>
            )}
          </section>
        )}

        {tab === "arxiv" && (
          <section style={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Scientific Literature Engine (arXiv)</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
              <input value={arxivQuery} onChange={(e) => setArxivQuery(e.target.value)} style={{ flex: 1, minWidth: 240, background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px" }} />
              <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={saveArxiv} onChange={(e) => setSaveArxiv(e.target.checked)} /> Save to Memory
              </label>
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
          <section style={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>4-Tier Memory Inspector</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
              <input placeholder="Search semantic memory..." value={memQuery} onChange={(e) => setMemQuery(e.target.value)} style={{ flex: 1, minWidth: 220, background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px" }} />
              <button onClick={loadMemory} disabled={memLoading} style={btnStyle(true)}>{memLoading ? "Loading..." : "Refresh"}</button>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              <input placeholder="Topic" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} style={{ width: 160, background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px" }} />
              <input placeholder="Claim or finding" value={newClaim} onChange={(e) => setNewClaim(e.target.value)} style={{ flex: 1, minWidth: 200, background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px" }} />
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px" }}>
                <option value="established_fact">established_fact</option>
                <option value="verified_symbolic">verified_symbolic</option>
                <option value="hypothesis">hypothesis</option>
                <option value="open_question">open_question</option>
              </select>
              <button onClick={addSemanticMemory} style={btnStyle(false)}>Store</button>
            </div>
            {memRes && (
              <div style={{ fontSize: 13 }}>
                <div style={{ color: "#38bdf8", marginBottom: 8 }}>Backend: {memRes.backend}</div>
                <pre style={{ background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", maxHeight: 360 }}>
                  {JSON.stringify({ semantic: memRes.semantic, episodic: memRes.episodic }, null, 2)}
                </pre>
              </div>
            )}
          </section>
        )}

        {tab === "eval" && (
          <section style={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Independent Evaluation Lab (raystra-core-v1)</h2>
            <button onClick={runEval} disabled={evalLoading} style={btnStyle(true)}>{evalLoading ? "Running..." : "Run Live Benchmark"}</button>
            {evalRes && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#4ade80", marginBottom: 10 }}>
                  Score: {evalRes.passed}/{evalRes.total} ({evalRes.passRate}%)
                </div>
                <pre style={{ background: "#020617", padding: 12, borderRadius: 8, overflowX: "auto", maxHeight: 400, fontSize: 12 }}>
                  {JSON.stringify(evalRes.results, null, 2)}
                </pre>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}