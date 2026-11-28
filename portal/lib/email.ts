import 'server-only'

export type EmailResult = { sent: boolean; reason?: string }

export type EmailOpts = {
  to: string; subject: string; text: string; ctaUrl?: string; ctaLabel?: string
  /** Marketing emails: a footer with the mailing address and an unsubscribe link (CAN-SPAM). */
  footer?: { address: string; business: string; unsubscribeUrl: string }
  replyTo?: string
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const config = () => {
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  return key && from ? { key, from } : null
}
export const emailReady = () => !!config()
const NOT_SET = 'Email is not set up yet (add RESEND_API_KEY and EMAIL_FROM).'

/** Turns plain text into the branded HTML email body. Links in the text become clickable. */
function build(opts: EmailOpts, from: string) {
  const linkify = (s: string) => s.replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:#2563c9">${u}</a>`)
  const paragraphs = escape(opts.text).split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${linkify(p).replace(/\n/g, '<br>')}</p>`).join('')
  const cta = opts.ctaUrl
    ? `<p style="margin:24px 0"><a href="${escape(opts.ctaUrl)}" style="background:#2563c9;color:#fff;padding:14px 24px;border-radius:12px;text-decoration:none;font-weight:800">${escape(opts.ctaLabel ?? 'Open your portal')}</a></p>`
    : ''
  const foot = opts.footer
    ? `<div style="max-width:560px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#5b6b85;text-align:center">${escape(opts.footer.business)} · ${escape(opts.footer.address)}<br>You are getting this because you asked to hear from us. <a href="${escape(opts.footer.unsubscribeUrl)}" style="color:#2563c9">Unsubscribe</a></div>`
    : ''
  const text = opts.footer
    ? `${opts.text}\n\n--\n${opts.footer.business}, ${opts.footer.address}\nUnsubscribe: ${opts.footer.unsubscribeUrl}`
    : opts.text
  const html = `<div style="background:#eef3fb;padding:32px 12px;font-family:Inter,Arial,sans-serif;color:#0f1b33">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #c9d2de">
    <div style="background:#0b2350;color:#fff;padding:20px 28px;font:24px Anton,Impact,sans-serif;letter-spacing:.02em;text-transform:uppercase">Fourth Quarter Consulting</div>
    <div style="padding:28px;font-size:16px;line-height:1.6">${paragraphs}${cta}</div>
  </div>${foot}</div>`
  return {
    from, to: [opts.to], subject: opts.subject, html, text,
    ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
    ...(opts.footer ? { headers: { 'List-Unsubscribe': `<${opts.footer.unsubscribeUrl.replace('/unsubscribe?', '/api/unsubscribe?')}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
  }
}

async function post(path: string, key: string, body: unknown): Promise<EmailResult> {
  try {
    const res = await fetch(`https://api.resend.com${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.status === 429) return { sent: false, reason: 'The email provider says the sending limit is reached. Try again later.' }
    if (!res.ok) return { sent: false, reason: `Email provider returned ${res.status}.` }
    return { sent: true }
  } catch {
    return { sent: false, reason: 'Could not reach the email provider.' }
  }
}

/** Sends a branded email through Resend. Returns sent: false (never throws) when email is not set up. */
export async function sendEmail(opts: EmailOpts): Promise<EmailResult> {
  const c = config()
  if (!c) return { sent: false, reason: NOT_SET }
  return post('/emails', c.key, build(opts, c.from))
}

/** Sends many emails, 100 per request with a pause between requests to respect provider rate limits. */
export async function sendBatch(list: EmailOpts[]): Promise<{ sent: number; failed: number; reason?: string }> {
  const c = config()
  if (!c) return { sent: 0, failed: list.length, reason: NOT_SET }
  let sent = 0, failed = 0, reason: string | undefined
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100)
    const r = await post('/emails/batch', c.key, chunk.map((o) => build(o, c.from)))
    if (r.sent) sent += chunk.length
    else { failed += chunk.length; reason = r.reason }
    if (i + 100 < list.length) await new Promise((res) => setTimeout(res, 700))
  }
  return { sent, failed, reason }
}
