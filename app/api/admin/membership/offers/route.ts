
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

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return {
      error: "Your session is invalid. Please log in again.",
      status: 401 as const,
    };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, account_status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    return {
      error: "Could not verify admin permissions.",
      status: 500 as const,
    };
  }

  if (
    profile?.role !== "admin" ||
    profile?.account_status !== "active"
  ) {
    return { error: "Admin access required.", status: 403 as const };
  }

  return {
    adminClient,
    userId: data.user.id,
  };
}

// Admin: view submitted membership offers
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
      .from("membership_offers")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      console.error("Admin membership offers GET:", error.message);

      return NextResponse.json(
        { error: "Could not load membership offers." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      offers: data ?? [],
      count: data?.length ?? 0,
    });
  } catch (error) {
    console.error("Admin membership offers GET error:", error);

    return NextResponse.json(
      { error: "Unable to load membership offers." },
      { status: 500 }
    );
  }
}

// Admin: approve, reject, pause or reactivate an offer
export async function PATCH(request: Request) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const body = await request.json();

    const offerId =
      typeof body.offer_id === "string"
        ? body.offer_id.trim()
        : "";

    const action = body.action;

    const allowedActions = [
      "approve",
      "reject",
      "pause",
      "reactivate",
    ];

    if (!offerId) {
      return NextResponse.json(
        { error: "Offer ID is required." },
        { status: 400 }
      );
    }

    if (!allowedActions.includes(action)) {
      return NextResponse.json(
        { error: "Invalid offer action." },
        { status: 400 }
      );
    }

    const { adminClient, userId } = auth;

    const { data: existing, error: lookupError } = await adminClient
      .from("membership_offers")
      .select("*")
      .eq("id", offerId)
      .maybeSingle();

    if (lookupError) {
      console.error("Offer lookup failed:", lookupError.message);

      return NextResponse.json(
        { error: "Could not verify this offer." },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Membership offer not found." },
        { status: 404 }
      );
    }

    let newStatus: string;

    if (action === "approve") {
      if (existing.status !== "pending") {
        return NextResponse.json(
          { error: "Only pending offers can be approved." },
          { status: 409 }
        );
      }

      if (
        existing.ends_at &&
        Date.parse(existing.ends_at) <= Date.now()
      ) {
        return NextResponse.json(
          { error: "This offer has already expired." },
          { status: 409 }
        );
      }

      newStatus = "active";
    } else if (action === "reject") {
      if (existing.status !== "pending") {
        return NextResponse.json(
          { error: "Only pending offers can be rejected." },
          { status: 409 }
        );
      }

      newStatus = "rejected";
    } else if (action === "pause") {
      if (existing.status !== "active") {
        return NextResponse.json(
          { error: "Only active offers can be paused." },
          { status: 409 }
        );
      }

      newStatus = "paused";
    } else {
      if (existing.status !== "paused") {
        return NextResponse.json(
          { error: "Only paused offers can be reactivated." },
          { status: 409 }
        );
      }

      if (
        existing.ends_at &&
        Date.parse(existing.ends_at) <= Date.now()
      ) {
        return NextResponse.json(
          { error: "This offer has already expired." },
          { status: 409 }
        );
      }

      newStatus = "active";
    }

    const now = new Date().toISOString();

    const updateData: Record<string, unknown> = {
      status: newStatus,
      updated_at: now,
    };

    if (action === "approve") {
      updateData.approved_by = userId;
      updateData.approved_at = now;
    }

    const { data: updated, error: updateError } = await adminClient
      .from("membership_offers")
      .update(updateData)
      .eq("id", offerId)
      .eq("status", existing.status)
      .select("*")
      .maybeSingle();

    if (updateError) {
      console.error("Offer update failed:", updateError.message);

      return NextResponse.json(
        { error: "Could not update the offer." },
        { status: 500 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Offer was changed by another admin. Refresh and try again." },
        { status: 409 }
      );
    }

    // Record the administrative action.
    const { error: auditError } = await adminClient
      .from("membership_audit_logs")
      .insert({
        membership_type: "seller",
        membership_id: offerId,
        user_id: existing.seller_id,
        action: `offer_${action}`,
        old_data: { status: existing.status },
        new_data: { status: newStatus },
        performed_by: userId,
        note: `Membership offer ${action} action.`,
      });

    if (auditError) {
      // The offer update has succeeded; report the audit issue clearly.
      console.error("Membership offer audit failed:", auditError.message);

      return NextResponse.json({
        success: true,
        warning: "Offer updated, but its audit record could not be saved.",
        offer: updated,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Membership offer ${action} successful.`,
      offer: updated,
    });
  } catch (error) {
    console.error("Admin membership offer PATCH error:", error);

    return NextResponse.json(
      { error: "Unable to update membership offer." },
      { status: 500 }
    );
  }
}
