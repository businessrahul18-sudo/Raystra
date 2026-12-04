"use client";
import RaystraListingMediaStrip from "@/components/RaystraListingMediaStrip";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Globe,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { RaystraFooter, RaystraHeader } from "@/components/RaystraShell";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraFxConverter from "@/components/RaystraFxConverter";
import RaystraVisualShowcase from "@/components/RaystraVisualShowcase";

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
  "Exceptional Assets",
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
  "AI Compute & Silicon": [
    "ai compute",
    "gpu",
    "semiconductor",
    "silicon",
    "cluster",
    "server",
    "h100",
    "h200",
    "blackwell",
    "chip",
  ],
  "Exceptional Assets": ["other", "exceptional", "rare"],
};

function formatPrice(value: number | string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price on request";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(amount);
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
        if (!response.ok || !Array.isArray(result.listings)) {
          throw new Error(result.error || "Marketplace listings could not be loaded.");
        }
        if (!cancelled) {
          setListings(result.listings);
          setLoadState("ready");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : "Could not connect to the marketplace."
          );
          setLoadState("error");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () =>
      listings.filter((item) => {
        const text = `${item.title} ${item.category} ${item.city || ""} ${item.country || ""} ${item.description}`.toLowerCase();
        const matchesSearch = text.includes(search.trim().toLowerCase());
        const matchesCategory =
          category === "All Assets" ||
          (aliases[category] || []).some((term) =>
            `${item.category} ${item.title}`.toLowerCase().includes(term)
          );
        return matchesSearch && matchesCategory;
      }),
    [listings, category, search]
  );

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
          message: buyerMessage.trim(),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your enquiry could not be submitted.");
      setEnquirySent(true);
      setBuyerName("");
      setBuyerEmail("");
      setBuyerBudget("");
      setBuyerMessage("");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Connection error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="rs-page">
      <div className="rs-bg-glow" aria-hidden="true" />
      <RaystraHeader active="marketplace" />

      <div className="rs-container">
        <section className="rs-subhero rs-theme-vault">
          <div className="rs-subhero-row">
            <div>
              <div className="rs-hero-badge">
                <span className="rs-hero-dot" />
                <span>RAYSTRA VAULT &middot; PRIVATE EXCHANGE</span>
              </div>
              <h1>
                Beyond ordinary. <em>Entirely yours.</em>
              </h1>
              <p>
                A considered gateway to verified luxury assets, business equity, and enterprise AI
                compute infrastructure &mdash; structured for clarity and discretion.
              </p>
            </div>
            <div className="rs-subhero-actions">
              <a href="#collection" className="rs-btn-primary">
                Explore Collection <ArrowUpRight size={15} />
              </a>
              <Link href="/sell" className="rs-btn-secondary">
                List an Asset
              </Link>
              <button
                type="button"
                className="rs-btn-secondary"
                onClick={() => openEnquiry()}
                style={{ cursor: "pointer" }}
              >
                Private Office
              </button>
            </div>
          </div>

          <div className="rs-subhero-stats">
            <span>
              <Sparkles size={14} /> Approved live inventory
            </span>
            <span>
              <ShieldCheck size={14} /> Verified sellers &amp; private enquiries
            </span>
            <span>
              <Globe size={14} /> Live multi-currency FX settlement reference
            </span>
          </div>
        </section>

        <section className="rs-section" id="collection" style={{ paddingTop: 12 }}>
          <div className="rs-section-head">
            <div>
              <span className="rs-kicker">THE RAYSTRA EDIT</span>
              <h2>Approved Live Opportunities</h2>
            </div>
            <p>
              Search supercars, yachts, jets, companies, and enterprise GPU clusters directly from
              verified RAYSTRA inventory.
            </p>
          </div>

          <div className="rs-mkt-toolbar">
            <div className="rs-mkt-search">
              <Search size={17} />
              <input
                aria-label="Search assets"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search supercars, yachts, jets, AI GPU clusters, companies or locations..."
              />
            </div>

            <div className="rs-mkt-pills">
              {categories.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`rs-mkt-pill ${category === item ? "active" : ""}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="rs-mkt-grid">
            {loadState === "loading" && (
              <div className="rs-mkt-state">Loading approved RAYSTRA opportunities&hellip;</div>
            )}

            {loadState === "error" && (
              <div className="rs-mkt-state">
                {loadError}
                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="rs-btn-secondary"
                    onClick={() => window.location.reload()}
                    style={{ cursor: "pointer" }}
                  >
                    Retry Loading
                  </button>
                </div>
              </div>
            )}

            {loadState === "ready" &&
              filtered.slice(0, 9).map((item, index) => (
                <article
                  className="rs-mkt-card"
                  key={item.id}
                  style={{ animationDelay: `${index * 55}ms` }}
                >
                  <div style={{ padding: "10px 10px 0" }}>
                    <RaystraListingMediaStrip
                      title={item.title}
                      category={item.category}
                      location={[item.city, item.country].filter(Boolean).join(", ")}
                      priceLabel={formatPrice(item.price, item.currency)}
                      images={
                        item.image_urls?.length
                          ? item.image_urls
                          : ["https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=80"]
                      }
                      viewerRole="buyer"
                      compact
                    />
                  </div>

                  <div className="rs-mkt-body">
                    <div className="rs-mkt-loc">
                      <MapPin size={12} />
                      <span>
                        {[item.city, item.country].filter(Boolean).join(", ") ||
                          "Location on request"}
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="rs-mkt-desc">
                      {item.description.slice(0, 105)}
                      {item.description.length > 105 ? "..." : ""}
                    </p>

                    <div className="rs-mkt-foot">
                      <span className="rs-mkt-price">
                        {formatPrice(item.price, item.currency)}
                      </span>
                      <button
                        type="button"
                        className="rs-mkt-detail-btn"
                        onClick={() => setSelected(item)}
                      >
                        View details <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}

            {loadState === "ready" && filtered.length === 0 && (
              <div className="rs-mkt-state">
                {listings.length === 0
                  ? "No approved live listings are published yet. New submissions appear here after admin approval."
                  : "No matching assets in this category yet. Try another category or submit a private acquisition request below."}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 12,
              flexWrap: "wrap",
              marginTop: 28,
            }}
          >
            <Link className="rs-btn-primary" href="/marketplace/discover">
              Discover All Listings <ArrowUpRight size={15} />
            </Link>
            <Link className="rs-btn-secondary" href="/sell">
              Submit Asset or AI Hardware <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>

        <section id="fx-converter" className="rs-fx-frame">
          <RaystraFxConverter />
        </section>

        <section className="rs-mkt-private" id="private-office">
          <div className="rs-mkt-private-copy">
            <span className="rs-kicker">RAYSTRA PRIVATE OFFICE</span>
            <h2>Some acquisitions deserve a private conversation.</h2>
            <p>
              Looking for an off-market aircraft, rare timepiece, company acquisition, or
              enterprise GPU allocation? Share your requirements discreetly with our desk.
            </p>
            <button
              type="button"
              className="rs-btn-primary"
              onClick={() => openEnquiry()}
              style={{ cursor: "pointer", border: 0 }}
            >
              Begin a Private Enquiry <ArrowUpRight size={15} />
            </button>
          </div>
          <div aria-hidden="true" style={{ opacity: 0.9 }}>
            <RaystraLogo size={112} showWordmark={false} />
          </div>
        </section>
      </div>

      <RaystraVisualShowcase compact />
      <RaystraFooter />

      {selected && (
        <div className="rs-modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="rs-modal-box"
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.title} details`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="rs-modal-close"
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            {selected.image_urls?.[0] && (
              <img src={selected.image_urls[0]} alt={selected.title} />
            )}
            <div className="rs-modal-content">
              <span className="rs-kicker">
                {selected.category}
                {selected.city || selected.country
                  ? ` · ${[selected.city, selected.country].filter(Boolean).join(", ")}`
                  : ""}
              </span>
              <h2 style={{ margin: "6px 0 12px", fontSize: 24, color: "#fff" }}>
                {selected.title}
              </h2>
              <p style={{ margin: "0 0 16px", fontSize: 14, lineHeight: 1.7, color: "#b6bece" }}>
                {selected.description}
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                  marginBottom: 22,
                }}
              >
                <strong style={{ color: "#e5c167", fontSize: 20 }}>
                  {formatPrice(selected.price, selected.currency)}
                </strong>
                {selected.seller_verification_status === "verified" && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 12.5,
                      color: "#6ee7b7",
                    }}
                  >
                    <CheckCircle2 size={14} /> Verified Seller
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="rs-btn-primary"
                  onClick={() => openEnquiry(selected)}
                  style={{ cursor: "pointer", border: 0 }}
                >
                  Enquire About Asset <ArrowUpRight size={15} />
                </button>
                <Link
                  className="rs-btn-secondary"
                  href={`/checkout?listing_id=${encodeURIComponent(selected.id)}`}
                >
                  Checkout <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
          </section>
        </div>
      )}

      {enquiryOpen && (
        <div className="rs-modal-backdrop" onClick={() => setEnquiryOpen(false)}>
          <section
            className="rs-modal-box"
            role="dialog"
            aria-modal="true"
            aria-label="Private buyer enquiry"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="rs-modal-close"
              onClick={() => setEnquiryOpen(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="rs-modal-content">
              {enquirySent ? (
                <div style={{ padding: "12px 0" }}>
                  <span className="rs-kicker">ENQUIRY RECEIVED</span>
                  <h2 style={{ margin: "6px 0 10px", color: "#fff" }}>Thank you.</h2>
                  <p style={{ color: "#b6bece", fontSize: 14, lineHeight: 1.65, marginBottom: 20 }}>
                    Your enquiry has been saved securely for the RAYSTRA Private Office team.
                  </p>
                  <button
                    type="button"
                    className="rs-btn-primary"
                    onClick={() => setEnquiryOpen(false)}
                    style={{ cursor: "pointer", border: 0 }}
                  >
                    Close
                  </button>
                </div>
              ) : (
                <>
                  <span className="rs-kicker">RAYSTRA PRIVATE OFFICE</span>
                  <h2 style={{ margin: "6px 0 6px", color: "#fff" }}>Start a conversation.</h2>
                  <p style={{ margin: 0, color: "#98a0b3", fontSize: 13.5 }}>
                    Tell us about the asset or compute allocation you are looking for.
                  </p>
                  <form className="rs-form" onSubmit={submitEnquiry}>
                    <div>
                      <label htmlFor="rs-name">Full name</label>
                      <input
                        id="rs-name"
                        required
                        maxLength={100}
                        autoComplete="name"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Your name"
                      />
                    </div>
                    <div>
                      <label htmlFor="rs-email">Email address</label>
                      <input
                        id="rs-email"
                        required
                        type="email"
                        autoComplete="email"
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </div>
                    <div>
                      <label htmlFor="rs-budget">Indicative budget (optional)</label>
                      <select
                        id="rs-budget"
                        value={buyerBudget}
                        onChange={(e) => setBuyerBudget(e.target.value)}
                      >
                        <option value="">Prefer not to say</option>
                        <option>Under $1 million</option>
                        <option>$1 million-$10 million</option>
                        <option>$10 million-$50 million</option>
                        <option>$50 million-$100 million</option>
                        <option>$100 million+</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="rs-message">Requirements</label>
                      <textarea
                        id="rs-message"
                        rows={3}
                        maxLength={2000}
                        value={buyerMessage}
                        onChange={(e) => setBuyerMessage(e.target.value)}
                        placeholder="Share your requirements (optional)"
                      />
                    </div>
                    {formError && (
                      <p style={{ color: "#f1a49a", fontSize: 12.5, margin: 0 }}>{formError}</p>
                    )}
                    <button
                      type="submit"
                      className="rs-btn-primary"
                      disabled={submitting}
                      style={{ cursor: "pointer", border: 0, justifyContent: "center" }}
                    >
                      {submitting ? "Submitting..." : "Submit Private Enquiry"}
                      <ArrowUpRight size={15} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}