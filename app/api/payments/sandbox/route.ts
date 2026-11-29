import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  calculateCheckoutBreakdown,
  MIN_BOOKING_DEPOSIT_PERCENT,
  type PaymentMode,
} from "@/lib/aurevant-commerce/plans";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function POST(request: NextRequest) {
  try {
    if (
      !supabaseUrl ||
      !supabaseSecretKey ||
      !supabasePublishableKey
    ) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Please log in to continue." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return NextResponse.json(
        { error: "Invalid authorization token." },
        { status: 401 }
      );
    }

    const authClient = createClient(
      supabaseUrl,
      supabasePublishableKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    let body: {
      listing_id?: string;
      payment_mode?: string;
      deposit_percent?: number | string;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const listingId = body.listing_id;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      typeof listingId !== "string" ||
      !uuidPattern.test(listingId)
    ) {
      return NextResponse.json(
        { error: "A valid listing ID is required." },
        { status: 400 }
      );
    }

    const paymentMode: PaymentMode =
      body.payment_mode === "booking_deposit" ? "booking_deposit" : "full";

    let depositPercent = 100;
    if (paymentMode === "booking_deposit") {
      const parsedPercent =
        body.deposit_percent === undefined || body.deposit_percent === null || body.deposit_percent === ""
          ? MIN_BOOKING_DEPOSIT_PERCENT
          : Number(body.deposit_percent);

      if (
        !Number.isFinite(parsedPercent) ||
        parsedPercent < MIN_BOOKING_DEPOSIT_PERCENT ||
        parsedPercent > 100
      ) {
        return NextResponse.json(
          {
            error: `Booking deposit must be between ${MIN_BOOKING_DEPOSIT_PERCENT}% and 100% of the listing price.`,
          },
          { status: 400 }
        );
      }
      depositPercent = Math.round(parsedPercent);
    }

    const adminClient = createClient(
      supabaseUrl,
      supabaseSecretKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data: listing, error: listingError } = await adminClient
      .from("listings")
      .select("id, title, price, currency, status")
      .eq("id", listingId)
      .maybeSingle();

    if (listingError || !listing) {
      return NextResponse.json(
        { error: "Approved listing not found." },
        { status: 404 }
      );
    }

    if (listing.status !== "approved") {
      return NextResponse.json(
        { error: "Only approved listings can be booked or purchased." },
        { status: 409 }
      );
    }

    const breakdown = calculateCheckoutBreakdown(
      Number(listing.price),
      String(listing.currency || "USD"),
      paymentMode,
      depositPercent
    );

    const { data, error } = await adminClient.rpc(
      "aurevant_create_sandbox_order",
      {
        p_buyer_id: authData.user.id,
        p_listing_id: listingId,
      }
    );

    if (error) {
      console.error("Sandbox order error:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });

      return NextResponse.json(
        {
          error: "Unable to create order.",
          ...(process.env.NODE_ENV === "development"
            ? {
                diagnostic: {
                  message: error.message,
                  code: error.code,
                  details: error.details,
                  hint: error.hint,
                },
              }
            : {}),
        },
        { status: 400 }
      );
    }

    // Best-effort persistence on aurevant_orders if optional booking columns exist
    const createdOrderId =
      data && typeof data === "object"
        ? (data as { order_id?: string; id?: string }).order_id ||
          (data as { order_id?: string; id?: string }).id ||
          null
        : null;

    if (createdOrderId && uuidPattern.test(String(createdOrderId))) {
      try {
        await adminClient
          .from("aurevant_orders")
          .update({
            payment_mode: breakdown.paymentMode,
            deposit_percent: breakdown.depositPercent,
            amount_paid_now: breakdown.payableNow,
            remaining_balance: breakdown.remainingBalance,
          })
          .eq("id", createdOrderId);
      } catch {
        // Ignore gracefully if optional SQL columns are not added yet
      }
    }

    const basePayload =
      data && typeof data === "object" ? (data as Record<string, unknown>) : { result: data };

    return NextResponse.json(
      {
        ...basePayload,
        payment_breakdown: breakdown,
        listing_title: listing.title,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Sandbox payment API error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}