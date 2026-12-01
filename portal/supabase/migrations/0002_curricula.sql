-- Fourth Quarter: guided curricula ("paths").
-- Run once in Supabase after 0001_portal.sql: SQL Editor -> New query -> paste this whole file -> Run.
--
-- A curriculum is a path a client walks from beginning to end. It has steps, and each step has
-- a lesson, a checklist of what to get and do, flashcards and a quiz.
--
-- Security model
--   * Admins create, edit, publish and delete curricula from /admin/curricula.
--   * Clients can read published curricula only.
--   * A client can start a published, self-serve path for themselves, and can tick off
--     checklist items only on paths they are enrolled in. Nobody can touch another client's progress.
--   * Step quiz and flashcard progress reuses public.learning_progress with module_id 'cstep:<step id>'.

-- ---------- Tables ----------

create table if not exists public.curricula (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  title text not null check (char_length(title) between 1 and 160),
  tagline text check (char_length(tagline) <= 300),
  overview text check (char_length(overview) <= 8000),
  disclaimer text check (char_length(disclaimer) <= 4000),
  published boolean not null default false,
  self_enroll boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.curriculum_steps (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references public.curricula (id) on delete cascade,
  position int not null default 0,
  section text check (char_length(section) <= 120),
  title text not null check (char_length(title) between 1 and 200),
  summary text check (char_length(summary) <= 1000),
  minutes int not null default 5 check (minutes between 1 and 600),
  lesson text[] not null default '{}',
  cards jsonb not null default '[]' check (jsonb_typeof(cards) = 'array'),
  quiz jsonb not null default '[]' check (jsonb_typeof(quiz) = 'array'),
  caution text check (char_length(caution) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists curriculum_steps_idx on public.curriculum_steps (curriculum_id, position);

create table if not exists public.curriculum_items (
  id uuid primary key default gen_random_uuid(),
  step_id uuid not null references public.curriculum_steps (id) on delete cascade,
  position int not null default 0,
  kind text not null default 'do' check (kind in ('get', 'do', 'learn')),
  label text not null check (char_length(label) between 1 and 300),
  detail text check (char_length(detail) <= 2000),
  link_url text check (link_url is null or link_url ~ '^https://'),
  created_at timestamptz not null default now()
);
create index if not exists curriculum_items_idx on public.curriculum_items (step_id, position);

create table if not exists public.curriculum_enrollments (
  client_id uuid not null references public.clients (id) on delete cascade,
  curriculum_id uuid not null references public.curricula (id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  enrolled_by uuid references auth.users (id) on delete set null,
  completed_at timestamptz,
  primary key (client_id, curriculum_id)
);

create table if not exists public.curriculum_item_progress (
  client_id uuid not null references public.clients (id) on delete cascade,
  item_id uuid not null references public.curriculum_items (id) on delete cascade,
  done_at timestamptz not null default now(),
  done_by uuid references auth.users (id) on delete set null,
  primary key (client_id, item_id)
);

drop trigger if exists curricula_touch on public.curricula;
create trigger curricula_touch before update on public.curricula
  for each row execute function public.touch_updated_at();
drop trigger if exists curriculum_steps_touch on public.curriculum_steps;
create trigger curriculum_steps_touch before update on public.curriculum_steps
  for each row execute function public.touch_updated_at();

-- ---------- Helpers ----------

create or replace function public.curriculum_is_published(p_curriculum uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.curricula where id = p_curriculum and published);
$$;

create or replace function public.step_is_published(p_step uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.curriculum_steps s join public.curricula c on c.id = s.curriculum_id
    where s.id = p_step and c.published
  );
$$;

-- True when the signed-in client is enrolled in the path that holds this checklist item.
create or replace function public.can_check_item(p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.curriculum_items i
    join public.curriculum_steps s on s.id = i.step_id
    join public.curriculum_enrollments e on e.curriculum_id = s.curriculum_id
    where i.id = p_item and e.client_id = public.my_client_id()
  );
$$;

-- A client starts a published, self-serve path. Adds a milestone to their history.
create or replace function public.enroll_in_curriculum(p_curriculum uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid := public.my_client_id(); v_title text;
begin
  if v_client is null then raise exception 'No client record'; end if;
  select title into v_title from public.curricula where id = p_curriculum and published and self_enroll;
  if v_title is null then raise exception 'This path is not open for self sign-up'; end if;
  insert into public.curriculum_enrollments (client_id, curriculum_id, enrolled_by)
    values (v_client, p_curriculum, auth.uid())
    on conflict do nothing;
  if found then
    insert into public.activities (client_id, kind, title, visible_to_client, author_id, author_name)
    values (v_client, 'milestone', 'Started the path: ' || v_title, true, auth.uid(), 'Client');
  end if;
end $$;

revoke execute on function public.curriculum_is_published, public.step_is_published,
  public.can_check_item, public.enroll_in_curriculum from anon;

-- ---------- Row-level security ----------

alter table public.curricula enable row level security;
alter table public.curriculum_steps enable row level security;
alter table public.curriculum_items enable row level security;
alter table public.curriculum_enrollments enable row level security;
alter table public.curriculum_item_progress enable row level security;

drop policy if exists "read published curricula" on public.curricula;
create policy "read published curricula" on public.curricula for select to authenticated
  using (published or public.is_admin());
drop policy if exists "admin writes curricula" on public.curricula;
create policy "admin writes curricula" on public.curricula for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read published steps" on public.curriculum_steps;
create policy "read published steps" on public.curriculum_steps for select to authenticated
  using (public.curriculum_is_published(curriculum_id) or public.is_admin());
drop policy if exists "admin writes steps" on public.curriculum_steps;
create policy "admin writes steps" on public.curriculum_steps for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read published items" on public.curriculum_items;
create policy "read published items" on public.curriculum_items for select to authenticated
  using (public.step_is_published(step_id) or public.is_admin());
drop policy if exists "admin writes items" on public.curriculum_items;
create policy "admin writes items" on public.curriculum_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "client reads own enrollments" on public.curriculum_enrollments;
create policy "client reads own enrollments" on public.curriculum_enrollments for select to authenticated
  using (client_id = public.my_client_id() or public.is_admin());
drop policy if exists "admin writes enrollments" on public.curriculum_enrollments;
create policy "admin writes enrollments" on public.curriculum_enrollments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "client reads own item progress" on public.curriculum_item_progress;
create policy "client reads own item progress" on public.curriculum_item_progress for select to authenticated
  using (client_id = public.my_client_id() or public.is_admin());
drop policy if exists "client checks own items" on public.curriculum_item_progress;
create policy "client checks own items" on public.curriculum_item_progress for insert to authenticated
  with check (
    (client_id = public.my_client_id() and public.can_check_item(item_id) and done_by = auth.uid())
    or public.is_admin()
  );
drop policy if exists "client unchecks own items" on public.curriculum_item_progress;
create policy "client unchecks own items" on public.curriculum_item_progress for delete to authenticated
  using (client_id = public.my_client_id() or public.is_admin());

-- ---------- Starter content ----------
-- The starter path is installed from the admin dashboard (Admin -> Curricula -> Install starter path),
-- so the content lives in one place: portal/lib/curricula-seed.ts.
