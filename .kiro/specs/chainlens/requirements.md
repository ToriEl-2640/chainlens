# ChainLens Requirements

Blockchain sustainability research platform for the CoinGecko x Superteam Long Tail hackathon (Analytics, Data & Media). Submission deadline: 15 December 2026, 23:59 UTC.

## Glossary

- **Evidence class**: one of `verified_measurement`, `published_estimate`, `derived_calculation`, `unverified_claim`, `missing`.
- **Activity indicator**: a CoinGecko market or on-chain metric (price, volume, liquidity). It is not an environmental measure.
- **Environmental record**: an energy, emissions, intensity, energy-mix or consensus data point from an independent source.
- **Demo fixture**: labelled sample data used for UI development only. Never shown as live data.

## Scope tiers

Given the one-day window, scope is tiered. Tier 1 is required for submission. Tier 2 follows only if Tier 1 is tested. Tier 3 is deferred.

| Tier | Requirements |
| --- | --- |
| 1 | R1, R2, R3, R4, R5, R6, R7, R8, R12 |
| 2 | R9, R10, R11 |
| 3 | R13 (research assistant beyond deterministic summary), multi-network beyond Solana plus one comparison network |

## Requirements and acceptance criteria

### R1. CoinGecko connectivity and configuration
As a user, I want to know whether live CoinGecko data is available.
1. WHEN the server starts without `COINGECKO_API_KEY` THEN `/api/status` SHALL report `configured: false` and the UI SHALL show a configuration state, not an error page.
2. WHEN a key is present THEN the server SHALL call CoinGecko `/ping` and `/api/status` SHALL report `reachable` true or false.
3. The server SHALL support `COINGECKO_PLAN` (`pro` or `demo`) and select the base URL and auth header accordingly.
4. The API key SHALL NOT appear in any HTTP response body or header sent to the browser, in logs, or in the built frontend bundle (verified by automated test).

### R2. Solana network identification
1. The server SHALL fetch `/onchain/networks` and confirm a network with id `solana` exists before serving Solana pool data.
2. The server SHALL fetch `/asset_platforms` and map Solana to its CoinGecko platform id.
3. The network selector SHALL list only networks that exist in both the integration config and the live network list.
4. IF `solana` is not found THEN the UI SHALL show a data-quality flag and disable the Solana views.

### R3. Market data
1. The Network Explorer SHALL show SOL price, market cap and 24h volume from `/coins/markets`.
2. It SHALL show historical price, market cap and volume from `/coins/{id}/market_chart` for 7, 30 and 90 days (period limits constrained by plan).
3. Every value SHALL display unit, currency, retrieval timestamp and the label "Data provided by CoinGecko API".

### R4. Solana on-chain data
1. The Explorer SHALL list top Solana pools from `/onchain/networks/solana/pools` with name, DEX, liquidity (USD), 24h volume and 24h transaction counts as returned.
2. The user SHALL open a pool detail view using pool info and `/ohlcv/{timeframe}` historical data.
3. The Explorer SHALL show token data from `/onchain/networks/solana/tokens/{address}` for a selected pool token.
4. Endpoints unavailable on the active plan SHALL show a "Not available on current plan" state, never an empty chart.
5. On-chain metrics SHALL be labelled "ecosystem activity indicators" with a note that they do not measure energy or emissions.

### R5. Environmental evidence repository
1. The system SHALL store environmental records with: network, metric, value (nullable), unit, measurement period, publication date, source organisation, source URL, methodology, system boundary, evidence class.
2. A record with a non-null value SHALL be rejected unless source name, source URL (valid http/https), publication date, unit, methodology and measurement period are present.
3. The repository SHALL ship with no environmental figures. Seed data SHALL contain only `missing` placeholders per network and metric until a human enters a record from a source they have checked.
4. The user SHALL add, edit and delete records through a validated form. Records persist in LocalStorage and can be exported and imported as JSON.
5. Display of a `missing` record SHALL read "Data unavailable", never 0, "-" or blank.
6. No code path SHALL compute energy or emissions from price, volume, market cap, liquidity or transaction counts (verified by test).

