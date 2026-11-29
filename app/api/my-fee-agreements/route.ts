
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

  return {
    adminClient,
    userId: data.user.id,
  };
}

// Seller: view only their own fee agreements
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
      .from("seller_fee_agreements")
      .select("*")
      .eq("seller_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Seller fee agreement fetch failed:", error.message);
      return NextResponse.json(
        { error: "Could not load your fee agreements." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      agreements: data ?? [],
      count: data?.length ?? 0,
    });
  } catch (error) {
    console.error("Seller fee agreement GET error:", error);
    return NextResponse.json(
      { error: "Unable to load your fee agreements." },
      { status: 500 }
    );
  }
}

// Seller: accept or reject a pending agreement
export async function PATCH(request: Request) {
  try {
    const auth = await verifySeller(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const body = await request.json();

    const agreementId =
      typeof body.agreement_id === "string"
        ? body.agreement_id.trim()
        : "";

    const decision = body.decision;

    if (!agreementId) {
      return NextResponse.json(
        { error: "Agreement ID is required." },
        { status: 400 }
      );
    }

    if (decision !== "accepted" && decision !== "rejected") {
      return NextResponse.json(
        { error: "Decision must be accepted or rejected." },
        { status: 400 }
      );
    }

    // Check ownership, current status and expiry before responding.
    const { data: existing, error: lookupError } = await auth.adminClient
      .from("seller_fee_agreements")
      .select("id, status, expires_at")
      .eq("id", agreementId)
      .eq("seller_id", auth.userId)
      .maybeSingle();

    if (lookupError) {
      console.error("Agreement lookup failed:", lookupError.message);
      return NextResponse.json(
        { error: "Could not verify this agreement." },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Agreement not found." },
        { status: 404 }
      );
    }

    if (existing.status !== "pending") {
      return NextResponse.json(
        { error: "Only pending agreements can be accepted or rejected." },
        { status: 409 }
      );
    }

    if (
      existing.expires_at &&
      Date.parse(existing.expires_at) <= Date.now()
    ) {
      return NextResponse.json(
        { error: "This agreement has expired. Please contact AUREVANT." },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await auth.adminClient
      .from("seller_fee_agreements")
      .update({
        status: decision,
        accepted_at: decision === "accepted" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", agreementId)
      .eq("seller_id", auth.userId)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (updateError) {
      console.error("Agreement response failed:", updateError.message);
      return NextResponse.json(
        { error: "Could not update the agreement." },
        { status: 500 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "This agreement has already been updated. Refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        decision === "accepted"
          ? "Fee agreement accepted."
          : "Fee agreement rejected.",
      agreement: updated,
    });
  } catch (error) {
    console.error("Seller fee agreement PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to update your fee agreement." },
      { status: 500 }
    );
  }
}
