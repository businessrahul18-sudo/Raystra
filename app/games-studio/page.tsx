"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RaystraEngineWorkbench from "@/components/RaystraEngineWorkbench";

const QUICK_PRESETS = [
  { label: "3D Haunted Mansion", prompt: "Create a 3D survival horror game set in a dark haunted mansion with flashlight and sound-sensitive ghost AI" },
  { label: "Neon Cyber Racing", prompt: "Create a 3D futuristic neon cyberpunk street racing game with boost pads and lap timer" },
  { label: "2D Space Shooter", prompt: "Create a fast-paced 2D arcade space shooter with laser upgrades and alien boss waves" },
  { label: "3D Relic Island", prompt: "Create a 3D open-world adventure game on a mysterious island where you collect glowing ancient relics" }
];

export default function GamesStudioPage() {
  const router = useRouter();
  const [quickPrompt, setQuickPrompt] = useState("");

  function launchQuickGame(promptText: string) {
    const clean = promptText.trim();
    if (!clean) return;
    router.push(`/games-studio/engine?create=${encodeURIComponent(clean)}`);
  }

  return (
    <div>
      <section style={{ background: "#090d18", borderBottom: "1px solid rgba(215,184,115,0.22)", padding: "14px 20px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 11, letterSpacing: 1.8, color: "#dfc27b", fontWeight: 700, textTransform: "uppercase" }}>1-Click Game Generator:</span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => launchQuickGame(preset.prompt)}
                style={{ background: "#12192b", color: "#f3ede0", border: "1px solid rgba(215,184,115,0.3)", borderRadius: 999, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}
              >
                {preset.label} ↗
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); launchQuickGame(quickPrompt); }}
            style={{ display: "flex", gap: 8, flex: "1 1 280px", maxWidth: 420 }}
          >
            <input
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Or type any game idea & hit Generate..."
              style={{ flex: 1, background: "#0f1626", color: "#f8fafc", border: "1px solid #334155", borderRadius: 8, padding: "7px 12px", fontSize: 13 }}
            />
            <button
              type="submit"
              disabled={!quickPrompt.trim()}
              style={{ background: "linear-gradient(135deg,#dfc27b,#b8923e)", color: "#090a0d", fontWeight: 700, border: "none", borderRadius: 8, padding: "7px 14px", fontSize: 13, cursor: "pointer" }}
            >
              Generate
            </button>
          </form>
        </div>
      </section>
      <RaystraEngineWorkbench initialMode="chat" />
    </div>
  );
}