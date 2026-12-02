"use client";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24, background: "#090d16", color: "#eef2f8" }}>
      <div style={{ maxWidth: 480, padding: 24, borderRadius: 14, border: "1px solid rgba(255,255,255,0.14)", background: "#111827" }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Something interrupted this view</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#9ca3af" }}>{error.message || "Please try reloading this page."}</p>
        <button type="button" onClick={reset} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#d5b574", color: "#090d16", fontWeight: 600, cursor: "pointer" }}>
          Try again
        </button>
      </div>
    </main>
  );
}