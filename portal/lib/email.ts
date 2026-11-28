import 'server-only'

export type EmailResult = { sent: boolean; reason?: string }

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Sends a branded email through Resend. Returns sent: false (never throws) when email is not set up. */
export async function sendEmail(opts: { to: string; subject: string; text: string; ctaUrl?: string; ctaLabel?: string }): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!key || !from) return { sent: false, reason: 'Email is not set up yet (add RESEND_API_KEY and EMAIL_FROM).' }
  const paragraphs = escape(opts.text).split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${p.replace(/\n/g, '<br>')}</p>`).join('')
  const cta = opts.ctaUrl
    ? `<p style="margin:24px 0"><a href="${escape(opts.ctaUrl)}" style="background:#2563c9;color:#fff;padding:14px 24px;border-radius:12px;text-decoration:none;font-weight:800">${escape(opts.ctaLabel ?? 'Open your portal')}</a></p>`
    : ''
  const html = `<div style="background:#eef3fb;padding:32px 12px;font-family:Inter,Arial,sans-serif;color:#0f1b33">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #c9d2de">
    <div style="background:#0b2350;color:#fff;padding:20px 28px;font:24px Anton,Impact,sans-serif;letter-spacing:.02em;text-transform:uppercase">Fourth Quarter Consulting</div>
    <div style="padding:28px;font-size:16px;line-height:1.6">${paragraphs}${cta}</div>
  </div></div>`
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [opts.to], subject: opts.subject, html, text: opts.text }),
    })
    if (!res.ok) return { sent: false, reason: `Email provider returned ${res.status}.` }
    return { sent: true }
  } catch {
    return { sent: false, reason: 'Could not reach the email provider.' }
  }
}
