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
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraHomeChat from "@/components/RaystraHomeChat";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraFxConverter from "@/components/RaystraFxConverter";
import RaystraMembershipPlans from "@/components/RaystraMembershipPlans";
import "./raystra-interactions.css";
import "./raystra-redesign.css";

const divisions = [
  {
    id: "01",
    className: "rs-vault",
    tag: "RAYSTRA VAULT",
    title: "Luxury & AI Compute Exchange",
    description:
      "Private, verified marketplace for supercars, yachts, aircraft, business equity and enterprise GPU clusters with live FX rates.",
    cta: "Explore Marketplace",
    href: "/marketplace",
    Icon: Gem,
  },
  {
    id: "02",
    className: "rs-arcade",
    tag: "RAYSTRA ARCADE",
    title: "Games Studio & Engine v4",
    description:
      "Build 3D PBR and 2D worlds through conversational AI, test live in-browser with enemy AI, and export playable HTML5 builds.",
    cta: "Open Games Studio",
    href: "/games-studio",
    Icon: Gamepad2,
  },
  {
    id: "03",
    className: "rs-silicon",
    tag: "RAYSTRA SILICON",
    title: "Fabless Silicon R&D Lab",
    description:
      "Configure INT4/INT8/FP8 systolic AI arrays, visualize neuron pulses cycle-by-cycle, and download open-source Verilog-2001 RTL.",
    cta: "Open Silicon Lab",
    href: "/silicon",
    Icon: Cpu,
  },
  {
    id: "04",
    className: "rs-core",
    tag: "RAYSTRA CORE",
    title: "Modular RAYSTRA AI Core",
    description:
      "Search approved inventory, orchestrate multi-step game edits, and route tasks across replaceable AI model adapters.",
    cta: "Ask RAYSTRA AI",
    href: "#raystra-ai",
    Icon: Sparkles,
  },
];

