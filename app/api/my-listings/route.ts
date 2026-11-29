import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";

    if (!token) {
      return NextResponse.json({ error: "Please log in to view your listings." }, { status: 401 });
    }

    const url = process.env.SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!url || !publishableKey || !secretKey) {
      return NextResponse.json({ error: "Server configuration is missing." }, { status: 500 });
    }

    const authClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your session is invalid. Please log in again." }, { status: 401 });
    }

    const adminClient = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Always scope the query to the authenticated user's ID.
    const { data, error } = await adminClient
      .from("listings")
      .select("id, title, category, description, price, currency, condition, city, country, status, created_at, image_urls")
      .eq("seller_id", authData.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Seller listings fetch failed:", error.message);
      return NextResponse.json({ error: "Could not load your listings." }, { status: 500 });
    }

    return NextResponse.json({ listings: data ?? [] });
  } catch (error) {
    console.error("My listings request failed:", error);
    return NextResponse.json({ error: "Could not load your listings." }, { status: 500 });
  }
}
