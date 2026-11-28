-- Fourth Quarter admin command center: leads, follow-ups, campaigns, unsubscribes and referrals.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run again. Every new table is admin-only; nothing here is readable by clients.

-- ---------- Referrals ----------
alter table public.clients add column if not exists referral_code text unique
  default lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
update public.clients set referral_code = lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  where referral_code is null;
alter table public.clients add column if not exists referred_by uuid references public.clients (id) on delete set null;
alter table public.clients add column if not exists source text;

-- ---------- Leads ----------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text unique check (email is null or (email = lower(email) and char_length(email) <= 200)),
  phone text check (char_length(phone) <= 40),
  business_name text check (char_length(business_name) <= 160),
  source text not null default 'manual' check (source in ('website','referral','import','manual','social','event','calendly','other')),
  referred_by uuid references public.clients (id) on delete set null,
  status text not null default 'new' check (status in ('new','contacted','booked','proposal','won','lost')),
  interests text[] not null default '{}',
  value_estimate numeric(12,2) check (value_estimate >= 0),
  next_follow_up date,
  notes text check (char_length(notes) <= 4000),
  tags text[] not null default '{}',
  marketing_consent boolean not null default false,
  lost_reason text check (char_length(lost_reason) <= 300),
  client_id uuid references public.clients (id) on delete set null,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_status_idx on public.leads (status, next_follow_up);

drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();

create table if not exists public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  kind text not null check (kind in ('note','call','email','text','meeting','status','campaign')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 8000),
  author_name text,
  created_at timestamptz not null default now()
);
create index if not exists lead_activities_lead_idx on public.lead_activities (lead_id, created_at desc);

-- ---------- Campaigns ----------
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) <= 20000),
  audience jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','sending','sent')),
  sent_count int not null default 0,
  failed_count int not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table if not exists public.email_unsubscribes (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- Business details used in every marketing email footer (required by CAN-SPAM).
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'Fourth Quarter Consulting LLC',
  mailing_address text,
  reply_to text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ---------- Row-level security: admin only ----------
alter table public.leads enable row level security;
alter table public.lead_activities enable row level security;
alter table public.campaigns enable row level security;
alter table public.email_unsubscribes enable row level security;
alter table public.app_settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['leads','lead_activities','campaigns','email_unsubscribes','app_settings'] loop
    execute format('drop policy if exists "admin only" on public.%I', t);
    execute format('create policy "admin only" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
