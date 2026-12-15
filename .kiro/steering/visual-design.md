# Visual Design

## Palette (tokens in Tailwind theme)
- Forest `#102B27` primary brand
- Emerald `#1E4A3D` accent
- Sage `#D6E9D8` supporting accent
- Ivory `#F5F5F0` light background
- Dark mode background: dark navy-green derived from Forest. Check every text and background pair for WCAG AA before use.

Use green sparingly. Neutral surfaces carry most of the interface. Status colours (warning, error) must not rely on colour alone, so pair them with an icon and text.

## Style
Financial research and ESG analytics. No decorative crypto imagery, no gratuitous gradients, no fake live indicators, no badges implying certification.

## Typography
System UI sans stack for interface, tabular numerals for data, a serif option for report headings. Always show units next to values.

## Layout
Desktop-first sidebar layout. Below 768 px use a top bar with a drawer. Tables scroll horizontally in a labelled container on mobile. Verify at 360, 768 and 1280 px.

## States
Every data view has loading (skeleton), empty (explains why and what to do), error (plain language, retry), stale (timestamp and notice) and unavailable-on-plan variants through `StateBoundary`.

## Charts
Recharts, with units on axes, a data-table toggle, and no colour-only series distinction.
