"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Cpu, Download, Sparkles, XCircle } from "lucide-react";
import {
  generateOpenLaneConfigJson,
  generateTinyTapeoutYaml,
  runFunctionalVerification,
  sanitizeModuleName,
  type SiliconConfig
} from "@/lib/raystra-silicon/verilog-gen";

type Props = {
  config: SiliconConfig;
  onApplyConfig: (next: SiliconConfig) => void;
};

const QUICK_PROMPTS = [
  "Low-power drone object detection vision NPU under 1W",
  "Tiny Tapeout $300 Sky130 open-source INT8 test chip",
  "High-throughput INT4 edge LLM inference accelerator tile",
  "FP16 robotics control co-processor for 28nm/4nm"
];

function triggerDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export default function SiliconArchitectPanel({ config, onApplyConfig }: Props) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    rationale: string;
    tradeOffs: string[];
    provider: string;
    model: string;
  } | null>(null);

  const report = useMemo(() => runFunctionalVerification(config), [config]);

  async function runArchitect(customPrompt?: string) {
    const q = (customPrompt ?? prompt).trim();
    if (!q || busy) return;
    setBusy(true);
    setError("");
    if (customPrompt) setPrompt(customPrompt);

    try {
      const res = await fetch("/api/silicon/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: q, currentConfig: config })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Architect request failed.");
      if (json.config) onApplyConfig(json.config);
      setResult({
        rationale: json.rationale || "Updated architecture parameters.",
        tradeOffs: Array.isArray(json.tradeOffs) ? json.tradeOffs : [],
        provider: json.provider || "local",
        model: json.model || "ppa"
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate architecture.");
    } finally {
      setBusy(false);
    }
  }

  const mod = sanitizeModuleName(config.coreName);

  return (
    <section
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: 14,
        marginBottom: 18
      }}
    >
      {/* AI Chip Architect Box */}
      <div className="av-sil-panel" style={{ gap: 12 }}>
        <div className="av-sil-panel-head" style={{ marginBottom: 0 }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 15 }}>
            <Sparkles size={15} color="#38bdf8" /> AI Chip Architect
          </h2>
          {result && (
            <span style={{ fontSize: 10.5, color: "#34d399", border: "1px solid rgba(52,211,153,0.35)", padding: "2px 8px", borderRadius: 20 }}>
              {result.provider}
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <input
            className="av-sil-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void runArchitect(); }}
            placeholder="Describe target chip (e.g., 1W drone vision NPU or INT4 LLM core)â€¦"
          />
          <button className="av-sil-btn primary" onClick={() => void runArchitect()} disabled={busy || !prompt.trim()}>
            <Cpu size={13} /> {busy ? "Designingâ€¦" : "Design"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              className="av-sil-btn"
              style={{ fontSize: 11, padding: "4px 8px" }}
              onClick={() => void runArchitect(qp)}
            >
              {qp}
            </button>
          ))}
        </div>

        {error && <p style={{ margin: 0, fontSize: 12, color: "#fca5a5" }}>{error}</p>}

        {result && (
          <div style={{ border: "1px solid rgba(56,189,248,0.28)", background: "rgba(56,189,248,0.06)", borderRadius: 10, padding: 12, fontSize: 12 }}>
            <p style={{ margin: "0 0 8px", color: "#e2e8f0", lineHeight: 1.5 }}>{result.rationale}</p>
            {result.tradeOffs.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 16, color: "#94a3b8", lineHeight: 1.55 }}>
                {result.tradeOffs.map((t) => <li key={t}>{t}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Live Functional Verification & ASIC Manifest Exports */}
      <div className="av-sil-panel" style={{ gap: 10 }}>
        <div className="av-sil-panel-head" style={{ marginBottom: 0 }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 15 }}>
            <CheckCircle2 size={15} color="#34d399" /> RTL Verification &amp; ASIC Bundle
          </h2>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: report.passedCount === report.totalCount ? "#34d399" : "#fbbf24"
            }}
          >
            {report.passedCount}/{report.totalCount} PASS Â· T={report.clockPeriodNs} ns
          </span>
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          {report.checks.map((chk) => (
            <div
              key={chk.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                padding: "6px 10px",
                borderRadius: 8,
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.07)",
                fontSize: 11.5
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#e2e8f0" }}>
                {chk.passed ? <CheckCircle2 size={13} color="#34d399" /> : <XCircle size={13} color="#fb7185" />}
                {chk.name}
              </span>
              <code style={{ color: "#94a3b8", fontSize: 11 }}>{chk.actual}</code>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
          <button
            className="av-sil-btn"
            onClick={() => triggerDownload(`${mod}_openlane_config.json`, generateOpenLaneConfigJson(config))}
          >
            <Download size={12} /> OpenLane config.json
          </button>
          <button
            className="av-sil-btn"
            onClick={() => triggerDownload(`${mod}_tinytapeout_info.yaml`, generateTinyTapeoutYaml(config))}
          >
            <Download size={12} /> Tiny Tapeout info.yaml
          </button>
        </div>
      </div>
    </section>
  );
}