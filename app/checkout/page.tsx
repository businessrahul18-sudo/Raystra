"use client";
import RaystraLogo from "@/components/RaystraLogo";
import { RaystraFooter } from "@/components/RaystraShell";
import "@/app/raystra-redesign.css";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase";
import {
  calculateCheckoutBreakdown,
  MIN_BOOKING_DEPOSIT_PERCENT,
  PRESET_DEPOSIT_PERCENTS,
  type CheckoutBreakdown,
  type PaymentMode,
} from "@/lib/raystra-commerce/plans";

type Listing = {
  id: string; title?: string; name?: string; category?: string;
  description?: string; price?: number | string; currency?: string;
  city?: string; country?: string; condition?: string;
  image_urls?: string[]; image?: string;
};

type PaymentResult = {
  success?: boolean; order_id?: string; order_number?: string;
  payment_id?: string; amount?: number; currency?: string;
  commission?: number; commission_rate?: number; seller_amount?: number;
  agreement_applied?: boolean; status?: string; mode?: string;
  payment_breakdown?: CheckoutBreakdown;
};

function CheckoutContent() {
  const params = useSearchParams();
  const listingId = params.get("listing_id");

  const [listing, setListing] = useState<Listing | null>(null);
  const [loadingListing, setLoadingListing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [result, setResult] = useState<PaymentResult | null>(null);
  /* CUSTOM_PROVIDER_CHECKOUT_UI */
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "netbanking" | "sandbox">("upi");
  const [upiId, setUpiId] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("booking_deposit");
  const [depositPercent, setDepositPercent] = useState<number>(MIN_BOOKING_DEPOSIT_PERCENT);
  const [fxRates, setFxRates] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadListing() {
      if (!listingId) {
        setError("Listing reference is missing from this checkout link.");
        setLoadingListing(false);
        return;
      }
      try {
        const response = await fetch("/api/listings", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load marketplace listings.");
        const data = await response.json();
        const items: Listing[] = Array.isArray(data) ? data : Array.isArray(data.listings) ? data.listings : [];
        const normalizedTarget = listingId.replace(/^db-/, "");
        const found = items.find((item) => {
          const id = String(item.id || "");
          return id === listingId || id === `db-${listingId}` || id.replace(/^db-/, "") === normalizedTarget;
        });
        if (!cancelled) {
          if (found) setListing(found);
          else setError("This listing could not be found among currently approved assets.");
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Unable to load listing details.");
      } finally {
        if (!cancelled) setLoadingListing(false);
      }
    }
    void loadListing();
    fetch("/api/fx-rates", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => { if (!cancelled && payload?.rates) setFxRates(payload.rates); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [listingId]);

  const title = listing?.title || listing?.name || "Luxury Asset";
  const currency = listing?.currency || "USD";
  const price = Number(listing?.price || 0);
  const image = listing?.image_urls?.[0] || listing?.image || "";
  const safeDepositPercent = Math.min(100, Math.max(MIN_BOOKING_DEPOSIT_PERCENT, Math.round(depositPercent || MIN_BOOKING_DEPOSIT_PERCENT)));

  const breakdown = useMemo(
    () => calculateCheckoutBreakdown(price, currency, paymentMode, safeDepositPercent),
    [price, currency, paymentMode, safeDepositPercent]
  );

  const indicativeAlt = useMemo(() => {
    if (!fxRates || !Number.isFinite(breakdown.payableNow) || breakdown.payableNow <= 0) return null;
    const targetCode = currency === "INR" ? "USD" : "INR";
    if (!fxRates[currency] || !fxRates[targetCode]) return null;
    return { code: targetCode, amount: (breakdown.payableNow / fxRates[currency]) * fxRates[targetCode] };
  }, [fxRates, breakdown.payableNow, currency]);


  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      const w = window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } };
      if (w.Razorpay) return resolve(true);
      const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(true));
        existing.addEventListener("error", () => resolve(false));
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function startRazorpayPayment() {
    if (!listingId || !listing) { setError("Please open checkout from an available listing."); return; }
    setLoading(true); setError(""); setNeedsLogin(false); setResult(null);
    try {
      const supabase = getSupabaseClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) {
        setNeedsLogin(true);
        setError("Please log in before checkout: /login?returnTo=%2Fcheckout");
        setError("Please log in with your buyer account before starting Razorpay checkout.");
        setLoading(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Unable to load Razorpay checkout script.");

      const cleanListingId = String(listing.id || listingId).replace(/^db-/, "");
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          listing_id: cleanListingId,
          payment_mode: paymentMode,
          deposit_percent: paymentMode === "booking_deposit" ? safeDepositPercent : 100,
        }),
      });
      const orderPayload = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderPayload.error || "Unable to create Razorpay order.");

      const w = window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => {
          open: () => void;
          on: (ev: string, cb: (resp: { error?: { description?: string } }) => void) => void;
        };
      };

      const rzp = new w.Razorpay({
        key: orderPayload.key_id,
        amount: orderPayload.amount_paise,
        currency: orderPayload.razorpay_currency || "INR",
        name: "RAYSTRA",
        description: `${title} (${paymentMode === "booking_deposit" ? `${safeDepositPercent}% Deposit` : "Full Settlement"})`,
        order_id: orderPayload.order?.id,
        prefill: { email: orderPayload.buyer_email || data.session.user.email || "" },
        theme: { color: "#d5b56d" },
        modal: {
          ondismiss: () => setLoading(false),
        },
        handler: async (rzResponse: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${data.session.access_token}`,
              },
              body: JSON.stringify({
                ...rzResponse,
                listing_id: cleanListingId,
                payment_mode: paymentMode,
                deposit_percent: paymentMode === "booking_deposit" ? safeDepositPercent : 100,
              }),
            });
            const verifyPayload = await verifyRes.json();
            if (!verifyRes.ok) throw new Error(verifyPayload.error || "Payment verification failed.");
            setResult(verifyPayload);
          } catch (vErr) {
            setError(vErr instanceof Error ? vErr.message : "Payment verification error.");
          } finally {
            setLoading(false);
          }
        },
      });

      rzp.on("payment.failed", (failResp) => {
        setError(failResp?.error?.description || "Razorpay payment failed or was cancelled.");
        setLoading(false);
      });

      rzp.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start Razorpay payment.");
      setLoading(false);
    }
  }

  async function startSandboxPayment() {
    if (!listingId || !listing) { setError("Please open checkout from an available listing."); return; }
    if (paymentMethod === "upi" || paymentMethod === "card" || paymentMethod === "netbanking") {
      if (paymentMethod === "upi" && upiId.trim() && !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) {
        setError("Please enter a valid UPI ID (for example: name@okicici or name@ybl).");
        return;
      }
      await startRazorpayPayment();
      return;
    }
    setLoading(true); setError(""); setNeedsLogin(false); setResult(null);
    try {
      const supabase = getSupabaseClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) {
        setNeedsLogin(true);
        setError("Please log in before checkout: /login?returnTo=%2Fcheckout");
        setError("Please log in with your buyer account before confirming a sandbox order.");
        return;
      }
      const response = await fetch("/api/payments/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify({
          listing_id: listing.id || listingId,
          payment_mode: paymentMode,
          deposit_percent: paymentMode === "booking_deposit" ? safeDepositPercent : 100,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Sandbox order could not be created.");
      setResult(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const money = (amount: number, code: string) =>
    `${code} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const returnToCheckout = encodeURIComponent(listingId ? `/checkout?listing_id=${listingId}` : "/checkout");

  return (
    <main className="aur-checkout">
      <style jsx global>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #080908; }
        .aur-checkout { min-height: 100vh; color: #f5f1e8; background: radial-gradient(ellipse at 10% 0%, #39301a44, transparent 36%), radial-gradient(ellipse at 95% 40%, #17231c44, transparent 32%), #080908; font-family: Arial, Helvetica, sans-serif; padding-bottom: 70px; overflow-x: clip; }
        .aur-wrap { max-width: 1160px; margin: auto; padding: 0 28px; }
        .aur-header { height: 84px; border-bottom: 1px solid #ffffff13; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .aur-brand { letter-spacing: .34em; font-size: 19px; font-weight: 600; color: #f5f1e8; text-decoration: none; }
        .aur-brand span { color: #d5b56d; }
        .aur-header-links { display: flex; align-items: center; gap: 18px; font-size: 12px; }
        .aur-header-links a { color: #d5b56d; text-decoration: none; }
        .aur-hero { padding: 48px 0 30px; }
        .aur-eyebrow { color: #d5b56d; font-size: 10px; letter-spacing: .3em; text-transform: uppercase; }
        .aur-title { font-family: Georgia, serif; font-weight: 400; font-size: clamp(35px, 5vw, 55px); margin: 14px 0 12px; letter-spacing: -.035em; }
        .aur-subtitle { color: #aaa99f; line-height: 1.7; font-size: 14px; max-width: 640px; }
        .aur-grid { display: grid; grid-template-columns: 1.15fr .85fr; gap: 24px; align-items: start; }
        .aur-card { border: 1px solid #ffffff17; background: linear-gradient(145deg, #ffffff0a, #ffffff03); border-radius: 18px; padding: 25px; box-shadow: 0 20px 70px #00000020; backdrop-filter: blur(14px); }
        .aur-card-title { font-family: Georgia, serif; font-size: 22px; font-weight: 400; margin: 0 0 22px; }
        .aur-image { width: 100%; height: 245px; object-fit: cover; display: block; border-radius: 12px; background: linear-gradient(135deg, #28251d, #101311); }
        .aur-image-placeholder { height: 245px; border-radius: 12px; background: radial-gradient(ellipse at center, #b49a5222, transparent 55%), linear-gradient(135deg,#25241f,#111310); display: flex; flex-direction: column; justify-content: center; align-items: center; color: #d5b56d; gap: 12px; letter-spacing: .18em; font-size: 10px; }
        .aur-image-placeholder b { font-family: Georgia, serif; font-size: 42px; font-weight: 400; }
        .aur-category { color: #d5b56d; font-size: 10px; text-transform: uppercase; letter-spacing: .2em; margin-top: 23px; }
        .aur-asset-title { font-family: Georgia, serif; font-size: 29px; font-weight: 400; margin: 9px 0; }
        .aur-muted { color: #aaa99f; font-size: 13px; line-height: 1.7; }
        .aur-divider { border: 0; border-top: 1px solid #ffffff14; margin: 20px 0; }
        .aur-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 0; font-size: 13px; }
        .aur-row span:first-child { color: #aaa99f; }
        .aur-total { font-family: Georgia, serif; font-size: 25px; color: #e2c780; }
        .aur-mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
        .aur-mode-card { border: 1px solid #ffffff20; background: #ffffff05; border-radius: 12px; padding: 13px; text-align: left; color: #f5f1e8; cursor: pointer; transition: .2s; }
        .aur-mode-card.active { border-color: #d5b56d; background: rgba(213,181,109,0.13); box-shadow: 0 0 24px rgba(213,181,109,0.12); }
        .aur-mode-card strong { display: block; font-size: 13px; margin-bottom: 4px; color: #f4e3b8; }
        .aur-mode-card small { display: block; font-size: 11px; color: #aaa99f; line-height: 1.45; }
        .aur-deposit-box { border: 1px solid rgba(213,181,109,0.35); background: rgba(213,181,109,0.06); border-radius: 12px; padding: 14px; margin-bottom: 16px; }
        .aur-chips { display: flex; gap: 8px; flex-wrap: wrap; margin: 10px 0 12px; }
        .aur-chip { border: 1px solid #ffffff26; background: #14130f; color: #e5decb; border-radius: 20px; padding: 6px 12px; font-size: 11px; cursor: pointer; }
        .aur-chip.active { background: #d5b56d; color: #12110d; border-color: #d5b56d; font-weight: 700; }
        .aur-slider-row { display: flex; align-items: center; gap: 12px; }
        .aur-slider { flex: 1; accent-color: #d5b56d; }
        .aur-pct-input { width: 72px; padding: 7px 8px; border-radius: 7px; border: 1px solid #d5b56d66; background: #10100d; color: #f0d99a; font-weight: 700; font-size: 13px; text-align: center; }
        .aur-method { display: flex; gap: 12px; align-items: center; padding: 14px; border: 1px solid #d5b56d80; background: #d5b56d0b; border-radius: 12px; margin: 14px 0 18px; cursor: pointer; }
        .aur-radio { accent-color: #d5b56d; width: 16px; height: 16px; }
        .aur-method-title { font-size: 13px; }
        .aur-method-note { color: #aaa99f; font-size: 11px; margin-top: 5px; }
        .aur-button { width: 100%; border: 0; border-radius: 10px; padding: 16px 20px; color: #12110d; background: linear-gradient(100deg,#b89a54,#f0d99a,#c4a65e); font-weight: 700; font-size: 12px; letter-spacing: .1em; cursor: pointer; text-decoration: none; display: inline-block; text-align: center; }
        .aur-button:disabled { cursor: not-allowed; opacity: .5; }
        .aur-error { color: #ffaaa5; border: 1px solid #ff777733; background: #ff55550c; border-radius: 10px; padding: 13px; margin-top: 16px; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
        .aur-success { border: 1px solid #8bd8a055; background: #56bd7710; border-radius: 13px; padding: 18px; margin-top: 20px; }
        .aur-success h3 { color: #9ce0ac; font-weight: 500; font-family: Georgia,serif; font-size: 22px; margin: 0 0 12px; }
        .aur-status { color: #d5b56d; text-transform: uppercase; letter-spacing: .12em; font-size: 10px; margin-top: 10px; }
        .aur-foot { text-align: center; margin-top: 40px; color: #74746c; font-size: 10px; letter-spacing: .16em; }
        @media(max-width: 760px) { .aur-wrap { padding: 0 17px; } .aur-grid, .aur-mode-grid { grid-template-columns: 1fr; } }
      `}</style>

      <div className="aur-wrap">
        <header className="aur-header">
          <Link href="/marketplace" className="rs-logo-wrap" aria-label="RAYSTRA marketplace"><RaystraLogo size={34} subtitle="SECURE CHECKOUT" /></Link>
          <div className="aur-header-links">
            <Link href="/marketplace/discover">← Back to Discover</Link>
            <Link href="/my-orders">My Orders</Link>
          </div>
        </header>

        <section className="aur-hero">
          <div className="aur-eyebrow">Private acquisition · Full settlement or 10%+ booking deposit</div>
          <h1 className="aur-title">A more considered way to acquire.</h1>
          <p className="aur-subtitle">
            Pay the full asset price immediately or reserve this approved listing with at least a 10% booking deposit while RAYSTRA coordinates inspection, seller confirmation, and closing.
          </p>
        </section>

        <div className="aur-grid">
          <section className="aur-card">
            <h2 className="aur-card-title">Your selected asset</h2>
            {loadingListing ? (
              <p className="aur-muted">Loading asset details…</p>
            ) : listing ? (
              <>
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="aur-image" src={image} alt={title} />
                ) : (
                  <div className="aur-image-placeholder"><b>R</b><span>RAYSTRA VAULT</span></div>
                )}
                <div className="aur-category">{listing.category || "Private Collection"}</div>
                <h3 className="aur-asset-title">{title}</h3>
                <p className="aur-muted">{[listing.city, listing.country, listing.condition].filter(Boolean).join(" · ") || "Private listing"}</p>
                {listing.description && (
                  <p className="aur-muted">{listing.description.slice(0, 200)}{listing.description.length > 200 ? "…" : ""}</p>
                )}
              </>
            ) : (
              <div className="aur-error">{error || "Asset details are not available."}</div>
            )}
            <hr className="aur-divider" />
            <div className="aur-row">
              <span>Listing reference</span>
              <span style={{ fontSize: 10, overflowWrap: "anywhere", maxWidth: "58%", textAlign: "right" }}>{listing?.id || listingId || "Not provided"}</span>
            </div>
            <div className="aur-row"><span>Booking &amp; closing desk</span><span>RAYSTRA verification + seller coordination</span></div>
            <div className="aur-row"><span>Transaction protection</span><span>Simulated escrow (Sandbox)</span></div>
          </section>

          <section className="aur-card">
            <h2 className="aur-card-title">Choose payment structure</h2>
            {loadingListing ? (
              <p className="aur-muted">Calculating order summary…</p>
            ) : listing ? (
              <>
                <div className="aur-mode-grid">
                  <button type="button" className={`aur-mode-card ${paymentMode === "booking_deposit" ? "active" : ""}`} onClick={() => setPaymentMode("booking_deposit")}>
                    <strong>Book Now (Deposit · Min. 10%)</strong>
                    <small>Reserve this real asset now; settle remaining balance during RAYSTRA closing.</small>
                  </button>
                  <button type="button" className={`aur-mode-card ${paymentMode === "full" ? "active" : ""}`} onClick={() => setPaymentMode("full")}>
                    <strong>Buy Now (100% Full)</strong>
                    <small>Commit the entire listing price upfront for direct settlement processing.</small>
                  </button>
                </div>

                {paymentMode === "booking_deposit" && (
                  <div className="aur-deposit-box">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
                      <span style={{ color: "#e8d7b3", fontWeight: 600 }}>Booking deposit percentage</span>
                      <span style={{ color: "#d5b56d" }}>Minimum {MIN_BOOKING_DEPOSIT_PERCENT}% required</span>
                    </div>
                    <div className="aur-chips">
                      {PRESET_DEPOSIT_PERCENTS.map((pct) => (
                        <button key={pct} type="button" className={`aur-chip ${safeDepositPercent === pct ? "active" : ""}`} onClick={() => setDepositPercent(pct)}>{pct}%</button>
                      ))}
                    </div>
                    <div className="aur-slider-row">
                      <input className="aur-slider" type="range" min={MIN_BOOKING_DEPOSIT_PERCENT} max={100} step={1} value={safeDepositPercent} onChange={(e) => setDepositPercent(Number(e.target.value))} aria-label="Booking deposit percentage" />
                      <input className="aur-pct-input" type="number" min={MIN_BOOKING_DEPOSIT_PERCENT} max={100} value={safeDepositPercent} onChange={(e) => setDepositPercent(Number(e.target.value))} aria-label="Custom booking deposit percentage" />
                    </div>
                  </div>
                )}

                <div className="aur-row"><span>Full listing price</span><span>{money(breakdown.listingPrice, currency)}</span></div>
                <div className="aur-row">
                  <span>Selected option</span>
                  <span style={{ color: "#e8d7b3" }}>{breakdown.paymentMode === "booking_deposit" ? `Booking Deposit (${breakdown.depositPercent}%)` : "Full Payment (100%)"}</span>
                </div>
                <div className="aur-row"><span>Buyer checkout fee</span><span>{money(0, currency)}</span></div>
                <div className="aur-row"><span>Seller commission</span><span>Per accepted seller agreement</span></div>
                <hr className="aur-divider" />
                <div className="aur-row">
                  <span>{breakdown.paymentMode === "booking_deposit" ? "Booking deposit due now" : "Total due now"}</span>
                  <strong className="aur-total">{money(breakdown.payableNow, currency)}</strong>
                </div>
                {indicativeAlt && (
                  <div className="aur-row">
                    <span>Indicative {indicativeAlt.code} equivalent (due now)</span>
                    <span style={{ color: "#d5b56d" }}>{money(indicativeAlt.amount, indicativeAlt.code)}</span>
                  </div>
                )}
                {breakdown.remainingBalance > 0 && (
                  <div className="aur-row">
                    <span>Remaining balance (post-verification)</span>
                    <strong style={{ color: "#e6dece" }}>{money(breakdown.remainingBalance, currency)}</strong>
                  </div>
                )}
                <p className="aur-muted" style={{ fontSize: 12, marginTop: 10 }}>{breakdown.settlementSummary}</p>
              </>
            ) : (
              <p className="aur-muted">A valid approved listing is required.</p>
            )}

            <hr className="aur-divider" />
            <h3 style={{ fontSize: 14, fontWeight: 500, margin: "0 0 8px" }}>Payment method</h3>
            <label className="aur-method">
              <input className="aur-radio" type="radio" name="payment" value="sandbox" checked={paymentMethod === "sandbox"} onChange={() => setPaymentMethod("sandbox")} />
              <span>
                <span className="aur-method-title">RAYSTRA Sandbox</span>
                <span className="aur-method-note" style={{ display: "block" }}>Demo transaction · No real funds transferred yet</span>
              </span>
            </label>

            <button className="aur-button" onClick={() => void (paymentMethod !== "sandbox" ? startRazorpayPayment() : startSandboxPayment())} disabled={loading || loadingListing || !listing || !!result}>
              {loading ? "PROCESSING DEMO…" : result ? "DEMO ORDER CREATED" : paymentMode === "booking_deposit" ? `CONFIRM ${safeDepositPercent}% BOOKING DEPOSIT (DEMO)  →` : "CONFIRM FULL PAYMENT (DEMO)  →"}
            </button>

            {error && (
              <div className="aur-error">
                {error}
                {needsLogin && (
                  <div style={{ marginTop: 10 }}>
                    <Link href={`/login?returnTo=${returnToCheckout}`} style={{ color: "#f0d99a", fontWeight: 600 }}>Sign in to your buyer account →</Link>
                  </div>
                )}
              </div>
            )}

            {result && (
              <div className="aur-success">
                <h3>{result.payment_breakdown?.paymentMode === "booking_deposit" ? `Booking reserved (${result.payment_breakdown.depositPercent}% deposit)` : "Full demo order created"}</h3>
                <p className="aur-muted">Reference: {result.order_number || result.order_id}</p>
                {result.payment_breakdown && (
                  <>
                    <div className="aur-row"><span>Booking / paid now</span><strong>{money(result.payment_breakdown.payableNow, result.payment_breakdown.currency)}</strong></div>
                    <div className="aur-row"><span>Remaining balance to close</span><strong>{money(result.payment_breakdown.remainingBalance, result.payment_breakdown.currency)}</strong></div>
                  </>
                )}
                <div className="aur-row"><span>Seller commission</span><strong>{money(Number(result.commission ?? 0), result.currency || currency)}</strong></div>
                <div className="aur-row"><span>Agreed commission rate</span><strong>{Number(result.commission_rate ?? 0).toFixed(2)}%</strong></div>
                <div className="aur-row"><span>Seller agreement applied</span><strong>{result.agreement_applied ? "Yes" : "No — 0% commission"}</strong></div>
                <div className="aur-row"><span>Seller payout amount</span><strong>{money(Number(result.seller_amount ?? 0), result.currency || currency)}</strong></div>
                <p className="aur-muted" style={{ fontSize: 12, marginTop: 8 }}>
                  {result.payment_breakdown?.paymentMode === "booking_deposit"
                    ? "Next step: RAYSTRA will coordinate buyer verification, seller confirmation, inspection, and final balance settlement."
                    : "Next step: RAYSTRA will coordinate final title verification and asset transfer."}
                </p>
                <p className="aur-status">Sandbox only · No actual payment processed</p>
                <div style={{ marginTop: 14 }}><Link href="/my-orders" className="aur-button">View in My Orders →</Link></div>
              </div>
            )}
          </section>
        </div>
        <RaystraFooter />
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100vh", background: "#080908", color: "#d5b56d", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif" }}>Loading secure checkout...</main>}>
      <CheckoutContent />
    </Suspense>
  );
}