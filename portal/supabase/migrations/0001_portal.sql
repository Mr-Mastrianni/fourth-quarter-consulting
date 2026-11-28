-- Fourth Quarter client portal: schema, row-level security and storage.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
--
-- Security model
--   * Every table has row-level security on. With no matching policy, nothing is readable or writable.
--   * A client can read only their own record, tasks, documents and client-visible activity.
--   * Clients can never change their stage, tasks or history directly. They can only
--     submit their own open tasks (submit_task) and upload files into their own folder.
--   * Admins are profiles with role = 'admin'. That role can only be set from this SQL editor.
--   * This portal never stores Social Security numbers or full card numbers.

create extension if not exists pgcrypto;

-- ---------- Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique check (email = lower(email)),
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text check (char_length(phone) <= 40),
  goals text[] not null default '{}',
  credit_range text,
  business_status text,
  business_name text check (char_length(business_name) <= 160),
  funding_goal text,
  timeline text,
  challenge text check (char_length(challenge) <= 2000),
  stage int not null default 0 check (stage between 0 and 8),
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  details text check (char_length(details) <= 4000),
  owner text not null default 'client' check (owner in ('client', 'team')),
  stage int not null default 0 check (stage between 0 and 8),
  status text not null default 'open' check (status in ('open', 'submitted', 'done')),
  due_date date,
  link_url text check (link_url is null or link_url ~ '^https://'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  completed_at timestamptz
);
create index if not exists tasks_client_idx on public.tasks (client_id, status);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('note','call','dispute','application','document','stage','reminder','task','milestone')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 8000),
  visible_to_client boolean not null default true,
  author_id uuid references auth.users (id) on delete set null,
  author_name text,
  created_at timestamptz not null default now()
);
create index if not exists activities_client_idx on public.activities (client_id, created_at desc);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  path text not null unique,
  size_bytes bigint check (size_bytes <= 15728640),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.learning_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null check (char_length(module_id) <= 60),
  known_cards int[] not null default '{}',
  quiz_best int check (quiz_best between 0 and 100),
  quiz_attempts int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);

-- ---------- Helpers ----------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_client_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.clients where user_id = auth.uid();
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists clients_touch on public.clients;
create trigger clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();

-- Called right after every sign-in. Creates the profile and links the client record
-- whose email matches the verified sign-in email.
create or replace function public.claim_client()
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or v_email is null then return; end if;
  insert into public.profiles (id, email) values (auth.uid(), v_email)
    on conflict (id) do nothing;
  update public.clients set user_id = auth.uid()
    where email = v_email and user_id is null;
end $$;

-- The only way a client changes a task: mark one of their own open tasks as submitted.
create or replace function public.submit_task(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid := public.my_client_id(); v_title text;
begin
  update public.tasks set status = 'submitted', submitted_at = now()
    where id = p_task and client_id = v_client and owner = 'client' and status = 'open'
    returning title into v_title;
  if v_title is not null then
    insert into public.activities (client_id, kind, title, visible_to_client, author_id, author_name)
    values (v_client, 'task', 'Submitted: ' || v_title, true, auth.uid(), 'Client');
  end if;
end $$;

revoke execute on function public.is_admin, public.my_client_id, public.claim_client, public.submit_task from anon;

-- ---------- Row-level security ----------

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.tasks enable row level security;
alter table public.activities enable row level security;
alter table public.documents enable row level security;
alter table public.learning_progress enable row level security;

drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "client reads self, admin reads all" on public.clients;
create policy "client reads self, admin reads all" on public.clients for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admin writes clients" on public.clients;
create policy "admin writes clients" on public.clients for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "client reads own tasks" on public.tasks;
create policy "client reads own tasks" on public.tasks for select to authenticated
  using (client_id = public.my_client_id() or public.is_admin());
drop policy if exists "admin writes tasks" on public.tasks;
create policy "admin writes tasks" on public.tasks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "client reads visible activity" on public.activities;
create policy "client reads visible activity" on public.activities for select to authenticated
  using ((client_id = public.my_client_id() and visible_to_client) or public.is_admin());
drop policy if exists "admin writes activity" on public.activities;
create policy "admin writes activity" on public.activities for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "client reads own documents" on public.documents;
create policy "client reads own documents" on public.documents for select to authenticated
  using (client_id = public.my_client_id() or public.is_admin());
drop policy if exists "client adds own documents" on public.documents;
create policy "client adds own documents" on public.documents for insert to authenticated
  with check (
    (client_id = public.my_client_id() or public.is_admin())
    and uploaded_by = auth.uid()
    and path like client_id::text || '/%'
  );
drop policy if exists "admin deletes documents" on public.documents;
create policy "admin deletes documents" on public.documents for delete to authenticated
  using (public.is_admin());

drop policy if exists "own learning progress" on public.learning_progress;
create policy "own learning progress" on public.learning_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "admin reads learning progress" on public.learning_progress;
create policy "admin reads learning progress" on public.learning_progress for select to authenticated
  using (public.is_admin());

-- ---------- Private file storage ----------
-- Files live at client-docs/<client id>/<random>-<file name>. Nothing in this bucket is public.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('client-docs', 'client-docs', false, 15728640,
        array['application/pdf','image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "client uploads to own folder" on storage.objects;
create policy "client uploads to own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'client-docs'
    and ((storage.foldername(name))[1] = public.my_client_id()::text or public.is_admin())
  );
drop policy if exists "client reads own folder" on storage.objects;
create policy "client reads own folder" on storage.objects for select to authenticated
  using (
    bucket_id = 'client-docs'
    and ((storage.foldername(name))[1] = public.my_client_id()::text or public.is_admin())
  );
drop policy if exists "admin deletes files" on storage.objects;
create policy "admin deletes files" on storage.objects for delete to authenticated
  using (bucket_id = 'client-docs' and public.is_admin());

-- ---------- Make yourself the admin ----------
-- 1. Authentication -> Users -> Add user -> Send invitation, using your own email.
-- 2. Sign in once at the portal's /login page.
-- 3. Run this, with your email:
--    update public.profiles set role = 'admin' where email = 'you@example.com';
