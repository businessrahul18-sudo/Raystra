
"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/* ----------------------------- TYPES ----------------------------- */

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
};

type Enquiry = {
  id: string;
  buyer_name: string;
  buyer_email: string;
  asset_interest: string;
  budget_range: string | null;
  message: string | null;
  status: string;
  created_at: string;
};

type VerificationRequest = {
  id: string;
  display_name: string | null;
  country: string | null;
  verification_status: "unverified" | "pending" | "verified" | "rejected";
  created_at: string;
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
  status: string;
  agreement_terms: string | null;
  accepted_at: string | null;
  expires_at: string | null;
  created_at: string;
};

/* ----------------------------- DESIGN ----------------------------- */

const gold = "#d4b56b";
const muted = "#a9a293";
const background = "#090909";
const panelBackground = "#11110f";
const borderColor = "#302d25";

const buttonBase: CSSProperties = {
  padding: "11px 16px",
  borderRadius: 5,
  border: `1px solid ${gold}`,
  background: gold,
  color: "#111",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 0.6,
  transition: "all .25s ease",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 13px",
  background: "#090909",
  color: "#f4efe5",
  border: "1px solid #494333",
  borderRadius: 5,
  outline: "none",
  fontSize: 13,
  fontFamily: "Arial, sans-serif",
};

