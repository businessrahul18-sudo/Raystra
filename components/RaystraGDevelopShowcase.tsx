"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, Sparkles } from "lucide-react";

export type StarterPreset = {
  title: string;
  tag: string;
  prompt: string;
  videoUrl?: string;
};

type LiveSceneMode = "city" | "arena" | "platformer";

function LiveGameplayPlayer({
  mode,
  videoUrl,
}: {
  mode: LiveSceneMode;
  videoUrl?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (videoUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const render = () => {
      rafId = window.requestAnimationFrame(render);
      t += 0.025;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Sky / atmosphere gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (mode === "city") {
        bg.addColorStop(0, "#090d1b");
        bg.addColorStop(0.55, "#15112b");
        bg.addColorStop(1, "#0b0f17");
      } else if (mode === "arena") {
        bg.addColorStop(0, "#170b14");
        bg.addColorStop(0.55, "#101629");
        bg.addColorStop(1, "#090c14");
      } else {
        bg.addColorStop(0, "#081421");
        bg.addColorStop(0.55, "#112238");
        bg.addColorStop(1, "#080c12");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Horizon & moving ground / road
      const horizonY = Math.floor(h * 0.56);
      ctx.fillStyle = "rgba(223, 194, 123, 0.08)";
      ctx.fillRect(0, horizonY, w, h - horizonY);

      ctx.strokeStyle = "rgba(223, 194, 123, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.stroke();

      if (mode === "city") {
        // Scrolling skyline buildings
        for (let i = 0; i < 12; i++) {
          const bw = 42;
          const bx = (((i * 68 - t * 38) % (w + 90)) + (w + 90)) % (w + 90) - 45;
          const bh = 38 + ((i * 23) % 52);
          ctx.fillStyle = "rgba(24, 30, 52, 0.9)";
          ctx.fillRect(bx, horizonY - bh, bw, bh);
          ctx.fillStyle = i % 2 === 0 ? "rgba(223, 194, 123, 0.45)" : "rgba(125, 211, 252, 0.4)";
          ctx.fillRect(bx + 8, horizonY - bh + 10, 6, 8);
          ctx.fillRect(bx + 22, horizonY - bh + 22, 6, 8);
        }

        // Perspective road & animated car
        ctx.fillStyle = "#121520";
        ctx.beginPath();
        ctx.moveTo(w * 0.36, horizonY);
        ctx.lineTo(w * 0.64, horizonY);
        ctx.lineTo(w * 0.94, h);
        ctx.lineTo(w * 0.06, h);
        ctx.closePath();
        ctx.fill();

        const carX = w * 0.5 + Math.sin(t * 1.4) * (w * 0.14);
        const carY = h * 0.78 + Math.cos(t * 6) * 1.5;
        ctx.fillStyle = "#dfc27b";
        ctx.fillRect(carX - 18, carY - 9, 36, 16);
        ctx.fillStyle = "#7dd3fc";
        ctx.fillRect(carX - 12, carY - 6, 24, 5);
      } else if (mode === "arena") {
        // Arena ring + live strafing hero & target orbs
        ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, horizonY + 42, w * 0.32, h * 0.18, 0, 0, Math.PI * 2);
        ctx.stroke();

        const hx = w * 0.5 + Math.cos(t * 1.8) * (w * 0.16);
        const hy = horizonY + 42 + Math.sin(t * 1.8) * (h * 0.08);
        const tx = w * 0.5 - Math.cos(t * 1.3) * (w * 0.18);
        const ty = horizonY + 42 - Math.sin(t * 1.3) * (h * 0.08);

        ctx.strokeStyle = "rgba(223, 194, 123, 0.55)";
        ctx.beginPath();
        ctx.moveTo(hx, hy - 8);
        ctx.lineTo(tx, ty - 8);
        ctx.stroke();

        ctx.fillStyle = "#dfc27b";
        ctx.beginPath();
        ctx.arc(hx, hy - 8, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f87171";
        ctx.beginPath();
        ctx.arc(tx, ty - 8, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 2D platformer blocks + jumping hero
        for (let i = 0; i < 7; i++) {
          const px = (((i * 95 - t * 65) % (w + 110)) + (w + 110)) % (w + 110) - 55;
          const py = horizonY + 12 - (i % 2) * 18;
          ctx.fillStyle = "rgba(223, 194, 123, 0.24)";
          ctx.fillRect(px, py, 56, 10);
        }

        const jump = Math.abs(Math.sin(t * 3.1)) * 34;
        const heroX = w * 0.28;
        const heroY = horizonY - 4 - jump;
        ctx.fillStyle = "#7dd3fc";
        ctx.fillRect(heroX - 11, heroY - 22, 22, 22);
        ctx.fillStyle = "#dfc27b";
        ctx.fillRect(heroX - 7, heroY - 17, 14, 5);
      }

      // Live HUD overlay pill
      ctx.fillStyle = "rgba(8, 11, 18, 0.72)";
      ctx.fillRect(12, 12, 118, 22);
      ctx.fillStyle = "#dfc27b";
      ctx.font = "700 10px sans-serif";
      ctx.fillText(`LIVE PLAY · ${mode.toUpperCase()}`, 20, 26);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, videoUrl]);

  if (videoUrl) {
    return (
      <video
        src={videoUrl}
        autoPlay
        muted
        loop
        playsInline
        style={{ width: "100%", height: 230, objectFit: "cover", borderRadius: 14, display: "block" }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={230}
      style={{ width: "100%", height: 230, borderRadius: 14, display: "block" }}
    />
  );
}

export default function RaystraGDevelopShowcase({
  presets,
  onSelectPrompt,
}: {
  presets: StarterPreset[];
  onSelectPrompt: (prompt: string) => void;
}) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [liveMode, setLiveMode] = useState<LiveSceneMode>("city");

  const safePresets = presets.length > 0 ? presets : [];
  const activePreset = safePresets[slideIdx % Math.max(safePresets.length, 1)];

  const nextSlide = () => {
    if (safePresets.length === 0) return;
    setSlideIdx((prev) => (prev + 1) % safePresets.length);
  };

  const prevSlide = () => {
    if (safePresets.length === 0) return;
    setSlideIdx((prev) => (prev - 1 + safePresets.length) % safePresets.length);
  };

  const focusComposer = () => {
    const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
      ".av-focus-composer-wrap textarea, .av-focus-composer-wrap input"
    );
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div style={{ display: "grid", gap: 20, marginBottom: 16 }}>
      {/* GDevelop-inspired Split Hero + Live Auto-Playing Gameplay Stage */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 18,
          alignItems: "center",
          padding: 20,
          borderRadius: 18,
          background:
            "linear-gradient(135deg, rgba(223,194,123,0.08), rgba(14,19,32,0.88) 55%, rgba(125,211,252,0.06))",
          border: "1px solid rgba(223,194,123,0.24)",
        }}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              width: "fit-content",
              padding: "4px 10px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1.2,
              color: "#dfc27b",
              background: "rgba(223,194,123,0.12)",
              border: "1px solid rgba(223,194,123,0.3)",
            }}
          >
            <Sparkles size={12} /> RAYSTRA GAME STUDIO
          </span>

          <h1 style={{ margin: 0, fontSize: "clamp(26px, 3.6vw, 38px)", lineHeight: 1.1, color: "#f8f4ea" }}>
            Make your own 3D &amp; 2D games. Play live &amp; build fast.
          </h1>

          <p style={{ margin: 0, fontSize: 13.5, color: "#c9c2b2", lineHeight: 1.55 }}>
            Describe open-world cities, horror escapes, racing tracks, or 2D platformers—then test and build directly with RAYSTRA AI.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
            <button
              type="button"
              onClick={focusComposer}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: 0,
                background: "#dfc27b",
                color: "#0b0c10",
                fontWeight: 800,
                fontSize: 12.5,
                cursor: "pointer",
              }}
            >
              Start your game now
            </button>

            {activePreset && (
              <button
                type="button"
                onClick={() => onSelectPrompt(activePreset.prompt)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.16)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#f6f1e3",
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: "pointer",
                }}
              >
                <Play size={13} /> Build: {activePreset.title}
              </button>
            )}
          </div>
        </div>

        {/* Live auto-playing gameplay stage */}
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ display: "flex", gap: 6 }}>
              {(
                [
                  { id: "city", label: "Open World" },
                  { id: "arena", label: "Arena" },
                  { id: "platformer", label: "2D Platformer" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLiveMode(m.id)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    border:
                      liveMode === m.id
                        ? "1px solid rgba(223,194,123,0.6)"
                        : "1px solid rgba(255,255,255,0.1)",
                    background: liveMode === m.id ? "rgba(223,194,123,0.16)" : "rgba(255,255,255,0.03)",
                    color: liveMode === m.id ? "#f0d99a" : "#b6ae9c",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous showcase"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#f6f1e3",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next showcase"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#f6f1e3",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <LiveGameplayPlayer mode={liveMode} videoUrl={activePreset?.videoUrl} />
        </div>
      </div>

      {/* Published & Featured Game Templates Row */}
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 18, color: "#f6f1e3" }}>Featured Game Worlds</h2>
          <span style={{ fontSize: 11.5, color: "#b6ae9c" }}>Click any world to generate in chat</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {safePresets.map((item, idx) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                setSlideIdx(idx);
                onSelectPrompt(item.prompt);
              }}
              className="rs-anim-card"
              style={{
                textAlign: "left",
                padding: 15,
                borderRadius: 14,
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.09)",
                color: "#f6f1e3",
                cursor: "pointer",
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{item.title}</strong>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: 999,
                    background: "rgba(125, 211, 252, 0.12)",
                    color: "#7dd3fc",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.tag}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#b6ae9c", lineHeight: 1.45 }}>{item.prompt}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}