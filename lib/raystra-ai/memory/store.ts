import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type SemanticStatus = "established_fact" | "verified_symbolic" | "hypothesis" | "open_question";

export type EpisodicRecord = {
  id?: string;
  session_id: string;
  user_id?: string | null;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  provider?: string;
  model?: string;
  epistemic_tag?: string;
  metadata?: Record<string, unknown>;
  created_at?: string;
};

export type SemanticRecord = {
  id?: string;
  topic: string;
  claim: string;
  epistemic_status: SemanticStatus;
  source_url?: string | null;
  confidence: number;
  tags?: string[];
  created_at?: string;
};

export type ProceduralRecord = {
  id?: string;
  name: string;
  domain: string;
  procedure_json: Record<string, unknown>;
  verified: boolean;
  version?: number;
  created_at?: string;
};

const fallbackEpisodic: EpisodicRecord[] = [];
const fallbackSemantic: SemanticRecord[] = [];
const fallbackProcedural: ProceduralRecord[] = [];

function getAdminSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function recordEpisodicEvent(entry: EpisodicRecord): Promise<{ backend: "supabase" | "ephemeral"; record: EpisodicRecord }> {
  const clean: EpisodicRecord = {
    session_id: entry.session_id.slice(0, 120) || "default",
    user_id: entry.user_id ?? null,
    role: entry.role,
    content: entry.content.slice(0, 4000),
    provider: entry.provider ?? "unknown",
    model: entry.model ?? "unknown",
    epistemic_tag: entry.epistemic_tag ?? "UNVERIFIED_NEURAL",
    metadata: entry.metadata ?? {}
  };

  const db = getAdminSupabase();
  if (db) {
    const { data, error } = await db.from("raystra_episodic_memory").insert(clean).select().single();
    if (!error && data) return { backend: "supabase", record: data as EpisodicRecord };
  }

  const local: EpisodicRecord = { ...clean, id: `ep-${Date.now()}`, created_at: new Date().toISOString() };
  fallbackEpisodic.unshift(local);
  if (fallbackEpisodic.length > 200) fallbackEpisodic.pop();
  return { backend: "ephemeral", record: local };
}

export async function recallEpisodicMemory(sessionId = "default", limit = 12): Promise<{ backend: "supabase" | "ephemeral"; items: EpisodicRecord[] }> {
  const safeLimit = Math.max(1, Math.min(50, limit));
  const db = getAdminSupabase();
  if (db) {
    const { data, error } = await db
      .from("raystra_episodic_memory")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (!error && Array.isArray(data)) return { backend: "supabase", items: data as EpisodicRecord[] };
  }
  return { backend: "ephemeral", items: fallbackEpisodic.filter((x) => x.session_id === sessionId).slice(0, safeLimit) };
}

export async function storeSemanticFact(entry: SemanticRecord): Promise<{ backend: "supabase" | "ephemeral"; record: SemanticRecord }> {
  const clean: SemanticRecord = {
    topic: entry.topic.trim().slice(0, 160),
    claim: entry.claim.trim().slice(0, 2000),
    epistemic_status: entry.epistemic_status,
    source_url: entry.source_url?.trim().slice(0, 500) || null,
    confidence: Math.max(0, Math.min(1, Number(entry.confidence) || 0.5)),
    tags: Array.isArray(entry.tags) ? entry.tags.slice(0, 10).map((t) => String(t).slice(0, 40)) : []
  };

  const db = getAdminSupabase();
  if (db) {
    const { data, error } = await db.from("raystra_semantic_memory").insert(clean).select().single();
    if (!error && data) return { backend: "supabase", record: data as SemanticRecord };
  }

  const local: SemanticRecord = { ...clean, id: `sem-${Date.now()}`, created_at: new Date().toISOString() };
  fallbackSemantic.unshift(local);
  if (fallbackSemantic.length > 200) fallbackSemantic.pop();
  return { backend: "ephemeral", record: local };
}

export async function searchSemanticMemory(query: string, limit = 8): Promise<{ backend: "supabase" | "ephemeral"; items: SemanticRecord[] }> {
  const q = query.trim();
  const safeLimit = Math.max(1, Math.min(30, limit));
  const db = getAdminSupabase();
  if (db) {
    let req = db.from("raystra_semantic_memory").select("*").order("created_at", { ascending: false }).limit(safeLimit);
    if (q) req = req.or(`topic.ilike.%${q.replace(/[%_,]/g, "")}%,claim.ilike.%${q.replace(/[%_,]/g, "")}%`);
    const { data, error } = await req;
    if (!error && Array.isArray(data)) return { backend: "supabase", items: data as SemanticRecord[] };
  }
  const lower = q.toLowerCase();
  const filtered = lower
    ? fallbackSemantic.filter((x) => x.topic.toLowerCase().includes(lower) || x.claim.toLowerCase().includes(lower))
    : fallbackSemantic;
  return { backend: "ephemeral", items: filtered.slice(0, safeLimit) };
}

export async function saveProceduralSkill(entry: ProceduralRecord): Promise<{ backend: "supabase" | "ephemeral"; record: ProceduralRecord }> {
  const clean: ProceduralRecord = {
    name: entry.name.trim().slice(0, 120),
    domain: entry.domain.trim().slice(0, 80),
    procedure_json: entry.procedure_json,
    verified: Boolean(entry.verified),
    version: Math.max(1, Number(entry.version) || 1)
  };

  const db = getAdminSupabase();
  if (db) {
    const { data, error } = await db.from("raystra_procedural_memory").upsert(clean, { onConflict: "name" }).select().single();
    if (!error && data) return { backend: "supabase", record: data as ProceduralRecord };
  }

  const idx = fallbackProcedural.findIndex((p) => p.name === clean.name);
  const local: ProceduralRecord = { ...clean, id: `proc-${Date.now()}`, created_at: new Date().toISOString() };
  if (idx >= 0) fallbackProcedural[idx] = local;
  else fallbackProcedural.unshift(local);
  return { backend: "ephemeral", record: local };
}