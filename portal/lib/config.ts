export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

/** Demo mode: no Supabase configured. The whole app runs on sample data and nothing is saved. */
export const isDemo = !SUPABASE_URL || !SUPABASE_KEY

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
export const CALENDLY_URL = process.env.NEXT_PUBLIC_CALENDLY_URL ?? ''
export const MARKETING_URL = 'https://fourthquarterconsulting.net'
export const DOCS_BUCKET = 'client-docs'
