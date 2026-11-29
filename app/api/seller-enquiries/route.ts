
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

function getSupabaseAdmin() {
  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error("Server Supabase configuration is missing.");
  }

  return createClient(supabaseUrl, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

const allowedStatuses = [
  "new",
  "contacted",
  "negotiation",
  "closed",
  "declined",
] as const;

type DealStatus = (typeof allowedStatuses)[number];

async function authenticateSeller(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { error: "Please sign in to continue." },
        { status: 401 }
      ),
    };
  }

  const admin = getSupabaseAdmin();
  const { data, error } = await admin.auth.getUser(token);

  if (error || !data.user) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { error: "Your session is invalid or expired." },
        { status: 401 }
      ),
    };
  }

  return { admin, user: data.user, response: null };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateSeller(request);

    if (auth.response || !auth.admin || !auth.user) {
      return auth.response;
    }

    const { data, error } = await auth.admin
      .from("buyer_enquiries")
      .select(
        "id, listing_id, seller_id, buyer_name, buyer_email, asset_interest, budget_range, message, status, deal_status, created_at, updated_at"
      )
      .eq("seller_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Seller enquiry fetch failed:", error.message);
      return NextResponse.json(
        { error: "Could not load seller enquiries." },
        { status: 500 }
      );
    }

    return NextResponse.json({ enquiries: data ?? [] });
  } catch (error) {
    console.error("Seller enquiries GET error:", error);
    return NextResponse.json(
      { error: "Server configuration or request error." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authenticateSeller(request);

    if (auth.response || !auth.admin || !auth.user) {
      return auth.response;
    }

    let body: { id?: unknown; deal_status?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      );
    }

    const id = typeof body.id === "string" ? body.id : "";
    const dealStatus = body.deal_status;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "A valid enquiry ID is required." },
        { status: 400 }
      );
    }

    if (
      typeof dealStatus !== "string" ||
      !allowedStatuses.includes(dealStatus as DealStatus)
    ) {
      return NextResponse.json(
        { error: "Invalid deal status." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.admin
      .from("buyer_enquiries")
      .update({
        deal_status: dealStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("seller_id", auth.user.id)
      .select("id, deal_status, updated_at")
      .maybeSingle();

    if (error) {
      console.error("Seller enquiry update failed:", error.message);
      return NextResponse.json(
        { error: "Could not update the enquiry." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Enquiry not found or you do not have access." },
        { status: 404 }
      );
    }

    return NextResponse.json({ enquiry: data });
  } catch (error) {
    console.error("Seller enquiries PATCH error:", error);
    return NextResponse.json(
      { error: "Server configuration or request error." },
      { status: 500 }
    );
  }
}
