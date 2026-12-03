export type PaymentMode = "full" | "booking_deposit";

export const MIN_BOOKING_DEPOSIT_PERCENT = 10;
export const PRESET_DEPOSIT_PERCENTS = [10, 20, 25, 50] as const;

export type CheckoutBreakdown = {
  paymentMode: PaymentMode;
  listingPrice: number;
  currency: string;
  depositPercent: number;
  payableNow: number;
  remainingBalance: number;
  settlementSummary: string;
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCheckoutBreakdown(
  listingPrice: number,
  currency: string,
  paymentMode: PaymentMode = "full",
  requestedDepositPercent = MIN_BOOKING_DEPOSIT_PERCENT
): CheckoutBreakdown {
  const safePrice = Number.isFinite(listingPrice) && listingPrice > 0 ? listingPrice : 0;
  const safeCurrency = (currency || "USD").toUpperCase();

  if (paymentMode === "full") {
    return {
      paymentMode: "full",
      listingPrice: roundMoney(safePrice),
      currency: safeCurrency,
      depositPercent: 100,
      payableNow: roundMoney(safePrice),
      remainingBalance: 0,
      settlementSummary: "Full settlement (100%).",
    };
  }

  const clampedPercent = Math.min(
    100,
    Math.max(MIN_BOOKING_DEPOSIT_PERCENT, Math.round(Number(requestedDepositPercent) || MIN_BOOKING_DEPOSIT_PERCENT))
  );
  const payableNow = roundMoney((safePrice * clampedPercent) / 100);
  const remainingBalance = roundMoney(Math.max(0, safePrice - payableNow));

  return {
    paymentMode: "booking_deposit",
    listingPrice: roundMoney(safePrice),
    currency: safeCurrency,
    depositPercent: clampedPercent,
    payableNow,
    remainingBalance,
    settlementSummary: `${clampedPercent}% booking deposit · ${100 - clampedPercent}% balance on closing.`,
  };
}

export type MembershipTierSpec = {
  code: string;
  name: string;
  badge: string;
  priceLabel: string;
  inrAmount: number;
  depositRule: string;
  commissionOrRoyalty: string;
  highlights: string[];
};

export const BUYER_MEMBERSHIP_TIERS: MembershipTierSpec[] = [
  {
    code: "private",
    name: "Free Core",
    badge: "FREE",
    priceLabel: "₹0 / Free",
    inrAmount: 0,
    depositRule: "10%+ booking or 100% full",
    commissionOrRoyalty: "Core features unlocked",
    highlights: [
      "AI Chat · 360° & POV Media Strip",
      "Games Studio Core · Silicon Lab",
      "Standard Marketplace & 10%+ booking",
    ],
  },
  {
    code: "signature",
    name: "Raystra Pro",
    badge: "PRO · PAID",
    priceLabel: "₹999 / mo",
    inrAmount: 999,
    depositRule: "Priority 10% hold",
    commissionOrRoyalty: "Ensemble AI + 360/Ad Boost",
    highlights: [
      "Multi-Model Ensemble AI & faster studio runs",
      "Priority 360°, POV & Ad Showcase renders",
      "Member-exclusive offers & early drops",
    ],
  },
  {
    code: "obsidian",
    name: "Obsidian",
    badge: "ELITE · PAID",
    priceLabel: "₹4,999 / mo",
    inrAmount: 4999,
    depositRule: "Escrow-ready booking",
    commissionOrRoyalty: "2% Games royalty · Priority desk",
    highlights: [
      "Off-market sourcing & acquisition desk",
      "2% Games Studio publishing royalty",
      "Dedicated compute & studio priority",
    ],
  },
  {
    code: "founders_circle",
    name: "Founders Circle",
    badge: "SOVEREIGN · PAID",
    priceLabel: "₹14,999 / mo",
    inrAmount: 14999,
    depositRule: "Custom settlement terms",
    commissionOrRoyalty: "Lowest platform fees across all 4 hubs",
    highlights: [
      "Direct founder desk & private viewings",
      "Full Silicon R&D & custom workflows",
      "Lowest fees across Marketplace, Games & AI",
    ],
  },
];

export const SELLER_MEMBERSHIP_TIERS: MembershipTierSpec[] = [
  {
    code: "standard_seller",
    name: "Free Seller",
    badge: "FREE",
    priceLabel: "₹0 Upfront",
    inrAmount: 0,
    depositRule: "10%+ buyer booking holds",
    commissionOrRoyalty: "5% success fee",
    highlights: [
      "List assets & compute · Auto 360/POV/Ad",
      "Verified buyer enquiries & booking holds",
      "Seller dashboard & order tracking",
    ],
  },
  {
    code: "signature_seller",
    name: "Pro Seller",
    badge: "PRO · PAID",
    priceLabel: "₹999 / mo",
    inrAmount: 999,
    depositRule: "Fast-track hold clearance",
    commissionOrRoyalty: "3% success fee",
    highlights: [
      "Member-exclusive offers & priority review",
      "Boosted 360° & Ad Showcase placement",
      "Verified partner badge",
    ],
  },
  {
    code: "private_partner",
    name: "Private Partner",
    badge: "ELITE · PAID",
    priceLabel: "₹4,999 / mo",
    inrAmount: 4999,
    depositRule: "Institutional closing",
    commissionOrRoyalty: "2% success fee",
    highlights: [
      "Fleets, real estate, M&A & GPU racks",
      "Dedicated closing & deal coordination",
      "Priority buyer allocation",
    ],
  },
];

export const GAMES_PUBLISHING_TIERS: MembershipTierSpec[] = [
  {
    code: "free_builder",
    name: "Free Builder",
    badge: "FREE",
    priceLabel: "₹0 Forever",
    inrAmount: 0,
    depositRule: "No card required",
    commissionOrRoyalty: "0% prototype",
    highlights: [
      "3D PBR & 2D builder · Poly Haven CC0",
      "AI Game Agent · HTML5 test export",
      "Multilingual prompts (Hindi/Hinglish/EN)",
    ],
  },
  {
    code: "indie_launch",
    name: "Indie Launch",
    badge: "PAY AS YOU EARN",
    priceLabel: "₹0 Upfront",
    inrAmount: 0,
    depositRule: "Commercial release",
    commissionOrRoyalty: "5% game revenue",
    highlights: [
      "Publish games on Raystra Game Center",
      "Zero upfront fee · earn on launch",
      "Live play & analytics",
    ],
  },
  {
    code: "studio_pro",
    name: "Studio Pro",
    badge: "PRO · PAID",
    priceLabel: "₹999 / mo",
    inrAmount: 999,
    depositRule: "Priority release",
    commissionOrRoyalty: "2% game revenue",
    highlights: [
      "Keep 98% revenue (2% platform share)",
      "Character, physics & motion agents",
      "Featured Game Center spotlight",
    ],
  },
];