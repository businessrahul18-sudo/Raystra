import Link from "next/link";
import {
  ArrowUpRight,
  BrainCircuit,
  Camera,
  Cpu,
  Crown,
  Gamepad2,
  Gem,
  Home,
  LayoutGrid,
  Menu,
  Package,
  PlusCircle,
  ShoppingBag,
  Store,
} from "lucide-react";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraHomeChat from "@/components/RaystraHomeChat";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraMembershipPlans from "@/components/RaystraMembershipPlans";
import RaystraScrollReveal from "@/components/RaystraScrollReveal";
import { RaystraFooter } from "@/components/RaystraShell";
import "./raystra-interactions.css";
import "./raystra-redesign.css";

const hubs = [
  {
    title: "Marketplace",
    tag: "VAULT",
    note: "Verified luxury assets & AI compute with 360° & POV",
    href: "/marketplace",
    Icon: Gem,
  },
  {
    title: "Games Studio",
    tag: "ARCADE",
    note: "AI-driven 3D/2D worlds, live play & exports",
    href: "/games-studio",
    Icon: Gamepad2,
  },
  {
    title: "Silicon Lab",
    tag: "SILICON",
    note: "Systolic AI array simulator & Verilog-2001 RTL",
    href: "/silicon",
    Icon: Cpu,
  },
];

const scrollFeatures = [
  {
    step: "01 · VISUAL MEDIA",
    title: "Auto 360°, POV & Listing Ads",
    detail: "Every existing and new listing includes interactive 360° orbit, POV walkthroughs, and ad reels.",
    Icon: Camera,
  },
  {
    step: "02 · SPATIAL 3D ENGINE",
    title: "Games Studio v4 & Collision Guard",
    detail: "Generate 3D/2D scenes, avoid entity crowding with spatial checks, and play in-browser.",
    Icon: Gamepad2,
  },
  {
    step: "03 · PERSISTENT MEMORY",
    title: "Long-Term Chat & Memory Recall",
    detail: "Reopen any past chat thread anytime while RAYSTRA AI remembers preferences long-term.",
    Icon: BrainCircuit,
  },
  {
    step: "04 · FREEMIUM + PRO",
    title: "Core Free · Pro Upgrades via Razorpay",
    detail: "Core tools stay free while Pro, Obsidian, and Founders tiers unlock extra power via Upgrade.",
    Icon: Crown,
  },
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
        <section className="rs-hero rs-anim-fade" style={{ paddingTop: 52, paddingBottom: 34 }}>
          <h1 className="rs-hero-title">
            Welcome to <em>RAYSTRA</em>
          </h1>

          <p className="rs-hero-desc" style={{ marginBottom: 24 }}>
            Commerce, 3D game creation, silicon R&amp;D, and persistent AI in one workspace.
          </p>

          <div id="raystra-ai" style={{ width: "100%" }}>
            <RaystraHomeChat />
          </div>
        </section>

        <section className="rs-section" aria-label="RAYSTRA divisions" style={{ paddingTop: 10 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 12,
            }}
          >
            {hubs.map(({ title, tag, note, href, Icon }, idx) => (
              <Link
                key={title}
                href={href}
                className="rs-anim-card"
                style={{
                  animationDelay: `${idx * 70}ms`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "16px 18px",
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.025)",
                  border: "1px solid rgba(255,255,255,0.09)",
                  textDecoration: "none",
                  color: "#f6f1e3",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="rs-div-icon">
                      <Icon size={18} />
                    </span>
                    <div>
                      <div style={{ fontSize: 10, letterSpacing: 1.6, color: "#dfc27b" }}>{tag}</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{title}</div>
                    </div>
                  </div>
                  <ArrowUpRight size={16} color="#dfc27b" />
                </div>
                <p style={{ margin: 0, fontSize: 12, color: "#b6ae9c", lineHeight: 1.45 }}>{note}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="rs-section" aria-label="Inside RAYSTRA" style={{ paddingTop: 14 }}>
          <RaystraScrollReveal>
            <div style={{ marginBottom: 14 }}>
              <span className="rs-kicker">INSIDE RAYSTRA</span>
              <h2 style={{ margin: "4px 0 0", fontSize: 22 }}>How the platform works</h2>
            </div>
          </RaystraScrollReveal>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 12,
            }}
          >
            {scrollFeatures.map(({ step, title, detail, Icon }, idx) => (
              <RaystraScrollReveal key={title} delayMs={idx * 90}>
                <div
                  className="rs-anim-card"
                  style={{
                    height: "100%",
                    padding: "16px 18px",
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.022)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    display: "grid",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 10, letterSpacing: 1.5, color: "#dfc27b", fontWeight: 700 }}>
                      {step}
                    </span>
                    <Icon size={16} color="#dfc27b" />
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#f6f1e3" }}>{title}</div>
                  <p style={{ margin: 0, fontSize: 12, color: "#b6ae9c", lineHeight: 1.5 }}>{detail}</p>
                </div>
              </RaystraScrollReveal>
            ))}
          </div>
        </section>

        <section className="rs-section" aria-label="Quick workspace links" style={{ paddingTop: 8 }}>
          <RaystraScrollReveal delayMs={120}>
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
                  className="rs-anim-card"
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
          </RaystraScrollReveal>
        </section>
      </div>

      <RaystraFooter />
    </main>
  );
}