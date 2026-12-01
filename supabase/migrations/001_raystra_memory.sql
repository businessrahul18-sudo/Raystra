-- RAYSTRA-CORE v1: Persistent 4-Tier Memory Schema (Episodic, Semantic, Procedural)
create table if not exists public.raystra_episodic_memory (
  id uuid primary key default gen_random_uuid(),
  session_id text not null default 'default',
  user_id text,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  content text not null,
  provider text default 'unknown',
  model text default 'unknown',
  epistemic_tag text default 'UNVERIFIED_NEURAL',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_raystra_episodic_session_time
  on public.raystra_episodic_memory (session_id, created_at desc);

create table if not exists public.raystra_semantic_memory (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  claim text not null,
  epistemic_status text not null check (epistemic_status in ('established_fact', 'verified_symbolic', 'hypothesis', 'open_question')),
  source_url text,
  confidence numeric(4,3) not null default 0.500 check (confidence >= 0 and confidence <= 1),
  tags text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_raystra_semantic_topic
  on public.raystra_semantic_memory (topic);

create table if not exists public.raystra_procedural_memory (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  domain text not null,
  procedure_json jsonb not null,
  verified boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now()
);

alter table public.raystra_episodic_memory enable row level security;
alter table public.raystra_semantic_memory enable row level security;
alter table public.raystra_procedural_memory enable row level security;