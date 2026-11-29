import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query || query.length > 3000) {
      return NextResponse.json({ error: "Please provide a short historical research brief (up to 3,000 characters)." }, { status: 400 });
    }

    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: "Historical research is not configured yet. Add TAVILY_API_KEY to .env.local, restart the server, then approve the research again. No research was performed."
      }, { status: 503 });
    }

    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, query, search_depth: "advanced", topic: "general", max_results: 6, include_answer: true, include_raw_content: false }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      console.error("AUREVANT historical research provider returned", response.status);
      return NextResponse.json({ error: "The research provider could not complete this search. Please try again later." }, { status: 502 });
    }
    const data = await response.json();
    const sources = Array.isArray(data.results) ? data.results.slice(0, 6).map((item: any) => ({
      title: typeof item.title === "string" ? item.title.slice(0, 240) : "Historical source",
      url: typeof item.url === "string" ? item.url : "",
      content: typeof item.content === "string" ? item.content.slice(0, 1200) : ""
    })).filter((item: {url:string}) => item.url.startsWith("https://") || item.url.startsWith("http://")) : [];
    return NextResponse.json({ summary: typeof data.answer === "string" ? data.answer.slice(0, 4000) : "Review the listed source extracts and verify key claims before using them in your game.", sources });
  } catch (error) {
    console.error("AUREVANT historical research failed:", error);
    return NextResponse.json({ error: "Historical research failed. Please retry." }, { status: 500 });
  }
}
