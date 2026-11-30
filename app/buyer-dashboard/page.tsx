"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { BUYER_MEMBERSHIP_TIERS } from "@/lib/raystra-commerce/plans";

type Membership = {
  id?: string;
  plan_name?: string;
  plan_code?: string;
  status?: string;
  amount?: number | string;
  currency?: string;
  billing_interval?: string;
  starts_at?: string | null;
  ends_at?: string | null;
};

type Offer = {
  id: string;
  title?: string;
  description?: string;
  discount_type?: string;
  discount_value?: number | string;
  currency?: string;
  listing_id?: string;
  starts_at?: string | null;
  ends_at?: string | null;
  eligible_plan_codes?: string[];
  status?: string;
};

type Order = {
  id: string;
  status?: string;
  payment_status?: string;
  total_amount?: number | string;
  amount?: number | string;
  currency?: string;
  created_at?: string;
  listing?: { title?: string; image_urls?: string[] };
  listing_title?: string;
  title?: string;
};

type DashboardData = {
  membership?: Membership | null;
  benefits?: string[];
  purchase_perks?: string[];
  offers?: Offer[];
  offer_count?: number;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

const defaultBenefits: Record<string, string[]> = {
  private: [
    "Browse the RAYSTRA luxury marketplace",
    "Save your favourite assets",
    "Send standard purchase enquiries",
  ],
  signature: [
    "Priority concierge assistance",
    "Access to exclusive luxury collections",
    "Private asset alerts",
    "Access to seller-approved member offers",
    "Priority access to selected assets",
  ],
  obsidian: [
    "High-priority private sourcing assistance",
    "Dedicated relationship assistance",
    "Access to private opportunities",
    "Exclusive seller-approved offers",
    "Priority access to selected acquisitions",
  ],
  founders_circle: [
    "Bespoke private client assistance",
    "Priority private introductions",
    "Exclusive member privileges",
    "Bespoke member offers",
    "Private viewing assistance",
  ],
};

function formatDate(value?: string | null) {
  if (!value) return "Not specified";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not specified";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function money(value: number | string | undefined, currency = "INR") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "â€”";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-IN")}`;
  }
}

function titleCase(value?: string) {
  if (!value) return "Private";
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getPlanCode(membership?: Membership | null) {
  const raw = `${membership?.plan_code ?? ""} ${membership?.plan_name ?? ""}`
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (raw.includes("founder")) return "founders_circle";
  if (raw.includes("obsidian")) return "obsidian";
  if (raw.includes("signature")) return "signature";
  return "private";
}

function getOfferDiscount(offer: Offer) {
  const value = Number(offer.discount_value);
  if (!Number.isFinite(value)) return "Member offer";

  return offer.discount_type === "percentage"
    ? `${value}% privilege`
    : `${money(value, offer.currency)} privilege`;
}

export default function BuyerDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("Valued Member");
  const [userEmail, setUserEmail] = useState("");
  const [membership, setMembership] = useState<Membership | null>(null);
  const [benefits, setBenefits] = useState<string[]>([]);
  const [purchasePerks, setPurchasePerks] = useState<string[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
const [currentTime, setCurrentTime] = useState<number | null>(null);

useEffect(() => {
  setCurrentTime(Date.now());
}, []);
  const planCode = getPlanCode(membership);
  const planName = membership?.plan_name || "Private";
  const membershipStatus = membership?.status || "free";
  const isActiveMember = membershipStatus.toLowerCase() === "active";

  const loadDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        window.location.href = `/login?redirectTo=${encodeURIComponent(
          "/buyer-dashboard"
        )}`;
        return;
      }

      setUserEmail(session.user.email || "");
      setUserName(
        session.user.user_metadata?.display_name ||
          session.user.user_metadata?.full_name ||
          session.user.email?.split("@")[0] ||
          "Valued Member"
      );

      const headers = {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      };

      const [membershipResponse, ordersResponse] = await Promise.allSettled([
        fetch("/api/membership/buyer", {
          method: "GET",
          headers,
          cache: "no-store",
        }),
        fetch("/api/my-orders", {
          method: "GET",
          headers,
          cache: "no-store",
        }),
      ]);

      if (membershipResponse.status === "fulfilled") {
        const response = membershipResponse.value;

        if (response.ok) {
          const data = (await response.json()) as DashboardData;

          setMembership(data.membership ?? null);
          setBenefits(
            Array.isArray(data.benefits) ? data.benefits : []
          );
          setPurchasePerks(
            Array.isArray(data.purchase_perks) ? data.purchase_perks : []
          );
          setOffers(Array.isArray(data.offers) ? data.offers : []);
        } else {
          setError("Membership information is temporarily unavailable.");
        }
      } else {
        setError("Could not load membership information.");
      }

      if (ordersResponse.status === "fulfilled") {
        const response = ordersResponse.value;

        if (response.ok) {
          const data = await response.json();
          const orderList = Array.isArray(data)
            ? data
            : Array.isArray(data.orders)
              ? data.orders
              : [];

          setOrders(orderList);
        }
      }

      try {
        const saved = localStorage.getItem("raystra-watchlist-v1");
        if (saved) {
          const parsed = JSON.parse(saved);
          setWatchlistCount(Array.isArray(parsed) ? parsed.length : 0);
        } else {
          setWatchlistCount(0);
        }
      } catch {
        setWatchlistCount(0);
      }
    } catch (err) {
      console.error("Buyer dashboard error:", err);
      setError("Something went wrong while loading your dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();

    const handleWatchlistUpdate = () => {
      try {
        const saved = localStorage.getItem("raystra-watchlist-v1");
        const parsed = saved ? JSON.parse(saved) : [];
        setWatchlistCount(Array.isArray(parsed) ? parsed.length : 0);
      } catch {
        setWatchlistCount(0);
      }
    };

    window.addEventListener("storage", handleWatchlistUpdate);

    return () => {
      window.removeEventListener("storage", handleWatchlistUpdate);
    };
  }, [loadDashboard]);

  const visibleBenefits = useMemo(() => {
    return benefits.length > 0 ? benefits : defaultBenefits[planCode];
  }, [benefits, planCode]);

  const activeOffers = useMemo(() => {
  if (currentTime === null) return [];

  const now = currentTime;

  return offers.filter((offer) => {
      if (offer.status !== "active") return false;

      if (offer.starts_at && new Date(offer.starts_at).getTime() > now) {
        return false;
      }

      if (offer.ends_at && new Date(offer.ends_at).getTime() < now) {
        return false;
      }

      if (
        Array.isArray(offer.eligible_plan_codes) &&
        offer.eligible_plan_codes.length > 0 &&
        !offer.eligible_plan_codes.includes(planCode)
      ) {
        return false;
      }

      return true;
    });
  }, [offers, planCode, currentTime]);

  const completedOrders = orders.filter(
    (order) => order.status?.toLowerCase() === "completed"
  ).length;

  const displayOrders = orders.slice(0, 4);

  const navigation = [
    { id: "overview", label: "Overview", icon: "â—ˆ" },
    { id: "membership", label: "My Membership", icon: "âœ§" },
    { id: "orders", label: "My Acquisitions", icon: "â–¤" },
    { id: "offers", label: "Private Offers", icon: "â—‡" },
  ];

  if (loading) {
    return (
      <main className="buyer-shell loading-shell">
        <div className="loading-logo">RAYSTRA</div>
        <div className="loading-orbit" />
        <p>Preparing your private experience...</p>
        <div className="loading-line" />
        <style jsx>{styles}</style>
      </main>
    );
  }

  return (
    <main className="buyer-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <Link href="/marketplace" className="brand">
          RAYSTRA<span>Â®</span>
          <small>THE PRIVATE MARKETPLACE</small>
        </Link>

        <div className="topbar-right">
          <span className="private-label">
            <span className="status-dot" /> PRIVATE CLIENT ACCESS
          </span>

          <Link href="/marketplace" className="top-link">
            Explore Marketplace
          </Link>

          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen((value) => !value)}
            aria-label="Toggle navigation"
          >
            â˜°
          </button>
        </div>
      </header>

      <div className="dashboard-layout">
        <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
          <div className="profile-mini">
            <div className="avatar">
              {userName.slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-info">
              <strong>{userName}</strong>
              <span>{userEmail || "RAYSTRA Client"}</span>
            </div>
          </div>

          <div className="side-label">YOUR PRIVATE SPACE</div>

          <nav className="side-nav">
            {navigation.map((item) => (
              <button
                key={item.id}
                className={`nav-item ${
                  activeTab === item.id ? "nav-active" : ""
                }`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
                {item.id === "offers" && activeOffers.length > 0 && (
                  <span className="nav-count">{activeOffers.length}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <div className="concierge-card">
              <div className="concierge-icon">âœ¦</div>
              <strong>Personal Concierge</strong>
              <p>Need assistance with an exceptional acquisition?</p>
              <Link href="/marketplace" className="concierge-link">
                Explore assets <span>â†—</span>
              </Link>
            </div>

            <Link href="/marketplace" className="side-footer-link">
              â† Back to Marketplace
            </Link>
          </div>
        </aside>

        <section className="main-content">
          <div className="mobile-greeting">
            <span>YOUR RAYSTRA ACCOUNT</span>
            <strong>Hello, {userName}</strong>
          </div>

          {error && (
            <div className="notice">
              <span>{error}</span>
              <button onClick={() => void loadDashboard(true)}>
                Retry
              </button>
            </div>
          )}

          {activeTab === "overview" && (
            <>
              <section className="welcome-section reveal">
                <div>
                  <div className="eyebrow">
                    <span className="eyebrow-line" />
                    YOUR PRIVATE CLIENT SPACE
                  </div>
                  <h1>
                    Welcome back,
                    <br />
                    <em>{userName}</em>
                  </h1>
                  <p>
                    Exceptional assets. Exclusive opportunities.
                    <br className="desktop-break" />
                    Your world of extraordinary acquisitions begins here.
                  </p>
                </div>

                <div className="welcome-date">
                  <span>MEMBERSHIP</span>
                  <strong>{titleCase(planName)}</strong>
                  <small>
                    {isActiveMember ? "ACTIVE MEMBER" : "STANDARD ACCESS"}
                  </small>
                </div>
              </section>

              <section className="membership-hero reveal delay-one">
                <div className="membership-decoration">A</div>
                <div className="membership-content">
                  <div className="membership-topline">
                    <span className="gold-kicker">RAYSTRA PRIVILEGE</span>
                    <span className="membership-status">
                      <span className="status-dot" />
                      {titleCase(membershipStatus)}
                    </span>
                  </div>

                  <div className="membership-title-row">
                    <div>
                      <h2>{titleCase(planName)}</h2>
                      <p>
                        {isActiveMember
                          ? "Your membership privileges are ready."
                          : "Discover a more personal way to acquire exceptional assets."}
                      </p>
                    </div>
                    <div className="membership-emblem">âœ§</div>
                  </div>

                  <div className="membership-bottom">
                    <div>
                      <span>MEMBER SINCE</span>
                      <strong>{formatDate(membership?.starts_at)}</strong>
                    </div>
                    <div>
                      <span>VALID UNTIL</span>
                      <strong>
                        {membership?.ends_at
                          ? formatDate(membership.ends_at)
                          : isActiveMember
                            ? "No expiry set"
                            : "Not activated"}
                      </strong>
                    </div>
                    <button
                      className="membership-action"
                      onClick={() => setActiveTab("membership")}
                    >
                      Explore privileges <span>â†—</span>
                    </button>
                  </div>
                </div>
              </section>

              <section className="stats-grid reveal delay-two">
                <StatCard
                  icon="â—‡"
                  label="SAVED ASSETS"
                  value={watchlistCount.toString()}
                  description="Your personal shortlist"
                />
                <StatCard
                  icon="â–¤"
                  label="ACQUISITIONS"
                  value={orders.length.toString()}
                  description="Your order history"
                />
                <StatCard
                  icon="âœ§"
                  label="COMPLETED"
                  value={completedOrders.toString()}
                  description="Completed orders"
                />
                <StatCard
                  icon="â™¢"
                  label="PRIVATE OFFERS"
                  value={activeOffers.length.toString()}
                  description="Eligible active offers"
                />
              </section>

              <section className="content-section reveal delay-three">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">CURATED FOR YOU</div>
                    <h2>Your membership privileges</h2>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => setActiveTab("membership")}
                  >
                    View all <span>â†—</span>
                  </button>
                </div>

                <div className="benefit-grid">
                  {visibleBenefits.slice(0, 4).map((benefit, index) => (
                    <div className="benefit-card" key={`${benefit}-${index}`}>
                      <div className="benefit-icon">
                        {["âœ§", "â—‡", "â™¢", "âœ¦"][index % 4]}
                      </div>
                      <div>
                        <strong>{benefit}</strong>
                        <span>Membership privilege</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="content-section reveal delay-four">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">YOUR JOURNEY</div>
                    <h2>Recent acquisitions</h2>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => setActiveTab("orders")}
                  >
                    View all <span>â†—</span>
                  </button>
                </div>

                {displayOrders.length > 0 ? (
                  <div className="orders-list">
                    {displayOrders.map((order) => (
                      <div className="order-row" key={order.id}>
                        <div className="order-symbol">A</div>
                        <div className="order-details">
                          <strong>
                            {order.listing?.title ||
                              order.listing_title ||
                              order.title ||
                              "RAYSTRA acquisition"}
                          </strong>
                          <span>
                            Order #{order.id.slice(0, 8)} Â·{" "}
                            {formatDate(order.created_at)}
                          </span>
                        </div>
                        <div className="order-right">
                          <strong>
                            {money(
                              order.total_amount ?? order.amount,
                              order.currency || "INR"
                            )}
                          </strong>
                          <span className="order-status">
                            {titleCase(
                              order.status || order.payment_status || "Pending"
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="â—‡"
                    title="Your next extraordinary acquisition awaits"
                    description="Explore exceptional assets and begin building your private collection."
                    action="Explore marketplace"
                    href="/marketplace"
                  />
                )}
              </section>

              <section className="discovery-banner reveal">
                <div>
                  <div className="eyebrow">THE EXTRAORDINARY AWAITS</div>
                  <h2>Discover something exceptional.</h2>
                  <p>
                    Explore rare assets and opportunities curated for
                    discerning buyers.
                  </p>
                </div>
                <Link href="/marketplace" className="gold-button">
                  Explore marketplace <span>â†—</span>
                </Link>
              </section>
            </>
          )}

          {activeTab === "membership" && (
            <section className="tab-page reveal">
              <div className="eyebrow">A MORE PERSONAL EXPERIENCE</div>
              <h1>My <em>Membership</em></h1>
              <p className="tab-intro">
                Your RAYSTRA membership brings exceptional opportunities
                closer, with privileges designed around your acquisitions.
              </p>

              <div className="membership-detail-card">
                <div className="gold-kicker">YOUR CURRENT MEMBERSHIP</div>
                <h2>{titleCase(planName)}</h2>
                <div className="membership-detail-meta">
                  <span>
                    Status: <strong>{titleCase(membershipStatus)}</strong>
                  </span>
                  <span>
                    Valid until:{" "}
                    <strong>
                      {formatDate(membership?.ends_at)}
                    </strong>
                  </span>
                </div>
                {membership?.amount !== undefined && (
                  <p className="membership-price">
                    {money(membership.amount, membership.currency || "INR")}
                    <span> / {membership.billing_interval || "membership"}</span>
                  </p>
                )}
                <p className="small-note">
                  Membership activation is subject to RAYSTRA verification.
                  Online membership payments are not enabled yet.
                </p>
              </div>

              <div className="section-heading membership-heading">
                <div>
                  <div className="eyebrow">YOUR ACCESS</div>
                  <h2>Included privileges</h2>
                </div>
              </div>

              <div className="full-benefit-list">
                {visibleBenefits.map((benefit, index) => (
                  <div className="full-benefit" key={`${benefit}-${index}`}>
                    <span className="check-mark">âœ¦</span>
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>

              {purchasePerks.length > 0 && (
                <>
                  <div className="section-heading membership-heading">
                    <div>
                      <div className="eyebrow">ACQUISITION PRIVILEGES</div>
                      <h2>Additional purchase perks</h2>
                    </div>
                  </div>
                  <div className="full-benefit-list">
                    {purchasePerks.map((perk, index) => (
                      <div className="full-benefit" key={`${perk}-${index}`}>
                        <span className="check-mark">âœ§</span>
                        <span>{perk}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="section-heading membership-heading">
                <div>
                  <div className="eyebrow">RAYSTRA ECOSYSTEM TIERS</div>
                  <h2>Compare buyer memberships &amp; booking privileges</h2>
                </div>
              </div>

              <div className="offers-grid" style={{ marginBottom: 24 }}>
                {BUYER_MEMBERSHIP_TIERS.map((tier) => {
                  const isCurrent = tier.code === planCode;
                  return (
                    <article
                      key={tier.code}
                      className="offer-card"
                      style={{
                        borderColor: isCurrent ? "rgba(231,210,160,.85)" : undefined,
                        background: isCurrent
                          ? "linear-gradient(145deg,rgba(200,169,106,.16),rgba(20,19,15,.95))"
                          : undefined,
                      }}
                    >
                      <div className="offer-top">
                        <span className="gold-kicker">{isCurrent ? "CURRENT TIER" : tier.badge}</span>
                        <span className="offer-symbol">{isCurrent ? "âœ¦" : "âœ§"}</span>
                      </div>
                      <div className="offer-discount" style={{ fontSize: 22, margin: "14px 0 6px" }}>
                        {tier.name}
                      </div>
                      <p style={{ minHeight: "auto", color: "#d9c496", marginBottom: 10 }}>
                        {tier.priceLabel} Â· {tier.depositRule}
                      </p>
                      <ul style={{ margin: "0 0 12px", paddingLeft: 16, color: "#b6b1a4", fontSize: 11, lineHeight: 1.7 }}>
                        {tier.highlights.map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                      <div className="offer-validity" style={{ marginTop: 10 }}>
                        <span>KEY ADVANTAGE</span>
                        <strong>{tier.commissionOrRoyalty}</strong>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="membership-help">
                <div>
                  <strong>Interested in a higher membership?</strong>
                  <p>
                    Contact RAYSTRA to learn about available membership
                    options and eligibility.
                  </p>
                </div>
                <Link href="/marketplace" className="gold-button">
                  Explore RAYSTRA <span>â†—</span>
                </Link>
              </div>
            </section>
          )}

          {activeTab === "orders" && (
            <section className="tab-page reveal">
              <div className="eyebrow">YOUR ACQUISITION HISTORY</div>
              <h1>My <em>Acquisitions</em></h1>
              <p className="tab-intro">
                Keep track of your RAYSTRA orders and acquisition journey.
              </p>

              {orders.length > 0 ? (
                <div className="orders-list full-orders-list">
                  {orders.map((order) => (
                    <div className="order-row" key={order.id}>
                      <div className="order-symbol">A</div>
                      <div className="order-details">
                        <strong>
                          {order.listing?.title ||
                            order.listing_title ||
                            order.title ||
                            "RAYSTRA acquisition"}
                        </strong>
                        <span>
                          Order #{order.id.slice(0, 8)} Â·{" "}
                          {formatDate(order.created_at)}
                        </span>
                      </div>
                      <div className="order-right">
                        <strong>
                          {money(
                            order.total_amount ?? order.amount,
                            order.currency || "INR"
                          )}
                        </strong>
                        <span className="order-status">
                          {titleCase(
                            order.status || order.payment_status || "Pending"
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="â–¤"
                  title="No acquisitions yet"
                  description="Your order history will appear here once you make an acquisition."
                  action="Explore marketplace"
                  href="/marketplace"
                />
              )}
            </section>
          )}

          {activeTab === "offers" && (
            <section className="tab-page reveal">
              <div className="eyebrow">EXCLUSIVE OPPORTUNITIES</div>
              <h1>Private <em>Offers</em></h1>
              <p className="tab-intro">
                Seller-approved privileges available to eligible RAYSTRA
                members. Offers are subject to their individual terms.
              </p>

              {activeOffers.length > 0 ? (
                <div className="offers-grid">
                  {activeOffers.map((offer) => (
                    <article className="offer-card" key={offer.id}>
                      <div className="offer-top">
                        <span className="gold-kicker">MEMBER PRIVILEGE</span>
                        <span className="offer-symbol">âœ§</span>
                      </div>
                      <div className="offer-discount">
                        {getOfferDiscount(offer)}
                      </div>
                      <h3>{offer.title || "Exclusive member offer"}</h3>
                      <p>
                        {offer.description ||
                          "A seller-approved offer for eligible RAYSTRA members."}
                      </p>
                      <div className="offer-validity">
                        <span>VALID UNTIL</span>
                        <strong>{formatDate(offer.ends_at)}</strong>
                      </div>
                      {offer.listing_id ? (
                        <Link
                          href={`/marketplace?listing_id=${encodeURIComponent(
                            offer.listing_id
                          )}`}
                          className="gold-button offer-button"
                        >
                          View asset <span>â†—</span>
                        </Link>
                      ) : (
                        <Link
                          href="/marketplace"
                          className="gold-button offer-button"
                        >
                          Explore assets <span>â†—</span>
                        </Link>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="âœ§"
                  title="Your next private opportunity is being curated"
                  description="When a seller-approved offer becomes available for your active membership, it will appear here."
                  action="Explore marketplace"
                  href="/marketplace"
                />
              )}

              <p className="offer-disclaimer">
                Offers are created and approved by individual sellers.
                Availability, eligibility, redemption limits and final terms
                are subject to seller approval and platform verification.
              </p>
            </section>
          )}

          <footer className="dashboard-footer">
            <span>Â© {new Date().getFullYear()} RAYSTRA</span>
            <span>THE WORLD OF EXCEPTIONAL ASSETS</span>
            <Link href="/marketplace">Return to marketplace â†—</Link>
          </footer>
        </section>
      </div>

      <button
        className="refresh-button"
        onClick={() => void loadDashboard(true)}
        disabled={refreshing}
        aria-label="Refresh dashboard"
        title="Refresh dashboard"
      >
        {refreshing ? "â€¦" : "â†»"}
      </button>

      <style jsx>{styles}</style>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
  href,
}: {
  icon: string;
  title: string;
  description: string;
  action: string;
  href: string;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      <Link href={href} className="gold-button">
        {action} <span>â†—</span>
      </Link>
    </div>
  );
}

const styles = `
  :global(*) { box-sizing: border-box; }

  .buyer-shell {
    --gold: #c8a96a;
    --gold-light: #e7d2a0;
    --bg: #090909;
    --panel: #11110f;
    --muted: #929087;
    min-height: 100vh;
    color: #f3f0e8;
    background: var(--bg);
    font-family: Arial, Helvetica, sans-serif;
    position: relative;
    overflow: hidden;
  }

  .ambient {
    position: fixed;
    width: 440px;
    height: 440px;
    border-radius: 50%;
    filter: blur(110px);
    opacity: .075;
    pointer-events: none;
    z-index: 0;
  }
  .ambient-one { background: #c8a96a; top: 10%; right: -240px; }
  .ambient-two { background: #8c6a36; bottom: 0; left: -280px; }

  .topbar {
    height: 78px;
    padding: 0 4.5%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(255,255,255,.08);
    position: relative;
    z-index: 5;
    background: rgba(9,9,9,.86);
    backdrop-filter: blur(18px);
  }

  .brand {
    font-family: Georgia, serif;
    font-size: 23px;
    letter-spacing: 5px;
    color: var(--gold-light);
    text-decoration: none;
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }
  .brand > span { display: none; }
  .brand small {
    font: 8px Arial, sans-serif;
    letter-spacing: 2.5px;
    color: #8f8a7d;
    margin-top: 6px;
  }

  .topbar-right { display: flex; align-items: center; gap: 28px; }
  .private-label {
    color: #aaa69b;
    font-size: 9px;
    letter-spacing: 1.7px;
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    display: inline-block;
    background: #8eaa76;
    box-shadow: 0 0 10px rgba(142,170,118,.7);
  }
  .top-link {
    color: var(--gold-light);
    font-size: 12px;
    text-decoration: none;
    border-bottom: 1px solid rgba(200,169,106,.4);
    padding-bottom: 5px;
    transition: .25s;
  }
  .top-link:hover { color: white; border-color: white; }
  .mobile-menu-button { display: none; }

  .dashboard-layout {
    max-width: 1600px;
    min-height: calc(100vh - 78px);
    margin: auto;
    display: grid;
    grid-template-columns: 248px minmax(0, 1fr);
    position: relative;
    z-index: 1;
  }

  .sidebar {
    padding: 32px 20px 24px;
    border-right: 1px solid rgba(255,255,255,.07);
    display: flex;
    flex-direction: column;
    min-height: calc(100vh - 78px);
    background: rgba(12,12,11,.55);
  }
  .profile-mini { display: flex; align-items: center; gap: 12px; padding: 0 8px 30px; }
  .avatar {
    width: 39px; height: 39px; border-radius: 50%;
    display: grid; place-items: center;
    color: var(--gold-light); border: 1px solid rgba(200,169,106,.55);
    background: linear-gradient(135deg,#282116,#111);
    font-family: Georgia,serif; font-size: 17px;
  }
  .profile-info { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .profile-info strong { font-size: 12px; font-weight: 500; }
  .profile-info span { font-size: 9px; color: #77756d; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
  .side-label, .eyebrow {
    color: #8f8b80; font-size: 9px; letter-spacing: 2px;
  }
  .side-label { padding: 0 10px 14px; }
  .side-nav { display: flex; flex-direction: column; gap: 6px; }
  .nav-item {
    min-height: 43px; width: 100%; border: 1px solid transparent;
    border-radius: 7px; background: transparent; color: #a7a49b;
    display: flex; align-items: center; gap: 12px; padding: 0 12px;
    text-align: left; font-size: 11px; cursor: pointer; transition: .25s;
  }
  .nav-item:hover { color: white; background: rgba(255,255,255,.035); }
  .nav-active {
    color: var(--gold-light); border-color: rgba(200,169,106,.17);
    background: linear-gradient(90deg,rgba(200,169,106,.12),rgba(200,169,106,.025));
  }
  .nav-icon { width: 17px; text-align: center; font-size: 17px; color: var(--gold); }
  .nav-count {
    margin-left: auto; font-size: 9px; color: #111;
    background: var(--gold); border-radius: 20px; padding: 3px 7px;
  }
  .sidebar-bottom { margin-top: auto; }
  .concierge-card {
    padding: 17px 15px; margin-top: 35px;
    border: 1px solid rgba(200,169,106,.19);
    border-radius: 8px; background: linear-gradient(145deg,rgba(200,169,106,.09),rgba(255,255,255,.012));
  }
  .concierge-icon { color: var(--gold); font-size: 20px; margin-bottom: 12px; }
  .concierge-card strong { font: 16px Georgia,serif; color: #eee4cf; }
  .concierge-card p { color: #8d8a80; font-size: 10px; line-height: 1.7; margin: 9px 0 14px; }
  .concierge-link, .side-footer-link {
    color: var(--gold-light); font-size: 10px; text-decoration: none;
  }
  .concierge-link span { margin-left: 5px; }
  .side-footer-link { display: block; color: #77756d; margin: 22px 7px 0; }

  .main-content { min-width: 0; padding: 45px clamp(22px,4.2vw,66px) 25px; }
  .welcome-section {
    display: flex; align-items: flex-end; justify-content: space-between;
    gap: 25px; margin-bottom: 30px;
  }
  .eyebrow { display: flex; align-items: center; gap: 10px; }
  .eyebrow-line { height: 1px; width: 24px; background: var(--gold); }
  h1, h2, h3, p { margin-top: 0; }
  .welcome-section h1, .tab-page h1 {
    font: 400 clamp(34px,4vw,52px)/1.13 Georgia,serif;
    letter-spacing: -1.5px; margin: 18px 0 12px;
  }
  .welcome-section h1 em, .tab-page h1 em { color: var(--gold-light); font-weight: 400; }
  .welcome-section p, .tab-intro {
    color: #96938a; font-size: 12px; line-height: 1.9; margin-bottom: 0;
  }
  .welcome-date {
    border-left: 1px solid rgba(200,169,106,.35);
    padding: 4px 0 4px 18px; display: flex; flex-direction: column; gap: 7px;
    min-width: 145px;
  }
  .welcome-date span, .welcome-date small { color: #77746a; font-size: 8px; letter-spacing: 1.6px; }
  .welcome-date strong { font: 19px Georgia,serif; color: var(--gold-light); }
  .welcome-date small { color: #92a67b; }

  .membership-hero {
    position: relative; overflow: hidden; min-height: 222px;
    border: 1px solid rgba(200,169,106,.38); border-radius: 10px;
    background:
      radial-gradient(ellipse at 90% 0%,rgba(200,169,106,.17),transparent 45%),
      linear-gradient(115deg,#1b1914,#11110f 62%,#19160f);
    padding: 25px 30px 21px; margin-bottom: 19px;
    box-shadow: 0 18px 55px rgba(0,0,0,.2);
  }
  .membership-decoration {
    position: absolute; right: 7%; top: -70px;
    font: 300 280px Georgia,serif; color: rgba(200,169,106,.045);
    pointer-events: none; transform: rotate(-12deg);
  }
  .membership-content { position: relative; z-index: 1; }
  .membership-topline, .membership-bottom, .membership-title-row {
    display: flex; justify-content: space-between; align-items: center; gap: 20px;
  }
  .gold-kicker { color: var(--gold); font-size: 8px; letter-spacing: 2px; }
  .membership-status {
    color: #b4b09f; font-size: 9px; letter-spacing: 1px;
    display: flex; align-items: center; gap: 8px;
  }
  .membership-title-row { margin: 20px 0 24px; }
  .membership-title-row h2 {
    font: 400 clamp(28px,3vw,39px) Georgia,serif;
    color: #f0e5ce; margin: 0 0 7px;
  }
  .membership-title-row p { color: #969084; font-size: 11px; margin: 0; }
  .membership-emblem {
    width: 54px; height: 54px; display: grid; place-items: center;
    border: 1px solid rgba(200,169,106,.45); border-radius: 50%;
    color: var(--gold-light); font-size: 27px;
    box-shadow: 0 0 30px rgba(200,169,106,.08);
  }
  .membership-bottom {
    border-top: 1px solid rgba(255,255,255,.09); padding-top: 17px;
    justify-content: flex-start;
  }
  .membership-bottom > div { display: flex; flex-direction: column; gap: 6px; min-width: 125px; }
  .membership-bottom > div span { font-size: 8px; color: #77746a; letter-spacing: 1.4px; }
  .membership-bottom > div strong { font-size: 10px; color: #d0c8b8; font-weight: 400; }
  .membership-action {
    margin-left: auto; border: 1px solid rgba(200,169,106,.45);
    background: transparent; color: var(--gold-light); border-radius: 4px;
    padding: 11px 15px; font-size: 10px; cursor: pointer; transition: .25s;
  }
  .membership-action:hover { background: var(--gold); color: #111; }
  .membership-action span { margin-left: 10px; }

  .stats-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 12px; }
  .stat-card {
    border: 1px solid rgba(255,255,255,.075); border-radius: 8px;
    padding: 17px 17px 15px; background: rgba(255,255,255,.018);
    transition: transform .25s,border-color .25s,background .25s;
  }
  .stat-card:hover { transform: translateY(-4px); border-color: rgba(200,169,106,.35); background: rgba(200,169,106,.045); }
  .stat-top { display: flex; justify-content: space-between; align-items: center; }
  .stat-top > span:first-child { color: #89867d; font-size: 8px; letter-spacing: 1.3px; }
  .stat-icon { color: var(--gold); font-size: 18px; }
  .stat-card > strong { display: block; font: 31px Georgia,serif; color: #eee5d5; margin: 12px 0 5px; }
  .stat-card small { color: #77746c; font-size: 9px; }

  .content-section { margin-top: 39px; }
  .section-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 15px; margin-bottom: 17px; }
  .section-heading h2 { font: 400 23px Georgia,serif; color: #e8e2d6; margin: 8px 0 0; }
  .text-action { color: var(--gold-light); border: 0; background: none; font-size: 10px; cursor: pointer; padding: 7px 0; }
  .text-action span { margin-left: 6px; }
  .benefit-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; }
  .benefit-card {
    display: flex; gap: 13px; align-items: center; padding: 16px;
    border: 1px solid rgba(255,255,255,.07); border-radius: 7px;
    background: rgba(255,255,255,.018); transition: .25s;
  }
  .benefit-card:hover { border-color: rgba(200,169,106,.32); transform: translateX(3px); }
  .benefit-icon { width: 34px; height: 34px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; color: var(--gold); background: rgba(200,169,106,.09); font-size: 17px; }
  .benefit-card strong { display: block; color: #d9d4c9; font-size: 10px; font-weight: 500; line-height: 1.5; }
  .benefit-card span { display: block; color: #77746c; font-size: 8px; margin-top: 5px; }

  .orders-list { border: 1px solid rgba(255,255,255,.075); border-radius: 8px; overflow: hidden; }
  .order-row { display: flex; align-items: center; gap: 14px; padding: 15px 17px; border-bottom: 1px solid rgba(255,255,255,.065); transition: background .2s; }
  .order-row:last-child { border-bottom: 0; }
  .order-row:hover { background: rgba(200,169,106,.035); }
  .order-symbol { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid rgba(200,169,106,.27); color: var(--gold); font: 17px Georgia,serif; border-radius: 5px; }
  .order-details { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 6px; }
  .order-details strong { font-size: 11px; color: #e0dbd0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
  .order-details span { font-size: 9px; color: #77746d; }
  .order-right { text-align: right; display: flex; flex-direction: column; gap: 6px; }
  .order-right strong { font-size: 11px; color: #d8c49a; font-weight: 500; }
  .order-status { font-size: 9px; color: #9aab80; }

  .discovery-banner {
    margin-top: 38px; padding: 27px 28px; border: 1px solid rgba(200,169,106,.2);
    border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 20px;
    background: linear-gradient(105deg,rgba(200,169,106,.09),rgba(255,255,255,.015));
  }
  .discovery-banner h2 { font: 400 24px Georgia,serif; margin: 10px 0 7px; color: #eee5d5; }
  .discovery-banner p { color: #8d897e; font-size: 10px; margin: 0; line-height: 1.7; }
  .gold-button {
    min-height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 15px;
    padding: 0 17px; background: linear-gradient(110deg,#d9bf86,#b99453);
    border: 1px solid #d4b878; border-radius: 4px; color: #17130c;
    font-size: 10px; font-weight: 600; text-decoration: none; cursor: pointer;
    transition: transform .25s,box-shadow .25s,filter .25s; white-space: nowrap;
  }
  .gold-button:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(200,169,106,.18); filter: brightness(1.08); }

  .tab-page { max-width: 1000px; min-height: 70vh; }
  .tab-page h1 { margin-bottom: 10px; }
  .tab-intro { max-width: 620px; margin-bottom: 32px; }
  .membership-detail-card {
    padding: 27px; border: 1px solid rgba(200,169,106,.35); border-radius: 9px;
    background: radial-gradient(ellipse at 90% 0%,rgba(200,169,106,.12),transparent 50%),#14130f;
  }
  .membership-detail-card h2 { font: 400 35px Georgia,serif; color: var(--gold-light); margin: 14px 0; }
  .membership-detail-meta { display: flex; flex-wrap: wrap; gap: 25px; color: #89857a; font-size: 10px; }
  .membership-detail-meta strong { color: #d9d2c4; font-weight: 500; }
  .membership-price { font: 25px Georgia,serif; color: #e8d7b3; margin: 22px 0 8px; }
  .membership-price span { color: #8c887d; font: 10px Arial,sans-serif; }
  .small-note { color: #888478; font-size: 9px; line-height: 1.7; margin: 16px 0 0; }
  .membership-heading { margin-top: 35px; }
  .full-benefit-list { border: 1px solid rgba(255,255,255,.07); border-radius: 8px; overflow: hidden; }
  .full-benefit { display: flex; align-items: center; gap: 13px; padding: 16px 18px; border-bottom: 1px solid rgba(255,255,255,.06); color: #c8c3b8; font-size: 11px; }
  .full-benefit:last-child { border-bottom: 0; }
  .check-mark { color: var(--gold); font-size: 14px; }
  .membership-help { margin-top: 30px; padding: 22px; border: 1px solid rgba(200,169,106,.2); border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 20px; background: rgba(200,169,106,.045); }
  .membership-help strong { color: #e6dece; font: 17px Georgia,serif; }
  .membership-help p { color: #888478; font-size: 10px; margin: 7px 0 0; line-height: 1.6; }

  .empty-state { min-height: 245px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 30px 18px; border: 1px dashed rgba(200,169,106,.22); border-radius: 8px; background: rgba(255,255,255,.012); }
  .empty-icon { color: var(--gold); font: 35px Georgia,serif; margin-bottom: 12px; }
  .empty-state h3 { font: 400 20px Georgia,serif; color: #e6dece; margin-bottom: 8px; }
  .empty-state p { max-width: 420px; color: #888478; font-size: 10px; line-height: 1.8; margin-bottom: 17px; }

  .offers-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 15px; }
  .offer-card { padding: 22px; border: 1px solid rgba(200,169,106,.25); border-radius: 8px; background: linear-gradient(145deg,rgba(200,169,106,.07),rgba(255,255,255,.012)); transition: .25s; }
  .offer-card:hover { transform: translateY(-4px); border-color: rgba(200,169,106,.55); }
  .offer-top { display: flex; align-items: center; justify-content: space-between; }
  .offer-symbol { color: var(--gold); font-size: 22px; }
  .offer-discount { color: var(--gold-light); font: 24px Georgia,serif; margin: 20px 0 12px; }
  .offer-card h3 { font: 19px Georgia,serif; color: #e8e0d1; margin-bottom: 8px; }
  .offer-card p { min-height: 35px; color: #898579; font-size: 10px; line-height: 1.7; }
  .offer-validity { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid rgba(255,255,255,.07); padding-top: 13px; margin-top: 15px; }
  .offer-validity span { color: #77746b; font-size: 8px; letter-spacing: 1px; }
  .offer-validity strong { color: #d5cbb7; font-size: 10px; font-weight: 400; }
  .offer-button { margin-top: 17px; }
  .offer-disclaimer { color: #77746b; font-size: 9px; line-height: 1.7; margin-top: 22px; }

  .full-orders-list { margin-top: 25px; }
  .dashboard-footer {
    margin-top: 55px; padding-top: 17px; border-top: 1px solid rgba(255,255,255,.07);
    display: flex; justify-content: space-between; gap: 15px; color: #66645d;
    font-size: 8px; letter-spacing: 1.2px;
  }
  .dashboard-footer a { color: #a99a78; text-decoration: none; }
  .refresh-button {
    position: fixed; right: 22px; bottom: 22px; z-index: 8;
    width: 39px; height: 39px; border: 1px solid rgba(200,169,106,.4);
    border-radius: 50%; color: var(--gold-light); background: #17150f;
    font-size: 20px; cursor: pointer; box-shadow: 0 5px 22px #0008; transition: .2s;
  }
  .refresh-button:hover { transform: rotate(35deg); background: #282116; }
  .refresh-button:disabled { opacity: .5; cursor: wait; }

  .notice { display: flex; justify-content: space-between; gap: 15px; padding: 12px 15px; border: 1px solid rgba(200,169,106,.25); border-radius: 6px; color: #c9b98f; font-size: 10px; margin-bottom: 22px; }
  .notice button { background: none; color: var(--gold-light); border: 0; cursor: pointer; }
  .mobile-greeting { display: none; }

  .reveal { animation: riseIn .65s both ease-out; }
  .delay-one { animation-delay: .08s; }
  .delay-two { animation-delay: .16s; }
  .delay-three { animation-delay: .22s; }
  .delay-four { animation-delay: .28s; }
  @keyframes riseIn { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }

  .loading-shell { display: flex; min-height: 100vh; flex-direction: column; justify-content: center; align-items: center; gap: 20px; color: #9d9788; font-size: 11px; letter-spacing: 1px; }
  .loading-logo { color: var(--gold-light); font: 25px Georgia,serif; letter-spacing: 6px; }
  .loading-orbit { width: 45px; height: 45px; border: 1px solid rgba(200,169,106,.2); border-top-color: var(--gold); border-radius: 50%; animation: spin 1s linear infinite; }
  .loading-line { width: 130px; height: 2px; background: linear-gradient(90deg,transparent,var(--gold),transparent); animation: pulse 1.4s infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity: .2; transform: scaleX(.7); } 50% { opacity: 1; transform: scaleX(1); } }

  @media (max-width: 1050px) {
    .dashboard-layout { grid-template-columns: 215px minmax(0,1fr); }
    .main-content { padding-left: 28px; padding-right: 28px; }
    .stats-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  }

  @media (max-width: 720px) {
    .topbar { height: 68px; padding: 0 18px; }
    .brand { font-size: 19px; }
    .brand small { font-size: 7px; }
    .private-label, .top-link { display: none; }
    .mobile-menu-button { display: block; border: 1px solid rgba(200,169,106,.3); color: var(--gold-light); background: transparent; border-radius: 5px; width: 38px; height: 35px; font-size: 18px; }
    .dashboard-layout { display: block; min-height: calc(100vh - 68px); }
    .sidebar {
      display: none; position: absolute; top: 0; left: 0; z-index: 6;
      width: min(290px,85vw); min-height: calc(100vh - 68px);
      background: #10100e; box-shadow: 20px 0 60px #0009;
    }
    .sidebar.sidebar-open { display: flex; animation: slideIn .25s ease-out; }
    @keyframes slideIn { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: translateX(0); } }
    .main-content { padding: 24px 17px 22px; }
    .mobile-greeting { display: flex; flex-direction: column; gap: 6px; margin-bottom: 25px; }
    .mobile-greeting span { color: #8c887c; font-size: 8px; letter-spacing: 1.7px; }
    .mobile-greeting strong { font: 21px Georgia,serif; color: var(--gold-light); }
    .welcome-section { align-items: flex-start; flex-direction: column; gap: 20px; margin-bottom: 22px; }
    .welcome-section h1, .tab-page h1 { font-size: 36px; }
    .welcome-date { min-width: 0; }
    .membership-hero { padding: 20px 17px; }
    .membership-title-row { margin: 20px 0; }
    .membership-emblem { width: 43px; height: 43px; flex-shrink: 0; }
    .membership-bottom { flex-wrap: wrap; gap: 15px; }
    .membership-bottom > div { min-width: calc(50% - 10px); }
    .membership-action { margin-left: 0; width: 100%; }
    .stats-grid { gap: 9px; }
    .stat-card { padding: 13px; }
    .stat-card > strong { font-size: 27px; }
    .stat-top > span:first-child { font-size: 7px; }
    .benefit-grid, .offers-grid { grid-template-columns: 1fr; }
    .section-heading h2 { font-size: 20px; }
    .discovery-banner, .membership-help { align-items: flex-start; flex-direction: column; padding: 21px 17px; }
    .discovery-banner h2 { font-size: 21px; }
    .dashboard-footer { flex-wrap: wrap; line-height: 1.7; }
    .order-row { padding: 13px 10px; gap: 9px; }
    .order-symbol { width: 32px; height: 32px; }
    .order-details strong { font-size: 10px; }
    .order-details span { font-size: 8px; }
    .order-right strong { font-size: 9px; }
    .order-status { font-size: 8px; }
    .membership-detail-card { padding: 20px 16px; }
    .membership-detail-meta { gap: 12px; flex-direction: column; }
    .full-benefit { padding: 14px; font-size: 10px; }
    .tab-intro { font-size: 11px; }
    .desktop-break { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
  }
`;