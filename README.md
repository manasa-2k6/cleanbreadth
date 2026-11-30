# CleanBreath Companion

A demo-ready air-quality companion for Indian households and community groups. It combines model-based air-quality information with transparent, deterministic estimates and cautious, low-cost guidance. It is informational, not medical advice.

## Run and verify

- Install: `pnpm install`
- Start development: `pnpm dev`
- Unit tests: `pnpm test`
- Recommendation safety/personalization evaluation: `pnpm eval`
- Type check: `pnpm exec tsc --noEmit`

`pnpm eval` runs 20 deterministic evaluation cases: 15 combinations of three demo personas and five AQI scenarios, plus checks for severity adaptation, persona tailoring, respirator caveats, ventilation/CO safety, and deterministic impact values. The full unit suite currently includes 12 tests across AQI and impact calculations. These checks do not call an AI model or network service, so results are repeatable and do not depend on API credentials.

Latest verification: `pnpm test` passes 32/32 tests; `pnpm eval` passes 20/20 cases; `pnpm exec tsc --noEmit` passes.

## Architecture

```mermaid
flowchart LR
  UI[Next.js dashboard and assistant] --> AQI[Air-quality route]
  AQI --> OM[Open-Meteo model API]
  UI --> Impact[Deterministic AQI and impact helpers]
  UI --> Chat[Chat route with validated input]
  Chat --> Gateway[Vercel AI Gateway]
  Chat --> Sources[Curated source references]
```

## Grounding and limitations

- Air readings are Open-Meteo model outputs, not nearby regulatory monitor measurements. The India AQI shown is an indicative estimate calculated from PM₂.₅ and PM₁₀ breakpoints; it is not an official CPCB daily AQI. Current weather drivers are not connected, so the app does not claim that wind, rain, or inversion conditions explain a particular reading.
- The demo fallback is labeled as demo data. Its AQI is calculated consistently from the displayed PM₂.₅ and PM₁₀ values.
- Purifier and commute figures are estimates from deterministic formulas and explicit assumptions; they are not indoor measurements, personal exposure measurements, or guaranteed savings.
- The assistant uses server-side AI Gateway access and source-guidance tools. It must not diagnose, recommend medication, or invent pollutant readings. For urgent symptoms, seek local emergency care.
- Demo profiles are illustrative. They do not save personal data, and profile labels do not represent a clinical assessment.

## Data sources

- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)
- [CPCB National Air Quality Index](https://cpcb.nic.in/National-Air-Quality-Index/)
- [WHO Global Air Quality Guidelines (2021)](https://www.who.int/publications/i/item/9789240034228)
- [US EPA: Guide to air cleaners in the home](https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home)
