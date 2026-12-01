"use client";
import RaystraLogo from "@/components/RaystraLogo";
import { RaystraFooter } from "@/components/RaystraShell";
import "@/app/raystra-redesign.css";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { SELLER_MEMBERSHIP_TIERS } from "@/lib/raystra-commerce/plans";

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
  status: string;
  created_at: string;
  image_urls: string[] | null;
};

type SellerEnquiry = {
  id: string;
  listing_id: string | null;
  seller_id: string | null;
  buyer_name: string;
  buyer_email: string;
  asset_interest: string;
  budget_range: string | null;
  message: string | null;
  status: string | null;
  deal_status: "new" | "contacted" | "negotiation" | "closed" | "declined";
  created_at: string;
  updated_at: string | null;
};

type FeeAgreement = {
  id: string;
  seller_id: string;
  listing_id: string | null;
  category: string;
  fee_type: "percentage" | "fixed";
  fee_value: number | string;
  fee_currency: string | null;
  calculation_basis: "asking_price" | "completed_sale_price";
  status: "pending" | "accepted" | "rejected" | string;
  agreement_terms: string | null;
  accepted_at: string | null;
  effective_from: string | null;
  expires_at: string | null;
  created_at: string;
};

const pageStyle: React.CSSProperties = {
  minHeight: "100vh", background: "#080807", color: "#f5f0e5",
  fontFamily: "Arial, sans-serif",
};
const gold = "#d4b56b";
const panel: React.CSSProperties = {
  border: "1px solid #302d25", background: "#10100e", borderRadius: 8,
};
const linkButton: React.CSSProperties = {
  display: "inline-block", textDecoration: "none", textAlign: "center",
  padding: "11px 14px", border: "1px solid #806c3e", borderRadius: 4,
  color: gold, fontSize: 12, letterSpacing: 0.5,
};

function formatPrice(price: number | string, currency: string) {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return `${currency} ${price}`;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency", currency, maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function statusColor(status: string) {
  if (status === "approved") return { color: "#b7d8a6", borderColor: "#49643d" };
  if (status === "rejected") return { color: "#ffaaa0", borderColor: "#74423c" };
  return { color: gold, borderColor: "#806c3e" };
}

export default function SellerDashboardPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    return url && key ? createClient(url, key) : null;
  }, []);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  
  const [verificationStatus, setVerificationStatus] = useState("unverified");
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  const [filter, setFilter] = useState("all");
  
  const [enquiries, setEnquiries] = useState<SellerEnquiry[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState("");
  const [updatingEnquiryId, setUpdatingEnquiryId] = useState("");
  const [feeAgreements, setFeeAgreements] = useState<FeeAgreement[]>([]);
  const [feeAgreementsLoading, setFeeAgreementsLoading] = useState(true);
  const [feeAgreementsError, setFeeAgreementsError] = useState("");
  const [updatingAgreementId, setUpdatingAgreementId] = useState("");
  const [sellerOffers, setSellerOffers] = useState<Array<{ id: string; title: string; discount_type: string; discount_value: number | string; currency: string; status: string; listing_id: string }>>([]);
  const [offerListingId, setOfferListingId] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerDiscountType, setOfferDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [offerDiscountValue, setOfferDiscountValue] = useState("5");
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerMessage, setOfferMessage] = useState("");

  const loadSellerOffers = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch("/api/membership/offers", {
        method: "GET",
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setSellerOffers(Array.isArray(json.offers) ? json.offers : []);
    } catch {
      // Ignore silent background load errors
    }
  }, [supabase]);

  const submitMemberOffer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setOfferSubmitting(true);
    setOfferMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in first.");
      const targetListing = listings.find((l) => l.id === offerListingId);
      if (!targetListing) throw new Error("Select one of your approved listings first.");
      const res = await fetch("/api/membership/offers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          listing_id: targetListing.id,
          title: offerTitle.trim(),
          discount_type: offerDiscountType,
          discount_value: Number(offerDiscountValue),
          currency: String(targetListing.currency || "USD").toUpperCase(),
          eligible_plan_codes: ["signature", "obsidian", "founders_circle"],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not submit member offer.");
      setOfferMessage(json.message || "Member offer submitted for admin approval.");
      setOfferTitle("");
      await loadSellerOffers();
    } catch (err) {
      setOfferMessage(err instanceof Error ? err.message : "Could not submit offer.");
    } finally {
      setOfferSubmitting(false);
    }
  };
