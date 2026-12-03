"use client";
import { RaystraFooter } from "@/components/RaystraShell";


import RaystraLogo from "@/components/RaystraLogo";
import "@/app/raystra-redesign.css";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [isSignup, setIsSignup] = useState(false);
  const [returnTo, setReturnTo] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsSignup(params.get("mode") === "signup");
    const requestedRole = params.get("role");
    if (requestedRole === "buyer" || requestedRole === "seller") setAccountRole(requestedRole);
    const requested = params.get("returnTo") || params.get("redirectTo") || "/";
    setReturnTo(requested.startsWith("/") && !requested.startsWith("//") ? requested : "/");
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [accountRole, setAccountRole] = useState<"buyer" | "seller">("buyer");
  const [country, setCountry] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);


  async function handleOAuthSignIn(provider: "google" | "github") {
    setMessage("");
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (isSignup && (accountRole === "buyer" || accountRole === "seller")) {
        window.localStorage.setItem("raystra_pending_oauth_role", accountRole);
      }
      const redirectTo = `${window.location.origin}${returnTo.startsWith("/") ? returnTo : "/"}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : `Unable to continue with ${provider}.`);
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (password.length < 6) {
      setMessage("Your password must contain at least 6 characters.");
      return;
    }

    if (isSignup && !displayName.trim()) {
      setMessage("Please enter your name.");
      return;
    }

    setLoading(true);

    try {
      const supabase = getSupabaseClient();

      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim(),
              country: country.trim(),
              role: accountRole,
            },
          },
        });

        if (error) throw error;

        if (data.user && data.session) {
          const { error: profileError } = await supabase
            .from("profiles")
            .upsert(
              {
                id: data.user.id,
                display_name: displayName.trim(),
                country: country.trim() || null,
                role: accountRole,
              },
              { onConflict: "id" }
            );

          if (profileError) {
            setMessage(
              "Your account was created, but profile setup needs attention. Please contact support before trying again."
            );
            return;
          }

          setMessage("Welcome to RAYSTRA. Your account is ready.");
          router.replace(returnTo);
          router.refresh();
        } else {
          setMessage(
            "Account created. Please check your email to confirm your address before logging in."
          );
        }
      } else {
        const { data: loginData, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        if (loginData.user) {
          const { data: existingProfile, error: profileReadError } = await supabase
            .from("profiles")
            .select("id, role")
            .eq("id", loginData.user.id)
            .maybeSingle();
          if (profileReadError) throw profileReadError;
          const metadataRole = loginData.user.user_metadata?.role;
          const safeRole = metadataRole === "buyer" || metadataRole === "seller" ? metadataRole : null;
          if (!existingProfile?.role && safeRole) {
            const { error: roleSaveError } = await supabase.from("profiles").upsert({
              id: loginData.user.id,
              display_name: String(loginData.user.user_metadata?.display_name || ""),
              country: String(loginData.user.user_metadata?.country || "") || null,
              role: safeRole,
            }, { onConflict: "id" });
            if (roleSaveError) throw roleSaveError;
          }
        }

        setMessage("Login successful. Welcome back.");
        router.replace(returnTo);
        router.refresh();
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Something went wrong.";

      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box" as const,
    padding: "14px 15px",
    borderRadius: "8px",
    border: "1px solid #38342b",
    background: "#11110f",
    color: "#f5f0e6",
    outline: "none",
    fontSize: "14px",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(ellipse at 50% 0%, #292317 0%, #11110f 42%, #080808 100%)",
        color: "#f5f0e6",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 18px",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div style={{ width: "100%", maxWidth: "470px" }}>
        <a href="/" className="rs-logo-wrap" aria-label="RAYSTRA home" style={{ display: "flex", justifyContent: "center", marginBottom: "28px" }}>
          <RaystraLogo size={42} subtitle="UNIFIED ACCESS" />
        </a>

        <section
          style={{
            border: "1px solid #50432b",
            borderRadius: "18px",
            padding: "clamp(24px, 6vw, 42px)",
            background: "rgba(15, 15, 13, 0.96)",
            boxShadow: "0 25px 90px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "1px",
              background: "#c9ab70",
              margin: "0 auto 24px",
            }}
          />

          <p
            style={{
              textAlign: "center",
              color: "#c9ab70",
              fontSize: "10px",
              letterSpacing: "3px",
              textTransform: "uppercase",
            }}
          >
            A world beyond ordinary
          </p>

          <h1
            style={{
              textAlign: "center",
              fontFamily: "Georgia, serif",
              fontWeight: 400,
              fontSize: "clamp(28px, 5vw, 36px)",
              lineHeight: 1.2,
              margin: "18px 0 12px",
            }}
          >
            {isSignup ? "Enter a new world." : "Welcome back."}
          </h1>

          <p
            style={{
              textAlign: "center",
              color: "#aaa69d",
              fontSize: "14px",
              lineHeight: 1.8,
              marginBottom: "30px",
            }}
          >
            {isSignup
              ? "Create your account to discover and list exceptional assets worldwide."
              : "Your gateway to exceptional assets and opportunities worldwide."}
          </p>


          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "22px" }}>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleOAuthSignIn("google")}
              style={{
                padding: "13px 12px",
                borderRadius: "8px",
                border: "1px solid #483d28",
                background: "#151411",
                color: "#f5f0e6",
                fontSize: "12px",
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
                letterSpacing: "0.4px",
              }}
            >
              Continue with Google
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleOAuthSignIn("github")}
              style={{
                padding: "13px 12px",
                borderRadius: "8px",
                border: "1px solid #483d28",
                background: "#151411",
                color: "#f5f0e6",
                fontSize: "12px",
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
                letterSpacing: "0.4px",
              }}
            >
              Continue with GitHub
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px", color: "#7d776d", fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase" }}>
            <span style={{ flex: 1, height: "1px", background: "#2d2922" }} />
            <span>or email</span>
            <span style={{ flex: 1, height: "1px", background: "#2d2922" }} />
          </div>

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <>
                <label
                  htmlFor="displayName"
                  style={labelStyle}
                >
                  Full name
                </label>
                <input
                  id="displayName"
                  autoComplete="name"
                  required
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your full name"
                  style={{ ...inputStyle, marginTop: "9px", marginBottom: "20px" }}
                />

                <label htmlFor="country" style={labelStyle}>
                  Country <span style={{ color: "#8d887e" }}>(optional)</span>
                </label>
                <input
                  id="country"
                  autoComplete="country-name"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  placeholder="Your country"
                  style={{ ...inputStyle, marginTop: "9px", marginBottom: "20px" }}
                />
                <label htmlFor="accountRole" style={labelStyle}>Choose your account type</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 9, marginBottom: 22 }}>
                  {(["buyer", "seller"] as const).map((role) => (
                    <button key={role} id={role === "buyer" ? "accountRole" : undefined} type="button" onClick={() => setAccountRole(role)} aria-pressed={accountRole === role} style={{ padding: "14px 10px", borderRadius: 9, border: accountRole === role ? "1px solid #dfbd78" : "1px solid #38342b", background: accountRole === role ? "linear-gradient(135deg,#3a2b16,#19140d)" : "#11110f", color: accountRole === role ? "#f3d79c" : "#c8c0b2", cursor: "pointer", textTransform: "capitalize", boxShadow: accountRole === role ? "0 0 20px #d6a64a25" : "none" }}>
                      {role === "buyer" ? "◆  Buyer account" : "◇  Seller account"}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label htmlFor="email" style={labelStyle}>
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              style={{ ...inputStyle, marginTop: "9px", marginBottom: "20px" }}
            />

            <label htmlFor="password" style={labelStyle}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              style={{ ...inputStyle, marginTop: "9px", marginBottom: "24px" }}
            />

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: "15px",
                border: "1px solid #ddc38c",
                borderRadius: "8px",
                background: loading
                  ? "#8d784e"
                  : "linear-gradient(135deg, #e1c994, #b99758)",
                color: "#14110b",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "1.5px",
                cursor: loading ? "wait" : "pointer",
                opacity: loading ? 0.75 : 1,
              }}
            >
              {loading
                ? "PLEASE WAIT..."
                : isSignup
                  ? "CREATE YOUR ACCOUNT"
                  : "LOG IN"}
            </button>
          </form>

          {message && (
            <p
              role="status"
              aria-live="polite"
              style={{
                color: "#d9c18e",
                fontSize: "13px",
                lineHeight: 1.7,
                overflowWrap: "anywhere",
                marginTop: "20px",
                textAlign: "center",
              }}
            >
              {message}
            </p>
          )}

          <div
            style={{
              height: "1px",
              background: "#302c24",
              margin: "28px 0 22px",
            }}
          />

          <p
            style={{
              textAlign: "center",
              color: "#aaa69d",
              fontSize: "13px",
              lineHeight: 1.8,
            }}
          >
            {isSignup ? "Already have an account? " : "New to RAYSTRA? "}
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setMessage("");
              }}
              style={{
                color: "#d9bd80",
                background: "none",
                border: "none",
                padding: 0,
                fontSize: "13px",
                cursor: "pointer",
                textDecoration: "underline",
                textUnderlineOffset: "4px",
              }}
            >
              {isSignup ? "Log in" : "Create an account"}
            </button>
          </p>
        </section>

        <p
          style={{
            color: "#777168",
            textAlign: "center",
            fontSize: "11px",
            lineHeight: 1.8,
            marginTop: "22px",
          }}
        >
          Secure account access · RAYSTRA Global Marketplace
        </p>
      </div>
          <RaystraFooter />
    </main>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  color: "#d6d0c3",
  fontSize: "12px",
  letterSpacing: "0.4px",
};
