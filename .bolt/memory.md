# Project memory

## Product intent & audience

- Travel destination recommender that fights overtourism by surfacing hidden gems and less-crowded alternatives (originally Karnataka-focused).
- Users select: region, trip length, budget, group size, experiences (with priority), and travel month.
- Ranks real destinations against inputs and presents scored results with explanations.
- Scope is expanding: per-state destination datasets are being generated for states beyond Karnataka.

## Brand personality & voice

- Sustainability-conscious travel guide; encourages dispersing tourism and visiting places in-season.
- Explanatory tone: every recommendation shows *why* via score breakdowns, badges, and "Why we recommended this" sections.
- Practical, honest, and trustworthy — flags estimated data as such rather than presenting it as authoritative.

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

- **Data exports:** 30 per-state CSVs in `data-exports/csv/` (71 destinations, ~3 per state, 1–2 for small UTs), deliberately excluding Karnataka, Kerala, Uttarakhand, Andhra Pradesh, Himachal Pradesh, and Lakshadweep per user request.
- CSVs share the 16-column schema of the destinations table so they can later be loaded into Supabase as-is.
- **Merged file:** `data-exports/all_states.csv` combines all 30 state CSVs (71 destinations) with a `state` column added as the first field. Per-state CSVs remain in place.
- Non-Karnataka states use newly written starter data: estimates needing verification; photos are license-free Pexels links. Nothing ingested into the app data itself.
- **Download access (implemented):** `all_states.csv` copied into the app's static/public serving directory and reachable at `/all_states.csv`. Landing page has a "Download Data" link in the top-right and a "Download all_states.csv (71 destinations, 30 states)" link in the footer CTA, both with `download` behavior for one-click save on desktop and mobile.

## Open questions & assumptions

- Karnataka app still uses its original 18 destinations; whether/when other states' data gets ingested is undecided.
- Accuracy of newly authored state data (scores, costs, coordinates) is unverified — user should review and refine.
- Destination counts are small (3/state); expansion on request.
- Merged `all_states.csv` is static — if state CSVs change, the merged file must be re-merged, and the static copy served by the app must also be replaced.
- Seasonal fit relies on accuracy of best-months fields.
- Regions, experiences, and budget tiers assumed predefined; mapping logic not detailed in memory.
- Whether the in-app download link should be surfaced in more places (e.g., results page) is unresolved.