const loadVerificationStatus = useCallback(async () => {
  if (!supabase) return;

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) return;

    const response = await fetch("/api/verification-request", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Verification status error:", result.error);
      return;
    }

    setVerificationStatus(
      result.verification.verification_status || "unverified"
    );
  } catch (error) {
    console.error("Could not load verification status:", error);
  }
}, [supabase]);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError("");
    setSignedOut(false);
    try {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        setSignedOut(true);
        setListings([]);
        return;
      }
      const response = await fetch("/api/my-listings", {
        method: "GET",
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          setSignedOut(true);
          setListings([]);
          return;
        }
        throw new Error(result.error || "Could not load your listings.");
      }
      setListings(Array.isArray(result.listings) ? result.listings : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your listings.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);
  
useEffect(() => {
  void loadVerificationStatus();
}, [loadVerificationStatus]);

  
const requestVerification = async () => {
  if (!supabase) {
    setVerificationMessage("Supabase configuration is missing.");
    return;
  }

  setVerificationLoading(true);
  setVerificationMessage("");

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session?.access_token) {
      setVerificationMessage("Please sign in before requesting verification.");
      return;
    }

    const response = await fetch("/api/verification-request", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      setVerificationMessage(result.error || "Request could not be submitted.");
      return;
    }

    setVerificationStatus(result.verification.verification_status);
    setVerificationMessage(result.message || "Verification request submitted.");
  } catch {
    setVerificationMessage("Could not submit the request. Please try again.");
  } finally {
    setVerificationLoading(false);
  }
};

  
const loadEnquiries = useCallback(async () => {
  setEnquiriesLoading(true);
  setEnquiriesError("");

  try {
    if (!supabase) {
      throw new Error("Supabase configuration is missing.");
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      setEnquiries([]);
      setEnquiriesError("Please sign in to view your private enquiries.");
      return;
    }

    const response = await fetch("/api/seller-enquiries", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not load enquiries.");
    }

    setEnquiries(result.enquiries ?? []);
  } catch (error) {
    setEnquiriesError(
      error instanceof Error
        ? error.message
        : "Could not load private enquiries."
    );
  } finally {
    setEnquiriesLoading(false);
  }
}, [supabase]);
const loadFeeAgreements = useCallback(async () => {
  setFeeAgreementsLoading(true);
  setFeeAgreementsError("");

  try {
    if (!supabase) {
      throw new Error("Supabase configuration is missing.");
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      setFeeAgreements([]);
      setFeeAgreementsError("Please sign in to view your fee agreements.");
      return;
    }

    const response = await fetch("/api/my-fee-agreements", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not load fee agreements.");
    }

    setFeeAgreements(
      Array.isArray(result.agreements) ? result.agreements : []
    );
  } catch (error) {
    setFeeAgreementsError(
      error instanceof Error
        ? error.message
        : "Could not load fee agreements."
    );
  } finally {
    setFeeAgreementsLoading(false);
  }
}, [supabase]);

const respondToAgreement = async (
  agreementId: string,
  decision: "accepted" | "rejected"
) => {
  if (!supabase) {
    setFeeAgreementsError("Supabase configuration is missing.");
    return;
  }

  setUpdatingAgreementId(agreementId);
  setFeeAgreementsError("");

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Please sign in again.");
    }

    const response = await fetch("/api/my-fee-agreements", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        agreement_id: agreementId,
        decision,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not update agreement.");
    }

    await loadFeeAgreements();
  } catch (error) {
    setFeeAgreementsError(
      error instanceof Error
        ? error.message
        : "Could not update fee agreement."
    );
  } finally {
    setUpdatingAgreementId("");
  }
};
  useEffect(() => { void loadListings(); }, [loadListings]);
  useEffect(() => { void loadEnquiries(); }, [loadEnquiries]);
