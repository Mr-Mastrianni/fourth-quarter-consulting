export const TEMPLATES: { group: string; items: { title: string; text: string }[] }[] = [
  {
    group: 'Follow-ups',
    items: [
      { title: 'First text to a new lead', text: 'Hi {first_name}, this is Tone with Fourth Quarter Consulting. Thanks for reaching out! What is the #1 thing you want to fix or unlock right now: your credit, business credit, or funding? Here is my calendar if you want a free 15-min call: https://calendly.com/tonepresley' },
      { title: 'No reply after 3 days', text: 'Hey {first_name}, just bumping this up. No pressure at all. If now is not the right time, reply "later" and I will check back next month.' },
      { title: 'Missed the strategy call', text: 'Hi {first_name}, sorry we missed each other today. Life happens! Grab a new time that works better here: https://calendly.com/tonepresley' },
      { title: 'After the strategy call', text: 'Great talking with you today, {first_name}. As promised, here is your next step. It takes about 2 minutes: https://portal.fourthquarterconsulting.net/start' },
    ],
  },
  {
    group: 'Referrals and reviews',
    items: [
      { title: 'Ask a happy client for a referral', text: 'Hey {first_name}, I am really proud of the progress you are making. If you know anyone who is working on their credit or wants to get funding-ready, here is your personal link to send them: {referral_link}. I will take great care of them.' },
      { title: 'Ask for a Google review', text: 'Hi {first_name}, would you mind leaving a quick Google review about working with us? It helps other people find us and only takes a minute: [GOOGLE REVIEW LINK]. Thank you!' },
      { title: 'Thank a referrer', text: 'Hi {first_name}, {friend} just joined us because of you. Thank you for trusting me with someone you care about!' },
    ],
  },
  {
    group: 'Partner outreach',
    items: [
      { title: 'Realtor or loan officer', text: 'Hi {first_name}, I am Tone with Fourth Quarter Consulting in Sacramento. I help people get their credit mortgage-ready, often the buyers who are "not quite there yet." Would you be open to a quick coffee to see if we can send each other business?' },
      { title: 'Tax preparer or bookkeeper', text: 'Hi {first_name}, many of your small business clients probably want business credit and funding but do not know where to start. That is exactly what we do. Could we set up a 15-minute call to talk about a referral partnership?' },
    ],
  },
]
