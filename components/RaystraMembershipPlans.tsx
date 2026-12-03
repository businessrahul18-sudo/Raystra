"use client";

import React, { useState } from "react";
import { Check, Crown, Sparkles, X } from "lucide-react";
import { BUYER_MEMBERSHIP_TIERS, type MembershipTierSpec } from "@/lib/raystra-commerce/plans";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function ensureRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function RaystraMembershipPlans() {
  const [open, setOpen] = useState(false);
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");

  async function handleCheckout(tier: MembershipTierSpec) {
    if (tier.inrAmount <= 0) {
      setStatusMsg("Free Core is active.");
      return;
    }
    setLoadingCode(tier.code);
    setStatusMsg("");
    try {
      const res = await fetch("/api/payments/razorpay/membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: tier.code }),
      });
      const data = await res.json();
      if (!res.ok || !data?.order?.id) {
        throw new Error(data?.error || "Unable to start payment.");
      }
      const loaded = await ensureRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Secure checkout failed to load. Please try again.");
      }
      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.amount_paise,
        currency: data.currency || "INR",
        name: "RAYSTRA",
        description: `${tier.name} (${tier.priceLabel})`,
        order_id: data.order.id,
        theme: { color: "#d7b873" },
        handler: (resp: { razorpay_payment_id?: string }) => {
          setStatusMsg(`${tier.name} active · ${resp.razorpay_payment_id || "Confirmed"}`);
        },
      });
      rzp.open();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Payment initiation failed.");
    } finally {
      setLoadingCode(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "7px 14px",
          borderRadius: 999,
          border: "1px solid rgba(223, 194, 123, 0.42)",
          background: "rgba(223, 194, 123, 0.12)",
          color: "#f0d99a",
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 0.4,
          cursor: "pointer",
        }}
      >
        <Crown size={13} color="#dfc27b" />
        <span>Upgrade</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upgrade RAYSTRA"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(5, 6, 10, 0.82)",
            backdropFilter: "blur(10px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            overflowY: "auto",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 960,
              background: "#0d0f16",
              border: "1px solid rgba(223, 194, 123, 0.32)",
              borderRadius: 18,
              padding: 22,
              display: "grid",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 11, letterSpacing: 2, color: "#dfc27b", fontWeight: 700 }}>RAYSTRA MEMBERSHIP</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#f6f1e3", marginTop: 2 }}>Upgrade your plan</div>
              </div>
              <button
                type="button"
                aria-label="Close upgrade modal"
                onClick={() => setOpen(false)}
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.14)",
                  color: "#f6f1e3",
                  borderRadius: 999,
                  width: 34,
                  height: 34,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(205px, 1fr))",
                gap: 12,
              }}
            >
              {BUYER_MEMBERSHIP_TIERS.map((tier) => {
                const isPaid = tier.inrAmount > 0;
                return (
                  <div
                    key={tier.code}
                    style={{
                      background: isPaid ? "rgba(215, 184, 115, 0.06)" : "rgba(255, 255, 255, 0.025)",
                      border: isPaid ? "1px solid rgba(223, 194, 123, 0.36)" : "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: 14,
                      padding: 16,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 10, letterSpacing: 1.6, fontWeight: 700, color: "#dfc27b" }}>{tier.badge}</span>
                        {isPaid ? <Crown size={14} color="#dfc27b" /> : <Sparkles size={14} color="#9fb3c8" />}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: "#f6f1e3", marginTop: 6 }}>{tier.name}</div>
                      <div style={{ fontSize: 21, fontWeight: 800, color: "#dfc27b", marginTop: 2 }}>{tier.priceLabel}</div>
                      <ul style={{ listStyle: "none", padding: 0, margin: "10px 0 0", display: "grid", gap: 6 }}>
                        {tier.highlights.map((h) => (
                          <li key={h} style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 11.5, color: "#e5dfd1" }}>
                            <Check size={13} color="#8fd694" style={{ flexShrink: 0, marginTop: 2 }} />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={loadingCode === tier.code}
                      onClick={() => void handleCheckout(tier)}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: 9,
                        border: isPaid ? 0 : "1px solid rgba(255,255,255,0.18)",
                        background: isPaid ? "linear-gradient(100deg, #b89a54, #f0d99a, #c4a65e)" : "rgba(255,255,255,0.06)",
                        color: isPaid ? "#0b0c10" : "#f6f1e3",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                      }}
                    >
                      {loadingCode === tier.code ? "Opening..." : isPaid ? `Get ${tier.name}` : "Current Plan"}
                    </button>
                  </div>
                );
              })}
            </div>

            {statusMsg && (
              <div style={{ fontSize: 12, color: "#f0d99a", padding: "9px 12px", borderRadius: 9, border: "1px solid rgba(223,194,123,0.3)", background: "rgba(223,194,123,0.08)" }}>
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}