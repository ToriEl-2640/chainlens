# Data Integrity Rules

These rules override convenience and schedule.

1. Never invent environmental figures, citations, URLs, publication dates or API responses. This includes seed data, fixtures, tests that render to the UI, README examples and screenshots.
2. Missing is not zero. A missing value renders as "Data unavailable".
3. Never derive energy or emissions from price, volume, market cap, liquidity or transaction counts.
4. A record with a value must carry: source organisation, source URL, publication date, measurement period, unit, methodology, boundary, evidence class.
5. Evidence classes: verified_measurement, published_estimate, derived_calculation, unverified_claim, missing. Do not upgrade a class without a documented basis.
6. Comparisons require same metric, compatible unit, compatible boundary and overlapping period. Otherwise show the reason and withhold the comparison.
7. One canonical unit per metric. Conversions go through `units.ts` only. Unknown units are rejected.
8. Every CoinGecko-derived view shows "Data provided by CoinGecko API" and a retrieval timestamp.
9. Demo fixtures are labelled, flagged `isDemo`, bannered in the UI and watermarked in exports. They never carry environmental values.
10. Use plain wording about uncertainty. Do not use sustainability badges, grades or scores.
11. A human chooses and verifies environmental sources. The agent builds the mechanism and may suggest candidate studies to look up, but must not enter figures from memory.
