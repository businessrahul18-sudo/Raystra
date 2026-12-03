import type { EngineAsset, EngineEntity, EngineProject } from "./types";

type CuratedPolyAsset = {
  slug: string;
  name: string;
  match: RegExp;
  kinds: EngineEntity["kind"][];
};

const CURATED_CC0_ASSETS: CuratedPolyAsset[] = [
  { slug: "wooden_crate_01", name: "CC0 Wooden Physics Crate", match: /crate|box|cargo|wood/i, kinds: ["prop"] },
  { slug: "steel_drum_01", name: "CC0 Steel Hazard Barrel", match: /barrel|drum|hazard|fuel/i, kinds: ["prop"] },
  { slug: "street_lamp_01", name: "CC0 Boulevard Streetlamp", match: /lamp|light|lantern|torch|flood/i, kinds: ["light"] },
  { slug: "traffic_cone_01", name: "CC0 Traffic Barrier Cone", match: /cone|barrier|roadside|pylon/i, kinds: ["prop"] },
  { slug: "pine_tree_01", name: "CC0 Forest Pine Tree", match: /tree|pine|palm|forest|foliage|canopy/i, kinds: ["decoration"] },
  { slug: "boulder_01", name: "CC0 Terrain Boulder", match: /rock|stone|boulder|ruin|shrine/i, kinds: ["decoration", "prop"] },
  { slug: "treasure_chest_01", name: "CC0 Mission Intel Case", match: /case|vault|key|chest|intel|drive|treasure/i, kinds: ["collectible"] },
  { slug: "park_bench_01", name: "CC0 Street Park Bench", match: /bench|seat|plaza|furniture/i, kinds: ["prop", "decoration"] },
];

const resolvedUrlCache = new Map<string, string | null>();

async function resolvePolyHavenGltfUrl(slug: string): Promise<string | null> {
  if (resolvedUrlCache.has(slug)) return resolvedUrlCache.get(slug) ?? null;
  try {
    const res = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(slug)}`, {
      headers: { "User-Agent": "RAYSTRA-Engine/5.0 (AAA-Asset-Agent)" },
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) {
      resolvedUrlCache.set(slug, null);
      return null;
    }
    const files = (await res.json()) as Record<string, Record<string, { gltf?: { url?: string } }>>;
    const url = files?.gltf?.["1k"]?.gltf?.url || files?.gltf?.["2k"]?.gltf?.url || null;
    resolvedUrlCache.set(slug, url);
    return url;
  } catch {
    resolvedUrlCache.set(slug, null);
    return null;
  }
}

export async function enrichProjectWithCC0Assets(
  project: EngineProject
): Promise<{ project: EngineProject; attachedCount: number; catalogNames: string[] }> {
  const needed = new Map<string, CuratedPolyAsset>();

  for (const entity of project.entities) {
    if (entity.kind === "player" || entity.kind === "npc" || entity.kind === "enemy" || entity.kind === "vehicle" || entity.kind === "building" || entity.kind === "terrain") {
      continue;
    }
    const matched = CURATED_CC0_ASSETS.find(
      (a) => a.kinds.includes(entity.kind) && a.match.test(entity.name)
    );
    if (matched) needed.set(matched.slug, matched);
  }

  const slugs = Array.from(needed.values()).slice(0, 6);
  const resolvedPairs = await Promise.all(
    slugs.map(async (item) => ({ item, url: await resolvePolyHavenGltfUrl(item.slug) }))
  );

  const urlBySlug = new Map<string, string>();
  const newAssets: EngineAsset[] = [...(Array.isArray(project.assets) ? project.assets : [])];
  const existingAssetIds = new Set(newAssets.map((a) => a.id));

  for (const { item, url } of resolvedPairs) {
    const assetId = `cc0_${item.slug}`;
    if (url) urlBySlug.set(item.slug, url);
    if (!existingAssetIds.has(assetId)) {
      existingAssetIds.add(assetId);
      newAssets.push({
        id: assetId,
        name: item.name,
        mimeType: "model/gltf+json",
        size: 1024 * 420,
        dataUrl: url || `https://cdn.polyhaven.com/asset_img/thumbs/${encodeURIComponent(item.slug)}.png?width=256`,
        category: "model",
      });
    }
  }

  let attachedCount = 0;
  const updatedEntities = project.entities.map((entity) => {
    if (entity.assetUrl) return entity;
    const matched = CURATED_CC0_ASSETS.find(
      (a) => a.kinds.includes(entity.kind) && a.match.test(entity.name)
    );
    const gltfUrl = matched ? urlBySlug.get(matched.slug) : undefined;
    if (!gltfUrl) return entity;
    attachedCount += 1;
    return { ...entity, mesh: "gltf" as const, assetUrl: gltfUrl };
  });

  return {
    project: { ...project, entities: updatedEntities, assets: newAssets },
    attachedCount,
    catalogNames: slugs.map((s) => s.name),
  };
}