### R6. Units and consistency
1. Each metric SHALL have one canonical unit (energy: MWh, emissions: tCO2e, intensity: gCO2e per stated denominator).
2. Conversions SHALL be handled by a single tested module. The same metric SHALL never appear with two units on one screen.
3. Records with an unrecognised unit SHALL be rejected, not guessed.

### R7. Missing data and data-quality flags
1. The system SHALL produce `DataQualityFlag` entries for: missing, stale (older than a configured threshold), unavailable on plan, API error, incompatible boundary, incompatible period, and demo data.
2. Flags SHALL appear on the Overview and in reports.

### R8. Methodology and sources page
1. The page SHALL explain what CoinGecko measures, what independent sources measure, why activity is not energy use, why studies disagree, and what cannot be inferred.
2. It SHALL list every registered source with link and publication date.
3. Content SHALL be static text authored for the project and contain no unsourced numerical claims.

### R9. Comparative analytics
1. The user SHALL compare Solana with one or more other networks for market and liquidity indicators.
2. Environmental comparison SHALL be allowed only for records of the same metric, unit-compatible, with matching boundary class and overlapping measurement period. Otherwise the UI SHALL show the specific incompatibility and withhold the comparison.
3. The UI SHALL NOT present ranked environmental league tables or a single sustainability score.
4. Each comparison row SHALL show unit, source, period and limitations.

### R10. Report generator
1. The user SHALL select network, period, metrics and optional comparison network.
2. The report SHALL contain: title and generation timestamp, executive summary, network overview, market and ecosystem activity, environmental evidence, historical comparisons, methodology, limitations, references.
3. The executive summary SHALL be generated deterministically from retrieved data via templates. It SHALL state when environmental data is absent.
4. Each report SHALL include data freshness timestamps and the CoinGecko attribution.
5. Reports SHALL be savable to LocalStorage.

### R11. Exports
1. CSV export SHALL contain the underlying rows (market, pool and environmental records) with source, unit and retrieval timestamp columns, and SHALL escape formula-injection characters (`=`, `+`, `-`, `@`).
2. PDF export SHALL be produced from the report view using the browser print pipeline and contain the same sections.
3. Demo-fixture data SHALL be watermarked "DEMO DATA" in exports.

### R12. Failure handling and security
1. WHEN CoinGecko returns 429 THEN the server SHALL honour `Retry-After` if present, back off, serve cached data marked stale, and the UI SHALL show a rate-limit notice.
2. WHEN CoinGecko returns 401, 403 or 5xx THEN the UI SHALL show a plain-language error with no internal detail.
3. Upstream responses SHALL be validated with Zod. Invalid responses SHALL be rejected and flagged, not rendered.
4. The server SHALL cache responses with per-endpoint TTLs and rate-limit inbound requests per IP.
5. The server SHALL accept only allowlisted routes and validate path and query parameters (network id, address format, timeframe).
6. User-entered text SHALL be rendered as text, never as HTML.
7. `.env` SHALL be gitignored and `.env.example` SHALL contain no real credentials.

### R13. Research assistant (Tier 3)
1. The assistant SHALL be optional. With no LLM configured, the app SHALL offer the deterministic summary from R10.3.
2. If implemented, the assistant SHALL answer only from retrieved application data and cite record ids.

### R14. Design and accessibility
1. Light and dark themes, using the palette in the visual-design steering file.
2. Responsive at 360, 768 and 1280 px widths with mobile navigation.
3. Text contrast SHALL meet WCAG AA. Charts SHALL have text alternatives or data tables.
4. Every data view SHALL implement loading, empty and error states.

### R15. Hackathon deliverables
Public repository, MIT licence, README with setup, original-features section and CoinGecko/Solana usage, screenshots, deployed URL, demo video under 3 minutes, CoinGecko attribution.

## Open questions for you

1. Which CoinGecko plan will the key be (Analyst via late access, or Demo)? This decides which on-chain endpoints work.
2. Which environmental sources do you want registered? I will not supply figures. You choose the studies and verify them against the originals, and I build the entry flow and validation.
3. Comparison network: Ethereum (via CoinGecko on-chain `eth`) is my default. Confirm.
4. Deployment host preference (Render, Railway, Fly.io, or a single Node host serving the built frontend).
