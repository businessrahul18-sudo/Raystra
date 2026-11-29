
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

function normalizePlan(value: unknown) {
  const normalized = String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const aliases: Record<string, string> = {
    private: "private",
    signature: "signature",
    obsidian: "obsidian",
    founderscircle: "founders_circle",
  };

  return aliases[normalized] ?? null;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function verifyBuyer(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();

  if (!token) {
    return { error: "Please log in first.", status: 401 as const };
  }

  const { authClient, adminClient } = getClients();

  const { data: authData, error: authError } =
    await authClient.auth.getUser(token);

  if (authError || !authData.user) {
    return {
      error: "Your session is invalid. Please log in again.",
      status: 401 as const,
    };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, account_status")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError) {
    return {
      error: "Could not verify your account.",
      status: 500 as const,
    };
  }

  if (
    profile?.role !== "buyer" ||
    profile?.account_status !== "active"
  ) {
    return {
      error: "An active buyer account is required.",
      status: 403 as const,
    };
  }

  return {
    adminClient,
    userId: authData.user.id,
  };
}

export async function GET(request: Request) {
  try {
    const auth = await verifyBuyer(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { adminClient, userId } = auth;
    const now = new Date();

    // Load plan definitions. Inactive plans can still describe
    // benefits for memberships that were activated previously.
    const { data: plans, error: plansError } = await adminClient
      .from("membership_plans")
      .select("*")
      .eq("audience", "buyer")
      .order("sort_order", { ascending: true });

    if (plansError) {
      console.error("Buyer membership plans error:", plansError.message);
      return NextResponse.json(
        { error: "Could not load membership plans." },
        { status: 500 }
      );
    }

    const planRows = plans ?? [];

    // Find currently active memberships.
    const { data: memberships, error: membershipError } =
      await adminClient
        .from("buyer_memberships")
        .select("*")
        .eq("buyer_id", userId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(20);

    if (membershipError) {
      console.error(
        "Buyer membership lookup error:",
        membershipError.message
      );

      return NextResponse.json(
        { error: "Could not load your membership." },
        { status: 500 }
      );
    }

    const validMemberships = (memberships ?? []).filter((item) => {
      const startsAt = item.starts_at
        ? new Date(item.starts_at).getTime()
        : 0;

      const endsAt = item.ends_at
        ? new Date(item.ends_at).getTime()
        : null;

      return (
        startsAt <= now.getTime() &&
        (endsAt === null || endsAt > now.getTime())
      );
    });

    const activeMembership = validMemberships[0] ?? null;

    const membershipPlanCode = activeMembership
      ? normalizePlan(activeMembership.plan_name)
      : null;

    // Unknown membership names fail closed to the free plan.
    const planCode = membershipPlanCode ?? "private";

    const planDefinition =
      planRows.find(
        (plan) =>
          normalizePlan(plan.plan_code) === planCode ||
          normalizePlan(plan.plan_name) === planCode
      ) ?? null;

    const isPremium = planCode !== "private" && !!activeMembership;

    const benefits = Array.isArray(planDefinition?.benefits)
      ? planDefinition.benefits
      : [];

    const purchasePerks = Array.isArray(planDefinition?.purchase_perks)
      ? planDefinition.purchase_perks
      : [];

    // Only premium members can view eligible member-exclusive offers.
    if (!isPremium) {
      return NextResponse.json({
        success: true,
        membership: {
          plan_code: "private",
          plan_name: "Private",
          status: "free",
          is_premium: false,
          starts_at: null,
          ends_at: null,
        },
        benefits,
        purchase_perks: purchasePerks,
        offers: [],
        offer_count: 0,
        message:
          "Upgrade your membership to access eligible private offers.",
      });
    }

    const { data: offers, error: offersError } = await adminClient
      .from("membership_offers")
      .select("*")
      .eq("status", "active")
      .contains("eligible_plan_codes", [planCode])
      .order("created_at", { ascending: false })
      .limit(200);

    if (offersError) {
      console.error("Membership offers error:", offersError.message);

      return NextResponse.json(
        { error: "Could not load member-exclusive offers." },
        { status: 500 }
      );
    }

    const validOffers = (offers ?? []).filter((offer) => {
      const start = offer.starts_at
        ? new Date(offer.starts_at).getTime()
        : null;

      const end = offer.ends_at
        ? new Date(offer.ends_at).getTime()
        : null;

      return (
        (start === null || start <= now.getTime()) &&
        (end === null || end > now.getTime())
      );
    });

    if (validOffers.length === 0) {
      return NextResponse.json({
        success: true,
        membership: {
          plan_code: planCode,
          plan_name: activeMembership.plan_name,
          status: "active",
          is_premium: true,
          starts_at: activeMembership.starts_at,
          ends_at: activeMembership.ends_at,
        },
        benefits,
        purchase_perks: purchasePerks,
        offers: [],
        offer_count: 0,
        message:
          "Your membership is active. New eligible private offers will appear here.",
      });
    }

    const offerIds = validOffers.map((offer) => offer.id);
    const listingIds = [
      ...new Set(validOffers.map((offer) => offer.listing_id)),
    ];

    // Load listings separately to avoid relying on an unconfigured
    // Supabase relationship between offers and listings.
    const { data: listings, error: listingsError } = await adminClient
      .from("listings")
      .select(
        "id, seller_id, title, category, description, price, currency, city, country, condition, image_urls, status"
      )
      .in("id", listingIds)
      .eq("status", "approved");

    if (listingsError) {
      console.error("Offer listings error:", listingsError.message);

      return NextResponse.json(
        { error: "Could not load offer listings." },
        { status: 500 }
      );
    }

    const listingMap = new Map(
      (listings ?? []).map((listing) => [listing.id, listing])
    );

    // Count reserved and applied redemptions to enforce offer limits
    // when displaying eligibility.
    const { data: redemptions, error: redemptionError } =
      await adminClient
        .from("membership_offer_redemptions")
        .select("offer_id, buyer_id, status")
        .in("offer_id", offerIds)
        .in("status", ["reserved", "applied"])
        .limit(10000);

    if (redemptionError) {
      console.error(
        "Offer redemption lookup error:",
        redemptionError.message
      );

      return NextResponse.json(
        { error: "Could not verify offer availability." },
        { status: 500 }
      );
    }

    const redemptionRows = redemptions ?? [];

    const eligibleOffers = validOffers.flatMap((offer) => {
      const listing = listingMap.get(offer.listing_id);

      // The listing must still belong to the offer's seller.
      if (!listing || listing.seller_id !== offer.seller_id) {
        return [];
      }

      const originalPrice = Number(listing.price);
      const discountValue = Number(offer.discount_value);

      if (
        !Number.isFinite(originalPrice) ||
        originalPrice <= 0 ||
        !Number.isFinite(discountValue) ||
        discountValue <= 0
      ) {
        return [];
      }

      const listingCurrency = String(listing.currency ?? "").toUpperCase();
      const offerCurrency = String(offer.currency ?? "").toUpperCase();

      let discountAmount = 0;

      if (offer.discount_type === "percentage") {
        if (discountValue > 100) return [];

        discountAmount = roundMoney(
          (originalPrice * discountValue) / 100
        );
      } else if (offer.discount_type === "fixed") {
        if (listingCurrency !== offerCurrency) return [];

        discountAmount = roundMoney(discountValue);
      } else {
        return [];
      }

      discountAmount = Math.min(discountAmount, originalPrice);

      const offerRedemptions = redemptionRows.filter(
        (row) => row.offer_id === offer.id
      );

      const buyerRedemptions = offerRedemptions.filter(
        (row) => row.buyer_id === userId
      ).length;

      const totalRedemptions = offerRedemptions.length;

      if (
        offer.max_redemptions !== null &&
        totalRedemptions >= Number(offer.max_redemptions)
      ) {
        return [];
      }

      if (
        buyerRedemptions >= Number(offer.per_buyer_limit ?? 1)
      ) {
        return [];
      }

      return [
        {
          id: offer.id,
          title: offer.title,
          description: offer.description,
          discount_type: offer.discount_type,
          discount_value: discountValue,
          discount_amount: discountAmount,
          currency: listingCurrency,
          original_price: originalPrice,
          indicative_final_price: roundMoney(
            originalPrice - discountAmount
          ),
          starts_at: offer.starts_at,
          ends_at: offer.ends_at,
          remaining_redemptions:
            offer.max_redemptions === null
              ? null
              : Math.max(
                  0,
                  Number(offer.max_redemptions) - totalRedemptions
                ),
          listing: {
            id: listing.id,
            title: listing.title,
            category: listing.category,
            description: listing.description,
            price: originalPrice,
            currency: listingCurrency,
            city: listing.city,
            country: listing.country,
            condition: listing.condition,
            image_urls: listing.image_urls,
          },
        },
      ];
    });

    return NextResponse.json({
      success: true,
      membership: {
        plan_code: planCode,
        plan_name: activeMembership.plan_name,
        status: "active",
        is_premium: true,
        starts_at: activeMembership.starts_at,
        ends_at: activeMembership.ends_at,
      },
      benefits,
      purchase_perks: purchasePerks,
      offers: eligibleOffers,
      offer_count: eligibleOffers.length,
      message: "Your eligible member-exclusive offers are ready.",
    });
  } catch (error) {
    console.error("Buyer membership API error:", error);

    return NextResponse.json(
      { error: "Unable to load buyer membership information." },
      { status: 500 }
    );
  }
}
