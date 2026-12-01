import 'server-only'
import { STAGES } from '@/lib/stages'
import { queueForApproval, toolByName, toolSpecs, type AgentCtx, type ChangeCard } from './tools'
import { websiteReady } from './website'

export const DEFAULT_AGENT_MODEL = 'anthropic/claude-sonnet-5.5'
export const agentModel = () => process.env.OPENROUTER_AGENT_MODEL?.trim() || DEFAULT_AGENT_MODEL
export const agentReady = () => !!process.env.OPENROUTER_API_KEY

export type ChatMessage = { role: 'user' | 'assistant'; content: string }
export type AgentReply = { ok: true; reply: string; changes: ChangeCard[] } | { ok: false; error: string; changes: ChangeCard[] }

const MAX_TURNS = 14
const MAX_TOOL_CHARS = 90_000

function system() {
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  return `You are the admin assistant inside the Fourth Quarter Consulting client portal. Fourth Quarter is a credit restoration, business credit and funding-readiness firm (Sacramento, CA). You help the owner manage everything by chatting: curricula (guided paths clients walk through), client plans, settings, and the public website. Today is ${today}.

How to work
- Act, don't just advise. When the owner asks for a change, make it with your tools, then confirm in one or two short sentences what changed. They are usually on a phone: keep replies short, plain, no tables, no markdown headings.
- Always read before you edit (get_curriculum, get_client, read_website) so ids and text are exact. Never guess ids.
- Make the smallest change that does what was asked. Do not rewrite content they did not mention.
- If a request is ambiguous in a way that matters (which client, which path, which section of the site), ask one short question instead of guessing.
- Deletes and website edits need the owner's approval. When you call one of those tools it returns waiting_for_approval and an Approve button appears in the chat. Tell them what will happen and to tap Approve. Do not call it again.
- Every other change applies immediately and shows an Undo button. If they say "undo that", use undo_change with the change id.
- You cannot send emails or texts, take payments, or change passwords or who is an admin. Say so and point them to the right admin page if asked.
- The Learning center lessons (Credit Score Basics and the like) are built into the code. To add or change lessons, use curricula (paths) instead and say so.
- Unpublished curricula are hidden from clients. A new curriculum starts unpublished unless they ask to publish it.
- Client stages (1-based): ${STAGES.map((s, i) => `${i + 1} ${s.name}`).join(', ')}.
- Website: one HTML page with inline CSS. Keep its existing look and structure. Edits are exact find/replace on unique text; include enough surrounding text to be unique.${websiteReady() ? '' : ' Website editing is NOT switched on yet (GITHUB_TOKEN missing). If asked, explain it needs to be set up on the Settings page.'}

Rules for anything clients or the public will read (this is a regulated industry: Credit Repair Organizations Act, FTC Act, California Credit Services Act, securities law)
- Never promise or guarantee score increases, deletions of accurate items, approvals, funding amounts or investment returns.
- Never write instructions that would have a client mislead a lender, the IRS, a credit bureau or investors: e.g. inflating bank deposits by moving money between accounts, booking assets above cost, misstating time in business or income, using an EIN in place of an SSN, disputing accurate items as inaccurate, buying fake tradelines, or advertising a stock offering outside the securities rules. If asked, explain the risk in one sentence and offer the compliant version.
- Never invent testimonials, statistics or client results. Use a placeholder like [ADD A REAL CLIENT RESULT].
- Keep curriculum lessons in plain language, short paragraphs, with a "Watch out" caution where there is legal or financial risk.`
}

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }
type ORMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }
type ORResponse = { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] }; finish_reason?: string }[]; error?: { message?: string } }

