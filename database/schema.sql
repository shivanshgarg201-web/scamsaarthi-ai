-- ScamSaarthi AI database schema. Paste into Supabase > SQL Editor > Run. Safe to re-run.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  language text not null default 'english' check (language in ('english','hindi','hinglish')),
  save_history boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  scan_type text not null check (scan_type in ('message','screenshot','url','qr')),
  risk_score int not null check (risk_score between 0 and 100),
  risk_level text not null check (risk_level in ('low','medium','high')),
  category text not null default '',
  input_preview text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists scans_user_created_idx on public.scans (user_id, created_at desc);
create index if not exists scans_user_level_idx on public.scans (user_id, risk_level);

create table if not exists public.scan_results (
  scan_id uuid primary key references public.scans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  report jsonb not null
);
create index if not exists scan_results_user_idx on public.scan_results (user_id);

create table if not exists public.threat_indicators (
  id bigint generated always as identity primary key,
  scan_id uuid not null references public.scans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('domain','phone','email','upi','pattern')),
  value text not null check (char_length(value) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists threat_indicators_user_idx on public.threat_indicators (user_id, created_at desc);
create index if not exists threat_indicators_scan_idx on public.threat_indicators (scan_id);

create table if not exists public.chat_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);
create index if not exists chat_history_user_idx on public.chat_history (user_id, id desc);

-- Row Level Security: every table is locked to its owner.
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.scans enable row level security;
alter table public.scan_results enable row level security;
alter table public.threat_indicators enable row level security;
alter table public.chat_history enable row level security;

do $$
declare t text;
begin
  foreach t in array array['scans','scan_results','threat_indicators','chat_history','user_preferences'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Saves a report atomically (scan + full report + indicators). Runs as the caller, so RLS applies.
create or replace function public.save_scan(report jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare new_id uuid;
begin
  insert into scans (scan_type, risk_score, risk_level, category, input_preview)
  values (report->>'scan_type', (report->>'risk_score')::int, report->>'risk_level',
          left(coalesce(report->>'category',''), 200), left(coalesce(report->>'input_preview',''), 500))
  returning id into new_id;
  insert into scan_results (scan_id, report) values (new_id, report);
  insert into threat_indicators (scan_id, kind, value)
  select new_id, e->>'kind', left(e->>'value', 300) from jsonb_array_elements(coalesce(report->'entities','[]')) e
  where e->>'kind' in ('domain','phone','email','upi','pattern');
  return new_id;
end $$;

create or replace function public.save_chat(question text, answer text) returns void
language sql security invoker set search_path = public as $$
  insert into chat_history (role, content) values ('user', question), ('assistant', answer);
$$;

create or replace function public.dashboard_stats() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'total', count(*),
    'high', count(*) filter (where risk_level = 'high'),
    'medium', count(*) filter (where risk_level = 'medium'),
    'low', count(*) filter (where risk_level = 'low'),
    'threats', count(*) filter (where risk_level <> 'low'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'count', n) order by n desc)
        from (select category, count(*) n from scans where risk_level <> 'low' group by category order by n desc limit 8) c), '[]'),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'high', high, 'medium', medium, 'low', low) order by day)
        from (select created_at::date as day, count(*) filter (where risk_level='high') high, count(*) filter (where risk_level='medium') medium,
              count(*) filter (where risk_level='low') low from scans where created_at > now() - interval '14 days' group by 1) d), '[]'),
    'recent', coalesce((select jsonb_agg(r) from (select id, scan_type, risk_score, risk_level, category, input_preview, created_at
        from scans order by created_at desc limit 6) r), '[]')
  ) from scans;
$$;

revoke all on function public.save_scan(jsonb), public.save_chat(text,text), public.dashboard_stats() from public, anon;
grant execute on function public.save_scan(jsonb), public.save_chat(text,text), public.dashboard_stats() to authenticated;
revoke all on all tables in schema public from anon;
