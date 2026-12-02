-- RAYSTRA AAA Game Generation Platform Schema (Supabase Postgres + Storage)

create table if not exists public.raystra_game_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  genre text not null default 'Action',
  dimension text not null default '3D',
  status text not null default 'draft',
  active_version integer not null default 1,
  blueprint_json jsonb,
  project_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.raystra_game_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.raystra_game_projects(id) on delete cascade,
  version_number integer not null,
  blueprint_json jsonb,
  project_json jsonb not null,
  memory_summary text,
  build_artifact_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.raystra_gpu_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.raystra_game_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  department text not null,
  job_type text not null,
  status text not null default 'queued',
  input_payload jsonb,
  output_metadata jsonb,
  error_log text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.raystra_game_projects enable row level security;
alter table public.raystra_game_versions enable row level security;
alter table public.raystra_gpu_jobs enable row level security;

create policy "Users manage own game projects"
  on public.raystra_game_projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users read own game versions"
  on public.raystra_game_versions for all
  using (
    exists (
      select 1 from public.raystra_game_projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users manage own gpu jobs"
  on public.raystra_gpu_jobs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('raystra-game-assets', 'raystra-game-assets', false)
on conflict (id) do nothing;