"use client";

import React, { useMemo, useState } from "react";
import { Box, Eye, RotateCcw, Sparkles, Video, ZoomIn, ZoomOut } from "lucide-react";

type SiliconHologramProps = {
  coreName: string;
  processNode: string;
  precision: string;
  arraySize: number;
  clockMhz: number;
  sramKb: number;
};

type ChipPartKey = "substrate" | "die" | "sram" | "pins" | "hologram_ring";

const CHIP_PARTS: Array<{ key: ChipPartKey; label: string; detail: string; accent: string }> = [
  { key: "substrate", label: "FC-BGA Substrate & Carrier", detail: "Multi-layer organic/glass interposer routing high-speed power & signal planes.", accent: "#38bdf8" },
  { key: "die", label: "Systolic MAC Compute Die", detail: "Dense matrix multiply-accumulate array for AI, GPU, robotics & neural workloads.", accent: "#f59e0b" },
  { key: "sram", label: "On-Chip SRAM & Ring Interconnect", detail: "Low-latency local scratchpad memory banks feeding tensor tiles without stall.", accent: "#34d399" },
  { key: "pins", label: "High-Density Pin / Bump Array", detail: "Micro-bumps & I/O pins delivering low-jitter power delivery and PCIe/NVLink lanes.", accent: "#c084fc" },
  { key: "hologram_ring", label: "4K Hologram Telemetry & Heat Cap", detail: "Laser-etched holographic projection frame with thermal & clock telemetry rings.", accent: "#22d3ee" },
];

