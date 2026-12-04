"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command, Search, X } from "lucide-react";

type StatusData = {
  divisions?: { aiCore?: { configuredProviders?: string[] }; gamesStudio?: { engineVersion?: string } };
  connectedRepos?: Array<{ name?: string }>;
};

const ROUTES = [
  { label: "RAYSTRA Home", path: "/", tag: "Hub" },
  { label: "RAYSTRA App (Cuba, Maruti & Chiku)", path: "/desktop", tag: "PC & Mobile" },
  { label: "Games Studio (AAA Creator)", path: "/games-studio", tag: "3D & 2D" },
  { label: "Games Engine IDE", path: "/games-studio/engine", tag: "Editor" },
  { label: "Play Showcase", path: "/play", tag: "Live" },
  { label: "Silicon Lab (Verilog & PPA)", path: "/silicon", tag: "ASIC" },
  { label: "AI Research & Eval", path: "/research", tag: "RLVR" },
  { label: "Marketplace Hub", path: "/marketplace", tag: "Market" },
  { label: "Discover Listings", path: "/marketplace/discover", tag: "Browse" },
  { label: "Sell Listing", path: "/sell", tag: "Creator" },
  { label: "Buyer Dashboard", path: "/buyer-dashboard", tag: "Account" },
  { label: "Seller Dashboard", path: "/seller-dashboard", tag: "Account" },
  { label: "My Orders", path: "/my-orders", tag: "Orders" },
];

export default function RaystraCommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusData | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((v) => !v); }
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || status) return;
    fetch("/api/system/status").then((r) => (r.ok ? r.json() : null)).then((d: StatusData | null) => { if (d) setStatus(d); }).catch(() => undefined);
  }, [open, status]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? ROUTES.filter((r) => r.label.toLowerCase().includes(q) || r.tag.toLowerCase().includes(q)) : ROUTES;
  }, [query]);

  const providers = status?.divisions?.aiCore?.configuredProviders ?? [];

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={{ position: "fixed", left: 16, bottom: 16, zIndex: 60, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 999, border: "1px solid rgba(223,194,123,0.35)", background: "rgba(9,12,20,0.88)", color: "#f3e7c6", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>
        <Command size={13} color="#dfc27b" /> RAYSTRA OS <span style={{ opacity: 0.65, fontSize: 10 }}>Ctrl+K</span>
      </button>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(4,7,14,0.75)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "min(640px,100%)", maxHeight: "82vh", overflowY: "auto", borderRadius: 16, border: "1px solid rgba(223,194,123,0.28)", background: "#0b0f19", color: "#f6f1e3", padding: 16, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: 10 }}>
              <Search size={16} color="#dfc27b" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Jump to Games Studio, Silicon Lab, Research, Marketplace..." style={{ flex: 1, background: "transparent", border: 0, outline: "none", color: "#f8f4ea", fontSize: 14 }} />
              <button type="button" onClick={() => setOpen(false)} style={{ background: "transparent", border: 0, color: "#9e9688", cursor: "pointer" }}><X size={16} /></button>
            </div>
            <div style={{ fontSize: 11.5, color: "#cbd5e1", background: "rgba(255,255,255,0.03)", padding: 10, borderRadius: 10 }}>
              <strong style={{ color: "#dfc27b" }}>AI Models:</strong> RAYSTRA AI Ensemble Ready &nbsp;|&nbsp; <strong style={{ color: "#7dd3fc" }}>Engine:</strong> v5 AAA &nbsp;|&nbsp; <strong style={{ color: "#4ade80" }}>Repos:</strong> {status?.connectedRepos?.length ?? 0}
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              {items.map((it) => (
                <button key={it.path} type="button" onClick={() => { setOpen(false); setQuery(""); router.push(it.path); }} style={{ display: "flex", justifyContent: "space-between", padding: "9px 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)", color: "#f6f1e3", cursor: "pointer", fontSize: 13 }}>
                  <span>{it.label}</span><span style={{ fontSize: 10.5, color: "#9e9688" }}>{it.tag}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}