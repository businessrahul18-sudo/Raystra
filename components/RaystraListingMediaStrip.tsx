"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass, Film, Play, RotateCcw, Sparkles, Video } from "lucide-react";

type RaystraListingMediaStripProps = {
  title: string;
  category?: string;
  city?: string;
  country?: string;
  location?: string;
  price?: number | string | null;
  priceLabel?: string;
  currency?: string | null;
  imageUrls?: string[];
  images?: string[];
  viewerRole?: string;
  compact?: boolean;
};

type ActiveMediaTab = "photos" | "video_360" | "pov_4k";

export default function RaystraListingMediaStrip({
  title,
  category = "Asset",
  city = "",
  country = "",
  price = null,
  priceLabel = "",
  currency = "INR",
  imageUrls,
  compact = false,
}: RaystraListingMediaStripProps) {
  const cleanImages = Array.isArray(imageUrls)
    ? imageUrls.map((u) => String(u || "").trim()).filter(Boolean)
    : [];

  const [activeIndex, setActiveIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<ActiveMediaTab>("photos");
  const [yawDeg, setYawDeg] = useState(0);
  const [dragging360, setDragging360] = useState(false);
  const dragStartXRef = useRef<number | null>(null);

  const [video360Url, setVideo360Url] = useState<string | null>(null);
  const [pov4kUrl, setPov4kUrl] = useState<string | null>(null);
  const [genStatus, setGenStatus] = useState<string | null>(null);
  const [generatingKind, setGeneratingKind] = useState<"listing_360" | "listing_pov_4k" | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setYawDeg(0);
  }, [cleanImages.length, title]);

  const activeImage = cleanImages[activeIndex] || null;
  const locationLabel = [city, country, location].map((s) => String(s || "").trim()).filter(Boolean).join(", ");
  const priceSummary = typeof priceLabel === "string" && priceLabel ? priceLabel : (price ? `${currency || "INR"} ${price}` : "");

  const onTurntablePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cleanImages.length === 0) return;
    setDragging360(true);
    dragStartXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onTurntablePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging360 || dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = e.clientX;
    setYawDeg((prev) => {
      const next = (prev + dx * 0.65) % 360;
      return next < 0 ? next + 360 : next;
    });
    if (cleanImages.length > 1) {
      const step = Math.floor((((yawDeg + dx * 0.65) % 360 + 360) % 360) / (360 / cleanImages.length));
      setActiveIndex(step % cleanImages.length);
    }
  };

  const onTurntablePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging360) return;
    setDragging360(false);
    dragStartXRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  const triggerRaystraMedia = async (mode: "listing_360" | "listing_pov_4k") => {
    setGeneratingKind(mode);
    setGenStatus(null);
    if (mode === "listing_360") setActiveTab("video_360");
    if (mode === "listing_pov_4k") setActiveTab("pov_4k");

    try {
      const res = await fetch("/api/media/wangp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          preset: mode === "listing_360" ? "360_orbit" : "pov_4k_walkthrough",
          aspectRatio: "16:9",
          durationSec: mode === "listing_360" ? 6 : 10,
          sourceImages: cleanImages,
          listingTitle: title,
          prompt:
            mode === "listing_360"
              ? `360 degree full angle view of ${title} (${category}${locationLabel ? `, ${locationLabel}` : ""})`
              : `4K Ultra HD POV walkthrough ad video of ${title} (${category}${locationLabel ? `, ${locationLabel}` : ""}${priceSummary ? `, ${priceSummary}` : ""})`,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const url = typeof data.mediaUrl === "string" && data.mediaUrl.trim() ? data.mediaUrl.trim() : null;
        if (mode === "listing_360") {
          setVideo360Url(url);
          setGenStatus(
            url
              ? "RAYSTRA AI 360° video ready — drag with mouse to inspect angles or play video below."
              : "RAYSTRA AI 360° view job queued on media worker. Drag images with mouse below to inspect angles now."
          );
        } else {
          setPov4kUrl(url);
          setGenStatus(
            url
              ? "RAYSTRA AI 4K Ultra HD POV ad video ready."
              : "RAYSTRA AI 4K Ultra HD POV ad video job queued on media worker."
          );
        }
      } else {
        setGenStatus(data?.error || "Could not start RAYSTRA AI video generation.");
      }
    } catch {
      setGenStatus("Network error while connecting to RAYSTRA AI media engine.");
    } finally {
      setGeneratingKind(null);
    }
  };

  const stageHeight = compact ? 190 : 250;

  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      {/* Clean Mode Switcher: Photos / 360° Mouse & Video / 4K POV Ad Video */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
          <button
            type="button"
            onClick={() => setActiveTab("photos")}
            style={{
              padding: "5px 10px",
              borderRadius: 999,
              border: activeTab === "photos" ? "1px solid rgba(223,194,123,0.65)" : "1px solid rgba(255,255,255,0.14)",
              background: activeTab === "photos" ? "rgba(223,194,123,0.18)" : "rgba(255,255,255,0.04)",
              color: activeTab === "photos" ? "#fef3c7" : "#cbd5e1",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Play size={11} /> Photos ({cleanImages.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("video_360")}
            style={{
              padding: "5px 10px",
              borderRadius: 999,
              border: activeTab === "video_360" ? "1px solid rgba(56,189,248,0.65)" : "1px solid rgba(255,255,255,0.14)",
              background: activeTab === "video_360" ? "rgba(56,189,248,0.18)" : "rgba(255,255,255,0.04)",
              color: activeTab === "video_360" ? "#e0f2fe" : "#cbd5e1",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Compass size={11} /> 360° View
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pov_4k")}
            style={{
              padding: "5px 10px",
              borderRadius: 999,
              border: activeTab === "pov_4k" ? "1px solid rgba(52,211,153,0.65)" : "1px solid rgba(255,255,255,0.14)",
              background: activeTab === "pov_4k" ? "rgba(52,211,153,0.18)" : "rgba(255,255,255,0.04)",
              color: activeTab === "pov_4k" ? "#d1fae5" : "#cbd5e1",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Video size={11} /> 4K POV Ad Video
          </button>
        </div>

        <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
          <button
            type="button"
            disabled={generatingKind !== null}
            onClick={() => void triggerRaystraMedia("listing_360")}
            style={{
              padding: "5px 9px",
              borderRadius: 8,
              border: "1px solid rgba(56,189,248,0.4)",
              background: "rgba(56,189,248,0.12)",
              color: "#bae6fd",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Sparkles size={11} /> {generatingKind === "listing_360" ? "Making 360°..." : "Make 360° View"}
          </button>

          <button
            type="button"
            disabled={generatingKind !== null}
            onClick={() => void triggerRaystraMedia("listing_pov_4k")}
            style={{
              padding: "5px 9px",
              borderRadius: 8,
              border: "1px solid rgba(52,211,153,0.4)",
              background: "rgba(52,211,153,0.12)",
              color: "#a7f3d0",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Film size={11} /> {generatingKind === "listing_pov_4k" ? "Making 4K POV..." : "Make 4K POV Ad"}
          </button>
        </div>
      </div>

      {/* Tab 1: Clean Photos */}
      {activeTab === "photos" && (
        <div style={{ display: "grid", gap: 6 }}>
          {activeImage ? (
            <img
              src={activeImage}
              alt={`${title} view ${activeIndex + 1}`}
              style={{
                width: "100%",
                height: stageHeight,
                objectFit: "cover",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            />
          ) : (
            <div style={{ height: stageHeight, borderRadius: 12, border: "1px dashed rgba(255,255,255,0.15)", display: "grid", placeItems: "center", color: "#94a3b8", fontSize: 12 }}>
              No uploaded photos yet — use RAYSTRA AI above to generate 360° or 4K POV media.
            </div>
          )}

          {cleanImages.length > 1 && (
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
              {cleanImages.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  style={{
                    padding: 0,
                    borderRadius: 8,
                    overflow: "hidden",
                    border: idx === activeIndex ? "2px solid #dfc27b" : "1px solid rgba(255,255,255,0.15)",
                    background: "transparent",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  <img src={src} alt={`Thumb ${idx + 1}`} style={{ width: 54, height: 38, objectFit: "cover", display: "block" }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Real 360° Mouse Turntable + Generated 360° Video */}
      {activeTab === "video_360" && (
        <div style={{ display: "grid", gap: 8 }}>
          {video360Url ? (
            <video
              src={video360Url}
              controls
              autoPlay
              loop
              playsInline
              style={{
                width: "100%",
                maxHeight: stageHeight + 40,
                borderRadius: 12,
                border: "1px solid rgba(56,189,248,0.35)",
                background: "#020617",
              }}
            />
          ) : (
            <div
              onPointerDown={onTurntablePointerDown}
              onPointerMove={onTurntablePointerMove}
              onPointerUp={onTurntablePointerUp}
              onPointerCancel={onTurntablePointerUp}
              style={{
                position: "relative",
                height: stageHeight,
                borderRadius: 12,
                overflow: "hidden",
                border: "1px solid rgba(56,189,248,0.28)",
                background: "#070d19",
                cursor: cleanImages.length > 0 ? (dragging360 ? "grabbing" : "grab") : "default",
                userSelect: "none",
                touchAction: "none",
                display: "grid",
                placeItems: "center",
              }}
            >
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={`${title} 360 angle ${Math.round(yawDeg)} deg`}
                  draggable={false}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    pointerEvents: "none",
                  }}
                />
              ) : (
                <div style={{ color: "#94a3b8", fontSize: 12, padding: 12, textAlign: "center" }}>
                  Click &ldquo;Make 360° View&rdquo; to generate a 360° video with RAYSTRA AI.
                </div>
              )}

              <div
                style={{
                  position: "absolute",
                  bottom: 8,
                  left: 10,
                  right: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "5px 10px",
                  borderRadius: 8,
                  background: "rgba(2, 6, 23, 0.78)",
                  color: "#e0f2fe",
                  fontSize: 11,
                }}
              >
                <span>Drag mouse horizontally to orbit 360° · Angle {Math.round(yawDeg)}°</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setYawDeg(0);
                    setActiveIndex(0);
                  }}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "#7dd3fc",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    fontSize: 11,
                  }}
                >
                  <RotateCcw size={11} /> Reset
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Real 4K Ultra HD POV Ad Video */}
      {activeTab === "pov_4k" && (
        <div style={{ display: "grid", gap: 8 }}>
          {pov4kUrl ? (
            <video
              src={pov4kUrl}
              controls
              autoPlay
              loop
              playsInline
              style={{
                width: "100%",
                maxHeight: stageHeight + 50,
                borderRadius: 12,
                border: "1px solid rgba(52,211,153,0.35)",
                background: "#020617",
              }}
            />
          ) : (
            <div
              style={{
                height: stageHeight,
                borderRadius: 12,
                border: "1px solid rgba(52,211,153,0.25)",
                background: "linear-gradient(180deg, rgba(6,24,22,0.7), rgba(5,10,20,0.92))",
                display: "grid",
                placeItems: "center",
                padding: 14,
                textAlign: "center",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "#a7f3d0" }}>
                RAYSTRA AI 4K Ultra HD POV Ad Video
              </div>
              <div style={{ fontSize: 11.5, color: "#cbd5e1", maxWidth: 380 }}>
                {generatingKind === "listing_pov_4k"
                  ? "Creating 4K Ultra HD POV ad video with RAYSTRA AI..."
                  : "Click \"Make 4K POV Ad\" to generate a first-person 4K ad video from this listing."}
              </div>
            </div>
          )}
        </div>
      )}

      {genStatus && (
        <div style={{ fontSize: 11, color: "#cbd5e1", padding: "6px 10px", borderRadius: 8, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
          {genStatus}
        </div>
      )}
    </div>
  );
}
