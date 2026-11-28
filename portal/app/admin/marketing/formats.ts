export const FORMATS = {
  instagram: { label: 'Instagram or Facebook post', icon: '📸', instructions: 'A scroll-stopping first line, 60 to 150 words, a clear call to action, up to 3 hashtags. Suggest an image idea in one line at the end, labeled "Image idea:".' },
  tiktok: { label: 'Short video script (Reels, TikTok, Shorts)', icon: '🎬', instructions: 'A 30 to 45 second script: a hook in the first 3 seconds, 3 quick beats, and a call to action. Include on-screen text cues in [brackets].' },
  linkedin: { label: 'LinkedIn post', icon: '💼', instructions: 'A professional but personal post for small business owners, 120 to 220 words, short lines, ending with a question or call to action.' },
  email: { label: 'Email newsletter', icon: '✉️', instructions: 'Subject line, preview text, then a 150 to 250 word email starting "Hi {first_name}," with one clear call to action.' },
  followup: { label: 'Lead follow-up (text and email)', icon: '🔁', instructions: 'A short friendly text message (under 300 characters) AND a short follow-up email for a lead who has not booked yet. Label them "Text:" and "Email:".' },
  call: { label: 'Phone call script', icon: '📞', instructions: 'A natural call script with an opener, 3 discovery questions, how to handle "I need to think about it" and "it costs too much", and how to book the strategy call.' },
  ad: { label: 'Ad copy (Google or Meta)', icon: '🎯', instructions: 'For Meta: 3 primary texts under 125 characters and 3 headlines under 40 characters. For Google: 5 headlines under 30 characters and 3 descriptions under 90 characters. Credit-related ads must follow Meta and Google special-category rules: no targeting claims, no guarantees.' },
  gbp: { label: 'Google Business Profile post', icon: '📍', instructions: 'A 100 to 200 word local update for Sacramento with a call to action button suggestion.' },
  calendar: { label: '30-day content calendar', icon: '🗓️', instructions: 'A 30-day plan as a simple list: day, platform, topic, one-line hook. Mix education, client wins (with placeholders), behind the scenes, and offers. Three to four posts a week.' },
  partner: { label: 'Partner outreach message', icon: '🤝', instructions: 'A short, respectful intro message to a referral partner (for example a realtor, mortgage broker, tax preparer, car dealer or business coach) proposing a referral relationship. Under 150 words, personal, one clear ask.' },
  review: { label: 'Review request', icon: '⭐', instructions: 'A short text and a short email asking a happy client for a Google review, with a placeholder [GOOGLE REVIEW LINK]. Never offer anything in exchange for a review.' },
  workshop: { label: 'Free workshop or webinar plan', icon: '🎤', instructions: 'A title, a 45-minute outline, a promo post, and a 3-email reminder sequence for a free educational workshop that generates leads.' },
} as const
export type FormatId = keyof typeof FORMATS
