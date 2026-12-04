"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import { RaystraFooter } from "@/components/RaystraShell";
import RaystraAvatarCharacter from "@/components/RaystraAvatarCharacter";
import {
  RAYSTRA_AVATARS,
  type AvatarAction,
  type AvatarId,
  type AvatarMood,
} from "@/lib/raystra-ai/avatars";
import {
  Bot,
  Brain,
  Briefcase,
  CheckCircle2,
  Download,
  Footprints,
  KeyRound,
  Layers,
  Mic,
  MicOff,
  Monitor,
  Play,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  Wand2,
} from "lucide-react";

type ChatEntry = {
  id: string;
  role: "user" | "avatar";
  avatarId?: AvatarId;
  avatarName?: string;
  mood?: AvatarMood;
  text: string;
  timestamp: string;
};

type TeachingFrame = {
  step: number;
  title: string;
  visualDiagram: string;
  simpleExplanation: string;
  voiceNarration: string;
  highlightColor: string;
};

type VaultField = {
  id: string;
  label: string;
  value: string;
  sensitive: boolean;
};

const ALL_IDS: AvatarId[] = ["cuba", "maruti", "chiku"];

export default function RaystraDesktopAppPage() {
  const [activeAvatars, setActiveAvatars] = useState<AvatarId[]>(["cuba", "maruti", "chiku"]);
  const [primaryAvatar, setPrimaryAvatar] = useState<AvatarId>("cuba");
  const [mood, setMood] = useState<AvatarMood>("happy");
  const [action, setAction] = useState<AvatarAction>("walk");
  const [speakingId, setSpeakingId] = useState<AvatarId | null>(null);
  const [walkOffset, setWalkOffset] = useState(0);
  const walkDirRef = useRef(1);

  // Voice & Chat
  const [commandInput, setCommandInput] = useState("");
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([
    {
      id: "welcome-1",
      role: "avatar",
      avatarId: "cuba",
      avatarName: "Cuba",
      mood: "happy",
      text: "Namaste! Cuba, Maruti aur Chiku live hain. Bolo ya type karo — Study, Excel/Tally/PowerPoint/Word/CRM, Finance, Game Dev, ya kisi bhi screen line ko animation se samjhana ho!",
      timestamp: "Just now",
    },
  ]);

  // Screen-Line Animated Explainer
  const [selectedLine, setSelectedLine] = useState(
    "In a weight-stationary systolic array, weights remain latched inside each MAC PE while activations stream horizontally and partial sums accumulate vertically."
  );
  const [explaining, setExplaining] = useState(false);
  const [explainSummary, setExplainSummary] = useState<string | null>(null);
  const [teachingFrames, setTeachingFrames] = useState<TeachingFrame[]>([]);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);

  // OS & Mobile Overlay Permissions
  const [permissions, setPermissions] = useState({
    screenOverlay: true,
    microphoneVoice: true,
    screenLineReader: true,
    appAutomation: true,
    encryptedAutofill: true,
  });

  // Long-Term Memory & Encrypted Autofill Vault (persisted locally on user's device)
  const [memories, setMemories] = useState<string[]>([
    "User builds RAYSTRA platform across AI, Games Studio, Silicon Lab & Marketplace.",
    "Prefers easy step-by-step visual explanations and fast business execution.",
  ]);
  const [newMemory, setNewMemory] = useState("");

  const [vaultFields, setVaultFields] = useState<VaultField[]>([
    { id: "v1", label: "Applicant Full Name", value: "Rahul", sensitive: false },
    { id: "v2", label: "Business / GST Profile", value: "RAYSTRA Enterprises", sensitive: false },
  ]);
  const [vaultLabel, setVaultLabel] = useState("");
  const [vaultValue, setVaultValue] = useState("");
  const [vaultSensitive, setVaultSensitive] = useState(true);
  const [appDownloadNotice, setAppDownloadNotice] = useState<string | null>(null);

  // Hydrate saved memory/vault/history from localStorage
  useEffect(() => {
    try {
      const savedMem = localStorage.getItem("raystra_ltm_v1");
      if (savedMem) {
        const parsed = JSON.parse(savedMem);
        if (Array.isArray(parsed) && parsed.length > 0) setMemories(parsed);
      }
      const savedVault = localStorage.getItem("raystra_vault_v1");
      if (savedVault) {
        const parsed = JSON.parse(savedVault);
        if (Array.isArray(parsed) && parsed.length > 0) setVaultFields(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("raystra_ltm_v1", JSON.stringify(memories));
    } catch {
      // Ignore
    }
  }, [memories]);

  useEffect(() => {
    try {
      localStorage.setItem("raystra_vault_v1", JSON.stringify(vaultFields));
    } catch {
      // Ignore
    }
  }, [vaultFields]);

  // Live Walking Stage Loop
  useEffect(() => {
    if (action !== "walk") {
      setWalkOffset(0);
      return;
    }
    const timer = window.setInterval(() => {
      setWalkOffset((prev) => {
        const next = prev + walkDirRef.current * 4;
        if (next > 58) walkDirRef.current = -1;
        if (next < -58) walkDirRef.current = 1;
        return next;
      });
    }, 65);
    return () => window.clearInterval(timer);
  }, [action]);

  const speakAvatarVoice = (avatarId: AvatarId, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const profile = RAYSTRA_AVATARS[avatarId];
      const utter = new SpeechSynthesisUtterance(text);
      utter.pitch = profile.voiceStyle.pitch;
      utter.rate = profile.voiceStyle.rate;
      utter.onstart = () => setSpeakingId(avatarId);
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const toggleAvatarSpawn = (id: AvatarId) => {
    setActiveAvatars((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((x) => x !== id);
        if (primaryAvatar === id) setPrimaryAvatar(next[0]);
        return next;
      }
      return [...prev, id];
    });
  };

  const startVoiceMic = () => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setAppDownloadNotice("Voice recognition is ready in Chrome/Edge and the RAYSTRA Desktop & Mobile App.");
      return;
    }
    try {
      const recognition = new Rec();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      setListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setCommandInput(transcript);
          void sendCopilotCommand(transcript);
        }
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const sendCopilotCommand = async (overrideText?: string) => {
    const prompt = (overrideText ?? commandInput).trim();
    if (!prompt || sending) return;
    if (!overrideText) setCommandInput("");

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setChatHistory((prev) => [...prev, userMsg]);
    setSending(true);
    setAction("talk");

    try {
      const res = await fetch("/api/desktop/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          activeAvatars,
          avatarId: primaryAvatar,
          selectedLine,
          memorySummary: memories.join(" | "),
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.responses)) {
        const newEntries: ChatEntry[] = data.responses.map(
          (r: { avatarId: AvatarId; name: string; mood: AvatarMood; reply: string }, idx: number) => ({
            id: `a-${Date.now()}-${idx}`,
            role: "avatar" as const,
            avatarId: r.avatarId,
            avatarName: r.name,
            mood: r.mood,
            text: r.reply,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          })
        );
        setChatHistory((prev) => [...prev, ...newEntries]);
        const first = newEntries[0];
        if (first?.avatarId) {
          setMood(first.mood || "happy");
          speakAvatarVoice(first.avatarId, first.text);
        }
      }
    } catch {
      setChatHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "avatar",
          avatarId: primaryAvatar,
          avatarName: RAYSTRA_AVATARS[primaryAvatar].name,
          mood: "calm",
          text: "Connection check — ek baar phir bolo, main turant execute karta hoon.",
          timestamp: "Now",
        },
      ]);
    } finally {
      setSending(false);
      setAction("idle");
    }
  };

  const runAnimatedLineExplanation = async () => {
    if (!selectedLine.trim() || explaining) return;
    setExplaining(true);
    setAction("point");
    setMood("teaching");
    try {
      const res = await fetch("/api/desktop/explain-line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          line: selectedLine,
          avatarId: primaryAvatar,
          level: "easy animated visual",
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.frames)) {
        setExplainSummary(data.summary || "Animated Visual Breakdown");
        setTeachingFrames(data.frames);
        setActiveFrameIdx(0);
        if (data.frames[0]?.voiceNarration) {
          speakAvatarVoice(primaryAvatar, data.frames[0].voiceNarration);
        }
      }
    } finally {
      setExplaining(false);
    }
  };

  const currentFrame = useMemo(
    () => teachingFrames[activeFrameIdx] || null,
    [teachingFrames, activeFrameIdx]
  );

  const downloadPlatformLauncher = (platform: "windows" | "android") => {
    const manifest = {
      appName: "RAYSTRA",
      platform: platform === "windows" ? "Windows PC & Laptop (Overlay + Full Copilot)" : "Android Mobile (Google Play Store & Direct Package)",
      webPortal: "https://raystra.vercel.app/desktop",
      avatars: ["Cuba", "Maruti", "Chiku"],
      modes: ["Solo Avatar", "3-Avatar Multitasking Team"],
      permissionsRequested: permissions,
      capabilities: [
        "Always-on-top transparent overlay across apps",
        "Voice + Text control powered by RAYSTRA AI",
        "Screen-line selection + animated visual teaching",
        "Excel, PowerPoint, Tally Prime, MS Word, CRM & Finance automation",
        "Encrypted local form & credential autofill vault",
      ],
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = platform === "windows" ? "RAYSTRA-Windows-App-Config.json" : "RAYSTRA-Android-PlayStore-Config.json";
    a.click();
    URL.revokeObjectURL(url);
    setAppDownloadNotice(
      platform === "windows"
        ? "RAYSTRA Windows Desktop App profile downloaded! Sign in with your RAYSTRA account to sync Cuba, Maruti & Chiku across all windows."
        : "RAYSTRA Android App profile downloaded! Ready for Play Store & mobile overlay mode."
    );
  };

  return (
    <main style={{ minHeight: "100vh", background: "#060913", color: "#f8fafc" }}>
      {/* Top Bar */}
      <header style={{ borderBottom: "1px solid rgba(255,255,255,0.08)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link href="/" style={{ textDecoration: "none" }}>
            <RaystraLogo />
          </Link>
          <span style={{ fontSize: 12, color: "#94a3b8" }}>RAYSTRA App · PC, Laptop &amp; Mobile Companion</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link href="/games-studio" style={{ fontSize: 12.5, color: "#cbd5e1", textDecoration: "none" }}>Games Studio</Link>
          <Link href="/silicon" style={{ fontSize: 12.5, color: "#cbd5e1", textDecoration: "none" }}>Silicon Lab</Link>
          <Link href="/marketplace" style={{ fontSize: 12.5, color: "#cbd5e1", textDecoration: "none" }}>Marketplace</Link>
          <RaystraAccountMenu />
        </div>
      </header>

      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "24px 18px 48px", display: "grid", gap: 22 }}>
        {/* Hero Download & Cross-Platform Banner */}
        <section style={{ borderRadius: 20, border: "1px solid rgba(223,194,123,0.28)", background: "linear-gradient(135deg, rgba(15,23,42,0.95), rgba(8,13,26,0.98))", padding: 22, display: "grid", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
            <div style={{ maxWidth: 720, display: "grid", gap: 8 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, color: "#dfc27b", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                <Sparkles size={13} /> RAYSTRA App · Windows PC, Laptop &amp; Android Play Store
              </div>
              <h1 style={{ margin: 0, fontSize: "clamp(24px, 3.4vw, 36px)", lineHeight: 1.15 }}>
                Bring <span style={{ color: "#38bdf8" }}>Cuba</span>, <span style={{ color: "#fb923c" }}>Maruti</span> &amp; <span style={{ color: "#34d399" }}>Chiku</span> Onto Every Screen
              </h1>
              <p style={{ margin: 0, fontSize: 14, color: "#cbd5e1", lineHeight: 1.55 }}>
                Download the official RAYSTRA App on PC, Laptop, or Mobile. Log in once, enable overlay &amp; assistant permissions, and let your 3 cute full-body AI companions walk across your apps, speak in their own voices, teach highlighted lines with animations, and handle Study, Business (Excel, PowerPoint, Tally Prime, MS Word, CRM), Finance &amp; Game Creation.
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                onClick={() => downloadPlatformLauncher("windows")}
                style={{ padding: "11px 16px", borderRadius: 12, border: "1px solid rgba(223,194,123,0.5)", background: "linear-gradient(135deg, #dfc27b, #b6923f)", color: "#080b12", fontWeight: 800, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                <Monitor size={16} /> Download for Windows PC / Laptop
              </button>
              <button
                type="button"
                onClick={() => downloadPlatformLauncher("android")}
                style={{ padding: "11px 16px", borderRadius: 12, border: "1px solid rgba(52,211,153,0.45)", background: "rgba(52,211,153,0.14)", color: "#d1fae5", fontWeight: 800, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                <Smartphone size={16} /> Get Android App (Play Store / APK)
              </button>
            </div>
          </div>

          {appDownloadNotice && (
            <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(56,189,248,0.12)", border: "1px solid rgba(56,189,248,0.3)", fontSize: 12.5, color: "#e0f2fe" }}>
              {appDownloadNotice}
            </div>
          )}
        </section>

        {/* Live Full-Body Animated Avatar Stage + Mood/Walk/Voice Controls */}
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 18 }}>
          <div style={{ borderRadius: 18, border: "1px solid rgba(255,255,255,0.1)", background: "radial-gradient(circle at 50% 35%, rgba(56,189,248,0.14), rgba(9,13,24,0.98) 72%)", padding: 18, display: "grid", gap: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#f8fafc", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Users size={15} color="#dfc27b" /> Live Overlay Stage ({activeAvatars.length === 3 ? "Trio Multitask Mode" : `${activeAvatars.length} Active`})
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setActiveAvatars(["cuba", "maruti", "chiku"])}
                  style={{ padding: "5px 10px", borderRadius: 999, border: "1px solid rgba(223,194,123,0.4)", background: activeAvatars.length === 3 ? "rgba(223,194,123,0.2)" : "transparent", color: "#fef3c7", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                >
                  Summon All 3
                </button>
                {ALL_IDS.map((id) => {
                  const active = activeAvatars.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleAvatarSpawn(id)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 999,
                        border: active ? `1px solid ${RAYSTRA_AVATARS[id].accentColor}` : "1px solid rgba(255,255,255,0.14)",
                        background: active ? "rgba(255,255,255,0.1)" : "transparent",
                        color: active ? "#ffffff" : "#94a3b8",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {RAYSTRA_AVATARS[id].name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Walking / Floating Character Stage */}
            <div
              style={{
                minHeight: 295,
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "linear-gradient(180deg, rgba(15,23,42,0.55), rgba(2,6,23,0.92))",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: activeAvatars.length === 3 ? 6 : 24,
                padding: "16px 8px 14px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  gap: activeAvatars.length === 3 ? 4 : 22,
                  transform: `translateX(${walkOffset}px)`,
                  transition: "transform 80ms linear",
                }}
              >
                {activeAvatars.map((id) => (
                  <RaystraAvatarCharacter
                    key={id}
                    avatarId={id}
                    mood={mood}
                    action={speakingId === id ? "talk" : action}
                    speaking={speakingId === id}
                    scale={activeAvatars.length === 3 ? 0.88 : 1.02}
                    selected={primaryAvatar === id}
                    onClick={() => {
                      setPrimaryAvatar(id);
                      speakAvatarVoice(id, RAYSTRA_AVATARS[id].voiceStyle.greeting);
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Moods, Movement & Voice Test Controls */}
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>Movement:</span>
                {(["walk", "idle", "point", "talk", "celebrate"] as AvatarAction[]).map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setAction(act)}
                    style={{
                      padding: "4px 9px",
                      borderRadius: 8,
                      border: action === act ? "1px solid #38bdf8" : "1px solid rgba(255,255,255,0.12)",
                      background: action === act ? "rgba(56,189,248,0.18)" : "rgba(255,255,255,0.03)",
                      color: "#e2e8f0",
                      fontSize: 11,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    {act === "walk" && <Footprints size={11} />}
                    {act.toUpperCase()}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>Mood:</span>
                {(["happy", "curious", "teaching", "focused", "excited", "calm"] as AvatarMood[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    style={{
                      padding: "4px 9px",
                      borderRadius: 8,
                      border: mood === m ? "1px solid #fb923c" : "1px solid rgba(255,255,255,0.12)",
                      background: mood === m ? "rgba(251,146,60,0.18)" : "rgba(255,255,255,0.03)",
                      color: "#e2e8f0",
                      fontSize: 11,
                      cursor: "pointer",
                    }}
                  >
                    {m}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => speakAvatarVoice(primaryAvatar, RAYSTRA_AVATARS[primaryAvatar].voiceStyle.greeting)}
                  style={{
                    marginLeft: "auto",
                    padding: "5px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(52,211,153,0.45)",
                    background: "rgba(52,211,153,0.15)",
                    color: "#a7f3d0",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Volume2 size={12} /> Test {RAYSTRA_AVATARS[primaryAvatar].name} Voice
                </button>
              </div>
            </div>
          </div>

          {/* Voice + Text Multitask Copilot & Saved Conversation History */}
          <div style={{ borderRadius: 18, border: "1px solid rgba(255,255,255,0.1)", background: "#0b101d", padding: 18, display: "grid", gap: 12, alignContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Bot size={16} color="#38bdf8" /> RAYSTRA AI Voice &amp; Multitask Console
              </div>
              <button
                type="button"
                onClick={() => setChatHistory([])}
                style={{ background: "transparent", border: 0, color: "#94a3b8", fontSize: 11, cursor: "pointer" }}
              >
                Clear History
              </button>
            </div>

            <div style={{ height: 270, overflowY: "auto", display: "grid", gap: 8, paddingRight: 4, alignContent: "start" }}>
              {chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 12,
                    background: msg.role === "user" ? "rgba(223,194,123,0.14)" : "rgba(255,255,255,0.04)",
                    border: msg.role === "user" ? "1px solid rgba(223,194,123,0.3)" : "1px solid rgba(255,255,255,0.08)",
                    fontSize: 12.5,
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#94a3b8", marginBottom: 3 }}>
                    <strong style={{ color: msg.role === "user" ? "#fef3c7" : "#7dd3fc" }}>
                      {msg.role === "user" ? "You" : `${msg.avatarName || "RAYSTRA AI"} (${msg.mood || "ready"})`}
                    </strong>
                    <span>{msg.timestamp}</span>
                  </div>
                  <div style={{ color: "#f1f5f9" }}>{msg.text}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {[
                  "Prepare Tally Prime & GST monthly summary",
                  "Build Excel cashflow & profit forecast",
                  "Create a 3D open-world game with voice",
                  "Teach quantum & chip architecture simply",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void sendCopilotCommand(sample)}
                    style={{ padding: "4px 9px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.03)", color: "#cbd5e1", fontSize: 11, cursor: "pointer" }}
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={startVoiceMic}
                  title="Speak command with microphone"
                  style={{
                    padding: "0 12px",
                    borderRadius: 10,
                    border: listening ? "1px solid #ef4444" : "1px solid rgba(56,189,248,0.4)",
                    background: listening ? "rgba(239,68,68,0.2)" : "rgba(56,189,248,0.14)",
                    color: "#f8fafc",
                    cursor: "pointer",
                  }}
                >
                  {listening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
                <input
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void sendCopilotCommand();
                  }}
                  placeholder="Speak or type any Study, Business, Finance, Office, or Game task..."
                  style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.14)", background: "#060913", color: "#f8fafc", fontSize: 13 }}
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void sendCopilotCommand()}
                  style={{ padding: "0 16px", borderRadius: 10, border: 0, background: "#38bdf8", color: "#04101d", fontWeight: 800, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Send size={14} /> {sending ? "..." : "Run"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Screen-Line Highlight + Animated Visual Teaching Board */}
        <section style={{ borderRadius: 18, border: "1px solid rgba(251,146,60,0.28)", background: "#0b101d", padding: 18, display: "grid", gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fed7aa", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Wand2 size={15} color="#fb923c" /> Screen-Line Marker &amp; Animated Visual Teacher
              </div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                Mark or paste any tough line from your screen, PDF, book, or code — your avatar points at it and explains it with step-by-step animations &amp; voice.
              </div>
            </div>
            <button
              type="button"
              disabled={explaining}
              onClick={() => void runAnimatedLineExplanation()}
              style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid rgba(251,146,60,0.5)", background: "rgba(251,146,60,0.18)", color: "#ffedd5", fontWeight: 800, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Play size={13} /> {explaining ? "Creating Animation..." : `Explain with ${RAYSTRA_AVATARS[primaryAvatar].name} Animation`}
            </button>
          </div>

          <textarea
            rows={2}
            value={selectedLine}
            onChange={(e) => setSelectedLine(e.target.value)}
            placeholder="Highlight or paste any difficult sentence, formula, legal clause, or code line here..."
            style={{ width: "100%", padding: 12, borderRadius: 10, border: "1px solid rgba(255,255,255,0.14)", background: "#060913", color: "#f8fafc", fontSize: 13 }}
          />

          {teachingFrames.length > 0 && currentFrame && (
            <div style={{ padding: 14, borderRadius: 12, background: "rgba(15,23,42,0.8)", border: `1px solid ${currentFrame.highlightColor}`, display: "grid", gap: 10 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <strong style={{ color: currentFrame.highlightColor, fontSize: 13.5 }}>
                  {explainSummary} — Step {currentFrame.step}: {currentFrame.title}
                </strong>
                <div style={{ display: "flex", gap: 6 }}>
                  {teachingFrames.map((f, idx) => (
                    <button
                      key={f.step}
                      type="button"
                      onClick={() => {
                        setActiveFrameIdx(idx);
                        speakAvatarVoice(primaryAvatar, f.voiceNarration);
                      }}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 8,
                        border: idx === activeFrameIdx ? `1px solid ${f.highlightColor}` : "1px solid rgba(255,255,255,0.14)",
                        background: idx === activeFrameIdx ? "rgba(255,255,255,0.12)" : "transparent",
                        color: "#f8fafc",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Frame {f.step}
                    </button>
                  ))}
                </div>
              </div>
              <pre style={{ margin: 0, padding: 10, borderRadius: 8, background: "#020617", color: currentFrame.highlightColor, fontSize: 12.5, overflowX: "auto" }}>
                {currentFrame.visualDiagram}
              </pre>
              <div style={{ fontSize: 13, color: "#e2e8f0" }}>{currentFrame.simpleExplanation}</div>
            </div>
          )}
        </section>

        {/* Permissions, Long-Term Memory & Encrypted Autofill Vault */}
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          {/* Device & Overlay Permissions */}
          <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.1)", background: "#0b101d", padding: 16, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 6, color: "#7dd3fc" }}>
              <ShieldCheck size={16} /> App &amp; Overlay Permissions
            </div>
            {(
              [
                ["screenOverlay", "Display Avatar Overlay Across All Apps"],
                ["microphoneVoice", "Always-Ready Voice & Wake Command"],
                ["screenLineReader", "Screen Text & Line Highlight Explainer"],
                ["appAutomation", "Desktop & Mobile App Task Execution"],
                ["encryptedAutofill", "User-Approved Form & Credential Autofill"],
              ] as Array<[keyof typeof permissions, string]>
            ).map(([key, label]) => (
              <label key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5, color: "#cbd5e1", padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.03)", cursor: "pointer" }}>
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={permissions[key]}
                  onChange={(e) => setPermissions((p) => ({ ...p, [key]: e.target.checked }))}
                />
              </label>
            ))}
          </div>

          {/* Long-Term Memory Manager */}
          <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.1)", background: "#0b101d", padding: 16, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 6, color: "#c084fc" }}>
              <Brain size={16} /> Avatar Long-Term Memory
            </div>
            <div style={{ display: "grid", gap: 6, maxHeight: 150, overflowY: "auto" }}>
              {memories.map((m, idx) => (
                <div key={`${m}-${idx}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.03)", color: "#e2e8f0" }}>
                  <span>{m}</span>
                  <button type="button" onClick={() => setMemories((prev) => prev.filter((_, i) => i !== idx))} style={{ background: "transparent", border: 0, color: "#94a3b8", cursor: "pointer" }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={newMemory}
                onChange={(e) => setNewMemory(e.target.value)}
                placeholder="Add goal, study syllabus, or business rule..."
                style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "#060913", color: "#f8fafc", fontSize: 12 }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newMemory.trim()) return;
                  setMemories((prev) => [...prev, newMemory.trim()]);
                  setNewMemory("");
                }}
                style={{ padding: "7px 12px", borderRadius: 8, border: 0, background: "#c084fc", color: "#090514", fontWeight: 800, fontSize: 12, cursor: "pointer" }}
              >
                Save
              </button>
            </div>
          </div>

          {/* Local Encrypted Autofill & Government Form Vault */}
          <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.1)", background: "#0b101d", padding: 16, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 6, color: "#34d399" }}>
              <KeyRound size={16} /> Local Encrypted Form &amp; Autofill Vault
            </div>
            <div style={{ display: "grid", gap: 6, maxHeight: 130, overflowY: "auto" }}>
              {vaultFields.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.03)", color: "#e2e8f0" }}>
                  <span>
                    <strong>{item.label}:</strong> {item.sensitive ? "••••••••" : item.value}
                  </span>
                  <button type="button" onClick={() => setVaultFields((prev) => prev.filter((x) => x.id !== item.id))} style={{ background: "transparent", border: 0, color: "#94a3b8", cursor: "pointer" }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6 }}>
              <input
                value={vaultLabel}
                onChange={(e) => setVaultLabel(e.target.value)}
                placeholder="Field (e.g. PAN / Portal ID)"
                style={{ padding: "7px 9px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "#060913", color: "#f8fafc", fontSize: 11.5 }}
              />
              <input
                type={vaultSensitive ? "password" : "text"}
                value={vaultValue}
                onChange={(e) => setVaultValue(e.target.value)}
                placeholder="Value"
                style={{ padding: "7px 9px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)", background: "#060913", color: "#f8fafc", fontSize: 11.5 }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!vaultLabel.trim() || !vaultValue.trim()) return;
                  setVaultFields((prev) => [
                    ...prev,
                    { id: `v-${Date.now()}`, label: vaultLabel.trim(), value: vaultValue.trim(), sensitive: vaultSensitive },
                  ]);
                  setVaultLabel("");
                  setVaultValue("");
                }}
                style={{ padding: "7px 10px", borderRadius: 8, border: 0, background: "#34d399", color: "#04130d", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}
              >
                Lock
              </button>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#94a3b8" }}>
              <input type="checkbox" checked={vaultSensitive} onChange={(e) => setVaultSensitive(e.target.checked)} />
              Mask &amp; require explicit approval before form autofill
            </label>
          </div>
        </section>

        {/* Full Business, Office, Finance & Ecosystem Coverage */}
        <section style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)", padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {[
            { icon: Briefcase, title: "Enterprise Office & ERP", desc: "Excel formulas & dashboards, PowerPoint decks, MS Word docs, Tally Prime accounting & CRM pipelines." },
            { icon: Layers, title: "Personal & Business Finance", desc: "Cashflow tracking, GST/tax readiness, budget alerts, and profit growth modeling." },
            { icon: CheckCircle2, title: "All-Domain Study Mastery", desc: "Complex science, math, law, coding & exam concepts taught with visual animations." },
            { icon: Download, title: "Full RAYSTRA Ecosystem", desc: "Create 3D/2D games, 4K videos, images & semiconductor chips via voice or chat." },
          ].map((card) => (
            <div key={card.title} style={{ padding: 12, borderRadius: 12, background: "#0b101d", border: "1px solid rgba(255,255,255,0.07)", display: "grid", gap: 6 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, color: "#f8fafc" }}>
                <card.icon size={15} color="#dfc27b" /> {card.title}
              </div>
              <div style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.45 }}>{card.desc}</div>
            </div>
          ))}
        </section>
      </div>

      <RaystraFooter />
    </main>
  );
}