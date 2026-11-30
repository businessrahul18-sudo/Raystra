import Link from "next/link";
import RaystraHomeChat from "@/components/RaystraHomeChat";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import RaystraFxConverter from "@/components/RaystraFxConverter";
import "./raystra-interactions.css";

const quickLinks = [
  { icon: "â—‡", title: "Buyer dashboard", text: "Enquiries, memberships and orders", href: "/buyer-dashboard" },
  { icon: "â†—", title: "Sell an asset", text: "List luxury assets or AI compute", href: "/sell" },
  { icon: "â–¦", title: "Seller dashboard", text: "Listings, enquiries and verification", href: "/seller-dashboard" },
  { icon: "âŒ‘", title: "My orders", text: "Follow your purchase journey", href: "/my-orders" },
];

export default function HomePage() {
  return (
    <main className="av-home">
      <div className="av-ambient" aria-hidden="true" />
      <header className="av-header">
        <Link href="/" className="av-logo" aria-label="RAYSTRA home">
          <span className="av-logo-mark">A</span>
          <span><b>RAYSTRA</b><small>THE EXCEPTIONAL, CONNECTED</small></span>
        </Link>
        <nav className="av-main-nav" aria-label="Main navigation">
          <Link className="active" href="/">âŒ‚ <span>Home</span></Link>
          <Link href="/marketplace">â—‡ <span>Marketplace</span></Link>
          <Link href="/games-studio">âŒ˜ <span>Games Studio</span></Link>
          <Link href="/silicon">â—ˆ <span>Silicon Lab</span></Link>
          <Link href="/buyer-dashboard">â–¦ <span>Dashboard</span></Link>
        </nav>
        <div className="av-header-actions">
          <RaystraAccountMenu />
          <details className="av-mobile-menu">
            <summary aria-label="Open menu">â˜°</summary>
            <div className="av-account-panel">
              <Link href="/">Home</Link>
              <Link href="/marketplace">Marketplace</Link>
              <Link href="/games-studio">Games Studio</Link>
              <Link href="/silicon">Silicon Lab</Link>
              <Link href="/buyer-dashboard">Buyer Dashboard</Link>
              <Link href="/sell">Sell an asset</Link>
              <Link href="/my-orders">My orders</Link>
              <Link href="/login?returnTo=%2F">Log in</Link>
            </div>
          </details>
        </div>
      </header>

      <section className="av-hero">
        <div className="av-hero-orbit av-orbit-a" />
        <div className="av-hero-orbit av-orbit-b" />
        <div className="av-hero-glow" />
        <div className="av-hero-content">
          <div className="av-eyebrow"><i /> AN INTELLIGENT TECHNOLOGY ECOSYSTEM Â· ONE PLATFORM</div>
          <h1>Welcome to <em>RAYSTRA</em></h1>
          <h2>Intelligence, Commerce, Creation &amp; Silicon</h2>
          <p className="av-hero-sub">
            Luxury &amp; Compute Exchange <span>â€¢</span> AI Game Engine <span>â€¢</span> Fabless Silicon R&amp;D
          </p>
          <div className="av-hero-chat-live" id="raystra-ai">
            <RaystraHomeChat compact />
          </div>

          <div className="av-division-cards av-three-col">
            <Link href="/marketplace" className="av-division-card av-commerce">
              <div className="av-card-art av-diamond">â—‡</div>
              <div className="av-card-copy">
                <small>DISCOVER Â· BUY Â· SELL</small>
                <h3>Luxury Marketplace</h3>
                <p>Private exchange for supercars, yachts, aircraft, business equity and enterprise AI compute.</p>
                <b>Explore Marketplace <span>â†’</span></b>
              </div>
              <span className="av-card-arrow">â€º</span>
            </Link>

            <Link href="/games-studio" className="av-division-card av-games">
              <div className="av-card-art av-controller">âŒ˜</div>
              <div className="av-card-copy">
                <small>CREATE Â· TEST Â· EXPORT</small>
                <h3>RAYSTRA Games</h3>
                <p>Conversational AI game studio with a live 3D PBR &amp; 2D browser runtime and enemy AI.</p>
                <b>Open Games Studio <span>â†’</span></b>
              </div>
              <span className="av-card-arrow">â€º</span>
            </Link>

            <Link href="/silicon" className="av-division-card av-silicon-card">
              <div className="av-card-art av-chip-art">â—ˆ</div>
              <div className="av-card-copy">
                <small>ARCHITECT Â· SIMULATE Â· RTL</small>
                <h3>RAYSTRA Silicon</h3>
                <p>Design systolic AI accelerators, simulate neuron pulses and export open-source Verilog RTL.</p>
                <b>Open Silicon Lab <span>â†’</span></b>
              </div>
              <span className="av-card-arrow">â€º</span>
            </Link>
          </div>

          <div className="av-trust-strip">
            <span>â™¢ <b>Verified &amp; private exchange</b></span>
            <i />
            <span>âŒ˜ <b>Engine v4 3D/2D runtime</b></span>
            <i />
            <span>â—ˆ <b>Open-source AI silicon RTL</b></span>
          </div>
          <div className="av-hero-foot">
            <span>01 / THE RAYSTRA ECOSYSTEM</span>
            <span>AI Â· COMMERCE Â· GAMES Â· SILICON</span>
          </div>
        </div>
      </section>

      <section className="av-platform-intro">
        <div>
          <small>THE PLATFORM</small>
          <h2>Four divisions.<br /><em>One unified architecture.</em></h2>
        </div>
        <p>
          RAYSTRA connects high-value private commerce, conversational 3D game creation, modular AI orchestration, and open-source AI chip architecture under one long-term technology vision.
        </p>
      </section>

      <section className="av-feature-grid" aria-label="RAYSTRA platform divisions">
        <article>
          <span>01</span>
          <b>â—‡</b>
          <h3>Luxury &amp; AI Compute Exchange</h3>
          <p>Browse approved supercars, yachts, aircraft, business acquisitions and enterprise GPU clusters with live FX rates.</p>
          <Link href="/marketplace">Enter Marketplace â†—</Link>
        </article>
        <article>
          <span>02</span>
          <b>âŒ˜</b>
          <h3>Games Studio Â· Engine v4</h3>
          <p>Build 3D and 2D worlds through one central AI conversation, test live in-browser, and export playable HTML5 builds.</p>
          <Link href="/games-studio">Launch Games Studio â†—</Link>
        </article>
        <article>
          <span>03</span>
          <b>â—ˆ</b>
          <h3>Fabless Silicon R&amp;D Lab</h3>
          <p>Configure INT4/INT8/FP8 systolic AI arrays, visualize neuron math cycle-by-cycle, and download Verilog-2001 RTL.</p>
          <Link href="/silicon">Explore Silicon Lab â†—</Link>
        </article>
        <article>
          <span>04</span>
          <b>âœ§</b>
          <h3>Modular RAYSTRA AI Core</h3>
          <p>Search approved inventory, orchestrate multi-step game edits, and connect replaceable AI model adapters securely.</p>
          <Link href="#raystra-ai">Ask RAYSTRA AI â†—</Link>
        </article>
      </section>

      <section className="av-account-hub">
        <div className="av-section-head">
          <div>
            <small>YOUR RAYSTRA</small>
            <h2>Your workspace,<br /><em>one step away.</em></h2>
          </div>
          <p>Access the tools and account areas relevant to your journey. Sign in to view private enquiries, listings and orders.</p>
        </div>
        <div className="av-quick-grid">
          {quickLinks.map((item) => (
            <Link href={item.href} key={item.title}>
              <span>{item.icon}</span>
              <div>
                <b>{item.title}</b>
                <small>{item.text}</small>
              </div>
              <i>â†—</i>
            </Link>
          ))}
        </div>
      </section>

      <div id="currency">
        <RaystraFxConverter />
      </div>

      <section className="av-bottom-cta">
        <small>BEGIN YOUR RAYSTRA JOURNEY</small>
        <h2>Extraordinary starts<br /><em>with a single step.</em></h2>
        <div>
          <Link href="/marketplace">Explore Marketplace â†—</Link>
          <Link href="/games-studio">Open Games Studio â†—</Link>
          <Link href="/silicon">Open Silicon Lab â†—</Link>
          <Link href="/login?mode=signup&returnTo=%2F">Create your account â†—</Link>
        </div>
      </section>

      <footer className="av-footer">
        <Link href="/" className="av-logo">
          <span className="av-logo-mark">A</span>
          <span><b>RAYSTRA</b><small>THE EXCEPTIONAL, CONNECTED</small></span>
        </Link>
        <p>AI Â· COMMERCE Â· GAMES Â· SILICON</p>
        <div>
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/games-studio">Games Studio</Link>
          <Link href="/silicon">Silicon Lab</Link>
          <Link href="/sell">Sell</Link>
          <Link href="/buyer-dashboard">Buyer</Link>
          <Link href="/seller-dashboard">Seller</Link>
          <Link href="/my-orders">Orders</Link>
          <Link href="/login">Account</Link>
        </div>
        <small>Â© 2026 RAYSTRA. All rights reserved.</small>
      </footer>
    </main>
  );
}