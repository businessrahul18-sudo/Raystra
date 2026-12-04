"use client";
import RaystraMarkdown from "./RaystraMarkdown";

import RaystraLogo from "@/components/RaystraLogo";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Check,
  History,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

type Listing = {
  id: string;
  title: string;
  category: string;
  price: number | string;
  currency: string;
  city?: string | null;
  country?: string | null;
  image_urls?: string[] | null;
  condition?: string | null;
  seller_verification_status?: string;
};

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  listings?: Listing[];
  destination?: string | null;
  actionLabel?: string | null;
};

type ChatThread = {
  id: string;
  title: string;
  pinned?: boolean;
  updatedAt: number;
  messages: Message[];
};

const THREADS_STORAGE_KEY = "raystra_chat_threads_v1";
const ACTIVE_THREAD_KEY = "raystra_active_thread_id_v1";
const USER_PROFILE_ID_KEY = "raystra_ai_user_profile_id";

function getUserProfileId(): string {
  if (typeof window === "undefined") return "default";
  let id = window.localStorage.getItem(USER_PROFILE_ID_KEY);
  if (!id) {
    id = `rs_user_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    window.localStorage.setItem(USER_PROFILE_ID_KEY, id);
  }
  return id;
}

function createThreadId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeThreadTitle(firstPrompt: string): string {
  const clean = firstPrompt.replace(/\s+/g, " ").trim();
  if (!clean) return "New chat";
  return clean.length > 44 ? `${clean.slice(0, 44)}…` : clean;
}

function formatRelativeTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function RaystraHomeChat({ compact = false }: { compact?: boolean }) {
  void compact;
  const router = useRouter();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [longTermContext, setLongTermContext] = useState<string[]>([]);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );
  const messages = useMemo(() => activeThread?.messages ?? [], [activeThread]);

  // Load saved threads + active thread from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(THREADS_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as ChatThread[]) : [];
      const valid = Array.isArray(parsed) ? parsed.filter((t) => t && typeof t.id === "string") : [];
      setThreads(valid);
      const savedActive = window.localStorage.getItem(ACTIVE_THREAD_KEY) || "";
      if (savedActive && valid.some((t) => t.id === savedActive)) {
        setActiveThreadId(savedActive);
      }
    } catch {
      // Ignore corrupt local history
    }
  }, []);

  // Persist threads & activeThreadId in localStorage whenever updated
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 80)));
      if (activeThreadId) {
        window.localStorage.setItem(ACTIVE_THREAD_KEY, activeThreadId);
      } else {
        window.localStorage.removeItem(ACTIVE_THREAD_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, [threads, activeThreadId]);

  // Hydrate long-term semantic memory + remote episodic recovery if local threads are empty
  useEffect(() => {
    let cancelled = false;
    const profileId = getUserProfileId();
    async function hydrateMemory() {
      try {
        const res = await fetch(`/api/ai/memory?sessionId=${encodeURIComponent(profileId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const semanticNotes = Array.isArray(data.semantic)
          ? data.semantic
              .map((s: { topic?: string; claim?: string }) => `${s.topic || "Note"}: ${s.claim || ""}`)
              .filter(Boolean)
          : [];
        setLongTermContext(semanticNotes.slice(0, 8));

        if (Array.isArray(data.episodic) && data.episodic.length > 0) {
          setThreads((prev) => {
            if (prev.length > 0) return prev;
            const recoveredMsgs: Message[] = data.episodic
              .slice()
              .reverse()
              .map((item: { role?: string; content?: string }, idx: number) => ({
                id: Date.now() + idx,
                role: item.role === "assistant" ? "assistant" : "user",
                text: String(item.content || ""),
              }))
              .filter((m: Message) => m.text.trim().length > 0);
            if (recoveredMsgs.length === 0) return prev;
            const recoveredId = createThreadId();
            setActiveThreadId(recoveredId);
            return [
              {
                id: recoveredId,
                title: makeThreadTitle(recoveredMsgs[0].text),
                updatedAt: Date.now(),
                messages: recoveredMsgs,
              },
            ];
          });
        }
      } catch {
        // Non-blocking memory hydration
      }
    }
    void hydrateMemory();
    const triggerRaystraMedia = async (promptText: string, modality: "image" | "video" | "audio" | "3d" | "world_360" | "hologram_4k" = "video") => {
    try {
      const res = await fetch("/api/media/wangp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText, modality, mode: "auto" }),
      });
      return await res.json();
    } catch {
      return null;
    }
  };
  void triggerRaystraMedia;

  return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, busy]);

  async function persistMemoryTurn(
    userText: string,
    assistantText: string,
    threadId: string,
    profileId: string
  ) {
    try {
      await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: "episodic",
          session_id: profileId,
          role: "user",
          content: userText,
          provider: "raystra-web",
          model: threadId,
        }),
      });
      await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: "episodic",
          session_id: profileId,
          role: "assistant",
          content: assistantText,
          provider: "raystra-web",
          model: threadId,
        }),
      });
      if (
        /remember|yaad|my name|mera naam|prefer|project|game|budget|i am|building|channel|buy|sell|car|jet|villa/i.test(
          userText
        )
      ) {
        await fetch("/api/ai/memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tier: "semantic",
            topic: "User Long-Term Memory",
            claim: userText.slice(0, 300),
            epistemic_status: "established_fact",
            confidence: 0.92,
            tags: ["long-term", profileId, threadId],
          }),
        });
        setLongTermContext((prev) =>
          [`User Long-Term Memory: ${userText.slice(0, 160)}`, ...prev].slice(0, 8)
        );
      }
    } catch {
      // Non-blocking remote persistence
    }
  }

  async function send(value = input) {
    const message = value.trim();
    if (!message || busy) return;

    const profileId = getUserProfileId();
    let targetThreadId = activeThreadId;
    const userMsg: Message = { id: Date.now(), role: "user", text: message };

    if (!targetThreadId || !threads.some((t) => t.id === targetThreadId)) {
      targetThreadId = createThreadId();
      const newThread: ChatThread = {
        id: targetThreadId,
        title: makeThreadTitle(message),
        updatedAt: Date.now(),
        messages: [userMsg],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(targetThreadId);
    } else {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                title: t.messages.length === 0 ? makeThreadTitle(message) : t.title,
                updatedAt: Date.now(),
                messages: [...t.messages, userMsg],
              }
            : t
        )
      );
    }

    const memoryPrefix =
      longTermContext.length > 0
        ? [{ role: "system", content: `Long-term user memory:\n${longTermContext.join("\n")}` }]
        : [];
    const history = [
      ...memoryPrefix,
      ...messages.slice(-14).map((m) => ({ role: m.role, content: m.text })),
    ];

    setInput("");
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/ai/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history, sessionId: profileId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "RAYSTRA AI could not respond.");
      const replyText = data.reply || "Ready.";
      const assistantMsg: Message = {
        id: Date.now() + 1,
        role: "assistant",
        text: replyText,
        listings: Array.isArray(data.listings) ? data.listings : [],
        destination: data.destination || null,
        actionLabel: data.actionLabel || null,
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? { ...t, updatedAt: Date.now(), messages: [...t.messages, assistantMsg] }
            : t
        )
      );
      void persistMemoryTurn(message, replyText, targetThreadId, profileId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "RAYSTRA AI is temporarily unavailable.");
    } finally {
      setBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void send();
  }

  function startNewChat() {
    setActiveThreadId("");
    setError("");
    setInput("");
    setHistoryOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function openThread(id: string) {
    setActiveThreadId(id);
    setError("");
    setHistoryOpen(false);
  }

  function togglePin(id: string) {
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)));
  }

  function deleteThread(id: string) {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) {
      setActiveThreadId("");
    }
  }

  function commitRename(id: string) {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, title: trimmed } : t)));
    }
    setRenamingId(null);
    setRenameDraft("");
  }

  const sortedFilteredThreads = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return threads
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.messages.some((m) => m.text.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [threads, historyQuery]);

  return (
    <div style={{ width: "100%", maxWidth: 740, margin: "0 auto", display: "grid", gap: 14 }}>
      {/* Top minimal bar: Chat History + New Chat */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.12)",
            color: "#e5dfd1",
            borderRadius: 999,
            padding: "5px 12px",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <History size={13} color="#dfc27b" />
          <span>Chats{threads.length > 0 ? ` (${threads.length})` : ""}</span>
        </button>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={startNewChat}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.14)",
              color: "#d4cfc5",
              borderRadius: 999,
              padding: "5px 11px",
              fontSize: 11.5,
              cursor: "pointer",
            }}
          >
            <Plus size={12} color="#dfc27b" />
            <span>New chat</span>
          </button>
        )}
      </div>

      {/* Box-free message stream */}
      {messages.length > 0 && (
        <div
          aria-live="polite"
          style={{
            display: "grid",
            gap: 16,
            textAlign: "left",
            maxHeight: 430,
            overflowY: "auto",
            padding: "4px 2px",
          }}
        >
          {messages.map((m) => (
            <div
              key={m.id}
              style={{
                display: "flex",
                justifyContent: m.role === "user" ? "flex-end" : "flex-start",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              {m.role === "assistant" && (
                <div
                  style={{
                    minWidth: 34,
                    height: 34,
                    borderRadius: 999,
                    background: "rgba(223, 194, 123, 0.12)",
                    border: "1px solid rgba(223, 194, 123, 0.38)",
                    padding: "0 10px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 2,
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: 1.1,
                    color: "#f0d99a",
                  }}
                >
                  RAYSTRA
                </div>
              )}

              <div
                style={{
                  maxWidth: m.role === "user" ? "78%" : "88%",
                  padding: m.role === "user" ? "10px 15px" : "2px 0",
                  borderRadius: m.role === "user" ? 18 : 0,
                  background: m.role === "user" ? "rgba(255, 255, 255, 0.08)" : "transparent",
                  color: "#f6f1e3",
                  fontSize: 14.5,
                  lineHeight: 1.6,
                }}
              >
                <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{(m.role === "assistant") ? <RaystraMarkdown content={String(m.text ?? "")} /> : m.text}</p>

                {!!m.listings?.length && (
                  <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                    {m.listings.map((l) => (
                      <div
                        key={l.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: 8,
                          borderRadius: 10,
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        {l.image_urls?.[0] && (
                          <img
                            src={l.image_urls[0]}
                            alt={l.title}
                            style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover" }}
                          />
                        )}
                        <div style={{ display: "grid", gap: 2 }}>
                          <strong style={{ fontSize: 13 }}>{l.title}</strong>
                          <small style={{ color: "#b6ae9c", fontSize: 11.5 }}>
                            {l.category} · {l.currency} {Number(l.price).toLocaleString()}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {m.destination && (
                  <button
                    type="button"
                    onClick={() => router.push(m.destination!)}
                    style={{
                      marginTop: 10,
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "1px solid rgba(223, 194, 123, 0.38)",
                      background: "rgba(223, 194, 123, 0.12)",
                      color: "#f0d99a",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {m.actionLabel || "Open"} ↗
                  </button>
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#b6ae9c", fontSize: 13 }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.1, color: "#dfc27b" }}>RAYSTRA</span>
              <span>Thinking…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {/* Sleek composer */}
      <form
        onSubmit={submit}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "rgba(255, 255, 255, 0.045)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: 999,
          padding: "8px 10px 8px 18px",
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask RAYSTRA AI anything..."
          aria-label="Message RAYSTRA AI"
          maxLength={2000}
          style={{
            flex: 1,
            background: "transparent",
            border: 0,
            outline: "none",
            color: "#f6f1e3",
            fontSize: 14.5,
          }}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send message"
          style={{
            width: 34,
            height: 34,
            borderRadius: 999,
            border: 0,
            background: input.trim() ? "#dfc27b" : "rgba(255,255,255,0.1)",
            color: input.trim() ? "#0b0c10" : "#888",
            display: "grid",
            placeItems: "center",
            cursor: input.trim() ? "pointer" : "default",
          }}
        >
          <ArrowUp size={16} />
        </button>
      </form>

      {error && (
        <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#f28b82", textAlign: "center" }}>
          {error}
        </p>
      )}

      {/* Slide-over Chat History Drawer */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="RAYSTRA Chat History"
          onClick={() => setHistoryOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            background: "rgba(5, 6, 10, 0.72)",
            backdropFilter: "blur(6px)",
            display: "flex",
            justifyContent: "flex-start",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 340,
              height: "100%",
              background: "#0c0e14",
              borderRight: "1px solid rgba(223, 194, 123, 0.24)",
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              textAlign: "left",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <RaystraLogo size={22} />
                <strong style={{ fontSize: 14, color: "#f6f1e3" }}>Chat History</strong>
              </div>
              <button
                type="button"
                aria-label="Close chat history"
                onClick={() => setHistoryOpen(false)}
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: "#f6f1e3",
                  borderRadius: 999,
                  width: 30,
                  height: 30,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <X size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={startNewChat}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                padding: "9px 12px",
                borderRadius: 10,
                border: "1px solid rgba(223, 194, 123, 0.36)",
                background: "rgba(223, 194, 123, 0.12)",
                color: "#f0d99a",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Plus size={14} />
              <span>New chat</span>
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 10px",
                borderRadius: 9,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <Search size={13} color="#9e9688" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search chats..."
                aria-label="Search chat history"
                style={{
                  flex: 1,
                  background: "transparent",
                  border: 0,
                  outline: "none",
                  color: "#f6f1e3",
                  fontSize: 12.5,
                }}
              />
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "grid", alignContent: "start", gap: 6 }}>
              {sortedFilteredThreads.length === 0 ? (
                <div style={{ fontSize: 12.5, color: "#9e9688", padding: "18px 6px", textAlign: "center" }}>
                  No saved chats yet. Start typing to save conversations automatically.
                </div>
              ) : (
                sortedFilteredThreads.map((t) => {
                  const isSelected = t.id === activeThreadId;
                  return (
                    <div
                      key={t.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 6,
                        padding: "9px 10px",
                        borderRadius: 10,
                        background: isSelected ? "rgba(223, 194, 123, 0.14)" : "rgba(255,255,255,0.025)",
                        border: isSelected
                          ? "1px solid rgba(223, 194, 123, 0.36)"
                          : "1px solid rgba(255,255,255,0.06)",
                      }}
                    >
      <style>{`
        .raystra-chat-glow {
          box-shadow: 0 0 24px rgba(56, 189, 248, 0.22), 0 0 48px rgba(223, 194, 123, 0.12), inset 0 0 18px rgba(56, 189, 248, 0.08) !important;
          border-color: rgba(56, 189, 248, 0.45) !important;
        }
        .raystra-chat-glow button,
        .raystra-glow-btn {
          box-shadow: 0 0 14px rgba(56, 189, 248, 0.28), 0 0 24px rgba(223, 194, 123, 0.14);
          transition: box-shadow 180ms ease, transform 180ms ease, border-color 180ms ease;
        }
        .raystra-chat-glow button:hover,
        .raystra-glow-btn:hover {
          box-shadow: 0 0 20px rgba(56, 189, 248, 0.52), 0 0 34px rgba(223, 194, 123, 0.28);
          transform: translateY(-1px);
        }
      `}</style>
                      {renamingId === t.id ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1 }}>
                          <input
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitRename(t.id);
                              if (e.key === "Escape") setRenamingId(null);
                            }}
                            autoFocus
                            style={{
                              flex: 1,
                              background: "rgba(0,0,0,0.4)",
                              border: "1px solid rgba(223,194,123,0.4)",
                              borderRadius: 6,
                              padding: "4px 6px",
                              color: "#f6f1e3",
                              fontSize: 12,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(t.id)}
                            aria-label="Save title"
                            style={{ background: "transparent", border: 0, color: "#8fd694", cursor: "pointer" }}
                          >
                            <Check size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openThread(t.id)}
                            style={{
                              flex: 1,
                              background: "transparent",
                              border: 0,
                              padding: 0,
                              textAlign: "left",
                              color: "#f6f1e3",
                              cursor: "pointer",
                              display: "grid",
                              gap: 2,
                              minWidth: 0,
                            }}
                          >
                            <span
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 5,
                                fontSize: 12.5,
                                fontWeight: 600,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              <MessageSquare size={12} color="#dfc27b" style={{ flexShrink: 0 }} />
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{t.title}</span>
                            </span>
                            <small style={{ fontSize: 10.5, color: "#9e9688" }}>
                              {t.messages.length} msgs · {formatRelativeTime(t.updatedAt)}
                            </small>
                          </button>

                          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <button
                              type="button"
                              title={t.pinned ? "Unpin chat" : "Pin chat"}
                              onClick={() => togglePin(t.id)}
                              style={{
                                background: "transparent",
                                border: 0,
                                color: t.pinned ? "#dfc27b" : "#8f887a",
                                cursor: "pointer",
                                padding: 3,
                              }}
                            >
                              <Pin size={12} />
                            </button>
                            <button
                              type="button"
                              title="Rename chat"
                              onClick={() => {
                                setRenamingId(t.id);
                                setRenameDraft(t.title);
                              }}
                              style={{
                                background: "transparent",
                                border: 0,
                                color: "#8f887a",
                                cursor: "pointer",
                                padding: 3,
                              }}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              title="Delete chat"
                              onClick={() => deleteThread(t.id)}
                              style={{
                                background: "transparent",
                                border: 0,
                                color: "#c97a74",
                                cursor: "pointer",
                                padding: 3,
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}