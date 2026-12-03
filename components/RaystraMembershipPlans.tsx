"use client";

import React, { useState } from "react";
import { Check, Crown, Sparkles } from "lucide-react";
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
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");

  async function handleCheckout(tier: MembershipTierSpec) {
    if (tier.inrAmount <= 0) {
      setStatusMsg("Free Core is active. All standard Raystra tools are ready.");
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
        throw new Error("Razorpay checkout failed to load.");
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
          setStatusMsg(`${tier.name} unlocked · Payment ID: ${resp.razorpay_payment_id || "Confirmed"}`);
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
    <div style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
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
                padding: 18,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14,
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10, letterSpacing: 1.8, fontWeight: 700, color: "#dfc27b", textTransform: "uppercase" }}>
                    {tier.badge}
                  </span>
                  {isPaid ? <Crown size={15} color="#dfc27b" /> : <Sparkles size={15} color="#9fb3c8" />}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#f6f1e3", marginTop: 8 }}>{tier.name}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#dfc27b", marginTop: 4 }}>{tier.priceLabel}</div>
                <div style={{ fontSize: 11.5, color: "#b6ae9c", marginTop: 4 }}>{tier.commissionOrRoyalty}</div>

                <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 6 }}>
                  {tier.highlights.map((h) => (
                    <li key={h} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "#e5dfd1" }}>
                      <Check size={13} color="#8fd694" />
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
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: isPaid ? 0 : "1px solid rgba(255,255,255,0.18)",
                  background: isPaid ? "linear-gradient(100deg, #b89a54, #f0d99a, #c4a65e)" : "rgba(255,255,255,0.06)",
                  color: isPaid ? "#0b0c10" : "#f6f1e3",
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: "pointer",
                }}
              >
                {loadingCode === tier.code ? "Opening Razorpay..." : isPaid ? `Upgrade · ${tier.priceLabel}` : "Free Included"}
              </button>
            </div>
          );
        })}
      </div>
      {statusMsg && (
        <div style={{ fontSize: 12.5, color: "#f0d99a", padding: "10px 14px", borderRadius: 10, border: "1px solid rgba(223,194,123,0.3)", background: "rgba(223,194,123,0.08)" }}>
          {statusMsg}
        </div>
      )}
    </div>
  );
}