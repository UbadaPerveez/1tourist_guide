# Project memory

## Product intent & audience

- Travel destination recommender that fights overtourism by surfacing hidden gems and less-crowded alternatives (originally Karnataka-focused).
- Users select: region, trip length, budget, group size, experiences (with priority), and travel month.
- Ranks real destinations against inputs and presents scored results with explanations.
- Scope is expanding: per-state destination datasets cover 30 states (excluding Karnataka, Kerala, Uttarakhand, Andhra Pradesh, Himachal Pradesh, Lakshadweep per user request).

## Brand personality & voice

- Sustainability-conscious travel guide; encourages dispersing tourism and visiting places in-season.
- Explanatory tone: every recommendation shows *why* via score breakdowns, badges, and "Why we recommended this" sections.
- Practical, honest, trustworthy — flags estimated data as such rather than presenting it as authoritative.

## Visual design & UX direction

- Card-based result list; each card shows badges ("Hidden Gem"), crowd-level indicator, and seasonal tag ("In season" / "Off-season in [month]").
- Detail pages include score breakdown bars per component, best-months listing, and recommendation rationale.
- Top pick prominently displays seasonal score bar.
- Aesthetic must be beautiful and non-cookie-cutter, production-worthy.
- Stack: Vite + React, JSX, Tailwind CSS, Lucide React icons; `@/` alias → `src/`.

## Decisions, constraints & rationale

- Scoring formula components (current weights): hidden-gem 25%, sustainability 15%, seasonal fit 10%, remainder on crowd pressure and quality.
- Seasonal fit: full marks when travel month is in a destination's best months; partial credit for adjacent months; zero for off-season (rank drops).
- Original 18 Karnataka destinations had best-months data; seasonal logic added to ranking, not new data.
- No extra UI/theme packages; only lucide-react for icons.
- Build must pass (`vite build`) after every change.

- **Data exports:** 30 per-state CSVs in `data-exports/csv/`, sharing a 16-column schema so they can later load into Supabase as-is.
- **Expansion completed:** 150 new destinations were authored in `expand-batch1.mjs` / `expand-batch2.mjs` (5 per state) and merged via the CSV generator. Every state now has 6–8 destinations.
- **Merged file:** `data-exports/all_states.csv` now holds **221 destinations across 30 states** with a `state` column as the first field; per-state CSVs remain in place.
- Non-Karnataka data is newly written estimates needing verification; photos are license-free Pexels links. Nothing ingested into the app data itself.
- **Download access (implemented):** `all_states.csv` copied into the app's static/public directory, served at `/all_states.csv`. Landing page has a "Download Data" link top-right and a footer CTA "Download all_states.csv (221 destinations, 30 states)" (text updated from 71), both with `download` behavior.
- New destinations' coordinates/scores/costs are careful estimates; the user runs a coordinate-verification script locally — "NOT FOUND" results are usually geocoder naming issues, not wrong locations.
- Shell resets to project root between tool calls; folder paths must be included in commands.

## Open questions & assumptions

- Karnataka app still uses its original 18 destinations; whether/when other states' data gets ingested is undecided.
- Accuracy of the 150 expansion destinations (coordinates, scores, costs) is unverified — user should run their verification script and refine.
- Merged `all_states.csv` is static — if state CSVs or batch files change, the merged file must be re-generated and the static copy in the public folder replaced.
- Seasonal fit relies on accuracy of best-months fields.
- Regions, experiences, and budget tiers assumed predefined; mapping logic not detailed in memory.
- Whether the in-app download link should be surfaced in more places (e.g., results page) is unresolved.