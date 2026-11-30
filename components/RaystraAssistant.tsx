"use client";
import RaystraLogo from "@/components/RaystraLogo";

import { FormEvent, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Listing = {
  id: string;
  title: string;
  category: string;
  description?: string;
  price: number | string;
  currency: string;
  condition?: string | null;
  city?: string | null;
  country?: string | null;
  image_urls?: string[] | null;
  listing_type?: string | null;
  seller_verification_status?: string;
};

type ChatMessage = {
  id: number;
  role: "assistant" | "user";
  content: string;
  listings?: Listing[];
  destination?: string | null;
  actionLabel?: string | null;
};

type CommandResponse = {
  reply?: string;
  listings?: Listing[];
  destination?: string | null;
  actionLabel?: string | null;
  error?: string;
};

const suggestions = [
  "Explore the luxury marketplace",
  "I want to develop a game",
  "Show AI compute or supercar listings",
  "How does RAYSTRA work?"
];

/* rs-assistant-lock: prevent auto-resize jitter & nav overlap */
export default function RaystraAssistant() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "assistant",
      content: "Welcome to RAYSTRA AI. We bring intelligent technology, a luxury marketplace and game development together. Ask me about either division, explore options or tell me what you want to create. I’ll help here in chat and only open another workspace when you choose."
    }
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  async function sendMessage(value: string) {
    const message = value.trim();
    if (!message || busy) return;

    const previous = messages.slice(-10).map(({ role, content }) => ({ role, content }));
    setInput("");
    setMessages((current) => [...current, { id: Date.now(), role: "user", content: message }]);
    setBusy(true);

    try {
      const response = await fetch("/api/ai/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: previous })
      });
      const data = (await response.json()) as CommandResponse;
      if (!response.ok) throw new Error(data.error || "Request failed");

      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: data.reply || "How else can I help?",
          listings: Array.isArray(data.listings) ? data.listings : [],
          destination: data.destination || null,
          actionLabel: data.actionLabel || null
        }
      ]);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Please try again.";
      setMessages((current) => [
        ...current,
        { id: Date.now() + 2, role: "assistant", content: `I couldn’t complete that request. ${reason}` }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  // Hide global floating button on the AI homepage and inside Games Studio (which has its own central AI)
  if (pathname === "/" || pathname.startsWith("/games-studio")) return null;

  return (
    <div className="raystra-ai-root">
      <style jsx global>{`
        .raystra-ai-message { white-space: pre-wrap; }
        .raystra-ai-listings { display:grid; grid-template-columns:1fr; gap:10px; margin:10px 0 4px; }
        .raystra-ai-listing { display:grid; grid-template-columns:88px minmax(0,1fr); gap:11px; padding:10px; border:1px solid rgba(190,160,110,.28); border-radius:13px; background:rgba(255,255,255,.035); }
        .raystra-ai-listing img { width:88px; height:88px; object-fit:cover; border-radius:9px; background:#222; }
        .raystra-ai-listing-title { font-size:13px; font-weight:650; line-height:1.35; color:inherit; }
        .raystra-ai-listing-meta { margin-top:4px; font-size:11px; opacity:.72; line-height:1.4; }
        .raystra-ai-listing-price { margin-top:7px; font-size:13px; font-weight:700; }
        .raystra-ai-card-actions { display:flex; flex-wrap:wrap; gap:8px; margin:10px 0 3px; }
        .raystra-ai-card-actions button { border:1px solid rgba(190,160,110,.55); border-radius:999px; padding:8px 12px; font-size:11px; cursor:pointer; background:transparent; color:inherit; }
        .raystra-ai-card-actions button.primary { background:#c5a477; border-color:#c5a477; color:#17130e; }
        .raystra-ai-suggestions { display:flex; flex-wrap:wrap; gap:7px; padding:8px 12px; }
        .raystra-ai-suggestions button { cursor:pointer; }
        @media (max-width:480px) {
          .raystra-ai-listing { grid-template-columns:72px minmax(0,1fr); }
          .raystra-ai-listing img { width:72px; height:72px; }
        }
      `}</style>

      {open && (
        <section className="raystra-ai-panel" aria-label="RAYSTRA AI assistant">
          <header className="raystra-ai-header">
            <div className="raystra-ai-mark" style={{ background: "transparent", border: "none", padding: 0 }}><RaystraLogo size={30} showWordmark={false} /></div>
            <div className="raystra-ai-heading">
              <strong>RAYSTRA AI</strong>
              <span><i /> AI technology companion</span>
            </div>
            <button className="raystra-ai-close" onClick={() => setOpen(false)} aria-label="Close assistant">×</button>
          </header>

          <div className="raystra-ai-messages" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id}>
                <div className={`raystra-ai-message ${message.role}`}>{message.content}</div>

                {!!message.listings?.length && (
                  <>
                    <div className="raystra-ai-listings">
                      {message.listings.map((listing) => {
                        const image = listing.image_urls?.[0];
                        const location = [listing.city, listing.country].filter(Boolean).join(", ");
                        const price = new Intl.NumberFormat(undefined, {
                          maximumFractionDigits: 0
                        }).format(Number(listing.price));
                        return (
                          <article className="raystra-ai-listing" key={listing.id}>
                            {image ? <img src={image} alt={listing.title} /> : <div className="raystra-ai-listing-image-placeholder">R</div>}
                            <div>
                              <div className="raystra-ai-listing-title">{listing.title}</div>
                              <div className="raystra-ai-listing-meta">
                                {listing.category}{location ? ` · ${location}` : ""}
                              </div>
                              <div className="raystra-ai-listing-price">
                                {listing.currency} {price}
                              </div>
                              <div className="raystra-ai-listing-meta">
                                {listing.condition || "Condition not specified"} · Seller {listing.seller_verification_status === "verified" ? "verified" : "not verified"}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                    <div className="raystra-ai-card-actions">
                      <button className="primary" onClick={() => router.push("/marketplace/discover")}>Explore all in Discover</button>
                    </div>
                  </>
                )}

                {message.destination && (
                  <div className="raystra-ai-card-actions">
                    <button className="primary" onClick={() => router.push(message.destination as string)}>
                      {message.actionLabel || "Open this section"}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="raystra-ai-message assistant typing">RAYSTRA is thinking…</div>}
            <div ref={endRef} />
          </div>

          {messages.length <= 1 && (
            <div className="raystra-ai-suggestions">
              {suggestions.map((suggestion) => (
                <button key={suggestion} onClick={() => void sendMessage(suggestion)}>{suggestion}</button>
              ))}
            </div>
          )}

          <form className="raystra-ai-form" onSubmit={handleSubmit}>
            <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask RAYSTRA anything…" maxLength={2000} aria-label="Message RAYSTRA AI" />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send message">↑</button>
          </form>
          <p className="raystra-ai-footnote">You stay in control. Marketplace browsing and platform actions open only when you choose.</p>
        </section>
      )}

      <button className={`raystra-ai-launcher ${open ? "active" : ""}`} onClick={() => setOpen((value) => !value)} aria-label={open ? "Close RAYSTRA AI" : "Open RAYSTRA AI"}>
        <span className="raystra-ai-launcher-icon">✧</span>
        <span>{open ? "Close" : "Ask RAYSTRA"}</span>
      </button>
    </div>
  );
}