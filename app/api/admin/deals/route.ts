
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";


function getServerClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !secret || !publicKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  return {
    authClient: createClient(url, publicKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }),
    adminClient: createClient(url, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }),
  };
}

export async function GET(request: Request) {
  try {
    const header = request.headers.get("authorization");
    const token = header?.startsWith("Bearer ")
      ? header.slice(7).trim()
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    const { authClient, adminClient } = getServerClients();

    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("role, account_status")
        .eq("id", authData.user.id)
        .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Could not verify admin permissions." },
        { status: 500 }
      );
    }

    if (
      profile?.role !== "admin" ||
      profile?.account_status !== "active"
    ) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const { data: orders, error: ordersError } =
      await adminClient
        .from("aurevant_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

    if (ordersError) {
      console.error(
        "Admin deal orders query failed:",
        ordersError.message
      );

      return NextResponse.json(
        { error: "Could not load deal records." },
        { status: 500 }
      );
    }

    const orderList = orders ?? [];

    if (orderList.length === 0) {
      return NextResponse.json({
        success: true,
        deals: [],
        count: 0,
      });
    }

    const orderIds = orderList.map((order) => order.id);

    const userIds = [
      ...new Set(
        orderList.flatMap((order) => [
          order.buyer_id,
          order.seller_id,
        ])
      ),
    ];

    const [
      paymentsResult,
      escrowsResult,
      payoutsResult,
      profilesResult,
    ] = await Promise.all([
      adminClient
        .from("aurevant_payments")
        .select(
          "id, order_id, payment_method, provider, amount, currency, status, created_at"
        )
        .in("order_id", orderIds)
        .order("created_at", { ascending: false }),

      adminClient
        .from("aurevant_escrows")
        .select(
          "id, order_id, amount, currency, status, locked_at, released_at, created_at"
        )
        .in("order_id", orderIds)
        .order("created_at", { ascending: false }),

      adminClient
        .from("aurevant_payouts")
        .select(
          "id, order_id, seller_id, amount, currency, status, created_at"
        )
        .in("order_id", orderIds)
        .order("created_at", { ascending: false }),

      adminClient
        .from("profiles")
        .select("id, display_name, role, verification_status")
        .in("id", userIds),
    ]);

    if (
      paymentsResult.error ||
      escrowsResult.error ||
      payoutsResult.error ||
      profilesResult.error
    ) {
      console.error("Admin deal details query failed.", {
        payments: paymentsResult.error?.message,
        escrows: escrowsResult.error?.message,
        payouts: payoutsResult.error?.message,
        profiles: profilesResult.error?.message,
      });

      return NextResponse.json(
        { error: "Could not load deal details." },
        { status: 500 }
      );
    }

    const profilesById = new Map(
      (profilesResult.data ?? []).map((profile) => [
        profile.id,
        profile,
      ])
    );

    const deals = orderList.map((order) => ({
      ...order,

      buyer: profilesById.get(order.buyer_id) ?? null,
      seller: profilesById.get(order.seller_id) ?? null,

      payments: (paymentsResult.data ?? []).filter(
        (item) => item.order_id === order.id
      ),

      escrows: (escrowsResult.data ?? []).filter(
        (item) => item.order_id === order.id
      ),

      payouts: (payoutsResult.data ?? []).filter(
        (item) => item.order_id === order.id
      ),
    }));

    return NextResponse.json({
      success: true,
      deals,
      count: deals.length,
      limit: 200,
    });
  } catch (error) {
    console.error("Admin deals API error:", error);

    return NextResponse.json(
      { error: "Unable to load deals right now." },
      { status: 500 }
    );
  }
}
