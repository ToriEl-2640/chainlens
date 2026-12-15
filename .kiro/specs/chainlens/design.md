# ChainLens Design

## 1. Architecture

Single repository, two packages in one npm workspace. One Node process serves the API and the built frontend, so one host and one set of environment variables.

```
chainlens/
  server/            Node + Express (TypeScript)
    src/
      config.ts          env parsing (zod), plan -> base URL + header
      coingecko/
        client.ts        fetch wrapper: auth, timeout, retry, 429 handling
        endpoints.ts     allowlisted endpoint builders
        schemas.ts       zod schemas for upstream responses
        normalise.ts     upstream -> domain types
      cache.ts           in-memory TTL cache with stale-while-error
      routes/            /api/status, /api/networks, /api/market/*, /api/onchain/*
      middleware/        rate limit, validation, error mapping
  web/               React + Vite + TS + Tailwind
    src/
      domain/            types, zod schemas, units, evidence rules, flags
      features/          overview, explorer, environment, compare, reports, methodology
      services/          typed API client, localStorage repositories
      components/        shared UI (DataCard, StateBoundary, SourceBadge, Attribution)
  shared/            domain types and zod schemas used by both packages
  fixtures/          labelled demo fixtures (flag: isDemo)
```

Layers: presentation (features/components), application logic (hooks, selectors), API integration (server/coingecko, web/services), normalisation (normalise.ts), environmental evidence (domain + repository), research analytics (comparison rules), report generation (pure functions).

## 2. CoinGecko integration

