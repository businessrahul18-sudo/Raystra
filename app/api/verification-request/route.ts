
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

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "Please sign in before requesting verification." },
        { status: 401 }
      );
    }

    const clients = getClients();
    const { data: authData, error: authError } =
      await clients.authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please sign in again." },
        { status: 401 }
      );
    }

    const userId = authData.user.id;

    const { data: profile, error: profileError } =
      await clients.adminClient
        .from("profiles")
        .select("id, verification_status, account_status")
        .eq("id", userId)
        .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Could not load your profile." },
        { status: 500 }
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: "Your profile was not found." },
        { status: 404 }
      );
    }

    if (profile.account_status !== "active") {
      return NextResponse.json(
        { error: "Your account is not active." },
        { status: 403 }
      );
    }

    if (profile.verification_status === "verified") {
      return NextResponse.json(
        { error: "Your account is already verified." },
        { status: 409 }
      );
    }

    if (profile.verification_status === "pending") {
      return NextResponse.json(
        { error: "Your verification request is already pending." },
        { status: 409 }
      );
    }

    const { data, error } = await clients.adminClient
      .from("profiles")
      .update({ verification_status: "pending" })
      .eq("id", userId)
      .select("id, verification_status")
      .single();

    if (error) {
      console.error("Verification request failed:", error.message);
      return NextResponse.json(
        { error: "Could not submit your verification request." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Verification request submitted successfully.",
      verification: data,
    });
  } catch (error) {
    console.error("Verification request API error:", error);
    return NextResponse.json(
      { error: "Server configuration or request error." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    const clients = getClients();

    const { data: authData, error: authError } =
      await clients.authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please sign in again." },
        { status: 401 }
      );
    }

    const { data: profile, error } = await clients.adminClient
      .from("profiles")
      .select("verification_status, account_status")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Could not load verification status." },
        { status: 500 }
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: "Your profile was not found." },
        { status: 404 }
      );
    }

    if (profile.account_status !== "active") {
      return NextResponse.json(
        { error: "Your account is not active." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      verification: {
        verification_status: profile.verification_status,
      },
    });
  } catch (error) {
    console.error("Verification status API error:", error);

    return NextResponse.json(
      { error: "Could not load verification status." },
      { status: 500 }
    );
  }
}
