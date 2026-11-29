
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";


const allowedActions = [
  "deal_viewed",
  "deal_refreshed",
  "note_added",
] as const;

type AuditAction = (typeof allowedActions)[number];

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

function getServerClients() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !secret || !publicKey) {
    throw new Error("Server configuration is missing.");
  }

  const authClient = createClient(url, publicKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const adminClient = createClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return { authClient, adminClient };
}

async function authorize(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return {
      error: jsonError("Authentication required.", 401),
    } as const;
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return {
      error: jsonError("Authentication required.", 401),
    } as const;
  }

  let clients: ReturnType<typeof getServerClients>;

  try {
    clients = getServerClients();
  } catch {
    return {
      error: jsonError("Server configuration is missing.", 500),
    } as const;
  }

  const { authClient, adminClient } = clients;

  const { data: authData, error: authError } =
    await authClient.auth.getUser(token);

  if (authError || !authData.user) {
    return {
      error: jsonError("Invalid or expired session.", 401),
    } as const;
  }

  const { data: profile, error: profileError } =
    await adminClient
      .from("profiles")
      .select("id, role, account_status")
      .eq("id", authData.user.id)
      .maybeSingle();

  if (profileError) {
    return {
      error: jsonError("Could not verify admin permissions.", 500),
    } as const;
  }

  if (
    !profile ||
    profile.role !== "admin" ||
    profile.account_status !== "active"
  ) {
    return {
      error: jsonError("Active admin access required.", 403),
    } as const;
  }

  return {
    adminClient,
    actorId: authData.user.id,
  } as const;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return auth.error;
    }

    const { adminClient } = auth;
    const { searchParams } = new URL(request.url);

    const orderId = searchParams.get("order_id");
    const requestedLimit = Number(searchParams.get("limit") || "50");

    const limit =
      Number.isInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, 100)
        : 50;

    let query = adminClient
      .from("aurevant_deal_audit_logs")
      .select(
        "id, order_id, actor_id, action, old_status, new_status, note, metadata, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (orderId) {
      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!uuidPattern.test(orderId)) {
        return jsonError("Invalid order_id.", 400);
      }

      query = query.eq("order_id", orderId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Audit history query failed:", error.message);
      return jsonError("Could not load audit history.", 500);
    }

    return NextResponse.json({
      success: true,
      logs: data || [],
      count: data?.length || 0,
      limit,
    });
  } catch (error) {
    console.error("Admin audit GET failed:", error);
    return jsonError("Unexpected server error.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return auth.error;
    }

    const { adminClient, actorId } = auth;

    let body: {
      order_id?: unknown;
      action?: unknown;
      note?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return jsonError("Request body must be valid JSON.", 400);
    }

    const orderId = body.order_id;
    const action = body.action;
    const note = body.note;

    if (
      typeof orderId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        orderId
      )
    ) {
      return jsonError("A valid order_id is required.", 400);
    }

    if (
      typeof action !== "string" ||
      !allowedActions.includes(action as AuditAction)
    ) {
      return jsonError(
        "Unsupported audit action. Status changes cannot be recorded through this endpoint.",
        400
      );
    }

    if (
      action === "note_added" &&
      (typeof note !== "string" ||
        note.trim().length < 1 ||
        note.trim().length > 1000)
    ) {
      return jsonError(
        "A note between 1 and 1000 characters is required.",
        400
      );
    }

    if (
      action !== "note_added" &&
      note !== undefined &&
      note !== null
    ) {
      return jsonError(
        "Notes are only accepted for note_added actions.",
        400
      );
    }

    const { data: order, error: orderError } = await adminClient
      .from("aurevant_orders")
      .select("id")
      .eq("id", orderId)
      .maybeSingle();

    if (orderError) {
      console.error("Order verification failed:", orderError.message);
      return jsonError("Could not verify the order.", 500);
    }

    if (!order) {
      return jsonError("Order not found.", 404);
    }

    const { data: log, error: insertError } = await adminClient
      .from("aurevant_deal_audit_logs")
      .insert({
        order_id: orderId,
        actor_id: actorId,
        action,
        note: action === "note_added" ? (note as string).trim() : null,
        metadata: {},
      })
      .select(
        "id, order_id, actor_id, action, old_status, new_status, note, metadata, created_at"
      )
      .single();

    if (insertError) {
      console.error("Audit log insert failed:", insertError.message);
      return jsonError("Could not save audit record.", 500);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Audit record saved.",
        log,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin audit POST failed:", error);
    return jsonError("Unexpected server error.", 500);
  }
}
