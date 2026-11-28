import 'server-only'

/**
 * Marketing copy through OpenRouter (https://openrouter.ai), which gives access to many models with one key.
 * Change the model any time with OPENROUTER_MODEL (copy the model id from openrouter.ai/models).
 */
export const DEFAULT_MODEL = 'anthropic/claude-sonnet-4.5'
export const aiModel = () => process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL
export const aiReady = () => !!process.env.OPENROUTER_API_KEY

const SYSTEM = `You are the in-house marketing writer for Fourth Quarter Consulting, a credit restoration, business credit and funding-readiness firm in Sacramento, California. Founder-led, warm, direct, confident. The brand voice is "fourth quarter": game-time focus, finishing strong, building generational wealth.

Write copy the owner can use right away. Plain, conversational American English at about an 8th grade reading level. Short paragraphs. No hashtag walls (at most 3 relevant hashtags on social posts). No emoji unless the format is social.

Compliance rules you must always follow, because this is a regulated industry (the Credit Repair Organizations Act, the FTC Act, CAN-SPAM, and California's Credit Services Act):
- Never promise or guarantee a specific score increase, deletion of accurate items, approval, or funding amount. Say "help you", "work toward", "many clients".
- Never suggest creating a new credit identity, using an EIN in place of an SSN, or disputing accurate information as inaccurate.
- Never ask the reader to send an SSN, card numbers or account numbers by email, text or DM.
- Never invent testimonials, statistics, awards or client results. If social proof would help, leave a clearly marked placeholder like [ADD A REAL CLIENT RESULT].
- For emails, do not write an unsubscribe line or mailing address. The system adds both automatically.

Calls to action: book a free strategy call at https://calendly.com/tonepresley, or start onboarding at https://portal.fourthquarterconsulting.net/start. Main site: https://fourthquarterconsulting.net. Phone 877-515-1356.

Return only the finished copy, ready to paste, with simple labels (like "Subject:" or "Option 1") where the format needs them. No preamble and no closing commentary.`

export type AiResult = { ok: true; text: string } | { ok: false; error: string }

type ORResponse = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[]
  error?: { message?: string; code?: number }
}

export async function writeCopy(brief: string): Promise<AiResult> {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) return { ok: false, error: 'The AI assistant is not switched on yet. Add OPENROUTER_API_KEY in Vercel, then redeploy.' }
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL ?? 'https://portal.fourthquarterconsulting.net',
        'X-Title': 'Fourth Quarter Portal',
      },
      body: JSON.stringify({
        model: aiModel(),
        max_tokens: 4000,
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: brief }],
      }),
      signal: AbortSignal.timeout(120_000),
    })
    const data = (await res.json().catch(() => ({}))) as ORResponse
    if (res.status === 401) return { ok: false, error: 'The OpenRouter key was rejected. Check OPENROUTER_API_KEY in Vercel.' }
    if (res.status === 402) return { ok: false, error: 'Your OpenRouter account is out of credit. Add credit at openrouter.ai/credits.' }
    if (res.status === 429) return { ok: false, error: 'Too many requests right now. Wait a minute and try again.' }
    if (res.status === 400 || res.status === 404) return { ok: false, error: `OpenRouter did not accept the request (model "${aiModel()}"). Check OPENROUTER_MODEL.` }
    if (!res.ok || data.error) return { ok: false, error: `The AI service is having trouble (${res.status}). Try again shortly.` }
    const choice = data.choices?.[0]
    const text = choice?.message?.content?.trim()
    if (!text) return { ok: false, error: 'The assistant returned nothing. Try rewording the brief.' }
    return { ok: true, text: choice?.finish_reason === 'length' ? `${text}\n\n[Cut off: ask for a shorter version.]` : text }
  } catch {
    return { ok: false, error: 'Could not reach the AI service. Try again shortly.' }
  }
}