export default function SiliconHologramViewport({
  coreName,
  processNode,
  precision,
  arraySize,
  clockMhz,
  sramKb,
}: SiliconHologramProps) {
  const [rotX, setRotX] = useState(24);
  const [rotY, setRotY] = useState(-34);
  const [zoom, setZoom] = useState(1);
  const [explode, setExplode] = useState(34);
  const [dragging, setDragging] = useState(false);
  const [lastPt, setLastPt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedPart, setSelectedPart] = useState<ChipPartKey>("die");
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [hologramStatus, setHologramStatus] = useState<string | null>(null);
  const [hologramVideoUrl, setHologramVideoUrl] = useState<string | null>(null);

  const activePartInfo = useMemo(
    () => CHIP_PARTS.find((p) => p.key === selectedPart) ?? CHIP_PARTS[1],
    [selectedPart]
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    setLastPt({ x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - lastPt.x;
    const dy = e.clientY - lastPt.y;
    setLastPt({ x: e.clientX, y: e.clientY });
    setRotY((prev) => prev + dx * 0.55);
    setRotX((prev) => Math.max(-75, Math.min(75, prev - dy * 0.45)));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      setDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  const generate4KHologramVideo = async () => {
    setGeneratingVideo(true);
    setHologramStatus(null);
    setHologramVideoUrl(null);
    try {
      const res = await fetch("/api/media/wangp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chip_hologram_4k",
          modality: "hologram_4k",
          preset: "chip_hologram_4k",
          aspectRatio: "16:9",
          durationSec: 10,
          prompt: `4K Ultra HD hologram simulation video of ${coreName} (${processNode.toUpperCase()}, ${precision}, ${arraySize}x${arraySize} systolic array, ${clockMhz}MHz, ${sramKb}KB SRAM) rotating 360 degrees with glowing die layers, pins, and circuit traces`,
          chipSpec: { coreName, processNode, precision, arraySize, clockMhz, sramKb },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        if (typeof data.mediaUrl === "string" && data.mediaUrl) {
          setHologramVideoUrl(data.mediaUrl);
        }
        setHologramStatus(
          `RAYSTRA AI 4K Hologram (${data.resolution || "3840x2160"} · ${data.durationSec || 10}s) ready — drag hologram above to inspect every side & layer.`
        );
      } else {
        setHologramStatus(data?.error || "Could not start 4K hologram simulation.");
      }
    } catch {
      setHologramStatus("Network error starting RAYSTRA AI 4K hologram simulation.");
    } finally {
      setGeneratingVideo(false);
    }
  };

  return (
    <div style={{ border: "1px solid rgba(34,211,238,0.28)", borderRadius: 16, padding: 16, background: "linear-gradient(180deg, rgba(6,16,30,0.96), rgba(9,13,24,0.98))", display: "grid", gap: 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#22d3ee", textTransform: "uppercase" }}>
            <Sparkles size={13} /> RAYSTRA AI 4K Hologram Chip Simulation
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#f8fafc", marginTop: 2 }}>
            {coreName} — {processNode.toUpperCase()} · {precision} · {arraySize}x{arraySize} Array · {clockMhz} MHz
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <button type="button" onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.12).toFixed(2))))} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.05)", color: "#e2e8f0", fontSize: 11.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <ZoomIn size={13} /> Zoom In
          </button>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.12).toFixed(2))))} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.05)", color: "#e2e8f0", fontSize: 11.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <ZoomOut size={13} /> Zoom Out
          </button>
          <button type="button" onClick={() => { setRotX(24); setRotY(-34); setZoom(1); setExplode(34); }} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.05)", color: "#e2e8f0", fontSize: 11.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <RotateCcw size={13} /> Reset View
          </button>
          <button type="button" onClick={() => void generate4KHologramVideo()} disabled={generatingVideo} style={{ padding: "7px 12px", borderRadius: 8, border: "1px solid rgba(34,211,238,0.45)", background: "rgba(34,211,238,0.16)", color: "#cffafe", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Video size={13} /> {generatingVideo ? "Generating 4K Hologram..." : "Generate 4K Hologram Video"}
          </button>
        </div>
      </div>

      {/* Explode Layer Slider */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: "#94a3b8" }}>
        <Box size={14} color="#22d3ee" />
        <span>Layer Separation:</span>
        <input type="range" min={8} max={70} value={explode} onChange={(e) => setExplode(Number(e.target.value))} style={{ flex: 1, maxWidth: 220 }} />
        <span style={{ color: "#e2e8f0", fontWeight: 600 }}>{explode}px</span>
      </div>

      {/* Mouse-Rotatable 3D Hologram Stage */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        title="Click & drag with mouse to rotate 360 degrees and inspect all sides"
        style={{
          position: "relative",
          height: 310,
          borderRadius: 14,
          overflow: "hidden",
          cursor: dragging ? "grabbing" : "grab",
          userSelect: "none",
          touchAction: "none",
          background: "radial-gradient(circle at 50% 45%, rgba(34,211,238,0.16), rgba(8,14,28,0.96) 72%)",
          border: "1px solid rgba(34,211,238,0.22)",
          display: "grid",
          placeItems: "center",
          perspective: "1100px",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 196,
            height: 196,
            transformStyle: "preserve-3d",
            transform: `scale(${zoom}) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
            transition: dragging ? "none" : "transform 140ms ease-out",
          }}
        >
          {/* Bottom Pins Plane */}
          <div style={{ position: "absolute", inset: 18, transform: `translateZ(${-explode}px)`, borderRadius: 12, border: "1px dashed rgba(192,132,252,0.7)", background: "rgba(192,132,252,0.12)", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700, color: "#e9d5ff" }}>
            PIN / BGA ARRAY
          </div>
          {/* Substrate Layer */}
          <div style={{ position: "absolute", inset: 10, transform: `translateZ(${-explode * 0.45}px)`, borderRadius: 12, border: "1px solid rgba(56,189,248,0.65)", background: "rgba(14,116,144,0.25)", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700, color: "#bae6fd" }}>
            SUBSTRATE ({processNode.toUpperCase()})
          </div>
          {/* SRAM & Fabric Layer */}
          <div style={{ position: "absolute", inset: 22, transform: `translateZ(${explode * 0.15}px)`, borderRadius: 10, border: "1px solid rgba(52,211,153,0.7)", background: "rgba(16,185,129,0.2)", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700, color: "#a7f3d0" }}>
            SRAM {sramKb}KB + RING BUS
          </div>
          {/* Core Systolic Die */}
          <div style={{ position: "absolute", inset: 36, transform: `translateZ(${explode * 0.65}px)`, borderRadius: 10, border: "1.5px solid rgba(251,191,36,0.85)", background: "rgba(245,158,11,0.22)", boxShadow: "0 0 28px rgba(34,211,238,0.35)", display: "grid", placeItems: "center", textAlign: "center", padding: 8 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#fde68a" }}>{coreName}</div>
              <div style={{ fontSize: 10, color: "#fef3c7", marginTop: 2 }}>{arraySize}x{arraySize} · {precision}</div>
            </div>
          </div>
          {/* Top Holographic Canopy */}
          <div style={{ position: "absolute", inset: 6, transform: `translateZ(${explode * 1.15}px)`, borderRadius: 16, border: "1px solid rgba(34,211,238,0.6)", background: "rgba(34,211,238,0.08)", display: "grid", placeItems: "center", fontSize: 10.5, fontWeight: 700, color: "#67e8f9", letterSpacing: "0.06em" }}>
            4K HOLOGRAM SHELL
          </div>
        </div>

        <div style={{ position: "absolute", bottom: 10, left: 12, right: 12, display: "flex", justifyContent: "space-between", fontSize: 11, color: "#a5f3fc", pointerEvents: "none" }}>
          <span>Drag to rotate 360° (Pitch {Math.round(rotX)}° · Yaw {Math.round(rotY)}°)</span>
          <span>Zoom {Math.round(zoom * 100)}%</span>
        </div>
      </div>

      {/* Inspectable Part Selector */}
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#cbd5e1", display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Eye size={13} color="#22d3ee" /> Inspect Silicon Architecture Parts
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {CHIP_PARTS.map((part) => {
            const active = part.key === selectedPart;
            return (
              <button
                key={part.key}
                type="button"
                onClick={() => setSelectedPart(part.key)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 999,
                  border: active ? `1px solid ${part.accent}` : "1px solid rgba(255,255,255,0.12)",
                  background: active ? "rgba(34,211,238,0.16)" : "rgba(255,255,255,0.03)",
                  color: active ? "#f8fafc" : "#94a3b8",
                  fontSize: 11.5,
                  fontWeight: active ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {part.label}
              </button>
            );
          })}
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", fontSize: 12, color: "#cbd5e1" }}>
          <strong style={{ color: activePartInfo.accent }}>{activePartInfo.label}:</strong> {activePartInfo.detail}
        </div>
      </div>

      {hologramStatus && (
        <div style={{ padding: 10, borderRadius: 10, background: "rgba(34,211,238,0.1)", border: "1px solid rgba(34,211,238,0.3)", fontSize: 12, color: "#cffafe" }}>
          {hologramStatus}
          {hologramVideoUrl && (
            <div style={{ marginTop: 8 }}>
              <video src={hologramVideoUrl} controls style={{ width: "100%", maxHeight: 280, borderRadius: 10 }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}