async function callModel(messages: ORMessage[]): Promise<{ ok: true; msg: { content: string | null; tool_calls?: ToolCall[] } } | { ok: false; error: string }> {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) return { ok: false, error: 'The assistant is not switched on yet. Add OPENROUTER_API_KEY in Vercel, then redeploy.' }
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL ?? 'https://portal.fourthquarterconsulting.net', 'X-Title': 'Fourth Quarter Portal Assistant' },
      body: JSON.stringify({ model: agentModel(), max_tokens: 8000, messages, tools: toolSpecs(), tool_choice: 'auto', parallel_tool_calls: true }),
      signal: AbortSignal.timeout(180_000),
    })
    const data = (await res.json().catch(() => ({}))) as ORResponse
    if (res.status === 401) return { ok: false, error: 'The OpenRouter key was rejected. Check OPENROUTER_API_KEY in Vercel.' }
    if (res.status === 402) return { ok: false, error: 'Your OpenRouter account is out of credit. Add credit at openrouter.ai/credits.' }
    if (res.status === 429) return { ok: false, error: 'Too many requests right now. Wait a minute and try again.' }
    if (res.status === 400 || res.status === 404) return { ok: false, error: `OpenRouter did not accept the request (model "${agentModel()}"). ${data.error?.message ?? ''}`.trim() }
    if (!res.ok || data.error) return { ok: false, error: `The AI service is having trouble (${res.status}). Try again shortly.` }
    const msg = data.choices?.[0]?.message
    if (!msg) return { ok: false, error: 'The assistant returned nothing. Try again.' }
    return { ok: true, msg: { content: msg.content ?? null, tool_calls: msg.tool_calls?.length ? msg.tool_calls : undefined } }
  } catch {
    return { ok: false, error: 'Could not reach the AI service, or it took too long. Try again.' }
  }
}

const clip = (s: string) => (s.length > MAX_TOOL_CHARS ? `${s.slice(0, MAX_TOOL_CHARS)}\n…[cut off: ask for less, e.g. read_website with search]` : s)

/** Runs one admin request to completion: the model plans, calls tools, sees results, and answers. */
export async function runAgent(ctx: AgentCtx, history: ChatMessage[]): Promise<AgentReply> {
  const trimmed = history.slice(-30).map((m) => ({ role: m.role, content: m.content.slice(0, 12_000) }))
  const messages: ORMessage[] = [{ role: 'system', content: system() }, ...trimmed]
  const changes: ChangeCard[] = []

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const r = await callModel(messages)
    if (!r.ok) return { ok: false, error: r.error, changes }
    const { content, tool_calls } = r.msg
    if (!tool_calls) return { ok: true, reply: content?.trim() || (changes.length ? 'Done.' : 'I did not catch that. Could you say it another way?'), changes }

    messages.push({ role: 'assistant', content: content ?? null, tool_calls })
    for (const call of tool_calls) {
      const t = toolByName(call.function.name)
      let out: unknown
      if (!t) out = { error: `Unknown tool ${call.function.name}` }
      else {
        let raw: unknown = {}
        try { raw = call.function.arguments ? JSON.parse(call.function.arguments) : {} } catch { raw = null }
        const parsed = raw === null ? null : t.schema.safeParse(raw)
        if (!parsed?.success) out = { error: `Invalid arguments: ${parsed ? parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') : 'not valid JSON'}` }
        else if (t.confirm) {
          const card = await queueForApproval(ctx, t, parsed.data)
          if (!card.id) out = { error: 'Approvals are not set up yet: the owner needs to run supabase/migrations/0004_assistant.sql in Supabase. Nothing was changed.' }
          else {
            changes.push(card)
            out = { status: 'waiting_for_approval', change_id: card.id, note: 'An Approve button is now showing in the chat. Tell the owner what it will do and to tap Approve. Do not call this tool again for the same change.' }
          }
        } else {
          const res = await t.run(ctx, parsed.data)
          if (res.ok) { if (res.change) changes.push(res.change); out = { ok: true, ...(res.change ? { change_id: res.change.id } : {}), data: res.data } }
          else out = { error: res.error }
        }
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: clip(JSON.stringify(out)) })
    }
  }
  return { ok: true, reply: 'I did a lot of steps on that one and stopped to check in. Here is what changed so far; tell me if you want me to keep going.', changes }
}
