"use client";

import { useEffect, useMemo, useState } from "react";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AED", "CHF"];
const SYMBOLS: Record<string, string> = { USD: "$", INR: "â‚¹", EUR: "â‚¬", GBP: "Â£", AED: "Ø¯.Ø¥", CHF: "CHF " };

export default function RaystraFxConverter() {
  const [amount, setAmount] = useState("1000000");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("INR");
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [updatedAt, setUpdatedAt] = useState("");
  const [status, setStatus] = useState<"loading" | "live" | "unavailable">("loading");

  useEffect(() => {
    let active = true;
    fetch("/api/fx-rates", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload?.rates || typeof payload.rates.USD !== "number") throw new Error("FX unavailable");
        if (active) { setRates(payload.rates); setUpdatedAt(payload.updatedAt || ""); setStatus("live"); }
      })
      .catch(() => { if (active) setStatus("unavailable"); });
    return () => { active = false; };
  }, []);

  const converted = useMemo(() => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0 || !rates?.[from] || !rates?.[to]) return null;
    return (value / rates[from]) * rates[to];
  }, [amount, from, to, rates]);
  const formatted = converted === null ? "â€”" : `${SYMBOLS[to] || to + " "}${converted.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

  return (
    <section aria-label="RAYSTRA currency converter" style={{ padding: "30px clamp(18px, 7vw, 108px)", background: "#0d0e0c", borderTop: "1px solid #30291e", borderBottom: "1px solid #30291e" }}>
      <div style={{ maxWidth: 980, margin: "0 auto", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(260px, .8fr)", gap: 26, alignItems: "center" }}>
        <div><p style={{ color: "#c9aa70", letterSpacing: 3, fontSize: 10, fontWeight: 700, margin: "0 0 10px" }}>GLOBAL ACQUISITION SUPPORT</p><h2 style={{ color: "#f2ede3", font: "400 clamp(25px, 3vw, 38px) Georgia,serif", margin: "0 0 10px" }}>Currency, <em style={{ color: "#c9aa70" }}>clearly converted.</em></h2><p style={{ color: "#aaa397", fontSize: 12, lineHeight: 1.7, margin: 0 }}>Indicative reference conversion for international price comparison. Final settlement currency and amount are confirmed during the transaction.</p></div>
        <div style={{ border: "1px solid #51432d", padding: 18, background: "#11120f", display: "grid", gap: 12 }}>
          <label style={{ color: "#c9aa70", fontSize: 11 }}>Amount <input aria-label="Amount to convert" inputMode="decimal" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: 11, background: "#080908", border: "1px solid #3a3328", color: "#f2ede3" }} /></label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ color: "#aaa397", fontSize: 11 }}>From<select value={from} onChange={e => setFrom(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: 11, background: "#080908", border: "1px solid #3a3328", color: "#f2ede3" }}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
            <label style={{ color: "#aaa397", fontSize: 11 }}>To<select value={to} onChange={e => setTo(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: 11, background: "#080908", border: "1px solid #3a3328", color: "#f2ede3" }}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
          </div>
          <div aria-live="polite" style={{ borderTop: "1px solid #30291e", paddingTop: 12 }}><div style={{ color: "#aaa397", fontSize: 10, letterSpacing: 1 }}>INDICATIVE CONVERTED VALUE</div><strong style={{ display: "block", color: "#d8ba7c", font: "400 clamp(24px,3vw,34px) Georgia,serif", marginTop: 5 }}>{status === "loading" ? "Loading ratesâ€¦" : status === "unavailable" ? "Rates unavailable" : formatted}</strong><small style={{ color: "#81796c", fontSize: 10 }}>{status === "live" ? `Reference rates Â· ${updatedAt ? new Date(updatedAt).toLocaleString() : "latest available"} Â· Not a payment quote` : status === "unavailable" ? "Please try again later. No rate has been estimated." : "Fetching reference ratesâ€¦"}</small></div>
        </div>
      </div>
      <style>{`@media(max-width:680px){section[aria-label='RAYSTRA currency converter']>div{grid-template-columns:1fr!important}}`}</style>
    </section>
  );
}
