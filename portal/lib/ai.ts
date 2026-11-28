import 'server-only'
import Anthropic from '@anthropic-ai/sdk'

export const AI_MODEL = 'claude-opus-5-5'
export const aiReady = () => !!process.env.ANTHROPIC_API_KEY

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

let client: Anthropic | null = null

export async function writeCopy(brief: string): Promise<AiResult> {
  if (!aiReady()) return { ok: false, error: 'The AI assistant is not switched on yet. Add ANTHROPIC_API_KEY in Vercel, then redeploy.' }
  client ??= new Anthropic()
  try {
    const res = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: SYSTEM,
      messages: [{ role: 'user', content: brief }],
    })
    if (res.stop_reason === 'refusal') return { ok: false, error: 'The assistant declined that request. Try rewording the brief.' }
    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim()
    if (!text) return { ok: false, error: 'The assistant returned nothing. Try again.' }
    return { ok: true, text: res.stop_reason === 'max_tokens' ? `${text}\n\n[Cut off: ask for a shorter version.]` : text }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, error: 'The Claude API key was rejected. Check ANTHROPIC_API_KEY in Vercel.' }
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: 'Too many requests right now. Wait a minute and try again.' }
    if (e instanceof Anthropic.BadRequestError) return { ok: false, error: 'The request was not accepted. Check that the Claude account has credit, then try again.' }
    if (e instanceof Anthropic.APIError) return { ok: false, error: `Claude is having trouble (${e.status ?? 'network'}). Try again shortly.` }
    return { ok: false, error: 'Could not reach Claude. Try again shortly.' }
  }
}
