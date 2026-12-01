-- Fourth Quarter: admin AI assistant.
-- Run once in Supabase after 0003_curricula.sql: SQL Editor -> New query -> paste this whole file -> Run.
--
-- Every change the assistant makes is written here first, with a copy of what it replaced,
-- so it can be undone from the chat. Changes that need approval (deletes, website edits)
-- wait here as "pending" until an admin taps Approve. Admins only.

create table if not exists public.agent_changes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  admin_id uuid references auth.users (id) on delete set null,
  admin_name text,
  tool text not null check (char_length(tool) <= 80),
  summary text not null check (char_length(summary) <= 1000),
  status text not null default 'applied' check (status in ('pending', 'applied', 'undone', 'canceled', 'failed')),
  target text check (char_length(target) <= 200),
  args jsonb not null default '{}',
  before jsonb,
  after jsonb,
  error text check (char_length(error) <= 2000),
  applied_at timestamptz,
  undone_at timestamptz
);
create index if not exists agent_changes_recent_idx on public.agent_changes (created_at desc);

alter table public.agent_changes enable row level security;
drop policy if exists "admin only" on public.agent_changes;
create policy "admin only" on public.agent_changes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
