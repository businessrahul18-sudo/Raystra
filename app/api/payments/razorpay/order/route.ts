import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createClient } from "@supabase/supabase-js";
import {
  calculateCheckoutBreakdown,
  MIN_BOOKING_DEPOSIT_PERCENT,
  type PaymentMode,
} from "@/lib/raystra-commerce/plans";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function POST(request: NextRequest) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay API keys are not configured on the server yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)." },
        { status: 503 }
      );
    }

    if (!supabaseUrl || !supabaseSecretKey || !supabasePublishableKey) {
      return NextResponse.json({ error: "Server configuration is missing." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
    }

    const token = authorization.slice(7).trim();
    const authClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your session is invalid. Please log in again." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      listing_id?: string;
      payment_mode?: string;
      deposit_percent?: number | string;
    };

    const listingId = String(body.listing_id || "").replace(/^db-/, "");
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(listingId)) {
      return NextResponse.json({ error: "A valid listing ID is required." }, { status: 400 });
    }

    const paymentMode: PaymentMode = body.payment_mode === "booking_deposit" ? "booking_deposit" : "full";
    let depositPercent = 100;
    if (paymentMode === "booking_deposit") {
      const parsed =
        body.deposit_percent === undefined || body.deposit_percent === null || body.deposit_percent === ""
          ? MIN_BOOKING_DEPOSIT_PERCENT
          : Number(body.deposit_percent);
      if (!Number.isFinite(parsed) || parsed < MIN_BOOKING_DEPOSIT_PERCENT || parsed > 100) {
        return NextResponse.json(
          { error: `Booking deposit must be between ${MIN_BOOKING_DEPOSIT_PERCENT}% and 100%.` },
          { status: 400 }
        );
      }
      depositPercent = Math.round(parsed);
    }

    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: listing, error: listingError } = await adminClient
      .from("listings")
      .select("id, title, price, currency, status")
      .eq("id", listingId)
      .maybeSingle();

    if (listingError || !listing) {
      return NextResponse.json({ error: "Approved listing not found." }, { status: 404 });
    }

    if (listing.status !== "approved") {
      return NextResponse.json({ error: "Only approved listings can be booked or purchased." }, { status: 409 });
    }

    const breakdown = calculateCheckoutBreakdown(
      Number(listing.price),
      String(listing.currency || "INR"),
      paymentMode,
      depositPercent
    );

    // Convert non-INR display currencies to INR for Indian Razorpay account settlement if needed
    let inrAmount = breakdown.payableNow;
    const sourceCurrency = String(listing.currency || "INR").toUpperCase();
    if (sourceCurrency !== "INR") {
      try {
        const fxRes = await fetch(new URL("/api/fx-rates", request.url), { cache: "no-store" });
        if (fxRes.ok) {
          const fxJson = await fxRes.json();
          const rates = fxJson?.rates || {};
          if (rates[sourceCurrency] && rates.INR) {
            inrAmount = (breakdown.payableNow / Number(rates[sourceCurrency])) * Number(rates.INR);
          }
        }
      } catch {
        // Fallback to raw amount if fx lookup is unavailable
      }
    }

    const amountPaise = Math.max(100, Math.round(Number(inrAmount) * 100));
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

    const rzOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `rs_${listingId.slice(0, 8)}_${Date.now().toString().slice(-6)}`,
      notes: {
        listing_id: listing.id,
        buyer_id: authData.user.id,
        buyer_email: authData.user.email || "",
        payment_mode: breakdown.paymentMode,
        deposit_percent: String(breakdown.depositPercent),
        display_currency: breakdown.currency,
        payable_now_display: String(breakdown.payableNow),
      },
    });

    return NextResponse.json({
      key_id: keyId,
      order: rzOrder,
      amount_paise: amountPaise,
      razorpay_currency: "INR",
      payment_breakdown: breakdown,
      listing_title: listing.title,
      buyer_email: authData.user.email || "",
    });
  } catch (err) {
    console.error("Razorpay order creation error:", err);
    return NextResponse.json({ error: "Unable to initiate Razorpay order." }, { status: 500 });
  }
}
