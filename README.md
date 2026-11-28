# Fourth Quarter Consulting

Marketing site for Fourth Quarter Consulting LLC. A single static page (`index.html`) with no build step.

- Deploys on Vercel as a static site (framework preset: Other, no build command, output directory `.`).
- Fonts load from Google Fonts. Everything else (logo, animations) is inline in `index.html`.
- Booking: the form opens the visitor's email app addressed to info@fourthquarterconsulting.net. To turn on online booking, set `CALENDLY_URL` near the bottom of `index.html` to your Calendly link; the calendar then appears above the form.
