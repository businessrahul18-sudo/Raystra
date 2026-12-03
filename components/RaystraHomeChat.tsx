"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, RotateCcw } from "lucide-react";
import RaystraLogo from "@/components/RaystraLogo";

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

function getPersistentSessionId(): string {
  if (typeof window === "undefined") return "default";
  const key = "raystra_ai_session_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = `rs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}

export default function RaystraHomeChat({ compact = false }: { compact?: boolean }) {
  void compact;
  const router = useRouter();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [longTermContext, setLongTermContext] = useState<string[]>([]);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const sessionId = getPersistentSessionId();
    async function hydrateMemory() {
      try {
        const res = await fetch(`/api/ai/memory?sessionId=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const semanticNotes = Array.isArray(data.semantic)
          ? data.semantic.map((s: { topic?: string; claim?: string }) => `${s.topic || "Note"}: ${s.claim || ""}`).filter(Boolean)
          : [];
        setLongTermContext(semanticNotes.slice(0, 6));
      } catch {
        // Ignore memory hydration errors
      }
    }
    void hydrateMemory();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  async function persistMemoryTurn(userText: string, assistantText: string, sessionId: string) {
    try {
      await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: "episodic",
          session_id: sessionId,
          role: "user",
          content: userText,
          provider: "raystra-web",
          model: "raystra-ai",
        }),
      });
      await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: "episodic",
          session_id: sessionId,
          role: "assistant",
          content: assistantText,
          provider: "raystra-web",
          model: "raystra-ai",
        }),
      });
      if (/remember|my name|prefer|project|game|budget|i am|building|channel|buy|sell/i.test(userText)) {
        await fetch("/api/ai/memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tier: "semantic",
            topic: "User Preference & Goal",
            claim: userText.slice(0, 280),
            epistemic_status: "established_fact",
            confidence: 0.9,
            tags: ["long-term", sessionId],
          }),
        });
        setLongTermContext((prev) => [`User Preference & Goal: ${userText.slice(0, 140)}`, ...prev].slice(0, 6));
      }
    } catch {
      // Non-blocking long-term memory save
    }
  }

  async function send(value = input) {
    const message = value.trim();
    if (!message || busy) return;
    const sessionId = getPersistentSessionId();
    const memoryPrefix =
      longTermContext.length > 0
        ? [{ role: "system", content: `Long-term user memory:\n${longTermContext.join("\n")}` }]
        : [];
    const history = [...memoryPrefix, ...messages.slice(-14).map((m) => ({ role: m.role, content: m.text }))];

    setMessages((old) => [...old, { id: Date.now(), role: "user", text: message }]);
    setInput("");
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/ai/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history, sessionId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "RAYSTRA AI could not respond.");
      const replyText = data.reply || "Ready.";
      setMessages((old) => [
        ...old,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: replyText,
          listings: Array.isArray(data.listings) ? data.listings : [],
          destination: data.destination || null,
          actionLabel: data.actionLabel || null,
        },
      ]);
      void persistMemoryTurn(message, replyText, sessionId);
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

  function clearConversation() {
    setMessages([]);
    setError("");
    setInput("");
  }

  return (
    <div style={{ width: "100%", maxWidth: 740, margin: "0 auto", display: "grid", gap: 16 }}>
      {messages.length > 0 && (
        <div
          aria-live="polite"
          style={{
            display: "grid",
            gap: 16,
            textAlign: "left",
            maxHeight: 420,
            overflowY: "auto",
            padding: "4px 2px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, letterSpacing: 1.5, color: "#b6ae9c", textTransform: "uppercase" }}>
              RAYSTRA AI · MEMORY ACTIVE
            </span>
            <button
              type="button"
              onClick={clearConversation}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.14)",
                color: "#d4cfc5",
                borderRadius: 999,
                padding: "4px 10px",
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              <RotateCcw size={11} />
              <span>New chat</span>
            </button>
          </div>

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
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: "rgba(223, 194, 123, 0.1)",
                    border: "1px solid rgba(223, 194, 123, 0.35)",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  <RaystraLogo size={20} />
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
                <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{m.text}</p>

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
              <RaystraLogo size={18} />
              <span>Thinking…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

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
    </div>
  );
}