"use client";

import Link from "next/link";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import { RaystraFooter } from "@/components/RaystraShell";
import "@/app/raystra-redesign.css";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Compass,
  Copy,
  Cpu,
  Download,
  FileCode2,
  Gauge,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  StepForward,
  Terminal,
  Zap
} from "lucide-react";
import {
  estimateSiliconMetrics,
  generateMacPeVerilog,
  generateSystolicCoreVerilog,
  generateOpenLaneConfigJson,
  generateTestbenchVerilog,
  generateTinyTapeoutYaml,
  getNodeSpecs,
  sanitizeModuleName,
  type SiliconConfig,
  type SiliconPrecision,
  type SiliconProcessNode
} from "../lib/raystra-silicon/verilog-gen";
import SiliconArchitectPanel from "./SiliconArchitectPanel";
import SiliconHologramViewport from "./SiliconHologramViewport";
import "../app/silicon/silicon.css";

const PRESETS: Array<{ label: string; config: SiliconConfig }> = [
  {
    label: "Tiny Tapeout 130nm ($300 Prototype)",
    config: {
      coreName: "raystra_tt_npu",
      precision: "INT8",
      arraySize: 4,
      clockMhz: 50,
      sramKb: 16,
      processNode: "sky130",
      enableRelu: true
    }
  },
  {
    label: "Laptop Edge AI NPU (28nm)",
    config: {
      coreName: "raystra_edge_npu",
      precision: "INT8",
      arraySize: 16,
      clockMhz: 750,
      sramKb: 1024,
      processNode: "n28",
      enableRelu: true
    }
  },
  {
    label: "PC Neural GPU Core (4nm Target)",
    config: {
      coreName: "raystra_tensor_gpu",
      precision: "FP8",
      arraySize: 32,
      clockMhz: 1850,
      sramKb: 8192,
      processNode: "n4",
      enableRelu: true
    }
  },
  {
    label: "AI Inference Accelerator (INT4)",
    config: {
      coreName: "raystra_infer_x1",
      precision: "INT4",
      arraySize: 64,
      clockMhz: 1600,
      sramKb: 16384,
      processNode: "n4",
      enableRelu: true
    }
  }
];

const WEIGHTS_4X4 = [
  [2, -1, 3, 1],
  [1, 2, -2, 3],
  [-1, 3, 1, 2],
  [2, 1, 2, -1]
];

