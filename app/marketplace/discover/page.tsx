"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraFxConverter from "@/components/RaystraFxConverter";
import { getSupabaseClient } from "../../../lib/supabase";

type SavedSearch = { id: number; name: string; query: string; category: string; collection: string; location: string; condition: string; maxPrice: string; createdAt: string };

type Asset = {
  id: string | number;
  listingId?: string;
  listingType?: "sale" | "rent" | "business_sale" | "fundraising";
  rentalPrice?: number | null;
  rentalCurrency?: string | null;
  rentalPeriod?: string | null;
  securityDeposit?: number | null;
  minimumRentalDays?: number | null;
  availabilityStatus?: string | null;
  businessValuation?: number | null;
  fundingTarget?: number | null;
  equityOfferedPercent?: number | null;
  name: string;
  category: string;
  price: number;
  currency: string;
  location: string;
  description: string;
  image: string;
  images?: string[];
  featured?: boolean;
  verifiedSeller?: boolean;
  seller_verification_status?: string;
  collection: string;
  status?: string;
  condition?: string | null;
  city?: string | null;
  country?: string | null;
  created_at?: string;
};

const categories = [
  "All categories",
  "Supercars & Hypercars",
  "Private Jets",
  "Helicopters",
  "Yachts & Superyachts",
  "Luxury Real Estate",
  "Designer Bags & Fashion",
  "Luxury Watches & Jewellery",
  "Fine Art & Rare Collectibles",
  "Companies & Business Interests",
  "AI Compute & Semiconductor Hardware",
  "Gold, Diamonds & Precious Materials",
  "Other Exceptional Assets",
];

