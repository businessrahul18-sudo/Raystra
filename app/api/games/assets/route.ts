import { NextResponse } from "next/server";

type PolyHavenModelEntry = {
  slug: string;
  name: string;
  categories: string[];
  tags: string[];
  thumb: string;
};

let cachedCatalog: { expiresAt: number; items: PolyHavenModelEntry[] } | null = null;

async function getPolyHavenModels(): Promise<PolyHavenModelEntry[]> {
  if (cachedCatalog && Date.now() < cachedCatalog.expiresAt) {
    return cachedCatalog.items;
  }

  const response = await fetch("https://api.polyhaven.com/assets?t=models", {
    headers: { "User-Agent": "AUREVANT-Engine/4.0 (CC0-Asset-Browser)" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`Poly Haven catalog returned ${response.status}`);

  const raw = (await response.json()) as Record<string, { name?: string; categories?: string[]; tags?: string[] }>;
  const items: PolyHavenModelEntry[] = Object.entries(raw).map(([slug, meta]) => ({
    slug,
    name: meta?.name || slug.replace(/_/g, " "),
    categories: Array.isArray(meta?.categories) ? meta.categories : [],
    tags: Array.isArray(meta?.tags) ? meta.tags : [],
    thumb: `https://cdn.polyhaven.com/asset_img/thumbs/${encodeURIComponent(slug)}.png?width=256`
  }));

  cachedCatalog = { expiresAt: Date.now() + 15 * 60_000, items };
  return items;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug")?.trim();

    if (slug) {
      if (!/^[a-z0-9_-]{1,80}$/i.test(slug)) {
        return NextResponse.json({ error: "Invalid model slug." }, { status: 400 });
      }
      const res = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(slug)}`, {
        headers: { "User-Agent": "AUREVANT-Engine/4.0 (CC0-Asset-Browser)" },
        signal: AbortSignal.timeout(12000),
        cache: "no-store"
      });
      if (!res.ok) throw new Error(`Poly Haven files returned ${res.status}`);
      const files = (await res.json()) as Record<string, any>;
      const gltfUrl =
        files?.gltf?.["1k"]?.gltf?.url ||
        files?.gltf?.["2k"]?.gltf?.url ||
        files?.gltf?.["4k"]?.gltf?.url ||
        null;

      if (!gltfUrl) {
        return NextResponse.json({ error: "No glTF download found for this model." }, { status: 404 });
      }
      return NextResponse.json({
        slug,
        gltfUrl,
        resolution: files?.gltf?.["1k"]?.gltf?.url ? "1k" : "2k",
        license: "CC0 1.0 Public Domain (Commercial use allowed)"
      });
    }

    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const all = await getPolyHavenModels();
    const filtered = q
      ? all.filter((m) => `${m.name} ${m.slug} ${m.categories.join(" ")} ${m.tags.join(" ")}`.toLowerCase().includes(q))
      : all;

    return NextResponse.json({
      source: "Poly Haven CC0 Open API",
      total: filtered.length,
      items: filtered.slice(0, 12)
    });
  } catch (error) {
    if (error && typeof error === "object" && (error as { digest?: string }).digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    console.error("Poly Haven CC0 asset proxy error:", error);
    return NextResponse.json({ error: "Could not reach the Poly Haven CC0 3D library right now." }, { status: 502 });
  }
}