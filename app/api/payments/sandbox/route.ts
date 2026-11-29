
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

    // Verify the buyer's Supabase session.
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

    // Read and validate the requested listing.
    let body: { listing_id?: string };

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

    // Service-role client is used only on the server.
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

    // The database function verifies buyer, seller and listing.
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

  // Detailed diagnostic only during local development.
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

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Sandbox payment API error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}
