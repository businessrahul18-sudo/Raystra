import Link from "next/link";
import {
  ArrowUpRight,
  Cpu,
  Gamepad2,
  Gem,
  Home,
  LayoutGrid,
  Menu,
  Package,
  PlusCircle,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraHomeChat from "@/components/RaystraHomeChat";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraMembershipPlans from "@/components/RaystraMembershipPlans";
import "./raystra-interactions.css";
import "./raystra-redesign.css";

const hubs = [
  { title: "Marketplace", tag: "VAULT", href: "/marketplace", Icon: Gem },
  { title: "Games Studio", tag: "ARCADE", href: "/games-studio", Icon: Gamepad2 },
  { title: "Silicon Lab", tag: "SILICON", href: "/silicon", Icon: Cpu },
  { title: "RAYSTRA AI", tag: "CORE", href: "#raystra-ai", Icon: Sparkles },
];

const quickLinks = [
  { title: "Buyer Dashboard", href: "/buyer-dashboard", Icon: ShoppingBag },
  { title: "Sell an Asset", href: "/sell", Icon: PlusCircle },
  { title: "Seller Dashboard", href: "/seller-dashboard", Icon: Store },
  { title: "My Orders", href: "/my-orders", Icon: Package },
];

export default function HomePage() {
  return (
    <main className="rs-page">
      <div className="rs-bg-glow" aria-hidden="true" />

      <header className="rs-header">
        <div className="rs-header-inner">
          <Link href="/" className="rs-logo-wrap" aria-label="RAYSTRA home">
            <RaystraLogo size={38} />
          </Link>

          <nav className="rs-nav" aria-label="Main navigation">
            <Link className="rs-nav-active" href="/">
              <Home size={15} />
              <span>Home</span>
            </Link>
            <Link href="/marketplace">
              <Gem size={15} />
              <span>Marketplace</span>
            </Link>
            <Link href="/games-studio">
              <Gamepad2 size={15} />
              <span>Games Studio</span>
            </Link>
            <Link href="/silicon">
              <Cpu size={15} />
              <span>Silicon Lab</span>
            </Link>
            <Link href="/buyer-dashboard">
              <LayoutGrid size={15} />
              <span>Dashboard</span>
            </Link>
          </nav>

          <div className="rs-header-right" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <RaystraMembershipPlans />
            <RaystraAccountMenu />
            <details className="rs-mobile-menu">
              <summary aria-label="Open menu">
                <Menu size={18} />
              </summary>
              <div className="rs-mobile-panel">
                <Link href="/">Home</Link>
                <Link href="/marketplace">Marketplace</Link>
                <Link href="/games-studio">Games Studio</Link>
                <Link href="/play">Play Arcade</Link>
                <Link href="/silicon">Silicon Lab</Link>
                <Link href="/buyer-dashboard">Buyer Dashboard</Link>
                <Link href="/sell">Sell an asset</Link>
                <Link href="/seller-dashboard">Seller Dashboard</Link>
                <Link href="/my-orders">My orders</Link>
                <Link href="/login?returnTo=%2F">Log in</Link>
              </div>
            </details>
          </div>
        </div>
      </header>

      <div className="rs-container">
        <section className="rs-hero" style={{ paddingTop: 56, paddingBottom: 36 }}>
          <h1 className="rs-hero-title">
            Welcome to <em>RAYSTRA</em>
          </h1>

          <p className="rs-hero-desc" style={{ marginBottom: 26 }}>
            Marketplace · Games Studio · Silicon Lab · RAYSTRA AI
          </p>

          <div id="raystra-ai" style={{ width: "100%" }}>
            <RaystraHomeChat />
          </div>
        </section>

        <section className="rs-section" aria-label="RAYSTRA divisions" style={{ paddingTop: 12 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 12,
            }}
          >
            {hubs.map(({ title, tag, href, Icon }) => (
              <Link
                key={title}
                href={href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 18px",
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.025)",
                  border: "1px solid rgba(255,255,255,0.09)",
                  textDecoration: "none",
                  color: "#f6f1e3",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="rs-div-icon">
                    <Icon size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: 10, letterSpacing: 1.6, color: "#dfc27b" }}>{tag}</div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{title}</div>
                  </div>
                </div>
                <ArrowUpRight size={16} color="#dfc27b" />
              </Link>
            ))}
          </div>
        </section>

        <section className="rs-section" aria-label="Quick workspace links" style={{ paddingTop: 8 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 10,
            }}
          >
            {quickLinks.map(({ title, href, Icon }) => (
              <Link
                key={title}
                href={href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.07)",
                  textDecoration: "none",
                  color: "#e5dfd1",
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                <Icon size={16} color="#dfc27b" />
                <span>{title}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}