
"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Order = {
  id: string;
  order_number: string;
  asset_title: string;
  amount: number | string;
  currency: string;
  commission_amount: number | string;
  seller_amount: number | string;
  status: string;
  created_at: string;
  my_role: "buyer" | "seller";
  payment_mode?: string | null;
  deposit_percent?: number | string | null;
  amount_paid_now?: number | string | null;
  remaining_balance?: number | string | null;
  payment: {
    status: string;
    payment_method?: string;
  } | null;
  escrow: {
    status: string;
  } | null;
  payout: {
    status: string;
  } | null;
};

const GOLD = "#d5b574";

function money(value: number | string, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    return `${currency} ${Number(value).toLocaleString()}`;
  }
}

function pretty(value?: string | null) {
  return (value || "pending")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusColor(status?: string | null) {
  const value = (status || "").toLowerCase();

  if (["succeeded", "completed", "released", "approved"].includes(value)) {
    return "green";
  }

  if (["failed", "rejected", "cancelled", "disputed"].includes(value)) {
    return "red";
  }

  return "gold";
}

function Status({ value }: { value?: string | null }) {
  const color = statusColor(value);

  return (
    <span className={`status-pill ${color}`}>
      <span className="status-dot" />
      {pretty(value)}
    </span>
  );
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [role, setRole] = useState<"all" | "buyer" | "seller">("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const loadOrders = useCallback(async (manual = false) => {
    setError("");
    if (manual) setRefreshing(true);
    else setLoading(true);

    try {
      const { data, error: authError } = await supabase.auth.getSession();

      if (authError || !data.session?.access_token) {
        throw new Error("Please log in to view your private transactions.");
      }

      const response = await fetch("/api/my-orders", {
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
        },
        cache: "no-store",
      });

      const raw = await response.text();
      let result: { orders?: Order[]; error?: string };

      try {
        result = JSON.parse(raw);
      } catch {
        throw new Error(
          `Unexpected server response (HTTP ${response.status}). Please retry.`
        );
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to load transactions.");
      }

      setOrders(Array.isArray(result.orders) ? result.orders : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load transactions."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const visibleOrders = orders.filter((order) => {
    const matchesRole = role === "all" || order.my_role === role;
    const text = `${order.order_number} ${order.asset_title}`.toLowerCase();
    return matchesRole && text.includes(search.toLowerCase());
  });

  const purchases = orders.filter((o) => o.my_role === "buyer");
  const sales = orders.filter((o) => o.my_role === "seller");
  const totalValue = purchases.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const currency = purchases[0]?.currency || "USD";

  return (
    <main className="aur-orders">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@400;500;600&display=swap');

        .aur-orders {
          --gold: #d5b574;
          --gold-soft: #a88b50;
          --ink: #f5f0e5;
          --muted: #aaa79f;
          --line: rgba(213,181,116,.18);
          min-height: 100vh;
          background:
            radial-gradient(ellipse at 80% 0%, rgba(145,111,52,.13), transparent 38%),
            radial-gradient(ellipse at 0% 40%, rgba(213,181,116,.055), transparent 34%),
            #0c0c0b;
          color: var(--ink);
          padding: 34px clamp(16px, 4vw, 58px) 64px;
          font-family: 'DM Sans', sans-serif;
        }
        .aur-orders * { box-sizing: border-box; }
        .aur-shell { max-width: 1240px; margin: 0 auto; }
        .aur-topbar {
          display:flex; justify-content:space-between; align-items:center;
          gap:18px; padding-bottom:24px; border-bottom:1px solid var(--line);
        }
        .aur-brand { color:var(--gold); font-size:12px; font-weight:700;
          letter-spacing:.28em; }
        .aur-brand-sub { color:#88857e; font-size:10px; letter-spacing:.18em;
          margin-top:6px; text-transform:uppercase; }
        .aur-actions { display:flex; flex-wrap:wrap; gap:10px; }
        .aur-btn {
          border:1px solid var(--line); color:var(--ink); background:#151512;
          border-radius:3px; padding:11px 15px; cursor:pointer;
          font:500 12px 'DM Sans',sans-serif; text-decoration:none;
          transition:all .2s ease;
        }
        .aur-btn:hover { border-color:var(--gold); transform:translateY(-1px); }
        .aur-btn:disabled { opacity:.55; cursor:wait; }
        .aur-btn-gold { background:var(--gold); color:#17140e; border-color:var(--gold); }
        .aur-hero { padding:42px 0 30px; animation:aur-rise .55s ease both; }
        .aur-eyebrow { color:var(--gold); font-size:10px; letter-spacing:.25em;
          font-weight:700; text-transform:uppercase; }
        .aur-title { font:400 clamp(34px,5vw,58px)/1.12 'Playfair Display',serif;
          letter-spacing:-.035em; margin:13px 0 12px; }
        .aur-subtitle { color:var(--muted); font-size:13px; line-height:1.8;
          max-width:570px; }
        .aur-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr));
          gap:13px; margin:10px 0 32px; }
        .aur-stat {
          border:1px solid var(--line); border-radius:5px; padding:22px;
          background:linear-gradient(140deg,rgba(255,255,255,.045),rgba(255,255,255,.012));
          min-height:128px; animation:aur-rise .5s ease both;
          transition:border-color .25s,transform .25s;
        }
        .aur-stat:hover { border-color:rgba(213,181,116,.5); transform:translateY(-3px); }
        .aur-stat-label { color:var(--muted); font-size:11px; letter-spacing:.04em; }
        .aur-stat-value { font:400 clamp(23px,3vw,34px) 'Playfair Display',serif;
          margin-top:16px; overflow-wrap:anywhere; }
        .aur-stat-foot { color:var(--gold-soft); font-size:10px; margin-top:7px; }
        .aur-toolbar { display:flex; justify-content:space-between; align-items:center;
          gap:14px; flex-wrap:wrap; margin-bottom:17px; }
        .aur-tabs { display:flex; gap:6px; flex-wrap:wrap; }
        .aur-tab { border:1px solid var(--line); color:#c4c0b7; background:transparent;
          border-radius:3px; padding:11px 16px; font-size:12px; cursor:pointer;
          transition:all .2s; }
        .aur-tab.active { background:var(--gold); color:#17140e; border-color:var(--gold); }
        .aur-search { border:1px solid var(--line); background:#141412; color:var(--ink);
          padding:12px 14px; width:min(100%,270px); border-radius:3px;
          outline:none; font:12px 'DM Sans',sans-serif; }
        .aur-search:focus { border-color:var(--gold); }
        .aur-results { color:var(--muted); font-size:11px; margin:18px 0 12px; }
        .aur-list { display:grid; gap:13px; }
        .aur-order {
          border:1px solid var(--line); border-radius:5px; overflow:hidden;
          background:linear-gradient(120deg,rgba(255,255,255,.035),rgba(255,255,255,.012));
          animation:aur-rise .45s ease both;
          transition:border-color .25s;
        }
        .aur-order:hover { border-color:rgba(213,181,116,.42); }
        .aur-order-main { display:grid; grid-template-columns:minmax(0,1fr) auto;
          gap:20px; padding:23px 25px; align-items:center; }
        .aur-order-kicker { color:var(--gold); font-size:9px; font-weight:700;
          letter-spacing:.2em; text-transform:uppercase; }
        .aur-order-title { font:400 clamp(21px,3vw,29px)/1.3 'Playfair Display',serif;
          margin:9px 0; overflow-wrap:anywhere; }
        .aur-order-meta { display:flex; gap:13px; flex-wrap:wrap; color:var(--muted);
          font-size:10px; }
        .aur-order-right { text-align:right; }
        .aur-amount-label { color:var(--muted); font-size:10px; }
        .aur-amount { font:400 clamp(21px,3vw,28px) 'Playfair Display',serif;
          margin:7px 0 11px; }
        .status-pill { display:inline-flex; align-items:center; gap:7px;
          border:1px solid var(--line); padding:6px 9px; font-size:10px;
          border-radius:2px; white-space:normal; }
        .status-dot { width:6px; height:6px; border-radius:50%; background:var(--gold); }
        .status-pill.green { color:#a6d6ad; border-color:rgba(116,186,127,.25); }
        .status-pill.green .status-dot { background:#83c88d; }
        .status-pill.red { color:#efa4a0; border-color:rgba(220,103,98,.25); }
        .status-pill.red .status-dot { background:#e47d75; }
        .status-pill.gold { color:#e4c987; }
        .aur-order-bottom { border-top:1px solid var(--line); padding:14px 25px;
          display:flex; justify-content:space-between; gap:12px; align-items:center;
          background:rgba(0,0,0,.13); }
        .aur-bottom-left { display:flex; gap:20px; flex-wrap:wrap; align-items:center; }
        .aur-bottom-label { color:var(--muted); font-size:10px; margin-bottom:5px; }
        .aur-bottom-value { font-size:11px; }
        .aur-details { border-top:1px solid var(--line); padding:22px 25px;
          animation:aur-rise .25s ease both; }
        .aur-detail-heading { font:400 21px 'Playfair Display',serif; margin-bottom:18px; }
        .aur-detail-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr));
          gap:12px; }
        .aur-detail-box { padding:15px; border:1px solid var(--line); background:#11110f; }
        .aur-note { color:#99958b; font-size:10px; line-height:1.8; margin-top:18px; }
        .aur-empty { border:1px dashed rgba(213,181,116,.28); padding:50px 20px;
          text-align:center; border-radius:5px; }
        .aur-empty-icon { font-size:30px; color:var(--gold); }
        .aur-empty-title { font:400 27px 'Playfair Display',serif; margin:13px 0 8px; }
        .aur-empty-text { color:var(--muted); font-size:12px; line-height:1.8; }
        .aur-error { border:1px solid rgba(220,103,98,.3); background:rgba(120,30,30,.12);
          padding:17px; color:#efa4a0; font-size:12px; margin-bottom:18px; }
        .aur-skeleton { height:145px; border:1px solid var(--line); border-radius:5px;
          background:linear-gradient(100deg,#141412 20%,#222119 40%,#141412 60%);
          background-size:200% 100%; animation:aur-shimmer 1.4s infinite; }
        .aur-footer { text-align:center; border-top:1px solid var(--line); margin-top:36px;
          padding-top:22px; color:#716d63; font-size:9px; letter-spacing:.13em; }
        @keyframes aur-rise { from {opacity:0;transform:translateY(12px)}
          to {opacity:1;transform:translateY(0)} }
        @keyframes aur-shimmer { to {background-position:-200% 0} }
        @media(max-width:850px) { .aur-stats {grid-template-columns:repeat(2,minmax(0,1fr))}
          .aur-detail-grid {grid-template-columns:repeat(2,minmax(0,1fr))} }
        @media(max-width:560px) {
          .aur-orders {padding:22px 14px 40px}
          .aur-topbar {align-items:flex-start; flex-direction:column}
          .aur-hero {padding-top:30px}
          .aur-stat {padding:15px; min-height:108px}
          .aur-order-main {grid-template-columns:1fr; padding:19px}
          .aur-order-right {text-align:left}
          .aur-order-bottom {padding:14px 19px; align-items:flex-start; flex-direction:column}
          .aur-details {padding:19px}
          .aur-detail-grid {grid-template-columns:1fr}
          .aur-search {width:100%}
        }
        @media(prefers-reduced-motion:reduce) {
          .aur-orders *, .aur-orders *::before, .aur-orders *::after {
            animation-duration:.01ms!important; transition-duration:.01ms!important;
          }
        }
      `}</style>

      <div className="aur-shell">
        <header className="aur-topbar">
          <div>
            <div className="aur-brand">A U R E V A N T</div>
            <div className="aur-brand-sub">Private Acquisition Â· Member Portfolio</div>
          </div>

          <div className="aur-actions">
            <button
              className="aur-btn"
              disabled={refreshing || loading}
              onClick={() => void loadOrders(true)}
            >
              {refreshing ? "Refreshingâ€¦" : "â†» Refresh"}
            </button>
            <a className="aur-btn aur-btn-gold" href="/">
              â† Marketplace
            </a>
          </div>
        </header>

        <section className="aur-hero">
          <div className="aur-eyebrow">Your private transaction room</div>
          <h1 className="aur-title">Orders &amp; Transactions</h1>
          <p className="aur-subtitle">
            One private view for your acquisitions, sales and recorded
            transaction milestones. Every detail, organized in one place.
          </p>
        </section>

        <section className="aur-stats">
          <div className="aur-stat" style={{ animationDelay: "0ms" }}>
            <div className="aur-stat-label">Total Transactions</div>
            <div className="aur-stat-value">{loading ? "â€”" : orders.length}</div>
            <div className="aur-stat-foot">Your recorded activity</div>
          </div>
          <div className="aur-stat" style={{ animationDelay: "70ms" }}>
            <div className="aur-stat-label">Acquisitions</div>
            <div className="aur-stat-value">{loading ? "â€”" : purchases.length}</div>
            <div className="aur-stat-foot">Orders as buyer</div>
          </div>
          <div className="aur-stat" style={{ animationDelay: "140ms" }}>
            <div className="aur-stat-label">Sales</div>
            <div className="aur-stat-value">{loading ? "â€”" : sales.length}</div>
            <div className="aur-stat-foot">Orders as seller</div>
          </div>
          <div className="aur-stat" style={{ animationDelay: "210ms" }}>
            <div className="aur-stat-label">Acquisition Value</div>
            <div className="aur-stat-value" style={{ fontSize: "clamp(19px,2.4vw,29px)" }}>
              {loading ? "â€”" : money(totalValue, currency)}
            </div>
            <div className="aur-stat-foot">Recorded buyer order amounts</div>
          </div>
        </section>

        {error && (
          <div className="aur-error">
            <strong>Unable to load transactions.</strong>
            <div style={{ marginTop: 7 }}>{error}</div>
            <button className="aur-btn" style={{ marginTop: 13 }} onClick={() => void loadOrders(true)}>
              Try again
            </button>
          </div>
        )}

        <section>
          <div className="aur-toolbar">
            <div className="aur-tabs">
              {([
                ["all", "All activity"],
                ["buyer", "My acquisitions"],
                ["seller", "My sales"],
              ] as const).map(([value, title]) => (
                <button
                  key={value}
                  className={`aur-tab ${role === value ? "active" : ""}`}
                  onClick={() => setRole(value)}
                >
                  {title}
                </button>
              ))}
            </div>

            <input
              className="aur-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="âŒ•  Search asset or order number"
              aria-label="Search transactions"
            />
          </div>

          <div className="aur-results">
            {loading ? "Retrieving private recordsâ€¦" : `${visibleOrders.length} transaction${visibleOrders.length === 1 ? "" : "s"} found`}
          </div>

          {loading ? (
            <div className="aur-list">
              <div className="aur-skeleton" />
              <div className="aur-skeleton" />
            </div>
          ) : !error && visibleOrders.length === 0 ? (
            <div className="aur-empty">
              <div className="aur-empty-icon">â—‡</div>
              <h2 className="aur-empty-title">
                {orders.length === 0 ? "Your next chapter awaits" : "No matching transactions"}
              </h2>
              <p className="aur-empty-text">
                {orders.length === 0
                  ? "Your order records will appear here once orders exist for your account."
                  : "Try a different filter or search term."}
              </p>
              {orders.length === 0 && (
                <a className="aur-btn aur-btn-gold" style={{ display: "inline-block", marginTop: 20 }} href="/">
                  Discover exceptional assets
                </a>
              )}
            </div>
          ) : (
            <div className="aur-list">
              {visibleOrders.map((order, index) => {
                const isOpen = expanded === order.id;
                const isBookingDeposit = order.payment_mode === "booking_deposit";
                const depositPct = Number(order.deposit_percent || 100);
                const paidNow = order.amount_paid_now != null ? Number(order.amount_paid_now) : Number(order.amount);
                const remaining = order.remaining_balance != null ? Number(order.remaining_balance) : 0;

                return (
                  <article
                    className="aur-order"
                    key={order.id}
                    style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
                  >
                    <div className="aur-order-main">
                      <div>
                        <div className="aur-order-kicker">
                          {order.my_role === "buyer" ? "â—† Acquisition" : "â—† Private Sale"}{isBookingDeposit && (<span style={{ marginLeft: 10, border: "1px solid rgba(213,181,116,.5)", background: "rgba(213,181,116,.14)", color: "#f1dcb0", padding: "2px 8px", borderRadius: 20, fontSize: 9 }}>BOOKING DEPOSIT Â· {depositPct}%</span>)}
                        </div>
                        <h2 className="aur-order-title">{order.asset_title}</h2>
                        <div className="aur-order-meta">
                          <span>REF Â· {order.order_number}</span>
                          <span>
                            {new Date(order.created_at).toLocaleDateString(
                              undefined,
                              { day: "2-digit", month: "short", year: "numeric" }
                            )}
                          </span>
                          <span>{pretty(order.my_role)}</span>
                        </div>
                      </div>

                      <div className="aur-order-right">
                        <div className="aur-amount-label">{isBookingDeposit ? `Deposit (${depositPct}%) of ${money(order.amount, order.currency)}` : "Recorded order amount"}</div>
                        <div className="aur-amount">{isBookingDeposit ? money(paidNow, order.currency) : money(order.amount, order.currency)}</div>
                        <Status value={order.status} />
                      </div>
                    </div>

                    <div className="aur-order-bottom">
                      <div className="aur-bottom-left">
                        <div>
                          <div className="aur-bottom-label">Payment record</div>
                          <Status value={order.payment?.status} />
                        </div>
                        <div>
                          <div className="aur-bottom-label">Escrow record</div>
                          <Status value={order.escrow?.status} />
                        </div>
                        <div>
                          <div className="aur-bottom-label">Seller payout</div>
                          <Status value={order.payout?.status} />
                        </div>
                        {isBookingDeposit && remaining > 0 && (
                          <div>
                            <div className="aur-bottom-label">Balance to close</div>
                            <div className="aur-bottom-value" style={{ color: "#e4c987", fontWeight: 600 }}>
                              {money(remaining, order.currency)}
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        className="aur-btn"
                        onClick={() => setExpanded(isOpen ? null : order.id)}
                        aria-expanded={isOpen}
                      >
                        {isOpen ? "Hide details â†‘" : "View details â†’"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="aur-details">
                        <h3 className="aur-detail-heading">Transaction breakdown</h3>
                        <div className="aur-detail-grid">
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Order reference</div>
                            <div className="aur-bottom-value">{order.order_number}</div>
                          </div>
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Full asset price</div>
                            <div className="aur-bottom-value">{money(order.amount, order.currency)}</div>
                          </div>
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Payment structure</div>
                            <div className="aur-bottom-value">
                              {isBookingDeposit ? "Booking Deposit (" + depositPct + "%)" : "Full Payment (100%)"}
                            </div>
                          </div>
                          {isBookingDeposit && (
                            <>
                              <div className="aur-detail-box">
                                <div className="aur-bottom-label">Booking deposit recorded</div>
                                <div className="aur-bottom-value" style={{ color: "#e4c987" }}>
                                  {money(paidNow, order.currency)}
                                </div>
                              </div>
                              <div className="aur-detail-box">
                                <div className="aur-bottom-label">Remaining balance</div>
                                <div className="aur-bottom-value">{money(remaining, order.currency)}</div>
                              </div>
                            </>
                          )}
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Recorded RAYSTRA fee</div>
                            <div className="aur-bottom-value">{money(order.commission_amount, order.currency)}</div>
                          </div>
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Recorded seller amount</div>
                            <div className="aur-bottom-value">{money(order.seller_amount, order.currency)}</div>
                          </div>
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Payment method</div>
                            <div className="aur-bottom-value">{pretty(order.payment?.payment_method)}</div>
                          </div>
                          <div className="aur-detail-box">
                            <div className="aur-bottom-label">Transaction created</div>
                            <div className="aur-bottom-value">
                              {new Date(order.created_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <p className="aur-note">
                          These fields display saved database records only.
                          A payment status, escrow label or payout record does
                          not independently prove that money moved, regulated
                          escrow is active, or a seller was paid.
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="aur-footer">
          RAYSTRA Â· PRIVATE ACQUISITION Â· CONFIDENTIAL MEMBER VIEW
        </footer>
      </div>
    </main>
  );
}
