import { NextResponse } from "next/server";
import { storeSemanticFact } from "@/lib/raystra-ai/memory/store";
import { searchArxivPapers } from "@/lib/raystra-ai/research/arxiv";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    const maxResults = Number.isFinite(Number(body?.maxResults)) ? Number(body.maxResults) : 5;
    const saveToMemory = Boolean(body?.saveToMemory);

    if (!query || query.length > 400) {
      return NextResponse.json({ error: "Provide a scientific research query under 400 characters." }, { status: 400 });
    }

    const papers = await searchArxivPapers(query, maxResults);
    const savedIds: string[] = [];

    if (saveToMemory && papers.length > 0) {
      for (const paper of papers.slice(0, 3)) {
        const stored = await storeSemanticFact({
          topic: query,
          claim: `${paper.title} (${paper.published.slice(0, 10)}): ${paper.summary.slice(0, 420)}`,
          epistemic_status: "hypothesis",
          source_url: paper.url,
          confidence: 0.7,
          tags: ["arxiv", "literature"]
        });
        if (stored.record.id) savedIds.push(stored.record.id);
      }
    }

    return NextResponse.json({
      query,
      repository: "arxiv",
      count: papers.length,
      epistemicNote: "Preprints on arXiv are tagged as 'hypothesis' until peer-reviewed or formally verified.",
      savedToMemoryCount: savedIds.length,
      papers
    });
  } catch (error) {
    console.error("RAYSTRA scientific research error:", error);
    return NextResponse.json({ error: "Scientific literature lookup failed." }, { status: 502 });
  }
}