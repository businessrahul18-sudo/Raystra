import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";
import {
  calculateCheckoutBreakdown,
  MIN_BOOKING_DEPOSIT_PERCENT,
  type PaymentMode,
} from "@/lib/raystra-commerce/plans";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function POST(request: NextRequest) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json({ error: "RAZORPAY_KEY_SECRET is not configured." }, { status: 503 });
    }
    if (!supabaseUrl || !supabaseSecretKey || !supabasePublishableKey) {
      return NextResponse.json({ error: "Server configuration is missing." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
    }

    const token = authorization.slice(7).trim();
    const authClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your session is invalid." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      listing_id?: string;
      payment_mode?: string;
      deposit_percent?: number | string;
    };

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Missing Razorpay payment verification fields." }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(razorpay_signature, "utf8");
    const expBuf = Buffer.from(expectedSignature, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const listingId = String(body.listing_id || "").replace(/^db-/, "");
    const paymentMode: PaymentMode = body.payment_mode === "booking_deposit" ? "booking_deposit" : "full";
    const depositPercent =
      paymentMode === "booking_deposit"
        ? Math.min(100, Math.max(MIN_BOOKING_DEPOSIT_PERCENT, Math.round(Number(body.deposit_percent) || MIN_BOOKING_DEPOSIT_PERCENT)))
        : 100;

    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: listing } = await adminClient
      .from("listings")
      .select("id, title, price, currency")
      .eq("id", listingId)
      .maybeSingle();

    const breakdown = calculateCheckoutBreakdown(
      Number(listing?.price || 0),
      String(listing?.currency || "INR"),
      paymentMode,
      depositPercent
    );

    let createdOrderId: string | null = null;
    let orderNumber: string | null = null;

    if (listing?.id) {
      const { data: rpcData } = await adminClient.rpc("raystra_create_sandbox_order", {
        p_buyer_id: authData.user.id,
        p_listing_id: listing.id,
      });

      if (rpcData && typeof rpcData === "object") {
        const rec = rpcData as { order_id?: string; id?: string; order_number?: string };
        createdOrderId = rec.order_id || rec.id || null;
        orderNumber = rec.order_number || null;
      }

      if (createdOrderId) {
        try {
          await adminClient
            .from("raystra_orders")
            .update({
              payment_mode: breakdown.paymentMode,
              deposit_percent: breakdown.depositPercent,
              amount_paid_now: breakdown.payableNow,
              remaining_balance: breakdown.remainingBalance,
              payment_reference: razorpay_payment_id,
              gateway_order_id: razorpay_order_id,
              status: "paid",
            })
            .eq("id", createdOrderId);
        } catch {
          // Ignore if optional columns are not present yet
        }
      }
    }

    // Optional Resend email receipt / notification
    let emailSent = false;
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      try {
        const resend = new Resend(resendKey);
        const fromEmail = process.env.RESEND_FROM_EMAIL || "RAYSTRA <onboarding@resend.dev>";
        const recipients = Array.from(
          new Set([authData.user.email, process.env.ADMIN_ALERT_EMAIL || "business.rahul18@gmail.com"].filter(Boolean) as string[])
        );
        if (recipients.length > 0) {
          await resend.emails.send({
            from: fromEmail,
            to: recipients,
            subject: `RAYSTRA Payment Confirmed — ${listing?.title || "Asset"} (${razorpay_payment_id})`,
            html: `
              <div style="font-family:Arial,sans-serif;background:#090a0d;color:#f5f1e8;padding:24px;border-radius:12px;">
                <h2 style="color:#e5c167;margin-top:0;">RAYSTRA Order &amp; Payment Confirmation</h2>
                <p><strong>Asset:</strong> ${listing?.title || "RAYSTRA Listing"}</p>
                <p><strong>Payment ID:</strong> ${razorpay_payment_id}</p>
                <p><strong>Order Ref:</strong> ${orderNumber || createdOrderId || razorpay_order_id}</p>
                <p><strong>Amount Paid Now:</strong> ${breakdown.currency} ${breakdown.payableNow.toFixed(2)}</p>
                <p><strong>Remaining Balance:</strong> ${breakdown.currency} ${breakdown.remainingBalance.toFixed(2)}</p>
                <p style="color:#9aa3b2;font-size:12px;">https://raystra.vercel.app</p>
              </div>
            `,
          });
          emailSent = true;
        }
      } catch (mailErr) {
        console.error("Resend email error:", mailErr);
      }
    }

    return NextResponse.json({
      success: true,
      mode: "razorpay",
      status: "paid",
      payment_id: razorpay_payment_id,
      order_id: createdOrderId || razorpay_order_id,
      order_number: orderNumber || razorpay_order_id,
      amount: breakdown.payableNow,
      currency: breakdown.currency,
      payment_breakdown: breakdown,
      email_sent: emailSent,
    });
  } catch (err) {
    console.error("Razorpay verify error:", err);
    return NextResponse.json({ error: "Payment verification failed." }, { status: 500 });
  }
}