Verified against the [endpoint overview](https://docs.coingecko.com/reference/endpoint-overview) and [authentication](https://docs.coingecko.com/reference/authentication.md) pages on 14 Dec 2026.

Auth (Pro API): base `https://pro-api.coingecko.com/api/v3/`, header `x-cg-pro-api-key`. On-chain endpoints use the same base with `/onchain` in the path. The Demo plan uses base `https://api.coingecko.com/api/v3/` and header `x-cg-demo-api-key`, confirmed on the [Demo authentication page](https://docs.coingecko.com/demo/reference/authentication), which also states that on-chain endpoints use the same key with `/onchain` in the path. Implemented in `server/src/config.ts`.

| Need | Endpoint | Plan note |
| --- | --- | --- |
| Health | `/ping` | all |
| Platforms | `/asset_platforms` | all |
| SOL market | `/coins/markets?ids=solana` | all |
| SOL history | `/coins/solana/market_chart` | all (range limits by plan) |
| On-chain networks | `/onchain/networks` | all |
| Solana top pools | `/onchain/networks/solana/pools` | all |
| Pool detail | `/onchain/networks/solana/pools/{address}` | all |
| Pool info | `/onchain/networks/solana/pools/{pool}/info` | all |
| Pool OHLCV | `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | all (history depth varies) |
| Token data | `/onchain/networks/solana/tokens/{address}` | all |
| Token info | `/onchain/networks/solana/tokens/{address}/info` | all |
| Pool trades | `/onchain/networks/solana/pools/{pool}/trades` | all |
| Trending pools | `/onchain/networks/solana/trending_pools` | all |
| Token OHLCV, trades range, liquidity events, megafilter | various | Analyst+ only, treat as optional |

Core Tier 1 relies only on endpoints not marked Analyst+, so the app works on either plan. Analyst+ endpoints are optional enhancements behind a capability check.

Note: the docs index shows the table as "Pro API" with plan marks on "Analyst+" and "Enterprise" only. The Demo plan's on-chain access is not stated on those pages. Risk R-1 below covers this.

### Client behaviour
- Timeout 10 s, one retry on network error or 5xx with jittered backoff.
- 429: read `Retry-After`, set a cooldown on the client, serve stale cache, return `{ stale: true, reason: "rate_limited" }`.
- Credits: only successful requests count, so the cache TTLs are chosen to protect the monthly quota: market 60 s, pools 60 s, networks and platforms 1 h, OHLCV 5 min, token info 1 h.
- Every normalised object carries `retrievedAt`, `source: "coingecko"` and `endpoint`.

## 3. Server API (browser-facing)

All routes are `GET`, JSON, allowlisted, with validated params.

| Route | Returns |
| --- | --- |
| `/api/status` | `{ configured, plan, reachable, capabilities }` (never the key) |
| `/api/networks` | supported networks (integration config intersected with live list) |
| `/api/market/:coinId` | `MarketSnapshot` |
| `/api/market/:coinId/history?days=` | `MarketHistory` |
| `/api/onchain/:network/pools?page=` | `OnchainSnapshot` |
| `/api/onchain/:network/pools/:address` | pool detail + info |
| `/api/onchain/:network/pools/:address/ohlcv?timeframe=&aggregate=` | OHLCV series |
| `/api/onchain/:network/tokens/:address` | token data |

Validation: `network` must match the allowlist, `address` must match base58 (Solana) or hex (EVM) patterns, `timeframe` in `day|hour|minute`, `days` in an allowed set.

## 4. Data model (shared zod schemas)

```ts
type EvidenceClass = 'verified_measurement' | 'published_estimate'
  | 'derived_calculation' | 'unverified_claim' | 'missing';

interface Network { id: string; name: string; coingeckoCoinId: string;
  coingeckoPlatformId?: string; geckoTerminalId?: string;
  consensus?: ConsensusRecord; }

interface MarketSnapshot { networkId; priceUsd; marketCapUsd; volume24hUsd;
  retrievedAt: string; source: 'coingecko'; isDemo: boolean; }

interface PoolActivity { address; name; dex; liquidityUsd; volume24hUsd;
  txns24h: { buys: number; sells: number }; retrievedAt }

interface EnvironmentalEstimate {
  id; networkId; metric: 'energy_consumption'|'carbon_emissions'|'carbon_intensity'|'energy_mix'|'consensus';
  value: number | null; unit: Unit | null;
  measurementPeriod: { start: string; end: string } | null;
  publicationDate: string | null; sourceId: string | null;
  methodology: string | null; boundary: string | null;
  evidenceClass: EvidenceClass; }

interface ResearchSource { id; organisation; title; url; publicationDate; addedAt }
interface DataQualityFlag { code; severity: 'info'|'warning'|'error'; subject; message }
interface ResearchReport { id; generatedAt; networkId; period; sections; flags; references }
```

Schema refinement on `EnvironmentalEstimate`: if `value !== null` then unit, period, publicationDate, sourceId, methodology, boundary must be non-null and `evidenceClass !== 'missing'`. If `evidenceClass === 'missing'` then value is null. This is the single gate used by the form, the importer and the report builder.

## 5. Domain rules

- `units.ts`: canonical units, conversion table (kWh, MWh, GWh, TWh; kgCO2e, tCO2e, MtCO2e), `toCanonical()` throws on unknown units.
- `comparability.ts`: `canCompare(a, b)` returns `{ ok: true }` or a list of reasons (`metric_mismatch`, `unit_incompatible`, `boundary_mismatch`, `period_no_overlap`, `evidence_class_mismatch`). Boundary is a controlled vocabulary (for example `network_protocol`, `network_plus_hardware`, `ecosystem`), with free-text detail alongside.
- No function accepts market or on-chain values and returns an environmental value. Enforced by types (environmental builders take only `EnvironmentalEstimate`) and a test scanning the domain package for such imports.
- `freshness.ts`: stale thresholds per source type.

## 6. Frontend

Routes: `/` Overview, `/explorer`, `/environment`, `/compare`, `/reports`, `/methodology`.
State: TanStack Query would be convenient, but to limit dependencies use a small `useApi` hook with abort and status states. Persisted state is limited to LocalStorage repositories (`preferences`, `environmentalRecords`, `sources`, `reports`) with zod validation on read, and corrupted entries are discarded with a flag.

`StateBoundary` component wraps every data view with loading, empty, error, stale and "not on plan" variants.

`Attribution` component renders "Data provided by CoinGecko API" with link on any view that shows CoinGecko data. The exact brand wording and logo usage will be checked against the CoinGecko attribution guide before Stage 7.

Charts: Recharts, each with an accessible table toggle.

## 7. Reports and exports

- `buildReport(input)` is a pure function: inputs are snapshots, history, records, sources and options. Output is a `ResearchReport`.
- Executive summary uses templates with conditional clauses, for example "No sourced energy estimate has been registered for {network}" when absent.
- CSV: hand-written serialiser with RFC 4180 quoting and formula-injection guard.
- PDF: dedicated print stylesheet and `window.print()` on a report route. No PDF library, which keeps dependencies low. Trade-off: output depends on the browser's "Save as PDF". If that proves unreliable, fall back to `jspdf`.

## 8. Security

- Key only in server env, injected in `client.ts`. Logger redacts headers and any string matching the key.
- Helmet, strict CORS (same origin in production), `express-rate-limit`, JSON body limit, error mapper returning generic messages with a correlation id.
- Test: build the web bundle and grep for the key value used in the test run, and assert that API responses and logs do not contain it.

## 9. Testing

Vitest for unit and integration (server with mocked `fetch` via `msw` or manual stubs), React Testing Library for components, Playwright for one end-to-end flow (open app, select Solana, see market data from a stub upstream, add a sourced record, generate a report, export CSV). Contract tests against live CoinGecko run only when a key is present and are excluded from CI by default.

## 10. Risks and dependencies

| ID | Risk | Mitigation |
| --- | --- | --- |
| R-1 | Late Analyst access was not granted. Demo plan has lower limits and unknown historical depth | Verify with a capability probe once a key exists. Tier 1 uses only non-Analyst+ endpoints. Cache aggressively |
| R-2 | Rate limits or credit quota exhausted during demo | Caching, stale-while-error, a status banner |
| R-3 | One-day build window | Tier plan in requirements; no Tier 2 work until Tier 1 tests pass |
| R-4 | Environmental sources not chosen or verified | I build the evidence flow and leave all values `missing`. The demo then shows honest "Data unavailable" states |
| R-5 | Demo fixtures mistaken for live data | `isDemo` flag, persistent banner, export watermark, test asserting it |
| R-6 | Response shapes differ from docs | Zod validation, contract probe, tolerant optional fields |
| R-7 | Hackathon eligibility and age terms | You confirm before submission |
| R-8 | Deployment host cold starts or key handling | Single Node host with env vars; document in README |
