-- Fourth Quarter: credit report disputes.
-- Run once in Supabase after 0004_assistant.sql: SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run again.
--
-- Pipeline
--   1. The client saves their identity details and uploads ID, Social Security card, proof of address
--      and a credit report (documents.doc_type).
--   2. An admin runs "Analyze" on the report. The parsed report is saved in credit_reports.parsed.
--   3. Rules (and labeled AI suggestions) create dispute_items. An admin approves or rejects each one.
--   4. The client confirms, in their own portal, that each approved item is really wrong. Only
--      admin-approved AND client-confirmed items can go into a letter.
--   5. Letters (dispute_letters) are generated per bureau, reviewed and approved by an admin,
--      printed as one PDF with enclosures, and marked mailed. The bureau's 30-day clock starts then.
--
-- Security
--   * The full SSN is never stored in plain text. The server encrypts it (AES-256-GCM) with a key that
--     lives only in Vercel (PII_ENCRYPTION_KEY). The database holds only the ciphertext and the last 4.
--   * The ciphertext column is not readable by clients (column privileges below), and only admins can
--     decrypt it, on the server.
--   * Parsed credit reports and letters are admin-only. Clients see only their own dispute items.

-- ---------- Document types ----------
alter table public.documents add column if not exists doc_type text not null default 'other';
alter table public.documents drop constraint if exists documents_doc_type_check;
alter table public.documents add constraint documents_doc_type_check
  check (doc_type in ('id', 'ssn_card', 'proof_of_address', 'credit_report', 'other'));
alter table public.documents add column if not exists verified_at timestamptz;
alter table public.documents add column if not exists verified_by uuid references auth.users (id) on delete set null;
create index if not exists documents_client_type_idx on public.documents (client_id, doc_type);

drop policy if exists "admin updates documents" on public.documents;
create policy "admin updates documents" on public.documents for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Identity details used on the letters ----------
create table if not exists public.client_identity (
  client_id uuid primary key references public.clients (id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 1 and 160),
  other_names text[] not null default '{}',
  dob date,
  address_line1 text check (char_length(address_line1) <= 200),
  address_line2 text check (char_length(address_line2) <= 200),
  city text check (char_length(city) <= 100),
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  zip text check (zip is null or zip ~ '^\d{5}(-\d{4})?$'),
  previous_addresses text[] not null default '{}',
  ssn_last4 text check (ssn_last4 is null or ssn_last4 ~ '^\d{4}$'),
  ssn_ciphertext text check (char_length(ssn_ciphertext) <= 400),
  updated_at timestamptz not null default now()
);
drop trigger if exists client_identity_touch on public.client_identity;
create trigger client_identity_touch before update on public.client_identity
  for each row execute function public.touch_updated_at();

alter table public.client_identity enable row level security;
drop policy if exists "own identity or admin" on public.client_identity;
create policy "own identity or admin" on public.client_identity for all to authenticated
  using (client_id = public.my_client_id() or public.is_admin())
  with check (client_id = public.my_client_id() or public.is_admin());
-- Clients may write the ciphertext (the server encrypts it first) but never read it back.
revoke select on public.client_identity from authenticated;
grant select (client_id, legal_name, other_names, dob, address_line1, address_line2, city, state, zip,
              previous_addresses, ssn_last4, updated_at) on public.client_identity to authenticated;
grant insert, update on public.client_identity to authenticated;

-- Admins read the ciphertext through this function only, so it never travels to a client.
create or replace function public.admin_ssn_ciphertext(p_client uuid)
returns text language sql stable security definer set search_path = public as $$
  select ssn_ciphertext from public.client_identity where client_id = p_client and public.is_admin();
$$;
revoke execute on function public.admin_ssn_ciphertext from anon;

-- ---------- Credit reports ----------
create table if not exists public.credit_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  source text check (char_length(source) <= 80),
  report_date date,
  status text not null default 'uploaded' check (status in ('uploaded', 'parsing', 'parsed', 'failed')),
  parsed jsonb,
  error text check (char_length(error) <= 2000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  parsed_at timestamptz
);
create index if not exists credit_reports_client_idx on public.credit_reports (client_id, created_at desc);

