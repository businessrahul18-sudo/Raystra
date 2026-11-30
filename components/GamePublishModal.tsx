"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Rocket, X } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { GAMES_PUBLISHING_TIERS } from "@/lib/raystra-commerce/plans";
import type { EngineProject } from "@/lib/raystra-engine/types";

type Props = {
  project: EngineProject;
  onClose: () => void;
};

export default function GamePublishModal({ project, onClose }: Props) {
  const [title, setTitle] = useState(project.title || "Untitled Game");
  const [description, setDescription] = useState(
    `${project.genre} ${project.dimension} game built in RAYSTRA Games Studio.`
  );
  const [tier, setTier] = useState<"indie_launch" | "studio_pro">("indie_launch");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const launchTiers = GAMES_PUBLISHING_TIERS.filter((t) => t.code !== "free_builder");
  const royaltyPct = tier === "studio_pro" ? 2 : 5;

  async function handlePublish() {
    setError("");
    setNeedsLogin(false);
    if (!agreed) {
      setError("Please accept the revenue-share publishing agreement to launch commercially.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr || !data.session?.access_token) {
        setNeedsLogin(true);
        setError("Please sign in with your RAYSTRA account to publish to Game Center.");
        return;
      }

      const res = await fetch("/api/games/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          publishing_tier: tier,
          agreement_accepted: true,
          project,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not publish game.");
      setPublishedUrl(json.playUrl || `/play?game=${json.game?.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setBusy(false);
    }
  }

  const fullUrl =
    typeof window !== "undefined" && publishedUrl
      ? `${window.location.origin}${publishedUrl}`
      : publishedUrl;

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 80,
        background: "rgba(4, 7, 13, 0.82)", backdropFilter: "blur(10px)",
        display: "grid", placeItems: "center", padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(680px, 100%)", maxHeight: "90vh", overflowY: "auto",
          background: "#0d121d", border: "1px solid rgba(213,181,116,0.35)",
          borderRadius: 16, padding: 24, color: "#eef2f8",
          boxShadow: "0 24px 80px rgba(0,0,0,0.65)",
          display: "flex", flexDirection: "column", gap: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <span style={{ fontSize: 10, letterSpacing: "0.22em", color: "#d5b56d", textTransform: "uppercase" }}>
              RAYSTRA GAME CENTER Â· COMMERCIAL LAUNCH
            </span>
            <h2 style={{ margin: "6px 0 4px", fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 400 }}>
              Publish &amp; Monetize Your Game
            </h2>
            <p style={{ margin: 0, fontSize: 12.5, color: "#9aa6bc" }}>
              Building &amp; testing in RAYSTRA Games Studio is <strong>100% Free</strong>. Commercial release uses a transparent <strong>2%â€“5% revenue share</strong> â€” you keep 95%â€“98% of earnings.
            </p>
          </div>
          <button className="av-btn icon-only" onClick={onClose} aria-label="Close publish dialog">
            <X size={15} />
          </button>
        </div>

        {publishedUrl ? (
          <div style={{ border: "1px solid rgba(52,211,153,0.4)", background: "rgba(16,185,129,0.08)", borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#34d399", fontWeight: 600 }}>
              <CheckCircle2 size={18} /> Game Published to RAYSTRA Game Center!
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#cbd5e1" }}>
              Active commercial plan: <strong>{tier === "studio_pro" ? "RAYSTRA Studio Pro (2% share)" : "Indie Commercial Launch (5% share)"}</strong>. Anyone can play your game directly in the browser:
            </p>
            <div style={{ display: "flex", gap: 8, alignItems: "center", background: "#070b12", border: "1px solid #243045", borderRadius: 8, padding: "8px 10px" }}>
              <code style={{ flex: 1, fontSize: 12, color: "#f0d99a", overflow: "hidden", textOverflow: "ellipsis" }}>{fullUrl}</code>
              <button
                className="av-btn"
                onClick={() => {
                  void navigator.clipboard.writeText(fullUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                <Copy size={12} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={publishedUrl} className="av-btn primary" style={{ textDecoration: "none" }}>
                <ExternalLink size={13} /> Open Playable Game
              </Link>
              <Link href="/play" className="av-btn" style={{ textDecoration: "none" }}>
                Browse Game Center
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
              {launchTiers.map((t) => {
                const selected = tier === t.code;
                return (
                  <button
                    key={t.code}
                    type="button"
                    onClick={() => setTier(t.code as "indie_launch" | "studio_pro")}
                    style={{
                      textAlign: "left", padding: 14, borderRadius: 12, cursor: "pointer",
                      border: selected ? "1px solid #d5b56d" : "1px solid #243045",
                      background: selected ? "rgba(213,181,109,0.12)" : "#090d16",
                      color: "#eef2f8", display: "flex", flexDirection: "column", gap: 6,
                    }}
                  >
                    <span style={{ fontSize: 10, letterSpacing: "0.14em", color: "#d5b56d" }}>{t.badge}</span>
                    <strong style={{ fontSize: 15 }}>{t.name}</strong>
                    <span style={{ fontSize: 12.5, color: "#f0d99a", fontWeight: 600 }}>{t.priceLabel} Â· {t.commissionOrRoyalty}</span>
                    <ul style={{ margin: "4px 0 0", paddingLeft: 16, fontSize: 11.5, color: "#9aa6bc", lineHeight: 1.55 }}>
                      {t.highlights.map((h) => <li key={h}>{h}</li>)}
                    </ul>
                  </button>
                );
              })}
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              <label className="av-field">
                <span>Public Game Title</span>
                <input className="av-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} />
              </label>
              <label className="av-field">
                <span>Short Description</span>
                <textarea
                  className="av-input"
                  rows={2}
                  style={{ height: "auto", padding: 8 }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                />
              </label>
            </div>

            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 12, color: "#cbd5e1", background: "#090d16", padding: 12, borderRadius: 10, border: "1px solid #243045", cursor: "pointer" }}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ marginTop: 2 }} />
              <span>
                I accept the <strong>RAYSTRA Commercial Game Publishing Agreement</strong>: building in Games Studio is free, and commercial earnings generated through this launch carry a <strong>{royaltyPct}% RAYSTRA platform revenue share</strong> ({100 - royaltyPct}% creator earnings).
              </span>
            </label>

            {error && (
              <div style={{ fontSize: 12, color: "#fca5a5", border: "1px solid rgba(248,113,113,0.35)", background: "rgba(239,68,68,0.08)", padding: 10, borderRadius: 8 }}>
                {error}
                {needsLogin && (
                  <div style={{ marginTop: 6 }}>
                    <Link href="/login?returnTo=/games-studio/engine" style={{ color: "#f0d99a", fontWeight: 600 }}>
                      Sign in to RAYSTRA â†’
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="av-btn" onClick={onClose}>Cancel</button>
              <button className="av-btn primary" onClick={() => void handlePublish()} disabled={busy || !title.trim()}>
                <Rocket size={13} /> {busy ? "Publishingâ€¦" : `Publish Game (${royaltyPct}% Share)`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}