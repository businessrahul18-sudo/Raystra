"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Listing = {
  id: string; title: string; category: string; price: number | string; currency: string;
  city?: string | null; country?: string | null; image_urls?: string[] | null;
  condition?: string | null; seller_verification_status?: string;
};
type Message = {
  id: number; role: "user" | "assistant"; text: string; listings?: Listing[];
  destination?: string | null; actionLabel?: string | null;
};
const starters = ["Find approved supercars", "Help me create a 2D game", "I want to sell an exceptional asset"];

export default function RaystraHomeChat({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, busy]);

  async function send(value = input) {
    const message = value.trim();
    if (!message || busy) return;
    const history = messages.slice(-12).map((m) => ({ role: m.role, content: m.text }));
    setStarted(true);
    setMessages((old) => [...old, { id: Date.now(), role: "user", text: message }]);
    setInput(""); setBusy(true); setError("");
    try {
      const response = await fetch("/api/ai/command", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }), cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "RAYSTRA AI could not respond. Please try again.");
      setMessages((old) => [...old, {
        id: Date.now() + 1, role: "assistant", text: data.reply || "Iâ€™m here. What would you like to explore next?",
        listings: Array.isArray(data.listings) ? data.listings : [], destination: data.destination || null,
        actionLabel: data.actionLabel || null
      }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "RAYSTRA AI is temporarily unavailable.");
    } finally { setBusy(false); requestAnimationFrame(() => inputRef.current?.focus()); }
  }

  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); void send(); }
  function clearConversation() { setMessages([]); setError(""); setStarted(false); setInput(""); }

  if (!compact) return <section className="home-ai-chat" id="home-ai-chat" aria-label="Chat with RAYSTRA AI">
    <div className="home-ai-chat-heading"><span className="home-ai-eyebrow">RAYSTRA INTELLIGENCE</span><h2>What would you like<br/><em>to make possible?</em></h2><p>Start with a question. Explore the marketplace, plan a game or get help choosing your next stepâ€”all in one conversation.</p></div>
    <div className="home-ai-chat-window"><div className="home-ai-chat-top"><span className="home-ai-avatar">A</span><div><strong>RAYSTRA AI</strong><small><i/> Your connected platform assistant</small></div><span className="home-ai-secure">YOUâ€™RE IN CONTROL</span></div>
      <div className="home-ai-messages" aria-live="polite">{messages.map((m)=><div className={`home-ai-message ${m.role}`} key={m.id}><p>{m.text}</p>{!!m.listings?.length&&<div className="home-ai-listings">{m.listings.map(l=><article key={l.id}>{l.image_urls?.[0]?<img src={l.image_urls[0]} alt={l.title}/>:<div className="home-ai-listing-placeholder">A</div>}<div><strong>{l.title}</strong><small>{l.category} Â· {[l.city,l.country].filter(Boolean).join(", ")||"Location on request"}</small><b>{l.currency} {Number(l.price).toLocaleString()}</b></div></article>)}</div>}{m.destination&&<button className="home-ai-open" onClick={()=>router.push(m.destination!)}>{m.actionLabel||"Open workspace"} â†—</button>}</div>)}{busy&&<div className="home-ai-typing"><i/><i/><i/> RAYSTRA is thinking</div>}<div ref={endRef}/></div>
      <form className="home-ai-composer" onSubmit={submit}><textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Message RAYSTRA AIâ€¦" rows={1}/><button type="submit" disabled={busy||!input.trim()}>â†‘</button></form>{error&&<p className="home-ai-error" role="alert">{error}</p>}</div></section>;

  return <section className={`av-live-ai ${started ? "is-chatting" : "is-idle"}`} aria-label="RAYSTRA AI conversation">
    {started && <div className="av-live-ai-thread" aria-live="polite">
      <div className="av-live-ai-thread-top"><span><i/> RAYSTRA AI</span><button type="button" onClick={clearConversation}>New chat â†º</button></div>
      {messages.map((m)=><article className={`av-live-ai-message ${m.role}`} key={m.id}>
        {m.role === "assistant" && <span className="av-live-ai-message-avatar">A</span>}
        <div className="av-live-ai-message-body"><p>{m.text}</p>
          {!!m.listings?.length && <div className="av-live-ai-listings">{m.listings.map(l=><div className="av-live-ai-listing" key={l.id}>{l.image_urls?.[0]?<img src={l.image_urls[0]} alt={l.title}/>:<span className="av-live-ai-listing-placeholder">A</span>}<div><b>{l.title}</b><small>{l.category} Â· {[l.city,l.country].filter(Boolean).join(", ")||"Location on request"}</small><strong>{l.currency} {Number(l.price).toLocaleString()}</strong><small>{l.condition||"Condition not specified"} Â· Seller {l.seller_verification_status === "verified" ? "verified" : "not verified"}</small></div></div>)}</div>}
          {m.destination && <button className="av-live-ai-action" onClick={()=>router.push(m.destination!)}>{m.actionLabel||"Open workspace"} â†—</button>}
        </div>
      </article>)}
      {busy&&<div className="av-live-ai-thinking"><i/><i/><i/> RAYSTRA is thinkingâ€¦</div>}
      {error&&<p className="av-live-ai-error" role="alert">{error}</p>}
      <div ref={endRef}/>
    </div>}
    <div className="av-live-ai-shell"><span className="av-live-ai-spark" aria-hidden="true">âœ¦</span>
      <form onSubmit={submit} className="av-live-ai-form"><input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} placeholder={started ? "Message RAYSTRA AIâ€¦" : "Ask RAYSTRA AI anythingâ€¦"} aria-label="Message RAYSTRA AI" maxLength={2000}/><button type="submit" disabled={busy||!input.trim()} aria-label="Send message">{busy?<span className="av-ai-spinner"/>:"â†—"}</button></form>
    </div>
    {!started && <div className="av-live-ai-starters">{starters.map(s=><button type="button" key={s} onClick={()=>void send(s)}>{s} <span>â†—</span></button>)}</div>}
    {!started && <div className="av-live-ai-caption">Your connected RAYSTRA assistant Â· Marketplace Â· Games Â· Account guidance</div>}
  </section>;
}
