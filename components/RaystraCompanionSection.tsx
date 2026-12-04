"use client";

import React, { useEffect, useRef, useState } from "react";
import RaystraAvatarCharacter from "@/components/RaystraAvatarCharacter";
import { RAYSTRA_AVATARS, type AvatarAction, type AvatarMood } from "@/lib/raystra-ai/avatars";
import { Mic, MicOff, Monitor, Send, Smartphone, Sparkles, Volume2, Wand2 } from "lucide-react";

type Msg = { id: string; role: "user" | "avatar"; text: string };

export default function RaystraCompanionSection() {
  const [mood, setMood] = useState<AvatarMood>("happy");
  const [action, setAction] = useState<AvatarAction>("idle");
  const [taskActive, setTaskActive] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [walkX, setWalkX] = useState(0);
  const dirRef = useRef(1);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: "maruti-welcome",
      role: "avatar",
      text: "Namaste! Main Maruti hoon. Jab aap koi task, study line, Excel/Tally/Finance kaam, ya game command doge tabhi main move aur kaam karunga.",
    },
  ]);

  useEffect(() => {
    if (!taskActive) {
      setWalkX(0);
      return;
    }
    const id = window.setInterval(() => {
      setWalkX((prev) => {
        const next = prev + dirRef.current * 4;
        if (next > 46) dirRef.current = -1;
        if (next < -46) dirRef.current = 1;
        return next;
      });
    }, 65);
    return () => window.clearInterval(id);
  }, [taskActive]);

  const speakMaruti = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const prof = RAYSTRA_AVATARS.maruti;
      const u = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const hasHindi = /[\u0900-\u097F]/.test(text);
      const chosen =
        voices.find((v) => hasHindi && /hi-IN|hindi/i.test(v.lang + " " + v.name)) ||
        voices.find((v) => /en-IN|india|female|priya|aria|neerja/i.test(v.lang + " " + v.name)) ||
        voices[0];
      if (chosen) u.voice = chosen;
      u.lang = hasHindi ? "hi-IN" : "en-IN";
      u.pitch = Math.min(1.45, Number((prof.voiceStyle.pitch * 1.12).toFixed(2)));
      u.rate = Number((prof.voiceStyle.rate * 0.98).toFixed(2));
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  };

  const runTask = async (override?: string) => {
    const prompt = (override ?? input).trim();
    if (!prompt || busy) return;
    if (!override) setInput("");

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: prompt }]);
    setBusy(true);
    setTaskActive(true);
    setAction("walk");

    try {
      const res = await fetch("/api/desktop/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          activeAvatars: ["maruti"],
          avatarId: "maruti",
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.responses) && data.responses[0]) {
        const r = data.responses[0] as { mood?: AvatarMood; reply: string };
        setMessages((prev) => [...prev, { id: `m-${Date.now()}`, role: "avatar", text: r.reply }]);
        setMood(r.mood || "happy");
        setAction("talk");
        speakMaruti(r.reply);
      }
    } finally {
      window.setTimeout(() => {
        setTaskActive(false);
        setAction("idle");
        setBusy(false);
      }, 2600);
    }
  };

  const startMic = () => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = "hi-IN";
    setListening(true);
    rec.onresult = (e) => {
      const said = e.results?.[0]?.[0]?.transcript || "";
      if (said) void runTask(said);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const triggerDownload = (target: "windows" | "android") => {
    const payload = {
      app: "RAYSTRA",
      platform: target === "windows" ? "Windows PC & Laptop" : "Android Mobile / Play Store",
      companion: "Maruti",
      taskDrivenMotionOnly: true,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = target === "windows" ? "RAYSTRA-Windows-App.json" : "RAYSTRA-Android-PlayStore.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusNote(
      target === "windows"
        ? "RAYSTRA Windows PC / Laptop package info downloaded."
        : "RAYSTRA Android / Play Store package info downloaded."
    );
  };

  return (
    <section
      id="raystra-app-download"
      style={{
        maxWidth: 1200,
        margin: "28px auto 12px",
        padding: "0 16px",
        display: "grid",
        gap: 18,
      }}
    >
      {/* Solo Maruti Companion Stage + Voice/Task Console */}
      <div
        style={{
          borderRadius: 18,
          border: "1px solid rgba(255,255,255,0.1)",
          background: "#0a0f1c",
          padding: 18,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 18,
        }}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <div
            style={{
              minHeight: 335,
              borderRadius: 14,
              border: "1px solid rgba(251,146,60,0.22)",
              background: "radial-gradient(circle at 50% 42%, rgba(234,88,12,0.16), rgba(3,7,18,0.96) 74%)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              padding: "14px 8px 12px",
              overflow: "hidden",
            }}
          >
            <div style={{ transform: `translateX(${walkX}px)`, transition: "transform 75ms linear" }}>
              <RaystraAvatarCharacter
                avatarId="maruti"
                mood={mood}
                action={speaking ? "talk" : action}
                taskActive={taskActive}
                speaking={speaking}
                scale={0.96}
                selected={true}
                onClick={() => speakMaruti(RAYSTRA_AVATARS.maruti.voiceStyle.greeting)}
              />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5, color: "#94a3b8" }}>
            <span>{taskActive ? "Maruti is executing your task..." : "Standing by — moves & speaks when given a task."}</span>
            <button
              type="button"
              onClick={() => speakMaruti(RAYSTRA_AVATARS.maruti.voiceStyle.greeting)}
              style={{
                padding: "5px 10px",
                borderRadius: 8,
                border: "1px solid rgba(251,146,60,0.45)",
                background: "rgba(251,146,60,0.14)",
                color: "#fed7aa",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Volume2 size={12} /> Voice
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gap: 10, alignContent: "space-between" }}>
          <div style={{ height: 260, overflowY: "auto", display: "grid", gap: 8, alignContent: "start", paddingRight: 4 }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: "9px 12px",
                  borderRadius: 12,
                  background: m.role === "user" ? "rgba(223,194,123,0.14)" : "rgba(251,146,60,0.1)",
                  border: m.role === "user" ? "1px solid rgba(223,194,123,0.3)" : "1px solid rgba(251,146,60,0.25)",
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: m.role === "user" ? "#fef3c7" : "#fdba74", marginBottom: 2 }}>
                  {m.role === "user" ? "You" : "Maruti"}
                </div>
                <div>{m.text}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {[
                "Is line ko easy animation se samjhao",
                "Excel, Tally Prime & finance plan banao",
                "3D game & cutscene create karo",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void runTask(q)}
                  style={{
                    padding: "4px 9px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.03)",
                    color: "#cbd5e1",
                    fontSize: 11,
                    cursor: "pointer",
                  }}
                >
                  <Wand2 size={10} style={{ display: "inline", marginRight: 4 }} />
                  {q}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={startMic}
                style={{
                  padding: "0 12px",
                  borderRadius: 10,
                  border: listening ? "1px solid #ef4444" : "1px solid rgba(251,146,60,0.45)",
                  background: listening ? "rgba(239,68,68,0.2)" : "rgba(251,146,60,0.14)",
                  color: "#fff",
                  cursor: "pointer",
                }}
              >
                {listening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void runTask();
                }}
                placeholder="Maruti ko task bolo ya likho — Study, Business, Finance, Game..."
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: "#060913",
                  color: "#f8fafc",
                  fontSize: 13,
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void runTask()}
                style={{
                  padding: "0 15px",
                  borderRadius: 10,
                  border: 0,
                  background: "#fb923c",
                  color: "#090502",
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Send size={14} /> Run
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* App Download Strip Above Footer */}
      <div
        style={{
          borderRadius: 16,
          border: "1px solid rgba(223,194,123,0.3)",
          background: "linear-gradient(135deg, rgba(17,24,39,0.96), rgba(8,13,26,0.98))",
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#dfc27b", textTransform: "uppercase", letterSpacing: "0.08em", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Sparkles size={12} /> RAYSTRA App · PC, Laptop &amp; Mobile
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#f8fafc" }}>
            Download RAYSTRA App for Windows PC/Laptop &amp; Android Play Store
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            type="button"
            onClick={() => triggerDownload("windows")}
            style={{
              padding: "10px 15px",
              borderRadius: 11,
              border: "1px solid rgba(223,194,123,0.5)",
              background: "linear-gradient(135deg, #dfc27b, #b6923f)",
              color: "#080b12",
              fontWeight: 800,
              fontSize: 12.5,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <Monitor size={15} /> Download for PC / Laptop
          </button>
          <button
            type="button"
            onClick={() => triggerDownload("android")}
            style={{
              padding: "10px 15px",
              borderRadius: 11,
              border: "1px solid rgba(52,211,153,0.45)",
              background: "rgba(52,211,153,0.14)",
              color: "#d1fae5",
              fontWeight: 800,
              fontSize: 12.5,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <Smartphone size={15} /> Download for Mobile (Play Store)
          </button>
        </div>
      </div>

      {statusNote && (
        <div style={{ fontSize: 12, color: "#bae6fd", padding: "8px 12px", borderRadius: 10, background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.25)" }}>
          {statusNote}
        </div>
      )}
    </section>
  );
}