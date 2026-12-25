# AviaLedger

Global flight fare tracker with live step-chart price history, region-aware corridor networks, and double opt-in price-drop alerts — built by Ravadia Studios.

- **Live App:** https://avialedger.vercel.app
- **Live Price Drops:** https://avialedger.vercel.app/events
- **System Status:** https://avialedger.vercel.app/status
- **Built by:** [Ravadia Studios](https://ravadia-studios-hub.vercel.app)

![AviaLedger — Live Flight Fare History and Price Drop Alerts](https://avialedger.vercel.app/opengraph-image)

## Core Features

- **Historical Fare Step Charts:** Track how flight fares actually move over time instead of relying on single-day snapshots.
- **Region-Aware Global Experience:** Automatic edge geo detection (`IN`, `US`, `GB`, `EU`, `AE`, `SG`) with dedicated 6-hub corridor networks, local currency conversion (`INR`, `USD`, `GBP`, `EUR`, `AED`, `SGD`), local timezone formatting, and 1-click live route activation.
- **Zero-Login Personal Watchlist:** Browser-persisted watchlists, personalized stats, and shareable `?watch=` sync links without requiring an account.
- **Double Opt-In Email Alerts:** Target price caps and drop alerts delivered via Brevo with 1-click unsubscribe, honeypot protection, and hashed IP rate limiting.
- **Flight Number Lookup:** Live route lookup across global carriers (e.g., `6E2045`, `AI101`, `EK501`, `AA100`, `BA117`, `LH400`, `SQ25`).

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Apache ECharts, Lucide React |
| Database | Neon PostgreSQL (`@neondatabase/serverless`) |
| Hosting & Edge Geo | Vercel |
| Automated Fare Poller | Python worker on scheduled GitHub Actions |
| Alerts & Data Sources | Brevo (transactional email), ExchangeRate-API (cached FX), ADSBDB (flight lookup) |

## Public Endpoints & Legal Pages

- **Home:** https://avialedger.vercel.app/
- **Live Price Drops:** https://avialedger.vercel.app/events
- **System Status:** https://avialedger.vercel.app/status
- **Privacy Policy:** https://avialedger.vercel.app/privacy
- **Terms of Service:** https://avialedger.vercel.app/terms
- **Disclaimer:** https://avialedger.vercel.app/disclaimer
- **XML Sitemap:** https://avialedger.vercel.app/sitemap.xml
- **LLM Summary:** https://avialedger.vercel.app/llms.txt

## Disclaimer

AviaLedger is an independent project by [Ravadia Studios](https://ravadia-studios-hub.vercel.app) and is not affiliated with, endorsed by, or connected to Google Flights or any airline. Fares are polled periodically and may differ from live booking totals; non-INR currencies are indicative exchange-rate conversions.
