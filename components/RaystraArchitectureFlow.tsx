"use client";

import React, { useState } from "react";
import { Cpu, Crown, Gamepad2, Gem, Layers, Sparkles } from "lucide-react";

type PipelineNode = {
  id: string;
  stage: string;
  label: string;
  metric: string;
  summary: string;
  modules: string[];
  Icon: React.ComponentType<{ size?: number; color?: string }>;
};

const NODES: PipelineNode[] = [
  {
    id: "input",
    stage: "01 · INGEST",
    label: "Prompts, Media & Assets",
    metric: "Auto 360° / POV / Ad",
    summary: "Uploads, chat prompts, and listing specs enter one unified pipeline.",
    modules: ["raystraMedia", "Supabase Storage", "Live FX"],
    Icon: Layers,
  },
  {
    id: "ai-core",
    stage: "02 · INTELLIGENCE",
    label: "RAYSTRA AI & Memory",
    metric: "Semantic + Episodic",
    summary: "Routes tasks across ensemble models while retaining long-term context.",
    modules: ["/api/ai/command", "/api/ai/memory", "Thread History"],
    Icon: Sparkles,
  },
  {
    id: "vault",
    stage: "03A · EXCHANGE",
    label: "Luxury & Compute Vault",
    metric: "360° · POV · Ad Reel",
    summary: "Interactive previews, verified enquiries, and 10%+ booking holds.",
    modules: ["/marketplace", "/marketplace/discover", "/sell"],
    Icon: Gem,
  },
  {
    id: "games",
    stage: "03B · ENGINE V4",
    label: "3D/2D Games & Spatial Guard",
    metric: "Collision & Spawn Check",
    summary: "Builds scenes with Poly Haven CC0 & spatial proximity helpers.",
    modules: ["/games-studio", "/games-studio/engine", "/play"],
    Icon: Gamepad2,
  },
  {
    id: "silicon",
    stage: "03C · SILICON LAB",
    label: "Systolic Array & RTL",
    metric: "Verilog-2001 Ready",
    summary: "Simulates weight-stationary arrays and exports hardware RTL.",
    modules: ["/silicon", "/api/silicon/architect", "RTL Export"],
    Icon: Cpu,
  },
  {
    id: "monetize",
    stage: "04 · SCALE & PAY",
    label: "Freemium + Razorpay",
    metric: "Free ₹0 · Pro ₹199",
    summary: "Core features free; Pro, Obsidian & Founders unlock extra power.",
    modules: ["Razorpay INR", "Buyer/Seller Desk", "Orders"],
    Icon: Crown,
  },
];

export default function RaystraArchitectureFlow() {
  const [selectedId, setSelectedId] = useState<string>("ai-core");
  const active = NODES.find((n) => n.id === selectedId) || NODES[1];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div
        aria-hidden="true"
        style={{
          position: "relative",
          height: 36,
          borderRadius: 12,
          background: "rgba(255,255,255,0.02)",
          border: "1px solid rgba(255,255,255,0.08)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          padding: "0 14px",
        }}
      >
        <svg viewBox="0 0 800 32" style={{ width: "100%", height: 28, overflow: "visible" }}>
          <line
            x1="12"
            y1="16"
            x2="788"
            y2="16"
            stroke="rgba(223, 194, 123, 0.22)"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
          <circle r="4.5" fill="#dfc27b">
            <animateMotion dur="4.2s" repeatCount="indefinite" path="M 12 16 L 788 16" />
          </circle>
          <circle r="3.5" fill="#7dd3fc">
            <animateMotion
              dur="4.2s"
              begin="1.4s"
              repeatCount="indefinite"
              path="M 12 16 L 788 16"
            />
          </circle>
          <circle r="4" fill="#f0d99a">
            <animateMotion
              dur="4.2s"
              begin="2.8s"
              repeatCount="indefinite"
              path="M 12 16 L 788 16"
            />
          </circle>
        </svg>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 10,
        }}
      >
        {NODES.map((node) => {
          const isSelected = node.id === active.id;
          const IconComp = node.Icon;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedId(node.id)}
              onMouseEnter={() => setSelectedId(node.id)}
              style={{
                textAlign: "left",
                padding: "14px 15px",
                borderRadius: 13,
                cursor: "pointer",
                transition: "transform 180ms ease, border-color 180ms ease, background 180ms ease",
                transform: isSelected ? "translateY(-2px)" : "none",
                background: isSelected ? "rgba(223, 194, 123, 0.09)" : "rgba(255, 255, 255, 0.025)",
                border: isSelected
                  ? "1px solid rgba(223, 194, 123, 0.48)"
                  : "1px solid rgba(255, 255, 255, 0.08)",
                color: "#f6f1e3",
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 10, letterSpacing: 1.5, color: "#dfc27b", fontWeight: 700 }}>
                  {node.stage}
                </span>
                <IconComp size={15} color={isSelected ? "#f0d99a" : "#b6ae9c"} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{node.label}</div>
              <div style={{ fontSize: 11.5, color: "#9fb3c8", fontWeight: 600 }}>{node.metric}</div>
            </button>
          );
        })}
      </div>

      <div
        style={{
          padding: "16px 18px",
          borderRadius: 14,
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(223, 194, 123, 0.24)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <div style={{ display: "grid", gap: 4, maxWidth: 520 }}>
          <span style={{ fontSize: 10.5, letterSpacing: 1.5, color: "#dfc27b", fontWeight: 700 }}>
            ACTIVE NODE · {active.stage}
          </span>
          <strong style={{ fontSize: 16, color: "#f6f1e3" }}>{active.label}</strong>
          <p style={{ margin: 0, fontSize: 12.5, color: "#c9c2b2", lineHeight: 1.5 }}>{active.summary}</p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {active.modules.map((m) => (
            <span
              key={m}
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: 999,
                background: "rgba(223, 194, 123, 0.1)",
                border: "1px solid rgba(223, 194, 123, 0.28)",
                color: "#f0d99a",
              }}
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}