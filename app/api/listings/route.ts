import { attachAutoListingMedia } from "@/lib/raystra-ai/listing-media-auto";

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AED", "CHF"];
const LISTING_TYPES = ["sale", "rent", "business_sale", "fundraising"];
const RENTAL_PERIODS = ["hourly", "daily", "weekly", "monthly", "yearly"];
const AVAILABILITY_STATUSES = ["available", "unavailable", "coming_soon"];

function positiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function nonNegativeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function positiveInteger(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

export async function GET() {
  try {
    const url = process.env.SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secretKey) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const adminClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await adminClient
      .from("listings")
      .select(
        "id, seller_id, title, category, description, price, currency, condition, city, country, status, created_at, image_urls, listing_type, rental_price, rental_currency, rental_period, security_deposit, minimum_rental_days, availability_status, business_valuation, funding_target, equity_offered_percent"
      )
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Public listings fetch failed:", error.message);
      return NextResponse.json(
        { error: "Could not load listings." },
        { status: 500 }
      );
    }

    const listings = data ?? [];
    const sellerIds = [
      ...new Set(
        listings
          .map((listing) => listing.seller_id)
          .filter((id): id is string => typeof id === "string")
      ),
    ];

    let verificationBySeller = new Map<string, string>();

    if (sellerIds.length > 0) {
      const { data: profiles, error: profileError } = await adminClient
        .from("profiles")
        .select("id, verification_status")
        .in("id", sellerIds);

      if (profileError) {
        console.error(
          "Seller verification lookup failed:",
          profileError.message
        );
      } else {
        verificationBySeller = new Map(
          (profiles ?? []).map((profile) => [
            profile.id,
            profile.verification_status,
          ])
        );
      }
    }

    const publicListings = listings.map((listing) => {
      const { seller_id, ...publicListing } = listing;

      return {
        ...publicListing,
        listing_type: publicListing.listing_type ?? "sale",
        availability_status:
          publicListing.availability_status ?? "available",
        seller_verification_status:
          verificationBySeller.get(seller_id) === "verified"
            ? "verified"
            : "unverified",
      };
    });

    return NextResponse.json({ listings: Array.isArray(publicListings ) ? publicListings .map((row: any) => attachAutoListingMedia(row)) : []});
  } catch (error) {
    console.error("Public listings API error:", error);
    return NextResponse.json(
      { error: "Could not load listings." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "Please log in before submitting a listing." },
        { status: 401 }
      );
    }

    const url = process.env.SUPABASE_URL;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!url || !publishableKey || !secretKey) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    // Verify the logged-in user's Supabase access token.
    const authClient = createClient(url, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";
    const category =
      typeof body.category === "string" ? body.category.trim() : "";
    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const listingType =
      typeof body.listing_type === "string" &&
      LISTING_TYPES.includes(body.listing_type)
        ? body.listing_type
        : "sale";

    const currency =
      typeof body.currency === "string" &&
      CURRENCIES.includes(body.currency)
        ? body.currency
        : "USD";

    const condition =
      typeof body.condition === "string"
        ? body.condition.trim() || null
        : null;

    const city =
      typeof body.city === "string" ? body.city.trim() || null : null;
    const country =
      typeof body.country === "string"
        ? body.country.trim() || null
        : null;

    const imageUrls = Array.isArray(body.image_urls)
      ? body.image_urls
          .filter(
            (imageUrl: unknown): imageUrl is string =>
              typeof imageUrl === "string" &&
              imageUrl.startsWith("https://") &&
              imageUrl.length <= 2048
          )
          .slice(0, 8)
      : [];

    const rentalPrice = positiveNumber(body.rental_price);
    const rentalCurrency =
      typeof body.rental_currency === "string" &&
      CURRENCIES.includes(body.rental_currency)
        ? body.rental_currency
        : null;

    const rentalPeriod =
      typeof body.rental_period === "string" &&
      RENTAL_PERIODS.includes(body.rental_period)
        ? body.rental_period
        : null;

    const securityDeposit = nonNegativeNumber(body.security_deposit);
    const minimumRentalDays = positiveInteger(body.minimum_rental_days);
    const businessValuation = positiveNumber(body.business_valuation);
    const fundingTarget = positiveNumber(body.funding_target);

    const equityOfferedPercent =
      body.equity_offered_percent === null ||
      body.equity_offered_percent === undefined ||
      body.equity_offered_percent === ""
        ? null
        : Number(body.equity_offered_percent);

    const availabilityStatus =
      typeof body.availability_status === "string" &&
      AVAILABILITY_STATUSES.includes(body.availability_status)
        ? body.availability_status
        : "available";

    if (
      !title ||
      title.length > 150 ||
      !category ||
      category.length > 100 ||
      description.length < 20 ||
      description.length > 3000 ||
      (body.currency !== undefined &&
        !CURRENCIES.includes(body.currency))
    ) {
      return NextResponse.json(
        { error: "Please check the listing details and try again." },
        { status: 400 }
      );
    }

    // Keep the existing required price column compatible with marketplace code.
    // Use the relevant amount for each listing type.
    let price = positiveNumber(body.price);

    if (listingType === "rent") {
      price = rentalPrice ?? price;
    } else if (listingType === "business_sale") {
      price = businessValuation ?? price;
    } else if (listingType === "fundraising") {
      price = fundingTarget ?? price;
    }

    if (price === null) {
      return NextResponse.json(
        { error: "Please enter a valid price or target amount." },
        { status: 400 }
      );
    }

    if (
      listingType === "rent" &&
      (!rentalPrice || !rentalCurrency || !rentalPeriod)
    ) {
      return NextResponse.json(
        {
          error:
            "Rental listings need a rental price, currency and rental period.",
        },
        { status: 400 }
      );
    }

    if (listingType === "business_sale" && !businessValuation) {
      return NextResponse.json(
        { error: "Please enter a valid business valuation." },
        { status: 400 }
      );
    }

    if (listingType === "fundraising" && !fundingTarget) {
      return NextResponse.json(
        { error: "Please enter a valid fundraising target." },
        { status: 400 }
      );
    }

    if (
      listingType === "rent" &&
      body.security_deposit != null &&
      body.security_deposit !== "" &&
      securityDeposit === null
    ) {
      return NextResponse.json(
        { error: "Security deposit must be zero or a positive amount." },
        { status: 400 }
      );
    }

    if (
      listingType === "rent" &&
      body.minimum_rental_days != null &&
      body.minimum_rental_days !== "" &&
      minimumRentalDays === null
    ) {
      return NextResponse.json(
        { error: "Minimum rental days must be a positive whole number." },
        { status: 400 }
      );
    }

    if (
      equityOfferedPercent !== null &&
      (!Number.isFinite(equityOfferedPercent) ||
        equityOfferedPercent < 0 ||
        equityOfferedPercent > 100)
    ) {
      return NextResponse.json(
        { error: "Equity offered must be between 0 and 100 percent." },
        { status: 400 }
      );
    }

    if (
      body.availability_status != null &&
      !AVAILABILITY_STATUSES.includes(body.availability_status)
    ) {
      return NextResponse.json(
        { error: "Please select a valid availability status." },
        { status: 400 }
      );
    }

    // Server-only key: never expose this key in client-side code.
    const adminClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const insertPayload = {
      seller_id: authData.user.id,
      title,
      category,
      description,
      price,
      currency,
      condition,
      city,
      country,
      image_urls: imageUrls,
      listing_type: listingType,

      rental_price: listingType === "rent" ? rentalPrice : null,
      rental_currency: listingType === "rent" ? rentalCurrency : null,
      rental_period: listingType === "rent" ? rentalPeriod : null,
      security_deposit:
        listingType === "rent" ? securityDeposit : null,
      minimum_rental_days:
        listingType === "rent" ? minimumRentalDays : null,
      availability_status:
        listingType === "rent" ? availabilityStatus : null,

      business_valuation:
        listingType === "business_sale" ? businessValuation : null,

      funding_target:
        listingType === "fundraising" ? fundingTarget : null,
      equity_offered_percent:
        listingType === "fundraising" ? equityOfferedPercent : null,

      // All new listings must be reviewed by an administrator first.
      status: "pending",
    };

    const { data, error } = await adminClient
      .from("listings")
      .insert(insertPayload)
      .select("id, title, listing_type, status, created_at")
      .single();

    if (error) {
      console.error("Listing insert failed:", error.message);
      return NextResponse.json(
        { error: "We couldn't save this listing. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({ listing: data }, { status: 201 });
  } catch (error) {
    console.error("Listing submission failed:", error);
    return NextResponse.json(
      { error: "Invalid request. Please check your listing details." },
      { status: 400 }
    );
  }
}
