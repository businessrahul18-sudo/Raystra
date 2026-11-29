
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const url = process.env.SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secret) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const buyer_name =
      typeof body.buyer_name === "string"
        ? body.buyer_name.trim()
        : "";

    const buyer_email =
      typeof body.buyer_email === "string"
        ? body.buyer_email.trim().toLowerCase()
        : "";

    const asset_interest =
      typeof body.asset_interest === "string"
        ? body.asset_interest.trim()
        : "";

    const budget_range =
      typeof body.budget_range === "string"
        ? body.budget_range.trim()
        : "";

    const message =
      typeof body.message === "string"
        ? body.message.trim()
        : "";

    const listing_id =
      typeof body.listing_id === "string"
        ? body.listing_id.trim()
        : "";

    if (
      !buyer_name ||
      buyer_name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer_email) ||
      buyer_email.length > 254 ||
      !asset_interest ||
      asset_interest.length > 200 ||
      budget_range.length > 100 ||
      message.length > 2000
    ) {
      return NextResponse.json(
        { error: "Please check your enquiry details." },
        { status: 400 }
      );
    }

    const supabase = createClient(url, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    let verifiedListingId: string | null = null;
    let verifiedSellerId: string | null = null;

    // If a real listing ID is supplied, verify it on the server.
    // Never trust a seller ID sent by the browser.
    if (listing_id) {
      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!uuidPattern.test(listing_id)) {
        return NextResponse.json(
          { error: "Invalid listing reference." },
          { status: 400 }
        );
      }

      const { data: listing, error: listingError } = await supabase
        .from("listings")
        .select("id, seller_id, title, status")
        .eq("id", listing_id)
        .eq("status", "approved")
        .maybeSingle();

      if (listingError) {
        console.error("Listing lookup failed:", listingError.message);
        return NextResponse.json(
          { error: "Could not verify this listing." },
          { status: 500 }
        );
      }

      if (!listing) {
        return NextResponse.json(
          { error: "This listing is unavailable for enquiries." },
          { status: 404 }
        );
      }

      verifiedListingId = listing.id;
      verifiedSellerId = listing.seller_id;
    }

    const { error: insertError } = await supabase
      .from("buyer_enquiries")
      .insert({
        buyer_name,
        buyer_email,
        asset_interest,
        budget_range: budget_range || null,
        message: message || null,
        listing_id: verifiedListingId,
        seller_id: verifiedSellerId,
        deal_status: "new",
      });

    if (insertError) {
      console.error("Enquiry insert failed:", insertError.message);
      return NextResponse.json(
        { error: "Could not save your enquiry." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: "Enquiry received." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Buyer enquiry request failed:", error);

    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
