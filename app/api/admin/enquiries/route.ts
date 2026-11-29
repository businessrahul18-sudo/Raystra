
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

async function authorize(request: Request) {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ")
    ? header.slice(7)
    : "";

  if (!token) {
    return { error: "Please log in first.", status: 401 as const };
  }

  let clients;

  try {
    clients = getClients();
  } catch {
    return {
      error: "Server configuration is missing.",
      status: 500 as const,
    };
  }

  const { data, error } =
    await clients.authClient.auth.getUser(token);

  if (error || !data.user) {
    return {
      error: "Your session is invalid. Please log in again.",
      status: 401 as const,
    };
  }

  const { data: profile, error: profileError } =
    await clients.adminClient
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
    return {
      error: "Admin access required.",
      status: 403 as const,
    };
  }

  return { clients };
}

export async function GET(request: Request) {
  const auth = await authorize(request);

  if ("error" in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    );
  }

  const { data, error } = await auth.clients.adminClient
    .from("buyer_enquiries")
    .select(
      "id, buyer_name, buyer_email, asset_interest, budget_range, message, status, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json(
      { error: "Could not load buyer enquiries." },
      { status: 500 }
    );
  }

  return NextResponse.json({ enquiries: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await authorize(request);

  if ("error" in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    );
  }

  let body: { id?: unknown; status?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  if (
    typeof body.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id) ||
    !["new", "contacted", "closed"].includes(String(body.status))
  ) {
    return NextResponse.json(
      { error: "Invalid enquiry ID or status." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.clients.adminClient
    .from("buyer_enquiries")
    .update({ status: body.status })
    .eq("id", body.id)
    .select("id, status")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Could not update enquiry status." },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Enquiry not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ enquiry: data });
}
