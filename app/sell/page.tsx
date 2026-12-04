"use client";
import RaystraLogo from "@/components/RaystraLogo";
import { RaystraFooter } from "@/components/RaystraShell";
import "@/app/raystra-redesign.css";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import RaystraListingMediaStrip from "@/components/RaystraListingMediaStrip";

type ListingType = "sale" | "rent" | "business_sale" | "fundraising";
type PhotoPreview = { name: string; url: string; size: number };

const categories = [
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

const currencies = ["USD", "EUR", "GBP", "INR", "AED", "CHF"];

const listingTypes: { value: ListingType; title: string; description: string; icon: string }[] = [
  { value: "sale", title: "Sell an asset", description: "Offer an exceptional item or AI hardware cluster for purchase.", icon: "↗" },
  { value: "rent", title: "Rent out an asset", description: "Offer access or compute allocation for a defined period.", icon: "◷" },
  { value: "business_sale", title: "Sell a business", description: "Invite confidential acquisition enquiries.", icon: "◇" },
  { value: "fundraising", title: "Raise investment", description: "Present a startup or business funding opportunity.", icon: "✳" },
];

export default function SellPage() {
  const [listingType, setListingType] = useState<ListingType>("sale");
  const [stepMode] = useState<"choose" | "details">("choose");
  void stepMode;
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [ownershipStatus, setOwnershipStatus] = useState("I own this asset");
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [form, setForm] = useState({
    title: "", category: categories[0], price: "", currency: "USD", condition: "Excellent",
    location: "", description: "", sellerName: "", sellerEmail: "", rentalPrice: "",
    rentalCurrency: "USD", rentalPeriod: "daily", securityDeposit: "", minimumRentalDays: "1",
    availabilityStatus: "available", businessValuation: "", fundingTarget: "", equityOfferedPercent: "",
  });

  function updateField(field: keyof typeof form, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    if (photos.length + files.length > 8) return setError("You can select a maximum of 8 photos.");
    if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type))) return setError("Please select JPG, PNG or WebP images only.");
    if (files.some((file) => file.size > 8 * 1024 * 1024)) return setError("Each photo must be 8 MB or smaller.");
    Promise.all(files.map((file) => new Promise<PhotoPreview>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, url: String(reader.result), size: file.size });
      reader.onerror = () => reject(new Error("Could not read one of the selected photos."));
      reader.readAsDataURL(file);
    }))).then((newPhotos) => setPhotos((previous) => [...previous, ...newPhotos]))
      .catch(() => setError("A photo could not be read. Please try again."));
  }

  function removePhoto(index: number) {
    setPhotos((previous) => previous.filter((_, photoIndex) => photoIndex !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (form.description.trim().length < 20) return setError("Please provide at least 20 characters describing the listing.");
    if (!ownershipConfirmed) return setError("Please confirm the listing details are accurate and evidence of ownership or authority can be provided if requested.");
    const locationParts = form.location.split(",");
    const city = locationParts[0]?.trim() || "";
    const country = locationParts.slice(1).join(",").trim();
    if (!city || !country) return setError("Enter the location as City, Country.");
    if (listingType === "rent" && (!form.rentalPrice || Number(form.rentalPrice) <= 0)) return setError("Enter a rental price greater than zero.");
    if (listingType === "rent" && Number(form.minimumRentalDays || 1) < 1) return setError("Minimum rental duration must be at least one day.");
    if (["business_sale", "fundraising"].includes(listingType) && (!form.businessValuation || Number(form.businessValuation) <= 0)) return setError("Enter a valid business valuation.");
    if (listingType === "fundraising") {
      if (!form.fundingTarget || Number(form.fundingTarget) <= 0) return setError("Enter a funding target greater than zero.");
      const equity = Number(form.equityOfferedPercent);
      if (form.equityOfferedPercent !== "" && (equity < 0 || equity > 100)) return setError("Equity offered must be between 0 and 100 percent.");
    }

    setLoading(true);
    try {
      const effectivePrice = listingType === "rent" ? form.rentalPrice : listingType === "sale" ? form.price : form.businessValuation;
      if (!effectivePrice || Number(effectivePrice) <= 0) throw new Error(listingType === "sale" ? "Enter an asking price greater than zero." : "Enter a valid price or valuation.");

      const supabase = getSupabaseClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) throw new Error("Please log in before submitting a listing.");

      let imageUrls: string[] = [];
      if (photos.length) {
        const photoFormData = new FormData();
        for (const photo of photos) {
          const response = await fetch(photo.url);
          const blob = await response.blob();
          photoFormData.append("photos", new File([blob], photo.name, { type: blob.type }));
        }
        const uploadResponse = await fetch("/api/listing-photos", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, body: photoFormData });
        const uploadResult = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadResult.error || "Photo upload failed.");
        imageUrls = Array.isArray(uploadResult.imageUrls) ? uploadResult.imageUrls : [];
      }
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          title: form.title.trim(), category: form.category, description: form.description.trim(),
          price: effectivePrice, currency: listingType === "rent" ? form.rentalCurrency : form.currency,
          condition: form.condition, city, country, image_urls: imageUrls, listing_type: listingType,
          rental_price: listingType === "rent" ? Number(form.rentalPrice) : null,
          rental_currency: listingType === "rent" ? form.rentalCurrency : null,
          rental_period: listingType === "rent" ? form.rentalPeriod : null,
          security_deposit: listingType === "rent" && form.securityDeposit ? Number(form.securityDeposit) : null,
          minimum_rental_days: listingType === "rent" ? Number(form.minimumRentalDays || 1) : null,
          availability_status: listingType === "rent" ? form.availabilityStatus : null,
          business_valuation: ["business_sale", "fundraising"].includes(listingType) ? Number(form.businessValuation) : null,
          funding_target: listingType === "fundraising" ? Number(form.fundingTarget) : null,
          equity_offered_percent: listingType === "fundraising" && form.equityOfferedPercent !== "" ? Number(form.equityOfferedPercent) : null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn't submit your listing. Please try again.");
      setSubmitted(true);
    } catch (submissionError) {
      console.error("Listing submission failed:", submissionError);
      setError(submissionError instanceof Error ? submissionError.message : "Could not connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const selectedType = listingTypes.find((item) => item.value === listingType)!;

  return (
    <main className="sell-page">
      <style jsx global>{`
        @keyframes raystraRise { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
        @keyframes raystraGlow { 0%,100% { box-shadow:0 0 0 rgba(212,181,107,0) } 50% { box-shadow:0 0 26px rgba(212,181,107,.09) } }
        .sell-page { min-height:100vh; background:radial-gradient(ellipse at 50% 0%,#242015 0%,#0a0a08 42%,#070706 100%); color:#f5f0e5; font-family:Arial,sans-serif }
        .sell-page * { box-sizing:border-box }
        .sell-page .topbar { display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap; padding:22px clamp(18px,6vw,88px); border-bottom:1px solid #302b20; backdrop-filter:blur(14px) }
        .sell-page .brand { color:#dfc27b; text-decoration:none; letter-spacing:5px; font-size:18px; font-weight:600 }
        .sell-page .top-links { display:flex; align-items:center; gap:18px; flex-wrap:wrap }
        .sell-page .backlink { color:#d1c7ae; text-decoration:none; font-size:13px; transition:color .2s }
        .sell-page .backlink:hover { color:#f2d88e }
        .sell-page .container { max-width:980px; margin:0 auto; padding:56px 20px 84px }
        .sell-page .eyebrow { color:#dfc27b; font-size:11px; letter-spacing:4px; text-align:center }
        .sell-page .hero-title { font:400 clamp(36px,6vw,62px)/1.08 Georgia,serif; text-align:center; margin:18px 0; letter-spacing:-1px }
        .sell-page .hero-copy { max-width:620px; margin:0 auto 38px; text-align:center; color:#aaa598; line-height:1.8; font-size:14px }
        .sell-page .panel { border:1px solid #383123; background:linear-gradient(145deg,rgba(22,21,17,.96),rgba(12,12,10,.98)); border-radius:18px; padding:clamp(20px,4vw,42px); box-shadow:0 25px 80px rgba(0,0,0,.24); animation:raystraRise .55s ease both }
        .sell-page .type-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin:22px 0 34px }
        .sell-page .type-card { text-align:left; color:#e9e1ce; background:#11110e; border:1px solid #3b362a; border-radius:12px; padding:17px 14px; min-height:150px; cursor:pointer; transition:transform .22s,border-color .22s,background .22s }
        .sell-page .type-card:hover { transform:translateY(-3px); border-color:#9f854e }
        .sell-page .type-card[aria-pressed="true"] { border-color:#d4b56b; background:linear-gradient(145deg,rgba(212,181,107,.15),rgba(17,17,14,.9)); animation:raystraGlow 2.4s ease-in-out infinite }
        .sell-page .type-icon { display:block; font-size:23px; color:#e2c477; margin-bottom:13px }
        .sell-page .type-title { display:block; font-size:13px; font-weight:700; line-height:1.45 }
        .sell-page .type-description { display:block; color:#9e988b; font-size:11px; line-height:1.55; margin-top:7px }
        .sell-page .section-title { font:400 26px Georgia,serif; margin:34px 0 8px }
        .sell-page .section-copy { color:#9e988b; font-size:12px; line-height:1.7; margin:0 0 8px }
        .sell-page label.field-label { display:block; color:#d8cba9; font-size:11px; letter-spacing:1.2px; margin-top:19px }
        .sell-page input:not([type="checkbox"]):not([type="file"]),.sell-page select,.sell-page textarea { width:100%; padding:13px 14px; margin-top:8px; border:1px solid #403a2d; border-radius:8px; background:#10100e; color:#f5f0e5; font-size:14px; outline:none; transition:border-color .2s,box-shadow .2s }
        .sell-page input:focus,.sell-page select:focus,.sell-page textarea:focus { border-color:#c8a85e; box-shadow:0 0 0 3px rgba(212,181,107,.10) }
        .sell-page input[type="file"] { width:100%; margin-top:8px; padding:12px; border:1px dashed #514630; border-radius:8px; color:#c8bea8 }
        .sell-page .field-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 16px }
        .sell-page .hint { color:#898373; font-size:11px; line-height:1.7; margin-top:8px }
        .sell-page .photo-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(125px,1fr)); gap:12px; margin-top:16px }
        .sell-page .photo-card { min-width:0; border:1px solid #393326; border-radius:10px; padding:8px; background:#10100e; animation:raystraRise .3s ease both }
        .sell-page .photo-card img { width:100%; height:115px; object-fit:cover; border-radius:6px; display:block }
        .sell-page .btn { width:100%; border:1px solid #d4b56b; border-radius:8px; padding:15px 18px; margin-top:24px; background:linear-gradient(110deg,#c4a258,#ead28d); color:#15120a; font-size:12px; font-weight:800; letter-spacing:1.4px; cursor:pointer; transition:transform .2s,filter .2s }
        .sell-page .btn:hover:not(:disabled) { transform:translateY(-2px); filter:brightness(1.07) }
        .sell-page .btn:disabled { opacity:.55; cursor:wait }
        .sell-page .btn-secondary { background:transparent; color:#dfc27b }
        .sell-page .notice { border:1px solid #4d432d; background:rgba(212,181,107,.07); color:#e6d8b4; border-radius:10px; padding:13px 15px; line-height:1.65; font-size:12px; margin-top:18px }
        .sell-page .error { color:#ffaaa0; background:rgba(150,40,30,.12); border:1px solid #703b32; border-radius:8px; padding:12px 14px; line-height:1.6; font-size:13px; margin-top:18px }
        .sell-page .footer { border-top:1px solid #29271f; padding:24px; text-align:center; color:#817b6e; font-size:11px; letter-spacing:2px }
        @media(max-width:760px) { .sell-page .type-grid { grid-template-columns:repeat(2,minmax(0,1fr)) } .sell-page .container { padding-top:38px } }
        @media(max-width:480px) { .sell-page .topbar { padding:18px } .sell-page .brand { letter-spacing:3px; font-size:16px } .sell-page .type-grid,.sell-page .field-grid { grid-template-columns:1fr } .sell-page .type-card { min-height:unset } .sell-page .hero-copy { font-size:13px } }
      `}</style>

      <header className="topbar">
        <Link href="/" className="rs-logo-wrap" aria-label="RAYSTRA home"><RaystraLogo size={34} subtitle="PRIVATE SELLER DESK" /></Link>
        <div className="top-links">
          <Link href="/seller-dashboard" className="backlink">Seller Dashboard</Link>
          <Link href="/marketplace" className="backlink">← Back to marketplace</Link>
        </div>
      </header>

      <section className="container">
        <p className="eyebrow">THE PRIVATE SELLER EXPERIENCE</p>
        <h1 className="hero-title">Your exceptional asset.<br /><span style={{ color: "#dfc27b", fontStyle: "italic" }}>A world of possibilities.</span></h1>
        <p className="hero-copy">Sell, rent out, or present a luxury asset, enterprise AI hardware cluster, or business opportunity to a global audience.</p>

        {submitted ? <section className="panel" aria-live="polite">
          <p className="eyebrow">SUBMISSION RECEIVED</p><h2 className="hero-title" style={{ fontSize: "clamp(28px,4vw,42px)" }}>Your opportunity is under review.</h2>
          <p className="hero-copy" style={{ marginBottom: 24 }}>Your submission was received. It is not public yet and requires RAYSTRA review. This confirmation does not imply ownership, business claims or investment terms have been verified.</p>
          <div className="notice"><strong>Listing type:</strong> {selectedType.title}<br /><strong>Category:</strong> {form.category}<br /><strong>Title:</strong> {form.title}<br /><strong>Location:</strong> {form.location}<br /><strong>Price / valuation:</strong> {listingType === "rent" ? `${form.rentalCurrency} ${form.rentalPrice} / ${form.rentalPeriod}` : `${form.currency} ${listingType === "sale" ? form.price : form.businessValuation}`}</div>
          {photos.length > 0 && <div className="photo-grid">{photos.map((photo, index) => <div className="photo-card" key={`${photo.name}-${index}`}><img src={photo.url} alt={`Submitted listing photo ${index + 1}`} /></div>)}</div>}
          <button type="button" className="btn" onClick={() => setSubmitted(false)}>Edit listing details</button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Print submission summary</button>
          <Link href="/marketplace" className="btn btn-secondary" style={{ display: "block", textAlign: "center", textDecoration: "none" }}>Return to marketplace</Link>
        </section> : <form onSubmit={handleSubmit} className="panel">
          <h2 className="section-title" style={{ marginTop: 0 }}>What would you like to do?</h2><p className="section-copy">Choose a listing type. The form will adapt to your selection.</p>
          <div className="type-grid" role="group" aria-label="Choose listing type">{listingTypes.map((type) => <button key={type.value} type="button" className="type-card" aria-pressed={listingType === type.value} onClick={() => { setListingType(type.value); setError(""); }}><span className="type-icon" aria-hidden="true">{type.icon}</span><span className="type-title">{type.title}</span><span className="type-description">{type.description}</span></button>)}</div>

          <h2 className="section-title">Opportunity details</h2><div className="field-grid">
            <div><label className="field-label" htmlFor="title">{listingType === "fundraising" ? "BUSINESS / STARTUP NAME *" : listingType === "business_sale" ? "BUSINESS NAME *" : "LISTING TITLE *"}</label><input id="title" required maxLength={150} value={form.title} onChange={(e) => updateField("title", e.target.value)} placeholder={listingType === "rent" ? "e.g. Private yacht or 8x H200 GPU rack allocation" : listingType === "fundraising" ? "e.g. Fabless AI semiconductor startup" : listingType === "business_sale" ? "e.g. Established hospitality group" : "e.g. Limited-edition supercar or AI compute cluster"} /></div>
            <div><label className="field-label" htmlFor="category">CATEGORY *</label><select id="category" value={form.category} onChange={(e) => updateField("category", e.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
          </div>

          {listingType === "sale" && <div className="field-grid"><div><label className="field-label" htmlFor="price">ASKING PRICE *</label><input id="price" type="number" min="1" step="any" required value={form.price} onChange={(e) => updateField("price", e.target.value)} placeholder="Enter asking price" /></div><div><label className="field-label" htmlFor="currency">CURRENCY</label><select id="currency" value={form.currency} onChange={(e) => updateField("currency", e.target.value)}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></div></div>}

          {listingType === "rent" && <><div className="field-grid">
            <div><label className="field-label" htmlFor="rentalPrice">RENTAL PRICE *</label><input id="rentalPrice" type="number" min="0.01" step="any" required value={form.rentalPrice} onChange={(e) => updateField("rentalPrice", e.target.value)} placeholder="Rate per period" /></div>
            <div><label className="field-label" htmlFor="rentalCurrency">RENTAL CURRENCY *</label><select id="rentalCurrency" value={form.rentalCurrency} onChange={(e) => updateField("rentalCurrency", e.target.value)}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></div>
            <div><label className="field-label" htmlFor="rentalPeriod">RENTAL PERIOD *</label><select id="rentalPeriod" value={form.rentalPeriod} onChange={(e) => updateField("rentalPeriod", e.target.value)}><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div>
            <div><label className="field-label" htmlFor="securityDeposit">REFUNDABLE SECURITY DEPOSIT</label><input id="securityDeposit" type="number" min="0" step="any" value={form.securityDeposit} onChange={(e) => updateField("securityDeposit", e.target.value)} placeholder="Optional deposit" /></div>
            <div><label className="field-label" htmlFor="minimumRentalDays">MINIMUM RENTAL DAYS</label><input id="minimumRentalDays" type="number" min="1" step="1" value={form.minimumRentalDays} onChange={(e) => updateField("minimumRentalDays", e.target.value)} /></div>
            <div><label className="field-label" htmlFor="availabilityStatus">AVAILABILITY</label><select id="availabilityStatus" value={form.availabilityStatus} onChange={(e) => updateField("availabilityStatus", e.target.value)}><option value="available">Available for enquiries</option><option value="seasonal">Seasonal availability</option><option value="unavailable">Not currently available</option></select></div>
          </div><p className="hint">Rental submissions are requests for review, not confirmed bookings. Dates, insurance, deposits and rental terms must be agreed before a rental is accepted.</p></>}

          {(listingType === "business_sale" || listingType === "fundraising") && <div className="field-grid">
            <div><label className="field-label" htmlFor="businessValuation">BUSINESS VALUATION ({form.currency}) *</label><input id="businessValuation" type="number" min="1" step="any" required value={form.businessValuation} onChange={(e) => updateField("businessValuation", e.target.value)} placeholder="Indicative valuation" /></div>
            {listingType === "fundraising" && <div><label className="field-label" htmlFor="fundingTarget">FUNDING TARGET ({form.currency}) *</label><input id="fundingTarget" type="number" min="1" step="any" required value={form.fundingTarget} onChange={(e) => updateField("fundingTarget", e.target.value)} placeholder="Amount sought" /></div>}
            {listingType === "fundraising" && <div><label className="field-label" htmlFor="equityOfferedPercent">EQUITY OFFERED (%)</label><input id="equityOfferedPercent" type="number" min="0" max="100" step="0.01" value={form.equityOfferedPercent} onChange={(e) => updateField("equityOfferedPercent", e.target.value)} placeholder="e.g. 10" /></div>}
            <div><label className="field-label" htmlFor="currency">CURRENCY</label><select id="currency" value={form.currency} onChange={(e) => updateField("currency", e.target.value)}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></div>
          </div>}

          {(listingType !== "rent") && <div className="field-grid"><div><label className="field-label" htmlFor="condition">CONDITION / STAGE</label><select id="condition" value={form.condition} onChange={(e) => updateField("condition", e.target.value)}><option>New</option><option>Excellent</option><option>Good</option><option>Pre-owned</option><option>Requires inspection</option><option>Early-stage</option><option>Growth-stage</option><option>Established business</option><option>Not applicable</option></select></div><div><label className="field-label" htmlFor="location">LOCATION *</label><input id="location" required maxLength={150} value={form.location} onChange={(e) => updateField("location", e.target.value)} placeholder="City, Country" /></div></div>}
          {listingType === "rent" && <div><label className="field-label" htmlFor="location">ASSET LOCATION *</label><input id="location" required maxLength={150} value={form.location} onChange={(e) => updateField("location", e.target.value)} placeholder="City, Country" /></div>}

          <label className="field-label" htmlFor="description">{listingType === "fundraising" ? "BUSINESS & INVESTMENT OVERVIEW *" : listingType === "business_sale" ? "BUSINESS & ACQUISITION OVERVIEW *" : listingType === "rent" ? "ASSET & RENTAL OVERVIEW *" : "DESCRIPTION *"}</label>
          <textarea id="description" required minLength={20} maxLength={3000} rows={6} value={form.description} onChange={(e) => updateField("description", e.target.value)} placeholder={listingType === "fundraising" ? "Describe the business model, traction, use of funds, risks and milestones." : listingType === "business_sale" ? "Describe operations, assets included, indicative terms and relevant business details." : listingType === "rent" ? "Describe specifications, included services, usage conditions and rental requirements." : "Describe the asset, history, specifications and distinguishing features."} />
          <p className="hint">{form.description.length}/3000 characters · Avoid passwords, payment details or sensitive identity-document numbers.</p>

          <h2 className="section-title">Catalog Card &amp; Media Sheet</h2>
          <p className="section-copy">Upload up to 8 high-resolution JPG, PNG or WebP visuals (max 8 MB each). Your asset is formatted as a structured RAYSTRA Catalog Card with specs and pricing.</p>
          <div style={{ background: "rgba(12,15,24,0.9)", border: "1px solid rgba(223,194,123,0.28)", borderRadius: 12, padding: 14, marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <span style={{ fontSize: 10, letterSpacing: 2, color: "#dfc27b", textTransform: "uppercase" }}>LIVE CATALOG PREVIEW · {form.category}</span>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#f6f1e3", marginTop: 2 }}>{form.title.trim() || "Untitled Catalog Entry"}</div>
              <div style={{ fontSize: 12, color: "#b6ae9c" }}>{form.location.trim() || "Location pending"} · {form.condition}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#dfc27b" }}>
                {listingType === "rent"
                  ? `${form.rentalCurrency} ${form.rentalPrice || "0"} / ${form.rentalPeriod}`
                  : `${form.currency} ${(listingType === "sale" ? form.price : form.businessValuation) || "0"}`}
              </div>
              <span style={{ fontSize: 11, color: "#8fd694" }}>● Structured Catalog Sheet</span>
            </div>
          </div><label className="field-label" htmlFor="assetPhotos">PHOTOS (OPTIONAL)</label><input id="assetPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handlePhotoChange} />
          {photos.length > 0 && (<div style={{ marginTop: 14, display: "grid", gap: 12 }}><div style={{ padding: 14, borderRadius: 10, border: "1px solid rgba(215,184,115,0.28)", background: "rgba(255,255,255,0.02)" }}><div style={{ fontSize: 12, fontWeight: 700, color: "#e0c486", marginBottom: 8 }}>Personal Seller Preview: 360° View, POV &amp; Listing Ad Showcase</div><RaystraListingMediaStrip title={form.title || "Your Listing"} category={form.category} location={form.location} priceLabel={form.price ? `${form.currency} ${form.price}` : ""} images={photos.map((p) => p.url)} viewerRole="seller" compact /></div><div className="photo-grid">{photos.map((photo, index) => <div className="photo-card" key={`${photo.name}-${index}`}><img src={photo.url} alt={`Selected listing photo ${index + 1}`} /><p className="hint" style={{ overflowWrap: "anywhere" }}>{photo.name}</p><button type="button" className="btn btn-secondary" style={{ marginTop: 6, padding: 9 }} onClick={() => removePhoto(index)}>Remove photo</button></div>)}</div></div>)}<p className="hint">{photos.length} of 8 photos selected.</p>

          <h2 className="section-title">Your contact details</h2><div className="field-grid"><div><label className="field-label" htmlFor="sellerName">YOUR NAME *</label><input id="sellerName" required maxLength={100} autoComplete="name" value={form.sellerName} onChange={(e) => updateField("sellerName", e.target.value)} placeholder="Full name" /></div><div><label className="field-label" htmlFor="sellerEmail">EMAIL ADDRESS *</label><input id="sellerEmail" type="email" required maxLength={254} autoComplete="email" value={form.sellerEmail} onChange={(e) => updateField("sellerEmail", e.target.value)} placeholder="you@example.com" /></div></div>
          <h2 className="section-title">Ownership &amp; verification</h2><label className="field-label" htmlFor="ownershipStatus">YOUR RELATIONSHIP TO THIS OPPORTUNITY *</label><select id="ownershipStatus" required value={ownershipStatus} onChange={(e) => setOwnershipStatus(e.target.value)}><option>I own this asset</option><option>I am authorised to represent the owner</option><option>I am a licensed broker or dealer</option><option>I represent the business or its owners</option><option>Ownership needs to be confirmed</option></select>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 22, color: "#d8cba9", fontSize: 13, lineHeight: 1.7 }}><input type="checkbox" checked={ownershipConfirmed} onChange={(e) => setOwnershipConfirmed(e.target.checked)} style={{ marginTop: 4 }} /><span>I confirm that the information provided is accurate and understand that RAYSTRA may request evidence of ownership, authority or business claims before approval. *</span></label>
          <div className="notice">Submitting a listing does not confirm ownership, validate an investment opportunity, guarantee publication or create a rental booking. Business and investment listings may require enhanced due diligence and legal review.</div>
          {error && <p className="error" role="alert">{error}</p>}<button type="submit" disabled={loading} className="btn">{loading ? "Submitting securely…" : "Submit opportunity for review →"}</button><p className="hint" style={{ textAlign: "center" }}>Your listing remains pending review until approved by the RAYSTRA team.</p>
        </form>}
      </section>
      <RaystraFooter />
    </main>
  );
}
