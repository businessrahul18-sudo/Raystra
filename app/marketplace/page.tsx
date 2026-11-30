"use client";

import Link from "next/link";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraFxConverter from "@/components/RaystraFxConverter";
import { useEffect, useMemo, useState, type FormEvent } from "react";

type Listing = {
  id: string;
  title: string;
  category: string;
  description: string;
  price: number | string;
  currency: string;
  condition: string | null;
  city: string | null;
  country: string | null;
  image_urls?: string[] | null;
  seller_verification_status?: string;
  listing_type?: string;
  created_at?: string;
};

const categories = [
  "All Assets",
  "Supercars",
  "Private Jets",
  "Helicopters",
  "Yachts",
  "Real Estate",
  "Designer Fashion",
  "Watches & Jewellery",
  "Art & Collectibles",
  "Companies & Equity",
  "AI Compute & Silicon",
  "Exceptional Assets"
];

const aliases: Record<string, string[]> = {
  Supercars: ["supercar", "hypercar", "automotive", "car"],
  "Private Jets": ["jet", "aircraft", "aviation"],
  Helicopters: ["helicopter", "chopper", "rotorcraft"],
  Yachts: ["yacht", "superyacht", "ocean", "marine"],
  "Real Estate": ["real estate", "property", "mansion", "villa", "penthouse"],
  "Designer Fashion": ["bag", "fashion", "handbag", "couture"],
  "Watches & Jewellery": ["watch", "timepiece", "jewellery", "jewelry", "diamond"],
  "Art & Collectibles": ["art", "collectible", "painting", "sculpture"],
  "Companies & Equity": ["company", "business", "startup", "equity", "venture"],
  "AI Compute & Silicon": ["ai compute", "gpu", "semiconductor", "silicon", "cluster", "server", "h100", "h200", "blackwell", "chip"],
  "Exceptional Assets": ["other", "exceptional", "rare"]
};

function formatPrice(value: number | string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price on request";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency || "USD"} ${amount.toLocaleString("en-US")}`;
  }
}

