import { RaystraFooter } from "@/components/RaystraShell";
import React from "react";
import Link from "next/link";
import RaystraLogo from "@/components/RaystraLogo";
import "../../raystra-redesign.css";

export function generateStaticParams() {
  return [
    { policy: "privacy-policy" },
    { policy: "terms" },
    { policy: "refund-booking-policy" },
  ];
}

const BRAND = "RAYSTRA";
const DOMAIN = "raystra.com";
const CONTACT_EMAIL = "legal@raystra.com";
const EFFECTIVE_DATE = "November 30, 2026";

export default async function LegalPolicyPage({
  params,
}: {
  params: Promise<{ policy: string }>;
}) {
  const { policy: slug } = await params;

  return (
    <main className="rs-page">
      <div className="rs-bg-glow" aria-hidden="true" />
      <div className="rs-legal-wrap">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
          <Link href="/" className="rs-logo-wrap">
            <RaystraLogo size={34} />
          </Link>
          <Link href="/" className="rs-btn-secondary">
            &larr; Back to RAYSTRA
          </Link>
        </div>

        <article className="rs-legal-card">
          {slug === "privacy-policy" ? (
            <>
              <h1>{BRAND} Privacy Policy</h1>
              <p className="rs-legal-meta">
                Effective Date: {EFFECTIVE_DATE} &middot; Contact: {CONTACT_EMAIL}
              </p>
              <p>
                {BRAND} operates across four divisions: <strong>Raystra Vault</strong> (luxury &amp;
                compute marketplace), <strong>Raystra Arcade</strong> (games at /play),{" "}
                <strong>Raystra Silicon</strong> (fabless silicon R&amp;D lab), and{" "}
                <strong>Raystra Core</strong> (AI engine).
              </p>
              <h2>1. Information We Collect</h2>
              <p>
                We collect account details, booking deposit metadata, gameplay telemetry, hardware
                design inputs, and support inquiries. Payments are processed securely via authorized
                verified payment gateways; {BRAND} does not store raw card numbers or CVVs.
              </p>
              <h2>2. How We Use Information</h2>
              <p>
                We use collected data to manage booking deposits, deliver game studio and silicon
                export artifacts, send transactional notifications, prevent fraud, and comply with
                applicable Indian and international laws.
              </p>
              <h2>3. Contact</h2>
              <p>
                For privacy requests, email {CONTACT_EMAIL} or visit https://{DOMAIN}.
              </p>
            </>
          ) : slug === "refund-booking-policy" ? (
            <>
              <h1>{BRAND} Refund &amp; Booking Deposit Policy</h1>
              <p className="rs-legal-meta">
                Effective Date: {EFFECTIVE_DATE} &middot; Contact: payments@{DOMAIN}
              </p>
              <h2>1. Raystra Vault &mdash; Booking Deposits</h2>
              <p>
                High-value listings require a minimum 10% booking deposit. Refund eligibility follows
                the listing terms shown at checkout. Approved refunds are processed back to the
                original payment method within 5&ndash;7 business days.
              </p>
              <h2>2. Raystra Arcade &amp; Raystra Silicon</h2>
              <p>
                Digital game items and custom silicon/RTL export packages are delivered digitally and
                are non-refundable once fulfilled, except in cases of duplicate charges or failed
                payment transactions.
              </p>
            </>
          ) : (
            <>
              <h1>{BRAND} Terms &amp; Conditions</h1>
              <p className="rs-legal-meta">
                Effective Date: {EFFECTIVE_DATE} &middot; Contact: {CONTACT_EMAIL}
              </p>
              <p>
                By accessing {BRAND} ({DOMAIN}) across Raystra Vault, Raystra Arcade, Raystra
                Silicon, and Raystra Core, you agree to these Terms and applicable Indian laws.
              </p>
              <h2>1. Division Guidelines</h2>
              <ul>
                <li>
                  <strong>Raystra Vault:</strong> Booking deposits reserve inventory subject to final
                  verification and settlement.
                </li>
                <li>
                  <strong>Raystra Arcade:</strong> Fair-play rules apply across /play and Games
                  Studio exports.
                </li>
                <li>
                  <strong>Raystra Silicon:</strong> Generated Verilog RTL and simulation outputs are
                  for engineering evaluation; independent DRC/LVS verification is required before
                  fabrication.
                </li>
                <li>
                  <strong>Raystra Core:</strong> AI outputs should be independently reviewed before
                  production or financial decisions.
                </li>
              </ul>
            </>
          )}
        </article>
      </div>
          <RaystraFooter />
    </main>
  );
}