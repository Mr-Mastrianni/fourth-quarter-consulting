# Fourth Quarter Client Portal

Onboarding, client portal, learning center and admin board for Fourth Quarter Consulting.
Next.js app, deployed on Vercel as its own project (`fourth-quarter-portal`, root directory `portal`),
so the marketing site at the repo root is never affected.

- `/start`: animated onboarding. Creates the client's file and emails them a sign-in code.
- `/login`: passwordless sign-in (email code or link).
- `/portal`: the client's stage, roadmap, steps needed from them, uploads, history and messages.
- `/portal/learn`: lessons, flashcards and quizzes with saved progress.
- `/portal/paths`: guided curricula. Each step has a lesson, a checklist of what to get and do, flashcards and a quiz; clients tick items off and admins see progress.
- `/admin`: every client by stage, plus each client's history, steps, reminders, documents and paths.
- `/admin/curricula`: create, edit, reorder, publish, duplicate and delete curricula, and install the starter path.

With no Supabase variables set, the app runs in **demo mode** with sample data and saves nothing.

## Security

- Supabase row-level security: each client can only read their own data, and can only submit their own steps and upload into their own private folder. See `supabase/migrations/0001_portal.sql`.
- The admin role can only be granted from the Supabase SQL editor.
- Files live in a private bucket. Admins get links that expire in 5 minutes.
- No card numbers are collected. For credit disputes, the full SSN is encrypted on the server (AES-256-GCM, key in `PII_ENCRYPTION_KEY`) before it is saved; the database only holds the ciphertext and the last 4 digits, and the full number only appears inside printed letters.
- The secret key (`SUPABASE_SECRET_KEY`) is only used on the server, for the public onboarding insert.

## Setup

1. **Database.** In Supabase, open SQL Editor → New query, paste all of `supabase/migrations/0001_portal.sql`, and click Run.
2. **Auth URLs.** In Authentication → URL Configuration, set Site URL to the portal's address and add `https://<portal domain>/auth/confirm` to Redirect URLs.
3. **Email template.** In Authentication → Emails → Magic Link, use:
   ```html
   <h2>Your Fourth Quarter sign-in</h2>
   <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/portal">Open my portal</a></p>
   <p>Or enter this code: <strong>{{ .Token }}</strong></p>
   ```
4. **Email sending.** In Authentication → SMTP Settings, turn on custom SMTP with Resend: host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key. Supabase's built-in email only sends a few messages an hour.
5. **Vercel environment variables** (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, and optionally `NEXT_PUBLIC_CALENDLY_URL`, `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (marketing assistant).
6. **Make yourself admin.** Invite yourself under Authentication → Users, sign in once at `/login`, then run:

5. **Vercel environment variables** (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, and optionally `NEXT_PUBLIC_CALENDLY_URL`.
6. **Curricula.** Run `supabase/migrations/0003_curricula.sql` the same way. Then open `/admin/curricula` and click **Install starter path**. The starter content lives in `lib/curricula-seed.ts`; once installed, edit it from the admin dashboard.
7. **Make yourself admin.** Invite yourself under Authentication → Users, sign in once at `/login`, then run:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

## Admin assistant

`/admin/assistant` is a chat that makes changes for you: curricula (steps, lessons, checklists, flashcards, quizzes), client plans and stages, settings, and the public website. Most changes apply right away with an Undo button. Deletes and website edits wait for you to tap Approve. Every change is logged in `agent_changes`.

Setup: run `supabase/migrations/0004_assistant.sql`, keep `OPENROUTER_API_KEY` set, and for website edits add `GITHUB_TOKEN` (fine-grained, Contents read and write on this repo). Website edits are committed to `SITE_BRANCH` (default `main`, which both Vercel projects publish from).

## Credit disputes

`/portal/disputes` (client) and `/admin/disputes`, `/admin/clients/<id>/disputes` (admin). Run `supabase/migrations/0005_disputes.sql` first.

1. The client saves their legal name, date of birth, current and past addresses and SSN, and uploads their ID, Social Security card, proof of address and credit report (PDF).
2. An admin clicks **Analyze**. The PDF's text is pulled out on the server, SSNs are replaced with tokens, and the AI (OpenRouter, zero-data-retention routing only) turns it into structured data.
3. Fixed rules (`lib/disputes/rules.ts`) flag misspelled or unknown names, unknown or outdated addresses, wrong dates of birth, SSN variations, accounts reported differently across bureaus, lone late marks, late marks after closing, balances on sold accounts, double-counted debts, items past the 7-year limit, missing delinquency dates, recent inquiries and stale public records. AI suggestions are shown separately and labeled.
4. An admin approves or rejects each finding. The client then confirms each approved item in their portal ("this is wrong" or "this is correct"). Only items with both go in a letter.
5. **Draft letters** builds one letter per bureau from fixed templates (`lib/disputes/letters.ts`) that cite the FCRA. The admin edits and approves each letter, prints one PDF with the ID and proof of address attached, has the client sign, mails it, and marks it mailed. The 30-day answer clock and overdue list follow from that date.

Environment: `PII_ENCRYPTION_KEY` (required to store SSNs), optionally `LETTER_SSN_MODE`, `LETTER_INCLUDE_SSN_CARD`, `OPENROUTER_REPORT_MODEL`. See `.env.example`.

## Client view

Admins who tap **Client view** see the portal read-only, as a sample new client or as any real client (pick from the yellow bar). Nothing is saved while previewing.

## Develop

```bash
cd portal
npm install
cp .env.example .env.local   # leave empty for demo mode
npm run dev
```
