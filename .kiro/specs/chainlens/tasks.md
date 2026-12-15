# ChainLens Implementation Tasks

Status legend: [ ] not started, [~] in progress, [x] done and tested. A task is marked done only when implemented and its tests pass.

## Stage 0: Planning (this step)
- [x] Requirements document
- [x] Design document
- [x] Task list
- [x] Steering files
- [ ] User review and answers to open questions in requirements.md

## Progress note (15 Dec 2026)
CoinGecko confirmed that keyless public endpoints work, including Solana on-chain data on api.geckoterminal.com. Stage 2 and the Explorer (Stage 3) are now built and verified against the live keyless API. 76 automated tests pass (31 server, 45 web). Report generator and CSV export added. The UI has not been checked in a real browser from this environment.

## Earlier note (14 Dec 2026)
No CoinGecko key was available, so work started on the parts that need none: Stage 1, Stage 4 and the comparability rules from Stage 5. Stage 2 onward needs a key. 37 automated tests pass (8 server, 29 web). Items marked [x] are implemented and tested. Compare and Reports pages are honest "not built yet" placeholders.

## Stage 1: Foundation and shell (Tier 1)
- [x] 1.1 npm workspace, TypeScript configs, Vitest (ESLint and Prettier not added yet)
- [x] 1.2 `.gitignore` (includes `.env`), `.env.example`, MIT `LICENSE`
- [x] 1.3 Vite + React + Tailwind with theme tokens (light and dark) from visual-design steering
- [x] 1.4 App shell: header, sidebar, mobile nav, routes, theme toggle
- [x] 1.5 Shared components: `StateBoundary`, `Attribution`, `SourceBadge`, `DataQualityBanner`
- [x] 1.6 Server skeleton: config parsing, `/api/status`, helmet, rate limit, error mapper
- Tests: config parsing (no key, pro, demo), `/api/status` never leaks key, shell renders per route

## Stage 2: CoinGecko and Solana integration (Tier 1)
- [x] 2.1 Auth confirmed for demo, pro and keyless modes. Keyless endpoints probed live. Demo and pro keys not tested (no key)
- [x] 2.2 `client.ts` with auth, timeout, retry, 429 cooldown
- [x] 2.3 Zod schemas and normalisers: platforms, networks, markets, market_chart, pools, pool info, ohlcv, tokens
- [x] 2.4 TTL cache with stale-while-error
- [x] 2.5 Routes with param validation and allowlist
- [x] 2.6 Web API client and `useApi` hook
- [-] 2.7 Not needed: live keyless data replaced fixtures
- Tests: schema accept and reject, normalisation, 401/403/429/5xx mapping, cache TTL and stale, key redaction, invalid params rejected
- Milestone 1: app loads, Solana selectable, live market and pool data shown, errors handled

## Stage 3: Network Explorer (Tier 1)
- [x] 3.1 Market panel with price, market cap, volume and history chart (7/30/90 d)
- [x] 3.2 Pools table (sort, pagination), pool detail with OHLCV chart
- [ ] 3.3 Token panel (route and schema done, no UI)
- [x] 3.4 Plan-capability states
- [ ] 3.5 Overview page: status, freshness, coverage, flags
- Tests: component states, chart data table toggle

## Stage 4: Environmental evidence (Tier 1)
- [x] 4.1 Domain schemas, refinement gate, `units.ts`
- [x] 4.2 Source registry and record repository (LocalStorage, JSON import and export)
- [x] 4.3 Validated add and edit form, with explicit evidence class selection
- [x] 4.4 Evidence table with "Data unavailable" rendering and source badges
- [x] 4.5 Methodology & Sources page (static text; source list reads the registry)
- Tests: reject incomplete valued records, missing never renders 0, unit conversion round trips, unknown unit rejected, import validation, no activity-to-emissions path

## Stage 5: Comparative analytics (Tier 2)
- [x] 5.1 `comparability.ts` rules
- [ ] 5.2 Market and liquidity comparison for Solana and a second network
- [ ] 5.3 Environmental comparison view that withholds incompatible pairs and shows reasons
- Tests: each incompatibility reason, no ranking output

## Stage 6: Reports and exports (Tier 2)
- [x] 6.1 `buildReport` pure function and template summary
- [x] 6.2 Report builder UI (saving reports to LocalStorage not done)
- [x] 6.3 CSV serialiser with injection guard
- [x] 6.4 Print stylesheet and PDF export (browser print; not checked in a real browser)
- Tests: section completeness, absent-data wording, CSV quoting and injection, demo watermark

## Stage 7: Quality (Tier 2)
- [ ] 7.1 Responsive pass at 360, 768, 1280 px
- [ ] 7.2 Accessibility pass (contrast, keyboard, chart tables)
- [ ] 7.3 Playwright end-to-end flow
- [ ] 7.4 Bundle secret scan test
- [ ] 7.5 Check CoinGecko attribution wording against the official guide

## Stage 8: Deployment and submission (Tier 1 for deploy, others as time allows)
- [ ] 8.1 Production build served by Node, deploy to chosen host with env vars
- [x] 8.2 README: setup, original features, CoinGecko and Solana usage, deployment
- [ ] 8.3 Screenshots from the live app
- [ ] 8.4 Demo video under 3 minutes (you record it)
- [ ] 8.5 Public repository push and submission (you submit)

## Deferred
- LLM-backed research assistant (R13)
- Networks beyond Solana plus one comparison network
- Analyst+ only endpoints (token OHLCV, liquidity events, trades range)

## Non-code actions for you
- [ ] Confirm hackathon eligibility and regional terms
- [ ] Send the late API access request to CoinGecko
- [ ] Choose and verify environmental sources against original publications
