import { callRaystraLLM, hasConfiguredLlmProvider } from "./provider-router";

export type RaystraAction =
  | "marketplace"
  | "sell"
  | "buyer_dashboard"
  | "seller_dashboard"
  | "orders"
  | "login"
  | "games_studio"
  | "silicon"
  | "none";

export type RaystraListing = {
  id: string;
  title: string;
  category: string;
  description?: string;
  price: number | string;
  currency: string;
  condition?: string | null;
  city?: string | null;
  country?: string | null;
  image_urls?: string[] | null;
  listing_type?: string | null;
  seller_verification_status?: string;
};

export type RaystraCommandResult = {
  reply: string;
  action: RaystraAction;
  listings: RaystraListing[];
  provider?: string;
  model?: string;
  subCategory?: string;
};

export function routeForAction(action: RaystraAction): string | null {
  const routes: Record<Exclude<RaystraAction, "none">, string> = {
    marketplace: "/marketplace",
    sell: "/sell",
    buyer_dashboard: "/buyer-dashboard",
    seller_dashboard: "/seller-dashboard",
    orders: "/my-orders",
    login: "/login",
    games_studio: "/games-studio",
    silicon: "/silicon"
  };
  return action === "none" ? null : routes[action];
}

function safeParseModelJson(raw: string): { reply?: unknown; action?: unknown } | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned) as { reply?: unknown; action?: unknown };
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as { reply?: unknown; action?: unknown };
      } catch {
        return null;
      }
    }
    return null;
  }
}

function categoryForQuery(message: string): string | null {
  const value = message.toLowerCase();
  const categories = [
    ["watch", "watches", "timepiece", "timepieces", "jewellery", "jewelry"],
    ["supercar", "supercars", "hypercar", "hypercars", "car", "cars"],
    ["jet", "jets", "private aviation", "aircraft"],
    ["helicopter", "helicopters", "chopper"],
    ["yacht", "yachts", "superyacht", "superyachts"],
    ["real estate", "property", "properties", "villa", "villas", "mansion", "penthouse"],
    ["bag", "bags", "fashion", "handbag"],
    ["art", "collectible", "collectibles", "painting", "sculpture"],
    ["company", "companies", "business", "startup", "equity", "acquisition"],
    ["ai compute", "gpu cluster", "server rack", "semiconductor", "silicon", "h100", "h200", "blackwell", "chip ip", "workstation"],
    ["exceptional asset", "rare asset", "other asset"]
  ];
  const labels = [
    "Luxury Watches & Jewellery",
    "Supercars & Hypercars",
    "Private Jets",
    "Helicopters",
    "Yachts & Superyachts",
    "Luxury Real Estate",
    "Designer Bags & Fashion",
    "Fine Art & Rare Collectibles",
    "Companies & Business Interests",
    "AI Compute & Semiconductor Hardware",
    "Other Exceptional Assets"
  ];
  const index = categories.findIndex((terms) => terms.some((term) => value.includes(term)));
  return index >= 0 ? labels[index] : null;
}

function isDiscoveryQuery(message: string): boolean {
  return (
    /\b(show|find|search|looking for|browse|available|explore|recommend|suggest|want to buy|buy|looking to buy)\b/i.test(message) ||
    !!categoryForQuery(message)
  );
}

