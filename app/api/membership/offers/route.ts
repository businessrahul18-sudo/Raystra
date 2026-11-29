
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

function getClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !secret || !publicKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  return {
    authClient: createClient(url, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    adminClient: createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}

async function verifySeller(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();

  if (!token) {
    return { error: "Please log in first.", status: 401 as const };
  }

  const { authClient, adminClient } = getClients();

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return {
      error: "Your session is invalid. Please log in again.",
      status: 401 as const,
    };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, account_status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    return {
      error: "Could not verify your seller account.",
      status: 500 as const,
    };
  }

  if (
    profile?.role !== "seller" ||
    profile?.account_status !== "active"
  ) {
    return {
      error: "An active seller account is required.",
      status: 403 as const,
    };
  }

  return {
    adminClient,
    userId: data.user.id,
  };
}

async function verifyPremiumSeller(
  adminClient: ReturnType<typeof getClients>["adminClient"],
  sellerId: string
) {
  const { data, error } = await adminClient
    .from("seller_subscriptions")
    .select("id, plan_name, status, ends_at")
    .eq("seller_id", sellerId)
    .eq("status", "active")
    .in("plan_name", [
      "Signature Seller",
      "Private Partner",
      "signature_seller",
      "private_partner",
    ])
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    throw new Error("Could not verify seller membership.");
  }

  const now = Date.now();

  return (data ?? []).some((membership) => {
    return (
      !membership.ends_at ||
      Date.parse(membership.ends_at) > now
    );
  });
}

