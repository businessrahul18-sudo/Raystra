export type ResearchPaper = {
  id: string;
  title: string;
  summary: string;
  authors: string[];
  published: string;
  url: string;
  source: "arxiv";
};

function decodeXml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function searchArxivPapers(query: string, maxResults = 5): Promise<ResearchPaper[]> {
  const safeMax = Math.max(1, Math.min(10, maxResults));
  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${safeMax}&sortBy=relevance&sortOrder=descending`;

  const response = await fetch(url, {
    headers: { "User-Agent": "RAYSTRA-Research-Core/1.0" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`arXiv API returned HTTP ${response.status}`);
  }

  const xml = await response.text();
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];

  return entries.map((entry) => {
    const id = decodeXml(entry.match(/<id>([\s\S]*?)<\/id>/)?.[1] || "");
    const title = decodeXml(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "Untitled paper");
    const summary = decodeXml(entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || "").slice(0, 900);
    const published = decodeXml(entry.match(/<published>([\s\S]*?)<\/published>/)?.[1] || "");
    const authorMatches = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => decodeXml(m[1]));

    return {
      id,
      title,
      summary,
      authors: authorMatches.slice(0, 6),
      published,
      url: id.startsWith("http") ? id : `https://arxiv.org/abs/${id}`,
      source: "arxiv" as const
    };
  });
}