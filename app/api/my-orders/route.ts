
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";


export async function GET(request: NextRequest) {
  try {
    const url = process.env.SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    const publicKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !secret || !publicKey) {
      return NextResponse.json(
        { error: "Order service is not configured." },
        { status: 500 }
      );
    }

    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Please log in to view your orders." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7).trim();

    const authClient = createClient(url, publicKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const adminClient = createClient(url, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const userId = authData.user.id;

    const { data: orders, error: ordersError } =
      await adminClient
        .from("aurevant_orders")
        .select("*")
        .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(100);

    if (ordersError) {
      console.error("Order history query failed:", ordersError.message);

      return NextResponse.json(
        { error: "Unable to load order history." },
        { status: 500 }
      );
    }

    const orderList = orders ?? [];

    const results = await Promise.all(
      orderList.map(async (order) => {
        const [
          paymentResult,
          escrowResult,
          payoutResult,
        ] = await Promise.all([
          adminClient
            .from("aurevant_payments")
            .select(
              "id, payment_method, provider, amount, currency, status, provider_reference, created_at"
            )
            .eq("order_id", order.id)
            .order("created_at", { ascending: false })
            .limit(1),

          adminClient
            .from("aurevant_escrows")
            .select("id, amount, currency, status, locked_at, released_at")
            .eq("order_id", order.id)
            .limit(1),

          adminClient
            .from("aurevant_payouts")
            .select("id, amount, currency, status, payout_reference, created_at")
            .eq("order_id", order.id)
            .limit(1),
        ]);

        if (
          paymentResult.error ||
          escrowResult.error ||
          payoutResult.error
        ) {
          throw new Error("Unable to load order financial details.");
        }

        return {
          ...order,
          my_role:
            order.buyer_id === userId ? "buyer" : "seller",
          payment: paymentResult.data?.[0] ?? null,
          escrow: escrowResult.data?.[0] ?? null,
          payout: payoutResult.data?.[0] ?? null,
        };
      })
    );

    return NextResponse.json({
      success: true,
      orders: results,
      count: results.length,
    });
  } catch (error) {
    console.error("My orders API error:", error);

    return NextResponse.json(
      { error: "Unable to load orders right now." },
      { status: 500 }
    );
  }
}
