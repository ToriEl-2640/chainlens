# Testing

Tests are required for ChainLens (project requirement). Write them alongside each stage.

## Layers
- Unit (Vitest): units and conversions, evidence validation, comparability, report builder, CSV serialiser, normalisers, cache.
- Integration (Vitest, upstream `fetch` stubbed): client auth header, timeouts, 401/403/429/5xx mapping, route validation, key redaction.
- Component (React Testing Library): `StateBoundary` variants, "Data unavailable" rendering, attribution presence, demo banner.
- End to end (Playwright, stub upstream): select Solana, view market and pools, add a sourced record, generate report, export CSV.
- Contract (opt-in, needs a real key): live probes of each endpoint family. Skipped in CI.

## Must-have assertions
- Key never appears in API responses, logs, or the built web bundle.
- Missing values never render as 0.
- No code path maps activity metrics to environmental values.
- The same metric never shows two units on one view.
- Incompatible comparisons are withheld with a reason.
- Exports contain no fixture data unless watermarked.
- CSV cells starting with `=`, `+`, `-`, `@` are neutralised.

## Practice
Run `vitest --run` (never watch mode in automation). Fix failures before marking tasks done. Test data must be obviously synthetic and kept out of UI seed data.
