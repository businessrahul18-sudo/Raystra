"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

type AccountState = { email: string; role: string; status: string };

const roleLabel = (role: string) =>
  role === "buyer"
    ? "Buyer"
    : role === "seller"
    ? "Seller"
    : role === "admin"
    ? "Admin"
    : "Member";

const linkStyle: React.CSSProperties = {
  display: "block",
  padding: "9px 12px",
  color: "#e6dfd0",
  textDecoration: "none",
  fontSize: 13,
  borderRadius: 9,
  transition: "background 0.2s ease, color 0.2s ease",
};

export default function RaystraAccountMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [account, setAccount] = useState<AccountState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabaseClient();
    let active = true;

    async function load(user: { id: string; email?: string; metadataRole?: string } | null) {
      if (!user) {
        if (active) {
          setAccount(null);
          setLoading(false);
          setError("");
        }
        return;
      }
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("role, account_status")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;

      const role = String(data?.role || user.metadataRole || "buyer").toLowerCase();
      const status = String(data?.account_status || "active").toLowerCase();
      setAccount({ email: user.email || "", role, status });
      setError(profileError ? "Profile sync delayed; using account session." : "");
      setLoading(false);
    }

    void supabase.auth.getUser().then(({ data }) =>
      load(
        data.user
          ? {
              id: data.user.id,
              email: data.user.email,
              metadataRole: String(data.user.user_metadata?.role || ""),
            }
          : null
      )
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(true);
      void load(
        session?.user
          ? {
              id: session.user.id,
              email: session.user.email,
              metadataRole: String(session.user.user_metadata?.role || ""),
            }
          : null
      );
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const closeMenu = () => {
    if (detailsRef.current) detailsRef.current.open = false;
  };

  async function logout() {
    const { error: signOutError } = await getSupabaseClient().auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    closeMenu();
    setAccount(null);
    router.refresh();
    window.location.assign("/");
  }

  const returnTo = encodeURIComponent(pathname || "/");
  const isSuspended =
    account?.status === "suspended" ||
    account?.status === "rejected" ||
    account?.status === "blocked";

  const avatarLetter =
    account?.role === "seller"
      ? "S"
      : account?.role === "buyer"
      ? "B"
      : account?.role === "admin"
      ? "A"
      : "R";

  return (
    <details ref={detailsRef} className="rs-account-menu" style={{ position: "relative" }}>
      <summary
        style={{
          listStyle: "none",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          cursor: "pointer",
          padding: "5px 12px 5px 6px",
          borderRadius: 999,
          border: "1px solid rgba(229, 193, 103, 0.28)",
          background: "rgba(255, 255, 255, 0.03)",
          color: "#f4ead4",
          fontSize: 13,
          fontWeight: 500,
        }}
      >
        <span
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            background: "linear-gradient(135deg, rgba(229, 193, 103, 0.26), rgba(56, 189, 248, 0.16))",
            border: "1px solid rgba(229, 193, 103, 0.55)",
            color: "#fbe8a6",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {avatarLetter}
        </span>
        <span>{loading ? "Account" : account ? roleLabel(account.role) : "Account"}</span>
        <ChevronDown size={14} style={{ color: "#e5c167" }} />
      </summary>

      <div
        className="rs-account-panel"
        style={{
          position: "absolute",
          zIndex: 120,
          top: "calc(100% + 10px)",
          right: 0,
          minWidth: 252,
          padding: 10,
          border: "1px solid rgba(229, 193, 103, 0.28)",
          borderRadius: 16,
          background: "rgba(13, 15, 22, 0.96)",
          backdropFilter: "blur(18px)",
          boxShadow: "0 22px 60px rgba(0,0,0,0.78)",
        }}
      >
        {loading ? (
          <span style={{ display: "block", padding: "10px 12px", fontSize: 12.5, color: "#98a0b3" }}>
            Checking your account&hellip;
          </span>
        ) : !account ? (
          <>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?returnTo=${returnTo}`}>Log in</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&returnTo=${returnTo}`}>Create account</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&role=buyer&returnTo=${returnTo}`}>Create buyer account</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&role=seller&returnTo=${returnTo}`}>Create seller account</Link>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", margin: "6px 0" }} />
            <Link style={linkStyle} onClick={closeMenu} href="/marketplace/discover">Discover assets</Link>
            <Link style={linkStyle} onClick={closeMenu} href="/games-studio">Games Studio</Link>
            <Link style={linkStyle} onClick={closeMenu} href="/silicon">Silicon R&amp;D Lab</Link>
          </>
        ) : (
          <>
            <div style={{ padding: "8px 12px", borderBottom: "1px solid rgba(255,255,255,0.08)", marginBottom: 6 }}>
              <div style={{ fontSize: 12, color: "#f4f4f6", overflowWrap: "anywhere" }}>{account.email}</div>
              <div style={{ fontSize: 10, color: "#e5c167", textTransform: "uppercase", letterSpacing: 1.2, marginTop: 4 }}>
                {roleLabel(account.role)} &middot; {account.status}
              </div>
            </div>

            {isSuspended ? (
              <span style={{ display: "block", padding: "8px 12px", fontSize: 12, color: "#f1a49a" }}>
                Account status is {account.status}. Contact RAYSTRA support for assistance.
              </span>
            ) : (
              <>
                {account.role === "admin" && (
                  <>
                    <Link style={linkStyle} onClick={closeMenu} href="/admin">Administration</Link>
                    <Link style={linkStyle} onClick={closeMenu} href="/admin/deals">Deal operations</Link>
                  </>
                )}
                {(account.role === "seller" || account.role === "admin") && (
                  <>
                    <Link style={linkStyle} onClick={closeMenu} href="/seller-dashboard">Seller dashboard</Link>
                    <Link style={linkStyle} onClick={closeMenu} href="/sell">Sell an asset</Link>
                  </>
                )}
                {(account.role === "buyer" || account.role === "admin" || account.role !== "seller") && (
                  <Link style={linkStyle} onClick={closeMenu} href="/buyer-dashboard">Buyer dashboard</Link>
                )}
                <Link style={linkStyle} onClick={closeMenu} href="/my-orders">My orders &amp; sales</Link>
                <Link style={linkStyle} onClick={closeMenu} href="/marketplace/discover">Discover assets</Link>
                <Link style={linkStyle} onClick={closeMenu} href="/games-studio">Games Studio</Link>
                <Link style={linkStyle} onClick={closeMenu} href="/silicon">Silicon R&amp;D Lab</Link>
              </>
            )}

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", margin: "8px 0 6px" }} />
            <button
              type="button"
              onClick={() => void logout()}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                background: "rgba(241, 164, 154, 0.1)",
                border: "1px solid rgba(241, 164, 154, 0.28)",
                borderRadius: 9,
                color: "#f7b5ad",
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Log out
            </button>
          </>
        )}
        {error && <span style={{ display: "block", padding: "8px 12px", fontSize: 11.5, color: "#f1a49a" }}>{error}</span>}
      </div>
    </details>
  );
}