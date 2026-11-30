"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase";

type AccountState = { email: string; role: string; status: string };

const roleLabel = (role: string) =>
  role === "buyer" ? "Buyer account" : role === "seller" ? "Seller account" : role === "admin" ? "Administrator" : "Member account";

const linkStyle: React.CSSProperties = {
  display: "block",
  padding: "10px 12px",
  color: "#ead9b7",
  textDecoration: "none",
  fontSize: 12,
  borderRadius: 7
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
      load(data.user ? { id: data.user.id, email: data.user.email, metadataRole: String(data.user.user_metadata?.role || "") } : null)
    );

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(true);
      void load(
        session?.user
          ? { id: session.user.id, email: session.user.email, metadataRole: String(session.user.user_metadata?.role || "") }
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
  const isSuspended = account?.status === "suspended" || account?.status === "rejected" || account?.status === "blocked";

  return (
    <details ref={detailsRef} className="av-account-menu" style={{ position: "relative" }}>
      <summary style={{ listStyle: "none", display: "flex", alignItems: "center", gap: 9, cursor: "pointer", color: "#ead9b7", fontSize: 12 }}>
        <span
          className="av-avatar"
          style={{
            width: 36,
            height: 36,
            border: "1px solid #c49a53",
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            color: "#e4bd75",
            background: "#15110b",
            fontSize: 15
          }}
        >
          {account?.role === "seller" ? "S" : account?.role === "buyer" ? "B" : "A"}
        </span>
        <span>{loading ? "Account" : account ? roleLabel(account.role) : "Account"}</span>
        <b style={{ color: "#d4ad68" }}>âŒ„</b>
      </summary>

      <div
        className="av-account-panel"
        style={{
          position: "absolute",
          zIndex: 120,
          top: "calc(100% + 10px)",
          right: 0,
          minWidth: 255,
          padding: 10,
          border: "1px solid #6e542d",
          borderRadius: 12,
          background: "#0d0c0a",
          boxShadow: "0 18px 48px rgba(0,0,0,0.8)"
        }}
      >
        {loading ? (
          <span style={{ display: "block", padding: "10px 12px", fontSize: 12, color: "#aaa397" }}>Checking your accountâ€¦</span>
        ) : !account ? (
          <>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?returnTo=${returnTo}`}>Log in</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&returnTo=${returnTo}`}>Create account</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&role=buyer&returnTo=${returnTo}`}>Create buyer account</Link>
            <Link style={linkStyle} onClick={closeMenu} href={`/login?mode=signup&role=seller&returnTo=${returnTo}`}>Create seller account</Link>
            <div style={{ borderTop: "1px solid #2c2418", margin: "6px 0" }} />
            <Link style={linkStyle} onClick={closeMenu} href="/marketplace/discover">Discover assets</Link>
            <Link style={linkStyle} onClick={closeMenu} href="/games-studio">Games Studio</Link>
            <Link style={linkStyle} onClick={closeMenu} href="/silicon">Silicon R&amp;D Lab</Link>
          </>
        ) : (
          <>
            <div style={{ padding: "8px 12px", borderBottom: "1px solid #2c2418", marginBottom: 6 }}>
              <div style={{ fontSize: 11.5, color: "#f2ede3", overflowWrap: "anywhere" }}>{account.email}</div>
              <div style={{ fontSize: 10, color: "#e2bd78", textTransform: "uppercase", letterSpacing: 1.1, marginTop: 4 }}>
                {roleLabel(account.role)} Â· {account.status}
              </div>
            </div>

            {isSuspended ? (
              <span style={{ display: "block", padding: "8px 12px", fontSize: 11.5, color: "#f1a49a" }}>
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

            <div style={{ borderTop: "1px solid #2c2418", margin: "8px 0 6px" }} />
            <button
              type="button"
              onClick={() => void logout()}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "10px 12px",
                background: "rgba(241, 164, 154, 0.1)",
                border: "1px solid rgba(241, 164, 154, 0.3)",
                borderRadius: 8,
                color: "#f7b5ad",
                fontSize: 12,
                cursor: "pointer"
              }}
            >
              Log out
            </button>
          </>
        )}
        {error && <span style={{ display: "block", padding: "8px 12px", fontSize: 11, color: "#f1a49a" }}>{error}</span>}
      </div>
    </details>
  );
}