
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";


const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_STATUSES = [
  "under_review",
  "documents_pending",
  "disputed",
  "completed",
] as const;

type DealStatus = (typeof ALLOWED_STATUSES)[number];

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

function getClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !secret || !publicKey) {
    throw new Error("Server configuration is missing.");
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

async function authorize(request: NextRequest) {
  const header = request.headers.get("authorization");

  if (!header?.startsWith("Bearer ")) {
    return {
      error: errorResponse("Authentication required.", 401),
    } as const;
  }

  const token = header.slice(7).trim();

  if (!token) {
    return {
      error: errorResponse("Authentication required.", 401),
    } as const;
  }

  let clients: ReturnType<typeof getClients>;

  try {
    clients = getClients();
  } catch {
    return {
      error: errorResponse("Server configuration is missing.", 500),
    } as const;
  }

  const { authClient, adminClient } = clients;
  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return {
      error: errorResponse("Invalid or expired session.", 401),
    } as const;
  }

  const { data: profile, error: profileError } =
    await adminClient
      .from("profiles")
      .select("role, account_status")
      .eq("id", data.user.id)
      .maybeSingle();

  if (profileError) {
    return {
      error: errorResponse("Could not verify admin access.", 500),
    } as const;
  }

  if (
    !profile ||
    profile.role !== "admin" ||
    profile.account_status !== "active"
  ) {
    return {
      error: errorResponse("Active admin access required.", 403),
    } as const;
  }

  return {
    adminClient,
    actorId: data.user.id,
  } as const;
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return auth.error;
    }

    const { adminClient, actorId } = auth;

    let body: {
      order_id?: unknown;
      status?: unknown;
      note?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON body.", 400);
    }

    const { order_id, status, note } = body;

    if (typeof order_id !== "string" || !UUID.test(order_id)) {
      return errorResponse("A valid order_id is required.", 400);
    }

    if (
      typeof status !== "string" ||
      !ALLOWED_STATUSES.includes(status as DealStatus)
    ) {
      return errorResponse("Unsupported operational status.", 400);
    }

    if (
      note !== undefined &&
      note !== null &&
      (typeof note !== "string" || note.trim().length > 1000)
    ) {
      return errorResponse("Note must be 1000 characters or fewer.", 400);
    }

    const { data: order, error: readError } = await adminClient
      .from("aurevant_orders")
      .select("id, operational_status")
      .eq("id", order_id)
      .maybeSingle();

    if (readError) {
      console.error("Operational status read failed:", readError.message);
      return errorResponse("Could not read operational status.", 500);
    }

    if (!order) {
      return errorResponse("Deal not found.", 404);
    }

    const oldStatus = order.operational_status as DealStatus;

    if (oldStatus === status) {
      return NextResponse.json({
        success: true,
        message: "Deal already has this operational status.",
        old_status: oldStatus,
        new_status: status,
      });
    }

    const { data: updated, error: updateError } = await adminClient
      .from("aurevant_orders")
      .update({
        operational_status: status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id)
      .eq("operational_status", oldStatus)
      .select("id, operational_status, updated_at")
      .maybeSingle();

    if (updateError) {
      console.error("Operational status update failed:", updateError.message);
      return errorResponse("Could not update operational status.", 500);
    }

    if (!updated) {
      return errorResponse(
        "Status changed elsewhere. Refresh and try again.",
        409
      );
    }

    const { error: auditError } = await adminClient
      .from("aurevant_deal_audit_logs")
      .insert({
        order_id,
        actor_id: actorId,
        action: "status_changed",
        old_status: oldStatus,
        new_status: status,
        note:
          typeof note === "string" && note.trim()
            ? note.trim()
            : null,
        metadata: {
          source: "admin_deal_status_api",
          field: "operational_status",
        },
      });

    if (auditError) {
      console.error("Operational status audit failed:", auditError.message);

      return NextResponse.json({
        success: true,
        warning:
          "Operational status changed, but its audit entry failed. Please investigate before production use.",
        old_status: oldStatus,
        new_status: status,
        deal: updated,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Operational status updated and audit recorded.",
      old_status: oldStatus,
      new_status: status,
      deal: updated,
    });
  } catch (error) {
    console.error("Admin operational status PATCH failed:", error);
    return errorResponse("Unexpected server error.", 500);
  }
}
