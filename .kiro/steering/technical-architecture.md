# Technical Architecture

## Stack
React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide, Node.js with Express, Zod, LocalStorage, Vitest, React Testing Library, Playwright. Add dependencies only when the standard library or existing stack cannot do the job reasonably.

## Structure
npm workspaces: `server`, `web`, `shared`. Layers are presentation, application logic, API integration, normalisation, environmental evidence, analytics, report generation. Components never consume raw CoinGecko responses, only normalised domain types.

## CoinGecko
- Server-side only. The browser calls `/api/*` on our server.
- Pro base `https://pro-api.coingecko.com/api/v3/`, header `x-cg-pro-api-key`. Confirm the Demo plan base URL and header in the docs before coding.
- Verify endpoint availability and plan limits in the current docs before using an endpoint.
- Allowlist routes, validate params, cache with TTLs, handle 429 with Retry-After, validate upstream responses with Zod.

## Security
- Env vars: `COINGECKO_API_KEY`, `COINGECKO_PLAN`, `PORT`. Never commit `.env`. Keep `.env.example` credential-free.
- Never log or return the key, upstream headers, or stack traces to the browser.
- Render user text as text. No `dangerouslySetInnerHTML`.

## Hosting
One Node process serves API and built frontend. Do not deploy the key in a static-only host.
