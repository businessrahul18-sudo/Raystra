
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

async function authorize(request: Request) {
  const header = request.headers.get("authorization");
  const token = header?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return { error: "Please log in first.", status: 401 as const };
  }

  let clients;
  try {
    clients = getClients();
  } catch {
    return { error: "Server configuration is missing.", status: 500 as const };
  }

  const { data, error } = await clients.authClient.auth.getUser(token);

  if (error || !data.user) {
    return { error: "Your session is invalid.", status: 401 as const };
  }

  const { data: profile, error: profileError } = await clients.adminClient
    .from("profiles")
    .select("role, account_status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    return { error: "Could not verify admin permissions.", status: 500 as const };
  }

  if (profile?.role !== "admin" || profile.account_status !== "active") {
    return { error: "Admin access required.", status: 403 as const };
  }

  return { clients, user: data.user };
}

export async function GET(request: Request) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { data, error } = await auth.clients.adminClient
      .from("profiles")
      .select("id, display_name, country, verification_status, created_at")
      .in("verification_status", ["pending", "verified", "rejected"])
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Verification requests load failed:", error.message);
      return NextResponse.json(
        { error: "Could not load verification requests." },
        { status: 500 }
      );
    }

    return NextResponse.json({ verifications: data ?? [] });
  } catch (error) {
    console.error("Verification GET error:", error);
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    let body: { id?: unknown; verification_status?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const validId =
      typeof body.id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id);

    const validStatus =
      body.verification_status === "verified" ||
      body.verification_status === "rejected" ||
      body.verification_status === "unverified";

    if (!validId || !validStatus) {
      return NextResponse.json(
        { error: "Invalid profile ID or verification status." },
        { status: 400 }
      );
    }

    if (body.id === auth.user.id) {
      return NextResponse.json(
        { error: "You cannot change your own verification status." },
        { status: 403 }
      );
    }

    const { data, error } = await auth.clients.adminClient
      .from("profiles")
      .update({ verification_status: body.verification_status })
      .eq("id", body.id)
      .select("id, verification_status")
      .maybeSingle();

    if (error) {
      console.error("Verification update failed:", error.message);
      return NextResponse.json(
        { error: "Could not update verification status." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ verification: data });
  } catch (error) {
    console.error("Verification PATCH error:", error);
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