export default function RaystraSiliconLab() {
  const [config, setConfig] = useState<SiliconConfig>(PRESETS[0].config);
  const [tab, setTab] = useState<"simulator" | "verilog" | "roadmap">("simulator");
  const [rtlFile, setRtlFile] = useState<"pe" | "core" | "tb" | "openlane" | "tinytapeout">("core");
  const [copied, setCopied] = useState(false);

  // Interactive 4x4 Systolic Array Neuron Simulation State
  const [inputs, setInputs] = useState<number[]>([3, 2, 4, 1]);
  const [bias, setBias] = useState<number>(1);
  const [cycle, setCycle] = useState<number>(0);
  const [autoRun, setAutoRun] = useState<boolean>(false);

  const metrics = useMemo(() => estimateSiliconMetrics(config), [config]);
  const nodeSpec = useMemo(() => getNodeSpecs(config.processNode), [config.processNode]);

  const verilogFiles = useMemo(
    () => ({
      pe: { filename: `${sanitizeModuleName(config.coreName)}_pe.v`, code: generateMacPeVerilog(config) },
      core: { filename: `${sanitizeModuleName(config.coreName)}_systolic.v`, code: generateSystolicCoreVerilog(config) },
      tb: { filename: `tb_${sanitizeModuleName(config.coreName)}.v`, code: generateTestbenchVerilog(config) },
      openlane: { filename: "config.json (OpenLane)", code: generateOpenLaneConfigJson(config) },
      tinytapeout: { filename: "info.yaml (Tiny Tapeout)", code: generateTinyTapeoutYaml(config) }
    }),
    [config]
  );

  useEffect(() => {
    if (!autoRun) return;
    const timer = window.setInterval(() => {
      setCycle((c) => {
        if (c >= 7) {
          setAutoRun(false);
          return 7;
        }
        return c + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [autoRun]);

  // Compute partial sums in the 4x4 systolic array at the current clock cycle
  const simGrid = useMemo(() => {
    const cells: Array<Array<{ active: boolean; done: boolean; product: number; acc: number }>> = [];
    for (let r = 0; r < 4; r++) {
      const row = [];
      for (let c = 0; c < 4; c++) {
        const triggerCycle = r + c + 1;
        const active = cycle === triggerCycle;
        const done = cycle > triggerCycle;
        const product = inputs[r] * WEIGHTS_4X4[r][c];
        let acc = bias;
        for (let k = 0; k <= r; k++) {
          if (cycle >= k + c + 1) acc += inputs[k] * WEIGHTS_4X4[k][c];
        }
        row.push({ active, done, product, acc });
      }
      cells.push(row);
    }

    const outputs = [0, 1, 2, 3].map((c) => {
      const raw = cells[3][c].acc;
      const ready = cycle >= 4 + c;
      const finalVal = config.enableRelu ? Math.max(0, raw) : raw;
      return { raw, finalVal, ready };
    });

    return { cells, outputs };
  }, [inputs, bias, cycle, config.enableRelu]);

  const activeFile = verilogFiles[rtlFile];

  const copyVerilog = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // fallback ignored
    }
  };

  const downloadVerilog = (filename: string, code: string) => {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  const downloadAllBundle = () => {
    const combined = [
      verilogFiles.pe.code,
      "\n",
      verilogFiles.core.code,
      "\n",
      verilogFiles.tb.code
    ].join("\n");
    downloadVerilog(`${sanitizeModuleName(config.coreName)}_complete_rtl.v`, combined);
  };

  return (
    <main className="av-silicon">
      <header className="av-sil-nav">
        <Link href="/" className="av-sil-brand rs-logo-wrap" aria-label="RAYSTRA home">
          <RaystraLogo size={34} subtitle="SILICON R&D LAB" />
        </Link>
        <nav className="av-sil-links">
          <Link href="/">Company</Link>
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/games-studio">Games Studio</Link>
          <Link href="/play">Game Center</Link>
          <Link href="/silicon" className="active">Silicon Lab</Link>
        </nav>
        <div className="rs-sil-actions">
          <button className="av-sil-btn primary" onClick={downloadAllBundle}>
            <Download size={14} /> Export Verilog RTL (.v)
          </button>
          <RaystraAccountMenu />
        </div>
      </header>

      <div className="av-sil-wrap">
        <section className="av-sil-hero">
          <div>
            <span className="av-sil-kicker"><Cpu size={13} /> Fabless AI Chip Architecture · ₹0 Online Start</span>
            <h1>Design AI Silicon Before Touching a Foundry.</h1>
            <p>
              Configure a weight-stationary Systolic Array AI accelerator, step real neuron matrix math cycle-by-cycle, estimate performance/power across process nodes, and export synthesizable Verilog-2001 RTL for free simulation.
            </p>
          </div>
          <div className="av-sil-presets">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                className={`av-sil-btn ${config.coreName === p.config.coreName ? "active" : ""}`}
                onClick={() => setConfig(p.config)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

                <SiliconHologramViewport
          coreName={config.coreName}
          processNode={config.processNode}
          precision={config.precision}
          arraySize={config.arraySize}
          clockMhz={config.clockMhz}
          sramKb={config.sramKb}
        />
<SiliconArchitectPanel config={config} onApplyConfig={(next) => setConfig(next)} />

        {/* Architecture KPI Estimates */}
        <section className="av-sil-kpis" aria-label="Estimated hardware metrics">
          <div className="av-sil-kpi">
            <span><Gauge size={13} color="#38bdf8" /> Peak AI Throughput</span>
            <strong>{metrics.peakTops >= 1 ? `${metrics.peakTops.toFixed(2)} TOPS` : `${metrics.peakGops.toFixed(1)} GOPS`}</strong>
            <small>{metrics.totalMacs.toLocaleString()} MACs @ {config.clockMhz} MHz ({config.precision})</small>
          </div>
          <div className="av-sil-kpi">
            <span><Zap size={13} color="#fbbf24" /> Est. Active Power</span>
            <strong>{metrics.estPowerWatts.toFixed(2)} W</strong>
            <small>{metrics.topsPerWatt >= 0.1 ? `${metrics.topsPerWatt.toFixed(2)} TOPS/W` : `${(metrics.peakGops / metrics.estPowerWatts).toFixed(1)} GOPS/W`}</small>
          </div>
          <div className="av-sil-kpi">
            <span><Layers size={13} color="#818cf8" /> Est. Silicon Area</span>
            <strong>{metrics.estDieAreaMm2.toFixed(2)} mm²</strong>
            <small>~{metrics.estTransistorsMillions.toFixed(2)}M transistors (+{config.sramKb} KB SRAM)</small>
          </div>
          <div className="av-sil-kpi">
            <span><Cpu size={13} color="#34d399" /> Edge Bandwidth</span>
            <strong>{metrics.bandwidthGbPerSec.toFixed(1)} GB/s</strong>
            <small>Internal activation + weight feed</small>
          </div>
          <div className="av-sil-kpi">
            <span><Compass size={13} color="#38bdf8" /> Prototype Path</span>
            <strong style={{ fontSize: 15, lineHeight: 1.3 }}>{metrics.estPrototypeCost}</strong>
            <small>{metrics.fabStageLabel}</small>
          </div>
        </section>

        <div className="av-sil-main">
          {/* Left Parameter Configurator */}
          <aside className="av-sil-panel">
            <div className="av-sil-panel-head">
              <h2><Sliders size={15} color="#38bdf8" /> Core Parameters</h2>
            </div>

            <label className="av-sil-field">
              <span>RTL Module Name</span>
              <input
                className="av-sil-input"
                value={config.coreName}
                onChange={(e) => setConfig({ ...config, coreName: e.target.value })}
              />
            </label>

            <div className="av-sil-field">
              <span>Data Precision (Quantization)</span>
              <div className="av-sil-pills">
                {(["INT4", "INT8", "FP8", "FP16"] as SiliconPrecision[]).map((prec) => (
                  <button
                    key={prec}
                    className={`av-sil-pill ${config.precision === prec ? "active" : ""}`}
                    onClick={() => setConfig({ ...config, precision: prec })}
                  >
                    {prec}
                  </button>
                ))}
              </div>
            </div>

            <label className="av-sil-field">
              <span>Systolic MAC Array Size <b>{config.arraySize}×{config.arraySize} ({config.arraySize * config.arraySize} PEs)</b></span>
              <select
                className="av-sil-select"
                value={config.arraySize}
                onChange={(e) => setConfig({ ...config, arraySize: Number(e.target.value) as SiliconConfig["arraySize"] })}
              >
                <option value={2}>2 × 2 (4 MACs · Learning)</option>
                <option value={4}>4 × 4 (16 MACs · Tiny Tapeout)</option>
                <option value={8}>8 × 8 (64 MACs · Edge MCU)</option>
                <option value={16}>16 × 16 (256 MACs · Laptop NPU)</option>
                <option value={32}>32 × 32 (1,024 MACs · GPU Tensor Block)</option>
                <option value={64}>64 × 64 (4,096 MACs · AI Server Tile)</option>
              </select>
            </label>

            <label className="av-sil-field">
              <span>Foundry Process Node</span>
              <select
                className="av-sil-select"
                value={config.processNode}
                onChange={(e) => {
                  const nextNode = e.target.value as SiliconProcessNode;
                  const maxClk = getNodeSpecs(nextNode).maxClockMhz;
                  setConfig({ ...config, processNode: nextNode, clockMhz: Math.min(config.clockMhz, maxClk) });
                }}
              >
                <option value="sky130">SkyWater 130nm (Open-Source / Tiny Tapeout)</option>
                <option value="gf180">GlobalFoundries 180nm (Open-Source)</option>
                <option value="n28">28nm Commercial Foundry MPW</option>
                <option value="n4">4nm Advanced EUV Target</option>
              </select>
            </label>

            <label className="av-sil-field">
              <span>Clock Frequency <b>{config.clockMhz} MHz</b></span>
              <input
                type="range"
                min={25}
                max={nodeSpec.maxClockMhz}
                step={25}
                value={config.clockMhz}
                onChange={(e) => setConfig({ ...config, clockMhz: Number(e.target.value) })}
              />
            </label>

            <label className="av-sil-field">
              <span>On-Chip Weight/Activation SRAM <b>{config.sramKb >= 1024 ? `${(config.sramKb / 1024).toFixed(1)} MB` : `${config.sramKb} KB`}</b></span>
              <select
                className="av-sil-select"
                value={config.sramKb}
                onChange={(e) => setConfig({ ...config, sramKb: Number(e.target.value) })}
              >
                <option value={16}>16 KB (Tiny Tapeout Prototype)</option>
                <option value={128}>128 KB (Micro Edge AI)</option>
                <option value={1024}>1 MB (Laptop NPU Tile)</option>
                <option value={8192}>8 MB (Workstation / GPU Core)</option>
                <option value={16384}>16 MB (Datacenter Inference Tile)</option>
              </select>
            </label>

            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5, padding: "8px 10px", borderRadius: 8, background: "var(--bg-card)", border: "1px solid var(--border)", cursor: "pointer" }}>
              <span>Hardware ReLU Activation Unit</span>
              <input
                type="checkbox"
                checked={config.enableRelu}
                onChange={(e) => setConfig({ ...config, enableRelu: e.target.checked })}
              />
            </label>

            <p style={{ margin: 0, fontSize: 11.5, color: "var(--dim)", lineHeight: 1.5 }}>
              Metrics above are first-order architectural estimates for planning. Final timing, power, and silicon area require synthesis in OpenLane or commercial EDA tools.
            </p>
          </aside>

          {/* Right Interactive Workspace */}
          <section className="av-sil-panel">
            <div className="av-sil-tabs">
              <button className={`av-sil-btn ${tab === "simulator" ? "active" : ""}`} onClick={() => setTab("simulator")}>
                <Cpu size={14} /> Live Neuron Systolic Simulator
              </button>
              <button className={`av-sil-btn ${tab === "verilog" ? "active" : ""}`} onClick={() => setTab("verilog")}>
                <FileCode2 size={14} /> Verilog-2001 RTL Blueprint
              </button>
              <button className={`av-sil-btn ${tab === "roadmap" ? "active" : ""}`} onClick={() => setTab("roadmap")}>
                <Terminal size={14} /> ₹0-to-Foundry Launch Guide
              </button>
            </div>

            {tab === "simulator" && (
              <>
                <div className="av-sil-panel-head">
                  <div>
                    <h2 style={{ marginBottom: 4 }}>4×4 Weight-Stationary Systolic Pulse Simulator</h2>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>
                      Watch inputs flow horizontally and partial neuron sums accumulate vertically each clock cycle: Output = {config.enableRelu ? "ReLU(" : ""}Σ(x · w) + bias{config.enableRelu ? ")" : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button className="av-sil-btn primary" onClick={() => setAutoRun((r) => !r)}>
                      {autoRun ? <Pause size={13} /> : <Play size={13} />} {autoRun ? "Pause" : "Pulse"}
                    </button>
                    <button className="av-sil-btn" onClick={() => setCycle((c) => (c >= 7 ? 0 : c + 1))}>
                      <StepForward size={13} /> Step (Cycle {cycle}/7)
                    </button>
                    <button className="av-sil-btn" onClick={() => { setAutoRun(false); setCycle(0); }}>
                      <RotateCcw size={13} /> Reset
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12, color: "var(--muted)" }}>
                  <span>Neuron Bias (b):</span>
                  <input
                    className="av-sil-input"
                    style={{ width: 72, padding: "4px 8px" }}
                    type="number"
                    value={bias}
                    onChange={(e) => setBias(Number(e.target.value) || 0)}
                  />
                  <span>Clock Cycle: <strong style={{ color: "var(--cyan)" }}>T = {cycle}</strong></span>
                </div>

                <div className="av-sys-grid-wrap">
                  <div className="av-sys-inputs">
                    {inputs.map((val, r) => (
                      <div key={`in-${r}`} className="av-sys-in-cell">
                        <span>x{r}</span>
                        <input
                          type="number"
                          value={val}
                          onChange={(e) => {
                            const next = [...inputs];
                            next[r] = Number(e.target.value) || 0;
                            setInputs(next);
                          }}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="av-sys-matrix">
                    {simGrid.cells.map((row, r) =>
                      row.map((cell, c) => (
                        <div key={`pe-${r}-${c}`} className={`av-pe-cell ${cell.active ? "active" : cell.done ? "done" : ""}`}>
                          <div className="av-pe-top">
                            <span>PE[{r},{c}]</span>
                            <span>w={WEIGHTS_4X4[r][c]}</span>
                          </div>
                          <div className="av-pe-math">
                            {inputs[r]} × {WEIGHTS_4X4[r][c]} = {cell.product}
                          </div>
                          <div className="av-pe-acc">
                            {cell.active || cell.done ? `Σ = ${cell.acc}` : "idle"}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="av-sys-outputs">
                  <div style={{ display: "grid", placeItems: "center", fontSize: 11.5, color: "var(--muted)", fontWeight: 600 }}>
                    NEURON OUT
                  </div>
                  {simGrid.outputs.map((out, idx) => (
                    <div key={`out-${idx}`} className="av-out-pill" style={{ opacity: out.ready ? 1 : 0.45 }}>
                      <span style={{ fontSize: 10.5, color: "var(--muted)" }}>Col {idx} {config.enableRelu ? "ReLU" : "Sum"}</span>
                      <strong>{out.ready ? out.finalVal : "—"}</strong>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "verilog" && (
              <>
                <div className="av-sil-panel-head" style={{ flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button className={`av-sil-btn ${rtlFile === "core" ? "active" : ""}`} onClick={() => setRtlFile("core")}>
                      {verilogFiles.core.filename}
                    </button>
                    <button className={`av-sil-btn ${rtlFile === "pe" ? "active" : ""}`} onClick={() => setRtlFile("pe")}>
                      {verilogFiles.pe.filename}
                    </button>
                    <button className={`av-sil-btn ${rtlFile === "tb" ? "active" : ""}`} onClick={() => setRtlFile("tb")}>
                      {verilogFiles.tb.filename}
                    </button>
                    <button className={`av-sil-btn ${rtlFile === "openlane" ? "active" : ""}`} onClick={() => setRtlFile("openlane")}>
                      config.json
                    </button>
                    <button className={`av-sil-btn ${rtlFile === "tinytapeout" ? "active" : ""}`} onClick={() => setRtlFile("tinytapeout")}>
                      info.yaml
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="av-sil-btn" onClick={() => void copyVerilog()}>
                      {copied ? <Check size={13} color="#34d399" /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
                    </button>
                    <button className="av-sil-btn primary" onClick={() => downloadVerilog(activeFile.filename, activeFile.code)}>
                      <Download size={13} /> Download File
                    </button>
                  </div>
                </div>

                <pre className="av-verilog-pre"><code>{activeFile.code}</code></pre>
              </>
            )}

            {tab === "roadmap" && (
              <div className="av-road-grid">
                <div className="av-road-card">
                  <span className="av-tag">Phase 1 · ₹0 Cost</span>
                  <strong>1. Simulate Your Verilog on Windows</strong>
                  <p>
                    Export the three <code>.v</code> files from the Verilog tab and verify waveforms locally on your Ryzen 5 PC using free <strong>Icarus Verilog (iverilog)</strong> + <strong>GTKWave</strong> or <strong>Verilator</strong>. Zero GPU required.
                  </p>
                </div>
                <div className="av-road-card">
                  <span className="av-tag">Phase 2 · ₹0 to $500</span>
                  <strong>2. Open-Source Silicon Layout &amp; Tiny Tapeout</strong>
                  <p>
                    Compile your verified Verilog into a real physical GDSII chip mask using <strong>OpenLane (Sky130)</strong> and join a shared <strong>Tiny Tapeout</strong> wafer shuttle to receive a real physical test chip on a PCB.
                  </p>
                </div>
                <div className="av-road-card">
                  <span className="av-tag amber">Phase 3 · Non-Dilutive Grants</span>
                  <strong>3. India DLI Scheme &amp; Semiconductor Incubators</strong>
                  <p>
                    With working RTL + RAYSTRA AI/Engine software benchmarks, apply to <strong>MeitY&apos;s Design Linked Incentive (DLI)</strong> scheme or IIT Madras/Delhi incubators for free commercial EDA access and prototype funding.
                  </p>
                </div>
                <div className="av-road-card">
                  <span className="av-tag amber">Phase 4 · Commercial Scale</span>
                  <strong>4. IP Licensing → Fabless Foundry Production</strong>
                  <p>
                    License your verified AI inference IP cores early (ARM model), list enterprise compute clusters via <strong>RAYSTRA Marketplace</strong>, and raise semiconductor VC capital to manufacture at 28nm/4nm foundries.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
          <RaystraFooter />
    </main>
  );
}