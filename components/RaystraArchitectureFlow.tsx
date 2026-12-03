"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Cpu, Crown, Gamepad2, Gem, Sparkles } from "lucide-react";

type ShowcaseItem = {
  id: string;
  tab: string;
  title: string;
  subtitle: string;
  description: string;
  shape: "city" | "arena" | "arcade" | "vault" | "chip" | "pay";
  href: string;
  cta: string;
  samples: { name: string; genre: string; highlight: string }[];
  Icon: React.ComponentType<{ size?: number; color?: string }>;
};

const ITEMS: ShowcaseItem[] = [
  {
    id: "games",
    tab: "3D & 2D Games",
    title: "Create Playable 3D & 2D Games",
    subtitle: "Describe your world, preview live, and export playable builds",
    description:
      "Turn prompts into interactive 3D worlds, arenas, and platformers with automatic spacing so characters and props do not awkwardly pile up.",
    shape: "city",
    href: "/games-studio",
    cta: "Open Games Studio",
    samples: [
      { name: "Horizon Vice Open-World", genre: "3D City & Driving", highlight: "Traffic, landmarks & free-roam" },
      { name: "Pulse Strike Arena", genre: "3D Action Shooter", highlight: "Cover zones, bots & live play" },
      { name: "Folklore Sprint 2D", genre: "Side-Scroller Arcade", highlight: "Fast jumps, hazards & score" },
    ],
    Icon: Gamepad2,
  },
  {
    id: "vault",
    tab: "Luxury & Compute",
    title: "Explore Verified Assets in 360° & POV",
    subtitle: "Supercars, aircraft, estates, and AI compute in one exchange",
    description:
      "Inspect listings with interactive 360° spin views, first-person walkthroughs, and short showcase reels before booking or placing enquiries.",
    shape: "vault",
    href: "/marketplace",
    cta: "Browse Marketplace",
    samples: [
      { name: "360° Exterior & Cabin", genre: "Interactive View", highlight: "Smooth angle inspection" },
      { name: "POV Walkthrough", genre: "First-Person Tour", highlight: "Real-world perspective" },
      { name: "Instant Booking Hold", genre: "Verified Flow", highlight: "Track status in My Orders" },
    ],
    Icon: Gem,
  },
  {
    id: "ai",
    tab: "Raystra AI",
    title: "One Assistant That Remembers You",
    subtitle: "Saved chat threads + long-term memory across sessions",
    description:
      "Jump back into any past conversation anytime. Raystra AI keeps track of your goals, projects, and preferences so you do not start from zero every time.",
    shape: "arena",
    href: "#raystra-ai",
    cta: "Chat with Raystra AI",
    samples: [
      { name: "Chat History Drawer", genre: "Search · Pin · Rename", highlight: "Reopen any old thread" },
      { name: "Long-Term Memory", genre: "Cross-Session Recall", highlight: "Remembers key preferences" },
      { name: "Smart Hub Routing", genre: "Unified Help", highlight: "Guides you across the site" },
    ],
    Icon: Sparkles,
  },
  {
    id: "silicon",
    tab: "Silicon Lab",
    title: "Design & Simulate AI Chip Layouts",
    subtitle: "Visual hardware blocks and clean chip code export",
    description:
      "Test how data flows through compute grids and export ready-to-use hardware descriptions without complex setup.",
    shape: "chip",
    href: "/silicon",
    cta: "Open Silicon Lab",
    samples: [
      { name: "Compute Grid Flow", genre: "Visual Simulation", highlight: "Watch data move step by step" },
      { name: "Hardware Code Export", genre: "RTL Output", highlight: "Downloadable module code" },
      { name: "Architecture Check", genre: "Instant Feedback", highlight: "Spot bottlenecks early" },
    ],
    Icon: Cpu,
  },
  {
    id: "plans",
    tab: "Plans & Checkout",
    title: "Start Free, Upgrade Only When Ready",
    subtitle: "Pro ₹199/mo · Obsidian ₹999/mo · Founders ₹4,999/mo",
    description:
      "Core tools stay free to explore. Click Upgrade anytime to open the plan window and pay smoothly via UPI, cards, or net banking.",
    shape: "pay",
    href: "/checkout",
    cta: "Go to Checkout",
    samples: [
      { name: "Free Core", genre: "₹0", highlight: "Everyday AI, games & vault" },
      { name: "Raystra Pro & Obsidian", genre: "₹199 / ₹999 mo", highlight: "Higher limits & creator tools" },
      { name: "Founders Circle", genre: "₹4,999 mo", highlight: "Early access & priority perks" },
    ],
    Icon: Crown,
  },
];