useEffect(() => { void loadFeeAgreements(); }, [loadFeeAgreements]);
useEffect(() => { void loadSellerOffers(); }, [loadSellerOffers]);

  const visibleListings = listings.filter((listing) => filter === "all" || listing.status === filter);
  const pendingCount = listings.filter((listing) => listing.status === "pending").length;
  const approvedCount = listings.filter((listing) => listing.status === "approved").length;
  const rejectedCount = listings.filter((listing) => listing.status === "rejected").length;

  return (
    <main style={pageStyle}>
      <header style={{ padding: "22px 7%", borderBottom: "1px solid #29271f", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <a href="/" className="rs-logo-wrap" aria-label="RAYSTRA home"><RaystraLogo size={34} subtitle="PRIVATE SELLER SPACE" /></a>
        <nav style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <a href="/marketplace" style={linkButton}>Marketplace</a>
          <a href="/sell" style={linkButton}>+ List an Asset</a>
        </nav>
      </header>

      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "48px 22px 80px" }}>
        <p style={{ color: gold, fontSize: 10, letterSpacing: 4, textAlign: "center" }}>PRIVATE SELLER SPACE</p>
        <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: "clamp(34px, 5vw, 52px)", textAlign: "center", margin: "14px 0" }}>Seller Dashboard</h1>
        <p style={{ color: "#aaa598", lineHeight: 1.8, textAlign: "center", maxWidth: 620, margin: "0 auto 32px" }}>Track your asset submissions and review status. Only listings linked to your signed-in account are shown here.</p>

        {signedOut && (
          <div style={{ ...panel, padding: 24, textAlign: "center", maxWidth: 600, margin: "0 auto" }}>
            <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>Sign in to continue</h2>
            <p style={{ color: "#aaa598", lineHeight: 1.8 }}>You need an active RAYSTRA account session to view your private seller dashboard.</p>
            <p style={{ color: "#aaa598", fontSize: 12 }}>If your app does not have a working login page yet, sign in through your existing authentication flow first.</p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 16 }}><a href="/login?returnTo=%2Fseller-dashboard" style={{ ...linkButton, background: "#dfc27b", color: "#090a0d", fontWeight: 700 }}>Sign In</a><a href="/login?mode=signup&returnTo=%2Fseller-dashboard" style={linkButton}>Create Account</a><a href="/" style={linkButton}>Back to RAYSTRA</a></div>
          </div>
        )}

        {error && (
          <div role="alert" style={{ ...panel, padding: 18, color: "#ffaaa0", marginBottom: 20 }}>
            {error}
            <button type="button" onClick={() => void loadListings()} style={{ ...linkButton, marginLeft: 12, background: "transparent", cursor: "pointer" }}>Try again</button>
          </div>
        )}

        {!signedOut && (
          <>
          
<section style={{ ...panel, padding: 22, marginBottom: 24 }}>
  <p style={{ color: gold, fontSize: 11, letterSpacing: 2 }}>
    SELLER IDENTITY
  </p>

  <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>
    Seller Verification
  </h2>

  <p style={{ color: "#aaa598", lineHeight: 1.7 }}>
    Request verification for your RAYSTRA seller profile.
    Your request will be reviewed by the admin.
  </p>

  <button
    type="button"
    onClick={() => void requestVerification()}
    disabled={
      verificationLoading ||
      verificationStatus === "pending" ||
      verificationStatus === "verified"
    }
    style={{
      ...linkButton,
      opacity:
        verificationLoading ||
        verificationStatus === "pending" ||
        verificationStatus === "verified"
          ? 0.6
          : 1,
      cursor:
        verificationLoading ||
        verificationStatus === "pending" ||
        verificationStatus === "verified"
          ? "not-allowed"
          : "pointer",
    }}
  >
    {verificationLoading
      ? "Submitting..."
      : verificationStatus === "verified"
        ? "Seller Verified"
        : verificationStatus === "pending"
          ? "Verification Pending"
          : verificationStatus === "rejected"
            ? "Request Verification Again"
            : "Request Verification"}
  </button>

  {verificationMessage && (
    <p role="status" style={{ color: gold, marginTop: 12, lineHeight: 1.6 }}>
      {verificationMessage}
    </p>
  )}
</section>
<section style={{ ...panel, padding: 22, marginBottom: 28 }}>
  <div style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  }}>
    <div>
      <p style={{ color: gold, fontSize: 10, letterSpacing: 2 }}>
        COMMERCIAL TERMS
      </p>
      <h2 style={{
        fontFamily: "Georgia, serif",
        fontWeight: 400,
        fontSize: 28,
        margin: "8px 0",
      }}>
        Seller Fee Agreements
      </h2>
    </div>

    <button
      type="button"
      onClick={() => void loadFeeAgreements()}
      disabled={feeAgreementsLoading}
      style={{
        ...linkButton,
        background: "transparent",
        cursor: feeAgreementsLoading ? "wait" : "pointer",
      }}
    >
      {feeAgreementsLoading ? "Refreshing..." : "Refresh Agreements"}
    </button>
  </div>

  <p style={{ color: "#aaa598", lineHeight: 1.7 }}>
    Review the commercial terms offered by RAYSTRA.
    A seller fee applies according to an agreement you accept.
  </p>

  {feeAgreementsError && (
    <div
      role="alert"
      style={{
        color: "#ffaaa0",
        border: "1px solid #74423c",
        padding: 14,
        borderRadius: 5,
        marginTop: 14,
      }}
    >
      {feeAgreementsError}
      <button
        type="button"
        onClick={() => void loadFeeAgreements()}
        style={{
          ...linkButton,
          marginLeft: 10,
          background: "transparent",
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </div>
  )}

  {feeAgreementsLoading ? (
    <div style={{ color: "#aaa598", padding: 24 }}>
      Loading your fee agreements...
    </div>
  ) : feeAgreements.length === 0 ? (
    <div style={{
      border: "1px solid #302d25",
      borderRadius: 6,
      padding: 22,
      marginTop: 18,
    }}>
      <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>
        No fee agreements yet
      </h3>
      <p style={{ color: "#aaa598", lineHeight: 1.7, marginBottom: 0 }}>
        If RAYSTRA proposes a negotiated seller fee, the agreement will
        appear here for your review. No negotiated agreement is currently
        displayed on your account.
      </p>
    </div>
  ) : (
    <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
      {feeAgreements.map((agreement) => {
        const isExpired =
          agreement.expires_at &&
          new Date(agreement.expires_at).getTime() < Date.now();

        const feeDisplay =
          agreement.fee_type === "percentage"
            ? `${Number(agreement.fee_value).toLocaleString("en-US")}%`
            : formatPrice(
                agreement.fee_value,
                agreement.fee_currency || "USD"
              );

        const statusStyle =
          agreement.status === "accepted"
            ? { color: "#b7d8a6", borderColor: "#49643d" }
            : agreement.status === "rejected"
              ? { color: "#ffaaa0", borderColor: "#74423c" }
              : { color: gold, borderColor: "#806c3e" };

        return (
          <article
            key={agreement.id}
            style={{
              border: "1px solid #38352c",
              background: "#0b0b09",
              borderRadius: 6,
              padding: 20,
            }}
          >
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
              flexWrap: "wrap",
            }}>
              <div>
                <p style={{
                  color: gold,
                  fontSize: 10,
                  letterSpacing: 1.5,
                  margin: "0 0 8px",
                }}>
                  {agreement.category}
                </p>
                <h3 style={{
                  fontFamily: "Georgia, serif",
                  fontWeight: 400,
                  fontSize: 23,
                  margin: 0,
                }}>
                  Negotiated Seller Fee
                </h3>
              </div>

              <span style={{
                ...statusStyle,
                border: "1px solid",
                borderRadius: 20,
                padding: "7px 12px",
                fontSize: 10,
                letterSpacing: 1,
                textTransform: "uppercase",
              }}>
                {isExpired && agreement.status === "pending"
                  ? "EXPIRED"
                  : agreement.status}
              </span>
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: 12,
              marginTop: 20,
            }}>
              <div>
                <p style={{ color: "#817b6e", fontSize: 10 }}>
                  AGREED FEE
                </p>
                <p style={{ color: gold, fontSize: 23, margin: 0 }}>
                  {feeDisplay}
                </p>
              </div>

              <div>
                <p style={{ color: "#817b6e", fontSize: 10 }}>
                  CALCULATION BASIS
                </p>
                <p style={{ color: "#eee5d4", fontSize: 13 }}>
                  {agreement.calculation_basis === "asking_price"
                    ? "Asking price"
                    : "Completed sale price"}
                </p>
              </div>

              <div>
                <p style={{ color: "#817b6e", fontSize: 10 }}>
                  EFFECTIVE FROM
                </p>
                <p style={{ color: "#eee5d4", fontSize: 13 }}>
                  {agreement.effective_from
                    ? new Date(agreement.effective_from).toLocaleDateString()
                    : "Upon activation"}
                </p>
              </div>

              <div>
                <p style={{ color: "#817b6e", fontSize: 10 }}>
                  EXPIRY
                </p>
                <p style={{ color: "#eee5d4", fontSize: 13 }}>
                  {agreement.expires_at
                    ? new Date(agreement.expires_at).toLocaleDateString()
                    : "No expiry specified"}
                </p>
              </div>
            </div>

            <p style={{
              color: "#aaa598",
              fontSize: 12,
              lineHeight: 1.7,
              marginTop: 14,
            }}>
              Scope: {agreement.listing_id
                ? "Specific listing agreement"
                : "Category-wide agreement"}
            </p>

            {agreement.agreement_terms && (
              <div style={{
                background: "#14130f",
                border: "1px solid #302d25",
                borderRadius: 5,
                padding: 14,
                marginTop: 12,
              }}>
                <p style={{
                  color: gold,
                  fontSize: 10,
                  letterSpacing: 1.5,
                  marginTop: 0,
                }}>
                  AGREEMENT TERMS
                </p>
                <p style={{
                  color: "#d0c8b8",
                  fontSize: 13,
                  lineHeight: 1.8,
                  whiteSpace: "pre-wrap",
                  marginBottom: 0,
                }}>
                  {agreement.agreement_terms}
                </p>
              </div>
            )}

            {agreement.status === "pending" && (
              <div style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 18,
              }}>
                <button
                  type="button"
                  disabled={!!isExpired || updatingAgreementId === agreement.id}
                  onClick={() =>
                    void respondToAgreement(agreement.id, "accepted")
                  }
                  style={{
                    ...linkButton,
                    background: "#292417",
                    opacity: isExpired || updatingAgreementId === agreement.id ? 0.5 : 1,
                    cursor: isExpired || updatingAgreementId === agreement.id
                      ? "not-allowed"
                      : "pointer",
                  }}
                >
                  {updatingAgreementId === agreement.id
                    ? "Processing..."
                    : "Accept Agreement"}
                </button>

                <button
                  type="button"
                  disabled={!!isExpired || updatingAgreementId === agreement.id}
                  onClick={() =>
                    void respondToAgreement(agreement.id, "rejected")
                  }
                  style={{
                    ...linkButton,
                    color: "#ffaaa0",
                    borderColor: "#74423c",
                    background: "transparent",
                    opacity: isExpired || updatingAgreementId === agreement.id ? 0.5 : 1,
                    cursor: isExpired || updatingAgreementId === agreement.id
                      ? "not-allowed"
                      : "pointer",
                  }}
                >
                  Reject Agreement
                </button>
              </div>
            )}

            {agreement.status === "accepted" && (
              <p style={{
                color: "#b7d8a6",
                fontSize: 12,
                marginTop: 18,
              }}>
                Agreement accepted
                {agreement.accepted_at
                  ? ` on ${new Date(agreement.accepted_at).toLocaleDateString()}`
                  : ""}.
              </p>
            )}
          </article>
        );
      })}
    </div>
  )}