const panelStyle: CSSProperties = {
  background: panelBackground,
  border: `1px solid ${borderColor}`,
  borderRadius: 9,
  padding: 22,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 8,
  color: "#d4cbb9",
  fontSize: 12,
  letterSpacing: 0.3,
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function formatMoney(value: number | string, currency: string) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return `${currency} ${value}`;

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function statusStyle(status: string): CSSProperties {
  const normalized = status.toLowerCase();

  if (["approved", "verified", "accepted", "closed"].includes(normalized)) {
    return {
      color: "#b8d9a8",
      borderColor: "#49643d",
      background: "rgba(100,150,70,.08)",
    };
  }

  if (["rejected", "declined"].includes(normalized)) {
    return {
      color: "#ffaaa0",
      borderColor: "#75443e",
      background: "rgba(180,70,60,.08)",
    };
  }

  return {
    color: gold,
    borderColor: "#806c3e",
    background: "rgba(212,181,107,.07)",
  };
}

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className="status-pill"
      style={{
        ...statusStyle(status),
        display: "inline-flex",
        alignItems: "center",
        padding: "6px 10px",
        border: "1px solid",
        borderRadius: 30,
        fontSize: 10,
        letterSpacing: 1,
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {status || "pending"}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p className="section-description">{description}</p>
    </div>
  );
}

/* ----------------------------- PAGE ----------------------------- */

export default function AdminPage() {
  const supabase: SupabaseClient | null = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !key) return null;

    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }, []);

  /* Existing dashboard data */
  const [listings, setListings] = useState<Listing[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingEnquiries, setLoadingEnquiries] = useState(true);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [minimumFeeExpiryDate, setMinimumFeeExpiryDate] = useState("");
  const [message, setMessage] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");

  const [busyId, setBusyId] = useState("");
  const [busyEnquiryId, setBusyEnquiryId] = useState("");
  const [verificationBusyId, setVerificationBusyId] = useState("");

  /* Fee agreement data */
  const [feeAgreements, setFeeAgreements] = useState<FeeAgreement[]>([]);
  const [feeLoading, setFeeLoading] = useState(false);
  const [feeBusy, setFeeBusy] = useState(false);
  const [feeMessage, setFeeMessage] = useState("");
  const [feeMessageType, setFeeMessageType] = useState<"success" | "error">("success");

  /* Fee agreement form */
  const [feeSellerId, setFeeSellerId] = useState("");
  const [feeListingId, setFeeListingId] = useState("");
  const [feeCategory, setFeeCategory] = useState("");
  const [feeType, setFeeType] = useState<"percentage" | "fixed">("percentage");
  const [feeValue, setFeeValue] = useState("");
  const [feeCurrency, setFeeCurrency] = useState("USD");
  const [feeTerms, setFeeTerms] = useState("");
  const [feeExpiry, setFeeExpiry] = useState("");

  /* Filters and navigation */
  const [listingFilter, setListingFilter] = useState("all");
  const [enquiryFilter, setEnquiryFilter] = useState("all");
  const [feeFilter, setFeeFilter] = useState("all");
  const [activeSection, setActiveSection] = useState("overview");

  /* ----------------------------- AUTH ----------------------------- */

  async function getToken() {
    if (!supabase) return "";

    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Admin session error:", error.message);
      return "";
    }

    return data.session?.access_token ?? "";
  }

  /* ----------------------------- LISTINGS ----------------------------- */

  async function loadListings() {
    setLoading(true);
    setMessage("");

    try {
      const token = await getToken();

      if (!token) {
        setListings([]);
        setMessage("Please log in with your RAYSTRA admin account.");
        return;
      }

      const response = await fetch("/api/admin/listings", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load listings.");
      }

      setListings(Array.isArray(result.listings) ? result.listings : []);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not load listings."
      );
      setListings([]);
    } finally {
      setLoading(false);
    }
  }

  async function changeListingStatus(
    id: string,
    status: "approved" | "rejected"
  ) {
    const action = status === "approved" ? "approve" : "reject";

    if (!window.confirm(`Are you sure you want to ${action} this listing?`)) {
      return;
    }

    setBusyId(id);
    setMessage("");

    try {
      const token = await getToken();

      if (!token) throw new Error("Please log in again.");

      const response = await fetch("/api/admin/listings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "The listing could not be updated.");
      }

      setMessage(`Listing ${action}d successfully.`);
      await loadListings();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Listing update failed."
      );
    } finally {
      setBusyId("");
    }
  }

  /* ----------------------------- VERIFICATION ----------------------------- */

  async function loadVerifications() {
    setVerificationLoading(true);

    try {
      const token = await getToken();

      if (!token) {
        setVerifications([]);
        setMessage("Please log in with your RAYSTRA admin account.");
        return;
      }

      const response = await fetch("/api/admin/verifications", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load verification requests.");
      }

      setVerifications(
        Array.isArray(result.verifications) ? result.verifications : []
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not load verification requests."
      );
      setVerifications([]);
    } finally {
      setVerificationLoading(false);
    }
  }

  async function updateVerification(
    id: string,
    verification_status: "verified" | "rejected"
  ) {
    const action = verification_status === "verified" ? "verify" : "reject";

    if (!window.confirm(`Are you sure you want to ${action} this seller?`)) {
      return;
    }

    setVerificationBusyId(id);

    try {
      const token = await getToken();

      if (!token) throw new Error("Please log in again.");

      const response = await fetch("/api/admin/verifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, verification_status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update verification.");
      }

      setVerifications((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                verification_status:
                  result.verification?.verification_status || verification_status,
              }
            : item
        )
      );

      setMessage(
        verification_status === "verified"
          ? "Seller verification approved."
          : "Seller verification rejected."
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update verification."
      );
    } finally {
      setVerificationBusyId("");
    }
  }

  /* ----------------------------- ENQUIRIES ----------------------------- */

  async function loadEnquiries() {
    setLoadingEnquiries(true);
    setEnquiryMessage("");

    try {
      const token = await getToken();

      if (!token) {
        setEnquiries([]);
        setEnquiryMessage("Log in with your admin account to view enquiries.");
        return;
      }

      const response = await fetch("/api/admin/enquiries", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load buyer enquiries.");
      }

      setEnquiries(Array.isArray(result.enquiries) ? result.enquiries : []);
    } catch (error) {
      setEnquiryMessage(
        error instanceof Error ? error.message : "Could not load enquiries."
      );
      setEnquiries([]);
    } finally {
      setLoadingEnquiries(false);
    }
  }

  async function changeEnquiryStatus(
    id: string,
    status: "new" | "contacted" | "closed"
  ) {
    setBusyEnquiryId(id);
    setEnquiryMessage("");

    try {
      const token = await getToken();

      if (!token) throw new Error("Please log in again.");

      const response = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update enquiry status.");
      }

      setEnquiries((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, status: result.enquiry?.status || status }
            : item
        )
      );

      setEnquiryMessage("Enquiry status updated successfully.");
    } catch (error) {
      setEnquiryMessage(
        error instanceof Error ? error.message : "Enquiry update failed."
      );
    } finally {
      setBusyEnquiryId("");
    }
  }

  /* ----------------------------- FEE AGREEMENTS ----------------------------- */

  async function loadFeeAgreements() {
    setFeeLoading(true);
    setFeeMessage("");

    try {
      const token = await getToken();

      if (!token) throw new Error("Please log in with your admin account.");

      const response = await fetch("/api/admin/fee-agreements", {
        headers: { Authorization: `Bearer ${token}` },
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
      setFeeMessage(
        error instanceof Error ? error.message : "Could not load agreements."
      );
      setFeeMessageType("error");
    } finally {
      setFeeLoading(false);
    }
  }

  async function createFeeAgreement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setFeeBusy(true);
    setFeeMessage("");

    try {
      const token = await getToken();

      if (!token) throw new Error("Please log in with your admin account.");

      const numericFee = Number(feeValue);

      if (!feeSellerId.trim()) {
        throw new Error("Seller User ID is required.");
      }

      if (!feeCategory.trim()) {
        throw new Error("Please enter the exact listing category.");
      }

      if (!Number.isFinite(numericFee) || numericFee <= 0) {
        throw new Error("Enter a valid fee greater than zero.");
      }

      if (feeType === "percentage" && numericFee > 100) {
        throw new Error("Percentage fee cannot exceed 100%.");
      }

      if (feeTerms.trim().length < 10) {
        throw new Error("Agreement terms must contain at least 10 characters.");
      }

      const payload = {
        seller_id: feeSellerId.trim(),
        listing_id: feeListingId.trim() || null,
        category: feeCategory.trim(),
        fee_type: feeType,
        fee_value: numericFee,
        fee_currency: feeType === "fixed" ? feeCurrency : null,
        calculation_basis: "asking_price",
        agreement_terms: feeTerms.trim(),
        expires_at: feeExpiry
          ? new Date(`${feeExpiry}T23:59:59`).toISOString()
          : null,
      };

      const response = await fetch("/api/admin/fee-agreements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not create fee agreement.");
      }

      setFeeMessage(
        result.message || "Agreement proposal created for seller review."
      );
      setFeeMessageType("success");

      setFeeSellerId("");
      setFeeListingId("");
      setFeeCategory("");
      setFeeType("percentage");
      setFeeValue("");
      setFeeCurrency("USD");
      setFeeTerms("");
      setFeeExpiry("");

      await loadFeeAgreements();
    } catch (error) {
      setFeeMessage(
        error instanceof Error ? error.message : "Agreement creation failed."
      );
      setFeeMessageType("error");
    } finally {
      setFeeBusy(false);
    }
  }

  /* ----------------------------- INITIAL LOAD ----------------------------- */

  useEffect(() => {
    void loadListings();
    void loadEnquiries();
    void loadVerifications();
    void loadFeeAgreements();
  }, []);

  useEffect(() => {
  const today = new Date();

  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  setMinimumFeeExpiryDate(localDate);
}, []);
  /* ----------------------------- COUNTS & FILTERS ----------------------------- */

  const pendingListings = listings.filter((item) => item.status === "pending");
  const approvedListings = listings.filter((item) => item.status === "approved");
  const rejectedListings = listings.filter((item) => item.status === "rejected");

  const pendingVerifications = verifications.filter(
    (item) => item.verification_status === "pending"
  );

  const pendingEnquiries = enquiries.filter(
    (item) => item.status === "new"
  );

  const pendingAgreements = feeAgreements.filter(
    (item) => item.status === "pending"
  );

  const acceptedAgreements = feeAgreements.filter(
    (item) => item.status === "accepted"
  );

  const filteredListings =
    listingFilter === "all"
      ? listings
      : listings.filter((item) => item.status === listingFilter);

  const filteredEnquiries =
    enquiryFilter === "all"
      ? enquiries
      : enquiries.filter((item) => item.status === enquiryFilter);

  const filteredAgreements =
    feeFilter === "all"
      ? feeAgreements
      : feeAgreements.filter((item) => item.status === feeFilter);

  /* ----------------------------- RENDER ----------------------------- */

  return (
    <main className="admin-shell">
      <style>{`
        * { box-sizing: border-box; }
        html { scroll-behavior: smooth; }

        .admin-shell {
          min-height: 100vh;
          background:
            radial-gradient(ellipse at 50% -20%, rgba(212,181,107,.10), transparent 42%),
            #090909;
          color: #f4efe5;
          font-family: Arial, sans-serif;
          overflow-x: hidden;
        }

        .admin-topbar {
          min-height: 82px;
          position: sticky;
          top: 0;
          z-index: 30;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          padding: 17px 5%;
          background: rgba(9,9,9,.92);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid #302d25;
        }

        .brand-wrap {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          color: inherit;
          text-decoration: none;
          min-width: 220px;
        }

        .brand-mark {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(212,181,107,.75);
          color: ${gold};
          font-family: Georgia, serif;
          font-size: 24px;
          line-height: 1;
          transform: rotate(45deg);
          box-shadow: 0 0 24px rgba(212,181,107,.10), inset 0 0 14px rgba(212,181,107,.07);
        }

        .brand-mark::first-letter { transform: rotate(-45deg); }

        .brand-copy { display: grid; gap: 4px; }

        .brand {
          color: ${gold};
          text-decoration: none;
          font-size: 19px;
          letter-spacing: 5px;
          white-space: nowrap;
          line-height: 1;
        }

        .brand-caption {
          color: #807765;
          font-size: 8px;
          letter-spacing: 2.3px;
        }

        .topbar-center {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #8f887b;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .admin-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #a8c78f;
          box-shadow: 0 0 12px rgba(168,199,143,.65);
          animation: livePulse 2s ease-in-out infinite;
        }

        .topbar-right {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .top-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #d8c9a5;
          text-decoration: none;
          border: 1px solid #494333;
          padding: 11px 15px;
          border-radius: 5px;
          background: linear-gradient(135deg, rgba(255,255,255,.035), rgba(255,255,255,.008));
          font-size: 11px;
          letter-spacing: .25px;
          transition: .28s ease;
        }

        .top-link span {
          color: ${gold};
          font-size: 14px;
        }

        .top-link-main {
          border-color: rgba(212,181,107,.65);
          background: rgba(212,181,107,.07);
        }

        .top-link:hover {
          color: ${gold};
          border-color: ${gold};
          transform: translateY(-2px);
        }

        .admin-container {
          max-width: 1320px;
          margin: 0 auto;
          padding: 42px 25px 90px;
        }

        .hero {
          min-height: 360px;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(220px, .65fr);
          align-items: center;
          gap: 24px;
          padding: clamp(30px, 5vw, 62px);
          margin: 6px 0 30px;
          border: 1px solid rgba(212,181,107,.22);
          border-radius: 13px;
          background:
            radial-gradient(ellipse at 78% 42%, rgba(212,181,107,.15), transparent 34%),
            radial-gradient(ellipse at 8% 0%, rgba(212,181,107,.08), transparent 45%),
            linear-gradient(115deg, #171510 0%, #0e0e0c 55%, #14120d 100%);
          box-shadow: 0 28px 90px rgba(0,0,0,.28), inset 0 1px rgba(255,255,255,.035);
          animation: heroReveal .85s cubic-bezier(.2,.7,.2,1) both;
        }

        .hero::before {
          content: "";
          position: absolute;
          z-index: -1;
          inset: 0;
          opacity: .15;
          background-image: linear-gradient(rgba(212,181,107,.10) 1px, transparent 1px), linear-gradient(90deg, rgba(212,181,107,.10) 1px, transparent 1px);
          background-size: 54px 54px;
          mask-image: linear-gradient(90deg, black, transparent 85%);
        }

        .hero-content { position: relative; z-index: 2; max-width: 720px; }

        .hero-kicker { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }

        .hero-kicker-line {
          display: block;
          width: 32px;
          height: 1px;
          background: ${gold};
          box-shadow: 0 0 12px rgba(212,181,107,.6);
        }

        .hero-eyebrow, .eyebrow {
          color: ${gold};
          letter-spacing: 3px;
          font-size: 10px;
          text-transform: uppercase;
          margin: 0 0 12px;
        }

        .hero-eyebrow { margin: 0; }

        .hero h1 {
          font-family: Georgia, serif;
          font-size: clamp(43px, 6.2vw, 76px);
          line-height: .99;
          letter-spacing: -2px;
          font-weight: 400;
          margin: 0;
          text-wrap: balance;
        }

        .hero h1 em { color: ${gold}; font-weight: 400; }

        .hero-copy {
          max-width: 630px;
          color: #b2aa9b;
          font-size: 14px;
          line-height: 1.9;
          margin: 20px 0 0;
        }

        .hero-actions { display: flex; flex-wrap: wrap; gap: 11px; margin-top: 27px; }

        .hero-primary, .hero-secondary {
          min-height: 44px;
          padding: 0 17px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 11px;
          letter-spacing: .4px;
          transition: .25s ease;
        }

        .hero-primary {
          border: 1px solid ${gold};
          background: linear-gradient(135deg, #e2c783, #b9974e);
          color: #111;
          font-weight: 700;
        }

        .hero-primary span { padding-left: 13px; font-size: 15px; }

        .hero-secondary {
          color: #e1d5bb;
          border: 1px solid #625438;
          background: rgba(0,0,0,.18);
        }

        .hero-primary:hover, .hero-secondary:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 28px rgba(212,181,107,.15);
        }

        .hero-side {
          position: relative;
          min-height: 220px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border-left: 1px solid rgba(212,181,107,.18);
          color: #897d62;
        }

        .hero-side-index, .hero-side-caption {
          font-size: 8px;
          letter-spacing: 2.5px;
          text-align: center;
        }

        .hero-monogram {
          display: grid;
          place-items: center;
          width: clamp(130px, 16vw, 190px);
          height: clamp(130px, 16vw, 190px);
          margin: 15px 0;
          border: 1px solid rgba(212,181,107,.32);
          border-radius: 50%;
          color: rgba(212,181,107,.78);
          font-family: Georgia, serif;
          font-size: clamp(90px, 11vw, 135px);
          line-height: 1;
          text-shadow: 0 0 35px rgba(212,181,107,.18);
          box-shadow: 0 0 0 13px rgba(212,181,107,.025), 0 0 0 27px rgba(212,181,107,.018), inset 0 0 40px rgba(212,181,107,.05);
          animation: monogramFloat 7s ease-in-out infinite;
        }

        .hero-orbit {
          position: absolute;
          z-index: -1;
          border: 1px solid rgba(212,181,107,.13);
          border-radius: 50%;
          pointer-events: none;
        }

        .hero-orbit-one { width: 440px; height: 440px; right: -80px; top: -110px; }
        .hero-orbit-two { width: 330px; height: 330px; right: -25px; top: -55px; border-style: dashed; opacity: .6; }

        .hero-bottom-rule {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, rgba(212,181,107,.7), transparent);
          opacity: .65;
        }

        .hero-bottom-rule span {
          display: block;
          width: 90px;
          height: 2px;
          margin: auto;
          background: ${gold};
          box-shadow: 0 0 18px ${gold};
          animation: ruleTravel 5s ease-in-out infinite;
        }

        .overview-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin: 18px 0 30px;
        }

        .stat-card {
          position: relative;
          overflow: hidden;
          padding: 21px;
          border: 1px solid ${borderColor};
          border-radius: 8px;
          background: linear-gradient(145deg, #151410, #0e0e0c);
          animation: fadeUp .6s ease both;
          transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
        }

        .stat-card:hover {
          transform: translateY(-5px);
          border-color: #806c3e;
          box-shadow: 0 12px 35px rgba(0,0,0,.3);
        }

        .stat-card:after {
          content: "";
          position: absolute;
          width: 90px;
          height: 90px;
          border-radius: 50%;
          background: rgba(212,181,107,.045);
          right: -35px;
          bottom: -45px;
        }

        .stat-label {
          color: #9d9585;
          font-size: 10px;
          letter-spacing: 1.4px;
        }

        .stat-value {
          color: ${gold};
          font-family: Georgia, serif;
          font-size: 36px;
          margin-top: 12px;
        }

        .stat-note {
          color: #817b6e;
          font-size: 11px;
          margin-top: 6px;
        }

        .admin-nav {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          padding: 9px;
          border: 1px solid ${borderColor};
          border-radius: 7px;
          background: #10100e;
          margin: 25px 0 34px;
          position: sticky;
          top: 67px;
          z-index: 20;
          backdrop-filter: blur(15px);
        }

        .nav-item {
          padding: 10px 13px;
          border-radius: 4px;
          background: transparent;
          color: #aaa598;
          border: 1px solid transparent;
          cursor: pointer;
          font-size: 11px;
          transition: .2s ease;
        }

        .nav-item:hover, .nav-item.active {
          color: ${gold};
          border-color: #5b4d30;
          background: rgba(212,181,107,.07);
        }

        .admin-section {
          scroll-margin-top: 125px;
          margin-top: 36px;
          padding: 27px;
          border: 1px solid ${borderColor};
          border-radius: 9px;
          background: linear-gradient(145deg, rgba(18,18,16,.98), rgba(12,12,11,.98));
          animation: fadeUp .65s ease both;
        }

        .section-heading h2 {
          font-family: Georgia, serif;
          font-weight: 400;
          font-size: clamp(25px, 3vw, 34px);
          margin: 0 0 9px;
        }

        .section-description {
          color: ${muted};
          font-size: 13px;
          line-height: 1.8;
          margin: 0 0 21px;
          max-width: 780px;
        }

        .toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          margin: 18px 0;
        }

        .toolbar-actions {
          display: flex;
          gap: 9px;
          flex-wrap: wrap;
          align-items: center;
        }

        .admin-button {
          ${""}
          padding: 11px 15px;
          background: ${gold};
          color: #111;
          border: 1px solid ${gold};
          border-radius: 4px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .5px;
          transition: .25s ease;
        }

        .admin-button:hover:not(:disabled) {
          background: #ead39c;
          border-color: #ead39c;
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(212,181,107,.12);
        }

        .admin-button:disabled {
          opacity: .45;
          cursor: not-allowed;
        }

        .button-outline {
          color: ${gold};
          background: transparent;
          border-color: #806c3e;
        }

        .button-danger {
          color: #ffaaa0;
          background: transparent;
          border-color: #75443e;
        }

        .button-danger:hover:not(:disabled) {
          background: rgba(180,70,60,.10);
          border-color: #b36a60;
        }

        .admin-select {
          background: #090909;
          color: #eee5d4;
          border: 1px solid #494333;
          padding: 10px 12px;
          border-radius: 4px;
          font-size: 12px;
          min-width: 145px;
        }

        .card-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 14px;
          margin-top: 18px;
        }

        .record-card {
          background: #10100e;
          border: 1px solid #302d25;
          border-radius: 7px;
          padding: 19px;
          min-width: 0;
          animation: fadeUp .45s ease both;
          transition: border-color .25s ease, transform .25s ease;
        }

        .record-card:hover {
          border-color: #695a39;
          transform: translateY(-3px);
        }

        .record-card h3 {
          font-family: Georgia, serif;
          font-weight: 400;
          font-size: 22px;
          line-height: 1.35;
          margin: 10px 0;
          overflow-wrap: anywhere;
        }

        .record-card p {
          font-size: 13px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .record-meta {
          color: #8f887b;
          font-size: 11px !important;
        }

        .record-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 17px;
        }

        .empty-state {
          padding: 30px 20px;
          text-align: center;
          color: ${muted};
          border: 1px dashed #494333;
          border-radius: 7px;
          margin-top: 18px;
          line-height: 1.8;
        }

        .empty-state strong {
          display: block;
          color: #e7ddca;
          font-family: Georgia, serif;
          font-weight: 400;
          font-size: 20px;
          margin-bottom: 8px;
        }

        .message {
          padding: 12px 14px;
          border-radius: 5px;
          font-size: 12px;
          line-height: 1.7;
          margin: 14px 0;
        }

        .message.success {
          color: #c4dfb4;
          border: 1px solid #49643d;
          background: rgba(100,150,70,.08);
        }

        .message.error {
          color: #ffb0a8;
          border: 1px solid #75443e;
          background: rgba(180,70,60,.08);
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .form-field {
          display: grid;
          gap: 8px;
          min-width: 0;
          color: #d4cbb9;
          font-size: 12px;
        }

        .form-field.full {
          grid-column: 1 / -1;
        }

        .form-hint {
          color: #8f887b;
          font-size: 11px;
          line-height: 1.7;
        }

        .fee-form {
          border: 1px solid #494333;
          border-radius: 7px;
          padding: 21px;
          background: rgba(7,7,7,.55);
          margin-top: 18px;
        }

        .fee-form h3 {
          font-family: Georgia, serif;
          font-size: 23px;
          font-weight: 400;
          margin: 0 0 20px;
        }

        .fee-amount {
          color: ${gold};
          font-family: Georgia, serif;
          font-size: 29px;
          margin: 12px 0;
        }

        .footer {
          border-top: 1px solid ${borderColor};
          padding: 25px 10px;
          margin-top: 55px;
          color: #777164;
          text-align: center;
          font-size: 10px;
          letter-spacing: 2px;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(15px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes heroReveal {
          from { opacity: 0; transform: translateY(18px) scale(.99); filter: blur(5px); }
          to { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }

        @keyframes monogramFloat {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50% { transform: translateY(-9px) rotate(4deg); }
        }

        @keyframes livePulse {
          0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(168,199,143,.4); }
          50% { opacity: .7; box-shadow: 0 0 0 6px rgba(168,199,143,0); }
        }

        @keyframes ruleTravel {
          0%, 100% { transform: translateX(-110px); opacity: .35; }
          50% { transform: translateX(110px); opacity: 1; }
        }

        @media (max-width: 850px) {
          .overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .admin-nav { top: 61px; }
          .hero { grid-template-columns: 1fr; }
          .hero-side { display: none; }
          .topbar-center { display: none; }
        }

        @media (max-width: 600px) {
          .admin-topbar { padding: 13px 15px; min-height: 70px; }
          .brand-wrap { min-width: 0; gap: 9px; }
          .brand-mark { width: 31px; height: 31px; font-size: 19px; }
          .brand { font-size: 14px; letter-spacing: 3px; }
          .brand-caption { font-size: 7px; letter-spacing: 1.5px; }
          .top-link { padding: 8px 9px; font-size: 10px; }
          .top-link span { display: none; }
          .hero { min-height: 0; padding: 30px 22px 34px; margin-top: 0; border-radius: 9px; }
          .hero h1 { font-size: clamp(39px, 11vw, 58px); letter-spacing: -1px; }
          .hero-copy { font-size: 13px; }
          .hero-actions { display: grid; grid-template-columns: 1fr; }
          .hero-primary, .hero-secondary { width: 100%; }
          .admin-container { padding: 25px 14px 60px; }
          .overview-grid { gap: 9px; }
          .stat-card { padding: 14px; }
          .stat-value { font-size: 29px; }
          .stat-label { font-size: 9px; }
          .admin-section { padding: 17px; margin-top: 22px; }
          .admin-nav { top: 56px; gap: 4px; padding: 6px; }
          .nav-item { padding: 9px 8px; font-size: 10px; }
          .form-grid { grid-template-columns: 1fr; }
          .form-field.full { grid-column: auto; }
          .fee-form { padding: 15px; }
          .toolbar { align-items: flex-start; }
        }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: .01ms !important;
            transition-duration: .01ms !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>

      {/* PREMIUM ADMIN TOP BAR */}
      <header className="admin-topbar">
        <a className="brand-wrap" href="/" aria-label="RAYSTRA home">
          <span className="brand-mark">A</span>
          <span className="brand-copy">
            <span className="brand">RAYSTRA</span>
            <span className="brand-caption">PRIVATE MARKETPLACE</span>
          </span>
        </a>

        <div className="topbar-center">
          <span className="admin-live-dot" />
          <span>PRIVATE ADMINISTRATION</span>
        </div>

        <div className="topbar-right">
          <a className="top-link" href="/marketplace"><span>â—‡</span> Marketplace</a>
          <a className="top-link" href="/seller-dashboard"><span>â™™</span> Seller Space</a>
          <a className="top-link top-link-main" href="/">Main Website <span>â†—</span></a>
        </div>
      </header>

      <div className="admin-container">
        {/* COMMAND CENTRE HERO */}
        <section className="hero">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-content">
            <div className="hero-kicker">
              <span className="hero-kicker-line" />
              <p className="hero-eyebrow">RAYSTRA / PRIVATE ADMINISTRATION</p>
            </div>
            <h1>Command <em>Centre.</em></h1>
            <p className="hero-copy">
              The control room for an exceptional marketplace. Review private
              asset submissions, verify sellers, manage buyer relationships
              and oversee negotiated commercial agreements.
            </p>
            <div className="hero-actions">
              <button type="button" className="hero-primary" onClick={() => {
                setActiveSection("listings");
                document.getElementById("listings")?.scrollIntoView({ behavior: "smooth" });
              }}>Review Listings <span>â†’</span></button>
              <button type="button" className="hero-secondary" onClick={() => {
                setActiveSection("agreements");
                document.getElementById("agreements")?.scrollIntoView({ behavior: "smooth" });
              }}>Manage Commercial Terms</button>
            </div>
          </div>
          <div className="hero-side">
            <span className="hero-side-index">01 / CONTROL</span>
            <div className="hero-monogram">A</div>
            <span className="hero-side-caption">DISCRETION Â· TRUST Â· EXCELLENCE</span>
          </div>
          <div className="hero-bottom-rule"><span /></div>
        </section>

        {/* OVERVIEW */}
        <section id="overview">
          <div className="overview-grid">
            {[
              {
                label: "TOTAL LISTINGS",
                value: loading ? "â€”" : listings.length,
                note: `${approvedListings.length} approved`,
              },
              {
                label: "PENDING APPROVALS",
                value: loading ? "â€”" : pendingListings.length,
                note: "Awaiting listing review",
              },
              {
                label: "SELLER VERIFICATIONS",
                value: verificationLoading ? "â€”" : pendingVerifications.length,
                note: "Requests awaiting review",
              },
              {
                label: "NEW ENQUIRIES",
                value: loadingEnquiries ? "â€”" : pendingEnquiries.length,
                note: "Require follow-up",
              },
            ].map((item, index) => (
              <div className="stat-card" key={item.label} style={{ animationDelay: `${index * 90}ms` }}>
                <div className="stat-label">{item.label}</div>
                <div className="stat-value">{item.value}</div>
                <div className="stat-note">{item.note}</div>
              </div>
            ))}
          </div>
        </section>

        {/* QUICK NAVIGATION */}
        <nav className="admin-nav" aria-label="Admin sections">
          {[
            ["overview", "Overview"],
            ["listings", "Listings"],
            ["verification", "Verification"],
            ["enquiries", "Enquiries"],
            ["agreements", "Fee Agreements"],
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              className={`nav-item ${activeSection === id ? "active" : ""}`}
              onClick={() => {
                setActiveSection(id);
                document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {message && (
          <div className="message error" role="status">
            {message}
          </div>
        )}

        {/* LISTING ADMINISTRATION */}
        <section id="listings" className="admin-section">
          <SectionHeading
            eyebrow="Marketplace Operations"
            title="Listing Administration"
            description="Review asset submissions and decide which listings are approved to appear in the RAYSTRA marketplace."
          />

          <div className="toolbar">
            <div className="toolbar-actions">
              <select
                className="admin-select"
                aria-label="Filter listings"
                value={listingFilter}
                onChange={(e) => setListingFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>

              <button
                type="button"
                className="admin-button button-outline"
                onClick={() => void loadListings()}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "â†» Refresh Listings"}
              </button>
            </div>

            <span className="form-hint">
              {listings.length} listing record(s)
            </span>
          </div>

          {loading ? (
            <div className="empty-state">Loading marketplace listings...</div>
          ) : filteredListings.length === 0 ? (
            <div className="empty-state">
              <strong>No listings found</strong>
              There are no listings matching this filter.
            </div>
          ) : (
            <div className="card-grid">
              {filteredListings.map((listing) => (
                <article className="record-card" key={listing.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <span className="eyebrow" style={{ margin: 0 }}>
                      {listing.category}
                    </span>
                    <StatusPill status={listing.status} />
                  </div>

                  <h3>{listing.title}</h3>

                  <p style={{ color: "#c7bdac" }}>
                    {listing.description}
                  </p>

                  <p style={{ color: gold, fontSize: 18 }}>
                    {formatMoney(listing.price, listing.currency)}
                  </p>

                  <p className="record-meta">
                    {[listing.city, listing.country].filter(Boolean).join(", ") ||
                      "Location not provided"}
                    {" Â· "}
                    {listing.condition || "Condition not specified"}
                  </p>

                  <p className="record-meta">
                    Submitted: {formatDate(listing.created_at)}
                  </p>

                  <p className="record-meta" style={{ wordBreak: "break-all" }}>
                    Listing ID: {listing.id}
                  </p>

                  <div className="record-actions">
                    <button
                      type="button"
                      className="admin-button"
                      disabled={Boolean(busyId) || listing.status === "approved"}
                      onClick={() => void changeListingStatus(listing.id, "approved")}
                    >
                      {busyId === listing.id ? "Updating..." : "Approve"}
                    </button>

                    <button
                      type="button"
                      className="admin-button button-danger"
                      disabled={Boolean(busyId) || listing.status === "rejected"}
                      onClick={() => void changeListingStatus(listing.id, "rejected")}
                    >
                      {busyId === listing.id ? "Updating..." : "Reject"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <p className="form-hint" style={{ marginTop: 17 }}>
            Summary: {pendingListings.length} pending Â· {approvedListings.length} approved Â· {rejectedListings.length} rejected
          </p>
        </section>

        {/* SELLER VERIFICATION */}
        <section id="verification" className="admin-section">
          <SectionHeading
            eyebrow="Trust & Identity"
            title="Seller Verification"
            description="Review seller verification requests and approve or reject seller identity status."
          />

          <div className="toolbar">
            <span className="form-hint">
              {pendingVerifications.length} request(s) pending
            </span>

            <button
              type="button"
              className="admin-button button-outline"
              onClick={() => void loadVerifications()}
              disabled={verificationLoading}
            >
              {verificationLoading ? "Loading..." : "â†» Refresh Requests"}
            </button>
          </div>

          {verificationLoading ? (
            <div className="empty-state">Loading verification requests...</div>
          ) : verifications.length === 0 ? (
            <div className="empty-state">
              <strong>No verification requests</strong>
              Seller verification submissions will appear here.
            </div>
          ) : (
            <div className="card-grid">
              {verifications.map((item) => (
                <article className="record-card" key={item.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <span className="eyebrow" style={{ margin: 0 }}>SELLER PROFILE</span>
                    <StatusPill status={item.verification_status} />
                  </div>

                  <h3>{item.display_name || "Unnamed Seller"}</h3>

                  <p style={{ color: muted }}>
                    Country: {item.country || "Not provided"}
                  </p>

                  <p className="record-meta">
                    Profile created: {formatDate(item.created_at)}
                  </p>

                  <p className="record-meta" style={{ wordBreak: "break-all" }}>
                    Seller ID: {item.id}
                  </p>

                  <div className="record-actions">
                    <button
                      type="button"
                      className="admin-button"
                      disabled={
                        verificationBusyId === item.id ||
                        item.verification_status === "verified"
                      }
                      onClick={() => void updateVerification(item.id, "verified")}
                    >
                      {verificationBusyId === item.id ? "Updating..." : "Verify Seller"}
                    </button>

                    <button
                      type="button"
                      className="admin-button button-danger"
                      disabled={
                        verificationBusyId === item.id ||
                        item.verification_status === "rejected"
                      }
                      onClick={() => void updateVerification(item.id, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* BUYER ENQUIRIES */}
        <section id="enquiries" className="admin-section">
          <SectionHeading
            eyebrow="Private Client Relations"
            title="Buyer Enquiries"
            description="Review buyer interest in exceptional assets and track the follow-up status of each enquiry."
          />

          <div className="toolbar">
            <div className="toolbar-actions">
              <select
                className="admin-select"
                aria-label="Filter enquiries"
                value={enquiryFilter}
                onChange={(e) => setEnquiryFilter(e.target.value)}
              >
                <option value="all">All enquiries</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="closed">Closed</option>
              </select>

              <button
                type="button"
                className="admin-button button-outline"
                onClick={() => void loadEnquiries()}
                disabled={loadingEnquiries}
              >
                {loadingEnquiries ? "Loading..." : "â†» Refresh Enquiries"}
              </button>
            </div>

            <span className="form-hint">
              {enquiries.length} enquiry record(s)
            </span>
          </div>

          {enquiryMessage && (
            <div className="message error" role="status">
              {enquiryMessage}
            </div>
          )}

          {loadingEnquiries ? (
            <div className="empty-state">Loading buyer enquiries...</div>
          ) : filteredEnquiries.length === 0 ? (
            <div className="empty-state">
              <strong>No buyer enquiries yet</strong>
              New buyer enquiries will appear here.
            </div>
          ) : (
            <div className="card-grid">
              {filteredEnquiries.map((enquiry) => (
                <article className="record-card" key={enquiry.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <span className="eyebrow" style={{ margin: 0 }}>PRIVATE ENQUIRY</span>
                    <StatusPill status={enquiry.status || "new"} />
                  </div>

                  <h3>{enquiry.asset_interest || "Private Asset Enquiry"}</h3>

                  <p>
                    <strong>Buyer:</strong> {enquiry.buyer_name}
                  </p>

                  <p>
                    <strong>Email:</strong>{" "}
                    <a
                      href={`mailto:${enquiry.buyer_email}`}
                      style={{ color: gold, overflowWrap: "anywhere" }}
                    >
                      {enquiry.buyer_email}
                    </a>
                  </p>

                  <p>
                    <strong>Budget:</strong> {enquiry.budget_range || "Not provided"}
                  </p>

                  <p style={{ color: "#c7bdac", whiteSpace: "pre-wrap" }}>
                    <strong>Message:</strong>{" "}
                    {enquiry.message || "No message provided"}
                  </p>

                  <p className="record-meta">
                    Received: {new Date(enquiry.created_at).toLocaleString()}
                  </p>

                  <div className="record-actions">
                    {(["new", "contacted", "closed"] as const).map((status) => (
                      <button
                        type="button"
                        key={status}
                        className={`admin-button ${
                          enquiry.status === status ? "" : "button-outline"
                        }`}
                        disabled={Boolean(busyEnquiryId)}
                        onClick={() => void changeEnquiryStatus(enquiry.id, status)}
                      >
                        {busyEnquiryId === enquiry.id
                          ? "Updating..."
                          : status === "new"
                            ? "Mark New"
                            : status === "contacted"
                              ? "Contacted"
                              : "Close Enquiry"}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* SELLER FEE AGREEMENTS */}
        <section id="agreements" className="admin-section">
          <SectionHeading
            eyebrow="Commercial Management"
            title="Seller Fee Agreements"
            description="Create negotiated seller fee proposals. A proposal remains pending until the seller accepts it through their private Seller Dashboard."
          />

          <div className="overview-grid" style={{ marginTop: 20 }}>
            {[
              ["TOTAL AGREEMENTS", feeAgreements.length],
              ["AWAITING SELLER", pendingAgreements.length],
              ["ACCEPTED", acceptedAgreements.length],
              ["OTHER STATUSES", feeAgreements.length - pendingAgreements.length - acceptedAgreements.length],
            ].map(([label, value]) => (
              <div className="stat-card" key={label}>
                <div className="stat-label">{label}</div>
                <div className="stat-value">{feeLoading ? "â€”" : value}</div>
              </div>
            ))}
          </div>

          <form className="fee-form" onSubmit={createFeeAgreement}>
            <h3>Create New Fee Proposal</h3>

            <div className="form-grid">
              <label className="form-field full">
                Seller User ID (UUID) *
                <input
                  required
                  value={feeSellerId}
                  onChange={(e) => setFeeSellerId(e.target.value)}
                  placeholder="Paste seller UUID from Supabase profiles table"
                  style={inputStyle}
                />
                <span className="form-hint">
                  Use the exact seller ID from the profiles table. This form does not guess or select sellers automatically.
                </span>
              </label>

              <label className="form-field">
                Asset Category *
                <input
                  required
                  value={feeCategory}
                  onChange={(e) => setFeeCategory(e.target.value)}
                  placeholder="Example: Supercars & Hypercars"
                  style={inputStyle}
                />
                <span className="form-hint">
                  Category must match the listing category exactly.
                </span>
              </label>

              <label className="form-field">
                Specific Listing ID (optional)
                <input
                  value={feeListingId}
                  onChange={(e) => setFeeListingId(e.target.value)}
                  placeholder="Leave blank for category-wide agreement"
                  style={inputStyle}
                />
                <span className="form-hint">
                  If entered, the API checks that this listing belongs to the seller.
                </span>
              </label>

              <label className="form-field">
                Fee Type *
                <select
                  value={feeType}
                  onChange={(e) =>
                    setFeeType(e.target.value as "percentage" | "fixed")
                  }
                  style={inputStyle}
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
              </label>

              <label className="form-field">
                Fee Value *
                <input
                  required
                  type="number"
                  min="0.01"
                  max={feeType === "percentage" ? 100 : undefined}
                  step="0.01"
                  value={feeValue}
                  onChange={(e) => setFeeValue(e.target.value)}
                  placeholder={feeType === "percentage" ? "Example: 2.5" : "Example: 500"}
                  style={inputStyle}
                />
              </label>

              {feeType === "fixed" && (
                <label className="form-field">
                  Fee Currency *
                  <select
                    value={feeCurrency}
                    onChange={(e) => setFeeCurrency(e.target.value)}
                    style={inputStyle}
                  >
                    {["USD", "INR", "EUR", "GBP", "AED", "CHF"].map((currency) => (
                      <option value={currency} key={currency}>{currency}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="form-field">
                Calculation Basis
                <input
                  readOnly
                  value="Asking Price"
                  style={{ ...inputStyle, color: gold, opacity: 0.9 }}
                />
                <span className="form-hint">
                  Current checkout commission logic applies accepted asking-price agreements.
                </span>
              </label>

              <label className="form-field">
                Expiry Date (optional)
                <input
                  type="date"
                  min={minimumFeeExpiryDate}
                  value={feeExpiry}
                  onChange={(e) => setFeeExpiry(e.target.value)}
                  style={inputStyle}
                />
              </label>

              <label className="form-field full">
                Agreement Terms *
                <textarea
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={5}
                  value={feeTerms}
                  onChange={(e) => setFeeTerms(e.target.value)}
                  placeholder="Write the negotiated seller fee, applicable conditions, payment basis and other agreed commercial terms..."
                  style={{ ...inputStyle, resize: "vertical", lineHeight: 1.7 }}
                />
                <span className="form-hint">
                  {feeTerms.length}/5000 characters. Minimum 10 characters.
                </span>
              </label>
            </div>

            <div style={{ marginTop: 20, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="submit"
                className="admin-button"
                disabled={feeBusy}
              >
                {feeBusy ? "Creating Proposal..." : "Send Agreement to Seller â†’"}
              </button>

              <button
                type="button"
                className="admin-button button-outline"
                disabled={feeBusy}
                onClick={() => {
                  setFeeSellerId("");
                  setFeeListingId("");
                  setFeeCategory("");
                  setFeeType("percentage");
                  setFeeValue("");
                  setFeeCurrency("USD");
                  setFeeTerms("");
                  setFeeExpiry("");
                  setFeeMessage("");
                }}
              >
                Clear Form
              </button>
            </div>

            {feeMessage && (
              <div
                className={`message ${feeMessageType}`}
                role="status"
                aria-live="polite"
              >
                {feeMessage}
              </div>
            )}

            <p className="form-hint" style={{ marginTop: 15 }}>
              Important: Creating a proposal does not activate the fee. It is saved as Pending and must be accepted by the seller first.
            </p>
          </form>

          {/* EXISTING AGREEMENTS */}
          <div style={{ marginTop: 35 }}>
            <div className="toolbar">
              <div>
                <p className="eyebrow">Agreement Records</p>
                <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 24, margin: 0 }}>
                  Existing Agreements
                </h3>
              </div>

              <div className="toolbar-actions">
                <select
                  className="admin-select"
                  aria-label="Filter fee agreements"
                  value={feeFilter}
                  onChange={(e) => setFeeFilter(e.target.value)}
                >
                  <option value="all">All agreements</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                </select>

                <button
                  type="button"
                  className="admin-button button-outline"
                  onClick={() => void loadFeeAgreements()}
                  disabled={feeLoading}
                >
                  {feeLoading ? "Loading..." : "â†» Refresh"}
                </button>
              </div>
            </div>

            {feeLoading ? (
              <div className="empty-state">Loading fee agreements...</div>
            ) : filteredAgreements.length === 0 ? (
              <div className="empty-state">
                <strong>No fee agreements found</strong>
                Create a proposal above. It will appear here after successful submission.
              </div>
            ) : (
              <div className="card-grid">
                {filteredAgreements.map((agreement) => (
                  <article className="record-card" key={agreement.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                      <span className="eyebrow" style={{ margin: 0 }}>
                        {agreement.category}
                      </span>
                      <StatusPill status={agreement.status} />
                    </div>

                    <div className="fee-amount">
                      {agreement.fee_type === "percentage"
                        ? `${agreement.fee_value}%`
                        : `${agreement.fee_currency || ""} ${agreement.fee_value}`}
                    </div>

                    <p style={{ color: muted }}>
                      {agreement.fee_type === "percentage"
                        ? "Negotiated percentage fee"
                        : "Negotiated fixed fee"}
                    </p>

                    <p className="record-meta">
                      Basis: {agreement.calculation_basis === "asking_price"
                        ? "Asking Price"
                        : "Completed Sale Price"}
                    </p>

                    <p className="record-meta" style={{ wordBreak: "break-all" }}>
                      Seller ID: {agreement.seller_id}
                    </p>

                    <p className="record-meta" style={{ wordBreak: "break-all" }}>
                      {agreement.listing_id
                        ? `Listing ID: ${agreement.listing_id}`
                        : "Category-wide agreement"}
                    </p>

                    {agreement.agreement_terms && (
                      <p style={{ color: "#d0c8b8", whiteSpace: "pre-wrap" }}>
                        {agreement.agreement_terms}
                      </p>
                    )}

                    <p className="record-meta">
                      Created: {formatDate(agreement.created_at)}
                    </p>

                    {agreement.accepted_at && (
                      <p className="record-meta">
                        Accepted: {formatDate(agreement.accepted_at)}
                      </p>
                    )}

                    {agreement.expires_at && (
                      <p className="record-meta">
                        Expires: {formatDate(agreement.expires_at)}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <footer className="footer">
          RAYSTRA Â· PRIVATE ADMINISTRATION Â· GLOBAL LUXURY MARKETPLACE
        </footer>
      </div>
    </main>
  );
}
