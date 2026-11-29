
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

async function verifyAdmin(request: Request) {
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
      error: "Could not verify admin permissions.",
      status: 500 as const,
    };
  }

  if (profile?.role !== "admin" || profile?.account_status !== "active") {
    return { error: "Admin access required.", status: 403 as const };
  }

  return { adminClient, userId: authData.user.id };
}

// Admin: view fee agreements
export async function GET(request: Request) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { data, error } = await auth.adminClient
      .from("seller_fee_agreements")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      console.error("Fee agreement fetch failed:", error.message);
      return NextResponse.json(
        { error: "Could not load fee agreements." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      agreements: data ?? [],
      count: data?.length ?? 0,
    });
  } catch (error) {
    console.error("Admin fee agreements GET error:", error);
    return NextResponse.json(
      { error: "Unable to load fee agreements." },
      { status: 500 }
    );
  }
}

// Admin: create a proposed seller fee agreement
export async function POST(request: Request) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const body = await request.json();

    const sellerId =
      typeof body.seller_id === "string" ? body.seller_id.trim() : "";
    const listingId =
      typeof body.listing_id === "string" && body.listing_id.trim()
        ? body.listing_id.trim()
        : null;
    const category =
      typeof body.category === "string" ? body.category.trim() : "";
    const feeType = body.fee_type;
    const feeValue = Number(body.fee_value);
    const feeCurrency =
      typeof body.fee_currency === "string"
        ? body.fee_currency.trim().toUpperCase()
        : null;
    const calculationBasis = body.calculation_basis ?? "completed_sale_price";
    const agreementTerms =
      typeof body.agreement_terms === "string"
        ? body.agreement_terms.trim()
        : "";
    const expiresAt =
      typeof body.expires_at === "string" && body.expires_at.trim()
        ? body.expires_at.trim()
        : null;

    if (!sellerId || !category) {
      return NextResponse.json(
        { error: "Seller ID and category are required." },
        { status: 400 }
      );
    }

    if (
      feeType !== "percentage" &&
      feeType !== "fixed"
    ) {
      return NextResponse.json(
        { error: "Fee type must be percentage or fixed." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(feeValue) || feeValue <= 0) {
      return NextResponse.json(
        { error: "Fee value must be greater than zero." },
        { status: 400 }
      );
    }

    if (feeType === "percentage" && feeValue > 100) {
      return NextResponse.json(
        { error: "Percentage fee cannot exceed 100." },
        { status: 400 }
      );
    }

    if (
      feeType === "fixed" &&
      !/^[A-Z]{3}$/.test(feeCurrency ?? "")
    ) {
      return NextResponse.json(
        { error: "A valid three-letter currency is required for fixed fees." },
        { status: 400 }
      );
    }

    if (
      calculationBasis !== "asking_price" &&
      calculationBasis !== "completed_sale_price"
    ) {
      return NextResponse.json(
        { error: "Invalid fee calculation basis." },
        { status: 400 }
      );
    }

    if (agreementTerms.length < 10 || agreementTerms.length > 5000) {
      return NextResponse.json(
        { error: "Agreement terms must be between 10 and 5000 characters." },
        { status: 400 }
      );
    }

    if (expiresAt && !Number.isFinite(Date.parse(expiresAt))) {
      return NextResponse.json(
        { error: "Invalid agreement expiry date." },
        { status: 400 }
      );
    }

    const { adminClient } = auth;

    // Confirm that the seller profile exists.
    const { data: seller, error: sellerError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("id", sellerId)
      .maybeSingle();

    if (sellerError || !seller) {
      return NextResponse.json(
        { error: "The specified seller profile was not found." },
        { status: 404 }
      );
    }

    // If linked to a listing, verify that it belongs to this seller.
    if (listingId) {
      const { data: listing, error: listingError } = await adminClient
        .from("listings")
        .select("id, seller_id, category")
        .eq("id", listingId)
        .maybeSingle();

      if (listingError || !listing) {
        return NextResponse.json(
          { error: "The specified listing was not found." },
          { status: 404 }
        );
      }

      if (listing.seller_id !== sellerId) {
        return NextResponse.json(
          { error: "This listing does not belong to the specified seller." },
          { status: 403 }
        );
      }
    }

    const { data: agreement, error: insertError } = await adminClient
      .from("seller_fee_agreements")
      .insert({
        seller_id: sellerId,
        listing_id: listingId,
        category,
        fee_type: feeType,
        fee_value: feeValue,
        fee_currency: feeType === "fixed" ? feeCurrency : null,
        calculation_basis: calculationBasis,
        agreement_terms: agreementTerms,
        status: "pending",
        created_by: auth.userId,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (insertError) {
      console.error("Fee agreement creation failed:", insertError.message);
      return NextResponse.json(
        { error: "Could not create the fee agreement." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Fee agreement proposal created for seller review.",
        agreement,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin fee agreement POST error:", error);
    return NextResponse.json(
      { error: "Unable to create fee agreement." },
      { status: 500 }
    );
  }
}