function Live3DStage({ shape }: { shape: ShowcaseItem["shape"] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let angle = 0;

    const project = (x: number, y: number, z: number, cx: number, cy: number, scale: number) => {
      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(0.45);
      const sinX = Math.sin(0.45);

      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const fov = 240 / (240 + z2 + 90);
      return {
        px: cx + x1 * scale * fov,
        py: cy + y2 * scale * fov,
      };
    };

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      angle += 0.012;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      // Subtle perspective grid floor
      ctx.strokeStyle = "rgba(223, 194, 123, 0.12)";
      ctx.lineWidth = 1;
      for (let g = -3; g <= 3; g++) {
        const pA = project(g * 16, 26, -45, cx, cy, 1.35);
        const pB = project(g * 16, 26, 45, cx, cy, 1.35);
        ctx.beginPath();
        ctx.moveTo(pA.px, pA.py);
        ctx.lineTo(pB.px, pB.py);
        ctx.stroke();

        const pC = project(-45, 26, g * 16, cx, cy, 1.35);
        const pD = project(45, 26, g * 16, cx, cy, 1.35);
        ctx.beginPath();
        ctx.moveTo(pC.px, pC.py);
        ctx.lineTo(pD.px, pD.py);
        ctx.stroke();
      }

      // 3D wireframe structure depending on selected tab
      const verts: [number, number, number][] =
        shape === "city"
          ? [
              [-28, 22, -22], [28, 22, -22], [28, 22, 22], [-28, 22, 22],
              [-14, -18, -10], [14, -18, -10], [14, -18, 10], [-14, -18, 10],
              [0, -34, 0],
            ]
          : shape === "chip"
          ? [
              [-24, 14, -24], [24, 14, -24], [24, 14, 24], [-24, 14, 24],
              [-24, -14, -24], [24, -14, -24], [24, -14, 24], [-24, -14, 24],
            ]
          : [
              [0, -28, 0], [24, 0, 24], [-24, 0, 24], [-24, 0, -24], [24, 0, -24], [0, 28, 0],
            ];

      const edges: [number, number][] =
        shape === "city"
          ? [
              [0, 1], [1, 2], [2, 3], [3, 0],
              [4, 5], [5, 6], [6, 7], [7, 4],
              [0, 4], [1, 5], [2, 6], [3, 7],
              [4, 8], [5, 8], [6, 8], [7, 8],
            ]
          : shape === "chip"
          ? [
              [0, 1], [1, 2], [2, 3], [3, 0],
              [4, 5], [5, 6], [6, 7], [7, 4],
              [0, 4], [1, 5], [2, 6], [3, 7],
            ]
          : [
              [0, 1], [0, 2], [0, 3], [0, 4],
              [5, 1], [5, 2], [5, 3], [5, 4],
              [1, 2], [2, 3], [3, 4], [4, 1],
            ];

      const pts = verts.map(([x, y, z]) => project(x, y, z, cx, cy, 1.4));

      ctx.strokeStyle = "rgba(223, 194, 123, 0.78)";
      ctx.lineWidth = 1.5;
      for (const [a, b] of edges) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.beginPath();
        ctx.moveTo(pa.px, pa.py);
        ctx.lineTo(pb.px, pb.py);
        ctx.stroke();
      }

      for (const pt of pts) {
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#7dd3fc";
        ctx.fill();
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [shape]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={190}
      aria-label="Interactive 3D preview"
      style={{
        width: "100%",
        maxWidth: 320,
        height: 190,
        borderRadius: 12,
        background: "radial-gradient(circle at center, rgba(223,194,123,0.12), rgba(10,12,18,0.85))",
        border: "1px solid rgba(223, 194, 123, 0.25)",
      }}
    />
  );
}

export default function RaystraArchitectureFlow() {
  const [activeId, setActiveId] = useState<string>("games");
  const current = ITEMS.find((item) => item.id === activeId) || ITEMS[0];
  const ActiveIcon = current.Icon;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* Simple category tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {ITEMS.map((item) => {
          const isActive = item.id === current.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: isActive
                  ? "1px solid rgba(223, 194, 123, 0.55)"
                  : "1px solid rgba(255, 255, 255, 0.1)",
                background: isActive ? "rgba(223, 194, 123, 0.15)" : "rgba(255, 255, 255, 0.025)",
                color: isActive ? "#f0d99a" : "#d4cfc5",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {item.tab}
            </button>
          );
        })}
      </div>

      {/* Visual 3D stage + clear explanation */}
      <div
        style={{
          padding: 18,
          borderRadius: 16,
          background: "rgba(255,255,255,0.025)",
          border: "1px solid rgba(223, 194, 123, 0.25)",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
          gap: 18,
          alignItems: "center",
        }}
      >
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ActiveIcon size={17} color="#dfc27b" />
            <span style={{ fontSize: 11, letterSpacing: 1.4, color: "#dfc27b", fontWeight: 700 }}>
              {current.tab.toUpperCase()}
            </span>
          </div>
          <h3 style={{ margin: 0, fontSize: 19, color: "#f6f1e3" }}>{current.title}</h3>
          <div style={{ fontSize: 12.5, color: "#9fb3c8", fontWeight: 600 }}>{current.subtitle}</div>
          <p style={{ margin: 0, fontSize: 13, color: "#d4cfc5", lineHeight: 1.55 }}>
            {current.description}
          </p>
          <div style={{ marginTop: 4 }}>
            <Link
              href={current.href}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 14px",
                borderRadius: 9,
                background: "#dfc27b",
                color: "#0b0c10",
                fontWeight: 700,
                fontSize: 12,
                textDecoration: "none",
              }}
            >
              <span>{current.cta}</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center" }}>
          <Live3DStage shape={current.shape} />
        </div>
      </div>

      {/* Concrete examples / games you can build or explore */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 10,
        }}
      >
        {current.samples.map((s) => (
          <div
            key={s.name}
            className="rs-anim-card"
            style={{
              padding: "13px 15px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.022)",
              border: "1px solid rgba(255,255,255,0.08)",
              display: "grid",
              gap: 4,
            }}
          >
            <span style={{ fontSize: 10.5, color: "#dfc27b", fontWeight: 700 }}>{s.genre}</span>
            <strong style={{ fontSize: 13.5, color: "#f6f1e3" }}>{s.name}</strong>
            <small style={{ fontSize: 11.5, color: "#b6ae9c" }}>{s.highlight}</small>
          </div>
        ))}
      </div>
    </div>
  );
}