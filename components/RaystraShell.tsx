import Link from "next/link";
import { Cpu, Gamepad2, Gem, Home, LayoutGrid, Menu } from "lucide-react";
import RaystraLogo from "@/components/RaystraLogo";
import RaystraAccountMenu from "@/components/RaystraAccountMenu";
import "@/app/raystra-redesign.css";

export type RaystraNavKey =
  | "home"
  | "marketplace"
  | "games-studio"
  | "silicon"
  | "dashboard"
  | "none";

export function RaystraHeader({ active = "none" }: { active?: RaystraNavKey }) {
  return (
    <header className="rs-header">
      <div className="rs-header-inner">
        <Link href="/" className="rs-logo-wrap" aria-label="RAYSTRA home">
          <RaystraLogo size={38} />
        </Link>

        <nav className="rs-nav" aria-label="Main navigation">
          <Link className={active === "home" ? "rs-nav-active" : ""} href="/">
            <Home size={15} />
            <span>Home</span>
          </Link>
          <Link className={active === "marketplace" ? "rs-nav-active" : ""} href="/marketplace">
            <Gem size={15} />
            <span>Marketplace</span>
          </Link>
          <Link className={active === "games-studio" ? "rs-nav-active" : ""} href="/games-studio">
            <Gamepad2 size={15} />
            <span>Games Studio</span>
          </Link>
          <Link className={active === "silicon" ? "rs-nav-active" : ""} href="/silicon">
            <Cpu size={15} />
            <span>Silicon Lab</span>
          </Link>
          <Link className={active === "dashboard" ? "rs-nav-active" : ""} href="/buyer-dashboard">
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
  );
}

export function RaystraFooter() {
  return (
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
  );
}