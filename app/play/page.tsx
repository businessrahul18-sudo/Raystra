"use client";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import { RaystraFooter } from "@/components/RaystraShell";
import "@/app/raystra-redesign.css";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { buildStandaloneWebHtml } from "@/lib/raystra-engine/exporter";
import { GAMES_PUBLISHING_TIERS } from "@/lib/raystra-commerce/plans";
import type { EngineProject } from "@/lib/raystra-engine/types";

type PublishedGameSummary = {
  id: string;
  slug: string;
  creator_name: string;
  title: string;
  description: string | null;
  genre: string;
  dimension: string;
  publishing_tier: string;
  royalty_percent: number;
  plays_count: number;
  created_at: string;
  project_json?: EngineProject;
};

function PlayCenterContent() {
  const params = useSearchParams();
  const slug = params.get("game");

  const [games, setGames] = useState<PublishedGameSummary[]>([]);
  const [activeGame, setActiveGame] = useState<PublishedGameSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [setupHint, setSetupHint] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setActiveGame(null);

    async function load() {
      try {
        const url = slug
          ? `/api/games/publish?slug=${encodeURIComponent(slug)}`
          : "/api/games/publish";
        const res = await fetch(url, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load games.");
        if (!cancelled) {
          if (slug) setActiveGame(json.game ?? null);
          else {
            setGames(Array.isArray(json.games) ? json.games : []);
            setSetupHint(Boolean(json.setupRequired));
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [slug]);

  const playableHtml = useMemo(() => {
    if (!activeGame?.project_json) return "";
    return buildStandaloneWebHtml(activeGame.project_json);
  }, [activeGame]);

  if (slug) {
    return (
      <main style={{ minHeight: "100vh", background: "#070a11", color: "#eef2f8", display: "flex", flexDirection: "column", fontFamily: "system-ui, sans-serif" }}>
        <header style={{ height: 60, padding: "0 20px", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: "#0b101b" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
            <Link href="/play" className="rs-logo-wrap" style={{ color: "#e5c167", textDecoration: "none", fontSize: 13 }}><RaystraLogo size={26} showWordmark={false} /><span>&larr; Game Center</span></Link>
            <strong style={{ fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {activeGame?.title || "Loading Game…"}
            </strong>
            {activeGame && (
              <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, border: "1px solid rgba(213,181,116,0.4)", color: "#f0d99a" }}>
                {activeGame.dimension} · {activeGame.genre} · {activeGame.plays_count} plays
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => {
                if (typeof window !== "undefined") {
                  void navigator.clipboard.writeText(window.location.href);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }
              }}
              style={{ background: "#161e2e", color: "#eef2f8", border: "1px solid #2b3850", borderRadius: 8, padding: "7px 12px", fontSize: 12, cursor: "pointer" }}
            >
              {copied ? "Link Copied ✓" : "Share Link"}
            </button>
            <Link href="/games-studio" style={{ background: "#d5b56d", color: "#111", borderRadius: 8, padding: "7px 12px", fontSize: 12, fontWeight: 700, textDecoration: "none" }}>
              Build Free Game →
            </Link>
          </div>
        </header>

        {loading ? (
          <div style={{ flex: 1, display: "grid", placeItems: "center", color: "#9aa6bc" }}>Loading playable runtime…</div>
        ) : error || !playableHtml ? (
          <div style={{ flex: 1, display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
            <div>
              <h2 style={{ margin: "0 0 8px" }}>Game unavailable</h2>
              <p style={{ color: "#9aa6bc", margin: "0 0 16px" }}>{error || "This game link could not be found."}</p>
              <Link href="/play" style={{ color: "#d5b56d" }}>Return to RAYSTRA Game Center →</Link>
            </div>
          </div>
        ) : (
          <iframe
            title={activeGame?.title || "RAYSTRA Playable Game"}
            srcDoc={playableHtml}
            sandbox="allow-scripts allow-pointer-lock"
            style={{ flex: 1, width: "100%", minHeight: "calc(100vh - 60px)", border: 0, display: "block" }}
          />
        )}
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 20% 0%, rgba(213,181,116,0.12), transparent 40%), #080b12", color: "#eef2f8", fontFamily: "system-ui, sans-serif", paddingBottom: 70 }}>
      <header className="rs-play-header">
        <div className="rs-play-header-inner">
          <Link href="/" className="rs-logo-wrap" aria-label="RAYSTRA home">
            <RaystraLogo size={36} subtitle="RAYSTRA ARCADE" />
          </Link>
          <nav className="rs-play-nav">
            <Link href="/">Home</Link>
            <Link href="/marketplace">Marketplace</Link>
            <Link href="/silicon">Silicon Lab</Link>
            <Link href="/games-studio" className="rs-btn-primary" style={{ padding: "8px 15px", fontSize: 12.5 }}>
              + Create Free Game
            </Link>
            <RaystraAccountMenu />
          </nav>
        </div>
      </header>

      <section style={{ maxWidth: 1180, margin: "0 auto", padding: "44px 24px 24px" }}>
        <span style={{ color: "#d5b56d", fontSize: 11, letterSpacing: "0.26em", textTransform: "uppercase" }}>RAYSTRA GAME CENTER</span>
        <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: "clamp(32px, 5vw, 52px)", margin: "12px 0" }}>
          Create Free. Launch Globally. Keep 95%–98%.
        </h1>
        <p style={{ color: "#9aa6bc", maxWidth: 680, lineHeight: 1.7, marginBottom: 28 }}>
          Play browser-ready 3D &amp; 2D games published by RAYSTRA creators, or open Games Studio to build your own game for ₹0 and pay only a 2%–5% revenue share when you launch commercially.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14, marginBottom: 42 }}>
          {GAMES_PUBLISHING_TIERS.map((tier) => (
            <article key={tier.code} style={{ border: "1px solid rgba(213,181,116,0.28)", background: "rgba(15,20,32,0.85)", borderRadius: 14, padding: 20 }}>
              <span style={{ color: "#d5b56d", fontSize: 10, letterSpacing: "0.18em" }}>{tier.badge}</span>
              <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 22, margin: "8px 0 6px" }}>{tier.name}</h2>
              <p style={{ color: "#f0d99a", fontSize: 13.5, fontWeight: 600, margin: "0 0 10px" }}>
                {tier.priceLabel} · {tier.commissionOrRoyalty}
              </p>
              <ul style={{ margin: 0, paddingLeft: 16, color: "#a7b3c9", fontSize: 12.5, lineHeight: 1.7 }}>
                {tier.highlights.map((h) => <li key={h}>{h}</li>)}
              </ul>
            </article>
          ))}
        </div>

        <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28, marginBottom: 16 }}>Published Community Games</h2>

        {loading ? (
          <p style={{ color: "#9aa6bc" }}>Loading published games…</p>
        ) : error ? (
          <p style={{ color: "#fca5a5" }}>{error}</p>
        ) : games.length === 0 ? (
          <div style={{ border: "1px dashed rgba(213,181,116,0.3)", borderRadius: 14, padding: 36, textAlign: "center", background: "rgba(255,255,255,0.02)" }}>
            <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, margin: "0 0 8px" }}>
              {setupHint ? "Game Center table ready for SQL activation" : "Be the first creator to publish a game"}
            </h3>
            <p style={{ color: "#9aa6bc", maxWidth: 480, margin: "0 auto 18px", fontSize: 13 }}>
              Open RAYSTRA Games Studio, create a 3D or 2D game for free, and click <strong>Publish Game</strong> to launch it here.
            </p>
            <Link href="/games-studio" style={{ background: "linear-gradient(100deg,#b89a54,#f0d99a)", color: "#12110d", padding: "10px 18px", borderRadius: 8, fontWeight: 700, textDecoration: "none", fontSize: 13 }}>
              Open Games Studio →
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 16 }}>
            {games.map((g) => (
              <article key={g.id} style={{ border: "1px solid rgba(255,255,255,0.1)", background: "#0f1524", borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "#d5b56d" }}>
                  <span>{g.dimension} · {g.genre}</span>
                  <span>{g.plays_count} plays</span>
                </div>
                <h3 style={{ margin: 0, fontSize: 19, fontFamily: "Georgia, serif", fontWeight: 400 }}>{g.title}</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: "#9aa6bc", lineHeight: 1.6, flex: 1 }}>
                  {g.description || "Playable browser game built with RAYSTRA Engine v4."}
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5, color: "#7f8ca3", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 10 }}>
                  <span>By {g.creator_name}</span>
                  <span>{g.publishing_tier === "studio_pro" ? "Studio Pro" : "Indie Launch"}</span>
                </div>
                <Link
                  href={`/play?game=${encodeURIComponent(g.slug)}`}
                  style={{ textAlign: "center", background: "linear-gradient(100deg,#b89a54,#f0d99a)", color: "#12110d", padding: "10px 14px", borderRadius: 8, fontWeight: 700, textDecoration: "none", fontSize: 12.5 }}
                >
                  Play Now →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100vh", background: "#080b12", color: "#d5b56d", display: "grid", placeItems: "center" }}>Loading RAYSTRA Game Center…      <RaystraFooter />
    </main>}>
      <PlayCenterContent />
    </Suspense>
  );
}