-- ---------- Dispute items (findings) ----------
create table if not exists public.dispute_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  report_id uuid references public.credit_reports (id) on delete set null,
  bureau text not null check (bureau in ('equifax', 'experian', 'transunion')),
  category text not null check (category in ('name', 'address', 'ssn', 'dob', 'employer', 'account', 'inquiry', 'public_record')),
  reason text not null check (char_length(reason) <= 60),
  item_label text not null check (char_length(item_label) <= 300),
  reported_value text check (char_length(reported_value) <= 1000),
  correct_value text check (char_length(correct_value) <= 1000),
  explanation text check (char_length(explanation) <= 2000),
  client_question text check (char_length(client_question) <= 400),
  source text not null default 'rule' check (source in ('rule', 'ai', 'manual')),
  admin_status text not null default 'pending' check (admin_status in ('pending', 'approved', 'rejected')),
  client_status text not null default 'pending' check (client_status in ('pending', 'confirmed', 'declined')),
  client_note text check (char_length(client_note) <= 1000),
  client_answered_at timestamptz,
  letter_id uuid,
  outcome text check (outcome in ('deleted', 'corrected', 'verified', 'no_response')),
  fingerprint text not null check (char_length(fingerprint) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, fingerprint)
);
create index if not exists dispute_items_client_idx on public.dispute_items (client_id, bureau, admin_status);
drop trigger if exists dispute_items_touch on public.dispute_items;
create trigger dispute_items_touch before update on public.dispute_items
  for each row execute function public.touch_updated_at();

-- ---------- Letters ----------
create table if not exists public.dispute_letters (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  bureau text not null check (bureau in ('equifax', 'experian', 'transunion')),
  round int not null default 1 check (round between 1 and 20),
  status text not null default 'draft' check (status in ('draft', 'approved', 'printed', 'mailed', 'answered', 'canceled')),
  body text not null check (char_length(body) <= 60000),
  item_ids uuid[] not null default '{}',
  enclosure_ids uuid[] not null default '{}',
  created_by uuid references auth.users (id) on delete set null,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  printed_at timestamptz,
  mailed_at timestamptz,
  tracking_number text check (char_length(tracking_number) <= 60),
  response_due date,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dispute_letters_status_idx on public.dispute_letters (status, response_due);
create index if not exists dispute_letters_client_idx on public.dispute_letters (client_id, created_at desc);
drop trigger if exists dispute_letters_touch on public.dispute_letters;
create trigger dispute_letters_touch before update on public.dispute_letters
  for each row execute function public.touch_updated_at();

alter table public.dispute_items drop constraint if exists dispute_items_letter_fk;
alter table public.dispute_items add constraint dispute_items_letter_fk
  foreign key (letter_id) references public.dispute_letters (id) on delete set null;

-- ---------- Row-level security ----------
alter table public.credit_reports enable row level security;
alter table public.dispute_items enable row level security;
alter table public.dispute_letters enable row level security;

drop policy if exists "admin only" on public.credit_reports;
create policy "admin only" on public.credit_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin only" on public.dispute_letters;
create policy "admin only" on public.dispute_letters for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Clients read their own items once an admin has approved them; they answer through answer_dispute_item.
drop policy if exists "client reads approved items" on public.dispute_items;
create policy "client reads approved items" on public.dispute_items for select to authenticated
  using ((client_id = public.my_client_id() and admin_status = 'approved') or public.is_admin());
drop policy if exists "admin writes items" on public.dispute_items;
create policy "admin writes items" on public.dispute_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The only way a client changes a dispute item: confirm it is wrong, or say it is correct.
create or replace function public.answer_dispute_item(p_item uuid, p_confirm boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid := public.my_client_id(); v_label text;
begin
  if v_client is null then raise exception 'not a client'; end if;
  update public.dispute_items
    set client_status = case when p_confirm then 'confirmed' else 'declined' end,
        client_note = left(nullif(trim(p_note), ''), 1000),
        client_answered_at = now()
    where id = p_item and client_id = v_client and admin_status = 'approved' and letter_id is null
    returning item_label into v_label;
  if v_label is not null then
    insert into public.activities (client_id, kind, title, visible_to_client, author_id, author_name)
    values (v_client, 'dispute',
            case when p_confirm then 'Confirmed as wrong: ' else 'Said is correct: ' end || left(v_label, 150),
            false, auth.uid(), 'Client');
  end if;
end $$;
revoke execute on function public.answer_dispute_item from anon;