</section>

            <section style={{ ...panel, padding: 22, marginBottom: 28 }}>
  <p style={{ color: gold, fontSize: 10, letterSpacing: 2, margin: "0 0 8px" }}>
    SELLER MEMBERSHIP &amp; BOOKING SETTLEMENT
  </p>
  <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28, margin: "0 0 10px" }}>
    Seller Tiers, Commission &amp; 10%+ Buyer Deposit Flow
  </h2>
  <p style={{ color: "#aaa598", lineHeight: 1.7, marginBottom: 18 }}>
    Buyers on RAYSTRA can purchase your approved listing in full (100%) or reserve it with at least a <strong style={{ color: gold }}>10% booking deposit</strong>. Once a booking deposit is recorded, RAYSTRA coordinates buyer verification, inspection, and remaining balance settlement with you under your accepted fee agreement.
  </p>
  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14, marginBottom: 22 }}>
    {SELLER_MEMBERSHIP_TIERS.map((tier) => (
      <article key={tier.code} style={{ border: "1px solid #38352c", background: "#0b0b09", borderRadius: 6, padding: 18 }}>
        <p style={{ color: gold, fontSize: 10, letterSpacing: 1.5, margin: "0 0 6px" }}>{tier.badge}</p>
        <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 22, margin: "0 0 6px" }}>{tier.name}</h3>
        <p style={{ color: "#e8d7b3", fontSize: 13, margin: "0 0 10px" }}>{tier.priceLabel} · {tier.commissionOrRoyalty}</p>
        <p style={{ color: "#9f988b", fontSize: 12, lineHeight: 1.6, margin: "0 0 10px" }}>{tier.depositRule}</p>
        <ul style={{ margin: 0, paddingLeft: 16, color: "#bdb5a7", fontSize: 12, lineHeight: 1.7 }}>
          {tier.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>
    ))}
  </div>

  <div style={{ borderTop: "1px solid #2b2820", paddingTop: 18 }}>
    <p style={{ color: gold, fontSize: 10, letterSpacing: 2, margin: "0 0 6px" }}>
      MEMBER-EXCLUSIVE OFFERS (SIGNATURE SELLER / PRIVATE PARTNER)
    </p>
    <p style={{ color: "#aaa598", fontSize: 13, lineHeight: 1.6, margin: "0 0 14px" }}>
      Offer private privileges on your approved listings to verified Signature, Obsidian &amp; Founders Circle buyers.
    </p>
    <form onSubmit={(e) => void submitMemberOffer(e)} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, alignItems: "end" }}>
      <div>
        <label style={{ display: "block", fontSize: 11, color: "#aaa598", marginBottom: 6 }}>Approved Listing</label>
        <select
          value={offerListingId}
          onChange={(e) => setOfferListingId(e.target.value)}
          style={{ width: "100%", padding: 10, background: "#0b0b09", color: "#f5f0e5", border: "1px solid #38352c", borderRadius: 4 }}
        >
          <option value="">Select approved listing…</option>
          {listings.filter((l) => l.status === "approved").map((l) => (
            <option key={l.id} value={l.id}>{l.title} ({l.currency})</option>
          ))}
        </select>
      </div>
      <div>
        <label style={{ display: "block", fontSize: 11, color: "#aaa598", marginBottom: 6 }}>Offer Title</label>
        <input
          value={offerTitle}
          onChange={(e) => setOfferTitle(e.target.value)}
          placeholder="e.g., Private Client 5% Privilege"
          required
          style={{ width: "100%", padding: 10, background: "#0b0b09", color: "#f5f0e5", border: "1px solid #38352c", borderRadius: 4 }}
        />
      </div>
      <div>
        <label style={{ display: "block", fontSize: 11, color: "#aaa598", marginBottom: 6 }}>Discount Type</label>
        <select
          value={offerDiscountType}
          onChange={(e) => setOfferDiscountType(e.target.value as "percentage" | "fixed")}
          style={{ width: "100%", padding: 10, background: "#0b0b09", color: "#f5f0e5", border: "1px solid #38352c", borderRadius: 4 }}
        >
          <option value="percentage">Percentage (%)</option>
          <option value="fixed">Fixed Amount</option>
        </select>
      </div>
      <div>
        <label style={{ display: "block", fontSize: 11, color: "#aaa598", marginBottom: 6 }}>Value</label>
        <input
          type="number"
          min="1"
          step="any"
          value={offerDiscountValue}
          onChange={(e) => setOfferDiscountValue(e.target.value)}
          required
          style={{ width: "100%", padding: 10, background: "#0b0b09", color: "#f5f0e5", border: "1px solid #38352c", borderRadius: 4 }}
        />
      </div>
      <button
        type="submit"
        disabled={offerSubmitting}
        style={{ ...linkButton, background: "#292417", cursor: offerSubmitting ? "wait" : "pointer" }}
      >
        {offerSubmitting ? "Submitting..." : "Submit Member Offer"}
      </button>
    </form>
    {offerMessage && (
      <p role="status" style={{ color: gold, fontSize: 12, marginTop: 12 }}>{offerMessage}</p>
    )}
    {sellerOffers.length > 0 && (
      <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
        {sellerOffers.slice(0, 5).map((of) => (
          <div key={of.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", border: "1px solid #2b2820", borderRadius: 4, background: "#0b0b09", fontSize: 12 }}>
            <span><strong>{of.title}</strong> · {of.discount_type === "percentage" ? `${of.discount_value}%` : `${of.currency} ${of.discount_value}`}</span>
            <span style={{ color: gold, textTransform: "uppercase", fontSize: 10 }}>{of.status}</span>
          </div>
        ))}
      </div>
    )}
  </div>
</section>

<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14, marginBottom: 28 }}>
              {[
                { label: "TOTAL LISTINGS", value: listings.length },
                { label: "PENDING REVIEW", value: pendingCount },
                { label: "APPROVED", value: approvedCount },
                { label: "REJECTED", value: rejectedCount },
              ].map((item) => (
                <div key={item.label} style={{ ...panel, padding: 20 }}>
                  <p style={{ color: "#9d9585", fontSize: 10, letterSpacing: 1.5, margin: "0 0 12px" }}>{item.label}</p>
                  <p style={{ fontFamily: "Georgia, serif", fontSize: 32, color: gold, margin: 0 }}>{loading ? "—" : item.value}</p>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 28, margin: 0 }}>Your Listings</h2>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select aria-label="Filter listings by status" value={filter} onChange={(event) => setFilter(event.target.value)} style={{ background: "#11110f", color: "#f5f0e5", border: "1px solid #38352c", padding: "10px 12px", borderRadius: 4 }}>
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <button type="button" onClick={() => void loadListings()} disabled={loading} style={{ ...linkButton, background: "transparent", cursor: loading ? "wait" : "pointer", opacity: loading ? 0.65 : 1 }}> {loading ? "Refreshing…" : "Refresh"} </button>
              </div>
            </div>

            {loading ? (
              <div style={{ ...panel, padding: 36, textAlign: "center", color: "#aaa598" }}>Loading your listings…</div>
            ) : visibleListings.length === 0 ? (
              <div style={{ ...panel, padding: 36, textAlign: "center" }}>
                <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 24 }}>{listings.length === 0 ? "No listings yet" : "No listings in this status"}</h3>
                <p style={{ color: "#aaa598", lineHeight: 1.8 }}>{listings.length === 0 ? "When you submit an asset while signed in, it will appear here for tracking." : "Choose another status filter to see your other listings."}</p>
                {listings.length === 0 && <a href="/sell" style={linkButton}>Create your first listing</a>}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {visibleListings.map((listing) => {
                  const image = listing.image_urls?.find((item) => typeof item === "string" && item.startsWith("https://"));
                  return (
                    <article key={listing.id} style={{ ...panel, padding: 16, display: "grid", gridTemplateColumns: "minmax(100px, 170px) minmax(0, 1fr)", gap: 18 }}>
                      <div style={{ minHeight: 120, background: "#1b1915", borderRadius: 5, overflow: "hidden", display: "grid", placeItems: "center" }}>
                        {image ? <img src={image} alt={listing.title} loading="lazy" style={{ width: "100%", height: "100%", minHeight: 120, objectFit: "cover" }} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span style={{ color: gold, fontSize: 10, letterSpacing: 1.5 }}>NO PHOTO</span>}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                          <div>
                            <p style={{ color: gold, fontSize: 10, letterSpacing: 1.5, margin: "2px 0 8px" }}>{listing.category}</p>
                            <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 23, margin: "0 0 8px", overflowWrap: "anywhere" }}>{listing.title}</h3>
                          </div>
                          <span style={{ ...statusColor(listing.status), border: "1px solid", borderRadius: 20, padding: "6px 10px", fontSize: 10, letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }}>{listing.status || "pending"}</span>
                        </div>
                        <p style={{ color: gold, fontSize: 19, margin: "4px 0 8px" }}>{formatPrice(listing.price, listing.currency)}</p>
                        <p style={{ color: "#9f988b", fontSize: 12, margin: "0 0 10px" }}>{[listing.city, listing.country, listing.condition].filter(Boolean).join(" · ")}</p>
                        <p style={{ color: "#bdb5a7", fontSize: 13, lineHeight: 1.7, margin: "0 0 10px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{listing.description}</p>
                        <p style={{ color: "#817b6e", fontSize: 11, margin: 0 }}>Submitted {new Date(listing.created_at).toLocaleDateString()}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
        
<div style={{ marginTop: 48, borderTop: "1px solid #302d25", paddingTop: 32 }}>
  <p style={{ color: gold, fontSize: 10, letterSpacing: 2 }}>
    PRIVATE DEAL FLOW
  </p>
  <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 30 }}>
    Private Enquiries
  </h2>
  <p style={{ color: "#aaa598", lineHeight: 1.7 }}>
    Manage buyers interested in your listed assets.
  </p>

  {enquiriesLoading ? (
    <div style={{ ...panel, padding: 24, color: "#aaa598" }}>
      Loading private enquiries...
    </div>
  ) : enquiriesError ? (
    <div style={{ ...panel, padding: 24, color: "#ffaaa0" }}>
      {enquiriesError}
      <button
        type="button"
        onClick={() => void loadEnquiries()}
        style={{ ...linkButton, marginLeft: 12, background: "transparent", cursor: "pointer" }}
      >
        Retry
      </button>
    </div>
  ) : enquiries.length === 0 ? (
    <div style={{ ...panel, padding: 24 }}>
      <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>
        No private enquiries yet
      </h3>
      <p style={{ color: "#aaa598", lineHeight: 1.7 }}>
        Buyer enquiries linked to your listings will appear here.
      </p>
    </div>
  ) : (
    <div style={{ display: "grid", gap: 14 }}>
      {enquiries.map((enquiry) => (
        <article key={enquiry.id} style={{ ...panel, padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <div>
              <p style={{ color: gold, fontSize: 10, letterSpacing: 1.5 }}>
                BUYER ENQUIRY
              </p>
              <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 23 }}>
                {enquiry.asset_interest || "Private asset enquiry"}
              </h3>
            </div>
            <span style={{ ...statusColor(enquiry.deal_status), border: "1px solid #806c3e", borderRadius: 20, padding: "6px 10px", fontSize: 11, height: "fit-content" }}>
              {enquiry.deal_status.toUpperCase()}
            </span>
          </div>

          <p style={{ color: "#eee5d4" }}>
            Buyer: {enquiry.buyer_name}
          </p>
          <p style={{ color: "#aaa598", overflowWrap: "anywhere" }}>
            Email: {enquiry.buyer_email}
          </p>
          <p style={{ color: "#aaa598" }}>
            Budget: {enquiry.budget_range || "Not specified"}
          </p>
          {enquiry.message && (
            <p style={{ color: "#d0c8b8", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
              Message: {enquiry.message}
            </p>
          )}
          <p style={{ color: "#817b6e", fontSize: 11 }}>
            Received: {new Date(enquiry.created_at).toLocaleString()}
          </p>

          <label style={{ display: "block", color: "#aaa598", fontSize: 12, marginTop: 18 }}>
            Update deal status
          </label>
          <select
            value={enquiry.deal_status}
            disabled={updatingEnquiryId === enquiry.id}
            onChange={async (event) => {
              const newStatus = event.target.value as SellerEnquiry["deal_status"];
              setUpdatingEnquiryId(enquiry.id);
              setEnquiriesError("");

              try {
                const { data: { session } } = await supabase!.auth.getSession();
                if (!session?.access_token) {
                  throw new Error("Please sign in again.");
                }

                const response = await fetch("/api/seller-enquiries", {
                  method: "PATCH",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({
                    id: enquiry.id,
                    deal_status: newStatus,
                  }),
                });

                const result = await response.json();
                if (!response.ok) {
                  throw new Error(result.error || "Could not update deal status.");
                }

                setEnquiries((current) =>
                  current.map((item) =>
                    item.id === enquiry.id
                      ? { ...item, ...result.enquiry }
                      : item
                  )
                );
              } catch (error) {
                setEnquiriesError(
                  error instanceof Error ? error.message : "Status update failed."
                );
              } finally {
                setUpdatingEnquiryId("");
              }
            }}
            style={{ marginTop: 8, padding: 12, width: "100%", maxWidth: 320, background: "#10100e", color: "#f5f0e5", border: "1px solid #806c3e", borderRadius: 4 }}
          >
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="negotiation">Negotiation</option>
            <option value="closed">Closed</option>
            <option value="declined">Declined</option>
          </select>
          {updatingEnquiryId === enquiry.id && (
            <p style={{ color: gold, fontSize: 12 }}>Updating deal status...</p>
          )}
        </article>
      ))}
    </div>
  )}
</div>
</section>

      
      <RaystraFooter />
    </main>
  );
}
