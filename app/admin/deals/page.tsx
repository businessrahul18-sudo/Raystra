
"use client";
import RaystraLogo from "@/components/RaystraLogo";
import "@/app/raystra-redesign.css";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import AuditPanel from "./AuditPanel";

type OperationalDealStatus =
  | "under_review"
  | "documents_pending"
  | "disputed"
  | "completed";

const OPERATIONAL_DEAL_STATUSES: {
  value: OperationalDealStatus;
  label: string;
}[] = [
  { value: "under_review", label: "Under Review" },
  { value: "documents_pending", label: "Documents Pending" },
  { value: "disputed", label: "Disputed" },
  { value: "completed", label: "Completed" },
];

type Deal = {
  id: string;
  order_number?: string | null;
  buyer_id?: string | null;
  seller_id?: string | null;
  listing_id?: string | null;
  asset_title?: string | null;
  amount?: number | string | null;
  currency?: string | null;
  commission_amount?: number | string | null;
  seller_amount?: number | string | null;
  status?: string | null;
  operational_status?: OperationalDealStatus | null;
  created_at?: string | null;
  buyer?: { display_name?: string | null; country?: string | null } | null;
  seller?: { display_name?: string | null; country?: string | null } | null;
  payments?: Array<{
    status?: string | null;
    payment_method?: string | null;
    provider?: string | null;
    amount?: number | string | null;
    currency?: string | null;
    provider_reference?: string | null;
  }>;
  escrows?: Array<{
    status?: string | null;
    amount?: number | string | null;
    currency?: string | null;
    locked_at?: string | null;
    released_at?: string | null;
  }>;
  payouts?: Array<{
    status?: string | null;
    amount?: number | string | null;
    payout_reference?: string | null;
  }>;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

function money(value: unknown, currency = "USD") {
  const amount = Number(value ?? 0);

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function dateText(value?: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString();
}

function label(value?: string | null) {
  return (value || "unknown").replaceAll("_", " ");
}

function statusColor(value?: string | null) {
  const status = (value || "").toLowerCase();

  if (
    status.includes("success") ||
    status.includes("approved") ||
    status.includes("completed") ||
    status.includes("released")
  ) {
    return "green";
  }

  if (
    status.includes("failed") ||
    status.includes("rejected") ||
    status.includes("cancelled")
  ) {
    return "red";
  }

  if (
    status.includes("pending") ||
    status.includes("locked") ||
    status.includes("processing")
  ) {
    return "gold";
  }

  return "muted";
}

function Status({ value }: { value?: string | null }) {
  const color = statusColor(value);

  return (
    <span className={`status status-${color}`}>
      {label(value)}
    </span>
  );
}

export default function AdminDealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [newDealStatus, setNewDealStatus] =
    useState<OperationalDealStatus>("under_review");

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        throw new Error(
          "Admin login session nahi mili. Apne admin account se login karke dobara try karo."
        );
      }

      const response = await fetch("/api/admin/deals", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
            result.message ||
            `Deals load nahi hue. HTTP ${response.status}`
        );
      }

      setDeals(Array.isArray(result.deals) ? result.deals : []);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Deals load karte waqt unexpected error aaya."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeals();
  }, [loadDeals]);

  const filteredDeals = useMemo(() => {
    const term = search.trim().toLowerCase();

    return deals.filter((deal) => {
      const paymentStatuses = (deal.payments || [])
        .map((payment) => payment.status || "")
        .join(" ");

      const escrowStatuses = (deal.escrows || [])
        .map((escrow) => escrow.status || "")
        .join(" ");

      const payoutStatuses = (deal.payouts || [])
        .map((payout) => payout.status || "")
        .join(" ");

      const matchesSearch =
        !term ||
        [
          deal.order_number,
          deal.asset_title,
          deal.id,
          deal.buyer?.display_name,
          deal.seller?.display_name,
          deal.currency,
          deal.status,
          paymentStatuses,
          escrowStatuses,
          payoutStatuses,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));

      const allStatuses = [
        deal.status,
        paymentStatuses,
        escrowStatuses,
        payoutStatuses,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesFilter =
        filter === "all" ||
        (filter === "pending" && allStatuses.includes("pending")) ||
        (filter === "payment" &&
          (deal.payments || []).length > 0) ||
        (filter === "escrow" &&
          (deal.escrows || []).length > 0) ||
        (filter === "payout" &&
          (deal.payouts || []).length > 0) ||
        (filter === "failed" &&
          /failed|rejected|cancelled/.test(allStatuses));

      return matchesSearch && matchesFilter;
    });
  }, [deals, search, filter]);

  const totalValue = filteredDeals.reduce(
    (sum, deal) => sum + Number(deal.amount || 0),
    0
  );

  const pendingCount = deals.filter((deal) =>
    [
      deal.status,
      ...(deal.payments || []).map((item) => item.status),
      ...(deal.escrows || []).map((item) => item.status),
      ...(deal.payouts || []).map((item) => item.status),
    ].some((value) => (value || "").toLowerCase().includes("pending"))
  ).length;

  const selectedDeal = filteredDeals.find(
    (deal) => deal.id === selected
  );
  useEffect(() => {
  if (selectedDeal) {
    setNewDealStatus(
      selectedDeal.operational_status ?? "under_review"
    );
    setStatusMessage("");
  }
}, [selectedDeal]);

