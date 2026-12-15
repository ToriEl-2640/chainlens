# ChainLens

**Understand the environmental footprint of blockchain.**

ChainLens is a research workspace that keeps two kinds of information apart:

- **Market and ecosystem activity**, from the CoinGecko API (price, market cap, volume, Solana DEX pools).
- **Environmental evidence** (energy, emissions), entered from independent studies with full source attribution.

CoinGecko data describes activity. It does not measure energy use or emissions, and ChainLens never derives one from the other.

Built for the CoinGecko x Superteam Long Tail hackathon, Analytics, Data & Media track.

**Live demo:** https://chainlens-fmih.onrender.com/

The free host sleeps when idle, so the first load can take about a minute. The live site starts with no environmental records. To load a sample, open Environmental Research, click Import JSON and choose [`evidence/solana-foundation-2024-09.json`](evidence/solana-foundation-2024-09.json) (download it first from GitHub).

## Hackathon build

ChainLens is a new project started for the Long Tail hackathon build window (1 to 15 December 2026). It was not an existing project, and no earlier code was reused.

## Status

| Area | State |
| --- | --- |
| Solana market snapshot and history (CoinGecko) | Working, tested against the live API |
| Solana DEX pools and pool OHLCV history (CoinGecko on-chain data) | Working, tested against the live API |
| Environmental evidence repository (sources, validated records, JSON import/export) | Working |
| Methodology & Sources page | Working |
| Comparison rules (boundary, period and unit compatibility) | Implemented and tested in the domain layer. No comparison page yet |
| Research report generator with CSV export and browser print-to-PDF | Working. Reports are generated on demand and are not saved |
| Token detail panel, research assistant, comparison page | Not built |
| Deployment, screenshots, demo video | Not done |

The environmental evidence repository ships **empty**. Every metric reads "Data unavailable" until someone enters a record from a source they have checked.

## Screenshots

**Overview.** Live Solana metrics from the CoinGecko API, with environmental coverage shown separately.

![ChainLens Overview page with live Solana metrics and a 30-day price chart](docs/screenshots/overview.png)

**Network Explorer.** Market snapshot and price history from CoinGecko (dark theme).

![Network Explorer showing SOL price, market cap, volume and a 30-day price and volume chart](docs/screenshots/explorer.png)

**Environmental Research.** Two published estimates with their source. Everything else reads "Data unavailable".

![Environmental Research page with sourced energy and emissions records and unavailable metrics](docs/screenshots/research.png)

**Research report.** Generated from the data on screen, with CSV export and print-to-PDF.

![Generated Solana research report with executive summary and pools table](docs/screenshots/report.png)

## How CoinGecko API is used

The server calls CoinGecko and the browser only talks to the server.

| Feature | Endpoint |
| --- | --- |
| SOL price, market cap, 24h volume | `/coins/markets` |
| 7, 30 and 90 day history | `/coins/solana/market_chart` |
| Top Solana DEX pools | `networks/solana/pools` |
| Pool price and volume history | `networks/solana/pools/{address}/ohlcv/{timeframe}` |

Responses are validated with Zod, cached, throttled per host, and served stale (and labelled as such) if CoinGecko is unreachable or rate-limited. Missing values display as "Unavailable" and are never turned into 0.

Three access modes are supported, chosen by environment variables:

| Mode | When | Hosts |
| --- | --- | --- |
| `keyless` | no `COINGECKO_API_KEY` | `api.coingecko.com/api/v3` and `api.geckoterminal.com/api/v2` |
| `demo` | key set, `COINGECKO_PLAN=demo` (default) | `api.coingecko.com/api/v3` with `x-cg-demo-api-key` |
| `pro` | key set, `COINGECKO_PLAN=pro` | `pro-api.coingecko.com/api/v3` with `x-cg-pro-api-key` |

The keyless API is limited to roughly 5 calls a minute per host and CoinGecko does not recommend it for production. In keyless mode the server spaces calls about 12.5 seconds apart and caches for five times longer, so a cold first load can take around 15 seconds.

## How Solana is used

ChainLens reads Solana DEX data through CoinGecko's on-chain API: top pools with liquidity, 24h volume and buy/sell counts, and per-pool OHLCV history. These are ecosystem activity indicators. They are not environmental measurements.

## Original features

- An evidence gate: a record with a value cannot be saved without source, URL, publication date, measurement period, unit, methodology and system boundary.
- Five evidence classes (verified measurement, published estimate, derived calculation, unverified claim, missing).
- Comparison rules that withhold a comparison when metric, unit family, boundary or period are incompatible, and say why. There are no rankings and no sustainability score.
- A canonical unit module (MWh, tCO2e, intensity per stated denominator) that rejects unknown units.
- Strict, all-or-nothing JSON import for evidence.

## Setup

Requires Node.js 20 or later.

```bash
npm install
cp .env.example .env     # optional: add a Demo key
npm run build
npm start                # serves the API and the built app on PORT (default 3000)
```

For development, run `npm run dev:server` and `npm run dev:web` in two terminals. The web dev server proxies `/api` to port 3000.

Tests:

```bash
npm test
```

Never commit `.env`. The API key is read only by the server and is never sent to the browser.

## Deployment

Deploy to a host that runs Node and supports environment variables (for example Render, Railway or Fly.io). Build command: `npm install && npm run build`. Start command: `npm start`. Set `COINGECKO_API_KEY` and `COINGECKO_PLAN` in the host's environment settings. A static host such as GitHub Pages cannot keep the key secret.

## Attribution

Data provided by [CoinGecko](https://www.coingecko.com). On-chain data (DEX pools and OHLCV history) provided by [GeckoTerminal](https://www.geckoterminal.com). The credits appear next to the data on each panel, in the page footer and in report references, following the [CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide). ChainLens is an independent project. It is not endorsed by, or partnered with, CoinGecko.

Environmental figures, when present, come from the sources listed on the Methodology & Sources page. CoinGecko does not verify them.

## Licence

MIT. See `LICENSE`.