// Seller: view their own exclusive offers
export async function GET(request: Request) {
  try {
    const auth = await verifySeller(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { data, error } = await auth.adminClient
      .from("membership_offers")
      .select("*")
      .eq("seller_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Membership offers GET:", error.message);
      return NextResponse.json(
        { error: "Could not load your offers." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      offers: data ?? [],
      count: data?.length ?? 0,
    });
  } catch (error) {
    console.error("Membership offers GET error:", error);
    return NextResponse.json(
      { error: "Unable to load membership offers." },
      { status: 500 }
    );
  }
}

// Seller: create an offer for their own approved listing
export async function POST(request: Request) {
  try {
    const auth = await verifySeller(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { adminClient, userId } = auth;

    const hasPremium = await verifyPremiumSeller(adminClient, userId);

    if (!hasPremium) {
      return NextResponse.json(
        {
          error:
            "An active Signature Seller or Private Partner membership is required to create exclusive offers.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const listingId =
      typeof body.listing_id === "string"
        ? body.listing_id.trim()
        : "";

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const discountType = body.discount_type;
    const discountValue = Number(body.discount_value);

    const currency =
      typeof body.currency === "string"
        ? body.currency.trim().toUpperCase()
        : "";

    const allowedPlans = [
      "signature",
      "obsidian",
      "founders_circle",
    ];

    const requestedPlans = Array.isArray(body.eligible_plan_codes)
      ? body.eligible_plan_codes
      : allowedPlans;

    const startsAt =
      typeof body.starts_at === "string" && body.starts_at.trim()
        ? body.starts_at.trim()
        : null;

    const endsAt =
      typeof body.ends_at === "string" && body.ends_at.trim()
        ? body.ends_at.trim()
        : null;

    const maxRedemptions =
      body.max_redemptions === null ||
      body.max_redemptions === undefined ||
      body.max_redemptions === ""
        ? null
        : Number(body.max_redemptions);

    const perBuyerLimit =
      body.per_buyer_limit === undefined
        ? 1
        : Number(body.per_buyer_limit);

    if (!listingId || !title) {
      return NextResponse.json(
        { error: "Listing ID and offer title are required." },
        { status: 400 }
      );
    }

    if (title.length > 120 || description.length > 1500) {
      return NextResponse.json(
        { error: "Offer title or description is too long." },
        { status: 400 }
      );
    }

    if (
      discountType !== "percentage" &&
      discountType !== "fixed"
    ) {
      return NextResponse.json(
        { error: "Discount must be percentage or fixed." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(discountValue) ||
      discountValue <= 0 ||
      (discountType === "percentage" && discountValue > 100)
    ) {
      return NextResponse.json(
        { error: "Invalid discount value." },
        { status: 400 }
      );
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      return NextResponse.json(
        { error: "A valid three-letter currency is required." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(requestedPlans) ||
      requestedPlans.length === 0 ||
      requestedPlans.some(
        (plan) =>
          typeof plan !== "string" ||
          !allowedPlans.includes(plan)
      )
    ) {
      return NextResponse.json(
        { error: "Invalid eligible membership plans." },
        { status: 400 }
      );
    }

    if (
      startsAt &&
      !Number.isFinite(Date.parse(startsAt))
    ) {
      return NextResponse.json(
        { error: "Invalid offer start date." },
        { status: 400 }
      );
    }

    if (
      endsAt &&
      !Number.isFinite(Date.parse(endsAt))
    ) {
      return NextResponse.json(
        { error: "Invalid offer expiry date." },
        { status: 400 }
      );
    }

    if (
      startsAt &&
      endsAt &&
      Date.parse(endsAt) <= Date.parse(startsAt)
    ) {
      return NextResponse.json(
        { error: "Offer expiry must be after its start date." },
        { status: 400 }
      );
    }

    if (
      maxRedemptions !== null &&
      (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)
    ) {
      return NextResponse.json(
        { error: "Maximum redemptions must be a positive whole number." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(perBuyerLimit) ||
      perBuyerLimit < 1 ||
      perBuyerLimit > 100
    ) {
      return NextResponse.json(
        { error: "Invalid per-buyer redemption limit." },
        { status: 400 }
      );
    }

    const { data: listing, error: listingError } = await adminClient
      .from("listings")
      .select("id, seller_id, price, currency, status")
      .eq("id", listingId)
      .maybeSingle();

    if (listingError) {
      return NextResponse.json(
        { error: "Could not verify the listing." },
        { status: 500 }
      );
    }

    if (!listing) {
      return NextResponse.json(
        { error: "Listing not found." },
        { status: 404 }
      );
    }

    if (listing.seller_id !== userId) {
      return NextResponse.json(
        { error: "You can only create offers for your own listings." },
        { status: 403 }
      );
    }

    if (listing.status !== "approved") {
      return NextResponse.json(
        { error: "Only approved listings can have exclusive offers." },
        { status: 409 }
      );
    }

    if (
      !Number.isFinite(Number(listing.price)) ||
      Number(listing.price) <= 0
    ) {
      return NextResponse.json(
        { error: "The listing has an invalid price." },
        { status: 400 }
      );
    }

    if (listing.currency?.toUpperCase() !== currency) {
      return NextResponse.json(
        { error: "Offer currency must match the listing currency." },
        { status: 400 }
      );
    }

    if (
      discountType === "fixed" &&
      discountValue >= Number(listing.price)
    ) {
      return NextResponse.json(
        { error: "Fixed discount must be less than the listing price." },
        { status: 400 }
      );
    }

    const { data: offer, error: insertError } = await adminClient
      .from("membership_offers")
      .insert({
        seller_id: userId,
        listing_id: listingId,
        title,
        description: description || null,
        discount_type: discountType,
        discount_value: discountValue,
        currency,
        eligible_plan_codes: [...new Set(requestedPlans)],
        starts_at: startsAt,
        ends_at: endsAt,
        max_redemptions: maxRedemptions,
        per_buyer_limit: perBuyerLimit,
        status: "pending",
      })
      .select("*")
      .single();

    if (insertError) {
      console.error("Membership offer creation:", insertError.message);
      return NextResponse.json(
        { error: "Could not create the membership offer." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Offer submitted for admin approval.",
        offer,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Membership offer POST error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create membership offer.",
      },
      { status: 500 }
    );
  }
}
