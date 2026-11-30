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
      settlementSummary: "Full asset settlement (100%). Proceed directly to verification and transfer coordination."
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
    settlementSummary: `Booking reservation (${clampedPercent}% deposit). Remaining ${100 - clampedPercent}% balance is settled after RAYSTRA inspection, seller confirmation, and closing paperwork.`
  };
}

export type MembershipTierSpec = {
  code: string;
  name: string;
  badge: string;
  priceLabel: string;
  depositRule: string;
  commissionOrRoyalty: string;
  highlights: string[];
};

export const BUYER_MEMBERSHIP_TIERS: MembershipTierSpec[] = [
  {
    code: "private",
    name: "Private",
    badge: "FREE ACCESS",
    priceLabel: "â‚¹0 / Free",
    depositRule: "10% min. booking deposit or 100% full checkout",
    commissionOrRoyalty: "Standard buyer verification",
    highlights: [
      "Browse approved luxury assets & AI compute listings",
      "Lock real listings with 10%+ booking deposit or pay in full",
      "Free game creation & local test builds in Games Studio"
    ]
  },
  {
    code: "signature",
    name: "Signature",
    badge: "POPULAR",
    priceLabel: "Invitation / Tiered",
    depositRule: "Priority 10% booking hold (72-hour lock)",
    commissionOrRoyalty: "Access to seller-approved member discounts",
    highlights: [
      "Priority concierge & private inspection coordination",
      "Unlock seller-approved member-exclusive offers",
      "Early access to new AI compute clusters & rare assets"
    ]
  },
  {
    code: "obsidian",
    name: "Obsidian",
    badge: "HIGH PRIORITY",
    priceLabel: "Private Allocation",
    depositRule: "Flexible 10%+ escrow-coordinated booking",
    commissionOrRoyalty: "Dedicated acquisition advisor + Studio Pro perks",
    highlights: [
      "Dedicated relationship manager for cross-border closing",
      "Off-market sourcing for jets, yachts, equity & GPU clusters",
      "Includes reduced 2% Games Studio publishing royalty"
    ]
  },
  {
    code: "founders_circle",
    name: "Founders Circle",
    badge: "BESPOKE",
    priceLabel: "By Approval Only",
    depositRule: "Bespoke multi-stage settlement terms",
    commissionOrRoyalty: "Lowest ecosystem fees across all 4 divisions",
    highlights: [
      "Direct founder-desk introductions & private viewings",
      "Bespoke member offers & priority Silicon Lab R&D advisory",
      "Preferred 2% commercial publishing tier in Games Studio"
    ]
  }
];

export const SELLER_MEMBERSHIP_TIERS: MembershipTierSpec[] = [
  {
    code: "standard_seller",
    name: "Standard Seller",
    badge: "FREE LISTING",
    priceLabel: "â‚¹0 Upfront",
    depositRule: "Receives verified 10%+ buyer booking holds via RAYSTRA",
    commissionOrRoyalty: "5% standard success fee (or negotiated agreement)",
    highlights: [
      "Submit unlimited luxury assets & AI compute hardware for admin review",
      "Protected against non-serious buyers via 10%+ booking deposit flow",
      "Custom negotiated fee agreements supported per category or listing"
    ]
  },
  {
    code: "signature_seller",
    name: "Signature Seller",
    badge: "GROWTH TIER",
    priceLabel: "Verified Partner",
    depositRule: "Fast-track deposit clearance & priority closing desk",
    commissionOrRoyalty: "3% preferred success fee",
    highlights: [
      "Create Member-Exclusive Offers directly for Signature/Obsidian buyers",
      "Priority approval queue and verified seller trust badge",
      "Dedicated buyer qualification before private viewings"
    ]
  },
  {
    code: "private_partner",
    name: "Private Partner",
    badge: "INSTITUTIONAL",
    priceLabel: "Enterprise / Fleet",
    depositRule: "Custom milestone & institutional settlement workflow",
    commissionOrRoyalty: "2% institutional success fee",
    highlights: [
      "Designed for dealerships, charter fleets, M&A desks & GPU data centers",
      "Full access to Member-Exclusive Offers & private buyer allocations",
      "Dedicated RAYSTRA closing & legal coordination"
    ]
  }
];

export const GAMES_PUBLISHING_TIERS: MembershipTierSpec[] = [
  {
    code: "free_builder",
    name: "Free Builder",
    badge: "BUILD FREE",
    priceLabel: "â‚¹0 Forever",
    depositRule: "No card required",
    commissionOrRoyalty: "0% (Personal / prototype use)",
    highlights: [
      "Unlimited 3D PBR & 2D game creation in RAYSTRA Games Studio",
      "Free AI Game Agent + Poly Haven CC0 3D library + local HTML5 test export",
      "Build and iterate freely until ready for commercial launch"
    ]
  },
  {
    code: "indie_launch",
    name: "Indie Commercial Launch",
    badge: "PAY AS YOU EARN",
    priceLabel: "â‚¹0 Upfront",
    depositRule: "Commercial release license",
    commissionOrRoyalty: "5% of gross game earnings",
    highlights: [
      "Publish playable games publicly on RAYSTRA Game Center",
      "Zero upfront launch cost â€” RAYSTRA earns only when your game earns",
      "Standard monetization & analytics dashboard"
    ]
  },
  {
    code: "studio_pro",
    name: "RAYSTRA Studio Pro",
    badge: "LOWEST ROYALTY",
    priceLabel: "Pro Membership",
    depositRule: "Priority commercial release",
    commissionOrRoyalty: "2% of gross game earnings",
    highlights: [
      "Keep 98% of commercial game revenue (only 2% platform share)",
      "Featured placement in RAYSTRA Game Center & cloud project sync",
      "Priority AI compute allocation & verified studio badge"
    ]
  }
];