const money = (amount: number, currency: string) => {
  if (!Number.isFinite(amount)) return "Price on request";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency || "USD"} ${amount.toLocaleString("en-US")}`;
  }
};

const listingTypeLabel = (type?: Asset["listingType"]) => ({
  sale: "For sale",
  rent: "For rent",
  business_sale: "Business acquisition",
  fundraising: "Investment opportunity",
}[type || "sale"]);

const assetPriceLabel = (asset: Asset) => {
  if (asset.listingType === "rent" && asset.rentalPrice) {
    return `${money(asset.rentalPrice, asset.rentalCurrency || asset.currency)} / ${asset.rentalPeriod || "period"}`;
  }
  if (asset.listingType === "business_sale" && asset.businessValuation) {
    return money(asset.businessValuation, asset.currency);
  }
  if (asset.listingType === "fundraising" && asset.fundingTarget) {
    return `Target ${money(asset.fundingTarget, asset.currency)}`;
  }
  return money(asset.price, asset.currency);
};

export default function RaystraMarketplaceDiscoverPage() {
  const [query, setQuery] = useState("");
  const [dbAssets, setDbAssets] = useState<Asset[]>([]);
  const [listingLoadState, setListingLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [listingLoadError, setListingLoadError] = useState("");
  const [category, setCategory] = useState("All categories");
  const [listingTypeFilter, setListingTypeFilter] = useState("all");
  const [collection, setCollection] = useState("All collections");
  const [location, setLocation] = useState("");
  const [condition, setCondition] = useState("Any condition");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sort, setSort] = useState("featured");
  const [maxPrice, setMaxPrice] = useState("");
  const [favorites, setFavorites] = useState<(string | number)[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const [notice, setNotice] = useState("");
  const [enquiryAsset, setEnquiryAsset] = useState<Asset | null>(null);
  const [buyAsset, setBuyAsset] = useState<Asset | null>(null);
  const [buyLoading, setBuyLoading] = useState(false);
  const [buyError, setBuyError] = useState("");
  const [buyResult, setBuyResult] = useState<any>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerMessage, setBuyerMessage] = useState("");
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);

  const collections = useMemo(
    () => ["All collections", ...Array.from(new Set(dbAssets.map((asset) => asset.collection).filter(Boolean)))],
    [dbAssets]
  );

  const selectedImages: string[] = selected
    ? selected.images && selected.images.length > 0
      ? selected.images
      : selected.image
        ? [selected.image]
        : []
    : [];

  useEffect(() => {
    let cancelled = false;

    async function loadApprovedListings() {
      try {
        const response = await fetch("/api/listings", { cache: "no-store" });
        if (!response.ok) {
          const failure = await response.json().catch(() => ({}));
          if (!cancelled) {
            setListingLoadState("error");
            setListingLoadError(failure.error || `Marketplace request failed (${response.status}).`);
          }
          return;
        }

        const result = await response.json();
        if (!Array.isArray(result.listings) || cancelled) {
          if (!cancelled) {
            setListingLoadState("error");
            setListingLoadError("The marketplace returned an unexpected response.");
          }
          return;
        }

        const mapped: Asset[] = result.listings.map((listing: any) => ({
          id: `db-${listing.id}`,
          listingId: listing.id,
          listingType: listing.listing_type ?? "sale",
          rentalPrice: listing.rental_price == null ? null : Number(listing.rental_price),
          rentalCurrency: listing.rental_currency ?? null,
          rentalPeriod: listing.rental_period ?? null,
          securityDeposit: listing.security_deposit == null ? null : Number(listing.security_deposit),
          minimumRentalDays: listing.minimum_rental_days == null ? null : Number(listing.minimum_rental_days),
          availabilityStatus: listing.availability_status ?? "available",
          businessValuation: listing.business_valuation == null ? null : Number(listing.business_valuation),
          fundingTarget: listing.funding_target == null ? null : Number(listing.funding_target),
          equityOfferedPercent: listing.equity_offered_percent == null ? null : Number(listing.equity_offered_percent),
          name: listing.title,
          category: listing.category,
          price: Number(listing.price),
          image: listing.image_urls?.[0] || "",
          images: listing.image_urls || [],
          location: [listing.city, listing.country].filter(Boolean).join(", ") || "Location available on request",
          featured: false,
          verifiedSeller: listing.seller_verification_status === "verified",
          seller_verification_status: listing.seller_verification_status ?? "unverified",
          collection: "Recently Listed",
          description: listing.description || "",
          currency: listing.currency || "USD",
          condition: listing.condition,
          city: listing.city,
          country: listing.country,
          status: listing.status,
          created_at: listing.created_at,
        }));

        if (!cancelled) {
          setDbAssets(mapped);
          setListingLoadState("ready");
          setListingLoadError("");
        }
      } catch (error) {
        console.error("Marketplace listings fetch failed:", error);
        if (!cancelled) {
          setListingLoadState("error");
          setListingLoadError("Could not connect to the marketplace. Check your connection and try again.");
        }
      }
    }

    void loadApprovedListings();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("raystra-watchlist-v1");
      if (saved) setFavorites(JSON.parse(saved) as (string | number)[]);
      const savedSearchData = window.localStorage.getItem("raystra-saved-searches-v1");
      if (savedSearchData) setSavedSearches(JSON.parse(savedSearchData) as SavedSearch[]);
    } catch { /* Local storage optional */ }
  }, []);

  const toggleFavorite = (id: string | number) => {
    setFavorites((current) => {
      const exists = current.some((item) => String(item) === String(id));
      const next = exists ? current.filter((item) => String(item) !== String(id)) : [...current, id];
      try { window.localStorage.setItem("raystra-watchlist-v1", JSON.stringify(next)); } catch { /* optional */ }
      return next;
    });
  };

  // Fixed: dbAssets included in dependency array so approved listings render immediately on load
  const filteredAssets = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = dbAssets.filter((asset) => {
      const textMatch = !term || `${asset.name} ${asset.category} ${asset.location} ${asset.description}`.toLowerCase().includes(term);
      return (
        textMatch &&
        (category === "All categories" || asset.category === category) &&
        (listingTypeFilter === "all" || (asset.listingType || "sale") === listingTypeFilter) &&
        (collection === "All collections" || asset.collection === collection) &&
        (!location || asset.location.toLowerCase().includes(location.toLowerCase())) &&
        (condition === "Any condition" || asset.condition === condition) &&
        (!verifiedOnly || asset.verifiedSeller) &&
        (!featuredOnly || asset.featured) &&
        (!showFavorites || favorites.some((id) => String(id) === String(asset.id))) &&
        (!maxPrice || Number(maxPrice) <= 0 || asset.price <= Number(maxPrice))
      );
    });
    if (sort === "price-low") result.sort((a, b) => a.price - b.price);
    if (sort === "price-high") result.sort((a, b) => b.price - a.price);
    if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "featured") result.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    return result;
  }, [dbAssets, query, category, listingTypeFilter, collection, location, condition, verifiedOnly, featuredOnly, showFavorites, favorites, maxPrice, sort]);

  const saveCurrentSearch = () => {
    const name = window.prompt("Give this search a name (e.g. AI GPU Clusters or Monaco Yachts):");
    if (!name?.trim()) return;
    const item: SavedSearch = { id: Date.now(), name: name.trim().slice(0, 80), query, category, collection, location, condition, maxPrice, createdAt: new Date().toLocaleDateString() };
    setSavedSearches((current) => {
      const next = [item, ...current].slice(0, 20);
      try { window.localStorage.setItem("raystra-saved-searches-v1", JSON.stringify(next)); } catch { /* optional */ }
      return next;
    });
    setNotice(`Saved search â€œ${item.name}â€ on this browser.`);
  };

  const applySavedSearch = (item: SavedSearch) => {
    setQuery(item.query); setCategory(item.category); setCollection(item.collection);
    setLocation(item.location); setCondition(item.condition); setMaxPrice(item.maxPrice);
    setShowFavorites(false); setNotice(`Applied saved search â€œ${item.name}â€.`);
    document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" });
  };

  const deleteSavedSearch = (id: number) => {
    setSavedSearches((current) => {
      const next = current.filter((item) => item.id !== id);
      try { window.localStorage.setItem("raystra-saved-searches-v1", JSON.stringify(next)); } catch { /* optional */ }
      return next;
    });
  };

  const resetFilters = () => {
    setQuery(""); setCategory("All categories"); setListingTypeFilter("all"); setCollection("All collections"); setLocation("");
    setCondition("Any condition"); setVerifiedOnly(false); setFeaturedOnly(false); setMaxPrice(""); setSort("featured"); setShowFavorites(false);
  };

  const closeAllModals = () => {
    setSelected(null);
    setEnquiryAsset(null);
    setBuyAsset(null);
    setNotice("");
  };

  const submitEnquiry = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    if (!enquiryAsset) {
      setNotice("Please select an asset first.");
      return;
    }

    try {
      const response = await fetch("/api/buyer-enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyer_name: buyerName.trim(),
          buyer_email: buyerEmail.trim(),
          asset_interest: enquiryAsset.name,
          listing_id: enquiryAsset.listingId ?? "",
          budget_range: "Not provided",
          message: buyerMessage.trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We could not submit your enquiry.");

      setNotice("Your enquiry has been submitted successfully. Our team will review it.");
      setEnquiryAsset(null);
      setBuyerName("");
      setBuyerEmail("");
      setBuyerMessage("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    }
  };

  const fieldStyle: React.CSSProperties = { width: "100%", background: "#0c0c0b", border: "1px solid #3d3528", color: "#f6f0e5", borderRadius: 7, padding: "12px 13px", fontSize: 14 };
  const buttonStyle: React.CSSProperties = { border: "1px solid #c9a96b", borderRadius: 6, padding: "11px 15px", color: "#17130c", background: "#c9a96b", fontWeight: 700, cursor: "pointer" };
  const outlineButton: React.CSSProperties = { ...buttonStyle, background: "transparent", color: "#d8bd85" };

  return (
    <main className="raystra-marketplace" style={{ minHeight: "100vh", background: "#080808", color: "#f5f0e6", fontFamily: "Arial, Helvetica, sans-serif" }}>
      <style>{`
        @keyframes avFadeUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        .av-hero { animation: avFadeUp .7s ease both; }
        .av-quick-search { position: sticky; top: 0; z-index: 20; backdrop-filter: blur(16px); background: rgba(8,8,8,.94); border-bottom: 1px solid #30291e; }
        .av-card { cursor: pointer; animation: avFadeUp .55s ease both; transition: transform .28s ease, border-color .28s ease, box-shadow .28s ease; }
        .av-card:hover { transform: translateY(-6px); border-color: #7c653a !important; box-shadow: 0 18px 45px #0008, 0 0 0 1px #c9a96b16; }
        .av-card:focus-visible { outline: 2px solid #d7b873; outline-offset: 3px; }
        .av-stat { transition: transform .25s ease, border-color .25s ease, background .25s ease; }
        .av-stat:hover { transform: translateY(-4px); border-color: #80683d !important; background: #14120e !important; }
        .av-action { transition: transform .2s ease, box-shadow .2s ease; }
        .av-action:hover { transform: translateY(-2px); box-shadow: 0 7px 22px #c9a96b20; }
        .av-market-input:focus { outline: none; border-color: #c9a96b !important; box-shadow: 0 0 0 3px #c9a96b20; }
        .av-modal { animation: avFadeUp .25s ease both; }
      `}</style>

      <header style={{ position: "relative", zIndex: 100, borderBottom: "1px solid #2b251a", padding: "18px clamp(18px, 5vw, 72px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap", background: "#080808" }}>
        <Link href="/marketplace" style={{ color: "#d7b873", textDecoration: "none", letterSpacing: 5, fontSize: 22, fontWeight: 800 }}>RAYSTRA</Link>
        <nav style={{ display: "flex", alignItems: "center", gap: 15, flexWrap: "wrap", fontSize: 13 }}>
          <Link href="/" style={{ color: "#c9c0b0", textDecoration: "none" }}>Company</Link>
          <Link href="/marketplace" style={{ color: "#c9c0b0", textDecoration: "none" }}>Marketplace Home</Link>
          <Link href="/games-studio" style={{ color: "#c9c0b0", textDecoration: "none" }}>Games Studio</Link>
          <Link href="/silicon" style={{ color: "#c9c0b0", textDecoration: "none" }}>Silicon Lab</Link>
          <Link href="/sell" style={{ color: "#d7b873", textDecoration: "none" }}>Sell an Asset â†—</Link>
          <button type="button" style={outlineButton} onClick={() => { setShowFavorites((v) => !v); window.scrollTo({ top: 450, behavior: "smooth" }); }}>
            {showFavorites ? "View all assets" : `Watchlist (${favorites.length})`}
          </button>
          <RaystraAccountMenu />
        </nav>
      </header>

      <section className="av-hero" style={{ padding: "34px clamp(18px, 5vw, 72px) 22px", background: "radial-gradient(ellipse at 75% 10%, #292216 0%, #0b0b0a 42%, #080808 75%)" }}>
        <p style={{ color: "#d7b873", letterSpacing: 4, textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>The RAYSTRA private marketplace</p>
        <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: "clamp(34px, 5vw, 58px)", lineHeight: 1.02, maxWidth: 850, margin: "12px 0" }}>Exceptional assets.<br/><em style={{ color: "#d7b873" }}>Considered acquisitions.</em></h1>
        <p style={{ color: "#aaa397", lineHeight: 1.65, maxWidth: 640, fontSize: 14, margin: "10px 0" }}>Discover approved opportunities across supercars, aviation, yachts, luxury real estate, business equity, and enterprise AI compute infrastructure.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
          <a href="#discover" style={{ ...buttonStyle, textDecoration: "none" }}>Discover assets â†“</a>
          <Link href="/sell" style={{ ...outlineButton, textDecoration: "none" }}>List an asset â†—</Link>
        </div>
      </section>

      <section style={{ padding: "12px clamp(18px, 5vw, 72px) 18px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
        {[
          { n: String(dbAssets.length).padStart(2, "0"), t: "Approved live opportunities" },
          { n: String(new Set(dbAssets.map((asset) => asset.category)).size || categories.length - 1).padStart(2, "0"), t: "Asset categories" },
          { n: "04", t: "Ways to transact" }
        ].map((stat) => (
          <div className="av-stat" key={stat.t} style={{ padding: 18, border: "1px solid #30291e", borderRadius: 8, background: "#0d0d0c" }}>
            <div style={{ color: "#d7b873", fontSize: 26, fontFamily: "Georgia, serif" }}>{stat.n}</div>
            <div style={{ color: "#aaa397", fontSize: 12, marginTop: 5 }}>{stat.t}</div>
          </div>
        ))}
      </section>

      <section id="discover" style={{ padding: "20px clamp(18px, 5vw, 72px) 60px", scrollMarginTop: 78 }}>
        <div className="av-quick-search" style={{ padding: "12px 0", marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", maxWidth: 1000 }}>
            <div style={{ color: "#d7b873", fontSize: 18 }}>âŒ•</div>
            <input aria-label="Search all marketplace assets" className="av-market-input" style={{ ...fieldStyle, flex: 1, borderRadius: 999, padding: "14px 18px", background: "#11100e" }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search supercars, yachts, jets, AI GPU clusters, companies or locationsâ€¦" />
            <button type="button" className="av-action" style={{ ...buttonStyle, borderRadius: 999, padding: "13px 20px" }} onClick={() => document.getElementById("av-advanced-filters")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Filters</button>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
          <div>
            <p style={{ color: "#d7b873", letterSpacing: 3, fontSize: 10, textTransform: "uppercase" }}>Explore the collection</p>
            <h2 style={{ fontSize: "clamp(27px, 4vw, 40px)", fontWeight: 400, margin: "8px 0" }}>{showFavorites ? "Your watchlist" : "The marketplace"}</h2>
            <p style={{ color: "#999184", fontSize: 13 }}>{listingLoadState === "loading" ? "Loading approved listingsâ€¦" : `${filteredAssets.length} matching listing${filteredAssets.length === 1 ? "" : "s"}`}</p>
          </div>
          <button style={outlineButton} onClick={resetFilters}>Reset filters</button>
        </div>

        <div id="av-advanced-filters" style={{ border: "1px solid #30291e", background: "#0e0e0d", borderRadius: 10, padding: 14, marginBottom: 22 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 12 }}>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Listing type<select className="av-market-input" style={fieldStyle} value={listingTypeFilter} onChange={(e) => setListingTypeFilter(e.target.value)}><option value="all">All opportunities</option><option value="sale">For sale</option><option value="rent">For rent</option><option value="business_sale">Business acquisition</option><option value="fundraising">Investment / fundraising</option></select></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Category<select className="av-market-input" style={fieldStyle} value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Collection<select className="av-market-input" style={fieldStyle} value={collection} onChange={(e) => setCollection(e.target.value)}>{collections.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Location<input className="av-market-input" style={fieldStyle} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Dubai, Monaco, Mumbai" /></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Condition<select className="av-market-input" style={fieldStyle} value={condition} onChange={(e) => setCondition(e.target.value)}>{["Any condition", "New", "Excellent", "Good", "Pre-owned", "Early-stage", "Growth-stage", "Established business", "Not applicable"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Maximum asking price<input className="av-market-input" style={fieldStyle} type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} /></label>
            <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 12 }}>Sort by<select className="av-market-input" style={fieldStyle} value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">Featured first</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name Aâ€“Z</option></select></label>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}><button type="button" style={outlineButton} onClick={saveCurrentSearch}>Save this search</button><span style={{ color: "#8e8679", alignSelf: "center", fontSize: 12 }}>Saved searches are stored locally on this browser.</span></div>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginTop: 16, color: "#d2c8b7", fontSize: 13 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} /> Verified sellers only</label>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} /> Featured assets only</label>
          </div>
        </div>

        {savedSearches.length > 0 && <div style={{ border: "1px solid #30291e", background: "#0c0c0b", borderRadius: 9, padding: 16, marginBottom: 24 }}>
          <div style={{ color: "#d7b873", fontSize: 10, letterSpacing: 2, marginBottom: 12 }}>YOUR SAVED SEARCHES Â· THIS BROWSER ONLY</div>
          <div style={{ display: "grid", gap: 9 }}>{savedSearches.map((item) => <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, borderTop: "1px solid #282319", paddingTop: 10 }}>
            <div><div style={{ color: "#eee4d2", fontSize: 13 }}>{item.name}</div><div style={{ color: "#8e8679", fontSize: 11, marginTop: 4 }}>{[item.query, item.category !== "All categories" ? item.category : "", item.location, item.maxPrice ? `Up to ${Number(item.maxPrice).toLocaleString("en-US")}` : ""].filter(Boolean).join(" Â· ")}</div></div>
            <div style={{ display: "flex", gap: 8 }}><button type="button" style={outlineButton} onClick={() => applySavedSearch(item)}>Apply</button><button type="button" style={{ ...outlineButton, borderColor: "#49312b", color: "#d4a49b" }} onClick={() => deleteSavedSearch(item.id)}>Delete</button></div>
          </div>)}</div>
        </div>}

        {filteredAssets.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 285px), 1fr))", gap: 20 }}>
            {filteredAssets.map((asset) => (
              <article
                key={asset.id}
                className="av-card"
                role="button"
                tabIndex={0}
                aria-label={`Open full details for ${asset.name}`}
                onClick={() => { setActiveImageIndex(0); setSelected(asset); }}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActiveImageIndex(0); setSelected(asset); } }}
                style={{ border: "1px solid #30291e", borderRadius: 9, overflow: "hidden", background: "#10100f", display: "flex", flexDirection: "column" }}
              >
                <div style={{ position: "relative", height: 215, background: "#1b1915" }}>
                  {asset.image ? (
                    <img src={asset.image} alt={asset.name} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ width: "100%", height: 215, objectFit: "cover", display: "block" }} />
                  ) : (
                    <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#d7b873", fontSize: 12, letterSpacing: 2 }}>IMAGE PENDING</div>
                  )}
                  <button
                    type="button"
                    aria-label={favorites.some((id) => String(id) === String(asset.id)) ? "Remove from watchlist" : "Add to watchlist"}
                    onClick={(event) => { event.stopPropagation(); toggleFavorite(asset.id); }}
                    style={{ position: "absolute", top: 12, right: 12, border: "1px solid #75613b", background: "#090909e8", color: favorites.some((id) => String(id) === String(asset.id)) ? "#e5bb68" : "#f5f0e6", borderRadius: "50%", width: 40, height: 40, fontSize: 20, cursor: "pointer" }}
                  >
                    {favorites.some((id) => String(id) === String(asset.id)) ? "â™¥" : "â™¡"}
                  </button>
                </div>
                <div style={{ padding: 18, display: "flex", flexDirection: "column", flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <div style={{ color: "#d7b873", fontSize: 10, letterSpacing: 2, textTransform: "uppercase" }}>{asset.category}</div>
                    <span style={{ border: "1px solid #5b492b", color: "#e0c486", background: "#c9a96b0d", padding: "4px 7px", borderRadius: 4, fontSize: 9, letterSpacing: .7 }}>{listingTypeLabel(asset.listingType)}</span>
                  </div>
                  <h3 style={{ fontSize: 20, fontWeight: 500, margin: "10px 0 6px", fontFamily: "Georgia, serif" }}>{asset.name}</h3>
                  <div style={{ color: "#e0c486", fontSize: 18, fontFamily: "Georgia, serif", marginBottom: 8 }}>{assetPriceLabel(asset)}</div>
                  <p style={{ color: "#9e978a", fontSize: 12, margin: "0 0 10px" }}>âŒ– {asset.location}</p>
                  <p style={{ color: "#b8b0a3", fontSize: 13, lineHeight: 1.6, flex: 1 }}>{asset.description.slice(0, 140)}{asset.description.length > 140 ? "â€¦" : ""}</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 14px" }}>
                    <span style={{ border: "1px solid #413827", padding: "5px 7px", borderRadius: 4, color: "#c6bdad", fontSize: 10 }}>{asset.condition || "Not specified"}</span>
                    {asset.seller_verification_status === "verified" && (
                      <span style={{ border: "1px solid #52674a", padding: "5px 7px", borderRadius: 4, color: "#b9d6aa", fontSize: 10, fontWeight: 700 }}>âœ“ VERIFIED SELLER</span>
                    )}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                    <button type="button" className="av-action" style={{ ...outlineButton, width: "100%" }} onClick={(event) => { event.stopPropagation(); setActiveImageIndex(0); setSelected(asset); }}>View details</button>
                    <button type="button" className="av-action" style={{ ...outlineButton, width: "100%" }} onClick={(event) => { event.stopPropagation(); setEnquiryAsset(asset); }}>Enquire</button>
                    <button
                      type="button"
                      className="av-action"
                      style={{ ...buttonStyle, width: "100%", gridColumn: "1 / -1", background: "linear-gradient(100deg, #b89a54, #f0d99a, #c4a65e)" }}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelected(null); setEnquiryAsset(null); setNotice(""); setBuyError(""); setBuyResult(null);
                        setBuyAsset(asset);
                      }}
                    >
                      Buy Now (Sandbox) â†’
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div style={{ border: "1px solid #30291e", borderRadius: 8, padding: 35, textAlign: "center", color: "#aaa397" }}>
            {listingLoadState === "loading" ? "Connecting to the approved marketplace collectionâ€¦"
              : listingLoadState === "error" ? <><strong style={{ color: "#e6c98f" }}>Marketplace connection issue</strong><p>{listingLoadError}</p><button type="button" className="av-action" style={buttonStyle} onClick={() => window.location.reload()}>Retry loading</button></>
              : dbAssets.length === 0 ? "There are no approved live listings in the database yet. Pending submissions appear after admin approval."
              : "No matching assets. Try changing your filters or reset them."}
          </div>
        )}
      </section>

      <RaystraFxConverter />

      <section style={{ margin: "40px clamp(18px, 5vw, 72px) 60px", padding: "30px clamp(18px, 4vw, 42px)", border: "1px solid #4a3b25", borderRadius: 10, background: "linear-gradient(120deg, #17130d, #0d0d0c)" }}>
        <p style={{ color: "#d7b873", letterSpacing: 3, fontSize: 10 }}>SELL WITH RAYSTRA</p>
        <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 32, margin: "10px 0" }}>Have an exceptional asset or AI hardware cluster?</h2>
        <p style={{ color: "#aaa397", lineHeight: 1.8, maxWidth: 650, fontSize: 14 }}>Prepare a listing for review. Ownership, authenticity and transaction checks are required before any listing is approved.</p>
        <Link href="/sell" style={{ ...buttonStyle, display: "inline-block", textDecoration: "none", marginTop: 10 }}>Open Seller Studio â†—</Link>
      </section>

      <footer style={{ borderTop: "1px solid #2b251a", padding: "25px clamp(18px, 5vw, 72px)", color: "#81796c", fontSize: 11, lineHeight: 1.8 }}>
        <div style={{ color: "#d7b873", letterSpacing: 4, marginBottom: 10 }}>RAYSTRA</div>
        Only approved listings from the RAYSTRA platform are shown here. Any acquisition requires independent legal, title, and authenticity due diligence.
      </footer>

      {(selected || enquiryAsset || notice || buyAsset) && (
        <div role="dialog" aria-modal="true" onClick={closeAllModals} style={{ position: "fixed", inset: 0, background: "#000d", zIndex: 1000, display: "grid", placeItems: "center", padding: 16, overflowY: "auto" }}>
          <div className="av-modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(100%, 700px)", maxHeight: "92vh", overflowY: "auto", background: "#10100f", border: "1px solid #5a4728", borderRadius: 12, padding: 24, boxShadow: "0 20px 80px #000b" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, borderBottom: "1px solid #30291e", paddingBottom: 16 }}>
              <div>
                <div style={{ color: "#d7b873", letterSpacing: 3, fontSize: 12, fontFamily: "Georgia, serif" }}>RAYSTRA</div>
                <div style={{ color: "#81796c", fontSize: 9, letterSpacing: 2, marginTop: 5 }}>PRIVATE ASSET MARKETPLACE</div>
              </div>
              <button type="button" style={outlineButton} onClick={closeAllModals}>Close âœ•</button>
            </div>

            {notice ? (
              <div style={{ padding: "30px 5px" }}>
                <div style={{ color: "#b9d6aa", fontSize: 30, marginBottom: 15 }}>âœ“</div>
                <h2 style={{ color: "#e8dfcf", fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 26 }}>{notice}</h2>
                <button type="button" style={{ ...buttonStyle, marginTop: 14 }} onClick={closeAllModals}>Continue exploring</button>
              </div>
            ) : buyAsset ? (
              <div style={{ paddingTop: 20 }}>
                <p style={{ color: "#d7b873", letterSpacing: 3, fontSize: 10 }}>PRIVATE ACQUISITION Â· SANDBOX</p>
                <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28, margin: "8px 0" }}>Sandbox Checkout</h2>
                {buyAsset.image && <img src={buyAsset.image} alt={buyAsset.name} style={{ width: "100%", height: 210, objectFit: "cover", borderRadius: 8, margin: "14px 0" }} />}
                <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 22, margin: "6px 0" }}>{buyAsset.name}</h3>
                <p style={{ color: "#aaa397", fontSize: 12 }}>{buyAsset.category} Â· {buyAsset.location}</p>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid #30291e", fontSize: 13 }}>
                  <span style={{ color: "#aaa397" }}>Asset price</span>
                  <strong>{assetPriceLabel(buyAsset)}</strong>
                </div>

                {buyError && <p style={{ background: "#291515", border: "1px solid #6e3939", color: "#ffb3aa", borderRadius: 7, padding: 13, fontSize: 12 }}>{buyError}</p>}
                {buyResult && (
                  <div style={{ border: "1px solid #52674a", background: "#152016", borderRadius: 8, padding: 16, marginTop: 16 }}>
                    <p style={{ color: "#b9d6aa", fontSize: 15, margin: "0 0 8px" }}>Sandbox order created</p>
                    <p style={{ color: "#aaa397", fontSize: 12, margin: "0 0 6px" }}>Reference: {buyResult.order_number || buyResult.order_id || "Created"}</p>
                    <p style={{ color: "#d7b873", fontSize: 11, margin: 0 }}>Demo transaction only Â· No real payment processed.</p>
                  </div>
                )}

                <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
                  <button
                    type="button"
                    disabled={!buyAsset.listingId || buyLoading || !!buyResult}
                    style={{ ...buttonStyle, width: "100%", padding: 15, opacity: !buyAsset.listingId || buyLoading || !!buyResult ? 0.55 : 1 }}
                    onClick={async () => {
                      if (!buyAsset.listingId) return;
                      setBuyLoading(true); setBuyError(""); setBuyResult(null);
                      try {
                        const supabase = getSupabaseClient();
                        const { data, error: sessionError } = await supabase.auth.getSession();
                        if (sessionError || !data.session) throw new Error("Please log in with your buyer account before placing a sandbox order.");
                        const response = await fetch("/api/payments/sandbox", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
                          body: JSON.stringify({ listing_id: buyAsset.listingId }),
                        });
                        const payload = await response.json();
                        if (!response.ok) throw new Error(payload.error || "Unable to create sandbox order.");
                        setBuyResult(payload);
                      } catch (err) {
                        setBuyError(err instanceof Error ? err.message : "Unable to create order.");
                      } finally {
                        setBuyLoading(false);
                      }
                    }}
                  >
                    {buyLoading ? "Creating sandbox orderâ€¦" : buyResult ? "Sandbox Order Created" : "Confirm Sandbox Order â†’"}
                  </button>
                  {buyAsset.listingId && (
                    <Link href={`/checkout?listing_id=${encodeURIComponent(buyAsset.listingId)}`} style={{ ...outlineButton, display: "block", textAlign: "center", textDecoration: "none" }}>
                      Open Full Checkout Page (with FX summary) â†—
                    </Link>
                  )}
                </div>
              </div>
            ) : selected ? (
              <>
                <div style={{ marginTop: 20 }}>
                  {selectedImages.length > 0 ? (
                    <>
                      <div
                        onPointerDown={(event) => { if (selectedImages.length < 2) return; dragStartX.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); }}
                        onPointerUp={(event) => {
                          if (dragStartX.current === null || selectedImages.length < 2) return;
                          const delta = event.clientX - dragStartX.current;
                          dragStartX.current = null;
                          if (Math.abs(delta) < 24) return;
                          setActiveImageIndex((index) => Math.max(0, Math.min(selectedImages.length - 1, delta < 0 ? index + 1 : index - 1)));
                        }}
                        style={{ position: "relative", background: "#1b1915", borderRadius: 8, overflow: "hidden", userSelect: "none" }}
                      >
                        <img src={selectedImages[activeImageIndex]} alt={`${selected.name} - Photo ${activeImageIndex + 1}`} style={{ width: "100%", height: 340, objectFit: "cover", display: "block" }} draggable={false} />
                        {selectedImages.length > 1 && (
                          <>
                            <button type="button" disabled={activeImageIndex === 0} onClick={() => setActiveImageIndex((i) => i - 1)} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", background: "#090909dd", color: "#d7b873", border: "1px solid #75613b", borderRadius: "50%", width: 40, height: 40, cursor: "pointer" }}>â†</button>
                            <button type="button" disabled={activeImageIndex === selectedImages.length - 1} onClick={() => setActiveImageIndex((i) => i + 1)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "#090909dd", color: "#d7b873", border: "1px solid #75613b", borderRadius: "50%", width: 40, height: 40, cursor: "pointer" }}>â†’</button>
                          </>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ height: 220, display: "grid", placeItems: "center", background: "#1b1915", color: "#d7b873", letterSpacing: 2, fontSize: 11 }}>IMAGE PENDING</div>
                  )}
                </div>

                <p style={{ color: "#d7b873", fontSize: 11, letterSpacing: 3, marginTop: 22, textTransform: "uppercase" }}>{selected.category}</p>
                <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 30, margin: "8px 0 12px" }}>{selected.name}</h2>
                <div style={{ borderTop: "1px solid #30291e", borderBottom: "1px solid #30291e", padding: "16px 0", margin: "16px 0" }}>
                  <p style={{ color: "#9e978a", fontSize: 10, letterSpacing: 2, margin: "0 0 6px" }}>ASKING PRICE</p>
                  <div style={{ color: "#e0c486", fontSize: 26, fontFamily: "Georgia, serif" }}>{assetPriceLabel(selected)}</div>
                </div>
                <p style={{ color: "#aaa397", lineHeight: 1.8, fontSize: 14, whiteSpace: "pre-wrap" }}>{selected.description}</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
                  <button type="button" style={{ ...outlineButton, width: "100%" }} onClick={() => { setEnquiryAsset(selected); setSelected(null); }}>Private enquiry â†’</button>
                  <button type="button" style={{ ...buttonStyle, width: "100%", background: "linear-gradient(100deg, #b89a54, #f0d99a, #c4a65e)" }} onClick={() => { const target = selected; setSelected(null); setBuyAsset(target); }}>Start sandbox acquisition â†’</button>
                </div>
              </>
            ) : enquiryAsset ? (
              <>
                <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28, marginTop: 22 }}>Private Asset Enquiry</h2>
                <p style={{ color: "#d7b873", fontSize: 13 }}>{enquiryAsset.name}</p>
                <form onSubmit={submitEnquiry} style={{ display: "grid", gap: 14, marginTop: 16 }}>
                  <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 13 }}>Full name<input required maxLength={100} style={fieldStyle} value={buyerName} onChange={(e) => setBuyerName(e.target.value)} /></label>
                  <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 13 }}>Email address<input required type="email" maxLength={254} style={fieldStyle} value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} /></label>
                  <label style={{ display: "grid", gap: 7, color: "#c8c0b3", fontSize: 13 }}>Message<textarea required minLength={10} maxLength={1500} rows={4} style={fieldStyle} value={buyerMessage} onChange={(e) => setBuyerMessage(e.target.value)} placeholder="Tell us about your interest in this asset..." /></label>
                  <button type="submit" style={{ ...buttonStyle, width: "100%" }}>Submit Private Enquiry â†’</button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}