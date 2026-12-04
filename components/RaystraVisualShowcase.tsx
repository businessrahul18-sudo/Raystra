"use client";

import React, { useState } from "react";
import { Film, Image as ImageIcon, Sparkles, Play } from "lucide-react";

export type ShowcaseItem = {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  accent: string;
  gradient: string;
  sampleImageUrl?: string;
  sampleVideoUrl?: string;
};

const DEFAULT_ITEMS: ShowcaseItem[] = [
  {
    id: "ai-cinema",
    title: "RAYSTRA AI Visuals & Motion",
    subtitle: "Generate rich concept photos & motion clips from prompts",
    prompt: "Cinematic ultra-detailed sci-fi and Indian architectural visual scene with dramatic lighting",
    accent: "#38bdf8",
    gradient: "linear-gradient(135deg, rgba(14,165,233,0.28), rgba(15,23,42,0.96))",
  },
  {
    id: "games-world",
    title: "Open-World & Cutscene Studio",
    subtitle: "3D characters, environments & story video sequences",
    prompt: "Open-world action game environment and dramatic opening cutscene with dynamic camera motion",
    accent: "#fb923c",
    gradient: "linear-gradient(135deg, rgba(249,115,22,0.28), rgba(15,23,42,0.96))",
  },
  {
    id: "silicon-holo",
    title: "4K Silicon & Chip Simulation",
    subtitle: "Interactive wafer layers, interconnects & hologram reels",
    prompt: "4K hologram view of an advanced AI silicon processor die with glowing copper interconnects",
    accent: "#34d399",
    gradient: "linear-gradient(135deg, rgba(16,185,129,0.28), rgba(15,23,42,0.96))",
  },
  {
    id: "market-pov",
    title: "360° & 4K POV Showcases",
    subtitle: "High-impact visual walkthroughs & product reels",
    prompt: "4K POV walkthrough reel of a modern space with smooth camera sweep and crisp lighting",
    accent: "#c084fc",
    gradient: "linear-gradient(135deg, rgba(192,132,252,0.28), rgba(15,23,42,0.96))",
  },
];

type MediaResult = {
  kind: "image" | "video";
  url: string | null;
  caption: string;
};

export default function RaystraVisualShowcase({
  items = DEFAULT_ITEMS,
  compact = false,
}: {
  items?: ShowcaseItem[];
  compact?: boolean;
}) {
  const [results, setResults] = useState<Record<string, MediaResult>>({});
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  const runGenerate = async (item: ShowcaseItem, kind: "image" | "video") => {
    const key = `${item.id}:${kind}`;
    setLoadingKey(key);
    try {
      const res = await fetch("/api/media/wangp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: item.prompt,
          modality: kind,
          mode: kind === "video" ? "listing_pov_4k" : "auto",
        }),
      });
      const data = await res.json();
      const mediaUrl =
        typeof data?.mediaUrl === "string" && data.mediaUrl.startsWith("http")
          ? data.mediaUrl
          : kind === "video"
          ? item.sampleVideoUrl || null
          : item.sampleImageUrl || null;

      setResults((prev) => ({
        ...prev,
        [item.id]: {
          kind,
          url: mediaUrl,
          caption:
            typeof data?.summary === "string" && data.summary.trim()
              ? data.summary.trim()
              : `${kind === "video" ? "Video" : "Photo"} render queued via RAYSTRA AI`,
        },
      }));
    } catch {
      setResults((prev) => ({
        ...prev,
        [item.id]: {
          kind,
          url: kind === "video" ? item.sampleVideoUrl || null : item.sampleImageUrl || null,
          caption: `RAYSTRA AI ${kind} preview ready`,
        },
      }));
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <section
      style={{
        maxWidth: 1200,
        margin: compact ? "16px auto" : "24px auto",
        padding: "0 16px",
        display: "grid",
        gap: 14,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 800, color: "#f8fafc" }}>
          <Sparkles size={15} color="#dfc27b" /> RAYSTRA AI Visual Photos &amp; Motion Reels
        </div>
        <span style={{ fontSize: 11.5, color: "#94a3b8" }}>
          Click Photo or Video on any card to generate with RAYSTRA AI
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 14,
        }}
      >
        {items.map((item) => {
          const active = results[item.id];
          const isImgLoading = loadingKey === `${item.id}:image`;
          const isVidLoading = loadingKey === `${item.id}:video`;

          return (
            <div
              key={item.id}
              style={{
                borderRadius: 16,
                border: `1px solid ${item.accent}44`,
                background: "#0b101d",
                overflow: "hidden",
                display: "grid",
                gridTemplateRows: "168px auto",
              }}
            >
              {/* Visual Photo / Video Frame */}
              <div
                style={{
                  position: "relative",
                  background: item.gradient,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {active?.kind === "video" && active.url ? (
                  <video
                    src={active.url}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : active?.url ? (
                  <img
                    src={active.url}
                    alt={item.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <div style={{ padding: 14, textAlign: "center", display: "grid", gap: 6 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        margin: "0 auto",
                        background: "rgba(2,6,23,0.65)",
                        border: `1px solid ${item.accent}66`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Play size={18} color={item.accent} />
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#f8fafc" }}>
                      {active ? active.caption : "4K Photo & Video Studio Ready"}
                    </div>
                  </div>
                )}
              </div>

              {/* Card Body & Action Buttons */}
              <div style={{ padding: 14, display: "grid", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: "#f8fafc" }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 2, lineHeight: 1.4 }}>{item.subtitle}</div>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    disabled={Boolean(loadingKey)}
                    onClick={() => void runGenerate(item, "image")}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      borderRadius: 9,
                      border: `1px solid ${item.accent}66`,
                      background: `${item.accent}22`,
                      color: "#f8fafc",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 5,
                    }}
                  >
                    <ImageIcon size={13} /> {isImgLoading ? "Photo..." : "Photo"}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(loadingKey)}
                    onClick={() => void runGenerate(item, "video")}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      borderRadius: 9,
                      border: "1px solid rgba(223,194,123,0.45)",
                      background: "rgba(223,194,123,0.14)",
                      color: "#fef3c7",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 5,
                    }}
                  >
                    <Film size={13} /> {isVidLoading ? "Video..." : "Video"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}