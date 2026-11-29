"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase";

type Listing = {
  id: string;
  title?: string;
  name?: string;
  category?: string;
  description?: string;
  price?: number | string;
  currency?: string;
  city?: string;
  country?: string;
  condition?: string;
  image_urls?: string[];
  image?: string;
};

type PaymentResult = {
  success?: boolean;
  order_id?: string;
  order_number?: string;
  payment_id?: string;
  amount?: number;
  currency?: string;
  commission?: number;
  commission_rate?: number;
  seller_amount?: number;
  agreement_applied?: boolean;
  status?: string;
  mode?: string;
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
  const [paymentMethod, setPaymentMethod] = useState("sandbox");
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
        const items: Listing[] = Array.isArray(data)
          ? data
          : Array.isArray(data.listings)
            ? data.listings
            : [];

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
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Unable to load listing details.");
        }
      } finally {
        if (!cancelled) setLoadingListing(false);
      }
    }

    void loadListing();

    fetch("/api/fx-rates", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.rates) setFxRates(payload.rates);
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [listingId]);

  async function startSandboxPayment() {
    if (!listingId || !listing) {
      setError("Please open checkout from an available listing.");
      return;
    }

    if (paymentMethod !== "sandbox") {
      setError("Card, UPI, bank and crypto payments are not connected yet. Please use sandbox mode.");
      return;
    }

    setLoading(true);
    setError("");
    setNeedsLogin(false);
    setResult(null);

    try {
      const supabase = getSupabaseClient();
      const { data, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !data.session) {
        setNeedsLogin(true);
        setError("Please log in with your buyer account before confirming a sandbox order.");
        return;
      }

      const response = await fetch("/api/payments/sandbox", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ listing_id: listing.id || listingId }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Sandbox order could not be created.");
      }

      setResult(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const title = listing?.title || listing?.name || "Luxury Asset";
  const currency = listing?.currency || "USD";
  const price = Number(listing?.price || 0);
  const image = listing?.image_urls?.[0] || listing?.image || "";

  const indicativeAlt = useMemo(() => {
    if (!fxRates || !Number.isFinite(price) || price <= 0) return null;
    const targetCode = currency === "INR" ? "USD" : "INR";
    if (!fxRates[currency] || !fxRates[targetCode]) return null;
    const converted = (price / fxRates[currency]) * fxRates[targetCode];
    return { code: targetCode, amount: converted };
  }, [fxRates, price, currency]);

  const money = (amount: number, code: string) =>
    `${code} ${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const returnToCheckout = encodeURIComponent(listingId ? `/checkout?listing_id=${listingId}` : "/checkout");

  return (
    <main className="aur-checkout">
      <style jsx global>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #080908; }
        .aur-checkout {
          min-height: 100vh;
          color: #f5f1e8;
          background:
            radial-gradient(ellipse at 10% 0%, #39301a44, transparent 36%),
            radial-gradient(ellipse at 95% 40%, #17231c44, transparent 32%),
            #080908;
          font-family: Arial, Helvetica, sans-serif;
          padding-bottom: 70px;
          overflow-x: clip;
        }
        .aur-wrap { max-width: 1160px; margin: auto; padding: 0 28px; }
        .aur-header {
          height: 84px; border-bottom: 1px solid #ffffff13;
          display: flex; align-items: center; justify-content: space-between; gap: 16px;
        }
        .aur-brand { letter-spacing: .34em; font-size: 19px; font-weight: 600; color: #f5f1e8; text-decoration: none; }
        .aur-brand span { color: #d5b56d; }
        .aur-header-links { display: flex; align-items: center; gap: 18px; font-size: 12px; }
        .aur-header-links a { color: #d5b56d; text-decoration: none; }
        .aur-hero { padding: 48px 0 30px; }
        .aur-eyebrow { color: #d5b56d; font-size: 10px; letter-spacing: .3em; text-transform: uppercase; }
        .aur-title { font-family: Georgia, serif; font-weight: 400; font-size: clamp(35px, 5vw, 55px); margin: 14px 0 12px; letter-spacing: -.035em; }
        .aur-subtitle { color: #aaa99f; line-height: 1.7; font-size: 14px; max-width: 600px; }
        .aur-grid { display: grid; grid-template-columns: 1.2fr .8fr; gap: 24px; align-items: start; }
        .aur-card {
          border: 1px solid #ffffff17;
          background: linear-gradient(145deg, #ffffff0a, #ffffff03);
          border-radius: 18px; padding: 25px;
          box-shadow: 0 20px 70px #00000020;
          backdrop-filter: blur(14px);
        }
        .aur-card-title { font-family: Georgia, serif; font-size: 22px; font-weight: 400; margin: 0 0 22px; }
        .aur-image { width: 100%; height: 245px; object-fit: cover; display: block; border-radius: 12px; background: linear-gradient(135deg, #28251d, #101311); }
        .aur-image-placeholder {
          height: 245px; border-radius: 12px;
          background: radial-gradient(ellipse at center, #b49a5222, transparent 55%), linear-gradient(135deg,#25241f,#111310);
          display: flex; flex-direction: column; justify-content: center; align-items: center;
          color: #d5b56d; gap: 12px; letter-spacing: .18em; font-size: 10px;
        }
        .aur-image-placeholder b { font-family: Georgia, serif; font-size: 42px; font-weight: 400; }
        .aur-category { color: #d5b56d; font-size: 10px; text-transform: uppercase; letter-spacing: .2em; margin-top: 23px; }
        .aur-asset-title { font-family: Georgia, serif; font-size: 29px; font-weight: 400; margin: 9px 0; }
        .aur-muted { color: #aaa99f; font-size: 13px; line-height: 1.7; }
        .aur-divider { border: 0; border-top: 1px solid #ffffff14; margin: 23px 0; }
        .aur-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; font-size: 13px; }
        .aur-row span:first-child { color: #aaa99f; }
        .aur-total { font-family: Georgia, serif; font-size: 25px; color: #e2c780; }
        .aur-method {
          display: flex; gap: 12px; align-items: center; padding: 15px;
          border: 1px solid #d5b56d80; background: #d5b56d0b;
          border-radius: 12px; margin: 18px 0; cursor: pointer;
        }
        .aur-radio { accent-color: #d5b56d; width: 16px; height: 16px; }
        .aur-method-title { font-size: 13px; }
        .aur-method-note { color: #aaa99f; font-size: 11px; margin-top: 5px; }
        .aur-button {
          width: 100%; border: 0; border-radius: 10px; padding: 17px 20px;
          color: #12110d; background: linear-gradient(100deg,#b89a54,#f0d99a,#c4a65e);
          font-weight: 700; font-size: 12px; letter-spacing: .12em;
          cursor: pointer; text-decoration: none; display: inline-block; text-align: center;
        }
        .aur-button:disabled { cursor: not-allowed; opacity: .5; }
        .aur-error { color: #ffaaa5; border: 1px solid #ff777733; background: #ff55550c; border-radius: 10px; padding: 13px; margin-top: 16px; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
        .aur-success { border: 1px solid #8bd8a055; background: #56bd7710; border-radius: 13px; padding: 18px; margin-top: 20px; }
        .aur-success h3 { color: #9ce0ac; font-weight: 500; font-family: Georgia,serif; font-size: 22px; margin: 0 0 12px; }
        .aur-status { color: #d5b56d; text-transform: uppercase; letter-spacing: .12em; font-size: 10px; }
        .aur-foot { text-align: center; margin-top: 40px; color: #74746c; font-size: 10px; letter-spacing: .16em; }
        @media(max-width: 760px) {
          .aur-wrap { padding: 0 17px; }
          .aur-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="aur-wrap">
        <header className="aur-header">
          <Link href="/marketplace" className="aur-brand">AURE<span>V</span>ANT</Link>
          <div className="aur-header-links">
            <Link href="/marketplace/discover">← Back to Discover</Link>
            <Link href="/my-orders">My Orders</Link>
          </div>
        </header>

        <section className="aur-hero">
          <div className="aur-eyebrow">Private acquisition · Sandbox experience</div>
          <h1 className="aur-title">A more considered way to acquire.</h1>
          <p className="aur-subtitle">
            Review your selected asset and transaction breakdown. This checkout currently simulates payment and escrow states only.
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
                  <div className="aur-image-placeholder">
                    <b>A</b>
                    <span>EXCEPTIONAL ASSETS</span>
                  </div>
                )}

                <div className="aur-category">{listing.category || "Private Collection"}</div>
                <h3 className="aur-asset-title">{title}</h3>
                <p className="aur-muted">
                  {[listing.city, listing.country, listing.condition].filter(Boolean).join(" · ") || "Private listing"}
                </p>
                {listing.description && (
                  <p className="aur-muted">
                    {listing.description.slice(0, 180)}
                    {listing.description.length > 180 ? "…" : ""}
                  </p>
                )}
              </>
            ) : (
              <div className="aur-error">{error || "Asset details are not available."}</div>
            )}

            <hr className="aur-divider" />

            <div className="aur-row">
              <span>Listing reference</span>
              <span style={{ fontSize: 10, overflowWrap: "anywhere", maxWidth: "58%", textAlign: "right" }}>
                {listing?.id || listingId || "Not provided"}
              </span>
            </div>
            <div className="aur-row">
              <span>Transaction protection</span>
              <span>Simulated escrow (Sandbox)</span>
            </div>
          </section>

          <section className="aur-card">
            <h2 className="aur-card-title">Transaction summary</h2>

            {loadingListing ? (
              <p className="aur-muted">Calculating order summary…</p>
            ) : listing ? (
              <>
                <div className="aur-row">
                  <span>Asset price</span>
                  <span>{money(price, currency)}</span>
                </div>
                {indicativeAlt && (
                  <div className="aur-row">
                    <span>Indicative {indicativeAlt.code} equivalent</span>
                    <span style={{ color: "#d5b56d" }}>{money(indicativeAlt.amount, indicativeAlt.code)}</span>
                  </div>
                )}
                <div className="aur-row">
                  <span>Buyer checkout fee</span>
                  <span>{money(0, currency)}</span>
                </div>
                <div className="aur-row">
                  <span>Seller commission</span>
                  <span>Determined by seller agreement</span>
                </div>

                <hr className="aur-divider" />

                <div className="aur-row">
                  <span>Buyer order total</span>
                  <strong className="aur-total">{money(price, currency)}</strong>
                </div>

                <p className="aur-muted">
                  No compulsory buyer checkout fee. FX equivalent is indicative only; final settlement is confirmed during execution.
                </p>
              </>
            ) : (
              <p className="aur-muted">A valid approved listing is required.</p>
            )}

            <hr className="aur-divider" />
            <h3 style={{ fontSize: 14, fontWeight: 500 }}>Payment method</h3>

            <label className="aur-method">
              <input
                className="aur-radio"
                type="radio"
                name="payment"
                value="sandbox"
                checked={paymentMethod === "sandbox"}
                onChange={() => setPaymentMethod("sandbox")}
              />
              <span>
                <span className="aur-method-title">AUREVANT Sandbox</span>
                <span className="aur-method-note" style={{ display: "block" }}>
                  Demo transaction · No real funds transferred
                </span>
              </span>
            </label>

            <button
              className="aur-button"
              onClick={startSandboxPayment}
              disabled={loading || loadingListing || !listing || !!result}
            >
              {loading ? "PROCESSING DEMO…" : result ? "DEMO ORDER CREATED" : "CONFIRM SANDBOX ORDER  →"}
            </button>

            {error && (
              <div className="aur-error">
                {error}
                {needsLogin && (
                  <div style={{ marginTop: 10 }}>
                    <Link href={`/login?returnTo=${returnToCheckout}`} style={{ color: "#f0d99a", fontWeight: 600 }}>
                      Sign in to your buyer account →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {result && (
              <div className="aur-success">
                <h3>Demo order created</h3>
                <p className="aur-muted">Reference: {result.order_number || result.order_id}</p>
                <div className="aur-row">
                  <span>Seller commission</span>
                  <strong>{money(Number(result.commission ?? 0), result.currency || currency)}</strong>
                </div>
                <div className="aur-row">
                  <span>Agreed commission rate</span>
                  <strong>{Number(result.commission_rate ?? 0).toFixed(2)}%</strong>
                </div>
                <div className="aur-row">
                  <span>Seller agreement applied</span>
                  <strong>{result.agreement_applied ? "Yes" : "No — 0% commission"}</strong>
                </div>
                <div className="aur-row">
                  <span>Seller payout amount</span>
                  <strong>{money(Number(result.seller_amount ?? 0), result.currency || currency)}</strong>
                </div>
                <p className="aur-status">Sandbox only · No actual payment processed</p>
                <div style={{ marginTop: 14 }}>
                  <Link href="/my-orders" className="aur-button">View in My Orders →</Link>
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="aur-foot">AUREVANT · PRIVATE LUXURY ASSET TRANSACTIONS</footer>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main style={{ minHeight: "100vh", background: "#080908", color: "#d5b56d", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif" }}>
          Loading secure checkout...
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}