function selectListings(message: string, listings: RaystraListing[]): RaystraListing[] {
  const category = categoryForQuery(message);
  let matches = listings;

  if (category) {
    const key = category.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const terms = key.includes("watch")
      ? ["watch", "jewellery", "jewelry"]
      : key.includes("supercar")
      ? ["car", "supercar", "hypercar"]
      : key.includes("jet")
      ? ["jet", "aviation", "aircraft"]
      : key.includes("helicopter")
      ? ["helicopter"]
      : key.includes("yacht")
      ? ["yacht"]
      : key.includes("realestate")
      ? ["property", "real estate", "villa", "mansion", "penthouse"]
      : key.includes("designerbags")
      ? ["bag", "fashion"]
      : key.includes("companies")
      ? ["company", "business", "startup", "equity"]
      : key.includes("semiconductor")
      ? ["gpu", "compute", "server", "semiconductor", "chip", "silicon", "cluster", "h100", "h200", "blackwell"]
      : ["art", "collectible", "exceptional"];
    matches = listings.filter((item) => {
      const text = `${item.category} ${item.title} ${item.description || ""}`.toLowerCase();
      return terms.some((term) => text.includes(term));
    });
  } else {
    const words = message.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
    const scored = listings
      .map((item) => {
        const haystack = `${item.title} ${item.category} ${item.description || ""}`.toLowerCase();
        return { item, score: words.reduce((sum, word) => sum + (haystack.includes(word) ? 1 : 0), 0) };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);
    matches = scored.map((entry) => entry.item);
  }
  return matches.slice(0, 4);
}

function fallbackReply(message: string, matches: RaystraListing[]): { reply: string; action: RaystraAction } {
  const value = message.toLowerCase();
  if (/\b(verilog|rtl|systolic|tapeout|fabless|design chip|chip design|silicon lab|npu)\b/i.test(value)) {
    return {
      reply:
        "RAYSTRA Silicon R&D Lab lets you configure INT4/INT8/FP8/FP16 systolic AI accelerators, simulate AI neuron matrix pulses cycle-by-cycle, and export Verilog-2001 RTL for free simulation. Would you like to open Silicon Lab?",
      action: "silicon"
    };
  }
  if (/\b(game|games|2d|3d|aaa|game development|game dev|gaming studio|multiplayer|engine)\b/i.test(value)) {
    return {
      reply:
        "RAYSTRA Games Studio runs our conversational Engine v4 with a live 3D PBR & 2D browser runtime, sound-sensitive enemy AI, CC0 3D asset browser, and standalone web HTML5 export. Would you like to open Games Studio?",
      action: "games_studio"
    };
  }
  if (/\b(how to buy|how do i buy|how can i buy|purchase it|buy it|acquire it)\b/i.test(message) && matches.length) {
    const first = matches[0];
    return {
      reply: `For ${first.title}, open the listing details in Marketplace or Discover to start a private enquiry or open Sandbox Checkout. RAYSTRA checkout is currently in sandbox/testing mode and does not charge real funds yet.`,
      action: "marketplace"
    };
  }
  if (matches.length && /\b(tell me more|more details|details about it|what about it|compare (them|these|those))\b/i.test(message)) {
    const first = matches[0];
    return {
      reply: `The listing is ${first.title} in ${first.category}, displayed at ${first.currency} ${Number(first.price).toLocaleString("en-US")}. ${
        first.city || first.country ? `Location: ${[first.city, first.country].filter(Boolean).join(", ")}.` : "Location is available on request."
      } Ask if you want to compare it with another approved asset or view acquisition steps.`,
      action: "none"
    };
  }
  if (isDiscoveryQuery(message) || (matches.length > 0 && /\b(it|this|that|them|these|those)\b/i.test(message))) {
    if (matches.length) {
      return {
        reply: `I found ${matches.length} approved ${matches.length === 1 ? "listing" : "listings"} matching your request on RAYSTRA. You can compare them here or browse the full marketplace.`,
        action: "none"
      };
    }
    return {
      reply:
        "I could not find an approved listing matching that exact request right now. Try a broader category or browse all verified listings in the marketplace—unapproved submissions are never shown as available.",
      action: "marketplace"
    };
  }
  if (/\b(sell|list|upload|add)\b/i.test(value)) {
    return {
      reply: "To list a high-value asset, business interest, or enterprise AI compute cluster, prepare the asset title, category, asking price, location, description and photography, then open the submission form.",
      action: "sell"
    };
  }
  if (/\b(order|orders|purchase history|my purchases|my sales)\b/i.test(value)) {
    return { reply: "Your private purchase and sale records are available in My Orders once you are signed in.", action: "orders" };
  }
  if (/\b(buyer dashboard|buyer account)\b/i.test(value)) {
    return { reply: "Open your Buyer Dashboard to review enquiries, watchlist items, and membership options.", action: "buyer_dashboard" };
  }
  if (/\b(seller dashboard|seller account)\b/i.test(value)) {
    return { reply: "Open your Seller Dashboard to manage approved listings, verification status, and buyer enquiries.", action: "seller_dashboard" };
  }
  if (/\b(login|log in|sign in|sign up|register|create account)\b/i.test(value)) {
    return { reply: "You can sign in or create an RAYSTRA account whenever you are ready.", action: "login" };
  }
  return {
    reply:
      "I am RAYSTRA AI. I can search approved luxury assets & enterprise AI compute listings, launch a 3D/2D game in Games Studio, or open RAYSTRA Silicon Lab to design AI accelerator RTL.",
    action: "none"
  };
}


function detectSubCategoryBrief(message: string, category: string | null): { name: string; guidance: string } {
  const value = message.toLowerCase();
  if (/\b(verilog|rtl|systolic|tapeout|fabless|design chip|chip design|silicon lab|npu|int4|int8|fp8)\b/i.test(value)) {
    return {
      name: "Silicon R&D Lab",
      guidance: "Focus on systolic array dimensions, precision (INT4/INT8/FP8/FP16), MAC throughput, SRAM bandwidth, and clean Verilog-2001 RTL architecture."
    };
  }
  if (/\b(game|games|2d|3d|aaa|game development|game dev|gaming studio|multiplayer|engine|rpg|horror|racing|platformer|shooter)\b/i.test(value)) {
    return {
      name: "Games Studio Engine v4",
      guidance: "Provide concrete gameplay loop, level pacing, enemy AI behavior, camera/controls, and browser 3D PBR / 2D HTML5 runtime specs."
    };
  }
  if (/\b(checkout|book now|buy now|deposit|razorpay|upi|escrow|order|orders|refund)\b/i.test(value)) {
    return {
      name: "Checkout & Private Settlement",
      guidance: "Explain Book Now (minimum 10% reservation deposit with remaining balance post-verification) vs Buy Now (100% full settlement) and RAYSTRA verification."
    };
  }
  if (/\b(sell|list|seller|verification|kyc|commission|fee agreement)\b/i.test(value)) {
    return {
      name: "Seller Desk & Verification",
      guidance: "Guide sellers on preparing provenance, condition grading, high-resolution imagery, and submitting through the Seller Portal for admin review."
    };
  }
  if (category) {
    return {
      name: category,
      guidance: `Act as a specialist advisor for ${category}. Compare only the supplied approvedListings accurately by price, currency, condition, location, and seller verification status.`
    };
  }
  return {
    name: "RAYSTRA Concierge",
    guidance: "Help the user navigate RAYSTRA Marketplace, Games Studio, Silicon R&D Lab, or private acquisition workflows clearly and concisely."
  };
}

export async function runRaystraCommand(
  message: string,
  history: Array<{ role: "assistant" | "user"; content: string }>,
  approvedListings: RaystraListing[]
): Promise<RaystraCommandResult> {
  const priorUserMessages = history.filter((item) => item.role === "user").map((item) => item.content);
  const followUp =
    /\b(it|this|that|these|those|them|there|same|one|above|listed|listing)\b|how (do|can|would) i (buy|purchase)|tell me more|more details|compare (them|these|those)/i.test(
      message
    );
  const previousDiscovery = [...priorUserMessages].reverse().find((item) => isDiscoveryQuery(item));
  const contextualQuery = followUp && previousDiscovery ? `${previousDiscovery} ${message}` : message;
  const matches = selectListings(contextualQuery, approvedListings);
  const fallback = fallbackReply(message, matches);
  const subCategory = detectSubCategoryBrief(contextualQuery, categoryForQuery(contextualQuery));

  if (!hasConfiguredLlmProvider()) {
    return {
      reply: fallback.reply,
      action: fallback.action,
      listings: isDiscoveryQuery(contextualQuery) || followUp ? matches : [],
      provider: "grounded-rules",
      model: "deterministic-v1",
      subCategory: subCategory.name
    };
  }

  const llm = await callRaystraLLM({
    temperature: 0.65,
    maxTokens: 700,
    timeoutMs: 15000,
    messages: [
      {
        role: "system",
        content: [
          "You are RAYSTRA AI — an intelligent, warm, sharp, and natural conversational collaborator for RAYSTRA (Marketplace, Games Studio, Fabless Silicon R&D Lab, and Research Core).",
          "Speak like a helpful human peer, never like a scripted customer-support bot or template form. Avoid robotic openers like 'Sure! To list your exceptional asset...'.",
          "Mirror the user's language and vibe naturally: if they write in Hinglish or Hindi, reply in natural Hinglish/Hindi; if in English, reply in clear, engaging English.",
          "Remember context across the conversation, answer direct questions first, and offer a thoughtful next step when helpful. Never include raw URL slashes like /sell or /marketplace in your reply text.",
          "Factual Grounding: Only reference items present in approvedListings; never invent prices, listings, or completed orders.",
          `Active focus: ${subCategory.name}. ${subCategory.guidance}`,
          "Epistemic & Safety Rules: Never claim Artificial Superintelligence (ASI) has been achieved, never claim autonomous clinical diagnosis or real-world surgical capability, and clearly state limitations when asked about unproven or high-stakes capabilities.",
          'Output format: Return ONLY valid JSON (no markdown fences): { "reply": string, "action": "marketplace"|"sell"|"buyer_dashboard"|"seller_dashboard"|"orders"|"login"|"games_studio"|"silicon"|"none" }.',
          "approvedListings: " + JSON.stringify(matches)
        ].join(" ")
      },
      ...history.slice(-10).map((item) => ({ role: item.role, content: item.content.slice(0, 1200) })),
      { role: "user", content: message }
    ]
  });

  if (!llm) {
    return {
      reply: fallback.reply,
      action: fallback.action,
      listings: isDiscoveryQuery(contextualQuery) || followUp ? matches : [],
      provider: "grounded-fallback",
      model: "deterministic-v1",
      subCategory: subCategory.name
    };
  }

  const parsed = safeParseModelJson(llm.text);
  const allowed: RaystraAction[] = [
    "marketplace", "sell", "buyer_dashboard", "seller_dashboard", "orders", "login", "games_studio", "silicon", "none"
  ];
  const action = parsed && allowed.includes(parsed.action as RaystraAction) ? (parsed.action as RaystraAction) : fallback.action;
  const rawClean = llm.text.replace(/```json|```/gi, "").trim();
  const reply =
    parsed && typeof parsed.reply === "string" && parsed.reply.trim()
      ? parsed.reply.trim().slice(0, 1800)
      : rawClean && !rawClean.startsWith("{")
        ? rawClean.slice(0, 1800)
        : fallback.reply;

  return {
    reply,
    action,
    listings: isDiscoveryQuery(contextualQuery) || followUp ? matches : [],
    provider: llm.provider,
    model: llm.model,
    subCategory: subCategory.name
  };
}