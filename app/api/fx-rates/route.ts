import { NextResponse } from "next/server";

// Dual-provider open-source FX proxy with 10-minute server cache.
// Primary: open.er-api.com | Failover: api.frankfurter.dev (MIT / ECB reference rates)
// Strictly indicative reference rates — never fabricates or estimates missing currencies.

const ALLOWED = ["USD", "INR", "EUR", "GBP", "AED", "CHF"] as const;

type CachedFx = {
  expiresAt: number;
  payload: {
    base: "USD";
    rates: Record<string, number>;
    updatedAt: string | null;
    provider: string;
    indicativeOnly: true;
  };
};

let fxCache: CachedFx | null = null;

async function fetchPrimaryOpenEr(): Promise<CachedFx["payload"] | null> {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.result !== "success" || !data?.rates || typeof data.rates.USD !== "number") return null;

    const rates: Record<string, number> = {};
    for (const code of ALLOWED) {
      const val = data.rates[code];
      if (typeof val === "number" && Number.isFinite(val) && val > 0) rates[code] = val;
    }
    return {
      base: "USD",
      rates,
      updatedAt: data.time_last_update_utc ?? new Date().toISOString(),
      provider: "open.er-api.com",
      indicativeOnly: true,
    };
  } catch {
    return null;
  }
}

async function fetchFailoverFrankfurter(): Promise<CachedFx["payload"] | null> {
  try {
    const response = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR,EUR,GBP,CHF", {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.rates || typeof data.rates !== "object") return null;

    const rates: Record<string, number> = { USD: 1 };
    for (const code of ["INR", "EUR", "GBP", "CHF"] as const) {
      const val = data.rates[code];
      if (typeof val === "number" && Number.isFinite(val) && val > 0) rates[code] = val;
    }
    return {
      base: "USD",
      rates,
      updatedAt: typeof data.date === "string" ? data.date : new Date().toISOString(),
      provider: "api.frankfurter.dev (ECB open-source)",
      indicativeOnly: true,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  if (fxCache && Date.now() < fxCache.expiresAt) {
    return NextResponse.json(fxCache.payload, {
      headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=900" },
    });
  }

  const fresh = (await fetchPrimaryOpenEr()) ?? (await fetchFailoverFrankfurter());
  if (!fresh) {
    return NextResponse.json({ error: "Unable to retrieve FX rates from primary or failover provider" }, { status: 502 });
  }

  fxCache = { expiresAt: Date.now() + 10 * 60_000, payload: fresh };
  return NextResponse.json(fresh, {
    headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=900" },
  });
}