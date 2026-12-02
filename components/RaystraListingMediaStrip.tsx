"use client";

import React, { useEffect, useMemo, useState } from "react";

type MediaSlide = {
  id: string;
  kind: "photo" | "360" | "pov" | "ad";
  label: string;
  subtitle: string;
  imageUrl?: string;
  videoUrl?: string;
};

interface RaystraListingMediaStripProps {
  title: string;
  category?: string;
  location?: string;
  priceLabel?: string;
  images?: string[];
  orbit360Url?: string;
  povUrl?: string;
  videoUrl?: string;
  viewerRole?: "buyer" | "seller";
  compact?: boolean;
}

export default function RaystraListingMediaStrip({
  title,
  category = "Asset",
  location = "",
  priceLabel = "",
  images = [],
  orbit360Url = "",
  povUrl = "",
  videoUrl = "",
  viewerRole = "buyer",
  compact = false,
}: RaystraListingMediaStripProps) {
  const safeImages = useMemo(
    () => (Array.isArray(images) ? images.filter((u) => typeof u === "string" && u.trim().length > 0) : []),
    [images]
  );
  const heroImg = safeImages[0] || "";
  const isRealEstate = /real estate|home|house|villa|apartment|penthouse|property/i.test(`${category} ${title}`);

  const slides: MediaSlide[] = useMemo(
    () => [
      ...safeImages.map((url, idx) => ({
        id: `photo-${idx}`,
        kind: "photo" as const,
        label: safeImages.length > 1 ? `Photo ${idx + 1}/${safeImages.length}` : "Listing Photo",
        subtitle: location ? `${category} · ${location}` : category,
        imageUrl: url,
      })),
      {
        id: "view-360",
        kind: "360" as const,
        label: "360° View",
        subtitle: "Interactive 360° angle orbit & detail inspection",
        imageUrl: heroImg,
        videoUrl: orbit360Url || undefined,
      },
      {
        id: "view-pov",
        kind: "pov" as const,
        label: isRealEstate ? "Home POV Tour" : "POV Walkthrough",
        subtitle: isRealEstate
          ? "First-person walkthrough across entrance, living space & view"
          : "First-person close inspection & spatial angle sweep",
        imageUrl: safeImages[1] || heroImg,
        videoUrl: povUrl || undefined,
      },
      {
        id: "view-ad",
        kind: "ad" as const,
        label: viewerRole === "seller" ? "Your Listing Ad Preview" : "Listing Ad Showcase",
        subtitle: priceLabel ? `${title} · ${priceLabel}` : `${title} · Raystra Ad Reel`,
        imageUrl: heroImg,
        videoUrl: videoUrl || undefined,
      },
    ],
    [safeImages, location, category, heroImg, orbit360Url, isRealEstate, povUrl, viewerRole, priceLabel, title, videoUrl]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [orbitDeg, setOrbitDeg] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setOrbitDeg(0);
    setAutoSpin(false);
  }, [title, safeImages.length]);

  useEffect(() => {
    if (!autoSpin || slides[activeIndex]?.kind !== "360" || slides[activeIndex]?.videoUrl) return;
    const timer = window.setInterval(() => {
      setOrbitDeg((prev) => (prev + 6) % 360);
    }, 90);
    return () => window.clearInterval(timer);
  }, [autoSpin, activeIndex, slides]);

  const current = slides[activeIndex] || slides[0];
  const heightPx = compact ? 185 : 300;
  const tiltY = ((orbitDeg % 360) - 180) * 0.14;
  const povScale = 1.04 + Math.sin((orbitDeg * Math.PI) / 180) * 0.06;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div
        style={{
          position: "relative",
          height: heightPx,
          borderRadius: 10,
          overflow: "hidden",
          background: "#12100d",
          border: "1px solid rgba(213, 181, 116, 0.24)",
        }}
      >
        {current.videoUrl ? (
          <video
            src={current.videoUrl}
            poster={current.imageUrl || undefined}
            controls
            playsInline
            muted
            loop
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : current.imageUrl ? (
          <img
            src={current.imageUrl}
            alt={`${title} - ${current.label}`}
            draggable={false}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
              transform:
                current.kind === "360"
                  ? `perspective(900px) rotateY(${tiltY.toFixed(1)}deg) scale(1.04)`
                  : current.kind === "pov"
                    ? `scale(${povScale.toFixed(3)}) translateX(${Math.cos((orbitDeg * Math.PI) / 180) * 10}px)`
                    : current.kind === "ad"
                      ? `scale(${(1.03 + Math.sin((orbitDeg * Math.PI) / 180) * 0.04).toFixed(3)})`
                      : "none",
              transition: autoSpin ? "none" : "transform 180ms ease-out",
            }}
          />
        ) : (
          <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#d7b873", fontSize: 12, letterSpacing: 1.5 }}>
            RAYSTRA MEDIA READY
          </div>
        )}

        <div
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            display: "flex",
            gap: 6,
            alignItems: "center",
            background: "rgba(9, 10, 14, 0.78)",
            color: "#f0d99a",
            border: "1px solid rgba(215, 184, 115, 0.35)",
            borderRadius: 999,
            padding: "4px 10px",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <span>{current.label}</span>
        </div>

        {!current.videoUrl && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              padding: "10px 12px",
              background: "linear-gradient(to top, rgba(8,9,13,0.92), rgba(8,9,13,0.1))",
              color: "#f5f2eb",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 8,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#f6e2ab" }}>{current.label}</div>
              <div style={{ fontSize: 11, color: "#c9c3b8" }}>{current.subtitle}</div>
            </div>
            {current.kind === "360" && (
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                style={{
                  background: "#d7b873",
                  color: "#0b0c10",
                  border: 0,
                  borderRadius: 6,
                  padding: "4px 9px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {autoSpin ? "Pause 360°" : "Auto 360°"}
              </button>
            )}
          </div>
        )}
      </div>

      {current.kind === "360" && !current.videoUrl && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "#c8c0b3" }}>
          <span>Angle: {orbitDeg}°</span>
          <input
            type="range"
            min={0}
            max={360}
            value={orbitDeg}
            aria-label="360 degree angle control"
            onChange={(e) => {
              setAutoSpin(false);
              setOrbitDeg(Number(e.target.value));
            }}
            style={{ flex: 1 }}
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Listing media side scroll"
        style={{
          display: "flex",
          gap: 6,
          overflowX: "auto",
          paddingBottom: 4,
          WebkitOverflowScrolling: "touch",
        }}
      >
        {slides.map((slide, idx) => {
          const selectedSlide = idx === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                if (!slide.videoUrl && (slide.kind === "360" || slide.kind === "pov" || slide.kind === "ad")) {
                  setAutoSpin(slide.kind === "360");
                } else {
                  setAutoSpin(false);
                }
              }}
              style={{
                flex: "0 0 auto",
                padding: "6px 10px",
                borderRadius: 7,
                border: selectedSlide ? "1px solid #e0c486" : "1px solid rgba(255,255,255,0.14)",
                background: selectedSlide ? "rgba(215, 184, 115, 0.18)" : "rgba(255,255,255,0.04)",
                color: selectedSlide ? "#f6e2ab" : "#d4cfc5",
                fontSize: 11,
                fontWeight: selectedSlide ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {slide.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}