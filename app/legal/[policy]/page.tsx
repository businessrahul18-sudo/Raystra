export function generateStaticParams() {
  return [
    { policy: "privacy-policy" },
    { policy: "terms" },
    { policy: "refund-booking-policy" },
  ];
}
import React from "react";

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

  if (slug === "privacy-policy") {
    return (
      <main className="mx-auto max-w-4xl px-6 py-12 space-y-6">
        <h1 className="text-3xl font-bold">{BRAND} Privacy Policy</h1>
        <p className="text-sm opacity-75">Effective Date: {EFFECTIVE_DATE} · Contact: {CONTACT_EMAIL}</p>
        <p>
          {BRAND} operates across four divisions: <strong>Raystra Vault</strong> (luxury marketplace),{" "}
          <strong>Raystra Arcade</strong> (games at /play), <strong>Raystra Silicon</strong> (fabless silicon
          lab), and <strong>Raystra Core</strong> (AI engine).
        </p>
        <h2 className="text-xl font-semibold">1. Information We Collect</h2>
        <p>
          We collect account details, booking deposit metadata, gameplay telemetry, and support inquiries.
          Payments are processed securely via Razorpay; {BRAND} does not store raw card numbers or CVVs.
        </p>
        <h2 className="text-xl font-semibold">2. Contact</h2>
        <p>For privacy requests, email {CONTACT_EMAIL} or visit https://{DOMAIN}.</p>
      </main>
    );
  }

  if (slug === "refund-booking-policy") {
    return (
      <main className="mx-auto max-w-4xl px-6 py-12 space-y-6">
        <h1 className="text-3xl font-bold">{BRAND} Refund &amp; Booking Deposit Policy</h1>
        <p className="text-sm opacity-75">Effective Date: {EFFECTIVE_DATE} · Contact: payments@{DOMAIN}</p>
        <h2 className="text-xl font-semibold">1. Raystra Vault Booking Deposits</h2>
        <p>
          High-value listings require a minimum 10% booking deposit. Refund eligibility follows the item
          terms displayed at checkout. Approved refunds are processed back to the original payment method
          within 5-7 business days.
        </p>
        <h2 className="text-xl font-semibold">2. Digital &amp; Silicon Services</h2>
        <p>
          Digital items in Raystra Arcade and custom exports in Raystra Silicon are non-refundable once
          delivered, except in cases of duplicate or failed payment charges.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold">{BRAND} Terms &amp; Conditions</h1>
      <p className="text-sm opacity-75">Effective Date: {EFFECTIVE_DATE} · Contact: {CONTACT_EMAIL}</p>
      <p>
        By using {BRAND} ({DOMAIN}) across Raystra Vault, Raystra Arcade, Raystra Silicon, and Raystra Core,
        you agree to these terms and applicable Indian laws.
      </p>
    </main>
  );
}