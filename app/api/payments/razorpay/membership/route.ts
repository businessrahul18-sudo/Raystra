import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { BUYER_MEMBERSHIP_TIERS } from "@/lib/raystra-commerce/plans";

export async function POST(request: NextRequest) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay keys not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)." },
        { status: 503 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { plan_code?: string; email?: string };
    const requestedCode = String(body.plan_code || "signature").toLowerCase();
    const tier = BUYER_MEMBERSHIP_TIERS.find((t) => t.code === requestedCode && t.inrAmount > 0) || BUYER_MEMBERSHIP_TIERS[1];

    const amountPaise = Math.max(100, Math.round(tier.inrAmount * 100));
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `rs_mem_${tier.code.slice(0, 8)}_${Date.now().toString().slice(-6)}`,
      notes: {
        membership_plan: tier.code,
        plan_name: tier.name,
        buyer_email: String(body.email || "").slice(0, 160),
      },
    });

    return NextResponse.json({
      key_id: keyId,
      order,
      amount_paise: amountPaise,
      currency: "INR",
      plan: tier,
    });
  } catch (err) {
    console.error("Razorpay membership order error:", err);
    return NextResponse.json({ error: "Unable to create membership order." }, { status: 500 });
  }
}