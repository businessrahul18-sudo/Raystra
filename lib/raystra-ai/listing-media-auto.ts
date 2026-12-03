import { buildBlenderWorkflowPlan } from "./blender-workflows";
import { resolvePresetForMode } from "./wangp-engine";

export type ListingMediaInput = {
  id?: string;
  title?: string;
  category?: string;
  city?: string;
  country?: string;
  price?: number | string | null;
  currency?: string | null;
  image_urls?: string[] | null;
};

export function attachAutoListingMedia<T extends ListingMediaInput>(listing: T) {
  const title = String(listing.title || "Raystra Asset");
  const category = String(listing.category || "Asset");
  const location = [listing.city, listing.country].filter(Boolean).join(", ");
  const images = Array.isArray(listing.image_urls) ? listing.image_urls.filter(Boolean) : [];
  const isRealEstate = /real estate|home|house|villa|apartment|penthouse|property/i.test(`${category} ${title}`);

  const orbit360 = buildBlenderWorkflowPlan({
    workflow: "marketplace-360",
    prompt: `360 degree showcase for ${title}`,
    title,
    category,
    location,
    price: listing.price ?? undefined,
    currency: listing.currency ?? undefined,
    imageUrls: images,
    frameCount: 120,
    fps: 30,
  });

  const povTour = buildBlenderWorkflowPlan({
    workflow: isRealEstate ? "real-estate-pov" : "marketplace-360",
    prompt: `4K Ultra HD ${isRealEstate ? "Home POV walkthrough" : "Asset POV inspection"} for ${title}`,
    title,
    category,
    location,
    price: listing.price ?? undefined,
    currency: listing.currency ?? undefined,
    imageUrls: images,
    frameCount: 240,
    fps: 30,
  });

  const adShowcase = buildBlenderWorkflowPlan({
    workflow: "listing-ad-video",
    prompt: `4K promotional listing ad video for ${title}`,
    title,
    category,
    location,
    price: listing.price ?? undefined,
    currency: listing.currency ?? undefined,
    imageUrls: images,
    frameCount: 300,
    fps: 30,
  });

  return {
    ...listing,
    raystraMedia: {
      has360View: true,
      hasPovTour: true,
      hasAdShowcase: true,
      isRealEstatePov: isRealEstate,
      orbit360Shots: orbit360.shots,
      povShots: povTour.shots,
      adShots: adShowcase.shots,
      wangpAutomation: {
        engine: "WanGP",
        repo: "https://github.com/deepbeepmeep/WanGP.git",
        freeForSeller: true,
        sourceImagesCount: images.length,
        view360Job: {
          mode: "listing_360" as const,
          preset: resolvePresetForMode("listing_360", "360_orbit"),
          resolution: "1920x1080",
          fps: 30,
          sourceImages: images,
        },
        pov4kAdVideoJob: {
          mode: "listing_pov_4k" as const,
          preset: resolvePresetForMode("listing_pov_4k", "pov_4k_walkthrough"),
          resolution: "3840x2160",
          fps: 30,
          sourceImages: images,
        },
      },
    },
  };
}