async function updateDealStatus() {
  if (!selectedDeal || statusUpdating) return;

  setStatusUpdating(true);
  setStatusMessage("");

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Please login again as admin.");
    }

    const response = await fetch("/api/admin/deals/status", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        order_id: selectedDeal.id,
        status: newDealStatus,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Deal status update failed.");
    }

    setStatusMessage(
      result.warning ||
        `Operational status updated: ${
  result.old_status ?? selectedDeal.operational_status ?? "Unknown"
} → ${
  result.new_status ?? newDealStatus
}`
    );

    // Reload the registry after a successful update.
    window.location.reload();
  } catch (error) {
    setStatusMessage(
      error instanceof Error
        ? error.message
        : "Something went wrong while updating the deal."
    );
  } finally {
    setStatusUpdating(false);
  }
}


  return (
    <main className="deals-page">
      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #080808;
          color: #f5f1e8;
          font-family: Arial, Helvetica, sans-serif;
        }

        .deals-page {
          min-height: 100vh;
          padding: 34px;
          background:
            radial-gradient(
              ellipse at top right,
              rgba(183, 145, 61, 0.09),
              transparent 38%
            ),
            #080808;
        }

        .deals-wrap {
          max-width: 1500px;
          margin: auto;
        }

        .deals-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
          margin-bottom: 32px;
        }

        .eyebrow {
          color: #c6a45e;
          font-size: 11px;
          letter-spacing: 4px;
          text-transform: uppercase;
        }

        .deals-title {
          margin: 10px 0;
          font-family: Georgia, serif;
          font-size: clamp(32px, 5vw, 48px);
          font-weight: 400;
          letter-spacing: -1px;
        }

        .deals-subtitle {
          color: #918d84;
          font-size: 14px;
          line-height: 1.7;
        }

        .gold-button {
          border: 1px solid #b99a55;
          background: #c3a365;
          color: #111;
          border-radius: 4px;
          padding: 12px 18px;
          cursor: pointer;
          font-weight: 700;
        }

        .gold-button:disabled {
          opacity: 0.5;
          cursor: wait;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .stat-card,
        .panel {
          border: 1px solid #292720;
          background: rgba(18, 18, 16, 0.92);
          border-radius: 8px;
        }

        .stat-card {
          padding: 22px;
          min-width: 0;
        }

        .stat-label {
          color: #99948a;
          font-size: 12px;
          margin-bottom: 14px;
        }

        .stat-value {
          color: #d4b46e;
          font-family: Georgia, serif;
          font-size: clamp(22px, 3vw, 32px);
          overflow-wrap: anywhere;
        }

        .panel {
          padding: 22px;
          margin-bottom: 22px;
        }

        .panel-heading {
          font-family: Georgia, serif;
          font-size: 23px;
          margin: 0 0 18px;
          font-weight: 400;
        }

        .filters {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .control {
          background: #0c0c0b;
          color: #f5f1e8;
          border: 1px solid #39362d;
          border-radius: 4px;
          padding: 12px;
          min-width: 180px;
          outline: none;
        }

        .control:focus {
          border-color: #c6a45e;
        }

        .table-wrap {
          overflow-x: auto;
        }

        .deals-table {
          border-collapse: collapse;
          width: 100%;
          min-width: 950px;
          text-align: left;
        }

        .deals-table th {
          color: #b3aa96;
          font-size: 11px;
          letter-spacing: 1px;
          text-transform: uppercase;
          padding: 15px 12px;
          border-bottom: 1px solid #343127;
        }

        .deals-table td {
          padding: 16px 12px;
          border-bottom: 1px solid #24231f;
          font-size: 13px;
          vertical-align: top;
        }

        .asset-name {
          font-weight: 700;
          margin-bottom: 6px;
          color: #f2e7cd;
        }

        .muted-text {
          color: #8f8a80;
          font-size: 12px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .status {
          display: inline-block;
          border-radius: 3px;
          padding: 5px 8px;
          font-size: 11px;
          text-transform: capitalize;
          white-space: nowrap;
        }

        .status-green {
          background: #123426;
          color: #8ee0b0;
        }

        .status-red {
          background: #401e1c;
          color: #ffaaa1;
        }

        .status-gold {
          background: #3d3017;
          color: #e8c979;
        }

        .status-muted {
          background: #292824;
          color: #c3beb3;
        }

        .view-button {
          border: 1px solid #6e5c35;
          color: #dfc47f;
          background: transparent;
          padding: 8px 12px;
          border-radius: 4px;
          cursor: pointer;
        }

        .notice {
          padding: 15px;
          border: 1px solid #54472c;
          background: #19150d;
          color: #e5ca86;
          border-radius: 5px;
          line-height: 1.7;
          margin-bottom: 18px;
          overflow-wrap: anywhere;
        }

        .error {
          border-color: #713b36;
          background: #211110;
          color: #ffb6ae;
        }

        .empty {
          text-align: center;
          padding: 45px 12px;
          color: #a7a094;
        }

        .details-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .detail-box {
          border: 1px solid #302d25;
          border-radius: 5px;
          padding: 16px;
          min-width: 0;
        }

        .detail-box h3 {
          color: #d4b46e;
          font-size: 13px;
          margin: 0 0 12px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .detail-line {
          font-size: 13px;
          line-height: 1.9;
          overflow-wrap: anywhere;
        }

        .footer-note {
          color: #777269;
          font-size: 12px;
          line-height: 1.8;
          margin-top: 18px;
        }

        @media (max-width: 850px) {
          .deals-page {
            padding: 18px 12px;
          }

          .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .panel {
            padding: 15px;
          }

          .details-grid {
            grid-template-columns: 1fr;
          }

          .control {
            width: 100%;
          }
        }
      `}</style>

      <div className="deals-wrap">
        <header className="deals-top">
          <div>
            <a href="/admin" className="rs-logo-wrap" style={{ marginBottom: 14, display: "inline-flex" }}><RaystraLogo size={34} subtitle="DEAL OPERATIONS" /></a>
            <div className="eyebrow">RAYSTRA &middot; PRIVATE ADMINISTRATION</div>
            <h1 className="deals-title">Central Deal Management</h1>
            <div className="deals-subtitle">
              One place to review orders, payment records, escrow records
              and seller payouts.
              <br />
              {lastUpdated
                ? `Last refreshed at ${lastUpdated}`
                : "Live database records load after admin authentication."}
            </div>
          </div>

          <button
            className="gold-button"
            onClick={() => void loadDeals()}
            disabled={loading}
          >
            {loading ? "Loading..." : "↻ Refresh Deals"}
          </button>
        </header>

        {error && (
          <div className="notice error">
            <strong>Dashboard message</strong>
            <br />
            {error}
          </div>
        )}

        <div className="notice">
          <strong>Read-only admin view.</strong> This dashboard does not
          approve deals, move money, release escrow or initiate payouts.
          A database status is not proof of a real-world payment.
        </div>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Deals Loaded</div>
            <div className="stat-value">
              {loading ? "—" : deals.length}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Pending Status Records</div>
            <div className="stat-value">
              {loading ? "—" : pendingCount}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Matching Deals</div>
            <div className="stat-value">
              {loading ? "—" : filteredDeals.length}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              Matching Deal Value · Mixed Currencies
            </div>
            <div className="stat-value">
              {loading ? "—" : totalValue.toLocaleString("en-US")}
            </div>
          </div>
        </section>

        <section className="panel">
          <h2 className="panel-heading">Deal Registry</h2>

          <div className="filters">
            <input
              className="control"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order, asset, buyer, seller..."
              aria-label="Search deals"
            />

            <select
              className="control"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Filter deals"
            >
              <option value="all">All deals</option>
              <option value="pending">Pending records</option>
              <option value="payment">Deals with payment records</option>
              <option value="escrow">Deals with escrow records</option>
              <option value="payout">Deals with payout records</option>
              <option value="failed">Failed / rejected / cancelled</option>
            </select>
          </div>

          <div className="muted-text" style={{ marginBottom: 14 }}>
            Showing {filteredDeals.length} of {deals.length} loaded deals.
            The API currently loads up to 200 orders.
          </div>

          {loading ? (
            <div className="empty">Loading deal records...</div>
          ) : filteredDeals.length === 0 ? (
            <div className="empty">
              No matching deals found. Try another filter or refresh.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="deals-table">
                <thead>
                  <tr>
                    <th>Deal / Asset</th>
                    <th>Buyer</th>
                    <th>Seller</th>
                    <th>Deal Value</th>
                    <th>Order Status</th>
                    <th>Payment</th>
                    <th>Escrow</th>
                    <th>Payout</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDeals.map((deal) => (
                    <tr key={deal.id}>
                      <td>
                        <div className="asset-name">
                          {deal.asset_title || "Untitled asset"}
                        </div>
                        <div className="muted-text">
                          {deal.order_number || deal.id}
                        </div>
                        <div className="muted-text">
                          {dateText(deal.created_at)}
                        </div>
                      </td>

                      <td>
                        {deal.buyer?.display_name || "Buyer"}
                        <div className="muted-text">
                          {deal.buyer?.country || "Country not set"}
                        </div>
                      </td>

                      <td>
                        {deal.seller?.display_name || "Seller"}
                        <div className="muted-text">
                          {deal.seller?.country || "Country not set"}
                        </div>
                      </td>

                      <td>
                        {money(deal.amount, deal.currency || "USD")}
                        <div className="muted-text">
                          Seller: {money(deal.seller_amount, deal.currency || "USD")}
                        </div>
                      </td>

                      <td>
                        <Status value={deal.status} />
                      </td>

                      <td>
                        {deal.payments?.length ? (
                          deal.payments.map((item, index) => (
                            <div key={`${deal.id}-pay-${index}`}>
                              <Status value={item.status} />
                            </div>
                          ))
                        ) : (
                          <span className="muted-text">No record</span>
                        )}
                      </td>

                      <td>
                        {deal.escrows?.length ? (
                          deal.escrows.map((item, index) => (
                            <div key={`${deal.id}-escrow-${index}`}>
                              <Status value={item.status} />
                            </div>
                          ))
                        ) : (
                          <span className="muted-text">No record</span>
                        )}
                      </td>

                      <td>
                        {deal.payouts?.length ? (
                          deal.payouts.map((item, index) => (
                            <div key={`${deal.id}-payout-${index}`}>
                              <Status value={item.status} />
                            </div>
                          ))
                        ) : (
                          <span className="muted-text">No record</span>
                        )}
                      </td>

                      <td>
                        <button
                          className="view-button"
                          onClick={() =>
                            setSelected(
                              selected === deal.id ? null : deal.id
                            )
                          }
                        >
                          {selected === deal.id ? "Close" : "Inspect"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selectedDeal && (
  <>
          <section className="panel">
            <h2 className="panel-heading">Deal Inspection</h2>

            <div className="muted-text" style={{ marginBottom: 18 }}>
              Order ID: {selectedDeal.id}
            </div>

            <div className="details-grid">
              <div className="detail-box">
                <h3>Order Information</h3>
                <div className="detail-line">
                  Asset: {selectedDeal.asset_title || "Not available"}
                </div>
                <div className="detail-line">
                  Order: {selectedDeal.order_number || "Not available"}
                </div>
                <div className="detail-line">
                  Listing ID: {selectedDeal.listing_id || "Not available"}
                </div>
                <div className="detail-line">
                  Created: {dateText(selectedDeal.created_at)}
                </div>
                
<div className="detail-line">
  Order Status: <Status value={selectedDeal.status} />
</div>

<div className="detail-line">
  Operational Status:{" "}
  <Status
    value={
      selectedDeal.operational_status ?? "under_review"
    }
  />
</div>
<div style={{ marginTop: 16 }}>
  <label
    htmlFor="deal-status-select"
    style={{
      display: "block",
      marginBottom: 8,
      fontWeight: 600,
    }}
  >
    Update Operational Status
  </label>

  <select
    id="deal-status-select"
    value={newDealStatus}
    onChange={(event) =>
      setNewDealStatus(
        event.target.value as OperationalDealStatus
      )
    }
    disabled={statusUpdating}
    style={{
      width: "100%",
      padding: 12,
      borderRadius: 8,
      marginBottom: 12,
    }}
  >
    {OPERATIONAL_DEAL_STATUSES.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>

  <button
    type="button"
    onClick={updateDealStatus}
    disabled={statusUpdating}
    style={{
      padding: "10px 16px",
      borderRadius: 8,
      cursor: statusUpdating ? "wait" : "pointer",
    }}
  >
    {statusUpdating ? "Updating..." : "Update Status"}
  </button>

  {statusMessage && (
    <p
      role="status"
      style={{ marginTop: 12, overflowWrap: "anywhere" }}
    >
      {statusMessage}
    </p>
  )}
</div>

              </div>

              <div className="detail-box">
                <h3>Financial Breakdown</h3>
                <div className="detail-line">
                  Deal amount: {money(selectedDeal.amount, selectedDeal.currency || "USD")}
                </div>
                <div className="detail-line">
                  Commission: {money(selectedDeal.commission_amount, selectedDeal.currency || "USD")}
                </div>
                <div className="detail-line">
                  Seller amount: {money(selectedDeal.seller_amount, selectedDeal.currency || "USD")}
                </div>
                <div className="detail-line">
                  Currency: {selectedDeal.currency || "Not available"}
                </div>
              </div>

              <div className="detail-box">
                <h3>Payment Records</h3>
                {selectedDeal.payments?.length ? (
                  selectedDeal.payments.map((item, index) => (
                    <div
                      key={`detail-payment-${index}`}
                      className="detail-line"
                      style={{ marginBottom: 12 }}
                    >
                      <Status value={item.status} />
                      <br />
                      Amount: {money(item.amount, item.currency || selectedDeal.currency || "USD")}
                      <br />
                      Method: {item.payment_method || "Not available"}
                      <br />
                      Provider: {item.provider || "Not available"}
                      <br />
                      Reference: {item.provider_reference || "Not available"}
                    </div>
                  ))
                ) : (
                  <div className="muted-text">No payment records found.</div>
                )}
              </div>

              <div className="detail-box">
                <h3>Escrow Records</h3>
                {selectedDeal.escrows?.length ? (
                  selectedDeal.escrows.map((item, index) => (
                    <div
                      key={`detail-escrow-${index}`}
                      className="detail-line"
                      style={{ marginBottom: 12 }}
                    >
                      <Status value={item.status} />
                      <br />
                      Amount: {money(item.amount, item.currency || selectedDeal.currency || "USD")}
                      <br />
                      Locked at: {dateText(item.locked_at)}
                      <br />
                      Released at: {dateText(item.released_at)}
                    </div>
                  ))
                ) : (
                  <div className="muted-text">No escrow records found.</div>
                )}
              </div>

              <div className="detail-box">
                <h3>Seller Payout Records</h3>
                {selectedDeal.payouts?.length ? (
                  selectedDeal.payouts.map((item, index) => (
                    <div
                      key={`detail-payout-${index}`}
                      className="detail-line"
                      style={{ marginBottom: 12 }}
                    >
                      <Status value={item.status} />
                      <br />
                      Amount: {money(item.amount, selectedDeal.currency || "USD")}
                      <br />
                      Reference: {item.payout_reference || "Not available"}
                    </div>
                  ))
                ) : (
                  <div className="muted-text">No payout records found.</div>
                )}
              </div>

              <div className="detail-box">
                <h3>Participants</h3>
                <div className="detail-line">
                  Buyer: {selectedDeal.buyer?.display_name || "Not available"}
                </div>
                <div className="detail-line">
                  Buyer ID: {selectedDeal.buyer_id || "Not available"}
                </div>
                <div className="detail-line">
                  Seller: {selectedDeal.seller?.display_name || "Not available"}
                </div>
                <div className="detail-line">
                  Seller ID: {selectedDeal.seller_id || "Not available"}
                </div>
              </div>
            </div>
          </section>
          
<AuditPanel orderId={selectedDeal.id} />
  </>
)}

        <div className="footer-note">
          RAYSTRA Internal Operations · Read-only view · No payment,
          escrow release or payout action is performed from this screen.
          <br />
          Amount totals above can include different currencies and must
          not be interpreted as a single-currency financial total.
        </div>
      </div>
    </main>
  );
}