export default function MarketplaceHomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState("All Assets");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Listing | null>(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquirySent, setEnquirySent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerBudget, setBuyerBudget] = useState("");
  const [buyerMessage, setBuyerMessage] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/listings", { cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(result.listings)) throw new Error(result.error || "Marketplace listings could not be loaded.");
        if (!cancelled) { setListings(result.listings); setLoadState("ready"); }
      } catch (error) {
        if (!cancelled) { setLoadError(error instanceof Error ? error.message : "Could not connect to the marketplace."); setLoadState("error"); }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => listings.filter((item) => {
    const text = `${item.title} ${item.category} ${item.city || ""} ${item.country || ""} ${item.description}`.toLowerCase();
    const matchesSearch = text.includes(search.trim().toLowerCase());
    const matchesCategory = category === "All Assets" || (aliases[category] || []).some((term) => `${item.category} ${item.title}`.toLowerCase().includes(term));
    return matchesSearch && matchesCategory;
  }), [listings, category, search]);

  const openEnquiry = (listing?: Listing) => {
    setSelected(listing || null);
    setEnquirySent(false);
    setFormError("");
    setEnquiryOpen(true);
  };

  async function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/buyer-enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyer_name: buyerName.trim(),
          buyer_email: buyerEmail.trim(),
          asset_interest: selected?.title || category,
          listing_id: selected?.id || "",
          budget_range: buyerBudget,
          message: buyerMessage.trim()
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your enquiry could not be submitted.");
      setEnquirySent(true);
      setBuyerName(""); setBuyerEmail(""); setBuyerBudget(""); setBuyerMessage("");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="market-home">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap');
        .market-home{--mh-gold:#c9aa70;--mh-cream:#f2ede3;--mh-muted:#aaa397;min-height:100vh;background:#080908;color:var(--mh-cream);font-family:'DM Sans',Arial,sans-serif;overflow-x:clip}
        .market-home *{box-sizing:border-box}.mh-announcement{padding:10px 18px;text-align:center;background:#c9aa70;color:#17130c;font-size:9px;font-weight:700;letter-spacing:2.4px}
        .mh-nav{height:auto;min-height:82px;padding:18px clamp(18px,6vw,88px);display:flex;align-items:center;justify-content:space-between;gap:20px;border-bottom:1px solid #30291e;background:#090a09;position:relative;z-index:30}
        .mh-brand{display:flex;align-items:center;gap:12px;color:#f1eadc;text-decoration:none;font-size:19px;font-weight:700;letter-spacing:4px}.mh-brand-mark{width:39px;height:39px;display:grid;place-items:center;border:1px solid var(--mh-gold);color:var(--mh-gold);font:26px 'Playfair Display',serif}.mh-brand small{display:block;color:#928b7e;font-size:7px;letter-spacing:2px;margin-top:5px}
        .mh-nav-links{display:flex;align-items:center;gap:24px;font-size:12px;color:#d0c9bd}.mh-nav a,.mh-nav button{color:inherit;text-decoration:none}.mh-nav-links a:hover{color:var(--mh-gold)}.mh-nav-actions{display:flex;align-items:center;gap:14px}.mh-nav-cta{border:1px solid var(--mh-gold);padding:11px 15px;color:var(--mh-gold)!important;font-size:11px}
        .mh-hero{min-height:570px;position:relative;display:flex;align-items:center;padding:82px clamp(22px,8.5vw,132px);isolation:isolate;background:#11110f}.mh-hero-image{position:absolute;inset:0;z-index:-2;background-image:linear-gradient(90deg,rgba(5,6,5,.96),rgba(5,6,5,.76) 43%,rgba(5,6,5,.18)),url('https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=2000&q=85');background-size:cover;background-position:center 52%;animation:mhImageIn 1.2s ease both}.mh-hero-copy{max-width:650px;animation:mhRise .85s .08s both}.mh-eyebrow{margin:0 0 20px;color:var(--mh-gold);font-size:10px;font-weight:700;letter-spacing:3px}.mh-hero h1,.mh-heading h2,.mh-private h2{font:400 clamp(44px,6.2vw,82px)/1.08 'Playfair Display',Georgia,serif;letter-spacing:-1.7px;margin:0}.mh-hero h1 em,.mh-heading h2 em,.mh-private h2 em{color:var(--mh-gold);font-weight:400}.mh-hero-copy>p:not(.mh-eyebrow){max-width:510px;color:#c2bbae;font-size:14px;line-height:1.9;margin:22px 0 28px}.mh-gold-button{display:inline-flex;align-items:center;justify-content:center;gap:16px;padding:14px 20px;background:var(--mh-gold);color:#17130c;border:1px solid var(--mh-gold);font-size:12px;font-weight:700;text-decoration:none;cursor:pointer;transition:transform .25s,box-shadow .25s}.mh-gold-button:hover{transform:translateY(-2px);box-shadow:0 12px 30px #c9aa7033}.mh-outline-button{display:inline-flex;align-items:center;justify-content:center;gap:12px;padding:14px 20px;background:transparent;color:var(--mh-gold);border:1px solid var(--mh-gold);font-size:12px;font-weight:600;text-decoration:none;cursor:pointer}.mh-hero-note{margin-top:38px;color:#b9b1a4;font-size:10px;letter-spacing:1.4px}.mh-dot{display:inline-block;width:7px;height:7px;background:#c9aa70;border-radius:50%;margin-right:10px;box-shadow:0 0 14px #c9aa70}.mh-hero-index{position:absolute;right:clamp(22px,6vw,88px);bottom:32px;color:#b5a98f;font-size:9px;letter-spacing:2px}
        .mh-trust{display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid #30291e;border-top:1px solid #30291e;padding:26px clamp(22px,8.5vw,132px);gap:25px}.mh-trust>div{display:flex;gap:16px;align-items:flex-start}.mh-trust b{color:var(--mh-gold);font:24px 'Playfair Display',serif}.mh-trust p{margin:0;font-size:13px}.mh-trust small{display:block;color:#898276;margin-top:6px;font-size:11px}
        .mh-collection{padding:92px clamp(22px,7vw,108px) 84px}.mh-heading{display:flex;align-items:end;justify-content:space-between;gap:25px;margin-bottom:32px}.mh-heading h2{font-size:clamp(36px,4.8vw,62px)}.mh-heading>p{max-width:300px;color:#aaa397;font-size:13px;line-height:1.8;margin:0 0 7px}.mh-search{display:flex;align-items:center;gap:12px;padding:10px 16px;border:1px solid #3a3328;border-radius:3px;background:#10100e;max-width:850px;margin-bottom:16px}.mh-search span{font-size:22px;color:var(--mh-gold)}.mh-search input{width:100%;background:transparent;border:0;outline:0;color:#f2ede3;padding:9px;font:13px 'DM Sans',sans-serif}.mh-search:focus-within{border-color:var(--mh-gold);box-shadow:0 0 0 3px #c9aa701a}.mh-filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 30px}.mh-filter{background:transparent;border:1px solid #3a3328;color:#c6beb0;padding:9px 14px;font-size:11px;cursor:pointer;transition:.2s}.mh-filter:hover,.mh-filter.active{border-color:var(--mh-gold);background:#c9aa7015;color:var(--mh-gold)}
        .mh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.mh-card{border:1px solid #30291e;background:#0e0e0c;min-width:0;animation:mhRise .55s both;transition:transform .3s,border-color .3s,box-shadow .3s}.mh-card:hover{transform:translateY(-6px);border-color:#8c7247;box-shadow:0 18px 40px #0008}.mh-card-image{display:block;width:100%;height:235px;object-fit:cover;background:#171713;transition:transform .55s}.mh-card-visual{overflow:hidden;position:relative;background:#171713}.mh-card:hover .mh-card-image{transform:scale(1.045)}.mh-card-tag{position:absolute;left:13px;top:13px;background:#090a09df;border:1px solid #c9aa7066;color:#e0c58f;padding:7px 9px;font-size:9px;letter-spacing:1px;text-transform:uppercase}.mh-card-body{padding:18px}.mh-location{font-size:10px;color:#a99c83;letter-spacing:1px;text-transform:uppercase}.mh-card h3{font:24px 'Playfair Display',serif;margin:8px 0;color:#f0eadd}.mh-card-desc{font-size:11px;line-height:1.65;color:#999184;min-height:36px}.mh-card-bottom{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid #30291e;padding-top:15px;margin-top:14px}.mh-card-bottom strong{font-size:13px;color:var(--mh-gold)}.mh-text-button{border:0;background:transparent;color:#e2c58d;font-size:11px;cursor:pointer}.mh-state{padding:35px;border:1px solid #30291e;background:#10100e;color:#bcb3a4;text-align:center;grid-column:1/-1;line-height:1.8}.mh-demo{color:#777064;font-size:10px;margin-top:24px}
        .mh-private{display:flex;align-items:center;justify-content:space-between;gap:30px;padding:80px clamp(22px,8.5vw,132px);background:linear-gradient(110deg,#12110e,#0b0d0c);border-top:1px solid #30291e;border-bottom:1px solid #30291e}.mh-private-copy{max-width:650px}.mh-private h2{font-size:clamp(38px,5vw,62px)}.mh-private-copy>p:not(.mh-eyebrow){color:#aaa397;line-height:1.8;font-size:13px;max-width:520px;margin:18px 0 25px}.mh-private-symbol{font:clamp(100px,18vw,230px) 'Playfair Display',serif;color:#c9aa7020;position:relative}.mh-private-symbol span{font-size:34px;color:var(--mh-gold);position:absolute;right:0;top:10px}
        .mh-footer{display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap;padding:27px clamp(22px,6vw,88px);color:#8f887b;font-size:10px;letter-spacing:1px}.mh-footer-links{display:flex;gap:18px;flex-wrap:wrap}.mh-footer a{color:#c9aa70;text-decoration:none}
        .mh-backdrop{position:fixed;inset:0;z-index:200;background:#000c;display:grid;place-items:center;padding:18px;backdrop-filter:blur(8px);animation:mhFade .2s}.mh-modal{position:relative;width:min(680px,100%);max-height:90vh;overflow:auto;background:#10110f;border:1px solid #6d5938;box-shadow:0 30px 100px #000b;animation:mhRise .25s}.mh-modal img{width:100%;max-height:330px;object-fit:cover;display:block}.mh-modal-content{padding:25px}.mh-modal h2{font:36px 'Playfair Display',serif;margin:8px 0}.mh-modal p{color:#aaa397;line-height:1.7;font-size:13px}.mh-close{position:absolute;right:12px;top:12px;width:36px;height:36px;border:1px solid #c9aa70;background:#090a09;color:#f2ede3;font-size:22px;cursor:pointer;z-index:1}.mh-form{display:grid;gap:10px;margin-top:18px}.mh-form label{font-size:11px;color:#c9aa70}.mh-form input,.mh-form select,.mh-form textarea{width:100%;padding:12px;background:#090a09;border:1px solid #393328;color:#f2ede3;border-radius:2px;font:13px 'DM Sans',sans-serif}.mh-form input:focus,.mh-form select:focus,.mh-form textarea:focus{outline:1px solid #c9aa70}.mh-error{color:#f1a49a!important;font-size:12px}.mh-success{border:1px solid #55765b;background:#132017;padding:18px;color:#d5ead7}
        @keyframes mhRise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}@keyframes mhFade{from{opacity:0}to{opacity:1}}@keyframes mhImageIn{from{transform:scale(1.04);opacity:.65}to{transform:scale(1);opacity:1}}@media(max-width:850px){.mh-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.mh-nav-links{display:none}.mh-hero{min-height:510px}.mh-trust{padding-left:24px;padding-right:24px}}@media(max-width:580px){.mh-nav{padding:15px 17px}.mh-brand{font-size:15px;letter-spacing:2px}.mh-nav-cta{padding:10px}.mh-hero{padding:65px 22px;min-height:500px}.mh-hero h1{font-size:47px}.mh-trust{grid-template-columns:1fr;gap:18px}.mh-collection{padding:65px 18px}.mh-heading{display:block}.mh-heading>p{margin-top:15px}.mh-grid{grid-template-columns:1fr}.mh-card-image{height:220px}.mh-private{padding:60px 22px}.mh-private-symbol{display:none}.mh-footer{padding:24px 18px}}
      `}</style>

      <div className="mh-announcement">A PRIVATE WORLD OF EXTRAORDINARY ASSETS & ENTERPRISE INFRASTRUCTURE</div>
      <header className="mh-nav">
        <Link className="mh-brand" href="/marketplace"><span className="mh-brand-mark">A</span><span>RAYSTRA<small>THE EXCEPTIONAL, CONNECTED</small></span></Link>
        <nav className="mh-nav-links">
          <Link href="/">Company</Link>
          <a href="#collection">Discover</a>
          <a href="#fx-converter">FX Rates</a>
          <a href="#private-office">Private Office</a>
          <Link href="/games-studio">Games Studio</Link>
        </nav>
        <div className="mh-nav-actions">
          <RaystraAccountMenu />
          <Link className="mh-nav-cta" href="/sell">List an asset â†—</Link>
        </div>
      </header>

      <section className="mh-hero"><div className="mh-hero-image"/><div className="mh-hero-copy"><p className="mh-eyebrow">THE ART OF ACQUISITION</p><h1>Beyond ordinary.<br/><em>Entirely yours.</em></h1><p>A considered gateway to the worldâ€™s most extraordinary private assets, business equity, and enterprise AI compute infrastructureâ€”with discretion at every step.</p><Link className="mh-gold-button" href="#collection">Explore the collection <span>â†—</span></Link><div className="mh-hero-note"><span className="mh-dot"/>A more considered way to acquire</div></div><div className="mh-hero-index">01 / THE COLLECTION</div></section>

      <section className="mh-trust" id="standard"><div><b>01</b><p>Curated opportunities<small>Approved listings, selected with intention</small></p></div><div><b>02</b><p>Discretion by design<small>Privacy-conscious private enquiries</small></p></div><div><b>03</b><p>Global settlement readiness<small>Multi-currency reference conversion & verified sellers</small></p></div></section>

      <section className="mh-collection" id="collection"><div className="mh-heading"><div><p className="mh-eyebrow">THE RAYSTRA EDIT</p><h2>Extraordinary, <em>by nature.</em></h2></div><p>Explore remarkable assets across land, sea, sky, business equity and enterprise AI compute. Every listing shown is loaded live from approved marketplace inventory.</p></div>
        <div className="mh-search"><span>âŒ•</span><input aria-label="Search assets" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search supercars, yachts, jets, AI GPU clusters, companies or locations..."/></div>
        <div className="mh-filters">{categories.map((item) => <button type="button" key={item} onClick={() => setCategory(item)} className={`mh-filter ${category === item ? "active" : ""}`}>{item}</button>)}</div>
        <div className="mh-grid">
          {loadState === "loading" && <div className="mh-state">Loading approved RAYSTRA opportunitiesâ€¦</div>}
          {loadState === "error" && <div className="mh-state">{loadError}<br/><button type="button" className="mh-text-button" onClick={() => window.location.reload()}>Retry loading â†—</button></div>}
          {loadState === "ready" && filtered.slice(0, 9).map((item, index) => <article className="mh-card" key={item.id} style={{animationDelay:`${index * 60}ms`}}><div className="mh-card-visual"><img className="mh-card-image" src={item.image_urls?.[0] || "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=80"} alt={item.title}/><span className="mh-card-tag">{item.category}</span></div><div className="mh-card-body"><div className="mh-location">{[item.city,item.country].filter(Boolean).join(", ") || "Location on request"}</div><h3>{item.title}</h3><p className="mh-card-desc">{item.description.slice(0,105)}{item.description.length>105?"â€¦":""}</p><div className="mh-card-bottom"><strong>{formatPrice(item.price,item.currency)}</strong><button type="button" className="mh-text-button" onClick={() => setSelected(item)}>View details â†—</button></div></div></article>)}
          {loadState === "ready" && filtered.length === 0 && <div className="mh-state">{listings.length === 0 ? "There are no approved live listings available yet. New submissions appear here after admin approval." : "No matching assets in this category yet. Try another category or submit a private acquisition request below."}</div>}
        </div>
        <p className="mh-demo">Listings, prices and images are sourced from approved RAYSTRA marketplace records. Availability should be reconfirmed with the seller.</p>
        <div style={{display:"flex",justifyContent:"center",gap:14,flexWrap:"wrap",marginTop:28}}>
          <Link className="mh-gold-button" href="/marketplace/discover">Discover all listings <span>â†—</span></Link>
          <Link className="mh-outline-button" href="/sell">Submit an asset or AI hardware listing <span>â†—</span></Link>
        </div>
      </section>

      <div id="fx-converter">
        <RaystraFxConverter />
      </div>

      <section className="mh-private" id="private-office"><div className="mh-private-copy"><p className="mh-eyebrow">A MORE PERSONAL APPROACH</p><h2>Some things deserve<br/><em>a private conversation.</em></h2><p>Tell us what you are looking forâ€”whether a private aircraft, rare timepiece, company acquisition, or enterprise AI compute allocation. Share your interest privately.</p><button type="button" className="mh-gold-button" onClick={() => openEnquiry()}>Begin a private enquiry â†—</button></div><div className="mh-private-symbol">A<span>âœ³</span></div></section>

      <footer className="mh-footer"><Link className="mh-brand" href="/"><span className="mh-brand-mark">A</span><span>RAYSTRA<small>THE EXCEPTIONAL, CONNECTED</small></span></Link><div className="mh-footer-links"><Link href="/">RAYSTRA AI</Link><Link href="/marketplace/discover">Discover more</Link><Link href="/sell">List an asset</Link><Link href="/games-studio">Games Studio</Link></div><span>Â© 2026 RAYSTRA</span></footer>

      {selected && (
        <div className="mh-backdrop" onClick={() => setSelected(null)}>
          <section className="mh-modal" role="dialog" aria-modal="true" aria-label={`${selected.title} details`} onClick={(event) => event.stopPropagation()}>
            <button type="button" className="mh-close" onClick={() => setSelected(null)} aria-label="Close">Ã—</button>
            {selected.image_urls?.[0] && <img src={selected.image_urls[0]} alt={selected.title}/>}
            <div className="mh-modal-content">
              <p className="mh-eyebrow">{selected.category} Â· {[selected.city,selected.country].filter(Boolean).join(", ")}</p>
              <h2>{selected.title}</h2>
              <p>{selected.description}</p>
              <strong style={{color:"#c9aa70", fontSize: 18}}>{formatPrice(selected.price,selected.currency)}</strong>
              {selected.seller_verification_status === "verified" && <p style={{color:"#9bc6a1"}}>âœ“ Verified seller</p>}
              <div style={{marginTop:22, display:"flex", gap:12, flexWrap:"wrap"}}>
                <button type="button" className="mh-gold-button" onClick={() => openEnquiry(selected)}>Enquire about this asset â†—</button>
                <Link className="mh-outline-button" href={`/checkout?listing_id=${encodeURIComponent(selected.id)}`}>Sandbox Checkout â†—</Link>
              </div>
            </div>
          </section>
        </div>
      )}

      {enquiryOpen && <div className="mh-backdrop" onClick={() => setEnquiryOpen(false)}><section className="mh-modal" role="dialog" aria-modal="true" aria-label="Private buyer enquiry" onClick={(event) => event.stopPropagation()}><button type="button" className="mh-close" onClick={() => setEnquiryOpen(false)} aria-label="Close">Ã—</button><div className="mh-modal-content">{enquirySent ? <div className="mh-success"><p className="mh-eyebrow">ENQUIRY RECEIVED</p><h2>Thank you.</h2><p>Your enquiry has been saved successfully. The RAYSTRA team can review it.</p><button type="button" className="mh-gold-button" onClick={() => setEnquiryOpen(false)}>Close</button></div> : <><p className="mh-eyebrow">RAYSTRA PRIVATE OFFICE</p><h2>Start a conversation.</h2><p>Tell us a little about the asset you are seeking.</p><form className="mh-form" onSubmit={submitEnquiry}><label htmlFor="mh-name">Full name</label><input id="mh-name" required maxLength={100} autoComplete="name" value={buyerName} onChange={(e)=>setBuyerName(e.target.value)} placeholder="Your name"/><label htmlFor="mh-email">Email address</label><input id="mh-email" required type="email" autoComplete="email" value={buyerEmail} onChange={(e)=>setBuyerEmail(e.target.value)} placeholder="you@example.com"/><label htmlFor="mh-budget">Indicative budget (optional)</label><select id="mh-budget" value={buyerBudget} onChange={(e)=>setBuyerBudget(e.target.value)}><option value="">Prefer not to say</option><option>Under $1 million</option><option>$1 millionâ€“$10 million</option><option>$10 millionâ€“$50 million</option><option>$50 millionâ€“$100 million</option><option>$100 million+</option></select><label htmlFor="mh-message">What are you looking for?</label><textarea id="mh-message" rows={3} maxLength={2000} value={buyerMessage} onChange={(e)=>setBuyerMessage(e.target.value)} placeholder="Share your requirements (optional)"/>{formError && <p className="mh-error">{formError}</p>}<button type="submit" className="mh-gold-button" disabled={submitting}>{submitting?"Submittingâ€¦":"Submit private enquiry â†—"}</button><p className="mh-demo">Your enquiry is submitted to RAYSTRAâ€™s existing private enquiry workflow.</p></form></>}</div></section></div>}
    </main>
  );
}