"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, CheckCircle2, Gauge, Layers, ShieldCheck, Sparkles } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

type StatItem = {
  label: string;
  target: number;
  suffix: string;
  sub: string;
};

const STATS: StatItem[] = [
  { label: "Core Tools Free", target: 90, suffix: "%+", sub: "AI · 360°/POV · Games · Silicon" },
  { label: "Spatial Check Rate", target: 60, suffix: " FPS", sub: "Cluster & spawn guard" },
  { label: "Memory Tiers", target: 2, suffix: "x", sub: "Episodic + Semantic recall" },
  { label: "Pro Entry Tier", target: 199, suffix: " ₹/mo", sub: "UPI · Cards · NetBanking" },
];

const COMPARISON = [
  {
    aspect: "Asset & Media Flow",
    before: "Manual edits & static photos only",
    after: "Auto 360° orbit, POV tour & ad shots",
  },
  {
    aspect: "AI Context & History",
    before: "Forgotten threads & no chat drawer",
    after: "Saved chat threads + persistent memory",
  },
  {
    aspect: "3D Scene Spawning",
    before: "Overlapping props & manual tuning",
    after: "Spatial proximity & unobstructed spawn",
  },
];

export default function RaystraWhyBento() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"after" | "before">("after");
  const [counts, setCounts] = useState<number[]>(STATS.map(() => 0));

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.from(".rs-bento-card", {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: el,
          start: "top 82%",
          once: true,
        },
      });

      STATS.forEach((item, idx) => {
        const counterObj = { val: 0 };
        gsap.to(counterObj, {
          val: item.target,
          duration: 1.25,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 82%",
            once: true,
          },
          onUpdate: () => {
            const nextVal = Math.round(counterObj.val);
            setCounts((prev) => {
              if (prev[idx] === nextVal) return prev;
              const copy = [...prev];
              copy[idx] = nextVal;
              return copy;
            });
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
          gap: 12,
        }}
      >
        {STATS.map((s, i) => (
          <div
            key={s.label}
            className="rs-bento-card rs-anim-card"
            style={{
              padding: "16px 18px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.025)",
              border: "1px solid rgba(255,255,255,0.09)",
              display: "grid",
              gap: 4,
            }}
          >
            <span style={{ fontSize: 10.5, letterSpacing: 1.4, color: "#b6ae9c", textTransform: "uppercase" }}>
              {s.label}
            </span>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#dfc27b" }}>
              {counts[i]}
              {s.suffix}
            </div>
            <small style={{ fontSize: 11.5, color: "#9e9688" }}>{s.sub}</small>
          </div>
        ))}
      </div>

      <div
        className="rs-bento-card"
        style={{
          padding: 18,
          borderRadius: 16,
          background: "rgba(255,255,255,0.025)",
          border: "1px solid rgba(223, 194, 123, 0.24)",
          display: "grid",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={16} color="#dfc27b" />
            <strong style={{ fontSize: 15, color: "#f6f1e3" }}>
              {mode === "after" ? "With RAYSTRA Unified Stack" : "Fragmented Manual Setup"}
            </strong>
          </div>

          <div
            role="group"
            aria-label="Compare before and after"
            style={{
              display: "inline-flex",
              padding: 3,
              borderRadius: 999,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <button
              type="button"
              onClick={() => setMode("after")}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: 0,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                background: mode === "after" ? "#dfc27b" : "transparent",
                color: mode === "after" ? "#0b0c10" : "#cfc9bc",
              }}
            >
              After · RAYSTRA
            </button>
            <button
              type="button"
              onClick={() => setMode("before")}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: 0,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                background: mode === "before" ? "rgba(255,255,255,0.18)" : "transparent",
                color: mode === "before" ? "#f6f1e3" : "#9e9688",
              }}
            >
              Before
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 10,
          }}
        >
          {COMPARISON.map((row) => (
            <div
              key={row.aspect}
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: mode === "after" ? "rgba(223, 194, 123, 0.06)" : "rgba(255,255,255,0.02)",
                border:
                  mode === "after"
                    ? "1px solid rgba(223, 194, 123, 0.25)"
                    : "1px solid rgba(255,255,255,0.07)",
                display: "grid",
                gap: 5,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#dfc27b" }}>{row.aspect}</span>
                {mode === "after" ? (
                  <CheckCircle2 size={14} color="#8fd694" />
                ) : (
                  <ArrowRight size={13} color="#9e9688" />
                )}
              </div>
              <div style={{ fontSize: 12.5, color: "#f6f1e3", lineHeight: 1.45 }}>
                {mode === "after" ? row.after : row.before}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 14,
            fontSize: 11.5,
            color: "#b6ae9c",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Gauge size={13} color="#dfc27b" /> 60fps responsive motion
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Layers size={13} color="#dfc27b" /> Zero feature removals
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <ShieldCheck size={13} color="#dfc27b" /> Verified exchange &amp; instant checkout
          </span>
        </div>
      </div>
    </div>
  );
}