const quickLinks = [
  {
    title: "Buyer Dashboard",
    text: "Enquiries, memberships and active orders",
    href: "/buyer-dashboard",
    Icon: ShoppingBag,
  },
  {
    title: "Sell an Asset",
    text: "List luxury assets or enterprise AI compute",
    href: "/sell",
    Icon: PlusCircle,
  },
  {
    title: "Seller Dashboard",
    text: "Manage listings, enquiries and verification",
    href: "/seller-dashboard",
    Icon: Store,
  },
  {
    title: "My Orders",
    text: "Track booking deposits and purchase status",
    href: "/my-orders",
    Icon: Package,
  },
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

          <div className="rs-header-right">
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
        <section className="rs-hero">
          <div className="rs-hero-badge">
            <span className="rs-hero-dot" />
            <span>RAYSTRA PLATFORM &middot; ALL-IN-ONE ECOSYSTEM</span>
          </div>

          <h1 className="rs-hero-title">
            Welcome to <em>RAYSTRA</em>
          </h1>

          <p className="rs-hero-desc">
            Luxury &amp; AI Compute · 3D Games · Fabless Silicon · Raystra AI
          </p>

          <div className="rs-chat-shell" id="raystra-ai" style={{ maxWidth: 740, margin: "24px auto 18px" }}>
            <div className="rs-chat-inner">
              <RaystraHomeChat compact />
            </div>
          </div>

          <div className="rs-hero-signals">
            <span>
              <ShieldCheck size={14} /> Verified private exchange
            </span>
            <span>
              <Gamepad2 size={14} /> Engine v4 3D/2D runtime
            </span>
            <span>
              <Cpu size={14} /> Open-source AI silicon RTL
            </span>
          </div>
        </section>

        <section className="rs-section" aria-label="RAYSTRA platform divisions">
          <div className="rs-section-head">
            <div>
              <span className="rs-kicker">THE PLATFORM</span>
              <h2>Four divisions. One unified vision.</h2>
            </div>
            <p>
              Four hubs · One account · Core free + Pro upgrades
            </p>
          </div>

          <div className="rs-divisions-grid">
            {divisions.map(({ id, className, tag, title, description, cta, href, Icon }) => (
              <Link key={id} href={href} className={`rs-div-card ${className}`}>
                <div className="rs-div-top">
                  <span className="rs-div-icon">
                    <Icon size={20} />
                  </span>
                  <span className="rs-div-tag">
                    {id} &middot; {tag}
                  </span>
                </div>

                <div className="rs-div-body">
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>

                <span className="rs-div-link">
                  {cta} <ArrowUpRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </section>

                <section className="rs-section" aria-label="Raystra memberships">
          <div className="rs-section-head">
            <div>
              <span className="rs-kicker">MEMBERSHIP</span>
              <h2>Free core. Pro power.</h2>
            </div>
            <p>Core tools free · Extraordinary AI, media &amp; deal perks via Razorpay</p>
          </div>
          <RaystraMembershipPlans />
        </section>

        <section className="rs-section" aria-label="Workspace and live FX">
          <div className="rs-section-head">
            <div>
              <span className="rs-kicker">WORKSPACE &amp; TOOLS</span>
              <h2>Everything you manage, one step away.</h2>
            </div>
            <p>
              Jump into your private enquiries, listings, orders, and live multi-currency FX rates.
            </p>
          </div>

          <div className="rs-quick-grid">
            {quickLinks.map(({ title, text, href, Icon }) => (
              <Link key={title} href={href} className="rs-quick-card">
                <div className="rs-quick-left">
                  <span className="rs-quick-icon">
                    <Icon size={17} />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </div>
                </div>
                <ArrowUpRight size={16} className="rs-quick-arrow" />
              </Link>
            ))}
          </div>

          <div id="currency" className="rs-fx-frame">
            <RaystraFxConverter />
          </div>
        </section>

        <section className="rs-cta">
          <div>
            <span className="rs-kicker">BEGIN WITH RAYSTRA</span>
            <h2>Extraordinary starts with a single step.</h2>
          </div>
          <div className="rs-cta-actions">
            <Link href="/login?mode=signup&returnTo=%2F" className="rs-btn-primary">
              Create Account <ArrowUpRight size={15} />
            </Link>
            <Link href="/marketplace" className="rs-btn-secondary">
              Marketplace
            </Link>
            <Link href="/games-studio" className="rs-btn-secondary">
              Games Studio
            </Link>
            <Link href="/silicon" className="rs-btn-secondary">
              Silicon Lab
            </Link>
          </div>
        </section>
      </div>

      <footer className="rs-footer">
        <div className="rs-container">
          <div className="rs-footer-grid">
            <div className="rs-footer-brand">
              <Link href="/" className="rs-logo-wrap" aria-label="RAYSTRA home">
                <RaystraLogo size={34} />
              </Link>
              <p>
                Unified intelligence across private luxury commerce, AI game creation, and fabless
                silicon architecture.
              </p>
            </div>

            <div className="rs-footer-col">
              <h4>Divisions</h4>
              <ul>
                <li><Link href="/marketplace">Marketplace (Vault)</Link></li>
                <li><Link href="/games-studio">Games Studio</Link></li>
                <li><Link href="/play">Play Arcade</Link></li>
                <li><Link href="/silicon">Silicon Lab</Link></li>
              </ul>
            </div>

            <div className="rs-footer-col">
              <h4>Workspace</h4>
              <ul>
                <li><Link href="/sell">Sell an Asset</Link></li>
                <li><Link href="/buyer-dashboard">Buyer Dashboard</Link></li>
                <li><Link href="/seller-dashboard">Seller Dashboard</Link></li>
                <li><Link href="/my-orders">My Orders</Link></li>
                <li><Link href="/login">Account Login</Link></li>
              </ul>
            </div>

            <div className="rs-footer-col">
              <h4>Legal</h4>
              <ul>
                <li><Link href="/legal/privacy-policy">Privacy Policy</Link></li>
                <li><Link href="/legal/terms">Terms &amp; Conditions</Link></li>
                <li><Link href="/legal/refund-booking-policy">Refund &amp; Booking Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="rs-footer-bottom">
            <span>&copy; 2026 RAYSTRA. All rights reserved.</span>
            <span>AI &middot; COMMERCE &middot; GAMES &middot; SILICON</span>
          </div>
        </div>
      </footer>
    </main>
  );
}